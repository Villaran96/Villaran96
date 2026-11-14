// Bonos: guías de bienvenida casa por casa, promociones recurrentes y el
// seguimiento de los bonos propios, paso a paso.

import {
  state, C, n, nz, save, render, go, route, registerActions, field, select, money, pageHead, kpi, exampleBanner,
  flowBar, lockCard, content, can, plans, assumptions, runStep, offerSteps, offerTitle, offerFromSource, markFlowStep, bookieHome,
  extLink, stepButton, DAY, valueRange, guideStatus,
} from '../core.js';
import {
  fmt, esc, icon, toast, uid, isoDay, reviewedLabel,
} from '../util.js';
import { OFFER_KINDS, DETAIL_FIELDS } from '../data.js';

const STATUS = { todo: 'Por hacer', active: 'En curso', done: 'Completado', skip: 'Descartado' };
const DAYS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const value = (o) => C.offerValue(o, assumptions());
const kindOf = (k) => OFFER_KINDS[k] || OFFER_KINDS.other;
const startedFrom = (sourceId) => state.offers.find((o) => o.from === sourceId && o.status !== 'skip');

function defaultTab() {
  if (state.ui.bonosTab) return state.ui.bonosTab;
  return state.offers.some((o) => !o.example && (o.status === 'active' || o.status === 'todo')) ? 'mis' : 'bienvenida';
}

function renderBonos() {
  const tab = defaultTab();
  const c = content();
  const openMine = state.offers.filter((o) => o.status === 'todo' || o.status === 'active').length;
  const tabs = [
    ['bienvenida', 'Bienvenida', c.guides.length],
    ['recurrentes', 'Recurrentes', c.promos.length],
    ['mis', 'Mis bonos', openMine],
  ];
  const body = tab === 'bienvenida' ? welcomeTab(c) : tab === 'recurrentes' ? recurringTab(c) : mineTab();
  return `${flowBar()}${pageHead('Bonos', 'Elige un bono, sigue sus pasos y cada botón te lleva a la herramienta que toca: oddsmatcher, calculadora o la web de la casa.', `<button class="btn btn-primary" data-act="toggle-add-offer">${icon('plus', 16)} Añadir un bono a mano</button>`)}
  <nav class="tabs" aria-label="Tipos de bono">${tabs.map(([k, t, count]) => `<button class="tab ${k === tab ? 'is-active' : ''}" data-act="bonos-tab" data-tab="${k}" ${k === tab ? 'aria-current="page"' : ''}>${t}${count ? `<span class="tab-count">${count}</span>` : ''}</button>`).join('')}</nav>
  ${state.ui.addOffer ? addOfferForm() : ''}
  ${body}`;
}

/* ------------------------------------------------------------ bienvenida */

const e0 = (x) => fmt.eur0(C.num(x));
const odd = (x) => fmt.odds(C.num(x));

/** Dificultad que se enseña en la tarjeta: la del contenido o una deducida del tipo de bono. */
function levelOf(g) {
  if (g.level) return g.level;
  const p = g.params || {};
  if (g.kind === 'rollover' || g.kind === 'casino') return 'Avanzado';
  if (C.num(p.accaShare) > 0 || C.num(p.parts) > 1 || (C.num(p.chunk) > 0 && C.num(p.chunk) <= 25)) return 'Intermedio';
  return 'Principiante';
}

/** Una frase con lo que hay que hacer, sacada de los números del bono. */
function shortDesc(g) {
  const p = g.params || {};
  if (g.kind === 'bet_get') {
    const parts = C.num(p.parts);
    if (parts > 1) {
      return `En ${parts} depósitos: cada vez apuesta ${e0(C.num(p.qualStake) / parts)} a cuota ${odd(p.minOdds)} o más y recibe ${e0(C.num(p.freebet) / parts)} en apuestas gratis (${e0(p.freebet)} en total).`;
    }
    const extra = [C.num(p.chunk) > 0 ? `en freebets de hasta ${e0(p.chunk)}` : '', C.num(p.accaShare) > 0 ? `el ${C.num(p.accaShare)} % para combinadas` : ''].filter(Boolean).join(', ');
    return `Apuesta ${e0(p.qualStake)} a cuota ${odd(p.minOdds)} o más y recibe ${e0(p.freebet)} en apuestas gratis${extra ? ` (${extra})` : ''}.`;
  }
  if (g.kind === 'refund') return `Apuesta ${e0(p.stake)}: si pierde, te devuelven ${e0(p.refund)} en apuestas gratis.`;
  if (g.kind === 'rollover') return `Bono de ${e0(p.bonus)} que hay que apostar ${C.num(p.multiplier)} veces a cuota ${odd(p.minOdds)} o más.`;
  if (g.kind === 'casino') return `Bono de casino de ${e0(p.bonus)} con requisito de apuesta x${C.num(p.wagering)}.`;
  return kindOf(g.kind).hint;
}

const WELCOME_TABS = [
  ['todo', 'Sin hacer'],
  ['active', 'En curso'],
  ['done', 'Completados'],
  ['skip', 'Descartados'],
];

const HERO = {
  todo: 'Te quedan por sacar',
  active: 'En curso, por sacar',
  done: 'Ya has sacado',
  skip: 'Has dejado pasar',
};

/** Lo que vale un bono en esta pestaña: en Completados, lo que ganaste de verdad si lo anotaste. */
function cardValue(g, st) {
  if (st === 'done') {
    const o = state.offers.find((x) => x.from === g.id && x.status === 'done' && Number.isFinite(C.num(x.profit)));
    if (o) return { value: C.num(o.profit), real: true };
  }
  return { value: value(g), real: false };
}

function welcomeTab(c) {
  if (!c.access.guides) {
    return `${lockCard('guides.welcome', { text: `Cómo se hace, paso a paso, el bono de bienvenida de ${c.guides.map((g) => g.bookie).join(', ')}: lo que vale cada uno y botones que te llevan a la cuota y al cálculo exactos.` })}
    <div class="teasers">${c.guides.map((g) => `<div class="teaser">${icon('lock', 14)}<b>${esc(g.bookie)}</b><span>${esc(g.title || kindOf(g.kind).label)}</span>${g.est?.mid ? `<span class="teaser-value">unos ${fmt.eur0(g.est.mid)}</span>` : ''}</div>`).join('')}</div>
    <p class="muted small">Los valores son estimaciones prudentes: entre ${fmt.eur0(c.guides.reduce((s, g) => s + (g.est?.low || 0), 0))} y ${fmt.eur0(c.guides.reduce((s, g) => s + (g.est?.high || 0), 0))} entre los ${c.guides.length} bonos.</p>`;
  }
  const ui = state.ui;
  const tab = WELCOME_TABS.some(([k]) => k === ui.welcomeTab) ? ui.welcomeTab : 'todo';
  const books = Array.isArray(ui.welcomeBooks) ? ui.welcomeBooks : [];
  const min = C.num(ui.welcomeMin);
  const max = C.num(ui.welcomeMax);
  const all = c.guides.map((g) => ({ g, st: guideStatus(g.id) }));
  const counts = Object.fromEntries(WELCOME_TABS.map(([k]) => [k, all.filter((x) => x.st === k).length]));
  const list = all
    .filter((x) => x.st === tab)
    .filter((x) => !books.length || books.includes(x.g.bookie))
    .map((x) => ({ ...x, ...cardValue(x.g, x.st) }))
    .filter((x) => (!Number.isFinite(min) || x.value >= min) && (!Number.isFinite(max) || x.value <= max))
    .sort((a, b) => b.value - a.value);
  const total = list.reduce((s, x) => s + x.value, 0);
  const ranges = tab === 'done' ? [] : list.map((x) => valueRange(x.g));
  const filtered = books.length || Number.isFinite(min) || Number.isFinite(max);
  const bookNames = [...new Set(c.guides.map((g) => g.bookie))];
  return `<section class="bonus-hero">
      <span class="eyebrow">${HERO[tab]}</span>
      <p class="bonus-total"><b>${fmt.eur(total)}</b> en total</p>
      ${ranges.length ? `<p class="muted small">Entre ${fmt.eur0(ranges.reduce((s, r) => s + r.low, 0))} y ${fmt.eur0(ranges.reduce((s, r) => s + r.high, 0))}, según las cuotas que encuentres. Estimación prudente.</p>` : tab === 'done' && list.length ? '<p class="muted small">Lo que anotaste al completar cada bono (o su valor estimado si no lo anotaste).</p>' : ''}
    </section>
    <nav class="status-tabs" aria-label="Estado de los bonos">${WELCOME_TABS.map(([k, t]) => `<button class="status-tab ${k === tab ? 'is-active' : ''}" data-act="welcome-tab" data-tab="${k}" ${k === tab ? 'aria-current="true"' : ''}>${t}<span>${counts[k]}</span></button>`).join('')}</nav>
    <section class="bonus-filters" aria-label="Filtros">
      <div class="field"><span class="field-label">Casas de apuestas</span>
        <div class="chips">${bookNames.map((name) => `<button class="chip ${books.includes(name) ? 'is-on' : ''}" data-act="welcome-book" data-name="${esc(name)}" aria-pressed="${books.includes(name)}">${esc(name)}</button>`).join('')}${books.length ? '<button class="chip chip-clear" data-act="welcome-book-all">Todas</button>' : ''}</div>
      </div>
      <div class="field"><span class="field-label">Beneficio</span>
        <div class="range-pair">
          <label class="field-input"><input data-k="ui.welcomeMin" inputmode="decimal" value="${esc(ui.welcomeMin ?? '')}" placeholder="0" aria-label="Beneficio mínimo"><span class="unit">€</span></label>
          <span class="muted">a</span>
          <label class="field-input"><input data-k="ui.welcomeMax" inputmode="decimal" value="${esc(ui.welcomeMax ?? '')}" placeholder="sin límite" aria-label="Beneficio máximo"><span class="unit">€</span></label>
        </div>
      </div>
    </section>
    <div class="bonus-list">${list.length ? list.map((x) => bonusCard(x.g, x.st, x)).join('') : emptyWelcome(tab, filtered)}</div>`;
}

function emptyWelcome(tab, filtered) {
  if (filtered) return '<div class="empty panel"><p>Ningún bono cumple los filtros.</p><button class="btn btn-sm" data-act="welcome-clear">Quitar filtros</button></div>';
  const text = {
    todo: ['¡Los tienes todos empezados o hechos!', 'Mira «En curso» para seguir por donde ibas.'],
    active: ['No tienes ningún bono a medias.', 'Elige uno en «Sin hacer» y pulsa «Estoy en ello».'],
    done: ['Aún no has completado ninguno.', 'Cuando acabes un bono, márcalo y aparecerá aquí con lo que ganaste.'],
    skip: ['No has descartado ningún bono.', 'Si uno no te interesa, pulsa «No me interesa» y se queda aquí por si cambias de idea.'],
  }[tab];
  return `<div class="empty panel"><p>${text[0]}</p><p class="muted small">${text[1]}</p></div>`;
}

function bonusCard(g, st, { value: v, real }) {
  const kind = kindOf(g.kind);
  const p = g.params || {};
  const offer = state.offers.find((o) => o.from === g.id && o.status !== 'skip');
  const steps = kind.steps(p, g.bookie);
  const doneSteps = offer ? (offer.done || []).length : 0;
  const link = { href: g.url || bookieHome(g.bookie), exact: false };
  const tags = [kind.label, levelOf(g), C.num(p.minDeposit) > 0 ? `Depósito mín. ${e0(p.minDeposit)}` : '', C.num(p.expiryDays) > 0 ? `Caduca a los ${C.num(p.expiryDays)} días` : ''].filter(Boolean);
  const r = st === 'done' && real ? null : valueRange(g);
  let primary = '';
  let secondary = '';
  if (st === 'todo') {
    primary = `${g.howto ? `<a class="btn btn-primary" href="#guia" data-act="guide-open" data-lesson="casa-${esc(g.id)}">Ver cómo se hace ${icon('arrow', 15)}</a>` : `<button class="btn btn-primary" data-act="guide-start" data-id="${esc(g.id)}" data-source="guides">Empezar ${icon('arrow', 15)}</button>`}${extLink(link, `Abrir ${g.bookie}`, g.bookie, 'btn-ghost')}`;
    secondary = `<button class="btn btn-ghost btn-sm" data-act="welcome-skip" data-id="${esc(g.id)}">No me interesa</button>
      <button class="btn btn-outline" data-act="guide-done" data-id="${esc(g.id)}">${icon('check', 15)} Ya lo he hecho</button>
      <button class="btn btn-outline" data-act="welcome-start" data-id="${esc(g.id)}">${icon('bolt', 15)} Estoy en ello</button>`;
  } else if (st === 'active') {
    primary = `<button class="btn btn-primary" data-act="guide-start" data-id="${esc(g.id)}" data-source="guides">Seguir con el paso ${Math.min(doneSteps + 1, steps.length)} ${icon('arrow', 15)}</button>${g.howto ? `<a class="btn btn-ghost" href="#guia" data-act="guide-open" data-lesson="casa-${esc(g.id)}">${icon('book', 15)} Cómo se hace</a>` : ''}`;
    secondary = `<button class="btn btn-outline" data-act="guide-done" data-id="${esc(g.id)}">${icon('check', 15)} Ya lo he hecho</button>`;
  } else if (st === 'done') {
    primary = `<span class="pill pill-done">${icon('check', 13)} Hecho</span>`;
    secondary = `<button class="btn btn-ghost btn-sm" data-act="welcome-undo" data-id="${esc(g.id)}">Deshacer</button>`;
  } else {
    primary = '<span class="pill pill-skip">Descartado</span>';
    secondary = `<button class="btn btn-outline" data-act="welcome-undo" data-id="${esc(g.id)}">Recuperar</button>`;
  }
  return `<article class="bonus-card is-${st}">
    <div class="bc-main">
      <div class="bc-head"><b class="bc-bookie">${esc(g.bookie)}</b>${g.example ? '<span class="tag tag-example">Ejemplo</span>' : ''}</div>
      <h3 class="bc-title">${esc(g.title || kind.title(p))}</h3>
      <p class="bc-desc">${esc(shortDesc(g))}</p>
      <div class="bc-tags">${tags.map((t) => `<span class="bc-tag">${esc(t)}</span>`).join('')}</div>
      ${st === 'active' ? `<div class="bc-progress"><span class="progress"><i style="width:${Math.round((doneSteps / Math.max(1, steps.length)) * 100)}%"></i></span><span class="muted small">${doneSteps} de ${steps.length} pasos</span></div>` : ''}
      ${g.conditions && st !== 'done' ? `<details class="steps-preview"><summary>Condiciones${g.reviewed ? ` (revisadas en ${esc(reviewedLabel(g.reviewed))})` : ''}</summary><p class="cond">${esc(g.conditions)}</p></details>` : ''}
    </div>
    <div class="bc-value">
      <span class="eyebrow">${st === 'done' ? (real ? 'Ganaste' : 'Valía') : 'Lo que vale'}</span>
      <b class="${v >= 0 ? 'pos' : 'neg'}">${fmt.signedEur(v)}</b>
      ${r ? `<span class="muted small">entre ${fmt.eur0(r.low)} y ${fmt.eur0(r.high)}</span>` : ''}
    </div>
    <footer class="bc-foot">
      <div class="bc-primary">${primary}</div>
      <div class="bc-secondary">${secondary}</div>
    </footer>
  </article>`;
}

/* ------------------------------------------------------------ recurrentes */

function recurringTab(c) {
  if (!c.access.promos) {
    return `${lockCard('promos.recurring', { text: `${c.promos.length} promociones que se repiten cada semana, con su calendario y el valor de cada una. Para seguir ganando cuando acabes los bonos de bienvenida.` })}
    <div class="teasers">${c.promos.map((p) => `<div class="teaser">${icon('lock', 14)}<b>${esc(p.bookie)}</b><span>${esc(kindOf(p.kind).label)}</span></div>`).join('')}</div>`;
  }
  const today = new Date().getDay();
  const active = c.promos.filter((p) => !p.validUntil || p.validUntil >= isoDay());
  const isToday = (p) => !p.days?.length || p.days.includes(today);
  const order = [1, 2, 3, 4, 5, 6].map((i) => (today + i) % 7);
  const later = order.map((d) => [d, active.filter((p) => p.days?.length && p.days.includes(d) && !p.days.includes(today))]).filter(([, list]) => list.length);
  const todayList = active.filter(isToday);
  return `<section class="summary-strip">
      <div><span class="eyebrow">Hoy, ${DAYS[today]}</span><b>${todayList.length} promociones</b></div>
      <div><span class="eyebrow">Valor estimado hoy</span><b class="brass">${fmt.eur(todayList.reduce((s, p) => s + value(p), 0))}</b></div>
      <p class="muted small">Se revisan cada semana. Añade las que vayas a hacer a Mis bonos para seguir sus pasos.</p>
    </section>
    <h2 class="section-title">${icon('calendar', 18)} Hoy</h2>
    <div class="cards">${todayList.length ? todayList.map(promoCard).join('') : '<p class="muted">Hoy no hay promociones apuntadas.</p>'}</div>
    ${later.map(([d, list]) => `<h2 class="section-title">${icon('calendar', 18)} ${DAYS[d][0].toUpperCase()}${DAYS[d].slice(1)}</h2><div class="cards">${list.map(promoCard).join('')}</div>`).join('')}`;
}

function promoCard(p) {
  const kind = kindOf(p.kind);
  const started = startedFrom(p.id);
  return `<article class="guide">
    <header class="guide-head">
      <div><b class="guide-bookie">${esc(p.bookie)}</b><span class="muted small">${esc(kind.label)} · ${esc(p.schedule || 'Siempre')}</span>${p.example ? ' <span class="tag tag-example">Ejemplo</span>' : ''}</div>
      <div class="guide-value"><span class="muted small">Valor estimado</span><b>${fmt.signedEur(value(p))}</b></div>
    </header>
    <h3>${esc(p.title || kind.title(p.params || {}))}</h3>
    ${p.conditions ? `<p class="cond">${esc(p.conditions)}</p>` : ''}
    ${p.validUntil ? `<p class="muted small">${icon('clock', 13)} Hasta el ${esc(fmt.day(Date.parse(`${p.validUntil}T12:00:00`)))}</p>` : ''}
    <footer class="guide-foot">
      ${started
        ? `<button class="btn btn-primary btn-sm" data-act="bonos-goto" data-id="${started.id}">${icon('arrow', 15)} Continuar en Mis bonos</button>`
        : `<button class="btn btn-primary btn-sm" data-act="guide-start" data-id="${esc(p.id)}" data-source="promos">${icon('plus', 15)} Hacer esta promoción</button>`}
      ${extLink({ href: p.url || bookieHome(p.bookie), exact: false }, `Abrir ${p.bookie}`, p.bookie)}
    </footer>
  </article>`;
}

/* ------------------------------------------------------------ mis bonos */

function mineTab() {
  const ui = state.ui;
  const all = state.offers;
  const open = all.filter((o) => o.status === 'todo' || o.status === 'active');
  const pending = open.reduce((a, o) => a + value(o), 0);
  const earned = all.filter((o) => o.status === 'done').reduce((a, o) => a + nz(o.profit), 0);
  const filters = [['open', 'Abiertos'], ['done', 'Completados'], ['skip', 'Descartados'], ['all', 'Todos']];
  const list = all.filter((o) => ui.offerFilter === 'all' || (ui.offerFilter === 'open' ? (o.status === 'todo' || o.status === 'active') : o.status === ui.offerFilter))
    .sort((a, b) => (a.status === 'active' ? 0 : 1) - (b.status === 'active' ? 0 : 1) || value(b) - value(a));
  return `${exampleBanner()}
  <section class="kpis">
    ${kpi('Por sacar', fmt.eur(pending), 'valor estimado de lo abierto', 'kpi-brass')}
    ${kpi('En curso', String(all.filter((o) => o.status === 'active').length))}
    ${kpi('Completados', String(all.filter((o) => o.status === 'done').length))}
    ${kpi('Ganado con bonos', fmt.eur(earned), '', earned >= 0 ? 'kpi-pos' : 'kpi-neg')}
  </section>
  <div class="toolbar">${filters.map(([k, t]) => `<button class="chip ${ui.offerFilter === k ? 'is-on' : ''}" data-set="ui.offerFilter" data-v="${k}">${t}</button>`).join('')}</div>
  <div class="offers">${list.length ? list.map(offerCard).join('') : `<div class="empty panel"><p>No tienes bonos aquí.</p><p class="muted small">Empieza uno desde la pestaña Bienvenida o añádelo a mano.</p><button class="btn btn-sm btn-primary" data-act="bonos-tab" data-tab="bienvenida">Ver bonos de bienvenida</button></div>`}</div>`;
}

function offerCard(o) {
  const kind = kindOf(o.kind);
  const p = o.params || {};
  const steps = offerSteps(o);
  const done = new Set(o.done || []);
  const val = value(o);
  const days = o.deadline ? Math.ceil((Date.parse(`${o.deadline}T23:59:59`) - Date.now()) / DAY) : null;
  const progress = Math.round((done.size / steps.length) * 100);
  const isOpen = o.status === 'todo' || o.status === 'active';
  const nextIdx = steps.findIndex((_, i) => !done.has(i));
  const next = steps[nextIdx];
  const inFlow = state.flow?.offerId === o.id;
  return `<article class="offer offer-${o.status} ${inFlow ? 'is-flow' : ''}" id="offer-${o.id}">
    <header class="offer-head">
      <div>
        <div class="offer-meta"><b class="offer-bookie">${esc(o.bookie)}</b><span class="pill pill-${o.status}">${STATUS[o.status]}</span>${o.example ? '<span class="tag tag-example">Ejemplo</span>' : ''}${days != null && isOpen ? `<span class="deadline ${days <= 3 ? 'is-soon' : ''}">${icon('clock', 14)} ${days < 0 ? 'Caducado' : days === 0 ? 'Último día' : `Quedan ${days} días`}</span>` : ''}</div>
        <h3>${esc(offerTitle(o))}</h3>
        <span class="muted small">${esc(kind.label)}</span>
      </div>
      <div class="offer-value">${o.status === 'done' ? `<span class="muted small">Ganado</span>${money(nz(o.profit))}` : `<span class="muted small">Valor estimado</span><b>${fmt.signedEur(val)}</b>`}</div>
    </header>
    ${isOpen ? `<div class="progress" role="progressbar" aria-valuenow="${progress}" aria-valuemin="0" aria-valuemax="100" aria-label="Progreso del bono"><i style="width:${progress}%"></i></div>
    ${next ? `<div class="next-step"><span class="eyebrow">Siguiente paso · ${nextIdx + 1} de ${steps.length}</span><p>${esc(next.text)}</p><div class="actions">${stepButton(o, nextIdx, next, 'btn btn-primary btn-sm')}<button class="btn btn-sm" data-act="step-done" data-offer="${o.id}" data-step="${nextIdx}">${icon('check', 14)} Hecho</button></div></div>` : '<div class="next-step"><p>Has hecho todos los pasos. Anota lo que has ganado para completarlo.</p></div>'}
    <details class="steps-preview"><summary>Todos los pasos</summary><ol class="offer-steps">${steps.map((s, i) => `<li class="${done.has(i) ? 'is-done' : ''}">
      <label class="check"><input type="checkbox" data-act-change="step-toggle" data-offer="${o.id}" data-step="${i}" ${done.has(i) ? 'checked' : ''}><span>${esc(s.text)}</span></label>
      ${stepButton(o, i, s, 'btn btn-ghost btn-xs')}
    </li>`).join('')}</ol></details>` : ''}
    <footer class="offer-foot">
      ${o.completing ? `<label class="field inline" for="f-complete-${o.id}"><span class="field-label">Beneficio real</span><span class="field-input"><input id="f-complete-${o.id}" data-complete="${o.id}" inputmode="decimal" value="${esc(fmt.n2(val))}"><span class="unit">€</span></span></label><button class="btn btn-primary btn-sm" data-act="offer-complete-save" data-offer="${o.id}">${icon('check', 16)} Guardar y anotar</button><button class="btn btn-ghost btn-sm" data-act="offer-complete-cancel" data-offer="${o.id}">Cancelar</button>` : `
      ${isOpen ? `<button class="btn btn-sm ${next ? '' : 'btn-primary'}" data-act="offer-complete" data-offer="${o.id}">${icon('check', 16)} Completar</button><button class="btn btn-ghost btn-sm" data-act="offer-status" data-offer="${o.id}" data-v="skip">Descartar</button>` : `<button class="btn btn-ghost btn-sm" data-act="offer-status" data-offer="${o.id}" data-v="todo">Reabrir</button>`}
      ${extLink({ href: o.url || bookieHome(o.bookie), exact: false }, o.bookie, o.bookie)}
      <button class="btn btn-ghost btn-sm btn-danger ${o.confirmDelete ? 'is-confirm' : ''}" data-act="offer-delete" data-offer="${o.id}">${icon('trash', 16)} ${o.confirmDelete ? '¿Seguro? Pulsa otra vez' : 'Eliminar'}</button>`}
    </footer>
  </article>`;
}

function addOfferForm() {
  if (!state.ui.newOffer) state.ui.newOffer = { bookie: 'Bet365', kind: 'bet_get', params: {}, deadline: '' };
  const no = state.ui.newOffer;
  const kind = kindOf(no.kind);
  kind.fields.forEach((f) => { if (no.params[f.key] == null) no.params[f.key] = f.def; });
  return `<section class="panel add-offer">
    <div class="panel-head"><h2>Nuevo bono</h2><button class="btn btn-ghost btn-icon" data-act="toggle-add-offer" aria-label="Cerrar">${icon('x', 16)}</button></div>
    <div class="form-grid">
      <label class="field" for="f-new-bookie"><span class="field-label">Casa</span><span class="field-input"><input id="f-new-bookie" data-k="ui.newOffer.bookie" list="bookie-list" value="${esc(no.bookie)}" autocomplete="off"></span></label>
      ${select('ui.newOffer.kind', 'Tipo', Object.entries(OFFER_KINDS).map(([k, v]) => [k, v.label]), { full: true })}
      ${kind.fields.map((f) => (f.type === 'select' ? select(`ui.newOffer.params.${f.key}`, f.label, f.options) : field(`ui.newOffer.params.${f.key}`, f.label, { unit: f.unit }))).join('')}
      ${field('ui.newOffer.deadline', 'Fecha límite (opcional)', { type: 'date' })}
    </div>
    ${kind.details.length ? `<details class="steps-preview"><summary>Más detalles (código, caducidad, freebets troceadas…)</summary><div class="form-grid">${kind.details.map((k) => DETAIL_FIELDS[k]).map((f) => field(`ui.newOffer.params.${f.key}`, f.label, { unit: f.unit, mode: f.type === 'text' ? 'text' : 'decimal' })).join('')}</div></details>` : ''}
    <p class="field-hint">${esc(kind.hint)}</p>
    <div class="add-offer-foot"><span>Valor estimado <b id="new-offer-value">${fmt.signedEur(value({ kind: no.kind, params: no.params }))}</b></span><button class="btn btn-primary" data-act="save-offer">${icon('check', 16)} Guardar</button></div>
  </section>`;
}

function refreshBonos() {
  const el = document.getElementById('new-offer-value');
  if (el && state.ui.newOffer) el.textContent = fmt.signedEur(value(state.ui.newOffer));
  // Filtro de beneficio: se repinta la pestaña sin perder el campo en el que escribes.
  const active = document.activeElement;
  const k = active?.dataset?.k;
  if (k === 'ui.welcomeMin' || k === 'ui.welcomeMax') {
    const pos = active.selectionStart;
    render();
    const again = document.querySelector(`[data-k="${k}"]`);
    if (again) { again.focus(); try { again.setSelectionRange(pos, pos); } catch { /* sin cursor */ } }
  }
}

route('bonos', { render: renderBonos, refresh: refreshBonos, nav: 'bonos' });

/* ------------------------------------------------------------ acciones */

const findOffer = (id) => state.offers.find((x) => x.id === id);

function startFromSource(item, source) {
  const { offer, created } = offerFromSource(item, source);
  state.ui.bonosTab = 'mis';
  state.ui.offerFilter = 'open';
  const steps = offerSteps(offer);
  const next = Math.max(0, steps.findIndex((_, i) => !(offer.done || []).includes(i)));
  state.flow = { offerId: offer.id, step: next, total: steps.length, bookie: offer.bookie, text: steps[next].text };
  save();
  toast(created ? `${item.bookie}: bono añadido a Mis bonos. Sigue el primer paso.` : `${item.bookie}: sigues donde lo dejaste.`, 'good');
  render();
  setTimeout(() => document.getElementById(`offer-${offer.id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 60);
}

registerActions({
  'bonos-tab': (b) => { state.ui.bonosTab = b.dataset.tab; save(); render(); },
  'bonos-goto': (b) => {
    state.ui.bonosTab = 'mis';
    state.ui.offerFilter = 'all';
    save();
    render();
    setTimeout(() => document.getElementById(`offer-${b.dataset.id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 60);
  },
  'guide-start': (b) => {
    const list = content()[b.dataset.source] || [];
    const item = list.find((x) => x.id === b.dataset.id);
    if (item && !item.locked) startFromSource(item, b.dataset.source);
  },
  'guide-done': (b) => {
    const id = b.dataset.id;
    const g = content().guides.find((x) => x.id === id);
    state.doneGuides[id] = true;
    // Si lo tenías en curso, se cierra en Mis bonos.
    state.offers.filter((o) => o.from === id && (o.status === 'active' || o.status === 'todo')).forEach((o) => { o.status = 'done'; });
    if (state.flow && !state.offers.some((o) => o.id === state.flow.offerId && o.status !== 'done')) state.flow = null;
    save();
    toast(`${g?.bookie || 'Bono'} pasa a Completados. Anota lo que ganaste en Beneficios.`, 'good');
    render();
  },
  'welcome-tab': (b) => { state.ui.welcomeTab = b.dataset.tab; save(); render(); },
  'welcome-book': (b) => {
    const name = b.dataset.name;
    const set2 = new Set(state.ui.welcomeBooks || []);
    if (set2.has(name)) set2.delete(name); else set2.add(name);
    state.ui.welcomeBooks = [...set2];
    save();
    render();
  },
  'welcome-book-all': () => { state.ui.welcomeBooks = []; save(); render(); },
  'welcome-clear': () => { Object.assign(state.ui, { welcomeBooks: [], welcomeMin: '', welcomeMax: '' }); save(); render(); },
  'welcome-start': (b) => {
    const g = content().guides.find((x) => x.id === b.dataset.id && !x.locked);
    if (!g) return;
    if (state.doneGuides[g.id] === 'skip') delete state.doneGuides[g.id];
    offerFromSource(g, 'guides');
    save();
    toast(`${g.bookie} pasa a «En curso». Pulsa «Seguir» cuando quieras hacer el siguiente paso.`, 'good');
    render();
  },
  'welcome-skip': (b) => {
    const g = content().guides.find((x) => x.id === b.dataset.id);
    state.doneGuides[b.dataset.id] = 'skip';
    save();
    toast(`${g?.bookie || 'Bono'} pasa a Descartados. Puedes recuperarlo cuando quieras.`);
    render();
  },
  'welcome-undo': (b) => {
    const id = b.dataset.id;
    delete state.doneGuides[id];
    // Los descartados vuelven a «Sin hacer»; si estaba hecho desde Mis bonos, vuelve a «En curso».
    state.offers = state.offers.filter((o) => !(o.from === id && o.status === 'skip'));
    state.offers.filter((o) => o.from === id && o.status === 'done').forEach((o) => { o.status = 'active'; });
    save();
    toast(`Recuperado: vuelve a «${guideStatus(id) === 'active' ? 'En curso' : 'Sin hacer'}».`);
    render();
  },
  'toggle-add-offer': () => { state.ui.addOffer = !state.ui.addOffer; if (!state.ui.addOffer) state.ui.newOffer = null; render(); },
  'quick-offer': (b) => {
    state.ui.addOffer = true;
    state.ui.newOffer = { bookie: b.dataset.bookie, kind: 'bet_get', params: {}, deadline: '' };
    render();
    document.querySelector('.add-offer')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  },
  'save-offer': () => {
    const no = state.ui.newOffer;
    if (!no || !String(no.bookie).trim()) { toast('Escribe la casa.', 'warn'); return; }
    state.offers.push({ id: uid(), bookie: String(no.bookie).trim(), kind: no.kind, params: { ...no.params }, status: 'todo', done: [], deadline: no.deadline || '', created: Date.now() });
    Object.assign(state.ui, { addOffer: false, newOffer: null, offerFilter: 'open', bonosTab: 'mis' });
    save();
    toast('Bono guardado', 'good');
    render();
  },
  'offer-status': (b) => {
    const o = findOffer(b.dataset.offer);
    if (!o) return;
    o.status = b.dataset.v;
    if (state.flow?.offerId === o.id && o.status !== 'active') state.flow = null;
    save();
    render();
  },
  'offer-complete': (b) => {
    const o = findOffer(b.dataset.offer);
    if (!o) return;
    o.completing = true;
    render();
    document.getElementById(`f-complete-${o.id}`)?.focus();
  },
  'offer-complete-cancel': (b) => { const o = findOffer(b.dataset.offer); if (o) { delete o.completing; render(); } },
  'offer-complete-save': (b) => {
    const o = findOffer(b.dataset.offer);
    if (!o) return;
    const profit = n(document.getElementById(`f-complete-${o.id}`)?.value);
    if (!Number.isFinite(profit)) { toast('Escribe el beneficio real.', 'warn'); return; }
    delete o.completing;
    o.status = 'done';
    o.profit = profit;
    o.done = offerSteps(o).map((_, i) => i);
    if (state.flow?.offerId === o.id) state.flow = null;
    state.bets.push({ id: uid(), date: isoDay(), bookie: o.bookie, kind: o.source === 'promos' ? 'reload' : o.kind === 'boost' ? 'boost' : 'welcome', desc: offerTitle(o), profit });
    if (o.from && o.source === 'guides') state.doneGuides[o.from] = true;
    save();
    toast(`Bono completado: ${fmt.signedEur(profit)} anotados en Beneficios. Recuerda retirar el saldo de ${o.bookie} y de Betfair (y apuntarlo en Saldos).`, 'good');
    render();
  },
  'offer-delete': (b) => {
    const o = findOffer(b.dataset.offer);
    if (!o) return;
    if (!o.confirmDelete) {
      o.confirmDelete = true;
      render();
      setTimeout(() => { if (o.confirmDelete) { delete o.confirmDelete; render(); } }, 4000);
      return;
    }
    state.offers = state.offers.filter((x) => x.id !== o.id);
    if (state.flow?.offerId === o.id) state.flow = null;
    save();
    render();
  },
  'step-action': (b) => {
    const o = findOffer(b.dataset.offer);
    if (o) runStep(o, Number(b.dataset.step));
  },
  'step-site': (b) => {
    const o = findOffer(b.dataset.offer);
    if (!o) return;
    const steps = offerSteps(o);
    const idx = Number(b.dataset.step);
    state.flow = { offerId: o.id, step: idx, total: steps.length, bookie: o.bookie, text: steps[idx].text };
    if (o.status === 'todo') o.status = 'active';
    save();
    // Se vuelve a pintar después de que el enlace haya abierto la web.
    setTimeout(render, 50);
  },
  'step-done': (b) => {
    const o = findOffer(b.dataset.offer);
    if (!o) return;
    state.flow = { offerId: o.id, step: Number(b.dataset.step), total: offerSteps(o).length, bookie: o.bookie, text: '' };
    markFlowStep(true);
    render();
  },
  'flow-done': () => {
    const r = markFlowStep(true);
    if (!r) return;
    toast(r.next >= 0 ? 'Paso hecho. Te enseñamos el siguiente.' : 'Todos los pasos hechos: anota lo que has ganado para completarlo.', 'good');
    if (r.next < 0) { state.ui.bonosTab = 'mis'; save(); go('bonos'); return; }
    render();
  },
  'flow-back': () => {
    const id = state.flow?.offerId;
    state.ui.bonosTab = 'mis';
    save();
    go('bonos');
    setTimeout(() => document.getElementById(`offer-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 80);
  },
  'flow-close': () => { state.flow = null; save(); render(); },
});

export function onStepToggle(el) {
  const o = findOffer(el.dataset.offer);
  if (!o) return;
  const i = Number(el.dataset.step);
  const set2 = new Set(o.done || []);
  if (el.checked) set2.add(i); else set2.delete(i);
  o.done = [...set2].sort((a, b) => a - b);
  if (o.status === 'todo' && set2.size) o.status = 'active';
  save();
  render();
}

export { can, plans };
