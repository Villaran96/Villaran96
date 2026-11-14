import test from 'node:test';
import assert from 'node:assert/strict';
import {
  cleanWallet, summarize, applyMove, removeMove, setBalance, coverCheck, maxCoverableStake, balanceOf, EXCHANGE_ACCOUNT,
} from '../js/wallet.js';
import { backLay } from '../js/calc.js';

const NOW = '2026-11-14T10:00:00.000Z';

test('saldos: depósitos y retiradas mueven el saldo y se pueden deshacer', () => {
  let w = setBalance({}, 'Bet365', '0', NOW);
  w = applyMove(w, { id: 'a', account: 'Bet365', type: 'deposit', amount: '200', date: '2026-11-01' }, NOW);
  w = applyMove(w, { id: 'b', account: EXCHANGE_ACCOUNT, type: 'deposit', amount: 300 }, NOW);
  assert.equal(balanceOf(w, 'Bet365'), 200);
  assert.equal(balanceOf(w, EXCHANGE_ACCOUNT), 300, 'sin saldo apuntado, el depósito lo fija');
  w = applyMove(w, { id: 'c', account: 'Bet365', type: 'withdraw', amount: 150.5 }, NOW);
  assert.equal(balanceOf(w, 'Bet365'), 49.5);
  w = removeMove(w, 'c', NOW);
  assert.equal(balanceOf(w, 'Bet365'), 200, 'borrar la retirada devuelve el saldo');
  assert.equal(w.moves.length, 2);
  assert.equal(applyMove(w, { account: 'Bet365', type: 'deposit', amount: 0 }).moves.length, 2, 'sin importe no se apunta');
  w = setBalance(w, 'Bet365', '', NOW);
  assert.equal(balanceOf(w, 'Bet365'), null, 'vacío = sin apuntar');
});

test('saldos: resumen, resultado y diferencia con lo anotado', () => {
  let w = {};
  w = applyMove(w, { id: '1', account: 'Bet365', type: 'deposit', amount: 200 }, NOW);
  w = applyMove(w, { id: '2', account: EXCHANGE_ACCOUNT, type: 'deposit', amount: 300 }, NOW);
  w = setBalance(w, 'Bet365', '320,40', NOW);
  w = setBalance(w, EXCHANGE_ACCOUNT, 295, NOW);
  w = applyMove(w, { id: '3', account: 'Bet365', type: 'withdraw', amount: 100 }, NOW);
  const bets = [{ profit: 110, date: '2026-11-14' }, { profit: 5.4, date: '2026-11-15' }, { profit: 999, example: true, date: '2026-11-14' }, { profit: 50, date: '2026-10-01' }];
  const s = summarize(w, ['Bet365', 'Winamax'], bets);
  assert.deepEqual(s.accounts.map((a) => a.name), ['Bet365', 'Winamax', EXCHANGE_ACCOUNT]);
  assert.equal(s.capital, 515.4);
  assert.equal(s.inBookies, 220.4);
  assert.equal(s.inExchange, 295);
  assert.equal(s.deposited, 500);
  assert.equal(s.withdrawn, 100);
  assert.equal(s.result, 115.4);
  assert.equal(s.recorded, 115.4, 'ni los ejemplos ni lo anterior a empezar a apuntar saldos');
  assert.equal(s.gap, 0);
  assert.equal(s.accounts.find((a) => a.name === 'Winamax').known, false);
  assert.equal(summarize({}, ['Bet365'], bets).gap, null, 'sin saldos no se compara');
});

test('saldos: ¿te llega para cubrir?', () => {
  assert.deepEqual(coverCheck(100, 150), { ok: false, missing: 50, spare: 0 });
  assert.deepEqual(coverCheck(200, 150), { ok: true, missing: 0, spare: 50 });
  assert.equal(coverCheck(null, 10), null);
  const max = maxCoverableStake(300, { back: 2, lay: 2.04, commission: 2 });
  const used = backLay({ stake: max, back: 2, lay: 2.04, commission: 2 }).liability;
  const next = backLay({ stake: max + 2, back: 2, lay: 2.04, commission: 2 }).liability;
  assert.ok(used <= 300 && next > 300, `${max} € → ${used} de responsabilidad`);
  assert.equal(maxCoverableStake(0), 0);
});

test('saldos: limpia lo que llega guardado', () => {
  const w = cleanWallet({ accounts: { ' Bet365 ': { balance: '12,5' }, '': { balance: 1 }, Retabet: { balance: 'abc' } }, moves: [{ account: 'Bet365', type: 'robo', amount: 5 }, { account: 'Bet365', type: 'deposit', amount: '7' }] });
  assert.deepEqual(Object.keys(w.accounts), ['Bet365', 'Retabet']);
  assert.equal(w.accounts.Bet365.balance, 12.5);
  assert.equal(w.accounts.Retabet.balance, null);
  assert.equal(w.moves.length, 1);
  assert.deepEqual(cleanWallet(null), { accounts: {}, moves: [] });
});

test('saldos: el primer saldo apuntado es el punto de partida, no ganancia', () => {
  let w = setBalance({}, 'Retabet', '250', NOW);
  let s = summarize(w, ['Retabet'], []);
  assert.equal(s.result, 0, 'apuntar lo que ya tenías no es ganar');
  w = setBalance(w, 'Retabet', '262,30', NOW);
  w = applyMove(w, { id: 'r', account: 'Retabet', type: 'withdraw', amount: 100 }, NOW);
  s = summarize(w, ['Retabet'], [{ profit: 12.3, date: '2026-11-14' }]);
  assert.equal(balanceOf(w, 'Retabet'), 162.3);
  assert.equal(s.result, 12.3, 'retirar no es perder');
  assert.equal(s.gap, 0);
  assert.equal(s.since, '2026-11-14');
});
