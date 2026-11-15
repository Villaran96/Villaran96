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
  option: '.market-type-filter .option-list-item',
  price: 'td.coupon-runners button',
};

/**
 * Mercados que se leen, con el texto del selector de la página de la liga. La página abre
 * con «Cuotas de partido» (1X2); al elegir otro, cada partido enseña el número de ese mercado.
 * Las claves son las de Contrapeso (js/odds.js): h2h, btts, tot:<línea>.
 */
export const BETFAIR_ES_MARKETS = [
  ['btts', 'Marcan ambos equipos'],
  ['tot:1.5', 'Más/menos de 1.5 goles'],
  ['tot:2.5', 'Más/menos de 2.5 goles'],
  ['tot:3.5', 'Más/menos de 3.5 goles'],
  ['tot:4.5', 'Más/menos de 4.5 goles'],
];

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
    // El resto de mercados: se elige cada uno en el selector y se apunta su número por partido.
    const seen = new Set(rows.map((r) => r.marketId)); // un número solo vale para un tipo de mercado
    const listSig = (sel) => Array.from(document.querySelectorAll(sel), (a) => a.getAttribute('data-market-id')).join(',');
    for (const [mk, label] of BETFAIR_ES_MARKETS) {
      const before = await page.evaluate(listSig, SEL.event);
      const picked = await page.$$eval(SEL.option, (items, text) => {
        const item = items.find((x) => x.textContent.trim() === text);
        if (item) item.click();
        return !!item;
      }, label);
      if (!picked) continue;
      // Se espera a que cambie la lista (si ningún partido tiene ese mercado abierto, se vacía)
      // y a que termine de pintarse.
      const changed = await page.waitForFunction(([sel, prev]) => Array.from(document.querySelectorAll(sel), (a) => a.getAttribute('data-market-id')).join(',') !== prev,
        [SEL.event, before], { timeout: 6000 }).then(() => true, () => false);
      if (!changed) continue;
      await page.waitForTimeout(1200);
      const view = await page.evaluate(extractRows, SEL);
      const byEvent = new Map(view.map((v) => [v.eventId, v]));
      for (const r of rows) {
        const v = byEvent.get(r.eventId);
        if (!v || !v.marketId || seen.has(v.marketId)) continue;
        r.markets[mk] = v.marketId;
        if (Object.keys(v.prices[''] || {}).length) r.prices[mk] = v.prices[''];
        seen.add(v.marketId);
      }
    }
    for (const r of rows) {
      if (Object.keys(r.prices[''] || {}).length) r.prices.h2h = r.prices[''];
      delete r.prices[''];
    }
    return rows;
  } finally {
    await context.close().catch(() => {});
  }
}

/**
 * Se ejecuta dentro de la página: un objeto por partido con su mercado, equipos, hora y las
 * mejores cuotas del mercado que se ve (prices[''] = { selección: { back, backSize, lay, laySize } }).
 * Las selecciones salen de la cabecera de la tabla («1 X 2», «Menos 2.5 / Más 2.5», «Sí / No»).
 */
function extractRows(sel) {
  const text = (el) => ((el && (el.getAttribute('title') || el.textContent)) || '').trim();
  const num = (s) => {
    const n = Number(String(s || '').replace(/[€\s]/g, '').replace(/,(?=\d{3}\b)/g, '').replace(',', '.'));
    return Number.isFinite(n) && n > 0 ? n : null;
  };
  const keyOf = (label) => {
    const s = label.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim();
    if (s === '1') return 'home';
    if (s === 'x') return 'draw';
    if (s === '2') return 'away';
    if (/^menos\b/.test(s)) return 'under';
    if (/^mas\b/.test(s)) return 'over';
    if (s === 'si') return 'yes';
    if (s === 'no') return 'no';
    return null;
  };
  return Array.from(document.querySelectorAll(sel.event), (a) => {
    const date = a.querySelector(sel.date);
    const tr = a.closest('tr');
    const heads = Array.from(tr?.closest('table')?.querySelectorAll('th') || [], (th) => th.textContent.trim())
      .map(keyOf).filter(Boolean);
    const view = {};
    const buttons = Array.from(tr?.querySelectorAll(sel.price) || []);
    // Dos botones por selección (a favor y en contra), en el orden de la cabecera.
    if (heads.length && buttons.length === heads.length * 2) {
      const read = (b) => Array.from(b.querySelectorAll('label'), (l) => l.textContent.trim());
      heads.forEach((ok, i) => {
        const [bp, bs] = read(buttons[i * 2]);
        const [lp, ls] = read(buttons[i * 2 + 1]);
        const p = { back: num(bp), backSize: num(bs), lay: num(lp), laySize: num(ls) };
        if (p.back || p.lay) view[ok] = p;
      });
    }
    return {
      marketId: a.getAttribute('data-market-id') || '',
      eventId: a.getAttribute('data-event-or-meeting-id') || '',
      href: a.getAttribute('href') || '',
      teams: Array.from(a.querySelectorAll(sel.team), text),
      date: text(date?.querySelector(sel.label)) || text(date),
      live: !!date && /in-play/.test(date.className),
      markets: {},
      prices: { '': view },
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
      // Página del partido con todos sus mercados (para los que no tienen número aquí).
      eventUrl: betfairEventUrl(r.href),
      // Número de mercado de cada tipo de apuesta (h2h es el de «Cuotas del partido»).
      markets: Object.fromEntries([['h2h', r.marketId], ...Object.entries(r.markets || {}).filter(([, id]) => /^1\.\d+$/.test(id))]),
      // Libro de Betfair.es con las cuotas en contra que enseña la página (null si no hay).
      book: exchangeBook(r, now),
    });
  }
  return out;
}

const SELECTIONS = { h2h: ['home', 'draw', 'away'], btts: ['yes', 'no'] };
const selectionsOf = (mk) => SELECTIONS[mk] || (mk.startsWith('tot:') ? ['over', 'under'] : []);

/**
 * Libro del modelo interno para Betfair.es (igual que el de su API, server/betfair.mjs):
 * m[mercado][selección] = { lay, size, back }; ids[mercado] = número de mercado.
 */
function exchangeBook(r, now) {
  const m = {};
  const ids = {};
  for (const [mk, view] of Object.entries(r.prices || {})) {
    const marketId = mk === 'h2h' ? r.marketId : r.markets?.[mk];
    if (!/^1\.\d+$/.test(marketId || '')) continue;
    for (const ok of selectionsOf(mk)) {
      const p = view?.[ok];
      if (!p?.lay) continue;
      (m[mk] ||= {})[ok] = { lay: p.lay, size: p.laySize ?? null, back: p.back ?? null };
    }
    if (m[mk]) ids[mk] = marketId;
  }
  if (!Object.keys(m).length) return null;
  return {
    key: 'betfair_es', title: 'Betfair.es', exchange: true, updated: now.toISOString(),
    link: betfairMarketUrl(r.marketId), m, ids, eventId: /^\d+$/.test(r.eventId || '') ? r.eventId : null,
  };
}

/** Página del mercado en Betfair.es (la que enseña Local / Empate / Visitante). */
export const betfairMarketUrl = (marketId) => `${BETFAIR_ES}/football/market/${marketId}`;

/** Página del partido a partir del enlace relativo de la lista («es/fútbol/…-apuestas-<id>»). */
export function betfairEventUrl(href) {
  const path = String(href || '').replace(/^\/+/, '').replace(/^exchange\/plus\//, '');
  if (!/^es\/[^?#]*-apuestas-\d+$/.test(path)) return null;
  let decoded = path;
  try { decoded = decodeURI(path); } catch { /* tal cual */ }
  return `${BETFAIR_ES}/${encodeURI(decoded)}`;
}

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
