// Navegación: una sola lista de secciones agrupadas que se pinta como cabecera con
// menús desplegables en el PC, como hojas que suben desde abajo en el móvil y como
// la página «Más». Así las tres siempre coinciden.

import {
  state, content, guideStatus, C, assumptions, isAdmin, save, render,
} from './core.js';
import { esc, icon, fmt } from './util.js';

/**
 * Grupos del menú. nav: valores de ruta que marcan el grupo como activo.
 * Cada enlace: href, title, desc y, si hace falta, una acción (data-act) con sus datos.
 */
export const NAV = [
  { id: 'inicio', label: 'Inicio', icon: 'home', href: '#inicio', nav: ['inicio'] },
  {
    id: 'herramientas',
    label: 'Herramientas',
    icon: 'match',
    nav: ['oddsmatcher', 'calculadora'],
    blurb: 'Encuentra la cuota y calcula cuánto apostar en contra.',
    items: [
      { href: '#oddsmatcher', icon: 'match', title: 'Oddsmatcher', desc: 'Cuotas de tus casas contra Betfair, con el rating y el cálculo hecho.' },
      { href: '#calculadora', icon: 'calc', title: 'Favor-contra', desc: 'Calificantes, freebets y reembolsos: cuánto apostar en contra.' },
      { href: '#combinadas', icon: 'calc', title: 'Combinadas', desc: 'Cubre una combinada selección a selección.' },
      { href: '#rollover', icon: 'calc', title: 'Rollover', desc: '¿Te sale a cuenta un bono que hay que apostar varias veces?' },
      { href: '#casino', icon: 'calc', title: 'Casino', desc: 'Lo que vale de media un bono con requisito de apuesta.' },
    ],
  },
  {
    id: 'bonos',
    label: 'Bonos',
    icon: 'gift',
    nav: ['bonos'],
    blurb: 'Bono a bono, con cada paso y lo que vale.',
    items: [
      { href: '#bonos', act: 'nav-bonos', data: { tab: 'bienvenida' }, icon: 'gift', title: 'Bienvenida', desc: 'Tus 5 casas: lo que vale cada bono y cómo se hace.', live: 'welcome' },
      { href: '#bonos', act: 'nav-bonos', data: { tab: 'recurrentes' }, icon: 'calendar', title: 'Recurrentes', desc: 'Las promociones de cada semana, por días.' },
      { href: '#bonos', act: 'nav-bonos', data: { tab: 'mis' }, icon: 'check', title: 'Mis bonos', desc: 'Los que tienes en marcha, paso a paso.', live: 'mine' },
    ],
  },
  {
    id: 'numeros',
    label: 'Mis números',
    icon: 'chart',
    nav: ['beneficios', 'saldos'],
    blurb: 'Lo que llevas ganado y dónde está tu dinero.',
    items: [
      { href: '#beneficios', icon: 'chart', title: 'Beneficios', desc: 'Cada operación, por mes, por casa y por año.', live: 'profit' },
      { href: '#saldos', icon: 'wallet', title: 'Saldos', desc: 'El dinero en cada casa y en Betfair, y lo que puedes cubrir.' },
    ],
  },
  {
    id: 'aprende',
    label: 'Aprende',
    icon: 'book',
    nav: ['guia', 'metodo'],
    blurb: 'De cero a sacar tu primer bono, sin tecnicismos.',
    items: [
      { href: '#guia', act: 'guide-open', data: { lesson: 'g1' }, icon: 'book', title: 'Guía desde cero', desc: 'Qué es el matched betting y cómo funciona, con ejemplos.' },
      { href: '#guia', act: 'guide-open', data: { lesson: 'casa-bet365' }, icon: 'star', title: 'Tus 5 casas', desc: 'Cómo se hace el bono de cada casa, paso a paso.' },
      { href: '#metodo', icon: 'shield', title: 'Método', desc: 'Hacienda y el método completo. Plazas limitadas.' },
    ],
  },
  { id: 'planes', label: 'Planes', icon: 'star', href: '#planes', nav: ['planes'], desc: 'Precios, prueba gratis y qué incluye cada plan.' },
];

/** Cuenta y ajustes: a la derecha en el PC, al final de «Más» en el móvil. */
export const ACCOUNT_ITEMS = [
  { href: '#cuenta', icon: 'user', title: 'Cuenta', desc: 'Tu plan, tus datos y la suscripción.' },
  { href: '#ajustes', icon: 'gear', title: 'Ajustes', desc: 'Mis casas, cuotas, avisos y la app en el móvil.' },
  { href: '#admin', icon: 'pen', title: 'Administración', desc: 'Contenido, planes, pagos y clientes.', admin: true },
];

const dataAttrs = (it) => (it.act ? ` data-act="${esc(it.act)}"${Object.entries(it.data || {}).map(([k, v]) => ` data-${k}="${esc(v)}"`).join('')}` : '');

/** Un dato en vivo junto a algunos enlaces (lo que queda por sacar, bonos en marcha…). */
function liveText(kind) {
  try {
    if (kind === 'welcome') {
      const left = content().guides.filter((g) => !g.locked && guideStatus(g.id) === 'todo');
      return left.length ? `${fmt.eur0(left.reduce((s, g) => s + C.offerValue(g, assumptions()), 0))} por sacar` : '';
    }
    if (kind === 'mine') {
      const n = state.offers.filter((o) => !o.example && (o.status === 'active' || o.status === 'todo')).length;
      return n ? `${n} en marcha` : '';
    }
    if (kind === 'profit') {
      const t = state.bets.filter((b) => !b.example).reduce((s, b) => s + (Number(b.profit) || 0), 0);
      return t ? fmt.signedEur(t) : '';
    }
  } catch { /* sin datos todavía */ }
  return '';
}

function itemHTML(it, cls = 'mh-item') {
  return `<a class="${cls}" href="${it.href}"${dataAttrs(it)} ${it.admin ? 'data-admin-only hidden' : ''}>
    <span class="mh-ico">${icon(it.icon || 'arrow', 18)}</span>
    <span class="mh-text"><b>${esc(it.title || it.label)}${it.live ? `<span class="mh-live" data-live="${it.live}"></span>` : ''}</b><span>${esc(it.desc || '')}</span></span>
  </a>`;
}

/** Cabecera del PC: logo a la izquierda, grupos en el centro, cuenta a la derecha. */
export function mastheadHTML(logo) {
  const groups = NAV.map((g) => {
    if (g.href) return `<a class="mh-link" href="${g.href}" data-nav-group="${g.nav.join(' ')}">${esc(g.label)}</a>`;
    return `<div class="mh-group" data-nav-group="${g.nav.join(' ')}">
      <button class="mh-link" type="button" data-act="mh-toggle" aria-expanded="false" aria-haspopup="true">${esc(g.label)}${icon('chevron', 14, 'mh-chev')}</button>
      <div class="mh-panel" role="menu" aria-label="${esc(g.label)}">
        <div class="mh-panel-head"><span class="mh-panel-icon">${icon(g.icon, 22)}</span><div><b>${esc(g.label)}</b><p>${esc(g.blurb || '')}</p></div></div>
        <div class="mh-items">${g.items.map((it) => itemHTML(it)).join('')}</div>
      </div>
    </div>`;
  }).join('');
  return `<div class="mh-inner">
    <a class="brand" href="#inicio">${logo}<span class="brand-name" data-brand>Contrapeso</span></a>
    <nav class="mh-nav" aria-label="Menú principal">${groups}</nav>
    <div class="mh-right">
      <span class="mh-status" data-status="compact"></span>
      <div class="mh-group mh-account-group" data-nav-group="cuenta ajustes admin">
        <button class="mh-icon-btn" type="button" data-act="mh-toggle" aria-expanded="false" aria-haspopup="true" aria-label="Cuenta y ajustes">${icon('gear', 18)}</button>
        <div class="mh-panel mh-panel-right" role="menu" aria-label="Cuenta y ajustes">
          <div class="mh-items">${ACCOUNT_ITEMS.map((it) => itemHTML(it)).join('')}</div>
        </div>
      </div>
      <div class="mh-account" data-account></div>
    </div>
  </div>`;
}

/** Hoja del móvil con los enlaces de un grupo. */
export function sheetHTML(groupId) {
  const g = NAV.find((x) => x.id === groupId);
  if (!g || !g.items) return '';
  return `<div class="sheet-handle" aria-hidden="true"></div>
    <div class="sheet-head"><span class="mh-panel-icon">${icon(g.icon, 20)}</span><div><b>${esc(g.label)}</b><p>${esc(g.blurb || '')}</p></div><button class="btn btn-ghost btn-icon" data-act="sheet-close" aria-label="Cerrar">${icon('x', 18)}</button></div>
    <div class="mh-items">${g.items.map((it) => itemHTML(it)).join('')}</div>`;
}

/** Página «Más» del móvil: todos los grupos, la cuenta y los ajustes. */
export function menuGroupsHTML() {
  const groups = NAV.filter((g) => g.items).map((g) => `<section class="menu-group">
      <h2 class="menu-group-title">${icon(g.icon, 16)} ${esc(g.label)}</h2>
      <div class="mh-items">${g.items.map((it) => itemHTML(it)).join('')}</div>
    </section>`).join('');
  return `${groups}<section class="menu-group">
      <h2 class="menu-group-title">${icon('user', 16)} Tu cuenta</h2>
      <div class="mh-items">${[NAV.find((g) => g.id === 'planes'), ...ACCOUNT_ITEMS].map((it) => itemHTML(it)).join('')}</div>
    </section>`;
}

/** «Herramientas · Oddsmatcher»: dónde estás, encima del título de cada página. */
export function crumbFor(routeNav, routeName) {
  const g = NAV.find((x) => x.items && x.nav.includes(routeNav));
  if (!g) return '';
  const it = g.items.find((i) => i.href === `#${routeName}`) || g.items.find((i) => i.href === `#${routeNav}`);
  return it && it.title !== g.label ? `${g.label} · ${it.title}` : g.label;
}

export function closeMenus(except) {
  document.querySelectorAll('.mh-group.is-open').forEach((g) => {
    if (g === except) return;
    g.classList.remove('is-open');
    g.querySelector('[aria-expanded]')?.setAttribute('aria-expanded', 'false');
  });
}

/** Tras cada cambio de página: grupo activo, datos en vivo y menús cerrados. */
export function paintNav(routeNav) {
  document.querySelectorAll('[data-nav-group]').forEach((el) => {
    el.classList.toggle('is-active', el.dataset.navGroup.split(' ').includes(routeNav));
  });
  document.querySelectorAll('[data-live]').forEach((el) => { el.textContent = liveText(el.dataset.live); });
  document.querySelectorAll('[data-admin-only]').forEach((el) => { el.hidden = !isAdmin(); });
  closeMenus();
}

export function openSheet(groupId) {
  let layer = document.getElementById('nav-sheet');
  if (!layer) {
    layer = document.createElement('div');
    layer.id = 'nav-sheet';
    layer.className = 'sheet-layer';
    layer.innerHTML = '<div class="sheet-backdrop" data-act="sheet-close"></div><div class="sheet" role="dialog" aria-modal="true"></div>';
    document.body.appendChild(layer);
  }
  const sheet = layer.querySelector('.sheet');
  sheet.innerHTML = sheetHTML(groupId);
  sheet.setAttribute('aria-label', NAV.find((g) => g.id === groupId)?.label || 'Menú');
  layer.querySelectorAll('[data-live]').forEach((el) => { el.textContent = liveText(el.dataset.live); });
  requestAnimationFrame(() => layer.classList.add('is-open'));
  document.documentElement.classList.add('has-sheet');
}

export function closeSheet() {
  document.getElementById('nav-sheet')?.classList.remove('is-open');
  document.documentElement.classList.remove('has-sheet');
}

/** Acciones de navegación que no dependen de ninguna página. */
export const NAV_ACTIONS = {
  'mh-toggle': (b) => {
    const g = b.closest('.mh-group');
    const open = !g.classList.contains('is-open');
    closeMenus(g);
    g.classList.toggle('is-open', open);
    b.setAttribute('aria-expanded', String(open));
  },
  'nav-bonos': (b) => {
    state.ui.bonosTab = b.dataset.tab;
    save();
    if (location.hash === '#bonos') render();
  },
  sheet: (b) => openSheet(b.dataset.group),
  'sheet-close': () => closeSheet(),
};
