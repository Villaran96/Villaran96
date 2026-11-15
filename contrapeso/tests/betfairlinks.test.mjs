import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseBetfairDate, toLinks, betfairMarketUrl } from '../server/betfairlinks.mjs';
import { attachBetfairLinks } from '../server/merge.mjs';
import { betfairTicket, betfairEntryUrl } from '../js/links.js';
import { loadConfig } from '../server/config.mjs';

const NOW = new Date('2026-11-15T10:00:00Z');

test('betfairlinks: fecha de Betfair.es (hora de Madrid) a ISO UTC', () => {
  assert.equal(parseBetfairDate('nov. 21 16:15', NOW), '2026-11-21T15:15:00.000Z');
  assert.equal(parseBetfairDate('21 nov 16:15', NOW), '2026-11-21T15:15:00.000Z');
  assert.equal(parseBetfairDate('Hoy 21:00', NOW), '2026-11-15T20:00:00.000Z');
  assert.equal(parseBetfairDate('Mañana 14:00', NOW), '2026-11-16T13:00:00.000Z');
  assert.equal(parseBetfairDate('ene. 4 18:30', NOW), '2027-01-04T17:30:00.000Z', 'enero visto en noviembre: año siguiente');
  assert.equal(parseBetfairDate('jul. 12 21:00', new Date('2027-06-01T10:00:00Z')), '2027-07-12T19:00:00.000Z', 'verano: UTC+2');
  assert.equal(parseBetfairDate('En juego', NOW), null);
});

test('betfairlinks: filas a enlaces, sin partidos en juego ni mercados raros', () => {
  const rows = [
    { marketId: '1.265235089', eventId: '36293039', href: 'es/fútbol/españa-la-liga/rayo-vallecano-valencia-apuestas-36293039', teams: ['Rayo Vallecano', 'Valencia'], date: 'nov. 21 16:15', live: false, markets: { 'tot:2.5': '1.265235092', btts: 'basura' } },
    { marketId: '1.265202154', eventId: '36289341', teams: ['Athletic de Bilbao', 'Espanyol'], date: 'nov. 20 21:00', live: true },
    { marketId: 'abc', eventId: '1', teams: ['A', 'B'], date: 'nov. 21 16:15', live: false },
    { marketId: '1.2', eventId: '1', teams: ['Solo uno'], date: 'nov. 21 16:15', live: false },
  ];
  const links = toLinks(rows, 'laliga', NOW);
  assert.equal(links.length, 1);
  assert.deepEqual(links[0], {
    id: 'bfes-1.265235089', league: 'La Liga', home: 'Rayo Vallecano', away: 'Valencia', start: '2026-11-21T15:15:00.000Z',
    marketId: '1.265235089', eventId: '36293039', url: 'https://www.betfair.es/exchange/plus/football/market/1.265235089',
    eventUrl: 'https://www.betfair.es/exchange/plus/es/f%C3%BAtbol/espa%C3%B1a-la-liga/rayo-vallecano-valencia-apuestas-36293039',
    markets: { h2h: '1.265235089', 'tot:2.5': '1.265235092' },
    book: null,
  });
  assert.equal(betfairMarketUrl('1.5'), 'https://www.betfair.es/exchange/plus/football/market/1.5');
});

test('betfairlinks: cuotas en contra de la página → libro de Betfair.es que sustituye al internacional', () => {
  const rows = [{
    marketId: '1.265235089', eventId: '36293039', href: '', teams: ['Rayo Vallecano', 'Valencia'], date: 'nov. 21 16:15', live: false,
    markets: { 'tot:2.5': '1.265235092' },
    prices: {
      h2h: { home: { back: 1.93, backSize: 160, lay: 2.06, laySize: 151 }, draw: { back: 3.55, backSize: 87, lay: 3.9, laySize: 79 }, away: { back: 4.1, backSize: 75, lay: null, laySize: null } },
      'tot:2.5': { under: { back: 1.78, backSize: 45, lay: 2, laySize: 59 }, over: { back: 1.99, backSize: 64, lay: 2.28, laySize: 51 } },
    },
  }];
  const [link] = toLinks(rows, 'laliga', NOW);
  assert.equal(link.book.key, 'betfair_es');
  assert.equal(link.book.exchange, true);
  assert.deepEqual(link.book.m.h2h, { home: { lay: 2.06, size: 151, back: 1.93 }, draw: { lay: 3.9, size: 79, back: 3.55 } }, 'sin cuota en contra no hay selección');
  assert.deepEqual(link.book.m['tot:2.5'].under, { lay: 2, size: 59, back: 1.78 });
  assert.deepEqual(link.book.ids, { h2h: '1.265235089', 'tot:2.5': '1.265235092' });
  assert.equal(toLinks([{ ...rows[0], prices: {} }], 'laliga', NOW)[0].book, null);

  const intl = { key: 'betfair_ex_eu', title: 'Betfair (internacional)', exchange: true, m: { h2h: { draw: { lay: 4 } } } };
  const casa = { key: 'sportium', title: 'Sportium', exchange: false, m: { h2h: { draw: { back: 3.6 } } } };
  const ev = { id: 'x', sport: 'soccer', home: 'Rayo Vallecano', away: 'Valencia', start: '2026-11-21T15:15:00Z', markets: { h2h: ['home', 'draw', 'away'] }, books: [casa, intl] };
  const [out] = attachBetfairLinks([ev], [link]).events;
  assert.deepEqual(out.books.map((b) => b.key), ['sportium', 'betfair_es'], 'fuera Betfair internacional');
  const api = { ...ev, books: [casa, { key: 'betfair_es', exchange: true, m: {} }] };
  assert.equal(attachBetfairLinks([api], [link]).events[0].books[1].m.h2h, undefined, 'manda la API oficial');
});

test('betfairlinks: cada partido recibe su mercado aunque los nombres cambien', () => {
  const ev = (id, home, away, start, sport = 'soccer') => ({ id, sport, home, away, start, books: [], markets: {} });
  const events = [
    ev('a', 'Rayo Vallecano', 'Valencia', '2026-11-21T15:15:00Z'),
    ev('b', 'Atlético Madrid', 'Getafe', '2026-11-22T20:00:00Z'), // al revés y con otro nombre
    ev('c', 'Real Madrid', 'Celta Vigo', '2026-11-25T20:00:00Z'), // otra hora: no se toca
    ev('d', 'Lakers', 'Celtics', '2026-11-21T15:15:00Z', 'basketball'),
  ];
  const links = [
    { id: 'bfes-1.1', home: 'Rayo Vallecano', away: 'Valencia', start: '2026-11-21T15:15:00.000Z', marketId: '1.1', eventId: '11', url: 'u1' },
    { id: 'bfes-1.2', home: 'Getafe', away: 'Atlético de Madrid', start: '2026-11-22T20:00:00.000Z', marketId: '1.2', eventId: '12', url: 'u2' },
    { id: 'bfes-1.3', home: 'Real Madrid', away: 'Celta de Vigo', start: '2026-11-21T20:00:00.000Z', marketId: '1.3', eventId: '13', url: 'u3' },
  ];
  const { events: out, matched } = attachBetfairLinks(events, links);
  assert.equal(matched, 2);
  assert.deepEqual(out[0].bfes, { marketId: '1.1', eventId: '11', url: 'u1', eventUrl: null, markets: { h2h: '1.1' } });
  assert.equal(out[1].bfes.marketId, '1.2');
  assert.equal(out[2].bfes, undefined);
  assert.equal(out[3].bfes, undefined);
  assert.equal(events[0].bfes, undefined, 'no modifica la entrada');
  const bundes = attachBetfairLinks([ev('e', 'SV Elversberg', 'SC Freiburg', '2026-11-21T14:30:00Z')],
    [{ id: 'bfes-1.4', home: 'Elversberg', away: 'Friburgo', start: '2026-11-21T14:30:00.000Z', marketId: '1.4', eventId: '14', url: 'u4' }]);
  assert.equal(bundes.matched, 1, 'Friburgo = Freiburg');
});

test('betfairlinks: el billete con el mercado entra directo en el partido de Betfair.es', () => {
  const row = { event: { home: 'Rayo Vallecano', away: 'Valencia', league: 'La Liga', start: '2026-11-21T15:15:00Z', bfes: { marketId: '1.265235089' } }, mk: 'h2h', ok: 'draw', lay: 3.9 };
  const t = betfairTicket(row, { stake: 12.345, marketId: row.event.bfes.marketId });
  assert.equal(betfairEntryUrl(t), 'https://www.betfair.es/exchange/plus/football/market/1.265235089');
  assert.equal(t.sel, 'draw');
  assert.equal(t.stake, 12.35);
  const over = betfairTicket({ ...row, mk: 'tot:2.5', ok: 'over' }, { marketId: '1.265235092' });
  assert.equal(betfairEntryUrl(over), 'https://www.betfair.es/exchange/plus/football/market/1.265235092', 'más/menos 2,5: su propio mercado');
});

test('betfairlinks: activo por defecto si se lee alguna web; BETFAIR_LINKS manda', () => {
  assert.equal(loadConfig({ SPORTIUM: '1' }).betfairLinks.enabled, true);
  assert.equal(loadConfig({}).betfairLinks.enabled, false);
  assert.equal(loadConfig({ SPORTIUM: '1', BETFAIR_LINKS: '0' }).betfairLinks.enabled, false);
  assert.equal(loadConfig({ BETFAIR_LINKS: '1', SPORTIUM_CHANNEL: 'chrome' }).betfairLinks.channel, 'chrome');
});
