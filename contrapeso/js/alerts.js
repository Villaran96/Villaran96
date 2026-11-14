// Avisos de cuotas: qué cuotas merecen un aviso según lo que ha elegido cada usuario.
// Lo usan la web (avisos del navegador) y el servidor (Telegram). Sin DOM.

import { findMatches, normalizeText } from './odds.js';
import { findBookie } from './data.js';

/** Preferencias por defecto. normal: rating mínimo de calificante; snr: retención mínima de freebet ('' = sin avisos de ese tipo). */
export const DEFAULT_ALERTS = {
  on: true,
  normal: 98,
  snr: 75,
  myOnly: true,
  minOdds: 1.5,
  maxOdds: 10,
  minSize: 0,
  minLead: 20, // minutos: no avisar de partidos que empiezan antes
  telegram: true,
};

const numOr = (v, d) => {
  if (v === '' || v == null) return d;
  const x = Number(String(v).replace(',', '.'));
  return Number.isFinite(x) ? x : d;
};

/** Limpia las preferencias guardadas. Las viejas (solo «alertRating») se respetan. */
export function cleanAlerts(a = {}, legacyRating) {
  const src = a || {};
  const base = { ...DEFAULT_ALERTS };
  if (legacyRating != null && legacyRating !== '' && src.normal == null) base.normal = numOr(legacyRating, base.normal);
  const off = (v) => v === '' || v === null || v === false;
  return {
    on: src.on !== false,
    normal: off(src.normal) ? '' : numOr(src.normal, base.normal),
    snr: off(src.snr) ? '' : numOr(src.snr, base.snr),
    myOnly: src.myOnly !== false,
    minOdds: numOr(src.minOdds, base.minOdds),
    maxOdds: numOr(src.maxOdds, base.maxOdds),
    minSize: numOr(src.minSize, base.minSize),
    minLead: numOr(src.minLead, base.minLead),
    telegram: src.telegram !== false,
  };
}

const key = (x) => normalizeText(String(x || '')).replace(/[^a-z0-9]/g, '');

/** ¿Esta casa de las cuotas es una de «mis casas»? («Winamax (FR)» cuenta como Winamax). */
export function isMyBook(bookKey, bookTitle, myBookies = []) {
  const k = key(bookKey);
  const t = key(bookTitle);
  return myBookies.some((name) => {
    const cat = findBookie(name);
    const n = key(cat ? cat[1] : name);
    const ck = key(cat ? cat[0] : name);
    return Boolean(n) && (k === ck || t === n || t.startsWith(n) || k.startsWith(ck));
  });
}

/**
 * Las cuotas que merecen un aviso, mejores primero. `sent`: ids ya avisados (se saltan).
 * Cada aviso lleva el tipo (normal o snr), para que el mensaje lo diga claro.
 */
export function pickAlerts(events, {
  prefs, myBookies = [], commissions = {}, defaultCommission = 2, sent = new Set(), now = Date.now(), max = 5,
} = {}) {
  const p = cleanAlerts(prefs);
  if (!p.on) return [];
  const out = [];
  const common = {
    commissions, defaultCommission, minOdds: p.minOdds, maxOdds: p.maxOdds, minSize: p.minSize, now, from: now + p.minLead * 60000,
  };
  const modes = [];
  if (p.normal !== '') modes.push(['normal', p.normal]);
  if (p.snr !== '') modes.push(['snr', p.snr]);
  for (const [mode, min] of modes) {
    const rows = findMatches(events, { ...common, mode, stake: 10, minRating: min - 1e-9 }); // 97,999… cuenta como 98
    for (const r of rows) {
      if (p.myOnly && myBookies.length && !isMyBook(r.bookKey, r.bookTitle, myBookies)) continue;
      const id = `${mode}:${r.id}`;
      if (sent.has(id)) continue;
      out.push({ ...r, mode, alertId: id });
    }
  }
  // Primero lo que más supera el mínimo que pediste.
  const margin = (r) => r.rating - (r.mode === 'snr' ? p.snr : p.normal);
  out.sort((a, b) => margin(b) - margin(a));
  return out.slice(0, max);
}

const pct = (x) => `${x.toFixed(1).replace('.', ',')} %`;
const odd = (x) => x.toFixed(2).replace('.', ',');

/** Una línea de texto por aviso (Telegram y notificaciones del navegador). */
export function alertLine(r, { timeZone = 'Europe/Madrid' } = {}) {
  const when = new Date(r.start).toLocaleString('es-ES', {
    weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone,
  });
  const kind = r.mode === 'snr' ? `Freebet ${pct(r.rating)}` : `Calificante ${pct(r.rating)}`;
  return `${kind} · ${r.event.home} – ${r.event.away} · ${r.label.text} (${r.marketLabel}) · ${r.bookTitle} ${odd(r.back)} / ${r.exTitle} ${odd(r.lay)} · ${when}`;
}

/** Recorta los ids avisados: solo se guardan los de los últimos días. */
export function pruneSent(sentMap = {}, now = Date.now(), days = 4) {
  const limit = now - days * 86400000;
  return Object.fromEntries(Object.entries(sentMap || {}).filter(([, t]) => t > limit).slice(-3000));
}
