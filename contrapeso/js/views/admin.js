// Panel de administración: contenido (guías, recurrentes, lecciones), planes y
// precios, datos de la empresa, usuarios, solicitudes y contratos.

import {
  state, session, C, nz, save, render, go, route, registerActions, pageHead, kpi, field, select, plans, site, isAdmin,
  assumptions, refreshSession, paintAccount, api, brand, odds, O, backLinkOf, layLinkOf,
} from '../core.js';
import {
  fmt, esc, icon, toast, uid,
} from '../util.js';
import { OFFER_KINDS, DETAIL_FIELDS } from '../data.js';
import {
  mergePlans, PLAN_ORDER, PAID_PLANS, ACCESS_STATUSES, yearSaving,
} from '../plans.js';
import {
  DEFAULT_GUIDES, DEFAULT_PROMOS, DEFAULT_LESSONS, DEFAULT_SITE,
} from '../content.js';
import { markdown } from '../markdown.js';
import {
  LINK_BOOKS, SAMPLE_TEAM, learnSearch, learnBetfair, fillSearch, fillBetfair, validBetfairTemplate,
} from '../links.js';

let overview = null;
let loading = false;

async function loadOverview() {
  if (!session.backend || loading) return;
  loading = true;
  try {
    overview = await api.admin.overview();
  } catch (e) {
    toast(e.message, 'warn');
  }
  loading = false;
  if (location.hash === '#admin') render();
}

function data() {
  if (session.backend) return overview;
  const c = state.local.content || {};
  return {
    users: [], applications: [], contracts: state.local.contract ? [{ ...state.local.contract, signer: { ...state.local.contract.signer } }] : [],
    content: { guides: c.guides || DEFAULT_GUIDES, promos: c.promos || DEFAULT_PROMOS, lessons: c.lessons || DEFAULT_LESSONS },
    settings: { plans: mergePlans(state.local.plans), site: { ...DEFAULT_SITE, ...state.local.site } },
    seats: { total: Number(plans().metodo.seats) || 0, taken: 0, left: Number(plans().metodo.seats) || 0 },
    odds: null,
    payments: null,
  };
}

const TABS = [
  ['resumen', 'Resumen'], ['guides', 'Bienvenida'], ['promos', 'Recurrentes'], ['lessons', 'Lecciones del Método'],
  ['planes', 'Planes y precios'], ['pagos', 'Pagos'], ['enlaces', 'Enlaces'], ['empresa', 'Empresa'], ['usuarios', 'Usuarios'], ['solicitudes', 'Solicitudes'], ['contratos', 'Contratos'],
];

/** Suscripciones de pago en marcha (sin administradores ni planes regalados sin Stripe). */
const paying = (users) => (users || []).filter((u) => u.role !== 'admin' && (u.subscribedPlan || 'free') !== 'free' && ACCESS_STATUSES.has(u.planStatus) && u.hasBilling);

/** Ingresos al mes: las suscripciones anuales cuentan su doceava parte; las pruebas no cuentan. */
function mrrOf(users, P) {
  return paying(users).filter((u) => u.planStatus !== 'trialing').reduce((s, u) => {
    const p = P[u.subscribedPlan];
    if (!p) return s;
    if (u.planInterval === 'year' && nz(p.priceYear) > 0) return s + nz(p.priceYear) / 12;
    return s + (p.interval === 'once' ? 0 : nz(p.price));
  }, 0);
}
const DAYS = ['D', 'L', 'M', 'X', 'J', 'V', 'S'];

/* ------------------------------------------------------------ resumen */

function summary(d) {
  const users = d.users || [];
  const paid = paying(users);
  const mrr = mrrOf(users, d.settings.plans);
  const s = d.settings.site;
  const pricesOk = !!d.payments && PAID_PLANS.every((id) => d.payments.prices?.[id]?.month);
  const checks = [
    [!!(s.legalName && s.nif && s.address && s.email), 'Datos de la empresa completos (aviso legal, privacidad y contrato)', 'empresa'],
    [!!s.contractReviewed, 'Contrato del Método revisado por un abogado', 'empresa'],
    [session.backend ? !!d.payments?.configured && pricesOk : false, 'Pagos con Stripe: clave del servidor y precios creados', 'pagos'],
    [session.backend ? !!d.payments?.webhook : false, 'Webhook de Stripe (avisa a la web de cada pago y cancelación)', 'pagos'],
    [session.backend ? !!d.odds?.configured : false, 'Fuente de cuotas reales (ODDSAPIIO_KEY, ODDS_API_KEY o Betfair)', null],
    [!d.content.guides.some((g) => g.example), 'Guías de bienvenida reales (sin ejemplos)', 'guides'],
    [!d.content.promos.some((g) => g.example), 'Promociones recurrentes reales (sin ejemplos)', 'promos'],
  ];
  return `<section class="kpis">
    ${kpi('Usuarios', String(users.length || '—'), session.backend ? '' : 'con el servidor')}
    ${kpi('Suscriptores de pago', session.backend ? String(paid.length) : '—', session.backend ? `${paid.filter((u) => u.planStatus === 'trialing').length} en prueba` : '')}
    ${kpi('Ingresos mensuales', session.backend ? fmt.eur(mrr) : '—', 'estimados', 'kpi-brass')}
    ${kpi('Plazas del Método', d.seats.total ? `${d.seats.taken}/${d.seats.total}` : 'Sin límite')}
  </section>
  <section class="panel">
    <div class="panel-head"><h2>Puesta en marcha</h2><span class="muted small">${checks.filter((c) => c[0]).length} de ${checks.length}</span></div>
    <ul class="setup-list">${checks.map(([ok, text, tab]) => `<li class="${ok ? 'is-done' : ''}">${ok ? icon('check', 15) : icon('info', 15)}<span>${esc(text)}</span>${!ok && tab ? `<button class="btn btn-ghost btn-xs" data-act="admin-tab" data-tab="${tab}">Arreglar</button>` : ''}</li>`).join('')}</ul>
    ${!session.backend ? '<p class="muted small">Vista previa: los cambios que hagas aquí se guardan en este navegador. Con el servidor se guardan para todos los usuarios.</p>' : ''}
  </section>
  ${d.odds ? `<section class="panel"><div class="panel-head"><h2>Cuotas</h2></div>
    <p>${d.odds.configured ? `${d.odds.events} partidos · actualizado ${d.odds.updated ? fmt.ago(d.odds.updated) : 'nunca'}${d.odds.remaining != null ? ` · ${d.odds.remaining} créditos de The Odds API` : ''}` : 'Sin fuente de cuotas configurada en el servidor.'}</p>
    ${(d.odds.sources || []).map((s2) => `<p class="small">${icon('check', 13)} ${esc(s2)}</p>`).join('')}
    ${(d.odds.errors || []).map((e) => `<p class="small warn">${icon('info', 13)} ${esc(e)}</p>`).join('')}
  </section>` : ''}`;
}

/* ------------------------------------------------------------ listas de contenido */

function listTab(kind, d) {
  const items = d.content[kind] || [];
  const edit = state.ui.adminEdit;
  if (edit && edit.kind === kind) return editForm(kind);
  const label = kind === 'guides' ? 'guía de bienvenida' : 'promoción recurrente';
  return `<div class="toolbar"><button class="btn btn-primary btn-sm" data-act="admin-new" data-kind="${kind}">${icon('plus', 15)} Nueva ${label}</button>${items.some((x) => x.example) ? `<button class="btn btn-sm" data-act="admin-clear-examples" data-kind="${kind}">${icon('trash', 15)} Quitar los ejemplos</button>` : ''}</div>
  <div class="table-wrap"><table class="ledger admin-table">
    <thead><tr><th>Casa</th><th>Promoción</th>${kind === 'promos' ? '<th>Cuándo</th>' : ''}<th class="num">Valor</th><th>Estado</th><th></th></tr></thead>
    <tbody>${items.map((x, i) => `<tr>
      <td><b>${esc(x.bookie)}</b></td>
      <td>${esc((OFFER_KINDS[x.kind] || OFFER_KINDS.other).title(x.params || {}))}${x.example ? ' <span class="tag tag-example">Ejemplo</span>' : ''}</td>
      ${kind === 'promos' ? `<td>${esc(x.schedule || 'Siempre')}</td>` : ''}
      <td class="num">${fmt.signedEur(C.offerValue(x, assumptions()))}</td>
      <td>${x.active === false ? '<span class="pill">Oculta</span>' : '<span class="pill pill-done">Publicada</span>'}</td>
      <td class="nowrap"><button class="btn btn-ghost btn-xs" data-act="admin-edit" data-kind="${kind}" data-i="${i}">${icon('pen', 13)} Editar</button><button class="btn btn-ghost btn-xs" data-act="admin-dup" data-kind="${kind}" data-i="${i}">Duplicar</button><button class="btn btn-ghost btn-xs btn-danger" data-act="admin-del" data-kind="${kind}" data-i="${i}">${icon('trash', 13)}</button></td>
    </tr>`).join('') || `<tr><td colspan="6" class="muted">No hay ninguna todavía.</td></tr>`}</tbody>
  </table></div>`;
}

function editForm(kind) {
  const e = state.ui.adminEdit;
  const x = e.item;
  const k = OFFER_KINDS[x.kind] || OFFER_KINDS.bet_get;
  x.params ||= {};
  k.fields.forEach((f) => { if (x.params[f.key] == null) x.params[f.key] = f.def; });
  const days = new Set(x.days || []);
  return `<section class="panel admin-edit">
    <div class="panel-head"><h2>${e.index == null ? 'Nueva' : 'Editar'} ${kind === 'guides' ? 'guía de bienvenida' : 'promoción recurrente'}</h2><button class="btn btn-ghost btn-icon" data-act="admin-cancel" aria-label="Cancelar">${icon('x', 16)}</button></div>
    <div class="form-grid">
      <label class="field" for="f-ae-bookie"><span class="field-label">Casa</span><span class="field-input"><input id="f-ae-bookie" data-k="ui.adminEdit.item.bookie" list="bookie-list" value="${esc(x.bookie || '')}"></span></label>
      ${select('ui.adminEdit.item.kind', 'Tipo', Object.entries(OFFER_KINDS).map(([key, v]) => [key, v.label]), { full: true })}
      ${field('ui.adminEdit.item.title', 'Título (opcional)', { mode: 'text', placeholder: k.title(x.params) })}
      ${k.fields.map((f) => (f.type === 'select' ? select(`ui.adminEdit.item.params.${f.key}`, f.label, f.options) : field(`ui.adminEdit.item.params.${f.key}`, f.label, { unit: f.unit }))).join('')}
      ${(k.details || []).map((key) => DETAIL_FIELDS[key]).filter(Boolean).map((f) => field(`ui.adminEdit.item.params.${f.key}`, f.label, { unit: f.unit, mode: f.type === 'text' ? 'text' : 'decimal' })).join('')}
      ${field('ui.adminEdit.item.url', 'Enlace a la casa o a la promoción', { mode: 'url', placeholder: 'https://' })}
      ${field('ui.adminEdit.item.reviewed', 'Condiciones revisadas en (AAAA-MM)', { mode: 'text', placeholder: '2026-11' })}
      ${kind === 'promos' ? field('ui.adminEdit.item.schedule', 'Cuándo (texto)', { mode: 'text', placeholder: 'Cada lunes' }) : ''}
      ${kind === 'promos' ? field('ui.adminEdit.item.validUntil', 'Válida hasta (opcional)', { type: 'date' }) : ''}
    </div>
    ${kind === 'promos' ? `<div class="field"><span class="field-label">Días en los que sale en el calendario (ninguno = todos los días)</span><div class="day-picks">${DAYS.map((dname, i) => `<label class="day-pick"><input type="checkbox" data-act-change="admin-day" data-day="${i}" ${days.has(i) ? 'checked' : ''}><span>${dname}</span></label>`).join('')}</div></div>` : ''}
    <label class="field" for="f-ae-cond"><span class="field-label">Condiciones (las verá el usuario)</span><textarea id="f-ae-cond" data-k="ui.adminEdit.item.conditions" rows="3">${esc(x.conditions || '')}</textarea></label>
    ${kind === 'guides' ? `<label class="field" for="f-ae-howto"><span class="field-label">Cómo se hace (sale en la Guía → Tus casas)</span><textarea id="f-ae-howto" class="mono" data-k="ui.adminEdit.item.howto" rows="10">${esc(x.howto || '')}</textarea>
      <span class="field-hint">## Título · - lista · 1. lista numerada · &gt; nota · **negrita** · [enlace](https://…). Los pasos con botones se generan solos con los números de arriba.</span></label>
      <details class="explain"><summary>Vista previa</summary><div class="prose" id="lesson-preview">${markdown(x.howto || '', { vars: { marca: brand() } })}</div></details>` : ''}
    <div class="accepts">
      <label class="check"><input type="checkbox" data-k="ui.adminEdit.item.active" ${x.active !== false ? 'checked' : ''}><span>Publicada</span></label>
      <label class="check"><input type="checkbox" data-k="ui.adminEdit.item.example" ${x.example ? 'checked' : ''}><span>Marcar como ejemplo</span></label>
    </div>
    <p class="muted small">Título: <b>${esc(k.title(x.params))}</b> · Valor estimado: <b>${fmt.signedEur(C.offerValue(x, assumptions()))}</b></p>
    <div class="actions"><button class="btn btn-primary" data-act="admin-save-item">${icon('check', 15)} Guardar</button><button class="btn" data-act="admin-cancel">Cancelar</button></div>
  </section>`;
}

function lessonsTab(d) {
  const items = d.content.lessons || [];
  const e = state.ui.adminEdit;
  if (e && e.kind === 'lessons') {
    const x = e.item;
    return `<section class="panel admin-edit">
      <div class="panel-head"><h2>${e.index == null ? 'Nueva lección' : 'Editar lección'}</h2><button class="btn btn-ghost btn-icon" data-act="admin-cancel" aria-label="Cancelar">${icon('x', 16)}</button></div>
      <div class="form-grid">
        ${field('ui.adminEdit.item.title', 'Título', { mode: 'text' })}
        ${field('ui.adminEdit.item.minutes', 'Minutos de lectura')}
      </div>
      <label class="field" for="f-ae-body"><span class="field-label">Texto</span><textarea id="f-ae-body" class="mono" data-k="ui.adminEdit.item.body" rows="16">${esc(x.body || '')}</textarea>
      <span class="field-hint">## Título · - lista · 1. lista numerada · &gt; nota · **negrita** · [enlace](https://…) · [[calc-impuesto]] y [[hoja-fiscal]] insertan las herramientas.</span></label>
      <details class="explain"><summary>Vista previa</summary><div class="prose" id="lesson-preview">${markdown(x.body, { vars: { marca: brand() } })}</div></details>
      <div class="actions"><button class="btn btn-primary" data-act="admin-save-item">${icon('check', 15)} Guardar</button><button class="btn" data-act="admin-cancel">Cancelar</button></div>
    </section>`;
  }
  return `<div class="toolbar"><button class="btn btn-primary btn-sm" data-act="admin-new" data-kind="lessons">${icon('plus', 15)} Nueva lección</button></div>
  <ol class="admin-lessons">${items.map((l, i) => `<li><span class="lesson-n">${i + 1}</span><span><b>${esc(l.title)}</b><span class="muted small"> · ${l.minutes || 5} min</span></span>
    <span class="nowrap"><button class="btn btn-ghost btn-xs" data-act="admin-move" data-i="${i}" data-dir="-1" ${i === 0 ? 'disabled' : ''} aria-label="Subir">↑</button><button class="btn btn-ghost btn-xs" data-act="admin-move" data-i="${i}" data-dir="1" ${i === items.length - 1 ? 'disabled' : ''} aria-label="Bajar">↓</button><button class="btn btn-ghost btn-xs" data-act="admin-edit" data-kind="lessons" data-i="${i}">${icon('pen', 13)} Editar</button><button class="btn btn-ghost btn-xs btn-danger" data-act="admin-del" data-kind="lessons" data-i="${i}">${icon('trash', 13)}</button></span></li>`).join('')}</ol>`;
}

/* ------------------------------------------------------------ planes y empresa */

function plansTab(d) {
  if (!state.ui.adminPlans) state.ui.adminPlans = JSON.parse(JSON.stringify(d.settings.plans));
  const P = state.ui.adminPlans;
  return `<div class="plan-editors">${PLAN_ORDER.map((id) => `<section class="panel">
    <div class="panel-head"><h2>${esc(P[id].name)}</h2><span class="muted small">${id}</span></div>
    <div class="form-grid pair">
      ${field(`ui.adminPlans.${id}.name`, 'Nombre', { mode: 'text' })}
      ${id === 'free' ? '' : field(`ui.adminPlans.${id}.price`, id === 'metodo' && d.payments && d.payments.recurringMetodo === false ? 'Precio (pago único)' : 'Precio al mes', { unit: '€' })}
      ${id === 'free' || (id === 'metodo' && d.payments && d.payments.recurringMetodo === false) ? '' : field(`ui.adminPlans.${id}.priceYear`, 'Precio al año', { unit: '€', hint: yearSaving(P[id]) ? `Regala ${yearSaving(P[id])} meses frente al mensual. 0 = sin pago anual.` : '0 = sin pago anual.' })}
      ${id === 'free' || id === 'metodo' ? '' : field(`ui.adminPlans.${id}.trialDays`, 'Días de prueba')}
      ${id === 'metodo' ? field(`ui.adminPlans.${id}.seats`, 'Plazas (0 = sin límite)') : ''}
    </div>
    ${field(`ui.adminPlans.${id}.tagline`, 'Frase', { mode: 'text' })}
    <label class="field"><span class="field-label">Qué incluye (una línea por punto)</span><textarea data-act-change="admin-features" data-plan="${id}" rows="5">${esc((P[id].features || []).join('\n'))}</textarea></label>
    <div class="accepts">
      ${id === 'free' ? '' : `<label class="check"><input type="checkbox" data-k="ui.adminPlans.${id}.highlight" ${P[id].highlight ? 'checked' : ''}><span>Destacar como «el más elegido»</span></label>`}
      ${id === 'metodo' ? `<label class="check"><input type="checkbox" data-k="ui.adminPlans.${id}.requiresApproval" ${P[id].requiresApproval ? 'checked' : ''}><span>Revisar cada solicitud a mano antes de dejar firmar</span></label>` : ''}
    </div>
  </section>`).join('')}</div>
  <p class="muted small">Con Stripe conectado (Administración → Pagos), al guardar se crean en Stripe los precios nuevos. Quien ya está suscrito sigue pagando su precio anterior.</p>
  <div class="actions"><button class="btn btn-primary" data-act="admin-save-plans">${icon('check', 15)} Guardar planes</button></div>`;
}

function empresaTab(d) {
  if (!state.ui.adminSite) state.ui.adminSite = { ...d.settings.site };
  return `<section class="panel">
    <div class="panel-head"><h2>Datos de la empresa</h2></div>
    <p class="muted small">Salen en el aviso legal, la política de privacidad, las condiciones y el contrato del Método.</p>
    <div class="form-grid">
      ${field('ui.adminSite.brand', 'Nombre de la web', { mode: 'text' })}
      ${field('ui.adminSite.legalName', 'Razón social o nombre del titular', { mode: 'text' })}
      ${field('ui.adminSite.nif', 'NIF', { mode: 'text' })}
      ${field('ui.adminSite.address', 'Domicilio', { mode: 'text' })}
      ${field('ui.adminSite.email', 'Correo de contacto', { mode: 'email' })}
      ${field('ui.adminSite.supportUrl', 'Enlace de soporte (Telegram, WhatsApp…)', { mode: 'url' })}
    </div>
    <p class="muted small">Los enlaces directos a Betfair.es y a cada casa se configuran en la pestaña <button class="link" data-act="admin-tab" data-tab="enlaces">Enlaces</button>.</p>
    <label class="check"><input type="checkbox" data-k="ui.adminSite.contractReviewed" ${state.ui.adminSite.contractReviewed ? 'checked' : ''}><span>Un abogado ha revisado el contrato del Método y los textos legales</span></label>
    <div class="actions"><button class="btn btn-primary" data-act="admin-save-site">${icon('check', 15)} Guardar</button></div>
  </section>`;
}

/* ------------------------------------------------------------ usuarios, solicitudes y contratos */

function needsServer() {
  return '<div class="empty panel"><p>Disponible cuando la web funciona con el servidor.</p><p class="muted small">En la vista previa no hay usuarios ni pagos.</p></div>';
}

let lastInviteLink = null;

function invitesCard(d) {
  const list = [...(d.invites || [])].reverse();
  return `<section class="card admin-invites">
    <h3>Invitaciones de administrador</h3>
    <p class="muted small">Quien abra el enlace con su cuenta pasa a administrador: puede cambiar planes, precios, textos, guías, promociones y usuarios. Pásalo solo a gente de confianza.${d.constructionInvite ? ' Además, mientras esté puesto <code>ADMIN_INVITE</code> en el <code>.env</code> del servidor, vale también ese enlace de construcción.' : ''}</p>
    ${lastInviteLink ? `<div class="invite-link"><input readonly value="${esc(lastInviteLink)}" aria-label="Enlace de invitación" onclick="this.select()"><button class="btn btn-sm btn-primary" data-act="admin-invite-copy">Copiar</button></div>
      <p class="muted small">Cópialo ahora: por seguridad no se vuelve a mostrar.</p>` : ''}
    <form class="invite-form" data-form="admin-invite">
      <label class="field"><span class="field-label">Para quién (nota)</span><span class="field-input"><input name="note" maxlength="80" placeholder="Ej.: socio, diseñadora"></span></label>
      <label class="field"><span class="field-label">Usos</span><span class="field-input"><input name="maxUses" type="number" min="1" max="50" value="1"></span></label>
      <label class="field"><span class="field-label">Caduca en (días, 0 = nunca)</span><span class="field-input"><input name="days" type="number" min="0" max="365" value="7"></span></label>
      <button class="btn btn-primary" type="submit">${icon('plus', 15)} Crear enlace</button>
    </form>
    ${list.length ? `<div class="table-wrap"><table class="ledger admin-table">
      <thead><tr><th>Nota</th><th>Creada</th><th>Usos</th><th>Caduca</th><th>Usada por</th><th></th></tr></thead>
      <tbody>${list.map((i) => `<tr class="${i.active ? '' : 'is-muted'}">
        <td>${esc(i.note || '—')}<br><span class="muted small">${esc(i.createdBy)}</span></td>
        <td class="nowrap">${esc(fmt.day(i.createdAt))}</td>
        <td>${i.uses} de ${i.maxUses}</td>
        <td class="nowrap">${i.expires ? esc(fmt.day(i.expires)) : 'Nunca'}${i.active ? '' : '<br><span class="muted small">ya no vale</span>'}</td>
        <td class="small">${i.usedBy.map(esc).join('<br>') || '—'}</td>
        <td><button class="btn btn-ghost btn-xs" data-act="admin-invite-delete" data-id="${esc(i.id)}">Borrar</button></td>
      </tr>`).join('')}</tbody></table></div>` : ''}
  </section>`;
}

function usersTab(d) {
  if (!session.backend) return needsServer();
  return `${invitesCard(d)}<div class="table-wrap"><table class="ledger admin-table">
    <thead><tr><th>Usuario</th><th>Plan</th><th>Estado</th><th>Alta</th><th>Contrato</th><th>Cambiar plan</th><th>Rol</th></tr></thead>
    <tbody>${d.users.map((u) => `<tr>
      <td><b>${esc(u.name || '')}</b><br><span class="muted small">${esc(u.email)}${u.role === 'admin' ? ' · admin' : ''}</span></td>
      <td>${esc(plans()[u.plan]?.name || u.plan)}</td>
      <td>${esc(u.planStatus || '—')}${u.planStatus && u.subscribedPlan !== 'free' ? `<br><span class="muted small">${u.planInterval === 'year' ? 'anual' : 'mensual'}${u.cancelAtPeriodEnd ? ' · se cancela' : ''}${u.hasBilling ? '' : ' · a mano'}</span>` : ''}</td>
      <td class="nowrap">${esc(fmt.day(u.createdAt))}</td>
      <td>${u.contract ? `<a href="#contrato" data-act="open-contract" data-id="${esc(u.contract.id)}">Ver</a>` : '—'}</td>
      <td><select data-act-change="admin-user-plan" data-id="${esc(u.id)}" aria-label="Plan de ${esc(u.email)}">${PLAN_ORDER.map((id) => `<option value="${id}" ${u.subscribedPlan === id ? 'selected' : ''}>${esc(plans()[id].name)}</option>`).join('')}</select></td>
      <td class="nowrap">${u.id === session.user?.id ? '<span class="muted small">Tú (admin)</span>' : `<button class="btn btn-ghost btn-xs" data-act="admin-user-role" data-id="${esc(u.id)}" data-role="${u.role === 'admin' ? 'user' : 'admin'}">${u.role === 'admin' ? 'Quitar admin' : 'Hacer admin'}</button>`}</td>
    </tr>`).join('') || '<tr><td colspan="7" class="muted">Sin usuarios todavía.</td></tr>'}</tbody>
  </table></div>
  <p class="muted small">Cambiar el plan a mano da acceso sin pasar por Stripe (por ejemplo, para regalar un mes). No cambia lo que Stripe cobra.</p>`;
}

function applicationsTab(d) {
  if (!session.backend) return needsServer();
  const STATUS = { pending: 'Pendiente', approved: 'Aprobada', rejected: 'Rechazada', waitlist: 'En espera' };
  return `<div class="table-wrap"><table class="ledger admin-table">
    <thead><tr><th>Solicitud</th><th>Experiencia y motivo</th><th>Estado</th><th></th></tr></thead>
    <tbody>${[...d.applications].reverse().map((a) => `<tr>
      <td><b>${esc(a.email)}</b><br><span class="muted small">${esc(fmt.day(a.createdAt))}${a.phone ? ` · ${esc(a.phone)}` : ''}</span></td>
      <td class="desc">${esc(a.experience || '')}<br><span class="muted">${esc(a.motivation || '')}</span></td>
      <td>${esc(STATUS[a.status] || a.status)}</td>
      <td class="nowrap">${['approved', 'waitlist', 'rejected'].filter((s) => s !== a.status).map((s) => `<button class="btn btn-ghost btn-xs" data-act="admin-app" data-id="${esc(a.id)}" data-status="${s}">${{ approved: 'Aprobar', waitlist: 'A la espera', rejected: 'Rechazar' }[s]}</button>`).join('')}</td>
    </tr>`).join('') || '<tr><td colspan="4" class="muted">Sin solicitudes todavía.</td></tr>'}</tbody>
  </table></div>`;
}

function contractsTab(d) {
  const list = d.contracts || [];
  return `<div class="table-wrap"><table class="ledger admin-table">
    <thead><tr><th>Firmante</th><th>Fecha</th><th>Versión</th><th>Huella</th><th></th></tr></thead>
    <tbody>${[...list].reverse().map((c) => `<tr>
      <td><b>${esc(c.signer.name)}</b><br><span class="muted small">${esc(c.signer.dni)} · ${esc(c.signer.email || '')}</span></td>
      <td class="nowrap">${esc(fmt.day(c.signedAt))}</td>
      <td>${esc(c.version)}</td>
      <td class="hash">${esc(String(c.hash).slice(0, 16))}…</td>
      <td><a class="btn btn-ghost btn-xs" href="#contrato" data-act="open-contract" data-id="${esc(c.id)}">Ver</a></td>
    </tr>`).join('') || '<tr><td colspan="5" class="muted">Sin contratos firmados todavía.</td></tr>'}</tbody>
  </table></div>`;
}

/* ------------------------------------------------------------ pagos */

function pagosTab(d) {
  if (!session.backend) {
    return `<section class="panel"><div class="panel-head"><h2>Pagos con Stripe</h2></div>
      <p>En la vista previa no se cobra nada. Cuando publiques la web con el servidor:</p>
      <ol class="setup-steps">
        <li>Crea tu cuenta en Stripe y copia la clave secreta (Desarrolladores → Claves de API).</li>
        <li>Ponla en el servidor como <code>STRIPE_SECRET_KEY</code> y la dirección pública en <code>SITE_URL</code> (con https).</li>
        <li>Entra aquí y pulsa <b>Conectar con Stripe</b>: se crean solos los productos, los precios mensuales y anuales y el webhook.</li>
        <li>Si quieres, crea códigos de descuento (por ejemplo LANZAMIENTO al 30 %) desde esta misma página.</li>
      </ol>
    </section>`;
  }
  const pay = d.payments || {};
  const P = d.settings.plans;
  const users = d.users || [];
  const subs = paying(users);
  const rows = PAID_PLANS.map((id) => {
    const list = subs.filter((u) => u.subscribedPlan === id);
    return {
      id, name: P[id].name, month: list.filter((u) => u.planInterval !== 'year').length, year: list.filter((u) => u.planInterval === 'year').length,
      trial: list.filter((u) => u.planStatus === 'trialing').length, canceling: list.filter((u) => u.cancelAtPeriodEnd).length, mrr: mrrOf(list, P),
    };
  });
  const status = [
    [!!pay.configured, 'Clave secreta de Stripe en el servidor (STRIPE_SECRET_KEY)'],
    ...PAID_PLANS.map((id) => {
      const pr = pay.prices?.[id] || {};
      const wantsYear = nz(P[id].priceYear) > 0 && (id !== 'metodo' || pay.recurringMetodo !== false);
      return [!!pr.month && (!wantsYear || !!pr.year), `Precio de ${P[id].name} en Stripe: ${pr.month ? 'mensual ✓' : 'mensual falta'}${wantsYear ? ` · ${pr.year ? 'anual ✓' : 'anual falta'}` : ''}`];
    }),
    [!!pay.webhook, `Webhook de Stripe${pay.webhookFrom === 'env' ? ' (STRIPE_WEBHOOK_SECRET)' : pay.webhookFrom === 'panel' ? ' (creado desde aquí)' : ''}`],
  ];
  const log = state.ui.stripeLog;
  const coupons = pay.coupons || [];
  const dur = { once: 'el primer pago', repeating: 'meses', forever: 'siempre' };
  return `<section class="kpis">
    ${kpi('Ingresos al mes', fmt.eur(mrrOf(users, P)), 'las anuales cuentan 1/12', 'kpi-brass')}
    ${kpi('Suscripciones', String(subs.length), `${subs.filter((u) => u.planInterval === 'year').length} anuales`)}
    ${kpi('En prueba gratis', String(subs.filter((u) => u.planStatus === 'trialing').length))}
    ${kpi('Se cancelan', String(subs.filter((u) => u.cancelAtPeriodEnd).length), 'al final del periodo')}
  </section>
  <div class="grid-2">
    <section class="panel">
      <div class="panel-head"><h2>Conexión con Stripe</h2>${pay.syncedAt ? `<span class="muted small">Sincronizado ${esc(fmt.ago(pay.syncedAt))}</span>` : ''}</div>
      <ul class="setup-list">${status.map(([ok, text]) => `<li class="${ok ? 'is-done' : ''}">${ok ? icon('check', 15) : icon('info', 15)}<span>${esc(text)}</span></li>`).join('')}</ul>
      <div class="actions"><button class="btn btn-primary" data-act="admin-stripe-setup" ${pay.configured ? '' : 'disabled'}>${icon('refresh', 15)} ${pay.syncedAt ? 'Volver a sincronizar' : 'Conectar con Stripe'}</button></div>
      ${pay.configured ? '<p class="muted small">Crea lo que falte (productos, precios mensuales y anuales con IVA incluido y el webhook) y no toca lo que ya existe.</p>' : '<p class="muted small warn">Pon STRIPE_SECRET_KEY en el servidor y reinícialo para poder conectar.</p>'}
      ${log ? `<ul class="log-list">${log.map((l) => `<li>${icon('check', 13)} ${esc(l)}</li>`).join('')}</ul>` : ''}
    </section>
    <section class="panel">
      <div class="panel-head"><h2>Códigos de descuento</h2></div>
      <form class="form-grid pair coupon-form" data-form="admin-coupon">
        <label class="field"><span class="field-label">Código</span><span class="field-input"><input name="code" placeholder="LANZAMIENTO" maxlength="40" required></span></label>
        <label class="field"><span class="field-label">Descuento</span><span class="field-input"><input name="percent" inputmode="decimal" placeholder="30" required><span class="unit">%</span></span></label>
        <label class="field"><span class="field-label">Se aplica</span><span class="field-input"><select name="duration"><option value="once">Al primer pago</option><option value="repeating">Durante unos meses</option><option value="forever">Siempre</option></select></span></label>
        <label class="field"><span class="field-label">Meses (si es durante unos meses)</span><span class="field-input"><input name="months" inputmode="numeric" placeholder="3"></span></label>
        <label class="field"><span class="field-label">Usos máximos (vacío = sin límite)</span><span class="field-input"><input name="maxRedemptions" inputmode="numeric" placeholder="100"></span></label>
        <div class="field"><span class="field-label">&nbsp;</span><button class="btn btn-primary" type="submit" ${pay.configured ? '' : 'disabled'}>${icon('plus', 15)} Crear código</button></div>
      </form>
      <p class="muted small">Tus clientes lo escriben en la página de pago de Stripe.</p>
      ${coupons.length ? `<ul class="coupon-list">${coupons.map((c) => `<li><b class="code">${esc(c.code)}</b><span>${esc(String(c.percent))} % · ${c.duration === 'repeating' ? `${esc(String(c.months))} ${dur.repeating}` : dur[c.duration] || ''}${c.maxRedemptions ? ` · máx. ${esc(String(c.maxRedemptions))} usos` : ''}</span><span class="muted small">${esc(fmt.day(c.createdAt))}</span></li>`).join('')}</ul>` : ''}
    </section>
  </div>
  <section class="panel">
    <div class="panel-head"><h2>Suscripciones por plan</h2></div>
    <div class="table-wrap"><table class="ledger admin-table">
      <thead><tr><th>Plan</th><th class="num">Mensuales</th><th class="num">Anuales</th><th class="num">En prueba</th><th class="num">Se cancelan</th><th class="num">Ingresos al mes</th></tr></thead>
      <tbody>${rows.map((r) => `<tr><td><b>${esc(r.name)}</b></td><td class="num">${r.month}</td><td class="num">${r.year}</td><td class="num">${r.trial}</td><td class="num">${r.canceling}</td><td class="num">${fmt.eur(r.mrr)}</td></tr>`).join('')}</tbody>
    </table></div>
    <p class="muted small">Los cobros, facturas y devoluciones se gestionan en el panel de Stripe. Los planes cambiados a mano en Usuarios no cuentan aquí.</p>
  </section>`;
}

/* ------------------------------------------------------------ enlaces directos */

/** Una fila de cuotas de Betfair.es con número de mercado, para probar el enlace. */
function sampleBetfairRow() {
  for (const ev of odds.events || []) {
    const ex = (ev.books || []).find((b) => b.key === 'betfair_es' && b.ids && Object.keys(b.ids).length);
    if (ex) return { marketId: ex.ids.h2h || Object.values(ex.ids)[0], eventId: ex.eventId, name: `${ev.home} – ${ev.away}` };
  }
  return null;
}

/** Cuántas filas del oddsmatcher van directas al partido, casa por casa, con las cuotas cargadas. */
function linkCoverage() {
  if (odds.source === 'none' || odds.source === 'demo') {
    return `<p class="muted small">${odds.source === 'demo' ? 'Ahora mismo ves la simulación: sus partidos no existen y no tienen enlaces.' : 'No hay cuotas reales cargadas.'} Cuando el servidor reciba cuotas reales, aquí verás qué parte de los enlaces va directa al partido en cada casa y en Betfair.</p>`;
  }
  const rows = O.findMatches(odds.events, {});
  if (!rows.length) return '<p class="muted small">Las cuotas cargadas no tienen todavía ninguna pareja casa–exchange.</p>';
  const by = new Map();
  for (const r of rows) {
    const x = by.get(r.bookTitle) || { n: 0, back: 0, lay: 0 };
    x.n += 1;
    if (backLinkOf(r).exact) x.back += 1;
    if (layLinkOf(r).exact) x.lay += 1;
    by.set(r.bookTitle, x);
  }
  const pct = (a, b) => `${Math.round((a / b) * 100)} %`;
  return `<div class="table-wrap"><table class="ledger admin-table">
    <thead><tr><th>Casa</th><th class="num">Cuotas emparejadas</th><th class="num">Directo al partido en la casa</th><th class="num">Directo al mercado de Betfair</th></tr></thead>
    <tbody>${[...by.entries()].sort((a, b) => b[1].n - a[1].n).map(([name, x]) => `<tr><td><b>${esc(name)}</b></td><td class="num">${x.n.toLocaleString('es-ES')}</td><td class="num">${pct(x.back, x.n)}</td><td class="num">${pct(x.lay, x.n)}</td></tr>`).join('')}</tbody>
  </table></div>`;
}

function linksTab(d) {
  const s = d.settings.site;
  if (!state.ui.adminLinks) state.ui.adminLinks = { betfairTemplate: s.betfairTemplate || '', betfairUrl: '', search: { ...(s.searchLinks || {}) }, raw: {} };
  const L = state.ui.adminLinks;
  const sample = sampleBetfairRow();
  const bfTest = sample && L.betfairTemplate ? fillBetfair(L.betfairTemplate, sample) : null;
  const row = ([key, name]) => {
    const tpl = L.search[key];
    const test = tpl ? fillSearch(tpl, 'Real Madrid') : '';
    return `<li class="link-row">
      <div class="link-row-head"><b>${esc(name)}</b>${tpl ? '<span class="pill pill-done">Búsqueda configurada</span>' : '<span class="pill pill-todo">Abre la portada</span>'}</div>
      ${tpl ? `<p class="mono small link-tpl">${esc(tpl)}</p>` : ''}
      <div class="link-row-form">
        <label class="field"><span class="field-label">Dirección tras buscar «${SAMPLE_TEAM}»</span><span class="field-input"><input data-k="ui.adminLinks.raw.${key}" value="${esc(L.raw[key] || '')}" inputmode="url" placeholder="https://…${SAMPLE_TEAM}…" autocomplete="off" spellcheck="false"></span></label>
        <div class="actions"><button class="btn btn-sm" data-act="admin-learn-search" data-key="${key}">Aprender</button>${tpl ? `<a class="btn btn-sm btn-ghost" href="${esc(test)}" target="_blank" rel="noopener">${icon('search', 14)} Probar con «Real Madrid»</a><button class="btn btn-sm btn-ghost" data-act="admin-forget-search" data-key="${key}">Quitar</button>` : ''}</div>
      </div>
    </li>`;
  };
  const bfApi = session.backend && session.config?.odds?.betfair;
  return `<section class="panel">
    <div class="panel-head"><h2>Enlaces directos ahora mismo</h2><span class="pill ${bfApi ? 'pill-done' : 'pill-todo'}">${bfApi ? 'API de Betfair.es conectada' : 'API de Betfair.es sin conectar'}</span></div>
    ${linkCoverage()}
    ${bfApi ? '' : '<p class="muted small">Para que el botón de Betfair abra el mercado exacto de cada partido, el servidor tiene que estar conectado a la API de Betfair.es (<code>BETFAIR_APP_KEY</code>, <code>BETFAIR_USERNAME</code> y <code>BETFAIR_PASSWORD</code>): es la que da el número de mercado de cada partido.</p>'}
  </section>
  <section class="panel">
    <div class="panel-head"><h2>Cómo funcionan los enlaces</h2></div>
    <ol class="setup-steps">
      <li><b>Al partido</b>: cuando la fuente de cuotas da la dirección exacta. odds-api.io la da para Bet365, Winamax y Retabet, y la API de Betfair.es da el número de mercado.</li>
      <li><b>Buscar</b>: si no hay dirección exacta, se abre el buscador de la casa con el equipo ya escrito. Es lo que configuras aquí. Funciona también en la vista previa y para DAZN Bet y Sportium.</li>
      <li><b>Portada</b>: si no hay nada configurado, se abre la casa y se copia el partido para pegarlo en su buscador.</li>
    </ol>
  </section>
  <section class="panel">
    <div class="panel-head"><h2>Betfair.es: enlace al mercado</h2>${validBetfairTemplate(L.betfairTemplate) ? '<span class="pill pill-done">Configurado</span>' : '<span class="pill pill-todo">Sin configurar</span>'}</div>
    <p>Abre en <b>betfair.es</b> cualquier partido de fútbol, entra en el mercado «Cuotas de partido», copia la dirección del navegador y pégala aquí. La web cambia el número de ese mercado por el de cada partido.</p>
    <div class="link-row-form">
      <label class="field"><span class="field-label">Dirección de un mercado de betfair.es</span><span class="field-input"><input data-k="ui.adminLinks.betfairUrl" value="${esc(L.betfairUrl || '')}" inputmode="url" placeholder="https://www.betfair.es/exchange/plus/…" autocomplete="off" spellcheck="false"></span></label>
      <div class="actions"><button class="btn btn-sm" data-act="admin-learn-betfair">Aprender</button>${bfTest ? `<a class="btn btn-sm btn-ghost" href="${esc(bfTest)}" target="_blank" rel="noopener">${icon('external', 14)} Probar con ${esc(sample.name)}</a>` : ''}</div>
    </div>
    <p class="muted small">Ahora: <span class="mono">${esc(L.betfairTemplate || '—')}</span>${L.betfairTemplate === DEFAULT_SITE.betfairTemplate ? ' (el formato por defecto, sin comprobar)' : ''}.</p>
    ${sample ? '' : '<p class="muted small">El botón «Probar» sale cuando el servidor tiene cuotas de la API de Betfair.es (BETFAIR_APP_KEY).</p>'}
  </section>
  <section class="panel">
    <div class="panel-head"><h2>Buscar el partido en cada casa</h2></div>
    <p>En la web de cada casa, busca <b>${SAMPLE_TEAM}</b> con su buscador. En la página de resultados, copia la dirección y pégala aquí. Si la dirección no cambia al buscar, esa casa no deja enlazar la búsqueda y el botón seguirá abriendo la portada.</p>
    <ul class="link-rows">${LINK_BOOKS.map(row).join('')}</ul>
  </section>
  <div class="actions"><button class="btn btn-primary" data-act="admin-save-links">${icon('check', 15)} Guardar enlaces</button></div>`;
}

/* ------------------------------------------------------------ vista */

function renderAdmin() {
  if (!isAdmin()) return `${pageHead('Administración', 'Solo para administradores.')}<a class="btn" href="#inicio">Volver</a>`;
  const d = data();
  if (!d) {
    loadOverview();
    return `${pageHead('Administración', 'Cargando…')}`;
  }
  const tab = state.ui.adminTab || 'resumen';
  const body = {
    resumen: () => summary(d), guides: () => listTab('guides', d), promos: () => listTab('promos', d), lessons: () => lessonsTab(d),
    planes: () => plansTab(d), pagos: () => pagosTab(d), enlaces: () => linksTab(d), empresa: () => empresaTab(d), usuarios: () => usersTab(d), solicitudes: () => applicationsTab(d), contratos: () => contractsTab(d),
  }[tab]();
  return `${pageHead('Administración', `Gestiona el contenido y los clientes de ${esc(brand())}.`, session.backend ? `<button class="btn btn-sm" data-act="admin-reload">${icon('refresh', 15)} Recargar</button>` : '')}
  ${!d.settings.site.contractReviewed ? `<div class="banner banner-warn">${icon('info', 16)}<span>El contrato y los textos legales son plantillas. Revísalos con un abogado antes de vender, y marca la casilla en Empresa.</span></div>` : ''}
  <nav class="tabs tabs-scroll" aria-label="Secciones de administración">${TABS.map(([k, t]) => `<button class="tab ${k === tab ? 'is-active' : ''}" data-act="admin-tab" data-tab="${k}">${t}</button>`).join('')}</nav>
  ${body}`;
}

route('admin', {
  render: renderAdmin,
  refresh: () => {
    const prev = document.getElementById('lesson-preview');
    const it = state.ui.adminEdit?.item;
    if (prev && it) prev.innerHTML = markdown(state.ui.adminEdit.kind === 'lessons' ? it.body : it.howto || '', { vars: { marca: brand() } });
  },
  mount: () => { if (session.backend && !overview) loadOverview(); },
  nav: 'admin',
});

/* ------------------------------------------------------------ guardar */

async function saveContent(kind, items) {
  if (session.backend) {
    const res = await api.admin.putContent(kind, items);
    overview.content[kind] = res.items;
    await refreshSession();
  } else {
    const c = state.local.content || {};
    state.local.content = { guides: c.guides || DEFAULT_GUIDES, promos: c.promos || DEFAULT_PROMOS, lessons: c.lessons || DEFAULT_LESSONS, [kind]: items };
    save();
  }
}

async function saveSettings(body) {
  let log = [];
  if (session.backend) {
    const res = await api.admin.putSettings(body);
    overview.settings = res.settings;
    log = res.log || [];
    await refreshSession();
  } else {
    if (body.plans) state.local.plans = body.plans;
    if (body.site) state.local.site = body.site;
    save();
  }
  paintAccount();
  return log;
}

const withToast = (fn) => async (b) => {
  try {
    await fn(b);
  } catch (e) {
    toast(e.message, 'warn');
  }
};

registerActions({
  'admin-tab': (b) => { state.ui.adminTab = b.dataset.tab; state.ui.adminEdit = null; state.ui.adminPlans = null; state.ui.adminSite = null; state.ui.adminLinks = null; save(); render(); },
  'admin-reload': () => { overview = null; loadOverview(); },
  'admin-new': (b) => {
    const kind = b.dataset.kind;
    state.ui.adminEdit = {
      kind, index: null,
      item: kind === 'lessons' ? { id: uid(), title: '', minutes: 5, body: '' } : { id: uid(), bookie: '', kind: 'bet_get', params: {}, conditions: '', url: '', schedule: '', days: [], active: true },
    };
    render();
  },
  'admin-edit': (b) => {
    const kind = b.dataset.kind;
    const item = data().content[kind][Number(b.dataset.i)];
    state.ui.adminEdit = { kind, index: Number(b.dataset.i), item: JSON.parse(JSON.stringify(item)) };
    render();
  },
  'admin-dup': withToast(async (b) => {
    const kind = b.dataset.kind;
    const items = [...data().content[kind]];
    const copy = { ...JSON.parse(JSON.stringify(items[Number(b.dataset.i)])), id: uid(), active: false };
    items.splice(Number(b.dataset.i) + 1, 0, copy);
    await saveContent(kind, items);
    toast('Duplicada (oculta hasta que la publiques)', 'good');
    render();
  }),
  'admin-del': withToast(async (b) => {
    const kind = b.dataset.kind;
    const i = Number(b.dataset.i);
    if (state.ui.adminConfirm !== `${kind}:${i}`) {
      state.ui.adminConfirm = `${kind}:${i}`;
      toast('Pulsa otra vez la papelera para borrarla.', 'warn');
      setTimeout(() => { state.ui.adminConfirm = null; }, 4000);
      return;
    }
    state.ui.adminConfirm = null;
    const items = data().content[kind].filter((_, j) => j !== i);
    await saveContent(kind, items);
    toast('Borrada');
    render();
  }),
  'admin-move': withToast(async (b) => {
    const items = [...data().content.lessons];
    const i = Number(b.dataset.i);
    const j = i + Number(b.dataset.dir);
    [items[i], items[j]] = [items[j], items[i]];
    await saveContent('lessons', items);
    render();
  }),
  'admin-cancel': () => { state.ui.adminEdit = null; render(); },
  'admin-save-item': withToast(async () => {
    const e = state.ui.adminEdit;
    const item = { ...e.item };
    if (e.kind !== 'lessons' && !String(item.bookie || '').trim()) { toast('Escribe la casa.', 'warn'); return; }
    if (e.kind === 'lessons' && !String(item.title || '').trim()) { toast('Escribe el título.', 'warn'); return; }
    if (e.kind === 'promos' && !String(item.schedule || '').trim()) {
      const names = ['domingos', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábados'];
      const days = [...(item.days || [])].sort((x, y) => ((x + 6) % 7) - ((y + 6) % 7));
      item.schedule = days.length ? `Los ${days.map((d) => names[d]).join(', ').replace(/, ([^,]*)$/, ' y $1')}` : 'Todos los días';
    }
    if (e.kind === 'lessons') item.minutes = nz(item.minutes, 5);
    else item.params = Object.fromEntries(Object.entries(item.params || {}).map(([k, v]) => [k, Number.isFinite(C.num(v)) && k !== 'freebetType' && k !== 'base' ? C.num(v) : v]));
    const items = [...data().content[e.kind]];
    if (e.index == null) items.push(item); else items[e.index] = item;
    await saveContent(e.kind, items);
    state.ui.adminEdit = null;
    toast('Guardado', 'good');
    render();
  }),
  'admin-clear-examples': withToast(async (b) => {
    const kind = b.dataset.kind;
    await saveContent(kind, data().content[kind].filter((x) => !x.example));
    toast('Ejemplos quitados');
    render();
  }),
  'admin-save-plans': withToast(async () => {
    const P = JSON.parse(JSON.stringify(state.ui.adminPlans));
    for (const id of PLAN_ORDER) {
      P[id].price = nz(P[id].price);
      P[id].priceYear = nz(P[id].priceYear);
      P[id].interval = id === 'metodo' && data().payments?.recurringMetodo === false ? 'once' : 'month';
      P[id].trialDays = nz(P[id].trialDays);
      P[id].seats = nz(P[id].seats);
    }
    const log = await saveSettings({ plans: P });
    state.ui.adminPlans = null;
    toast(log?.length ? `Planes guardados. Stripe: ${log.join(' · ')}` : 'Planes guardados', 'good');
    render();
  }),
  'admin-save-site': withToast(async () => {
    const s = state.ui.adminSite;
    await saveSettings({ site: { ...s } });
    state.ui.adminSite = null;
    toast('Datos guardados', 'good');
    render();
  }),
  'admin-stripe-setup': withToast(async (b) => {
    b.disabled = true;
    try {
      const res = await api.admin.stripeSetup();
      state.ui.stripeLog = res.log;
      overview = null;
      await loadOverview();
      toast('Stripe conectado', 'good');
    } finally {
      b.disabled = false;
    }
  }),
  'form:admin-coupon': withToast(async (form) => {
    const v = (k) => form.elements[k]?.value ?? '';
    const btn = form.querySelector('[type="submit"]');
    if (btn) btn.disabled = true;
    try {
      const { coupon } = await api.admin.createCoupon({
        code: v('code').trim(), percent: C.num(v('percent')), duration: v('duration'), months: C.num(v('months')) || undefined, maxRedemptions: C.num(v('maxRedemptions')) || undefined,
      });
      toast(`Código ${coupon.code} creado`, 'good');
      overview = null;
      await loadOverview();
    } finally {
      if (btn) btn.disabled = false;
    }
  }),
  'admin-learn-betfair': () => {
    const L = state.ui.adminLinks;
    const r = learnBetfair(L.betfairUrl);
    if (!r) { toast('Pega la dirección completa de un mercado de betfair.es (empieza por https://www.betfair.es/).', 'warn'); return; }
    L.betfairTemplate = r.template;
    toast(r.kind === 'market' ? 'Hecho: los enlaces irán al mercado de cada partido. Pulsa «Guardar enlaces».' : 'Hecho: los enlaces irán a la página de cada partido. Pulsa «Guardar enlaces».', 'good');
    render();
  },
  'admin-learn-search': (b) => {
    const L = state.ui.adminLinks;
    const key = b.dataset.key;
    const tpl = learnSearch(L.raw[key]);
    if (!tpl) { toast(`No encuentro «${SAMPLE_TEAM}» en esa dirección. Busca exactamente ${SAMPLE_TEAM} y copia la dirección de la página de resultados.`, 'warn'); return; }
    L.search[key] = tpl;
    L.raw[key] = '';
    toast('Aprendido. Pruébalo y pulsa «Guardar enlaces».', 'good');
    render();
  },
  'admin-forget-search': (b) => { delete state.ui.adminLinks.search[b.dataset.key]; render(); },
  'admin-save-links': withToast(async () => {
    const L = state.ui.adminLinks;
    if (L.betfairTemplate && !validBetfairTemplate(L.betfairTemplate)) { toast('El enlace de Betfair.es no es válido.', 'warn'); return; }
    await saveSettings({ site: { ...data().settings.site, betfairTemplate: L.betfairTemplate, searchLinks: { ...L.search } } });
    state.ui.adminLinks = null;
    toast('Enlaces guardados', 'good');
    render();
  }),
  'form:admin-invite': withToast(async (form) => {
    const { link } = await api.admin.createInvite({
      note: form.elements.note.value, maxUses: Number(form.elements.maxUses.value), days: Number(form.elements.days.value),
    });
    lastInviteLink = link;
    overview = null;
    await loadOverview();
    toast('Enlace creado', 'good');
  }),
  'admin-invite-copy': withToast(async () => {
    await navigator.clipboard.writeText(lastInviteLink);
    toast('Enlace copiado', 'good');
  }),
  'admin-invite-delete': withToast(async (b) => {
    if (!confirm('¿Borrar esta invitación? El enlace dejará de valer.')) return;
    await api.admin.deleteInvite(b.dataset.id);
    overview = null;
    await loadOverview();
  }),
  'admin-user-role': withToast(async (b) => {
    const making = b.dataset.role === 'admin';
    if (!confirm(making ? 'Esta cuenta podrá cambiar todo el contenido, los planes y los usuarios. ¿Seguro?' : '¿Quitar el permiso de administrador a esta cuenta?')) return;
    await api.admin.patchUser(b.dataset.id, { role: b.dataset.role });
    overview = null;
    await loadOverview();
    toast(making ? 'Ahora es administrador' : 'Ya no es administrador', 'good');
  }),
  'admin-app': withToast(async (b) => {
    await api.admin.patchApplication(b.dataset.id, b.dataset.status);
    overview = null;
    await loadOverview();
  }),
});

export function onAdminDay(el) {
  const e = state.ui.adminEdit;
  if (!e) return;
  const days = new Set(e.item.days || []);
  if (el.checked) days.add(Number(el.dataset.day)); else days.delete(Number(el.dataset.day));
  e.item.days = [...days].sort();
}

export function onAdminFeatures(el) {
  const P = state.ui.adminPlans;
  if (P) P[el.dataset.plan].features = el.value.split('\n').map((s) => s.trim()).filter(Boolean);
}

export async function onAdminUserPlan(el) {
  try {
    await api.admin.patchUser(el.dataset.id, { plan: el.value });
    toast('Plan cambiado', 'good');
    overview = null;
    await loadOverview();
  } catch (e) {
    toast(e.message, 'warn');
  }
}

export { go };
