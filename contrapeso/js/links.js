// Enlaces directos al partido en la casa y en Betfair.es.
//
// Hay tres niveles, del mejor al peor:
// 1. «partido»: la fuente de cuotas da la dirección exacta (odds-api.io da la del partido
//    y a veces la de la apuesta; la API de Betfair.es da el número de mercado).
// 2. «búsqueda»: la web abre el buscador de la casa con el equipo ya escrito. La
//    dirección de búsqueda de cada casa se aprende pegando una búsqueda real.
// 3. «portada»: se abre la casa y se copia el partido para pegarlo en su buscador.
//
// Sin DOM: lo usan la web y el servidor.

/** Equipo con el que se aprende la dirección de búsqueda de cada casa. */
export const SAMPLE_TEAM = 'Sevilla';

/** Casas cuya búsqueda se puede configurar (clave del catálogo, nombre). */
export const LINK_BOOKS = [
  ['bet365', 'Bet365'], ['winamax', 'Winamax'], ['daznbet', 'DAZN Bet'], ['sportium', 'Sportium'], ['retabet', 'Retabet'], ['betfair', 'Betfair.es'],
];

const isHttps = (u) => /^https:\/\/[^\s/]+\.[^\s/]+/i.test(String(u || '').trim());

/**
 * Plantilla de búsqueda a partir de la dirección que sale al buscar `sample` en la
 * casa: «https://casa.es/buscar?q=Sevilla» → «https://casa.es/buscar?q={query}».
 */
export function learnSearch(url, sample = SAMPLE_TEAM) {
  const u = String(url || '').trim();
  if (!isHttps(u)) return null;
  const variants = [sample, encodeURIComponent(sample), sample.toLowerCase(), sample.toUpperCase()];
  for (const v of variants) {
    const i = u.indexOf(v);
    if (i > 0) return `${u.slice(0, i)}{query}${u.slice(i + v.length)}`;
  }
  const i = u.toLowerCase().indexOf(sample.toLowerCase());
  return i > 0 ? `${u.slice(0, i)}{query}${u.slice(i + sample.length)}` : null;
}

/**
 * Plantilla de Betfair.es a partir de la dirección de cualquier mercado o partido:
 * el número de mercado (1.234567890) pasa a {marketId}; si no hay, el último número
 * largo (el del partido) pasa a {eventId}.
 */
export function learnBetfair(url) {
  const u = String(url || '').trim();
  if (!isHttps(u) || !/betfair/i.test(u)) return null;
  const market = u.match(/1\.\d{6,}/);
  if (market) {
    // «…/exchange/plus/football/market/1.234» vale para cualquier deporte cambiando el nombre.
    const generic = u.replace(market[0], '{marketId}').replace(/\/exchange\/plus\/(football|tennis|basketball)\/market\//i, '/exchange/plus/{sport}/market/');
    return { template: generic, kind: 'market' };
  }
  const nums = [...u.matchAll(/\d{6,}/g)];
  if (nums.length) {
    const last = nums[nums.length - 1];
    return { template: `${u.slice(0, last.index)}{eventId}${u.slice(last.index + last[0].length)}`, kind: 'event' };
  }
  return null;
}

/** Quita lo que estorba al buscar un equipo («Sevilla FC» → «Sevilla»). */
export function searchTerm(team) {
  const cleaned = String(team || '')
    .replace(/\b(FC|CF|CD|UD|SD|RCD|AC|AS|SS|SC|AFC|CA|RC|SAD|Club)\b\.?/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return cleaned || String(team || '').trim();
}

export function fillSearch(template, query) {
  return String(template).split('{query}').join(encodeURIComponent(query));
}

const BETFAIR_SPORT = { soccer: 'football', tennis: 'tennis', basketball: 'basketball' };

export function fillBetfair(template, { marketId, eventId, sport }) {
  const t = String(template || '').split('{sport}').join(BETFAIR_SPORT[sport] || 'football');
  if (t.includes('{marketId}')) return marketId ? t.split('{marketId}').join(encodeURIComponent(marketId)).split('{eventId}').join(encodeURIComponent(eventId || '')) : null;
  if (t.includes('{eventId}')) return eventId ? t.split('{eventId}').join(encodeURIComponent(eventId)) : null;
  return null;
}

/** Limpia la configuración de enlaces que llega del panel (solo https y con {query}). */
export function cleanSearchLinks(obj) {
  const out = {};
  for (const [key] of LINK_BOOKS) {
    const v = String(obj?.[key] || '').trim().slice(0, 400);
    if (isHttps(v) && v.includes('{query}')) out[key] = v;
  }
  return out;
}

export const validBetfairTemplate = (t) => isHttps(t) && /betfair/i.test(t) && /\{(marketId|eventId)\}/.test(t);

/* ------------------------------------------------------------------------------
 * «Billete» para la extensión «Contrapeso para Betfair» (carpeta extension/).
 * El botón de Betfair abre Betfair.es con #contrapeso=<billete> en la dirección. La
 * extensión, en el navegador del usuario, busca el partido, pulsa «en contra» en la
 * selección y escribe el importe. La apuesta la confirma siempre el usuario.
 * Lo que va detrás de # no sale del navegador: Betfair no lo recibe.
 * ---------------------------------------------------------------------------- */

const BETFAIR_ES = 'https://www.betfair.es/exchange/plus';

/** Id de competición de Betfair a partir del nombre de la liga (solo las que se usan). */
export function betfairCompetitionId(league) {
  const s = String(league || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  if (/\b(2|segunda|hypermotion)\b/.test(s)) return null;
  if (/la ?liga|primera division/.test(s)) return 117;
  if (/premier league/.test(s) && !/(russia|rusia|scotland|escocia|ukrain|ucrania|egypt|egipto|kazakh|ghana|israel)/.test(s)) return 10932509;
  if (/serie a\b/.test(s) && !/(brazil|brasil|ecuador)/.test(s)) return 81;
  if (/bundesliga/.test(s) && !/(austria|2\.|zweite|women|femenina)/.test(s)) return 59;
  if (/ligue 1/.test(s)) return 55;
  if (/champions league/.test(s) && !/(women|femenin|caf|afc|concacaf)/.test(s)) return 228;
  if (/europa league/.test(s)) return 2005;
  return null;
}

/** Selecciones válidas de cada mercado (claves de js/odds.js: h2h, tot:<línea>, btts). */
const TICKET_SELECTIONS = (mk) => (mk === 'h2h' ? ['home', 'draw', 'away']
  : /^tot:\d+(\.\d+)?$/.test(mk || '') ? ['over', 'under']
    : mk === 'btts' ? ['yes', 'no'] : []);

/**
 * Billete de una fila del oddsmatcher: 1X2 (local, empate, visitante), más/menos goles
 * (tot:2.5…) o ambos marcan (sí/no). stake y odds son el importe y la cuota en contra de
 * la calculadora, si se conocen. marketId: el mercado de Betfair.es de esa apuesta;
 * eventUrl: la página del partido (si no se conoce el mercado).
 */
export function betfairTicket(row, { stake, odds, marketId, eventUrl } = {}) {
  if (!row?.event || !TICKET_SELECTIONS(row.mk).includes(row.ok)) return null;
  return {
    v: 1,
    home: row.event.home,
    away: row.event.away,
    start: row.event.start || row.start || null,
    league: row.event.league || '',
    mk: row.mk,
    sel: row.ok,
    side: 'lay',
    odds: Number(odds ?? row.lay) || null,
    stake: Number(stake) > 0 ? Math.round(Number(stake) * 100) / 100 : null,
    marketId: marketId || null,
    eventUrl: eventUrl || null,
  };
}

/** Dónde entra el billete en Betfair.es: el mercado, si no el partido, si no la liga o el fútbol. */
export function betfairEntryUrl(ticket) {
  if (ticket?.marketId && /^1\.\d+$/.test(ticket.marketId)) return `${BETFAIR_ES}/football/market/${ticket.marketId}`;
  if (ticket?.eventUrl && ticket.eventUrl.startsWith(`${BETFAIR_ES}/`)) return ticket.eventUrl;
  const comp = betfairCompetitionId(ticket?.league);
  return comp ? `${BETFAIR_ES}/es/f%C3%BAtbol/x-apuestas-${comp}` : `${BETFAIR_ES}/es/f%C3%BAtbol-apuestas-1`;
}

const b64 = typeof btoa === 'function' ? btoa : (s) => Buffer.from(s, 'binary').toString('base64');
const unb64 = typeof atob === 'function' ? atob : (s) => Buffer.from(s, 'base64').toString('binary');

/** Billete → texto seguro para una URL (base64url de JSON en UTF-8). */
export function encodeTicket(ticket) {
  const bin = String.fromCharCode(...new TextEncoder().encode(JSON.stringify(ticket)));
  return b64(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function decodeTicket(text) {
  try {
    const bin = unb64(String(text).replace(/-/g, '+').replace(/_/g, '/'));
    return JSON.parse(new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0))));
  } catch {
    return null;
  }
}

/** Dirección completa que abre el botón: entrada en Betfair.es + #contrapeso=<billete>. */
export const betfairTicketUrl = (ticket) => `${betfairEntryUrl(ticket)}#contrapeso=${encodeTicket(ticket)}`;
