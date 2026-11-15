import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseDaznDate, toEvents, createDaznBet, parseDaznTotals } from '../server/daznbet.mjs';
import { mergeBookmakers } from '../server/merge.mjs';
import { toEvents as sportiumEvents } from '../server/sportium.mjs';
import { loadConfig } from '../server/config.mjs';

const NOW = new Date('2026-11-15T10:00:00Z');

test('daznbet: cabecera de día + hora de Madrid a ISO UTC', () => {
  assert.equal(parseDaznDate('viernes, noviembre 20, 20261X2', '21:00', NOW), '2026-11-20T20:00:00.000Z');
  assert.equal(parseDaznDate('Sábado, Noviembre 21, 2026 1 X 2', '14:00', NOW), '2026-11-21T13:00:00.000Z');
  assert.equal(parseDaznDate('Hoy', '18:30', NOW), '2026-11-15T17:30:00.000Z');
  assert.equal(parseDaznDate('Mañana', '20:00', NOW), '2026-11-16T19:00:00.000Z');
  assert.equal(parseDaznDate('domingo, julio 12, 2027', '21:00', NOW), '2027-07-12T19:00:00.000Z'); // verano: UTC+2
  assert.equal(parseDaznDate('viernes, noviembre 20, 2026', "45'", NOW), null, 'en vivo: la hora es un minuto de juego');
  assert.equal(parseDaznDate('', '21:00', NOW), null);
});

test('daznbet: filas al modelo interno, solo 1X2 y sin suspendidos', () => {
  const day = 'viernes, noviembre 20, 20261X2';
  const rows = [
    { day, time: '21:00', teams: ['Athletic Bilbao', 'Espanyol'], prices: ['1.48', '4.10', '6.25'], href: '/futbol/evento/athletic-bilbao-v-espanyol-bg-5965200' },
    { day, time: '21:00', teams: ['Uno', 'Dos'], prices: ['1.48', undefined, '6.25'], href: '' }, // suspendido
    { day: 'viernes, noviembre 20, 2026Más de Menos de', time: '21:00', teams: ['A', 'B'], prices: ['1.9', '1.9', '1.9'], href: '' }, // no es 1X2
    { day, time: "67'", teams: ['C', 'D'], prices: ['2', '3', '4'], href: '' }, // en vivo
  ];
  const [ev, ...rest] = toEvents(rows, 'laliga', NOW);
  assert.equal(rest.length, 0);
  assert.equal(ev.id, 'daznbet-bg-5965200');
  assert.equal(ev.league, 'La Liga');
  assert.equal(ev.start, '2026-11-20T20:00:00.000Z');
  const book = ev.books[0];
  assert.equal(book.key, 'daznbet');
  assert.equal(book.link, 'https://sb-pp-esfe.daznbet.es/futbol/evento/athletic-bilbao-v-espanyol-bg-5965200');
  assert.deepEqual([book.m.h2h.home.back, book.m.h2h.draw.back, book.m.h2h.away.back], [1.48, 4.1, 6.25]);
});

test('daznbet: goles totales (…-O más de, …-U menos de) con su línea', () => {
  const totals = { over: { line: '2.5', price: '1.97' }, under: { line: '2.5', price: '1.75' } };
  assert.deepEqual(parseDaznTotals(totals, 'L'), { line: 2.5, over: 1.97, under: 1.75, link: 'L' });
  assert.equal(parseDaznTotals({ ...totals, under: { line: '3.5', price: '1.75' } }), null, 'líneas distintas');
  assert.equal(parseDaznTotals({ over: { line: '2', price: '1.9' }, under: { line: '2', price: '1.9' } }), null, 'línea entera (puede haber devolución)');
  assert.equal(parseDaznTotals({ ...totals, over: { line: '2.5', price: '' } }), null, 'suspendido');
  const day = 'viernes, noviembre 20, 20261X2';
  const [ev] = toEvents([{ day, time: '21:00', teams: ['Rayo Vallecano', 'Valencia'], prices: ['1.97', '3.35', '3.65'], totals, href: '/futbol/evento/rayo-v-valencia-bg-1' }], 'laliga', NOW);
  assert.deepEqual(ev.markets['tot:2.5'], ['over', 'under']);
  assert.equal(ev.books[0].m['tot:2.5'].over.back, 1.97);
  assert.equal(ev.books[0].m['tot:2.5'].under.link, 'https://sb-pp-esfe.daznbet.es/futbol/evento/rayo-v-valencia-bg-1');
});

test('daznbet: se une al mismo partido de Sportium aunque cada casa escriba los nombres a su manera', () => {
  const sp = sportiumEvents([{ date: '22 nov, 21:00', teams: ['Getafe', 'At. Madrid'], prices: ['5.75', '3.85', '1.58'], href: '/apuestas/sports/soccer/events/1' }], 'laliga', NOW);
  const dz = toEvents([
    { day: 'domingo, noviembre 22, 20261X2', time: '21:00', teams: ['Getafe', 'Atlético de Madrid'], prices: ['5.50', '3.75', '1.58'], href: '/futbol/evento/getafe-v-atletico-bg-1' },
    { day: 'domingo, noviembre 22, 20261X2', time: '17:15', teams: ['FC Lorient', 'Stade Rennais'], prices: ['2.5', '3.3', '2.8'], href: '/futbol/evento/x-bg-2' },
  ], 'laliga', NOW);
  const rennes = sportiumEvents([{ date: '22 nov, 17:15', teams: ['FC Lorient', 'FC Stade Rennes'], prices: ['2.4', '3.3', '2.9'], href: '/apuestas/sports/soccer/events/2' }], 'ligue1', NOW);
  const merged = mergeBookmakers([...sp, ...rennes], dz);
  assert.equal(merged.length, 2);
  assert.ok(merged.every((e) => e.books.map((b) => b.key).join() === 'sportium,daznbet'));
});

test('daznbet: sin Playwright avisa y no rompe', async () => {
  const r = await createDaznBet({ loadPlaywright: async () => { throw new Error('Cannot find package'); } }).fetchEvents();
  assert.deepEqual(r.events, []);
  assert.match(r.errors[0], /DAZN Bet: falta Playwright/);
});

test('daznbet: apagado por defecto; ligas, navegador y minutos desde el .env', () => {
  assert.equal(loadConfig({}).daznbet.enabled, false);
  const cfg = loadConfig({ DAZNBET: '1', DAZNBET_LEAGUES: 'laliga', SPORTIUM_CHANNEL: 'chrome', DAZNBET_MINUTES: '10' });
  assert.equal(cfg.daznbet.enabled, true);
  assert.deepEqual(cfg.daznbet.leagues, ['laliga']);
  assert.equal(cfg.daznbet.channel, 'chrome');
  assert.equal(cfg.daznbet.refreshMinutes, 10);
});
