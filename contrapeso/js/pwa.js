// App instalable: registra el service worker, guarda el aviso de instalación del
// navegador y explica cómo instalarla en iPhone, donde no hay botón.

import { toast, icon } from './util.js';

const pwa = {
  prompt: null, // evento beforeinstallprompt (Android y escritorio con Chrome/Edge)
  waiting: null, // service worker nuevo esperando para activarse
  listeners: new Set(),
};

const notify = () => pwa.listeners.forEach((fn) => { try { fn(); } catch { /* vista cerrada */ } });
export const onPwaChange = (fn) => pwa.listeners.add(fn);

/** ¿Ya se abre como app instalada? */
export const isInstalled = () => window.matchMedia?.('(display-mode: standalone)').matches || window.navigator.standalone === true;
export const isIos = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
export const canPrompt = () => !!pwa.prompt;
export const updateReady = () => !!pwa.waiting;

/** Dentro de un iframe (vista previa de claude.ai) no se puede instalar ni registrar nada. */
const embedded = () => { try { return window.self !== window.top; } catch { return true; } };
const secure = () => location.protocol === 'https:' || ['localhost', '127.0.0.1'].includes(location.hostname);

function showUpdateBar() {
  const bar = document.getElementById('update-bar');
  if (bar) bar.hidden = false;
}

export function initPwa() {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    pwa.prompt = e;
    notify();
  });
  window.addEventListener('appinstalled', () => {
    pwa.prompt = null;
    toast('Contrapeso instalada. Ya la tienes en tu pantalla de inicio.', 'good');
    notify();
  });
  window.addEventListener('online', () => { document.documentElement.classList.remove('is-offline'); notify(); });
  window.addEventListener('offline', () => { document.documentElement.classList.add('is-offline'); toast('Sin conexión: ves lo último que se guardó.', 'warn'); notify(); });
  if (!navigator.onLine) document.documentElement.classList.add('is-offline');

  if (!('serviceWorker' in navigator) || embedded() || !secure()) return;
  window.addEventListener('load', async () => {
    try {
      const reg = await navigator.serviceWorker.register('sw.js');
      const track = (w) => {
        if (!w) return;
        w.addEventListener('statechange', () => {
          if (w.state === 'installed' && navigator.serviceWorker.controller) { pwa.waiting = w; notify(); showUpdateBar(); }
        });
      };
      if (reg.waiting && navigator.serviceWorker.controller) { pwa.waiting = reg.waiting; notify(); showUpdateBar(); }
      reg.addEventListener('updatefound', () => track(reg.installing));
      // Comprueba si hay versión nueva cada hora mientras la app está abierta.
      setInterval(() => reg.update().catch(() => {}), 3600000);
    } catch { /* sin service worker: la web funciona igual, solo sin modo sin conexión */ }
  });
  let reloading = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (reloading) return;
    reloading = true;
    location.reload();
  });
}

/** Activa la versión nueva (recarga la página). */
export function applyUpdate() {
  if (pwa.waiting) pwa.waiting.postMessage('skipWaiting');
  else location.reload();
}

/** Abre el aviso de instalación del navegador. Devuelve true si se instaló. */
export async function promptInstall() {
  if (!pwa.prompt) return false;
  const e = pwa.prompt;
  pwa.prompt = null;
  e.prompt();
  const { outcome } = await e.userChoice.catch(() => ({ outcome: 'dismissed' }));
  notify();
  return outcome === 'accepted';
}

/** Bloque «Instala la app» con lo que toque en cada móvil. compact: aviso pequeño para el inicio. */
export function installCard({ compact = false } = {}) {
  if (isInstalled()) {
    return compact ? '' : `<div class="install-card is-done">${icon('check', 18)}<div><b>Ya usas Contrapeso como app.</b><p class="muted small">Se abre desde el icono de tu pantalla de inicio y funciona sin conexión con lo último guardado.</p></div></div>`;
  }
  if (embedded()) {
    return compact ? '' : `<div class="install-card">${icon('info', 18)}<div><b>Instálala desde tu dominio.</b><p class="muted small">En esta vista previa no se puede instalar. Cuando la web esté publicada, ábrela en el móvil y aquí saldrá el botón.</p></div></div>`;
  }
  const action = pwa.prompt
    ? `<button class="btn btn-primary btn-sm" data-act="pwa-install">${icon('download', 15)} Instalar la app</button>`
    : isIos()
      ? '<p class="small install-steps">En el iPhone: pulsa <b>Compartir</b> en Safari y después <b>Añadir a pantalla de inicio</b>.</p>'
      : '<p class="small install-steps">Abre el menú del navegador (⋮) y elige <b>Instalar app</b> o <b>Añadir a pantalla de inicio</b>.</p>';
  return `<div class="install-card ${compact ? 'is-compact' : ''}">
    <img src="assets/icons/icon-192.png" alt="" width="40" height="40">
    <div><b>Llévala en el móvil como una app</b>
      ${compact ? '' : '<p class="muted small">Icono en tu pantalla de inicio, se abre a pantalla completa, carga al instante y funciona sin conexión con lo último guardado.</p>'}
      ${action}
    </div>
    ${compact ? `<button class="btn btn-ghost btn-icon" data-act="pwa-dismiss" aria-label="Ahora no">${icon('x', 16)}</button>` : ''}
  </div>`;
}
