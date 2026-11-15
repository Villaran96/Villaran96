// Enlaces directos a Betfair.es: el número del mercado «Cuotas del partido» de cada partido,
// leído de la página pública de cada liga con un navegador sin ventana (igual que Sportium).
//
// Para qué: el botón de Betfair de Contrapeso abre ese mercado (Local / Empate / Visitante)
// y no la portada, aunque no esté instalada la extensión (también en el móvil). Con la
// extensión, además, se marca la selección en contra y se escribe el importe.
//
// No se leen cuotas ni se usa ninguna API interna: solo los enlaces que la página enseña a
// cualquiera (a.mod-link con data-market-id). Se repite cada BETFAIR_LINKS_MINUTES.

import {
  createBrowserSource, newStealthContext, installBlocking, cleanName, plain,
  madridDateParts, addDays, inferYear, madridWallTimeToUtc,
} from './scraper.mjs';

export const BETFAIR_ES = 'https://www.betfair.es/exchange/plus';

/** Competiciones de Betfair.es (id de /x-apuestas-<id>). Coinciden con js/links.js. */
export const BETFAIR_ES_LEAGUES = {
  laliga: { id: 117, name: 'La Liga' },
  premier: { id: 10932509, name: 'Premier League' },
  seriea: { id: 81, name: 'Serie A' },
  bundesliga: { id: 59, name: 'Bundesliga' },
  ligue1: { id: 55, name: 'Ligue 1' },
  champions: { id: 228, name: 'Champions League' },
  europa: { id: 2005, name: 'Europa League' },
};

/** Selectores de la web de Betfair.es. Si cambia el diseño, se arregla aquí. */
const SEL = {
  event: 'a.mod-link[data-link-type="EVENT"][data-market-id]',
  team: 'ul.runners li.name',
  date: '.bf-livescores-start-date',
  label: '.label',
  loaded: '#ssc-lsec, .ssc-lif, bf-coupon-table, .coupon-table',
  next: 'a.coupon-page-navigation__link--next:not(.coupon-page-navigation__link--disabled)',
};
const MAX_PAGES = 3;

/** Fuente para el oddsfeed: `fetchEvents()` → { events: enlaces, errors }. */
export function createBetfairLinks(opts = {}) {
  return createBrowserSource({ ...opts, name: 'Betfair.es (enlaces)', catalog: BETFAIR_ES_LEAGUES, scrapeLeague, toEvents: toLinks });
}

async function scrapeLeague(browser, league, timeoutMs) {
  const context = await newStealthContext(browser);
  try {
    const page = await context.newPage();
    await installBlocking(page);
    const res = await page.goto(`${BETFAIR_ES}/es/f%C3%BAtbol/x-apuestas-${BETFAIR_ES_LEAGUES[league].id}`, { waitUntil: 'domcontentloaded', timeout: timeoutMs });
    if (res && res.status() >= 400) throw new Error(`HTTP ${res.status()}`);
    const found = await page.waitForSelector(SEL.event, { state: 'attached', timeout: timeoutMs }).then(() => true, () => false);
    if (!found) {
      if (await page.$(SEL.loaded)) return []; // la web cargó, pero la liga no tiene partidos abiertos
      throw new Error('la web no cargó');
    }
    await page.waitForTimeout(800); // terminan de pintarse los últimos partidos
    const rows = await page.evaluate(extractRows, SEL);
    for (let i = 1; i < MAX_PAGES; i++) {
      const next = await page.$(SEL.next);
      if (!next) break;
      const first = await page.$eval(SEL.event, (a) => a.getAttribute('data-market-id')).catch(() => null);
      await next.click();
      await page.waitForFunction(([sel, before]) => document.querySelector(sel)?.getAttribute('data-market-id') !== before, [SEL.event, first], { timeout: 8000 }).catch(() => {});
      rows.push(...await page.evaluate(extractRows, SEL));
    }
    return rows;
  } finally {
    await context.close().catch(() => {});
  }
}

/** Se ejecuta dentro de la página: un objeto por partido con su mercado, equipos y hora. */
function extractRows(sel) {
  const text = (el) => ((el && (el.getAttribute('title') || el.textContent)) || '').trim();
  return Array.from(document.querySelectorAll(sel.event), (a) => {
    const date = a.querySelector(sel.date);
    return {
      marketId: a.getAttribute('data-market-id') || '',
      eventId: a.getAttribute('data-event-or-meeting-id') || '',
      teams: Array.from(a.querySelectorAll(sel.team), text),
      date: text(date?.querySelector(sel.label)) || text(date),
      live: !!date && /in-play/.test(date.className),
    };
  });
}

/** Filas leídas → enlaces { id, home, away, start, marketId, eventId, url, league }. */
export function toLinks(rows, league, now = new Date()) {
  const out = [];
  for (const r of rows || []) {
    if (r.live || !/^1\.\d+$/.test(r.marketId || '') || r.teams?.length !== 2) continue;
    const home = cleanName(r.teams[0]);
    const away = cleanName(r.teams[1]);
    const start = parseBetfairDate(r.date, now);
    if (!home || !away || !start) continue;
    out.push({
      id: `bfes-${r.marketId}`,
      league: BETFAIR_ES_LEAGUES[league]?.name || league,
      home, away, start,
      marketId: r.marketId,
      eventId: /^\d+$/.test(r.eventId || '') ? r.eventId : null,
      url: betfairMarketUrl(r.marketId),
    });
  }
  return out;
}

/** Página del mercado en Betfair.es (la que enseña Local / Empate / Visitante). */
export const betfairMarketUrl = (marketId) => `${BETFAIR_ES}/football/market/${marketId}`;

const MONTHS = { ene: 1, jan: 1, feb: 2, mar: 3, abr: 4, apr: 4, may: 5, jun: 6, jul: 7, ago: 8, aug: 8, sep: 9, sept: 9, set: 9, oct: 10, nov: 11, dic: 12, dec: 12 };

/**
 * Fecha que enseña Betfair.es (hora de Madrid) → ISO en UTC.
 * Visto: "nov. 21 16:15". También "21 nov 16:15", "Hoy 21:00" y "Mañana 14:00".
 */
export function parseBetfairDate(value, now = new Date()) {
  const s = plain(value);
  const time = s.match(/(\d{1,2}):(\d{2})/);
  if (!time) return null;
  const hh = Number(time[1]);
  const mm = Number(time[2]);
  const today = madridDateParts(now);
  let { y, m, d } = today;
  const monthFirst = s.match(/\b([a-z]{3,4})\.?\s+(\d{1,2})(?![\d:])/);
  const dayFirst = s.match(/\b(\d{1,2})\s+(?:de\s+)?([a-z]{3,4})\.?(?:\s|$)/);
  if (/^hoy\b/.test(s)) {
    // hoy
  } else if (/^manana\b/.test(s)) {
    ({ y, m, d } = addDays(today, 1));
  } else if (monthFirst && MONTHS[monthFirst[1]]) {
    m = MONTHS[monthFirst[1]];
    d = Number(monthFirst[2]);
    y = inferYear(today, m);
  } else if (dayFirst && MONTHS[dayFirst[2]]) {
    m = MONTHS[dayFirst[2]];
    d = Number(dayFirst[1]);
    y = inferYear(today, m);
  } else {
    return null;
  }
  if (d < 1 || d > 31 || hh > 23 || mm > 59) return null;
  return madridWallTimeToUtc(y, m, d, hh, mm).toISOString();
}
