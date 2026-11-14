// Saldos: cuánto dinero hay en cada casa y en Betfair, lo que has metido y sacado, y
// si te llega para cubrir una apuesta. Sin DOM: lo usan la vista y las pruebas.

import { num, backLay } from './calc.js';

/** Nombre de la cuenta del exchange. */
export const EXCHANGE_ACCOUNT = 'Betfair.es';

export const emptyWallet = () => ({ accounts: {}, moves: [] });

const round2 = (x) => Math.round(x * 100) / 100;
const val = (x) => (Number.isFinite(num(x)) ? num(x) : 0);

/** Normaliza lo que venga guardado (navegador o servidor). */
export function cleanWallet(w) {
  const out = emptyWallet();
  if (!w || typeof w !== 'object') return out;
  for (const [name, a] of Object.entries(w.accounts || {})) {
    const key = String(name).trim().slice(0, 60);
    if (!key || !a || typeof a !== 'object') continue;
    const empty = a.balance === '' || a.balance == null || !Number.isFinite(num(a.balance));
    const hasStart = a.start != null && Number.isFinite(num(a.start));
    out.accounts[key] = {
      balance: empty ? null : round2(num(a.balance)), updated: a.updated || null, start: hasStart ? round2(num(a.start)) : null, since: hasStart ? String(a.since || '').slice(0, 10) || null : null,
    };
  }
  if (Array.isArray(w.moves)) {
    out.moves = w.moves.slice(0, 5000).filter((m) => m && m.account && ['deposit', 'withdraw'].includes(m.type) && val(m.amount) > 0).map((m) => ({
      id: String(m.id || ''), date: String(m.date || '').slice(0, 10), account: String(m.account).slice(0, 60), type: m.type, amount: round2(val(m.amount)), note: String(m.note || '').slice(0, 140),
    }));
  }
  return out;
}

/** Cuentas que se enseñan: tus casas, Betfair y cualquiera con saldo o movimientos. */
export function accountNames(wallet, myBookies = []) {
  const names = [];
  const add = (n) => { if (n && !names.includes(n)) names.push(n); };
  myBookies.forEach(add);
  add(EXCHANGE_ACCOUNT);
  Object.keys(wallet.accounts || {}).forEach(add);
  (wallet.moves || []).forEach((m) => add(m.account));
  return names;
}

/**
 * Resumen por cuenta y total. `bets` son las operaciones anotadas: su suma es el
 * beneficio que debería verse en los saldos (capital − lo que has metido + lo que has sacado).
 */
export function summarize(wallet, myBookies = [], bets = []) {
  const accounts = accountNames(wallet, myBookies).map((name) => {
    const moves = (wallet.moves || []).filter((m) => m.account === name);
    const deposited = round2(moves.filter((m) => m.type === 'deposit').reduce((s, m) => s + m.amount, 0));
    const withdrawn = round2(moves.filter((m) => m.type === 'withdraw').reduce((s, m) => s + m.amount, 0));
    const a = wallet.accounts?.[name] || {};
    const known = a.balance != null && Number.isFinite(a.balance);
    const start = a.start != null ? a.start : 0;
    return {
      name, exchange: name === EXCHANGE_ACCOUNT, balance: known ? a.balance : null, known, updated: a.updated || null, start, since: a.since || null,
      deposited, withdrawn, net: round2(deposited - withdrawn), result: known ? round2(a.balance - start - deposited + withdrawn) : null,
    };
  });
  const known = accounts.filter((a) => a.known);
  const capital = round2(known.reduce((s, a) => s + a.balance, 0));
  const deposited = round2(accounts.reduce((s, a) => s + a.deposited, 0));
  const withdrawn = round2(accounts.reduce((s, a) => s + a.withdrawn, 0));
  // Se mide desde que empezaste a apuntar saldos: lo de antes no cuenta.
  const since = known.map((a) => a.since).filter(Boolean).sort()[0] || null;
  const recorded = round2(bets.filter((b) => !b.example && (!since || String(b.date || '') >= since)).reduce((s, b) => s + val(b.profit), 0));
  const result = round2(known.reduce((s, a) => s + a.result, 0));
  return {
    accounts,
    capital,
    inBookies: round2(known.filter((a) => !a.exchange).reduce((s, a) => s + a.balance, 0)),
    inExchange: round2(known.filter((a) => a.exchange).reduce((s, a) => s + a.balance, 0)),
    deposited,
    withdrawn,
    result,
    recorded,
    since,
    // Solo tiene sentido comparar si hay saldos y movimientos: si no, la diferencia es ruido.
    gap: known.length && since ? round2(result - recorded) : null,
  };
}

/** Saldo de una cuenta (o null si no se ha apuntado). */
export function balanceOf(wallet, name) {
  const b = wallet?.accounts?.[name]?.balance;
  return b != null && Number.isFinite(b) ? b : null;
}

/** ¿Te llega? Devuelve null si no hay saldo apuntado. */
export function coverCheck(balance, needed) {
  if (balance == null || !(needed > 0)) return null;
  const missing = round2(needed - balance);
  return { ok: missing <= 0, missing: Math.max(0, missing), spare: Math.max(0, round2(balance - needed)) };
}

/**
 * La apuesta a favor más grande que puedes cubrir con el saldo de Betfair, a una cuota
 * a favor B, en contra L y comisión c (%). Responsabilidad = en contra × (L − 1).
 */
export function maxCoverableStake(betfairBalance, { back = 2.5, lay = 2.56, commission = 2, type = 'normal' } = {}) {
  const res = backLay({ stake: 100, back, lay, commission, type });
  if (!res.valid || !(res.liability > 0) || !(betfairBalance > 0)) return 0;
  return Math.floor((betfairBalance / res.liability) * 100);
}

/** Aplica un movimiento: lo apunta y mueve el saldo de la cuenta si estaba apuntado. */
export function applyMove(wallet, move, now = new Date().toISOString()) {
  const w = cleanWallet(wallet);
  const amount = round2(val(move.amount));
  if (!(amount > 0) || !move.account || !['deposit', 'withdraw'].includes(move.type)) return w;
  w.moves.unshift({ id: move.id || `m${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, date: move.date || now.slice(0, 10), account: move.account, type: move.type, amount, note: move.note || '' });
  const a = w.accounts[move.account] || { balance: null, updated: null, start: null, since: null };
  if (a.balance != null) a.balance = round2(a.balance + (move.type === 'deposit' ? amount : -amount));
  else if (move.type === 'deposit') {
    // Primera vez que se mueve una cuenta sin saldo: se empieza desde cero.
    a.balance = amount;
    a.start = 0;
    a.since = move.date || now.slice(0, 10);
  }
  a.updated = now;
  w.accounts[move.account] = a;
  return w;
}

/** Deshace un movimiento: lo quita y devuelve el saldo a como estaba. */
export function removeMove(wallet, id, now = new Date().toISOString()) {
  const w = cleanWallet(wallet);
  const m = w.moves.find((x) => x.id === id);
  if (!m) return w;
  w.moves = w.moves.filter((x) => x.id !== id);
  const a = w.accounts[m.account];
  if (a && a.balance != null) {
    a.balance = round2(a.balance - (m.type === 'deposit' ? m.amount : -m.amount));
    a.updated = now;
  }
  return w;
}

/** Fija el saldo de una cuenta (lo que ves en la web de la casa). Vacío = sin apuntar. */
export function setBalance(wallet, name, value, now = new Date().toISOString()) {
  const w = cleanWallet(wallet);
  const empty = value === '' || value == null || !Number.isFinite(num(value));
  const prev = w.accounts[name] || {};
  const balance = empty ? null : round2(num(value));
  // La primera vez que apuntas el saldo de una cuenta es tu punto de partida: no es ganancia.
  const first = prev.start == null && balance != null;
  w.accounts[name] = {
    balance, updated: now, start: first ? balance : (balance == null ? null : prev.start), since: first ? now.slice(0, 10) : (balance == null ? null : prev.since),
  };
  return w;
}
