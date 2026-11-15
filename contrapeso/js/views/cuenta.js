// Cuenta: entrar, crear cuenta, recuperar la contraseña y gestionar la suscripción.

import {
  state, session, save, go, render, route, registerActions, pageHead, plan, plans, planName, paintAccount, api,
  pullData, loadContent, refreshSession, seg,
} from '../core.js';
import { fmt, esc, icon, toast } from '../util.js';
import { startCheckout, activeSub } from './planes.js';

const STATUS = {
  active: 'Activa', trialing: 'En periodo de prueba', past_due: 'Pago pendiente', canceled: 'Cancelada', unpaid: 'Sin pagar', incomplete: 'Pendiente de pago',
};

function authForms() {
  const tab = state.ui.accountTab || 'login';
  const tabs = [['login', 'Entrar'], ['register', 'Crear cuenta'], ['forgot', 'He olvidado la contraseña']];
  const forms = {
    login: `<form class="auth-form" data-form="login">
      <label class="field"><span class="field-label">Correo electrónico</span><span class="field-input"><input name="email" type="email" autocomplete="email" required></span></label>
      <label class="field"><span class="field-label">Contraseña</span><span class="field-input"><input name="password" type="password" autocomplete="current-password" required></span></label>
      <button class="btn btn-primary btn-block" type="submit">Entrar</button>
    </form>`,
    register: `<form class="auth-form" data-form="register">
      <label class="field"><span class="field-label">Nombre</span><span class="field-input"><input name="name" autocomplete="given-name"></span></label>
      <label class="field"><span class="field-label">Correo electrónico</span><span class="field-input"><input name="email" type="email" autocomplete="email" required></span></label>
      <label class="field"><span class="field-label">Contraseña</span><span class="field-input"><input name="password" type="password" autocomplete="new-password" minlength="8" required></span><span class="field-hint">Al menos 8 caracteres.</span></label>
      <label class="check"><input type="checkbox" name="adult" required><span>Tengo 18 años o más.</span></label>
      <label class="check"><input type="checkbox" name="terms" required><span>Acepto las <a href="#condiciones" target="_blank">condiciones</a> y la <a href="#privacidad" target="_blank">política de privacidad</a>.</span></label>
      <button class="btn btn-primary btn-block" type="submit">Crear cuenta gratis</button>
    </form>`,
    forgot: `<form class="auth-form" data-form="forgot">
      <p class="muted small">Te enviaremos un enlace para elegir una contraseña nueva.</p>
      <label class="field"><span class="field-label">Correo electrónico</span><span class="field-input"><input name="email" type="email" autocomplete="email" required></span></label>
      <button class="btn btn-primary btn-block" type="submit">Enviar enlace</button>
    </form>`,
  };
  return `<section class="panel auth">
    <nav class="tabs" aria-label="Acceso">${tabs.map(([k, t]) => `<button class="tab ${k === tab ? 'is-active' : ''}" data-act="account-tab" data-tab="${k}">${t}</button>`).join('')}</nav>
    ${state.ui.afterLogin?.plan ? `<p class="banner banner-demo">${icon('info', 16)}<span>Después de entrar irás al pago del plan ${esc(planName(state.ui.afterLogin.plan))}${state.ui.afterLogin.interval === 'year' ? ' (pago anual)' : ''}.</span></p>` : ''}
    ${forms[tab]}
  </section>`;
}

function subscriptionBox(u) {
  if (!activeSub()) return '';
  const end = u.currentPeriodEnd ? fmt.day(u.currentPeriodEnd) : '';
  if (u.cancelAtPeriodEnd) {
    return `<div class="sub-box is-canceling">
      <p>${icon('info', 15)} Tu suscripción está cancelada: mantienes el acceso${end ? ` hasta el ${esc(end)}` : ' hasta el final del periodo pagado'} y después vuelves al plan gratuito sin perder tus datos.</p>
      <button class="btn btn-primary btn-sm" data-act="billing-resume">Reactivar mi suscripción</button>
    </div>`;
  }
  if (state.ui.confirmCancel) {
    return `<div class="sub-box is-confirm">
      <p><b>¿Seguro que quieres cancelar?</b> No se te cobrará más. Mantienes el acceso${end ? ` hasta el ${esc(end)}` : ' hasta el final del periodo pagado'} y puedes reactivarla antes de esa fecha.</p>
      <div class="actions"><button class="btn btn-danger btn-sm" data-act="billing-cancel-confirm">Sí, cancelar la suscripción</button><button class="btn btn-sm" data-act="billing-cancel-no">No, seguir con mi plan</button></div>
    </div>`;
  }
  return '<button class="btn btn-ghost btn-sm" data-act="billing-cancel">Cancelar la suscripción</button>';
}

function accountPanel() {
  const u = session.user;
  const p = plans()[plan()];
  const status = u.planStatus ? STATUS[u.planStatus] || u.planStatus : null;
  const paid = activeSub();
  const price = paid ? (u.planInterval === 'year' && Number(p.priceYear) > 0 ? `${fmt.eur(p.priceYear)} al año` : `${fmt.eur(p.price)} al mes`) : '';
  return `<div class="grid-2">
    <section class="panel">
      <div class="panel-head"><h2>${icon('shield', 16)} Tu plan</h2></div>
      <div class="plan-summary"><b>${esc(p.name)}</b>${status ? `<span class="pill ${u.planStatus === 'active' || u.planStatus === 'trialing' ? 'pill-done' : 'pill-skip'}">${esc(status)}</span>` : ''}</div>
      ${paid ? `<p class="muted small">Pago ${u.planInterval === 'year' ? 'anual' : 'mensual'}: ${esc(price)}.</p>` : ''}
      ${u.currentPeriodEnd && !u.cancelAtPeriodEnd ? `<p class="muted small">${u.planStatus === 'trialing' ? 'La prueba gratis termina y se hace el primer cobro el' : 'Se renueva el'} ${esc(fmt.day(u.currentPeriodEnd))}.</p>` : ''}
      ${u.planStatus === 'past_due' ? '<p class="small warn">No se ha podido cobrar la última cuota. Actualiza tu tarjeta en «Gestionar pago» para no perder el acceso.</p>' : ''}
      <div class="actions">
        <a class="btn btn-primary" href="#planes">${paid ? 'Cambiar de plan' : 'Ver planes'}</a>
        ${u.hasBilling ? `<button class="btn" data-act="billing-portal">${icon('doc', 15)} Gestionar pago y facturas</button>` : ''}
      </div>
      ${subscriptionBox(u)}
      ${u.contract ? `<p class="small">${icon('check', 14)} Contrato del Método firmado el ${esc(fmt.day(u.contract.signedAt))}. <a href="#contrato" data-act="open-contract" data-id="${esc(u.contract.id)}">Ver copia</a></p>` : ''}
    </section>
    <section class="panel">
      <div class="panel-head"><h2>${icon('user', 16)} Tus datos</h2></div>
      <form class="auth-form" data-form="profile">
        <label class="field"><span class="field-label">Nombre</span><span class="field-input"><input name="name" value="${esc(u.name || '')}" autocomplete="name"></span></label>
        <label class="field"><span class="field-label">Correo electrónico</span><span class="field-input"><input value="${esc(u.email)}" disabled></span></label>
        <button class="btn" type="submit">Guardar</button>
      </form>
      <p class="muted small">Tus bonos y beneficios se guardan en tu cuenta y los ves en cualquier dispositivo.</p>
      <button class="btn btn-ghost" data-act="logout">Cerrar sesión</button>
    </section>
  </div>
  <div class="grid-2">
    <section class="panel">
      <div class="panel-head"><h2>Cambiar la contraseña</h2></div>
      <form class="auth-form" data-form="password">
        <label class="field"><span class="field-label">Contraseña actual</span><span class="field-input"><input name="current" type="password" autocomplete="current-password" required></span></label>
        <label class="field"><span class="field-label">Contraseña nueva</span><span class="field-input"><input name="next" type="password" autocomplete="new-password" minlength="8" required></span></label>
        <button class="btn" type="submit">Cambiar contraseña</button>
      </form>
    </section>
    <section class="panel danger-zone">
      <div class="panel-head"><h2>Borrar la cuenta</h2></div>
      <p class="muted small">Se borran tu cuenta y tus datos. Si tienes una suscripción activa, cancélala antes. Los contratos firmados se conservan el tiempo que exige la ley.</p>
      <form class="auth-form" data-form="delete">
        <label class="field"><span class="field-label">Escribe tu contraseña para confirmar</span><span class="field-input"><input name="password" type="password" autocomplete="current-password" required></span></label>
        <button class="btn btn-danger" type="submit">${icon('trash', 15)} Borrar mi cuenta</button>
      </form>
    </section>
  </div>`;
}

function localPanel() {
  return `<section class="panel">
    <div class="panel-head"><h2>${icon('eye', 16)} Vista previa sin servidor</h2></div>
    <p>Aquí no hay cuentas: todo se guarda en este navegador. Cuando publiques la web con el servidor, cada persona tendrá su cuenta, pagará su plan con Stripe y verá sus datos en cualquier dispositivo.</p>
    <div class="field"><span class="field-label">Ver la web con el plan</span>${seg('settings.previewPlan', [['free', plans().free.name], ['bienvenida', plans().bienvenida.name], ['recurrentes', plans().recurrentes.name], ['metodo', plans().metodo.name]])}</div>
  </section>`;
}

function renderCuenta() {
  if (!session.backend) return `${pageHead('Cuenta', 'Tu acceso, tu plan y tus datos.')}${localPanel()}`;
  if (!session.user) return `${pageHead('Cuenta', 'Entra o crea tu cuenta gratis para guardar tus bonos y beneficios.')}<div class="auth-wrap">${authForms()}</div>`;
  return `${pageHead('Cuenta', esc(session.user.email))}${accountPanel()}`;
}

function renderReset() {
  return `${pageHead('Nueva contraseña', 'Elige la contraseña que usarás a partir de ahora.')}
  <div class="auth-wrap"><section class="panel auth">
    <form class="auth-form" data-form="reset">
      <label class="field"><span class="field-label">Contraseña nueva</span><span class="field-input"><input name="password" type="password" autocomplete="new-password" minlength="8" required></span></label>
      <button class="btn btn-primary btn-block" type="submit">Guardar y entrar</button>
    </form>
  </section></div>`;
}

route('cuenta', { render: renderCuenta, nav: 'cuenta' });
route('restablecer', { render: renderReset, nav: 'cuenta' });

/* ------------------------------------------------------------ invitación de administrador */

// El enlace es /?inv=<código>#invitacion. Si aún no has entrado, el código se guarda
// y se aplica solo al entrar o crear la cuenta.
const inviteToken = () => new URLSearchParams(location.search).get('inv') || state.ui.afterLogin?.invite || '';

function renderInvite() {
  const head = pageHead('Invitación de administrador', 'Con ella puedes cambiar planes, precios, textos, guías, promociones y usuarios de la web.');
  const card = (body) => `${head}<section class="card invite-card">${body}</section>`;
  if (!session.backend) return card('<p>Las invitaciones necesitan el servidor de Contrapeso en marcha. Abre la web desde él (por ejemplo, http://localhost:8080).</p>');
  const token = inviteToken();
  if (session.user?.role === 'admin') {
    return card(`<p>${icon('check', 16)} Tu cuenta <b>${esc(session.user.email)}</b> ya es administradora.</p><a class="btn btn-primary" href="#admin">Ir a Administración</a>`);
  }
  if (!token) return card('<p>Falta el código de la invitación. Abre el enlace completo que te pasaron o pide otro.</p>');
  if (!session.user) {
    return card(`<p>Te han invitado a administrar la web. Entra con tu cuenta o créala: la invitación se aplica sola al terminar.</p>
      <button class="btn btn-primary" data-act="invite-login">Entrar o crear cuenta</button>`);
  }
  return card(`<p>Vas a convertir tu cuenta <b>${esc(session.user.email)}</b> en administradora.</p>
    <button class="btn btn-primary" data-act="invite-accept">Aceptar invitación</button>`);
}

async function acceptInvite(token) {
  const { user } = await api.acceptInvite(token);
  session.user = user;
  if (state.ui.afterLogin?.invite) { state.ui.afterLogin = null; save(); }
  history.replaceState(null, '', `${location.pathname}#admin`);
  paintAccount();
  toast('Ya eres administrador', 'good');
  go('admin');
}

route('invitacion', { render: renderInvite, nav: 'cuenta' });

/* ------------------------------------------------------------ acciones */

async function afterAuth(user) {
  session.user = user;
  await pullData();
  await refreshSession();
  paintAccount();
  const pending = state.ui.afterLogin;
  if (pending?.invite) {
    try { await acceptInvite(pending.invite); return; } catch (e) { toast(e.message, 'warn'); }
  }
  state.ui.afterLogin = null;
  save();
  if (pending?.plan) {
    if (pending.plan === 'metodo') { go('metodo'); return; }
    try {
      if (await startCheckout(pending.plan, pending.interval === 'year' ? 'year' : 'month') === 'redirect') return;
    } catch (e) { toast(e.message, 'warn'); }
  }
  go('inicio');
}

const val = (form, name) => form.elements[name]?.value ?? '';

async function busy(form, fn) {
  const btn = form.querySelector('[type="submit"]');
  if (btn) btn.disabled = true;
  try { await fn(); } catch (e) { toast(e.message, 'warn'); } finally { if (btn) btn.disabled = false; }
}

registerActions({
  'account-tab': (b) => { state.ui.accountTab = b.dataset.tab; save(); render(); },
  'invite-login': () => {
    state.ui.afterLogin = { invite: inviteToken() };
    save();
    go('cuenta');
  },
  'invite-accept': async (b) => {
    b.disabled = true;
    try { await acceptInvite(inviteToken()); } catch (e) { toast(e.message, 'warn'); b.disabled = false; }
  },
  'form:login': (form) => busy(form, async () => {
    const { user } = await api.login({ email: val(form, 'email'), password: val(form, 'password') });
    toast('Has entrado', 'good');
    await afterAuth(user);
  }),
  'form:register': (form) => busy(form, async () => {
    const { user } = await api.register({
      name: val(form, 'name'), email: val(form, 'email'), password: val(form, 'password'), adult: form.elements.adult.checked, terms: form.elements.terms.checked,
    });
    toast('Cuenta creada. Empieza por la guía.', 'good');
    await afterAuth(user);
  }),
  'form:forgot': (form) => busy(form, async () => {
    await api.forgot(val(form, 'email'));
    toast('Si hay una cuenta con ese correo, te hemos enviado un enlace.', 'good');
  }),
  'form:reset': (form) => busy(form, async () => {
    const token = new URLSearchParams(location.search).get('token');
    if (!token) throw new Error('Falta el enlace del correo. Pide otro.');
    const { user } = await api.reset(token, val(form, 'password'));
    history.replaceState(null, '', `${location.pathname}#inicio`);
    toast('Contraseña cambiada', 'good');
    await afterAuth(user);
  }),
  'form:profile': (form) => busy(form, async () => {
    const { user } = await api.updateMe({ name: val(form, 'name') });
    session.user = user;
    paintAccount();
    toast('Datos guardados', 'good');
  }),
  'form:password': (form) => busy(form, async () => {
    await api.changePassword(val(form, 'current'), val(form, 'next'));
    form.reset();
    toast('Contraseña cambiada', 'good');
  }),
  'form:delete': (form) => busy(form, async () => {
    await api.deleteMe(val(form, 'password'));
    session.user = null;
    session.content = null;
    toast('Cuenta borrada');
    paintAccount();
    go('inicio');
  }),
  logout: async () => {
    try { await api.logout(); } catch { /* ya no había sesión */ }
    session.user = null;
    await loadContent();
    await refreshSession();
    toast('Has cerrado sesión');
    go('inicio');
  },
  'billing-cancel': () => { state.ui.confirmCancel = true; save(); render(); },
  'billing-cancel-no': () => { state.ui.confirmCancel = false; save(); render(); },
  'billing-cancel-confirm': async (b) => {
    b.disabled = true;
    try {
      await api.cancelSubscription();
      state.ui.confirmCancel = false;
      save();
      await refreshSession();
      toast('Suscripción cancelada. Mantienes el acceso hasta el final del periodo pagado.', 'good');
      render();
    } catch (e) {
      toast(e.message, 'warn');
      b.disabled = false;
    }
  },
  'billing-resume': async (b) => {
    b.disabled = true;
    try {
      await api.resumeSubscription();
      await refreshSession();
      toast('Suscripción reactivada. Todo sigue como antes.', 'good');
      render();
    } catch (e) {
      toast(e.message, 'warn');
      b.disabled = false;
    }
  },
  'billing-portal': async (b) => {
    b.disabled = true;
    try {
      const { url } = await api.portal();
      window.location.href = url;
    } catch (e) {
      toast(e.message, 'warn');
      b.disabled = false;
    }
  },
});
