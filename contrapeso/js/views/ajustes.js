// Ajustes: mis casas, fuente de cuotas, comisiones, valoración de bonos,
// preferencias y copias de seguridad.

import {
  state, session, odds, O, C, nz, save, render, go, route, registerActions, field, select, seg, pageHead, statusHTML,
  loadOdds, ODDS_CACHE_KEY, plans, applyTheme, paintAccount, defaults, api, assumptions, can, lockCard, currentAlerts, refreshSession,
  hasBetfairHelper,
} from '../core.js';
import {
  esc, icon, toast, download, copyText, storage, isoDay, fmt,
} from '../util.js';
import { BOOKIES, MAIN_BOOKIES } from '../data.js';
import { installCard } from '../pwa.js';
import { alertLine } from '../alerts.js';

const bookCheck = (mine) => ([, name]) => `<label class="check"><input type="checkbox" data-act-change="mybook-toggle" value="${esc(name)}" ${mine.has(name) ? 'checked' : ''}><span>${esc(name)}</span></label>`;

const SPORT_NAMES = {
  soccer_spain_la_liga: 'LaLiga',
  soccer_spain_segunda_division: 'LaLiga Hypermotion',
  soccer_epl: 'Premier League',
  soccer_italy_serie_a: 'Serie A',
  soccer_germany_bundesliga: 'Bundesliga',
  soccer_france_ligue_one: 'Ligue 1',
  soccer_uefa_champs_league: 'Champions League',
  soccer_uefa_europa_league: 'Europa League',
  basketball_nba: 'NBA',
  basketball_euroleague: 'Euroliga',
  soccer_netherlands_eredivisie: 'Eredivisie',
  soccer_portugal_primeira_liga: 'Primeira Liga',
  soccer_efl_champ: 'Championship',
  soccer_uefa_europa_conference_league: 'Conference League',
  soccer_turkey_super_league: 'Superliga turca',
  soccer_belgium_first_div: 'Primera belga',
  soccer_brazil_campeonato: 'Brasileirão',
  soccer_argentina_primera_division: 'Primera argentina',
  soccer_usa_mls: 'MLS',
  americanfootball_nfl: 'NFL',
  icehockey_nhl: 'NHL',
};

const EXCHANGES = [
  ['betfair_es', 'Betfair.es'],
  ['betfair_ex_eu', 'Betfair (internacional)'],
  ['matchbook', 'Matchbook'],
  ['smarkets', 'Smarkets'],
];

/** Extensión «Contrapeso para Betfair»: marca la apuesta en contra y el importe en Betfair.es. */
function betfairHelperSection() {
  const on = hasBetfairHelper();
  return `<section class="panel" id="extension-betfair">
    <div class="panel-head"><h2>${icon('external', 16)} Extensión de Betfair</h2><span class="pill ${on ? 'pill-ok' : ''}">${on ? 'Instalada' : 'Sin instalar'}</span></div>
    <p class="muted small">Con ella, el botón de Betfair del oddsmatcher y de la calculadora te lleva al partido en Betfair.es, pulsa «en contra» en la selección (por ejemplo, Empate) y escribe el importe que te da la calculadora. Si la cuota ha cambiado, te avisa. La apuesta la confirmas tú con «Realizar apuesta».</p>
    ${on ? `<p class="small ok">${icon('check', 14)} Lista en este navegador. Abre cualquier partido del oddsmatcher y pulsa el botón de Betfair.</p>` : `<ol class="how">
      <li><span>Abre <b>chrome://extensions</b> (en Edge, <b>edge://extensions</b>) en una pestaña nueva y activa el <b>Modo de desarrollador</b>.</span><button class="btn btn-ghost btn-xs" data-act="ext-copy" data-text="chrome://extensions">Copiar</button></li>
      <li><span>Pulsa <b>Cargar descomprimida</b> y elige la carpeta <b>extension</b> que está dentro de la carpeta de Contrapeso.</span></li>
      <li><span>Vuelve aquí y recarga la página: arriba pondrá «Instalada».</span></li>
    </ol>`}
  </section>`;
}

function sourceSection() {
  const s = state.settings;
  const sports = [...O.DEFAULT_SPORTS, ...O.EXTRA_SPORTS];
  const serverOdds = session.backend && session.config?.odds?.configured;
  const providers = [['auto', 'Cuotas reales'], ['demo', 'Simulación'], ['api', 'The Odds API']];
  if (session.backend || s.provider === 'server') providers.push(['server', 'Servidor']);
  return `<section class="panel">
    <div class="panel-head"><h2>Fuente de cuotas</h2><span class="status-inline" data-status="full">${statusHTML()}</span></div>
    ${seg('settings.provider', providers)}
    <p class="field-hint">${{
      auto: serverOdds ? 'Usa las cuotas reales que descarga el servidor (casas y Betfair.es).' : 'Usa las cuotas reales del servidor o de tu clave de The Odds API. Si no hay ninguna, el oddsmatcher no enseña partidos: no se inventan.',
      demo: 'Partidos y cuotas inventados para ver cómo funciona la herramienta. No existen en las casas ni en Betfair.',
      api: 'Descarga las cuotas desde tu navegador con tu propia clave.',
      server: 'Las cuotas las descarga el servidor para todos los usuarios.',
    }[s.provider] || ''}</p>
    ${serverOdds ? '' : `<div class="banner">${icon('info', 16)}<span>The Odds API no trae cuotas de Bet365, DAZN Bet, Sportium ni Retabet en España (de Winamax, solo la versión francesa). Con el servidor y una clave de odds-api.io (<code>ODDSAPIIO_KEY</code>) salen Bet365, Winamax y Retabet de España. DAZN Bet y Sportium no los da ningún proveedor de cuotas revisado. Para esas casas, abre el partido en el oddsmatcher y escribe la cuota real en «Comprobar cuota real»: se recalcula todo.</span></div>`}
    ${s.provider === 'api' || (s.provider === 'auto' && !serverOdds) ? `<div class="form-grid">
      <label class="field" for="f-settings-apiKey"><span class="field-label">Clave de The Odds API</span><span class="field-input"><input id="f-settings-apiKey" data-k="settings.apiKey" type="password" value="${esc(s.apiKey)}" autocomplete="off" spellcheck="false"></span>
        <span class="field-hint">Se guarda solo en este navegador. Tiene plan gratuito de 500 créditos al mes en the-odds-api.com.</span></label>
      ${field('settings.bookmakers', 'Casas (claves de The Odds API)', { mode: 'text', hint: 'Bet365 no está en The Odds API para La Liga y Winamax solo como winamax_fr. Vacío = todas las casas de la región.' })}
      ${select('settings.regions', 'Región (si no pones casas)', [['eu', 'Europa'], ['eu,uk', 'Europa y Reino Unido'], ['uk', 'Reino Unido']])}
      ${select('settings.markets', 'Mercados', [['h2h', '1X2 / ganador'], ['h2h,totals', '1X2 y más/menos goles']])}
      ${field('settings.cacheMinutes', 'Reutilizar cuotas durante', { unit: 'min' })}
    </div>
    <fieldset class="checks"><legend class="field-label">Ligas</legend>
      ${sports.map((k) => `<label class="check"><input type="checkbox" data-act-change="sport-toggle" value="${k}" ${s.sports.includes(k) ? 'checked' : ''}><span>${esc(SPORT_NAMES[k] || k)}</span></label>`).join('')}
    </fieldset>
    <p class="field-hint">Cada actualización gasta <b>${O.oddsApiCost({ sports: s.sports, markets: s.markets || 'h2h', bookmakers: String(s.bookmakers || '').split(',').map((x) => x.trim()).filter(Boolean), regions: s.regions })}</b> créditos (las cuotas en contra de Betfair cuentan como un mercado más).</p>
    <div class="actions"><button class="btn" data-act="test-api">${icon('bolt', 16)} Probar la clave</button><button class="btn btn-primary" data-act="apply-source">${icon('refresh', 16)} Cargar cuotas</button></div>
    <p id="api-test" class="field-hint" aria-live="polite"></p>` : `<div class="actions"><button class="btn btn-primary" data-act="apply-source">${icon('refresh', 16)} Cargar cuotas</button></div>`}
  </section>`;
}

/** Lo que ahora mismo cumple tus avisos y los últimos avisos (se repinta al llegar las cuotas). */
function alertNowHTML(now = currentAlerts({ max: 3 }), log = state.ui.alertLog || []) {
  let empty = 'Ninguna cuota. Baja un poco los mínimos si quieres más avisos.';
  if (odds.loading && !odds.events.length) empty = 'Cargando cuotas…';
  else if (['none', 'demo'].includes(odds.source)) empty = 'Sin cuotas reales cargadas.';
  return `<span class="field-label">Ahora mismo cumplen tus avisos</span>
      ${now.length ? `<ul class="alert-list">${now.map((r) => `<li>${esc(alertLine(r))}</li>`).join('')}</ul>` : `<p class="muted small">${empty}</p>`}
      ${log.length ? `<details class="steps-preview"><summary>Últimos avisos (${log.length})</summary><ul class="alert-list">${log.map((x) => `<li><span class="muted small">${esc(fmt.ago(x.at))}</span> ${esc(x.text)}</li>`).join('')}</ul></details>` : ''}`;
}

const notifState = () => {
  if (!('Notification' in window)) return ['unsupported', 'Este navegador no permite notificaciones.'];
  if (Notification.permission === 'granted') return ['granted', 'Notificaciones del navegador activadas.'];
  if (Notification.permission === 'denied') return ['denied', 'Has bloqueado las notificaciones: actívalas en los permisos del navegador para esta web.'];
  return ['default', 'Las notificaciones del navegador están sin activar.'];
};

/** Avisos de cuotas: qué avisar, por dónde y una prueba. */
function alertsSection() {
  const a = state.settings.alerts || {};
  const locked = !can('odds.alerts');
  const [ns, ntext] = notifState();
  const u = session.user;
  const tgOn = session.backend && session.config?.telegram;
  const now = currentAlerts({ max: 3 });
  const log = state.ui.alertLog || [];
  const check = (k, label) => `<label class="check"><input type="checkbox" data-k="settings.alerts.${k}" ${a[k] !== false ? 'checked' : ''}><span>${label}</span></label>`;
  return `<section class="panel" id="avisos">
    <div class="panel-head"><h2>${icon('bell', 16)} Avisos de cuotas</h2>${locked ? `<span class="pill">Plan ${esc(plans().bienvenida.name)}</span>` : ''}</div>
    ${locked ? `${lockCard('odds.alerts', { text: 'Te avisamos en el móvil (Telegram o notificación) cuando sale una cuota con buen rating en tus casas.' })}</section>` : ''}
    ${locked ? '' : `<p class="muted small">Te avisamos cuando aparece una cuota que cumple esto. Deja un tipo vacío para no recibir avisos de él.</p>
    ${check('on', 'Avisos activados')}
    <div class="form-grid pair">
      ${field('settings.alerts.normal', 'Calificantes con rating desde', { unit: '%', placeholder: 'sin avisos', hint: '98 % o más: pierdes menos de 2 € por cada 100 €.' })}
      ${field('settings.alerts.snr', 'Freebets con retención desde', { unit: '%', placeholder: 'sin avisos', hint: '75 % o más es una freebet muy buena.' })}
      ${field('settings.alerts.minOdds', 'Cuota mínima')}
      ${field('settings.alerts.maxOdds', 'Cuota máxima')}
      ${field('settings.alerts.minSize', 'Liquidez mínima en Betfair', { unit: '€', placeholder: '0' })}
      ${field('settings.alerts.minLead', 'Que falten al menos', { unit: 'min', hint: 'Para que te dé tiempo a apostar.' })}
    </div>
    ${check('myOnly', `Solo de mis casas (${esc(state.settings.myBookies.join(', ') || 'ninguna marcada')})`)}
    <div class="alert-channels">
      <div class="alert-channel">
        <b>${icon('bell', 15)} En este dispositivo</b>
        <p class="muted small">${esc(ntext)} Avisan mientras tengas la web o la app abierta.</p>
        ${ns === 'default' ? `<button class="btn btn-sm" data-act="notif">${icon('bell', 15)} Activar notificaciones</button>` : ''}
      </div>
      <div class="alert-channel">
        <b>${icon('external', 15)} Telegram</b>
        ${!session.backend ? '<p class="muted small">Funciona con la web publicada en tu servidor: te llegan aunque tengas el móvil bloqueado.</p>'
    : !tgOn ? '<p class="muted small">El servidor aún no tiene el bot de Telegram configurado (TELEGRAM_BOT_TOKEN).</p>'
      : !u ? '<p class="muted small">Entra en tu cuenta para conectar Telegram.</p>'
        : u.telegram
          ? `<p class="small ok">${icon('check', 14)} Conectado. Te llegan los avisos aunque tengas el móvil bloqueado.</p>${check('telegram', 'Mandarme los avisos por Telegram')}<div class="actions"><button class="btn btn-sm" data-act="tg-test">Mandar una prueba</button><button class="btn btn-sm btn-ghost" data-act="tg-unlink">Desconectar</button></div>`
          : `<p class="muted small">Te llegan aunque tengas el móvil bloqueado. Pulsa, se abre Telegram y dale a «Iniciar».</p><button class="btn btn-sm btn-primary" data-act="tg-link" ${locked ? 'disabled' : ''}>Conectar Telegram</button>`}
      </div>
    </div>
    <div class="alert-now" id="alert-now">${alertNowHTML(now, log)}</div>
  </section>`}`;
}

/** Qué significan los supuestos: rating de una calificante y retención de una freebet. */
function assumptionsPreview() {
  const a = assumptions();
  const lay = (b) => b * (1 + a.spread / 100);
  const q = C.backLay({ stake: 100, back: a.qualOdds, lay: lay(a.qualOdds), commission: a.commission });
  const f = C.backLay({ stake: 100, back: a.snrOdds, lay: lay(a.snrOdds), commission: a.commission, type: 'snr' });
  if (!q.valid || !f.valid) return 'Revisa los números: alguno no es válido.';
  return `Con estos números, una calificante de 100 € te cuesta <b>${fmt.eur(Math.abs(q.profit))}</b> y una freebet de 100 € te deja <b>${fmt.eur(f.profit)}</b> (retención del ${fmt.pct(f.retention)}).`;
}

function renderAjustes() {
  const s = state.settings;
  const mine = new Set(s.myBookies);
  return `${pageHead('Ajustes', 'Tus casas, la fuente de cuotas, comisiones y tus datos.')}
  <section class="panel" id="casas">
    <div class="panel-head"><h2>${icon('star', 16)} Mis casas</h2><span class="muted small">${mine.size} marcadas</span></div>
    <p class="muted small">Marca las casas en las que tienes cuenta. El oddsmatcher podrá enseñarte solo sus cuotas con el filtro «Solo mis casas».</p>
    <div class="checks">${BOOKIES.filter(([, name]) => MAIN_BOOKIES.includes(name)).map(bookCheck(mine)).join('')}</div>
    <details class="steps-preview" ${[...mine].some((n) => !MAIN_BOOKIES.includes(n)) ? 'open' : ''}><summary>Otras casas con licencia en España</summary>
      <div class="checks">${BOOKIES.filter(([, name]) => !MAIN_BOOKIES.includes(name)).map(bookCheck(mine)).join('')}</div>
    </details>
  </section>
  ${sourceSection()}
  <section class="panel">
    <div class="panel-head"><h2>Comisiones de los exchanges</h2></div>
    <div class="form-grid">
      ${EXCHANGES.map(([k, t]) => field(`settings.commissions.${k}`, t, { unit: '%' })).join('')}
      ${field('settings.defaultCommission', 'Cualquier otro', { unit: '%' })}
    </div>
    <p class="field-hint">Pon la comisión que te cobra tu cuenta. Cambia el rating del oddsmatcher y todos los cálculos.</p>
  </section>
  ${betfairHelperSection()}
  <section class="panel">
    <div class="panel-head"><h2>Cómo valorar los bonos</h2><button class="btn btn-ghost btn-sm" data-act="assumptions-reset">Volver a los valores prudentes</button></div>
    <p class="muted small">Con estos números se calcula el «valor estimado» de cada bono. Vienen prudentes, pensados para quien empieza y usa cuotas moderadas: un bono de 200 € en freebets queda en unos 110–130 €. Con cuotas más altas y más saldo en Betfair se saca algo más.</p>
    <div class="form-grid">
      ${field('settings.assumptions.qualOdds', 'Cuota típica en calificantes')}
      ${field('settings.assumptions.snrOdds', 'Cuota típica con freebet SNR')}
      ${field('settings.assumptions.srOdds', 'Cuota típica con freebet SR')}
      ${field('settings.assumptions.refundOdds', 'Cuota típica en reembolsos')}
      ${field('settings.assumptions.spread', 'Diferencia favor-contra', { unit: '%' })}
      ${field('settings.assumptions.refundRetention', 'Lo que vale un reembolso en freebets', { unit: '%' })}
    </div>
    <p class="field-hint" id="assumptions-preview">${assumptionsPreview()}</p>
  </section>
  <section class="panel">
    <div class="panel-head"><h2>App en el móvil</h2></div>
    ${installCard()}
  </section>
  ${alertsSection()}
  <section class="panel">
    <div class="panel-head"><h2>Preferencias</h2></div>
    <div class="filter-row">
      <div class="field"><span class="field-label">Tema</span>${seg('settings.theme', [['auto', 'Automático'], ['light', 'Claro'], ['dark', 'Oscuro']])}</div>
    </div>
    ${!session.backend ? `<div class="field"><span class="field-label">Vista previa: ver la web con el plan</span>${seg('settings.previewPlan', [['free', plans().free.name], ['bienvenida', plans().bienvenida.name], ['recurrentes', plans().recurrentes.name], ['metodo', plans().metodo.name]])}</div>` : ''}
  </section>
  <section class="panel" id="datos">
    <div class="panel-head"><h2>Tus datos</h2></div>
    <p class="muted small">${session.user ? 'Tus bonos y beneficios se guardan en tu cuenta. Aun así, puedes descargar una copia.' : 'Todo se guarda en este navegador. Haz copias de seguridad de vez en cuando.'}</p>
    <div class="actions">
      <button class="btn" data-act="export-json">${icon('download', 16)} Descargar copia</button>
      <button class="btn" data-act="copy-json">${icon('copy', 16)} Copiar copia</button>
    </div>
    <label class="field" for="f-import"><span class="field-label">Importar una copia (pega el contenido o elige el archivo)</span>
      <textarea id="f-import" rows="4" placeholder='{"bets": [...], "offers": [...]}'></textarea></label>
    <div class="actions">
      <label class="btn">${icon('upload', 16)} Elegir archivo<input type="file" accept=".json,application/json" data-act-change="import-file" hidden></label>
      <button class="btn btn-primary" data-act="import-json">Importar</button>
      <button class="btn btn-ghost btn-danger ${state.ui.confirmReset ? 'is-confirm' : ''}" data-act="reset-all">${icon('trash', 16)} ${state.ui.confirmReset ? 'Se borrará todo. Pulsa otra vez' : 'Borrar todo'}</button>
    </div>
  </section>`;
}

route('ajustes', {
  render: renderAjustes,
  nav: 'ajustes',
  usesOdds: true,
  refresh: () => {
    const el = document.getElementById('assumptions-preview');
    if (el) el.innerHTML = assumptionsPreview();
    const an = document.getElementById('alert-now');
    if (an) an.innerHTML = alertNowHTML();
  },
});

/* ------------------------------------------------------------ copias */

function exportPayload() {
  return JSON.stringify({
    app: 'contrapeso', version: 2, exported: new Date().toISOString(), bets: state.bets, offers: state.offers, settings: { ...state.settings, apiKey: '' }, guide: state.guide,
  }, null, 2);
}

export function importData(text) {
  try {
    const data = JSON.parse(text);
    if (!data || (!Array.isArray(data.bets) && !Array.isArray(data.offers))) throw new Error('formato');
    const ids = new Set(state.bets.map((b) => b.id));
    const newBets = (data.bets || []).filter((b) => b && !ids.has(b.id));
    const oids = new Set(state.offers.map((o) => o.id));
    const newOffers = (data.offers || []).filter((o) => o && !oids.has(o.id));
    state.bets.push(...newBets);
    state.offers.push(...newOffers);
    if (data.settings) {
      const { apiKey, ...rest } = data.settings;
      Object.assign(state.settings, rest);
    }
    save();
    toast(`Importadas ${newBets.length} operaciones y ${newOffers.length} bonos`, 'good');
    render();
  } catch {
    toast('No se pudo leer la copia. Tiene que ser el archivo que descargaste de Contrapeso.', 'warn');
  }
}

registerActions({
  'ext-copy': async (b) => {
    const ok = await copyText(b.dataset.text);
    toast(ok ? `Copiado: ${b.dataset.text}. Pégalo en la barra de direcciones.` : `Escribe ${b.dataset.text} en la barra de direcciones.`, ok ? 'good' : 'warn');
  },
  'assumptions-reset': () => {
    state.settings.assumptions = { ...defaults().settings.assumptions };
    save();
    toast('Valores prudentes restaurados', 'good');
    render();
  },
  'apply-source': () => {
    storage.remove(ODDS_CACHE_KEY);
    odds.events = [];
    loadOdds({ force: true }).then(() => toast(odds.error ? 'No se pudieron cargar cuotas reales' : `Cargados ${odds.events.length} partidos`, odds.error ? 'warn' : 'good'));
  },
  'test-api': async () => {
    const out = document.getElementById('api-test');
    if (!state.settings.apiKey) { if (out) out.textContent = 'Escribe primero tu clave.'; return; }
    if (out) out.textContent = 'Probando…';
    try {
      const list = await O.fetchSportsList(state.settings.apiKey);
      const soccer = list.filter((x) => x.group === 'Soccer').length;
      if (out) out.textContent = `La clave funciona: ${list.length} competiciones activas (${soccer} de fútbol). Esta prueba no gasta créditos.`;
    } catch (e) {
      if (out) out.textContent = e instanceof TypeError ? 'El navegador bloqueó la conexión. En la vista previa de claude.ai es normal: prueba desde tu dominio.' : `No funciona: ${e.message}`;
    }
  },
  notif: async () => {
    try {
      if (!('Notification' in window)) throw new Error('sin soporte');
      const p = await Notification.requestPermission();
      toast(p === 'granted' ? 'Notificaciones activadas' : 'El navegador no ha dado permiso para notificaciones', p === 'granted' ? 'good' : 'warn');
      if (p === 'granted') { try { new Notification('Contrapeso', { body: 'Así te llegarán los avisos de cuotas.', icon: 'assets/icons/icon-192.png' }); } catch { /* sin notificaciones */ } }
      render();
    } catch {
      toast('Este navegador no permite avisos aquí.', 'warn');
    }
  },
  'tg-link': async (b) => {
    b.disabled = true;
    try {
      const { url } = await api.telegramLink();
      window.open(url, '_blank', 'noopener');
      toast('Se ha abierto Telegram: pulsa «Iniciar» en el chat del bot.', 'good');
      // Espera a que el bot confirme el enlace (hasta 2 minutos).
      for (let i = 0; i < 40; i += 1) {
        await new Promise((ok) => { setTimeout(ok, 3000); });
        await refreshSession();
        if (session.user?.telegram) { toast('Telegram conectado. Te llegarán los avisos ahí.', 'good'); break; }
      }
    } catch (e) {
      toast(e.message, 'warn');
    }
    render();
  },
  'tg-unlink': async () => {
    try { await api.telegramUnlink(); await refreshSession(); toast('Telegram desconectado'); } catch (e) { toast(e.message, 'warn'); }
    render();
  },
  'tg-test': async () => {
    try { await api.telegramTest(); toast('Prueba enviada: mira Telegram.', 'good'); } catch (e) { toast(e.message, 'warn'); }
  },
  'export-json': () => download(`contrapeso-copia-${isoDay()}.json`, exportPayload()),
  'copy-json': () => copyText(exportPayload()),
  'import-json': () => {
    const text = document.getElementById('f-import')?.value || '';
    if (!text.trim()) { toast('Pega primero el contenido de la copia.', 'warn'); return; }
    importData(text);
  },
  'reset-all': () => {
    if (!state.ui.confirmReset) {
      state.ui.confirmReset = true;
      render();
      setTimeout(() => { if (state.ui.confirmReset) { state.ui.confirmReset = false; if (location.hash === '#ajustes') render(); } }, 4000);
      return;
    }
    const fresh = defaults();
    Object.keys(state).forEach((k) => { delete state[k]; });
    Object.assign(state, fresh, { seeded: true });
    storage.remove(ODDS_CACHE_KEY);
    save();
    toast('Datos borrados');
    loadOdds({ force: true });
    render();
  },
});

export function onSportToggle(el) {
  const sp = new Set(state.settings.sports);
  if (el.checked) sp.add(el.value); else sp.delete(el.value);
  state.settings.sports = [...sp];
  save();
  render();
}

export function onMyBookToggle(el) {
  const mine = new Set(state.settings.myBookies);
  if (el.checked) mine.add(el.value); else mine.delete(el.value);
  state.settings.myBookies = [...mine];
  save();
  const head = el.closest('.panel')?.querySelector('.panel-head .muted');
  if (head) head.textContent = `${mine.size} marcadas`;
}

export { applyTheme, paintAccount, go, api };
