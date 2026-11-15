import test from 'node:test';
import assert from 'node:assert/strict';
import {
  learnSearch, learnBetfair, fillSearch, fillBetfair, searchTerm, cleanSearchLinks, validBetfairTemplate,
} from '../js/links.js';

test('aprende la búsqueda de una casa a partir de una búsqueda real', () => {
  assert.equal(learnSearch('https://www.casa.es/apuestas/buscar?q=Sevilla&tipo=1'), 'https://www.casa.es/apuestas/buscar?q={query}&tipo=1');
  assert.equal(learnSearch('https://www.casa.es/#/AX/K^Sevilla/'), 'https://www.casa.es/#/AX/K^{query}/', 'también en la parte tras #');
  assert.equal(learnSearch('https://www.casa.es/search/sevilla'), 'https://www.casa.es/search/{query}', 'sin distinguir mayúsculas');
  assert.equal(learnSearch('https://www.casa.es/apuestas'), null, 'sin el equipo no hay plantilla');
  assert.equal(learnSearch('javascript:alert(1)//Sevilla'), null, 'solo https');
  assert.equal(fillSearch('https://www.casa.es/buscar?q={query}', 'Real Madrid'), 'https://www.casa.es/buscar?q=Real%20Madrid');
});

test('aprende el enlace de Betfair.es con el mercado o con el partido', () => {
  const m = learnBetfair('https://www.betfair.es/exchange/plus/es/f%C3%BAtbol/laliga/sevilla-v-betis-apuestas-34567890/market/1.234567890?nodeId=1');
  assert.equal(m.kind, 'market');
  assert.equal(m.template, 'https://www.betfair.es/exchange/plus/es/f%C3%BAtbol/laliga/sevilla-v-betis-apuestas-34567890/market/{marketId}?nodeId=1');
  const e = learnBetfair('https://www.betfair.es/exchange/plus/es/f%C3%BAtbol/laliga/sevilla-v-betis-apuestas-34567890');
  assert.equal(e.kind, 'event');
  assert.ok(e.template.endsWith('-apuestas-{eventId}'));
  assert.equal(learnBetfair('https://www.otra.es/1.234567890'), null, 'solo Betfair');
  assert.equal(fillBetfair(m.template, { marketId: '1.999', eventId: '1' }).includes('/market/1.999?'), true);
  assert.equal(fillBetfair(e.template, { marketId: '1.999', eventId: '35123456' }).endsWith('-apuestas-35123456'), true);
  assert.equal(fillBetfair(m.template, { eventId: '35123456' }), null, 'sin mercado no hay enlace al mercado');
  assert.ok(validBetfairTemplate(m.template) && validBetfairTemplate(e.template));
  // La dirección corta de un mercado vale para cualquier deporte.
  const g = learnBetfair('https://www.betfair.es/exchange/plus/football/market/1.234567890');
  assert.equal(g.template, 'https://www.betfair.es/exchange/plus/{sport}/market/{marketId}');
  assert.equal(fillBetfair(g.template, { marketId: '1.9', sport: 'tennis' }), 'https://www.betfair.es/exchange/plus/tennis/market/1.9');
  assert.equal(fillBetfair(g.template, { marketId: '1.9' }), 'https://www.betfair.es/exchange/plus/football/market/1.9');
  assert.ok(!validBetfairTemplate('https://www.betfair.es/exchange/plus/'));
});

test('el equipo para buscar va sin siglas de club y los enlaces se limpian', () => {
  assert.equal(searchTerm('Sevilla FC'), 'Sevilla');
  assert.equal(searchTerm('RCD Espanyol'), 'Espanyol');
  assert.equal(searchTerm('Real Madrid'), 'Real Madrid');
  assert.deepEqual(cleanSearchLinks({
    bet365: 'https://www.bet365.es/#/AX/K^{query}/', winamax: 'http://inseguro.es/{query}', sportium: 'https://www.sportium.es/sin-hueco', otra: 'https://x.es/{query}',
  }), { bet365: 'https://www.bet365.es/#/AX/K^{query}/' });
});

import {
  betfairTicket, betfairEntryUrl, betfairCompetitionId, encodeTicket, decodeTicket, betfairTicketUrl,
} from '../js/links.js';

test('betfair: billete de una fila 1X2 con importe y cuota de la calculadora', () => {
  const row = { mk: 'h2h', ok: 'draw', lay: 4.2, event: { home: 'Rayo Vallecano', away: 'Valencia', start: '2026-11-21T15:15:00Z', league: 'La Liga - Spain' } };
  const t = betfairTicket(row, { stake: 12.345 });
  assert.deepEqual(t, {
    v: 1, home: 'Rayo Vallecano', away: 'Valencia', start: '2026-11-21T15:15:00Z', league: 'La Liga - Spain', mk: 'h2h', sel: 'draw', side: 'lay', odds: 4.2, stake: 12.35, marketId: null, eventUrl: null,
  });
  assert.equal(betfairTicket(row, { odds: 4.1 }).odds, 4.1, 'la cuota escrita en la calculadora manda');
  assert.equal(betfairTicket({ ...row, mk: 'tot:2.5', ok: 'over' }).sel, 'over', 'también más/menos');
  assert.equal(betfairTicket({ ...row, mk: 'btts', ok: 'no' }).mk, 'btts', 'y ambos marcan');
  assert.equal(betfairTicket({ ...row, mk: 'totals' }), null, 'mercado desconocido');
  assert.equal(betfairTicket({ ...row, ok: 'over' }), null, 'selección que no es de ese mercado');
});

test('betfair: sin número de mercado, entra en la página del partido', () => {
  const eventUrl = 'https://www.betfair.es/exchange/plus/es/f%C3%BAtbol/espa%C3%B1a-la-liga/rayo-vallecano-valencia-apuestas-36293039';
  assert.equal(betfairEntryUrl({ eventUrl, league: 'La Liga' }), eventUrl);
  assert.equal(betfairEntryUrl({ eventUrl: 'https://malo.example/x', league: 'La Liga' }), 'https://www.betfair.es/exchange/plus/es/f%C3%BAtbol/x-apuestas-117', 'solo Betfair.es');
});

test('betfair: entra en el mercado si se conoce; si no, en la liga o en el fútbol', () => {
  assert.equal(betfairEntryUrl({ marketId: '1.265235089' }), 'https://www.betfair.es/exchange/plus/football/market/1.265235089');
  assert.equal(betfairEntryUrl({ league: 'La Liga - Spain' }), 'https://www.betfair.es/exchange/plus/es/f%C3%BAtbol/x-apuestas-117');
  assert.equal(betfairEntryUrl({ league: 'Liga de Ecuador' }), 'https://www.betfair.es/exchange/plus/es/f%C3%BAtbol-apuestas-1');
  assert.equal(betfairCompetitionId('Premier League'), 10932509);
  assert.equal(betfairCompetitionId('Serie A - Italy'), 81);
  assert.equal(betfairCompetitionId('Serie A - Brazil'), null);
  assert.equal(betfairCompetitionId('Bundesliga'), 59);
  assert.equal(betfairCompetitionId('Ligue 1'), 55);
  assert.equal(betfairCompetitionId('LaLiga 2 - España'), null);
});

test('betfair: el billete va en la dirección detrás de # y se lee igual (con tildes)', () => {
  const t = { v: 1, home: 'Atlético de Madrid', away: 'Málaga', sel: 'away', side: 'lay', odds: 3.5, stake: 20, league: 'La Liga' };
  const url = betfairTicketUrl(t);
  assert.match(url, /^https:\/\/www\.betfair\.es\/exchange\/plus\/es\/f%C3%BAtbol\/x-apuestas-117#contrapeso=[A-Za-z0-9_-]+$/);
  assert.deepEqual(decodeTicket(url.split('#contrapeso=')[1]), t);
  assert.deepEqual(decodeTicket(encodeTicket(t)), t);
  assert.equal(decodeTicket('basura!'), null);
});
