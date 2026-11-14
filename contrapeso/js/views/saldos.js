// Saldos: el dinero que tienes en cada casa y en Betfair, lo que has metido y sacado,
// y cuánto puedes cubrir con lo que hay en Betfair.

import {
  state, C, nz, save, render, route, registerActions, pageHead, kpi, money, field, select, commissionsNum,
} from '../core.js';
import {
  fmt, esc, icon, toast, isoDay,
} from '../util.js';
import {
  summarize, applyMove, removeMove, setBalance, maxCoverableStake, EXCHANGE_ACCOUNT,
} from '../wallet.js';

const key = (x) => String(x || '').toLowerCase().replace(/[^a-z0-9]/g, '');

/** Estado del bono de una casa, según tus bonos. */
function bonusOf(name) {
  const mine = state.offers.filter((o) => !o.example && key(o.bookie) === key(name));
  if (mine.some((o) => o.status === 'active' || o.status === 'todo')) return ['active', 'Bono en curso'];
  if (mine.some((o) => o.status === 'done')) return ['done', 'Bono hecho'];
  return null;
}

const exCommission = () => nz(commissionsNum().betfair_es, nz(state.settings.defaultCommission, 2));

function coverPanel(bf) {
  if (bf == null) return `<p class="muted small">Apunta tu saldo de ${EXCHANGE_ACCOUNT} y te decimos qué apuestas te llega para cubrir.</p>`;
  const c = exCommission();
  const rows = [
    ['Calificante a cuota 2,00', maxCoverableStake(bf, { back: 2, lay: 2.04, commission: c })],
    ['Calificante a cuota 3,00', maxCoverableStake(bf, { back: 3, lay: 3.1, commission: c })],
    ['Freebet a cuota 3,50', maxCoverableStake(bf, { back: 3.5, lay: 3.6, commission: c, type: 'snr' })],
    ['Freebet a cuota 5,00', maxCoverableStake(bf, { back: 5, lay: 5.2, commission: c, type: 'snr' })],
  ];
  return `<ul class="cover-list">${rows.map(([t, v]) => `<li><span>${t}</span><b>${v > 0 ? `hasta ${fmt.eur0(v)}` : 'no te llega'}</b></li>`).join('')}</ul>
    <p class="muted small">Con ${fmt.eur(bf)} en ${EXCHANGE_ACCOUNT} y una diferencia normal entre cuotas. El oddsmatcher te avisa partido a partido.</p>`;
}

function accountCard(a) {
  const bonus = a.exchange ? null : bonusOf(a.name);
  const retire = bonus?.[0] === 'done' && a.known && a.balance > 0;
  const fid = `f-wallet-${a.name.replace(/[^a-z0-9]/gi, '')}`;
  return `<article class="wallet-card ${a.exchange ? 'is-exchange' : ''} ${retire ? 'is-retire' : ''}">
    <header><b>${esc(a.name)}</b>${a.exchange ? '<span class="pill pill-active">Exchange</span>' : bonus ? `<span class="pill pill-${bonus[0]}">${bonus[1]}</span>` : ''}</header>
    <label class="field wallet-balance" for="${fid}"><span class="field-label">Saldo ahora</span>
      <span class="field-input"><input id="${fid}" inputmode="decimal" data-act-change="wallet-balance" data-account="${esc(a.name)}" value="${a.known ? esc(a.balance.toFixed(2).replace('.', ',')) : ''}" placeholder="0,00" autocomplete="off"><span class="unit">€</span></span>
      <span class="field-hint">${a.updated ? `Actualizado ${esc(fmt.ago(a.updated))}` : 'Escribe lo que ves en su web'}</span>
    </label>
    <dl class="wallet-nums">
      <div><dt>Metido</dt><dd>${fmt.eur(a.deposited)}</dd></div>
      <div><dt>Sacado</dt><dd>${fmt.eur(a.withdrawn)}</dd></div>
      <div><dt>Ganado</dt><dd>${a.result == null ? '—' : money(a.result)}</dd></div>
    </dl>
    ${retire ? `<p class="small retire-hint">${icon('info', 14)} Bono hecho: retira estos ${esc(fmt.eur(a.balance))} cuando puedas.</p>` : ''}
    <div class="wallet-actions">
      <button class="btn btn-sm" data-act="wallet-open" data-account="${esc(a.name)}" data-type="deposit">${icon('plus', 14)} Depositar</button>
      <button class="btn btn-sm" data-act="wallet-open" data-account="${esc(a.name)}" data-type="withdraw">${icon('download', 14)} Retirar</button>
    </div>
  </article>`;
}

function moveForm() {
  const f = state.ui.walletMove;
  if (!f) return '';
  const accounts = summarize(state.wallet, state.settings.myBookies, state.bets).accounts.map((a) => [a.name, a.name]);
  return `<section class="panel wallet-form">
    <div class="panel-head"><h2>${f.type === 'deposit' ? 'Apuntar un depósito' : 'Apuntar una retirada'}</h2><button class="btn btn-ghost btn-icon" data-act="wallet-close" aria-label="Cerrar">${icon('x', 16)}</button></div>
    <form class="form-grid" data-form="wallet-move">
      ${select('ui.walletMove.account', 'Cuenta', accounts)}
      ${select('ui.walletMove.type', 'Movimiento', [['deposit', 'Depósito (meto dinero)'], ['withdraw', 'Retirada (saco dinero)']])}
      ${field('ui.walletMove.amount', 'Importe', { unit: '€', placeholder: '100' })}
      ${field('ui.walletMove.date', 'Fecha', { type: 'date' })}
      <div class="field"><span class="field-label">&nbsp;</span><button class="btn btn-primary" type="submit">${icon('check', 15)} Guardar</button></div>
    </form>
    <p class="muted small">El saldo de la cuenta se ajusta solo. Si ya lo habías puesto al día, revísalo después.</p>
  </section>`;
}

function renderSaldos() {
  const s = summarize(state.wallet, state.settings.myBookies, state.bets);
  const bf = s.accounts.find((a) => a.exchange);
  const moves = state.wallet.moves || [];
  const anyKnown = s.accounts.some((a) => a.known);
  const { gap } = s;
  return `${pageHead('Saldos', 'Cuánto dinero tienes en cada casa y en Betfair. Así sabes qué te llega para cubrir y qué te queda por retirar.', `<button class="btn btn-primary btn-sm" data-act="wallet-open" data-type="deposit">${icon('plus', 15)} Apuntar movimiento</button>`)}
  ${anyKnown ? '' : `<div class="banner">${icon('info', 16)}<span>Empieza escribiendo el saldo que ves ahora en cada casa y en Betfair: será tu punto de partida. Después, cada vez que deposites o retires, apúntalo aquí y actualiza el saldo de vez en cuando: la web calcula cuánto has ganado y lo cuadra con Beneficios.</span></div>`}
  <section class="kpis">
    ${kpi('Capital total', fmt.eur(s.capital), `${s.accounts.filter((a) => a.known).length} de ${s.accounts.length} cuentas apuntadas`, 'kpi-brass')}
    ${kpi('En las casas', fmt.eur(s.inBookies))}
    ${kpi(`En ${EXCHANGE_ACCOUNT}`, bf?.known ? fmt.eur(s.inExchange) : '—', bf?.known ? '' : 'sin apuntar')}
    ${kpi('Ganado según tus saldos', fmt.signedEur(s.result), s.since ? `desde el ${fmt.day(Date.parse(`${s.since}T12:00:00`))}` : 'apunta tus saldos', s.result >= 0 ? 'kpi-pos' : 'kpi-neg')}
  </section>
  ${gap != null && Math.abs(gap) >= 1 ? `<div class="banner banner-warn">${icon('info', 16)}<span>Tus saldos dicen <b>${fmt.signedEur(s.result)}</b> y en Beneficios tienes anotado <b>${fmt.signedEur(s.recorded)}</b> desde entonces: hay <b>${fmt.eur(Math.abs(gap))}</b> de diferencia. ${gap > 0 ? 'Puede faltar alguna operación por anotar.' : 'Puede faltar un depósito por apuntar o una apuesta que aún no se ha liquidado.'}</span><a class="btn btn-sm" href="#beneficios">Beneficios</a></div>` : ''}
  ${moveForm()}
  <div class="wallet-grid">${s.accounts.map(accountCard).join('')}</div>
  <div class="grid-2">
    <section class="panel"><div class="panel-head"><h2>${icon('shield', 16)} Lo que puedes cubrir</h2></div>${coverPanel(bf?.known ? bf.balance : null)}</section>
    <section class="panel"><div class="panel-head"><h2>Movimientos</h2><span class="muted small">${moves.length}</span></div>
      ${moves.length ? `<div class="table-wrap"><table class="ledger">
        <thead><tr><th>Fecha</th><th>Cuenta</th><th class="num">Importe</th><th></th></tr></thead>
        <tbody>${moves.slice(0, 200).map((m) => `<tr>
          <td class="nowrap">${m.date ? esc(fmt.day(Date.parse(`${m.date}T12:00:00`))) : '—'}</td>
          <td>${esc(m.account)}<br><span class="muted small">${m.type === 'deposit' ? 'Depósito' : 'Retirada'}</span></td>
          <td class="num">${money(m.type === 'deposit' ? m.amount : -m.amount)}</td>
          <td><button class="btn btn-ghost btn-icon btn-danger ${state.ui.walletDel === m.id ? 'is-confirm' : ''}" data-act="wallet-del" data-id="${esc(m.id)}" aria-label="${state.ui.walletDel === m.id ? 'Confirmar borrado' : 'Borrar movimiento'}">${state.ui.walletDel === m.id ? icon('check', 16) : icon('trash', 16)}</button></td>
        </tr>`).join('')}</tbody>
      </table></div>` : '<p class="muted">Aún no has apuntado ningún depósito ni retirada.</p>'}
    </section>
  </div>`;
}

route('saldos', { render: renderSaldos, nav: 'saldos' });

/** Al cambiar el saldo de una cuenta en su tarjeta. */
export function onWalletBalance(el) {
  const name = el.dataset.account;
  state.wallet = setBalance(state.wallet, name, el.value);
  save();
  toast(el.value.trim() ? `Saldo de ${name} guardado` : `Saldo de ${name} borrado`, 'good');
  render();
}

registerActions({
  'wallet-open': (b) => {
    const { accounts } = summarize(state.wallet, state.settings.myBookies, state.bets);
    state.ui.walletMove = { account: b.dataset.account || accounts[0]?.name || EXCHANGE_ACCOUNT, type: b.dataset.type || 'deposit', amount: '', date: isoDay() };
    save();
    render();
    document.querySelector('.wallet-form input[data-k="ui.walletMove.amount"]')?.focus();
  },
  'wallet-close': () => { state.ui.walletMove = null; save(); render(); },
  'form:wallet-move': () => {
    const f = state.ui.walletMove;
    const amount = C.num(f?.amount);
    if (!(amount > 0)) { toast('Escribe el importe.', 'warn'); return; }
    state.wallet = applyMove(state.wallet, { account: f.account, type: f.type, amount, date: f.date || isoDay() });
    state.ui.walletMove = null;
    save();
    toast(`${f.type === 'deposit' ? 'Depósito' : 'Retirada'} de ${fmt.eur(amount)} en ${f.account} apuntado`, 'good');
    render();
  },
  'wallet-del': (b) => {
    if (state.ui.walletDel !== b.dataset.id) {
      state.ui.walletDel = b.dataset.id;
      render();
      setTimeout(() => { if (state.ui.walletDel === b.dataset.id) { state.ui.walletDel = null; render(); } }, 4000);
      return;
    }
    state.wallet = removeMove(state.wallet, b.dataset.id);
    state.ui.walletDel = null;
    save();
    toast('Movimiento borrado y saldo ajustado');
    render();
  },
});
