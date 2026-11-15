// Piezas comunes para leer cuotas de webs de casas con un navegador sin ventana (Playwright):
// navegador discreto, bloqueo de lo que no hace falta, reintentos y limpieza de datos.
// Lo usan server/sportium.mjs y server/daznbet.mjs.
//
// Playwright es una dependencia opcional: `npm install` y `npx playwright install chromium`,
// o `channel: 'chrome'` para usar el Chrome instalado. Las casas solo sirven a IPs de España.

export const TIME_ZONE = 'Europe/Madrid';

const BLOCKED_TYPES = new Set(['image', 'font', 'media', 'texttrack', 'eventsource', 'manifest']);
const BLOCKED_HOSTS = /(fullstory|googletagmanager|google-analytics|doubleclick|facebook|hotjar|tp-eye|server-side-tagging|cookiebot|onetrust|clarity)\./i;

// ───────────────────────────── Fuente genérica ─────────────────────────────

/**
 * Fuente de cuotas que lee una web liga a liga. Cada casa aporta:
 * - catalog: { clave: { name, ... } } con las ligas que sabe leer.
 * - scrapeLeague(browser, key, timeoutMs): filas leídas de la página de esa liga.
 * - toEvents(rows, key, now): filas → eventos del modelo interno.
 * `leagues` es la selección del .env (por defecto, todo el catálogo).
 * fetchEvents() devuelve { events, errors }. Sin Playwright avisa y no rompe.
 */
export function createBrowserSource({
  name, catalog, scrapeLeague, toEvents,
  leagues = Object.keys(catalog), channel = '', maxAttempts = 2, timeoutMs = 25000, concurrency = 3,
  loadPlaywright = () => import('playwright'), log = console.log,
}) {
  const available = catalog;
  const chosen = (leagues || Object.keys(catalog)).map((l) => String(l).toLowerCase()).filter((l) => available[l]);
  let chromium = null;
  let missing = null;

  async function getChromium() {
    if (chromium || missing) return chromium;
    try {
      chromium = (await loadPlaywright()).chromium;
    } catch {
      missing = `${name}: falta Playwright. Ejecuta «npm install» y «npx playwright install chromium» (o usa el Chrome instalado con *_CHANNEL=chrome).`;
    }
    return chromium;
  }

  async function fetchEvents() {
    const pw = await getChromium();
    if (!pw) return { events: [], errors: [missing] };
    if (!chosen.length) return { events: [], errors: [`${name}: no hay ninguna liga válida configurada.`] };

    const browser = await pw.launch({ headless: true, ...(channel ? { channel } : {}) });
    try {
      const results = await mapLimit(chosen, concurrency, (league) => withRetry(
        () => scrapeLeague(browser, league, timeoutMs),
        maxAttempts,
        (attempt, err) => log(`[${name.toLowerCase().replace(/\s+/g, '')}] ${league}: intento ${attempt}/${maxAttempts} fallido: ${errorMessage(err)}`),
      ));
      const now = new Date();
      const events = [];
      const errors = [];
      results.forEach((r, i) => {
        if (r.ok) events.push(...toEvents(r.value, chosen[i], now));
        else errors.push(`${name} ${available[chosen[i]].name}: ${errorMessage(r.error)}`);
      });
      return { events: dedupeById(events), errors };
    } finally {
      await browser.close().catch(() => {});
    }
  }

  return { fetchEvents, leagues: chosen };
}

// ───────────────────────────── Navegador ─────────────────────────────

/** Contexto con aspecto de Chrome de escritorio en Windows, en español y hora de Madrid. */
export async function newStealthContext(browser) {
  // El UA lleva la versión real del navegador para que cuadre con las cabeceras sec-ch-ua.
  const major = browser.version().split('.')[0] || '131';
  const context = await browser.newContext({
    userAgent: `Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${major}.0.0.0 Safari/537.36`,
    locale: 'es-ES',
    timezoneId: TIME_ZONE, // las webs muestran la hora de Madrid aunque el servidor esté en UTC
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

/**
 * Bloquea imágenes, fuentes, vídeo, iframes y rastreadores. Las hojas de estilo no se
 * descargan, pero se responden con un CSS vacío: algunas webs (Playtech) esperan a que
 * carguen y, si se abortan, no pintan nada.
 */
export async function installBlocking(page) {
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
export async function loadLazyRows(page, rowSelector) {
  let previous = -1;
  for (let i = 0; i < 6; i++) {
    const count = await page.locator(rowSelector).count();
    if (count === previous) return;
    previous = count;
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await page.waitForTimeout(700);
  }
}

// ───────────────────────────── Limpieza ─────────────────────────────

/** Quita saltos de línea, espacios duros y espacios repetidos o sobrantes. */
export function cleanName(value) {
  return String(value ?? '').replace(/[\s ​]+/g, ' ').trim();
}

/** "2.10" | "2,10" | " 2.10\n" → 2.1. null si no es una cuota válida (> 1). */
export function parseOdd(value) {
  const n = Number(String(value ?? '').replace(/\s+/g, '').replace(',', '.'));
  return Number.isFinite(n) && n > 1 ? Math.round(n * 1000) / 1000 : null;
}

/** Texto en minúsculas, sin tildes y con espacios simples. */
export const plain = (value) => String(value ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ').trim();

// ───────────────────────────── Fechas en hora de Madrid ─────────────────────────────

export function madridDateParts(date) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: TIME_ZONE, year: 'numeric', month: '2-digit', day: '2-digit' })
    .formatToParts(date).map((x) => [x.type, x.value]));
  return { y: Number(p.year), m: Number(p.month), d: Number(p.day) };
}

export function addDays({ y, m, d }, days) {
  const t = new Date(Date.UTC(y, m - 1, d + days));
  return { y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate() };
}

/** Un partido de «5 ene» visto en diciembre es del año siguiente. */
export const inferYear = (today, month) => (month < today.m - 1 ? today.y + 1 : today.y);

/** Minutos que Madrid va por delante de UTC en ese instante (60 en invierno, 120 en verano). */
function madridOffsetMinutes(instant) {
  const name = new Intl.DateTimeFormat('en-US', { timeZone: TIME_ZONE, timeZoneName: 'longOffset' })
    .formatToParts(instant).find((p) => p.type === 'timeZoneName')?.value || 'GMT+01:00';
  const match = name.match(/GMT([+-])(\d{2}):?(\d{2})?/);
  if (!match) return 60;
  return (match[1] === '-' ? -1 : 1) * (Number(match[2]) * 60 + Number(match[3] || 0));
}

/** Fecha y hora de Madrid → instante UTC (tiene en cuenta el cambio de hora). */
export function madridWallTimeToUtc(y, m, d, hh, mm) {
  const asUtc = Date.UTC(y, m - 1, d, hh, mm);
  const first = new Date(asUtc - madridOffsetMinutes(new Date(asUtc)) * 60000);
  return new Date(asUtc - madridOffsetMinutes(first) * 60000);
}

// ───────────────────────────── Utilidades ─────────────────────────────

export async function withRetry(task, maxAttempts, onFail) {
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

export async function mapLimit(items, limit, fn) {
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

export function dedupeById(events) {
  const seen = new Map();
  for (const e of events) seen.set(e.id, e);
  return [...seen.values()];
}

export const errorMessage = (err) => (err instanceof Error ? err.message : String(err)).split('\n')[0];

/**
 * Añade a un evento de h2hEvent el mercado más/menos goles (tot:<línea>) de la misma casa.
 * totals: { line, over, under, link } o null (entonces no cambia nada).
 */
export function withTotals(ev, totals) {
  if (!totals || !(totals.line > 0) || !(totals.over > 1) || !(totals.under > 1)) return ev;
  const mk = `tot:${totals.line}`;
  const link = totals.link || ev.books[0].link;
  ev.markets[mk] = ['over', 'under'];
  ev.books[0].m[mk] = { over: { back: totals.over, link }, under: { back: totals.under, link } };
  return ev;
}

/** Evento del modelo interno con un solo libro 1X2 de una casa. */
export function h2hEvent({ id, sportKey, bookKey, bookTitle, league, home, away, start, prices: [p1, px, p2], link, updated }) {
  return {
    id, sport: 'soccer', sportKey, league, home, away, start,
    markets: { h2h: ['home', 'draw', 'away'] },
    books: [{
      key: bookKey, title: bookTitle, exchange: false, updated, link,
      m: { h2h: { home: { back: p1, link }, draw: { back: px, link }, away: { back: p2, link } } },
    }],
  };
}
