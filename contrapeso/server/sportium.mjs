// Cuotas de Sportium (sportium.es, plataforma Playtech) leídas con un navegador sin ventana.
//
// Ninguna API de cuotas trae la versión española de Sportium, así que se lee su web:
// el mercado 1X2 («Ganador (1X2)») de los partidos PREPARTIDO de las ligas elegidas.
//
// Por qué se lee la página y no un JSON (comprobado en noviembre de 2026): el sportsbook
// de Playtech no pide los partidos por XHR/Fetch. Abre un socket.io en
// wss://sportswidget.sportium.es/vws/ que solo avisa de versiones y el contenido llega en
// binario, descodificado por un módulo WASM. Se leen las clases estables `ta-*` del widget.
// Lo común a todas las webs (navegador, bloqueos, reintentos, fechas) está en scraper.mjs.

import {
  createBrowserSource, newStealthContext, installBlocking, loadLazyRows, cleanName, parseOdd, plain,
  madridDateParts, addDays, inferYear, madridWallTimeToUtc, h2hEvent, withTotals,
} from './scraper.mjs';

export { cleanName, parseOdd };

const BASE_URL = 'https://www.sportium.es';

/** Competiciones de Sportium: id de Playtech en /competitions/<id>/matches y nombre visible. */
export const SPORTIUM_LEAGUES = {
  laliga: { id: 45211, name: 'La Liga' },
  premier: { id: 40527, name: 'Premier League' },
  seriea: { id: 44571, name: 'Serie A' },
  bundesliga: { id: 45915, name: 'Bundesliga' },
  ligue1: { id: 46074, name: 'Ligue 1' },
};

/** Selectores del widget de Playtech. Si Sportium cambia el diseño, se arregla aquí. */
const SEL = {
  app: '.ta-PageSplitLayout',
  row: '.ta-EventListItem',
  liveTimer: '.ta-timerTime',
  link: 'a.ta-EventListItemDetails',
  date: '.ta-Button:not(a)',
  team: '.ta-participantName',
  market1x2: '.ta-Market.ta-MarketType-MRES',
  price: '.ta-price_text',
  // «Goles Totales»: dos botones (Más de / Menos de) con la línea en cada uno.
  totals: '.ta-Market.ta-MarketType-HCTG',
  line: '.ta-infoTextHandicap',
  totalsHeader: '.ta-ColumnItem.ta-HeaderType-Over, .ta-ColumnItem.ta-HeaderType-Under',
};
const READY_SELECTOR = `${SEL.row} ${SEL.market1x2} ${SEL.price}`;

/** Fuente de Sportium para el oddsfeed: `fetchEvents()` → { events, errors }. */
export function createSportium(opts = {}) {
  return createBrowserSource({ ...opts, name: 'Sportium', catalog: SPORTIUM_LEAGUES, scrapeLeague, toEvents });
}

async function scrapeLeague(browser, league, timeoutMs) {
  const context = await newStealthContext(browser);
  try {
    const page = await context.newPage();
    await installBlocking(page);
    const url = `${BASE_URL}/apuestas/sports/soccer/competitions/${SPORTIUM_LEAGUES[league].id}/matches`;
    const res = await page.goto(url, { waitUntil: 'domcontentloaded', timeout: timeoutMs });
    if (res && res.status() >= 400) throw new Error(`HTTP ${res.status()}`);

    let hasOdds = await page.waitForSelector(READY_SELECTOR, { state: 'attached', timeout: timeoutMs }).then(() => true, () => false);
    // Si la web cargó pero aún no hay filas, se espera un poco más antes de darla por vacía.
    if (!hasOdds && await page.$(SEL.app)) hasOdds = await page.waitForSelector(READY_SELECTOR, { state: 'attached', timeout: 10000 }).then(() => true, () => false);
    if (!hasOdds) {
      if (await page.$(SEL.app)) return []; // la web cargó, pero la liga no tiene partidos abiertos
      throw new Error('la web no cargó (posible bloqueo de Playtech)');
    }
    await loadLazyRows(page, SEL.row);
    return await page.evaluate(extractRows, SEL);
  } finally {
    await context.close().catch(() => {});
  }
}

/** Se ejecuta dentro de la página: filas prepartido con fecha, equipos, cuotas 1X2 y enlace. */
function extractRows(sel) {
  const text = (el) => ((el && el.textContent) || '').trim();
  // Orden de «Más de» / «Menos de» según la cabecera de columnas (si no está, Más primero).
  const order = Array.from(document.querySelectorAll(sel.totalsHeader), (h) => (/HeaderType-Under/.test(h.className) ? 'under' : 'over'));
  const totalsOrder = order.length >= 2 && order[0] !== order[1] ? order.slice(0, 2) : ['over', 'under'];
  const rows = [];
  document.querySelectorAll(sel.row).forEach((row) => {
    const href = row.querySelector(sel.link)?.getAttribute('href') || '';
    if (row.querySelector(sel.liveTimer) || href.includes('/inplay/')) return; // en vivo: fuera
    const market = row.querySelector(sel.market1x2);
    if (!market) return;
    const tm = row.querySelector(sel.totals);
    rows.push({
      date: text(row.querySelector(sel.date)),
      teams: Array.from(row.querySelectorAll(sel.team), text),
      prices: Array.from(market.querySelectorAll(sel.price), text),
      totals: tm ? { order: totalsOrder, lines: Array.from(tm.querySelectorAll(sel.line), text), prices: Array.from(tm.querySelectorAll(sel.price), text) } : null,
      href,
    });
  });
  return rows;
}

/** Filas leídas → eventos de Contrapeso con el libro de Sportium (solo 1X2). */
export function toEvents(rows, league, now = new Date()) {
  const updated = now.toISOString();
  const out = [];
  for (const r of rows || []) {
    const home = cleanName(r.teams?.[0]);
    const away = cleanName(r.teams?.[1]);
    if (!home || !away || r.teams.length !== 2 || r.prices?.length !== 3) continue;
    const prices = r.prices.map(parseOdd);
    if (prices.includes(null)) continue; // mercado suspendido
    const start = parseSportiumDate(r.date, now);
    if (!start) continue;
    const eventId = String(r.href || '').match(/\/events\/(\d+)/)?.[1] || null;
    const link = eventId ? `${BASE_URL}/apuestas/sports/soccer/events/${eventId}` : `${BASE_URL}/apuestas/sports/soccer/competitions/${SPORTIUM_LEAGUES[league]?.id ?? ''}/matches`;
    out.push(withTotals(h2hEvent({
      id: `sportium-${eventId || `${home}-${away}-${start}`.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
      sportKey: 'sportium', bookKey: 'sportium', bookTitle: 'Sportium',
      league: SPORTIUM_LEAGUES[league]?.name || league, home, away, start, prices, link, updated,
    }), parseTotals(r.totals, link)));
  }
  return out;
}

/** «Goles Totales» de una fila → { line, over, under, link } o null (suspendido o raro). */
export function parseTotals(t, link) {
  if (!t || t.prices?.length !== 2 || t.lines?.length !== 2) return null;
  const lines = t.lines.map((x) => Number(String(x).replace(',', '.')));
  if (lines[0] !== lines[1] || !(lines[0] > 0) || lines[0] % 1 !== 0.5) return null; // solo líneas x,5
  const [a, b] = t.prices.map(parseOdd);
  if (!a || !b) return null;
  const order = t.order?.length === 2 ? t.order : ['over', 'under'];
  const byKey = { [order[0]]: a, [order[1]]: b };
  return { line: lines[0], over: byKey.over, under: byKey.under, link };
}

const MONTHS = { ene: 1, feb: 2, mar: 3, abr: 4, may: 5, jun: 6, jul: 7, ago: 8, sep: 9, sept: 9, set: 9, oct: 10, nov: 11, dic: 12 };
const WEEKDAYS = { dom: 0, lun: 1, mar: 2, mie: 3, jue: 4, vie: 5, sab: 6 };

/**
 * Fecha que muestra Sportium (hora de Madrid) → ISO en UTC.
 * Vistos: "Hoy, 15:00", "Mañana, 20:00", "20 nov, 21:00". También "20 nov 2027, 21:00",
 * "20/11, 21:00" y "Sáb, 18:30".
 */
export function parseSportiumDate(value, now = new Date()) {
  const s = plain(value);
  const time = s.match(/(\d{1,2}):(\d{2})/);
  if (!time) return null;
  const hh = Number(time[1]);
  const mm = Number(time[2]);
  const today = madridDateParts(now);
  let { y, m, d } = today;

  const named = s.match(/(\d{1,2})\s*(?:de\s+)?([a-z]{3,4})\.?(?:\s+(\d{4}))?/);
  const numeric = s.match(/(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?/);
  const weekday = s.match(/^(dom|lun|mar|mie|jue|vie|sab)[a-z]*\b/);

  if (s.startsWith('hoy')) {
    // hoy
  } else if (s.startsWith('manana')) {
    ({ y, m, d } = addDays(today, 1));
  } else if (named && MONTHS[named[2]] !== undefined) {
    d = Number(named[1]);
    m = MONTHS[named[2]];
    y = named[3] ? Number(named[3]) : inferYear(today, m);
  } else if (numeric) {
    d = Number(numeric[1]);
    m = Number(numeric[2]);
    y = numeric[3] ? Number(numeric[3].length === 2 ? `20${numeric[3]}` : numeric[3]) : inferYear(today, m);
  } else if (weekday) {
    const current = new Date(Date.UTC(today.y, today.m - 1, today.d)).getUTCDay();
    ({ y, m, d } = addDays(today, (WEEKDAYS[weekday[1]] - current + 7) % 7));
  } else {
    return null;
  }
  if (m < 1 || m > 12 || d < 1 || d > 31 || hh > 23 || mm > 59) return null;
  return madridWallTimeToUtc(y, m, d, hh, mm).toISOString();
}
