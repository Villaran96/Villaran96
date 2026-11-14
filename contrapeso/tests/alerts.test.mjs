import test from 'node:test';
import assert from 'node:assert/strict';
import {
  pickAlerts, cleanAlerts, isMyBook, alertLine, pruneSent, DEFAULT_ALERTS,
} from '../js/alerts.js';
import { createTelegram, createAlertService } from '../server/telegram.mjs';

const NOW = Date.parse('2026-11-14T10:00:00Z');
const ev = (id, hoursAhead, back, lay, bookKey = 'winamax_fr', bookTitle = 'Winamax (FR)') => ({
  id, sport: 'soccer', league: 'La Liga', home: `Local ${id}`, away: `Visitante ${id}`, start: new Date(NOW + hoursAhead * 3600000).toISOString(),
  markets: { h2h: ['home', 'draw', 'away'] },
  books: [
    { key: bookKey, title: bookTitle, exchange: false, m: { h2h: { home: { back }, draw: { back: 3.3 }, away: { back: 4 } } } },
    { key: 'betfair_ex_eu', title: 'Betfair', exchange: true, m: { h2h: { home: { lay, size: 500 }, draw: { lay: 3.9, size: 50 }, away: { lay: 4.8, size: 50 } } } },
  ],
});

test('avisos: elige calificantes y freebets que pasan tus mínimos, sin repetir', () => {
  const events = [ev('a', 5, 2.12, 2.13), ev('b', 5, 5.0, 5.1), ev('c', 0.1, 2.1, 2.11), ev('d', 5, 2.0, 2.3)];
  const prefs = { normal: 98, snr: 76, myOnly: true, minOdds: 1.5, maxOdds: 10 };
  const rows = pickAlerts(events, { prefs, myBookies: ['Winamax'], now: NOW, commissions: { betfair_ex_eu: 2 } });
  const ids = rows.map((r) => r.alertId);
  assert.ok(ids.includes('normal:a|h2h|home|winamax_fr'), 'calificante al 98,5 %');
  assert.ok(ids.some((x) => x.startsWith('snr:b|h2h|home')), 'freebet a cuota 5 con retención del 77 %');
  assert.ok(!ids.some((x) => x.includes('|c|') || x.startsWith('normal:c')), 'empieza en 6 minutos: no da tiempo');
  assert.ok(!ids.some((x) => x.includes(':d|')), 'rating bajo');
  const again = pickAlerts(events, { prefs, myBookies: ['Winamax'], now: NOW, sent: new Set(ids) });
  assert.equal(again.length, 0, 'no repite');
  assert.equal(pickAlerts(events, { prefs, myBookies: ['Bet365'], now: NOW }).length, 0, 'solo mis casas');
  assert.ok(pickAlerts(events, { prefs: { ...prefs, myOnly: false }, myBookies: ['Bet365'], now: NOW }).length > 0);
  assert.equal(pickAlerts(events, { prefs: { ...prefs, on: false }, now: NOW }).length, 0, 'apagados');
  assert.ok(pickAlerts(events, { prefs: { ...prefs, snr: '' }, myBookies: ['Winamax'], now: NOW }).every((r) => r.mode === 'normal'), 'tipo vacío = sin avisos de él');
  assert.match(alertLine(rows[0]), /^(Calificante|Freebet) \d+,\d % · Local . – Visitante . · .+ · Winamax \(FR\) \d,\d\d \/ Betfair \d,\d\d · /);
});

test('avisos: preferencias limpias, casas y caducidad de lo ya avisado', () => {
  assert.deepEqual(cleanAlerts(null), DEFAULT_ALERTS);
  assert.equal(cleanAlerts({}, '97').normal, 97, 'respeta el antiguo «avisarme desde»');
  assert.equal(cleanAlerts({ normal: '', snr: '80,5' }).normal, '');
  assert.equal(cleanAlerts({ snr: '80,5' }).snr, 80.5);
  assert.ok(isMyBook('winamax_fr', 'Winamax (FR)', ['Winamax']));
  assert.ok(isMyBook('bet365', 'Bet365', ['Bet365']));
  assert.ok(!isMyBook('retabet', 'Retabet', ['Bet365', 'Winamax']));
  assert.deepEqual(pruneSent({ a: NOW - 5 * 86400000, b: NOW - 3600000 }, NOW), { b: NOW - 3600000 });
});

test('Telegram: enlazar con /start, enviar avisos una sola vez y /stop', async () => {
  const calls = [];
  const fakeFetch = async (url, opts) => {
    const method = url.split('/').pop();
    const body = JSON.parse(opts.body);
    calls.push({ method, body });
    const result = method === 'getMe' ? { username: 'ContrapesoBot' } : { message_id: calls.length };
    return { json: async () => ({ ok: true, result }) };
  };
  const user = { id: 'u1', email: 'ana@example.com', plan: 'bienvenida', planStatus: 'active' };
  const free = { id: 'u2', email: 'gratis@example.com', plan: 'free', telegram: { chatId: 999, sent: {} } };
  const db = {
    data: {
      users: [user, free],
      userData: { u1: { settings: { myBookies: ['Winamax'], alerts: { normal: 98, snr: '' } } } },
    },
    save() {},
  };
  let t = NOW;
  const tg = createTelegram({ token: 'T', fetchImpl: fakeFetch });
  const svc = createAlertService({ db, cfg: { siteUrl: 'https://contrapeso.es' }, tg, now: () => t });
  const { url, code } = await svc.linkUrl(user);
  assert.equal(url, `https://t.me/ContrapesoBot?start=${code}`);
  await svc.handle({ chat: { id: 42 }, text: '/start 000000000000' });
  assert.equal(user.telegram, undefined, 'código falso');
  await svc.handle({ chat: { id: 42 }, text: `/start ${code}` });
  assert.equal(user.telegram.chatId, 42);
  assert.equal(db.data.telegramCodes[code], undefined, 'el código es de un solo uso');

  const events = [ev('a', 5, 2.12, 2.13)];
  calls.length = 0;
  assert.equal(await svc.sendAll(events), 1);
  const sent = calls.filter((c) => c.method === 'sendMessage');
  assert.equal(sent.length, 1, 'el plan gratuito no recibe avisos');
  assert.equal(sent[0].body.chat_id, 42);
  assert.match(sent[0].body.text, /Cuota nueva para ti:\n\n• Calificante 98,\d % · Local a – Visitante a/);
  assert.equal(sent[0].body.reply_markup.inline_keyboard[0][0].url, 'https://contrapeso.es/#oddsmatcher');
  t += 600000;
  assert.equal(await svc.sendAll(events), 0, 'no repite el mismo aviso');
  await svc.handle({ chat: { id: 42 }, text: '/stop' });
  assert.equal(user.telegram, undefined);
  t += 600000;
  db.data.telegramCodes.viejo = { userId: 'u1', expires: t - 1 };
  await svc.handle({ chat: { id: 42 }, text: '/start 0123456789ab' });
  assert.equal(user.telegram, undefined);
});
