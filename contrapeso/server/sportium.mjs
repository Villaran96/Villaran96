// Cuotas de Sportium (sportium.es, plataforma Playtech) leídas con un navegador sin ventana.
//
// Ninguna API de cuotas trae la versión española de Sportium, así que se lee su web:
// el mercado 1X2 («Ganador (1X2)») de los partidos PREPARTIDO de las ligas elegidas.
//
// Por qué se lee la página y no un JSON (comprobado en noviembre de 2026): el sportsbook
// de Playtech no pide los partidos por XHR/Fetch. Abre un socket.io en
// wss://sportswidget.sportium.es/vws/ que solo avisa de versiones y el contenido llega en
// binario, descodificado por un módulo WASM. Se leen las clases estables `ta-*` del widget.
//
// Optimización: se bloquean imágenes, fuentes, vídeo, iframes, Service Workers y
// rastreadores. Las hojas de estilo se responden con un CSS vacío (si se abortan, el
// widget espera su `onload` y no pinta los partidos). Siempre headless.
//
// Necesita Playwright (dependencia opcional): `npm install` y `npx playwright install chromium`,
// o SPORTIUM_CHANNEL=chrome para usar el Chrome instalado. Sportium solo sirve a IPs de España.

const BASE_URL = 'https://www.sportium.es';
const TIME_ZONE = 'Europe/Madrid';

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
};
const READY_SELECTOR = `${SEL.row} ${SEL.market1x2} ${SEL.price}`;

const BLOCKED_TYPES = new Set(['image', 'font', 'media', 'texttrack', 'eventsource', 'manifest']);
const BLOCKED_HOSTS = /(fullstory|googletagmanager|google-analytics|doubleclick|facebook|hotjar|tp-eye|server-side-tagging|cookiebot)\./i;

// ───────────────────────────── Fuente para el oddsfeed ─────────────────────────────

/**
 * Fuente de Sportium. `fetchEvents()` devuelve { events, errors } en el modelo interno.
 * Si Playwright no está instalado, avisa y no hace nada (el resto de fuentes sigue).
 */
export function createSportium({
  leagues = Object.keys(SPORTIUM_LEAGUES), channel = '', maxAttempts = 2, timeoutMs = 25000, concurrency = 3,
  loadPlaywright = () => import('playwright'), log = console.log,
} = {}) {
  const chosen = leagues.map((l) => String(l).toLowerCase()).filter((l) => SPORTIUM_LEAGUES[l]);
  let chromium = null;
  let missing = null;

  async function getChromium() {
    if (chromium || missing) return chromium;
    try {
      chromium = (await loadPlaywright()).chromium;
    } catch {
      missing = 'Sportium: falta Playwright. Ejecuta «npm install» y «npx playwright install chromium» (o pon SPORTIUM_CHANNEL=chrome).';
    }
    return chromium;
  }

  async function fetchEvents() {
    const errors = [];
    const pw = await getChromium();
    if (!pw) return { events: [], errors: [missing] };
    if (!chosen.length) return { events: [], errors: ['Sportium: SPORTIUM_LEAGUES no tiene ninguna liga válida.'] };

    const browser = await pw.launch({ headless: true, ...(channel ? { channel } : {}) });
    try {
      const results = await mapLimit(chosen, concurrency, (league) => withRetry(
        () => scrapeLeague(browser, league, timeoutMs),
        maxAttempts,
        (attempt, err) => log(`[sportium] ${league}: intento ${attempt}/${maxAttempts} fallido: ${errorMessage(err)}`),
      ));
      const now = new Date();
      const events = [];
      results.forEach((r, i) => {
        if (r.ok) events.push(...toEvents(r.value, chosen[i], now));
        else errors.push(`Sportium ${SPORTIUM_LEAGUES[chosen[i]].name}: ${errorMessage(r.error)}`);
      });
      return { events: dedupe(events), errors };
    } finally {
      await browser.close().catch(() => {});
    }
  }

  return { fetchEvents, leagues: chosen };
}

// ───────────────────────────── Una liga ─────────────────────────────

async function scrapeLeague(browser, league, timeoutMs) {
  const context = await newStealthContext(browser);
  try {
    const page = await context.newPage();
    await installBlocking(page);
    const url = `${BASE_URL}/apuestas/sports/soccer/competitions/${SPORTIUM_LEAGUES[league].id}/matches`;
    const res = await page.goto(url, { waitUntil: 'domcontentloaded', timeout: timeoutMs });
    if (res && res.status() >= 400) throw new Error(`HTTP ${res.status()}`);

    const hasOdds = await page.waitForSelector(READY_SELECTOR, { state: 'attached', timeout: timeoutMs }).then(() => true, () => false);
    if (!hasOdds) {
      if (await page.$(SEL.app)) return []; // la web cargó, pero la liga no tiene partidos abiertos
      throw new Error('la web no cargó (posible bloqueo de Playtech)');
    }
    await loadLazyRows(page);
    return await page.evaluate(extractRows, SEL);
  } finally {
    await context.close().catch(() => {});
  }
}

async function newStealthContext(browser) {
  // El UA lleva la versión real del navegador para que cuadre con las cabeceras sec-ch-ua.
  const major = browser.version().split('.')[0] || '131';
  const context = await browser.newContext({
    userAgent: `Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${major}.0.0.0 Safari/537.36`,
    locale: 'es-ES',
    timezoneId: TIME_ZONE, // la web muestra la hora de Madrid aunque el servidor esté en UTC
    viewport: { width: 1366, height: 768 },
    serviceWorkers: 'block',
    extraHTTPHeaders: { 'Accept-Language': 'es-ES,es;q=0.9,en;q=0.8' },
  });
  await context.addInitScript(() => {
    Object.defineProperty(navigator, 'webdriver', { get: () => undefined });
    Object.defineProperty(navigator, 'platform', { get: () => 'Win32' });
  });
  return context;
}

async function installBlocking(page) {
  await page.route('**/*', (route) => {
    const req = route.request();
    const type = req.resourceType();
    if (BLOCKED_TYPES.has(type)) return route.abort();
    if (type === 'stylesheet') return route.fulfill({ status: 200, contentType: 'text/css', body: '' });
    if (type === 'document' && req.frame().parentFrame() !== null) return route.abort(); // iframes
    if (BLOCKED_HOSTS.test(new URL(req.url()).hostname)) return route.abort();
    return route.continue();
  });
}

/** Baja por la página hasta que no aparezcan filas nuevas (máx. 6 pasadas). */
async function loadLazyRows(page) {
  let previous = -1;
  for (let i = 0; i < 6; i++) {
    const count = await page.locator(SEL.row).count();
    if (count === previous) return;
    previous = count;
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await page.waitForTimeout(700);
  }
}

/** Se ejecuta dentro de la página: filas prepartido con fecha, equipos, cuotas 1X2 y enlace. */
function extractRows(sel) {
  const text = (el) => ((el && el.textContent) || '').trim();
  const rows = [];
  document.querySelectorAll(sel.row).forEach((row) => {
    const href = row.querySelector(sel.link)?.getAttribute('href') || '';
    if (row.querySelector(sel.liveTimer) || href.includes('/inplay/')) return; // en vivo: fuera
    const market = row.querySelector(sel.market1x2);
    if (!market) return;
    rows.push({
      date: text(row.querySelector(sel.date)),
      teams: Array.from(row.querySelectorAll(sel.team), text),
      prices: Array.from(market.querySelectorAll(sel.price), text),
      href,
    });
  });
  return rows;
}

// ───────────────────────────── Al modelo interno ─────────────────────────────

/** Filas leídas → eventos de Contrapeso con el libro de Sportium (solo 1X2). */
export function toEvents(rows, league, now = new Date()) {
  const updated = now.toISOString();
  const out = [];
  for (const r of rows || []) {
    const home = cleanName(r.teams?.[0]);
    const away = cleanName(r.teams?.[1]);
    if (!home || !away || r.teams.length !== 2 || r.prices?.length !== 3) continue;
    const [p1, px, p2] = r.prices.map(parseOdd);
    if (p1 === null || px === null || p2 === null) continue; // mercado suspendido
    const start = parseSportiumDate(r.date, now);
    if (!start) continue;
    const eventId = String(r.href || '').match(/\/events\/(\d+)/)?.[1] || null;
    const link = eventId ? `${BASE_URL}/apuestas/sports/soccer/events/${eventId}` : `${BASE_URL}/apuestas/sports/soccer/competitions/${SPORTIUM_LEAGUES[league]?.id ?? ''}/matches`;
    out.push({
      id: `sportium-${eventId || `${home}-${away}-${start}`.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
      sport: 'soccer',
      sportKey: 'sportium',
      league: SPORTIUM_LEAGUES[league]?.name || league,
      home,
      away,
      start,
      markets: { h2h: ['home', 'draw', 'away'] },
      books: [{
        key: 'sportium', title: 'Sportium', exchange: false, updated, link,
        m: { h2h: { home: { back: p1, link }, draw: { back: px, link }, away: { back: p2, link } } },
      }],
    });
  }
  return out;
}

/** Quita saltos de línea, espacios duros y espacios repetidos o sobrantes. */
export function cleanName(value) {
  return String(value ?? '').replace(/[\s ​]+/g, ' ').trim();
}

/** "2.10" | "2,10" | " 2.10\n" → 2.1. null si no es una cuota válida (> 1). */
export function parseOdd(value) {
  const n = Number(String(value ?? '').replace(/\s+/g, '').replace(',', '.'));
  return Number.isFinite(n) && n > 1 ? Math.round(n * 1000) / 1000 : null;
}

const MONTHS = { ene: 1, feb: 2, mar: 3, abr: 4, may: 5, jun: 6, jul: 7, ago: 8, sep: 9, sept: 9, set: 9, oct: 10, nov: 11, dic: 12 };
const WEEKDAYS = { dom: 0, lun: 1, mar: 2, mie: 3, jue: 4, vie: 5, sab: 6 };

/**
 * Fecha que muestra Sportium (hora de Madrid) → ISO en UTC.
 * Vistos: "Hoy, 15:00", "Mañana, 20:00", "20 nov, 21:00". También "20 nov 2027, 21:00",
 * "20/11, 21:00" y "Sáb, 18:30".
 */
export function parseSportiumDate(value, now = new Date()) {
  const s = String(value ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ').trim();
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

function madridDateParts(date) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: TIME_ZONE, year: 'numeric', month: '2-digit', day: '2-digit' })
    .formatToParts(date).map((x) => [x.type, x.value]));
  return { y: Number(p.year), m: Number(p.month), d: Number(p.day) };
}

function addDays({ y, m, d }, days) {
  const t = new Date(Date.UTC(y, m - 1, d + days));
  return { y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate() };
}

/** Un partido de «5 ene» visto en diciembre es del año siguiente. */
const inferYear = (today, month) => (month < today.m - 1 ? today.y + 1 : today.y);

/** Minutos que Madrid va por delante de UTC en ese instante (60 en invierno, 120 en verano). */
function madridOffsetMinutes(instant) {
  const name = new Intl.DateTimeFormat('en-US', { timeZone: TIME_ZONE, timeZoneName: 'longOffset' })
    .formatToParts(instant).find((p) => p.type === 'timeZoneName')?.value || 'GMT+01:00';
  const match = name.match(/GMT([+-])(\d{2}):?(\d{2})?/);
  if (!match) return 60;
  return (match[1] === '-' ? -1 : 1) * (Number(match[2]) * 60 + Number(match[3] || 0));
}

function madridWallTimeToUtc(y, m, d, hh, mm) {
  const asUtc = Date.UTC(y, m - 1, d, hh, mm);
  const first = new Date(asUtc - madridOffsetMinutes(new Date(asUtc)) * 60000);
  return new Date(asUtc - madridOffsetMinutes(first) * 60000); // segunda pasada por el cambio de hora
}

// ───────────────────────────── Utilidades ─────────────────────────────

async function withRetry(task, maxAttempts, onFail) {
  let lastError;
  for (let attempt = 1; attempt <= Math.max(1, maxAttempts); attempt++) {
    try {
      return { ok: true, value: await task() };
    } catch (err) {
      lastError = err;
      onFail(attempt, err);
      if (attempt < maxAttempts) await new Promise((r) => setTimeout(r, 1500 + Math.random() * 1500));
    }
  }
  return { ok: false, error: lastError };
}

async function mapLimit(items, limit, fn) {
  const out = new Array(items.length);
  let next = 0;
  const worker = async () => {
    while (next < items.length) {
      const i = next++;
      out[i] = await fn(items[i]);
    }
  };
  await Promise.all(Array.from({ length: Math.min(Math.max(1, limit), items.length) }, worker));
  return out;
}

function dedupe(events) {
  const seen = new Map();
  for (const e of events) seen.set(e.id, e);
  return [...seen.values()];
}

const errorMessage = (err) => (err instanceof Error ? err.message : String(err)).split('\n')[0];
