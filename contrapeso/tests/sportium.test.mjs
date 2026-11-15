import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseOdd, cleanName, parseSportiumDate, toEvents, createSportium } from '../server/sportium.mjs';
import { mergeBookmakers } from '../server/merge.mjs';
import { loadConfig } from '../server/config.mjs';

const NOW = new Date('2026-11-14T12:00:00Z'); // sábado, 13:00 en Madrid

test('sportium: cuotas de texto a número', () => {
  assert.equal(parseOdd(' 2.10\n'), 2.1);
  assert.equal(parseOdd('2,10'), 2.1);
  assert.equal(parseOdd('10.00'), 10);
  assert.equal(parseOdd('-'), null);
  assert.equal(parseOdd('1.00'), null);
  assert.equal(parseOdd(''), null);
});

test('sportium: nombres sin saltos ni espacios sobrantes', () => {
  assert.equal(cleanName('  Real\n Madrid  '), 'Real Madrid');
  assert.equal(cleanName(undefined), '');
});

test('sportium: fechas de la web (hora de Madrid) a ISO UTC', () => {
  assert.equal(parseSportiumDate('Hoy, 15:00', NOW), '2026-11-14T14:00:00.000Z');
  assert.equal(parseSportiumDate('Mañana, 20:00', NOW), '2026-11-15T19:00:00.000Z');
  assert.equal(parseSportiumDate('20 nov, 21:00', NOW), '2026-11-20T20:00:00.000Z');
  assert.equal(parseSportiumDate('10 jul, 21:00', NOW), '2027-07-10T19:00:00.000Z'); // verano: UTC+2
  assert.equal(parseSportiumDate('5 ene, 18:30', new Date('2026-12-20T12:00:00Z')), '2027-01-05T17:30:00.000Z');
  assert.equal(parseSportiumDate('Lun, 21:00', NOW), '2026-11-16T20:00:00.000Z');
  assert.equal(parseSportiumDate('Descanso', NOW), null);
});

test('sportium: filas leídas al modelo interno con enlace directo', () => {
  const rows = [
    { date: '20 nov, 21:00', teams: ['Athletic', 'Espanyol'], prices: ['1.45', '4.20', '7.00'], href: '/apuestas/sports/soccer/events/19599834' },
    { date: '21 nov, 14:00', teams: ['Alavés', 'Deportivo'], prices: ['2.05', '', '3.60'], href: '' }, // suspendido
    { date: '21 nov, 16:15', teams: ['Solo uno'], prices: ['1.5', '3', '4'], href: '' },
  ];
  const [ev, ...rest] = toEvents(rows, 'laliga', NOW);
  assert.equal(rest.length, 0);
  assert.equal(ev.id, 'sportium-19599834');
  assert.equal(ev.league, 'La Liga');
  assert.equal(ev.start, '2026-11-20T20:00:00.000Z');
  assert.deepEqual(ev.markets, { h2h: ['home', 'draw', 'away'] });
  const book = ev.books[0];
  assert.equal(book.key, 'sportium');
  assert.equal(book.exchange, false);
  assert.equal(book.link, 'https://www.sportium.es/apuestas/sports/soccer/events/19599834');
  assert.deepEqual([book.m.h2h.home.back, book.m.h2h.draw.back, book.m.h2h.away.back], [1.45, 4.2, 7]);
});

test('sportium: goles totales (más/menos) con el orden de la cabecera', () => {
  const NOW2 = new Date('2026-11-15T10:00:00Z');
  const base = { date: '21 nov, 16:15', teams: ['Rayo V.', 'Valencia'], prices: ['1.98', '3.40', '3.75'], href: '/apuestas/sports/soccer/events/7' };
  const [ev] = toEvents([{ ...base, totals: { order: ['over', 'under'], lines: ['2.5', '2.5'], prices: ['2.00', '1.75'] } }], 'laliga', NOW2);
  assert.deepEqual(ev.markets['tot:2.5'], ['over', 'under']);
  assert.equal(ev.books[0].m['tot:2.5'].over.back, 2);
  assert.equal(ev.books[0].m['tot:2.5'].under.back, 1.75);
  assert.equal(ev.books[0].m['tot:2.5'].over.link, 'https://www.sportium.es/apuestas/sports/soccer/events/7');
  const [rev] = toEvents([{ ...base, totals: { order: ['under', 'over'], lines: ['2.5', '2.5'], prices: ['2.00', '1.75'] } }], 'laliga', NOW2);
  assert.equal(rev.books[0].m['tot:2.5'].under.back, 2, 'si la cabecera pone Menos primero, se respeta');
  for (const totals of [null, { order: ['over', 'under'], lines: ['2.5', '3.5'], prices: ['2', '1.8'] }, { order: ['over', 'under'], lines: ['2', '2'], prices: ['2', '1.8'] }, { order: ['over', 'under'], lines: ['2.5', '2.5'], prices: ['2', ''] }]) {
    const [x] = toEvents([{ ...base, totals }], 'laliga', NOW2);
    assert.deepEqual(Object.keys(x.books[0].m), ['h2h'], `sin más/menos válido: ${JSON.stringify(totals)}`);
  }
});

test('sportium: se une al mismo partido de otra fuente aunque abrevie los nombres', () => {
  const base = [{
    id: 'x1', sport: 'soccer', league: 'La Liga', home: 'Getafe', away: 'Atlético Madrid', start: '2026-11-22T20:00:00Z',
    markets: { h2h: ['home', 'draw', 'away'] },
    books: [{ key: 'betfair_es', exchange: true, m: { h2h: { home: { lay: 6 }, draw: { lay: 4 }, away: { lay: 1.6 } } } }],
  }];
  const sp = toEvents([{ date: '22 nov, 21:00', teams: ['Getafe', 'At. Madrid'], prices: ['5.75', '3.85', '1.58'], href: '/apuestas/sports/soccer/events/1' }], 'laliga', NOW);
  const merged = mergeBookmakers(base, sp);
  assert.equal(merged.length, 1);
  assert.deepEqual(merged[0].books.map((b) => b.key), ['betfair_es', 'sportium']);
});

test('sportium: sin Playwright avisa y no rompe', async () => {
  const sp = createSportium({ loadPlaywright: async () => { throw new Error('Cannot find package'); } });
  const r = await sp.fetchEvents();
  assert.deepEqual(r.events, []);
  assert.match(r.errors[0], /falta Playwright/);
});

test('sportium: apagado por defecto y ligas desde el .env', () => {
  assert.equal(loadConfig({}).sportium.enabled, false);
  const cfg = loadConfig({ SPORTIUM: '1', SPORTIUM_LEAGUES: 'laliga,premier', SPORTIUM_MINUTES: '1' });
  assert.equal(cfg.sportium.enabled, true);
  assert.deepEqual(cfg.sportium.leagues, ['laliga', 'premier']);
  assert.equal(cfg.sportium.refreshMinutes, 2);
});
