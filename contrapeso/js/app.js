// Arranque de Contrapeso: vistas, eventos delegados y conexión con el servidor.

import {
  state, session, odds, O, set, render, setMain, actions, view, applyTheme, paintAccount, paintStatus, loadOdds,
  scheduleRefresh, seedExamples, clearExamples, refreshSession, pullData, loadContent, onExtLink, api, BOOKIES, navHooks,
} from './core.js';
import { icon, logoMark, esc, toast } from './util.js';
import './views/home.js';
import { onAutoRefreshChange } from './views/oddsmatcher.js';
import './views/calculators.js';
import { onStepToggle } from './views/bonos.js';
import { onGuideCheck } from './views/guia.js';
import { submitBet } from './views/beneficios.js';
import './views/planes.js';
import './views/cuenta.js';
import { onCertToggle } from './views/metodo.js';
import { onAdminDay, onAdminFeatures, onAdminUserPlan } from './views/admin.js';
import './views/legal.js';
import { onSportToggle, onMyBookToggle, importData } from './views/ajustes.js';
import './views/menu.js';
import { onWalletBalance } from './views/saldos.js';
import { initPwa, promptInstall, applyUpdate } from './pwa.js';
import {
  mastheadHTML, NAV_ACTIONS, paintNav, crumbFor, closeMenus, closeSheet,
} from './nav.js';

const main = document.getElementById('main');
setMain(main);

const NUMERIC_SET = new Set(['om.autoRefresh']);

/* ------------------------------------------------------------ escritura en campos */

main.addEventListener('input', (e) => {
  const el = e.target;
  if (el.dataset.multiSearch) {
    // Buscador dentro de una lista larga de filtros (ligas): oculta lo que no coincide.
    const q = O.normalizeText(el.value);
    el.closest('.multi-body')?.querySelectorAll('.multi-grid .check').forEach((lab) => { lab.hidden = !!q && !O.normalizeText(lab.textContent).includes(q); });
    return;
  }
  if (el.dataset.multiItem || el.dataset.complete) return;
  const k = el.dataset.k;
  if (!k) return;
  set(k, el.type === 'checkbox' ? el.checked : el.value);
  if (k.startsWith('om.check.')) { view?.refreshDetail?.(); return; }
  if (k.startsWith('om.') && k !== 'om.autoRefresh') {
    state.om.limit = 60;
    view?.refresh?.();
    return;
  }
  if (['settings.provider', 'settings.regions', 'settings.markets'].includes(k) || el.dataset.full) { render(); return; }
  view?.refresh?.();
});

const CHANGE = {
  'auto-refresh': onAutoRefreshChange,
  'step-toggle': onStepToggle,
  'guide-check': onGuideCheck,
  'cert-toggle': onCertToggle,
  'admin-day': onAdminDay,
  'admin-features': onAdminFeatures,
  'admin-user-plan': onAdminUserPlan,
  'sport-toggle': onSportToggle,
  'mybook-toggle': onMyBookToggle,
  'wallet-balance': onWalletBalance,
  'import-file': (el) => {
    const file = el.files && el.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => importData(String(reader.result));
    reader.readAsText(file);
  },
};

main.addEventListener('change', (e) => {
  const el = e.target;
  if (el.dataset.multiItem) {
    const k = el.dataset.multiItem;
    const boxes = [...main.querySelectorAll(`[data-multi-item="${k}"]`)];
    const checked = boxes.filter((b) => b.checked).map((b) => b.value);
    set(k, checked.length === boxes.length ? [] : checked.length ? checked : ['__none__']);
    const lab = main.querySelector(`[data-multi-label="${k}"]`);
    if (lab) lab.textContent = checked.length === boxes.length ? (k === 'om.families' || k === 'om.exchanges' || k === 'om.sports' ? 'Todos' : 'Todas') : !checked.length ? 'Ninguna' : `${checked.length} de ${boxes.length}`;
    if (k === 'om.bookies') state.om.myOnly = false;
    state.om.limit = 60;
    view?.refresh?.();
    return;
  }
  const fn = CHANGE[el.dataset.actChange];
  if (fn) fn(el);
});

main.addEventListener('submit', (e) => {
  const form = e.target.closest('form[data-form]');
  if (!form) return;
  e.preventDefault();
  if (form.dataset.form === 'bet') { submitBet(); return; }
  const fn = actions[`form:${form.dataset.form}`];
  if (fn) fn(form, e);
});

/* ------------------------------------------------------------ botones */

document.addEventListener('click', (e) => {
  // Cierra los desplegables de filtros al pulsar fuera.
  document.querySelectorAll('details.multi[open]').forEach((d) => { if (!d.contains(e.target)) d.open = false; });

  const setBtn = e.target.closest('[data-set]');
  if (setBtn) {
    const k = setBtn.dataset.set;
    let v = setBtn.dataset.v;
    if (NUMERIC_SET.has(k)) v = Number(v);
    set(k, v);
    if (k === 'settings.theme') applyTheme(true);
    if (k === 'settings.previewPlan') paintAccount();
    if (k === 'settings.provider') loadOdds({ force: true });
    if (k.startsWith('om.')) { state.om.limit = 60; state.om.open = null; state.om.check = null; }
    render();
    return;
  }
  // Menús de la cabecera y hojas del móvil: se cierran al elegir algo o al pulsar fuera.
  const inMenu = e.target.closest('.mh-panel a, .sheet a');
  if (inMenu) { closeMenus(); closeSheet(); }
  else if (!e.target.closest('.mh-group')) closeMenus();
  const btn = e.target.closest('[data-act]');
  if (!btn || btn.disabled) return;
  const name = btn.dataset.act;
  if (name === 'ext') { onExtLink(btn); return; }
  if (name === 'pwa-install') { promptInstall().then(() => render()); return; }
  if (name === 'pwa-update') { applyUpdate(); return; }
  if (name === 'pwa-dismiss') { set('settings.installDismissed', Date.now()); render(); return; }
  if (name === 'clear-examples') { clearExamples(); return; }
  const fn = actions[name];
  if (fn) fn(btn, e);
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') { closeMenus(); closeSheet(); }
  if (e.key === 'Escape') document.querySelectorAll('details.multi[open]').forEach((d) => { d.open = false; });
});

/* ------------------------------------------------------------ arranque */

function mountShell() {
  const mh = document.querySelector('[data-masthead]');
  if (mh) mh.innerHTML = mastheadHTML(logoMark(28));
  Object.assign(actions, NAV_ACTIONS);
  navHooks.crumb = crumbFor;
  navHooks.after = paintNav;
  document.querySelectorAll('[data-logo]').forEach((el) => { el.innerHTML = logoMark(el.dataset.logo === 'sm' ? 24 : 28); });
  document.querySelectorAll('[data-icon]').forEach((el) => { el.insertAdjacentHTML('afterbegin', icon(el.dataset.icon, 20)); });
  const dl = document.createElement('datalist');
  dl.id = 'bookie-list';
  dl.innerHTML = BOOKIES.map(([, name]) => `<option value="${esc(name)}"></option>`).join('');
  document.body.appendChild(dl);
}

async function waitForPlan(previous) {
  for (let i = 0; i < 6; i += 1) {
    await new Promise((ok) => setTimeout(ok, 2000));
    await refreshSession();
    if (session.user && session.user.plan !== previous) break;
  }
  render();
}

async function boot() {
  seedExamples();
  applyTheme();
  mountShell();
  initPwa();
  if (state.settings.provider === 'demo') Object.assign(odds, { events: O.demoEvents(Date.now()), updated: new Date().toISOString(), source: 'demo' });
  render();
  paintStatus();
  paintAccount();
  window.addEventListener('hashchange', () => { render(); window.scrollTo(0, 0); });
  setInterval(paintStatus, 30000);

  const cfg = await api.detect();
  if (cfg) {
    session.backend = true;
    session.config = cfg;
    session.user = cfg.user;
    if (session.user) await pullData();
    await loadContent();
  }
  session.ready = true;
  paintAccount();

  const params = new URLSearchParams(location.search);
  const pago = params.get('pago');
  if (pago) {
    history.replaceState(null, '', `${location.pathname}${location.hash}`);
    if (pago === 'ok') {
      toast('Pago recibido. Estamos activando tu plan…', 'good');
      waitForPlan(session.user?.plan);
    } else {
      toast('Pago cancelado: no se ha cobrado nada.');
    }
  }
  render();
  scheduleRefresh();
  await loadOdds();
}

boot();
