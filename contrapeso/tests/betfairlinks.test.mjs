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
  });
  assert.equal(betfairMarketUrl('1.5'), 'https://www.betfair.es/exchange/plus/football/market/1.5');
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
