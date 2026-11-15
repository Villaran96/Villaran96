// Cuotas de DAZN Bet España leídas con un navegador sin ventana, igual que Sportium.
//
// Ninguna API de cuotas trae DAZN Bet España (odds-api.io solo tiene la italiana), así que
// se lee su sportsbook (sb-pp-esfe.daznbet.es): el 1X2 de los partidos PREPARTIDO.
//
// Comprobado en noviembre de 2026: es una web Next.js. Los partidos llegan por WebSockets
// STOMP («livedoc») como parches JSON, a veces comprimidos, y las cuotas en documentos de
// mercado aparte. Reproducir ese protocolo sería frágil, así que se lee la página pintada:
// cabeceras de día (.accordion-toggler), de hora (.live-datetime-bar) y filas (.event-row).
// Lo común a todas las webs (navegador, bloqueos, reintentos, fechas) está en scraper.mjs.

import {
  createBrowserSource, newStealthContext, installBlocking, loadLazyRows, cleanName, parseOdd, plain,
  madridDateParts, addDays, inferYear, madridWallTimeToUtc, h2hEvent, withTotals,
} from './scraper.mjs';

const BASE_URL = 'https://sb-pp-esfe.daznbet.es';

/**
 * Competiciones de DAZN Bet. El id va al final de la URL (/futbol/<país>/<nombre>-<id>);
 * se sacaron del recuento de partidos que manda su propia web.
 */
export const DAZNBET_LEAGUES = {
  laliga: { id: 'bg-1222', path: 'españa/laliga-españa', name: 'La Liga' },
  premier: { id: 'bg-1381', path: 'inglaterra/premier-league-inglaterra', name: 'Premier League' },
  seriea: { id: 'bg-1193', path: 'italia/serie-a-italia', name: 'Serie A' },
  bundesliga: { id: 'u-1984', path: 'alemania/bundesliga-alemania', name: 'Bundesliga' },
  ligue1: { id: 'bg-1236', path: 'francia/ligue-1-francia', name: 'Ligue 1' },
};

/** Selectores de la web de DAZN Bet. Si cambian el diseño, se arregla aquí. */
const SEL = {
  app: '.sport-menu-container-popular, .accordion-toggler',
  day: '.accordion-toggler',
  time: '.live-datetime-bar',
  row: '.event-row',
  link: 'a[href*="/evento/"]',
  team: '.partcipants-container [title]',
  prices: '.market-dropdown-prices',
  price: '[data-id]',
  line: '.line-label',
  linePrice: '.selection-info',
  marketControl: '.markets-dropdowns-Wrapper .react-select__control',
  marketOption: '.react-select__option',
  totalsReady: '.event-row [data-id$="-O"]',
};
const TOTALS_OPTION = 'Goles Totales';
const READY_SELECTOR = `${SEL.row} ${SEL.prices} ${SEL.price}`;

/** Fuente de DAZN Bet para el oddsfeed: `fetchEvents()` → { events, errors }. */
export function createDaznBet(opts = {}) {
  return createBrowserSource({ ...opts, name: 'DAZN Bet', catalog: DAZNBET_LEAGUES, scrapeLeague, toEvents });
}

async function scrapeLeague(browser, league, timeoutMs) {
  const context = await newStealthContext(browser);
  try {
    const page = await context.newPage();
    await installBlocking(page);
    const { path, id } = DAZNBET_LEAGUES[league];
    const res = await page.goto(`${BASE_URL}/futbol/${encodeURI(path)}-${id}`, { waitUntil: 'domcontentloaded', timeout: timeoutMs });
    if (res && res.status() >= 400) throw new Error(`HTTP ${res.status()}`);

    let hasOdds = await page.waitForSelector(READY_SELECTOR, { state: 'attached', timeout: timeoutMs }).then(() => true, () => false);
    // Si la web cargó pero aún no hay filas, se espera un poco más antes de darla por vacía.
    if (!hasOdds && await page.$(SEL.app)) hasOdds = await page.waitForSelector(READY_SELECTOR, { state: 'attached', timeout: 10000 }).then(() => true, () => false);
    if (!hasOdds) {
      if (await page.$(SEL.app)) return []; // la web cargó, pero la liga no tiene partidos abiertos
      throw new Error('la web no cargó (posible bloqueo)');
    }
    // Solo vienen abiertos los primeros días: se abren los demás (la siguiente jornada).
    const opened = await page.evaluate((sel) => {
      let n = 0;
      document.querySelectorAll(sel.day).forEach((t) => {
        const box = t.parentElement;
        if (box && !box.querySelector(sel.row) && /\d/.test(t.textContent)) { t.click(); n += 1; }
      });
      return n;
    }, SEL);
    if (opened) await page.waitForTimeout(2500);
    await loadLazyRows(page, SEL.row);
    const rows = await page.evaluate(extractRows, SEL);
    // Más/menos goles: se elige «Goles Totales» en el desplegable de mercados y se apunta
    // la línea y las cuotas de cada partido. Si falla, se queda el 1X2 sin más.
    try {
      await page.locator(SEL.marketControl).first().click({ timeout: 5000 });
      await page.locator(SEL.marketOption, { hasText: TOTALS_OPTION }).first().click({ timeout: 5000 });
      await page.waitForSelector(SEL.totalsReady, { state: 'attached', timeout: 8000 });
      await page.waitForTimeout(1200);
      await loadLazyRows(page, SEL.row);
      const byHref = new Map((await page.evaluate(extractRows, SEL)).filter((r) => r.href && r.totals).map((r) => [r.href, r.totals]));
      for (const r of rows) if (byHref.has(r.href)) r.totals = byHref.get(r.href);
    } catch { /* sin más/menos en esta liga */ }
    return rows;
  } finally {
    await context.close().catch(() => {});
  }
}

/**
 * Se ejecuta dentro de la página. Recorre en orden las cabeceras de día y las filas; la
 * hora de cada fila es la barra de hora de su grupo (en el HTML va después de las filas).
 * Devuelve cada partido con su día, su hora, los equipos, el 1X2 y el enlace.
 */
function extractRows(sel) {
  const text = (el) => ((el && el.textContent) || '').trim();
  const timeOf = (row) => {
    for (let el = row.parentElement; el && el !== document.body; el = el.parentElement) {
      const bar = el.querySelector(sel.time);
      if (bar) return text(bar);
      if (el.querySelector(sel.day)) return '';
    }
    return '';
  };
  const rows = [];
  let day = '';
  document.querySelectorAll(`${sel.day}, ${sel.row}`).forEach((el) => {
    if (el.matches(sel.day)) { day = text(el); return; }
    const time = timeOf(el);
    const box = el.querySelector(sel.prices);
    if (!box) return;
    const price = {};
    const totals = {};
    box.querySelectorAll(sel.price).forEach((b) => {
      const id = b.getAttribute('data-id') || '';
      const k = id.match(/-(1|D|2)$/);
      if (k) price[k[1]] = text(b);
      // «Goles Totales»: …-O (más de) y …-U (menos de), con la línea en cada botón.
      const t = id.match(/-(O|U)$/);
      if (t) totals[t[1] === 'O' ? 'over' : 'under'] = { line: b.querySelector(sel.line)?.getAttribute('title') || text(b.querySelector(sel.line)), price: text(b.querySelector(sel.linePrice)) };
    });
    rows.push({
      day,
      time,
      teams: Array.from(el.querySelectorAll(sel.team), (t) => t.getAttribute('title') || text(t)),
      prices: [price['1'], price.D, price['2']],
      totals: totals.over && totals.under ? totals : null,
      href: el.querySelector(sel.link)?.getAttribute('href') || '',
    });
  });
  return rows;
}

/** Filas leídas → eventos de Contrapeso con el libro de DAZN Bet (solo 1X2). */
export function toEvents(rows, league, now = new Date()) {
  const updated = now.toISOString();
  const out = [];
  for (const r of rows || []) {
    if (!/1\s*X\s*2/i.test(r.day || '')) continue; // la columna de cuotas no es el 1X2
    const home = cleanName(r.teams?.[0]);
    const away = cleanName(r.teams?.[1]);
    if (!home || !away || r.teams.length !== 2) continue;
    const prices = (r.prices || []).map(parseOdd);
    if (prices.length !== 3 || prices.includes(null)) continue; // mercado suspendido
    const start = parseDaznDate(r.day, r.time, now);
    if (!start) continue; // en vivo (la hora es un minuto de juego) o fecha rara
    const eventId = String(r.href || '').match(/-([a-z]{1,3}-\d+)$/i)?.[1]?.toLowerCase() || null;
    const link = r.href ? `${BASE_URL}${r.href}` : `${BASE_URL}/futbol/${encodeURI(DAZNBET_LEAGUES[league]?.path || '')}-${DAZNBET_LEAGUES[league]?.id || ''}`;
    out.push(withTotals(h2hEvent({
      id: `daznbet-${eventId || `${home}-${away}-${start}`.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
      sportKey: 'daznbet', bookKey: 'daznbet', bookTitle: 'DAZN Bet',
      league: DAZNBET_LEAGUES[league]?.name || league, home, away, start, prices, link, updated,
    }), parseDaznTotals(r.totals, link)));
  }
  return out;
}

/** Más/menos de una fila ({ over: { line, price }, under: {…} }) → { line, over, under, link } o null. */
export function parseDaznTotals(t, link) {
  if (!t?.over || !t?.under) return null;
  const line = Number(String(t.over.line).replace(',', '.'));
  if (line !== Number(String(t.under.line).replace(',', '.')) || !(line > 0) || line % 1 !== 0.5) return null; // solo líneas x,5
  const over = parseOdd(t.over.price);
  const under = parseOdd(t.under.price);
  return over && under ? { line, over, under, link } : null;
}

const MONTHS = {
  enero: 1, febrero: 2, marzo: 3, abril: 4, mayo: 5, junio: 6, julio: 7, agosto: 8, septiembre: 9, setiembre: 9, octubre: 10, noviembre: 11, diciembre: 12,
};

/**
 * Día y hora que muestra DAZN Bet (hora de Madrid) → ISO en UTC.
 * Visto: «Viernes, Noviembre 20, 2026» + «21:00». También admite «Hoy», «Mañana»
 * y «20 de noviembre».
 */
export function parseDaznDate(dayText, timeText, now = new Date()) {
  const t = String(timeText ?? '').trim().match(/^(\d{1,2}):(\d{2})$/);
  if (!t) return null;
  const hh = Number(t[1]);
  const mm = Number(t[2]);
  // La cabecera trae pegados los títulos de las columnas: «…, 20261X2».
  const s = plain(dayText).replace(/1\s*x\s*2\s*$/, '').trim();
  const today = madridDateParts(now);
  let y;
  let m;
  let d;
  if (/\bhoy\b/.test(s)) ({ y, m, d } = today);
  else if (/\bmanana\b/.test(s)) ({ y, m, d } = addDays(today, 1));
  else {
    const monthName = Object.keys(MONTHS).find((k) => new RegExp(`\\b${k}\\b`).test(s));
    const day = s.match(/\b(\d{1,2})\b(?!:)/);
    if (!monthName || !day) return null;
    m = MONTHS[monthName];
    d = Number(day[1]);
    const year = s.match(/\b(20\d{2})\b/);
    y = year ? Number(year[1]) : inferYear(today, m);
  }
  if (m < 1 || m > 12 || d < 1 || d > 31 || hh > 23 || mm > 59) return null;
  return madridWallTimeToUtc(y, m, d, hh, mm).toISOString();
}
