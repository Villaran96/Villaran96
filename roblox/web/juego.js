// Une todo: estados, carrera, taller, túnel y resultado.
import * as T from './lib/three.module.min.js';
import * as F from './fisica.js';
import { crearPista } from './pista.js';
import { crearMundo } from './mundo.js';
import { crearCorredor, crearFantasma, autopiloto } from './conducir.js';
import { cargarModelos, crearCoche } from './modelos.js';
import { crearTaller } from './taller.js';
import { HUECOS, ZONAS, CORTO, SECTORES } from './textos.js';
import * as S from './sonido.js';

const $ = id => document.getElementById(id), num = (x, d = 1) => x.toFixed(d).replace('.', ','), lim = (x, a, b) => Math.min(b, Math.max(a, x));
const signo = (x, d = 1) => (x > 0 ? '+' : x < 0 ? '−' : '') + num(Math.abs(x), d);
const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- lo guardado ---------- */
const CLAVE = 'ebc-1';
let g = { ficha: null, color: '#f2541b', mejor: null, tiempos: null, intro: false, mudo: false };
const EQUILIBRIO = 2; // subirlo cuando cambien los datos: los tiempos viejos dejan de ser comparables
const guardar = () => { try { localStorage.setItem(CLAVE, JSON.stringify(g)); } catch { /* sin almacenamiento se juega igual */ } };
function recuperar() {
  try { Object.assign(g, JSON.parse(localStorage.getItem(CLAVE)) ?? {}); } catch { /* nada guardado */ }
  const f = g.ficha, vale = f && f.version === F.D.version && F.D.huecos.every(h => F.pieza(h.id, f.piezas?.[h.id]?.pieza)) && Number.isFinite(f.aleron);
  if (!vale) { g.ficha = F.fichaNueva({ bujias: 'rota' }); g.mejor = g.tiempos = null; g.intro = false; }
  if (g.equilibrio !== EQUILIBRIO) { g.mejor = g.tiempos = null; g.equilibrio = EQUILIBRIO; }
}

/* ---------- arranque ---------- */
const lienzo = $('c'), rend = new T.WebGLRenderer({ canvas: lienzo, antialias: true, powerPreference: 'high-performance' });
let calidad = Math.min(devicePixelRatio, 1.75); rend.setPixelRatio(calidad); rend.shadowMap.enabled = true; rend.shadowMap.type = T.PCFSoftShadowMap; rend.toneMapping = T.ACESFilmicToneMapping; rend.toneMappingExposure = 1.05;
const cam = new T.PerspectiveCamera(60, 1, .2, 1800);
let pista, mundo, yo, rivales = [], taller, polvo, modo = 'carga', k = null, zona = 'motor', elegido = 'bujias', historial = [], anterior = null, comparada = null;

const espera = f => fetch(f).then(r => { if (!r.ok) throw new Error(f); return r.json(); });
(async () => {
  F.cargar(await espera('datos/modelo.json'));
  await cargarModelos(x => { $('cargab').style.width = x * 100 + '%'; });
  await Promise.race([document.fonts?.load('700 84px Saira'), new Promise(r => setTimeout(r, 1500))]).catch(() => {});
  recuperar(); S.silenciar(g.mudo); pista = crearPista(); mundo = crearMundo(pista); taller = crearTaller(rend, lienzo); taller.alTocar = h => { avisoTaller = ''; elegir(h); };
  const [b1, b2] = pista.inicioSector.slice(1).map(x => x / pista.largo * 100); $('via').style.background = `linear-gradient(90deg,#b0743c ${b1}%,#6b4425 ${b1}% ${b2}%,#97897f ${b2}%)`;
  yo = crearCoche({ color: g.color }); yo.poner(g.ficha); mundo.escena.add(yo.g); mundo.escena.environment = taller.escena.environment; mundo.escena.environmentIntensity = .3; taller.coche.pintar(g.color); taller.poner(g.ficha);
  polvo = crearPolvo(); medir(); addEventListener('resize', medir); $('carga').hidden = true; $('barra').hidden = $('son').hidden = false; pintarSon();
  ir('pista'); requestAnimationFrame(bucle);
})().catch(e => { console.error(e); $('cargat').textContent = 'No se ha podido cargar el juego. Recarga la página para intentarlo otra vez.'; });

function medir() {
  const w = innerWidth, h = innerHeight; rend.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix();
  const v = w < h; taller?.medida(w, h, v ? [0, h * .54] : [Math.min(410, w * .46), 0]); if (modo === 'taller' || modo === 'tunel') curva();
}

/* ---------- pantallas ---------- */
function ir(m) {
  modo = m; S.callar(); const enTaller = m === 'taller' || m === 'tunel'; taller.activo = enTaller;
  $('portada').hidden = m !== 'pista'; $('hud').hidden = m !== 'carrera'; $('panel').hidden = $('flot').hidden = !enTaller; $('caja').hidden = m !== 'fin'; $('barra').hidden = m === 'carrera' || m === 'fin';
  for (const b of $('barra').children) b.setAttribute('aria-current', b.dataset.m === m);
  if (m === 'pista') { k = crearCorredor(pista, g.ficha.piezas.bujias.pieza === 'rota' ? F.con(g.ficha, 'bujias', 'serie') : g.ficha, pista.inicioSector[2] + 20, 12); quitarRivales(); $('marca').textContent = g.mejor ? `Tu mejor subida: ${num(g.mejor, 2)} s` : ''; camPos = null; }
  if (enTaller) { taller.coche.metaCapo = 0; if (m === 'tunel') { zona = 'aire'; if (!ZONAS.aire.includes(elegido)) elegido = 'aleron'; avisoTaller = ''; taller.est.viento = taller.est.viento || 28; } else if (zona === 'aire') { zona = 'motor'; elegido = 'ciguenal'; } abrirTaller(); }
}
for (const b of $('barra').children) b.onclick = () => { S.encender(); S.toque(); if (b.dataset.m === 'pista' || modo !== b.dataset.m) ir(b.dataset.m); };
$('correr').onclick = () => { S.encender(); salir(); }; $('cresta').onclick = () => { S.encender(); salir(true); };
const pintarSon = () => { $('ondas').setAttribute('d', g.mudo ? 'M17 9.5l5 5M22 9.5l-5 5' : 'M16.5 8.5a5 5 0 0 1 0 7M19 6a9 9 0 0 1 0 12'); $('son').setAttribute('aria-pressed', !g.mudo); };
$('son').onclick = () => { S.encender(); g.mudo = !g.mudo; S.silenciar(g.mudo); pintarSon(); guardar(); };

/* ---------- mandos ---------- */
const tecla = {}, MAPA = { ArrowLeft: 'izq', a: 'izq', ArrowRight: 'der', d: 'der', ArrowUp: 'gas', w: 'gas', ArrowDown: 'freno', s: 'freno', ' ': 'freno' };
addEventListener('keydown', e => { const t = MAPA[e.key] ?? MAPA[e.key.toLowerCase()]; if (modo === 'carrera') { if (t) { tecla[t] = true; e.preventDefault(); } if (e.key.toLowerCase() === 'r') recolocar(); if (e.key === 'Escape') ir('pista'); } });
addEventListener('keyup', e => { const t = MAPA[e.key] ?? MAPA[e.key.toLowerCase()]; if (t) tecla[t] = false; });
addEventListener('blur', () => { for (const t in tecla) tecla[t] = false; });
for (const b of document.querySelectorAll('[data-t]')) { const p = v => e => { e.preventDefault(); tecla[b.dataset.t] = v; b.classList.toggle('on', v); }; b.addEventListener('pointerdown', e => { b.setPointerCapture(e.pointerId); p(true)(e); }); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(n, p(false)); b.addEventListener('contextmenu', e => e.preventDefault()); }
$('recol').onclick = recolocar; $('salir').onclick = () => { S.toque(); ir('pista'); };

/* ---------- carrera ---------- */
let cuenta = 0, practica = false, hitos = 0, avisoT = 0, multa = 0, posicion = 1, acaba = 0;
const PARRILLA = [
  { nombre: 'Nieves', color: 0x1c8fd6, d: 1.3, piloto: { curva: .80, freno: .62, traccion: .9, gas: .88 }, ch: { neumaticos: 'tacos' } },
  { nombre: 'Bruno', color: 0xf7b818, d: -4.1, piloto: { curva: .85, freno: .7, traccion: .9, gas: .94 }, ch: { ciguenal: 'largo' } },
  { nombre: 'Vega', color: 0xe9dcc0, d: 3.9, piloto: { curva: .92, freno: .85, traccion: .91, gas: 1 }, ch: { pistones: 'alta', bajos: 'planos', final: 'corto' } },
];
const quitarRivales = () => { for (const r of rivales) mundo.escena.remove(r.coche.g); rivales = []; };
function ponerRivales() {
  quitarRivales();
  for (const p of PARRILLA) { const f = F.fichaNueva(p.ch), r = F.recorrer(F.aCoche(f), pista.ruta, p.piloto); p.coche ??= crearCoche({ color: p.color }); p.coche.poner(f); rivales.push({ ...p, fan: crearFantasma(r.tiempos, p.d) }); }
  if (g.tiempos) { fantasmaMio ??= crearCoche({ color: 0xffffff, fantasma: true }); fantasmaMio.poner(g.fichaMejor ?? g.ficha); rivales.push({ nombre: 'Tu fantasma', color: 0xffffff, coche: fantasmaMio, fan: crearFantasma(g.tiempos, -1), mio: true }); }
  for (const r of rivales) mundo.escena.add(r.coche.g);
}
let fantasmaMio;
function salir(cresta = false) {
  practica = cresta; if (cresta && g.ficha.piezas.bujias.pieza === 'rota') { g.ficha = F.con(g.ficha, 'bujias', 'serie'); taller.poner(g.ficha); }
  k = crearCorredor(pista, g.ficha, cresta ? pista.inicioSector[2] - 8 : 2, cresta ? 14 : 0); yo.poner(g.ficha); if (cresta) quitarRivales(); else ponerRivales();
  cuenta = cresta ? 0 : 3; hitos = cresta ? 2 : 0; multa = 0; acaba = 0; posicion = 1; for (const t in tecla) tecla[t] = false; ir('carrera'); camPos = null;
  $('via').innerHTML = rivales.map(r => `<i style="background:#${r.color.toString(16).padStart(6, '0')}"></i>`).join('') + '<i class="yo"></i>'; avisar(cresta ? 'La Cresta' : '', 1.4); ultimaCuenta = 4;
}
let ultimaCuenta = 4;
const avisar = (t, s) => { $('aviso').textContent = t; avisoT = s; };
function recolocar() { if (modo !== 'carrera' || cuenta > 0 || !k || k.fin) return; k.d = -1; k.psi = 0; k.e.v = Math.min(k.e.v, 4); k.t += 2; k.tiempos[pista.indice(k.s)] += 2; multa++; avisar('+2 s', 1); }
function remolcar() { let s = k.s; while (pista.tramos[pista.indice(s)].pendiente > .15 && s < pista.largo - 30) s += 2; k.t += 8; for (let i = pista.indice(k.s); i < pista.indice(s); i++) k.tiempos[i] += 8 / Math.max(1, pista.indice(s) - pista.indice(k.s)); k.s = s + 4; k.d = 0; k.psi = 0; k.e.v = 5; k.parado = 0; multa += 2; avisar('Remolque: +8 s', 1.5); }

function pasoCarrera(dt) {
  if (cuenta > 0) {
    cuenta -= dt * 1.15; const n = Math.ceil(cuenta); if (n !== ultimaCuenta) { ultimaCuenta = n; S.pitido(n <= 0); avisar(n > 0 ? String(n) : '¡Ya!', 1); }
    k.gas = tecla.gas ? 1 : 0; S.motor(900 + k.gas * 2600, k.gas, sonidoCoche()); return;
  }
  const man = k.fin ? { volante: autopiloto(pista, k).volante, gas: 0, freno: .5 } : prueba ? prueba() : { volante: (tecla.izq ? 1 : 0) - (tecla.der ? 1 : 0), gas: tecla.gas ? 1 : 0, freno: tecla.freno ? 1 : 0 };
  for (let r = dt; r > 1e-5; r -= 1 / 90) k.paso(man, Math.min(r, 1 / 90));
  S.motor(k.rpm(), k.gas, sonidoCoche()); S.rodar(k.e.v, k.patina, k.terreno);
  const sec = pista.inicioSector.filter(s => k.s >= s).length; if (sec > hitos && !k.fin) { hitos = sec; if (sec > 1) { S.hito(); avisar(['', 'El Barrizal', 'La Cresta'][sec - 1], 1.4); } }
  if (k.parado > 1.6 && !k.fin) {
    if (g.ficha.piezas.bujias.pieza === 'rota') { S.callar(); tarjetaAveria(); return; }
    remolcar();
  }
  posicion = 1 + rivales.filter(r => !r.mio && (k.fin ? r.fan.total < k.t : r.fan.s(k.t) > k.s)).length;
  if (k.fin) { acaba += dt; if (!hechos) { hechos = true; S.hito(); avisar(practica ? 'Meta' : posicion === 1 ? '¡Primero!' : `${posicion}.º`, 2); } if (acaba > 1.8) { hechos = false; resultado(); } }
}
let hechos = false, prueba = null;
const sonidoCoche = () => { const p = g.ficha.piezas; return { grave: p.escape.pieza === 'par' ? 1 : p.escape.pieza === 'libre' ? -.8 : 0, picado: F.picado(k.c, k.e.temp), rota: p.bujias.pieza === 'rota' }; };

/* ---------- imagen de la carrera ---------- */
const v1 = new T.Vector3(), v2 = new T.Vector3(); let camPos = null, tiembla = 0, reloj = 0;
function colocar(coche, s, d, psi, extra, dt) {
  const [x, y, z] = pista.punto(s, d), fuera = Math.max(0, Math.abs(d) - 5.3), a = pista.rumbo(s) + psi; coche.g.position.set(x, y - fuera * .35 + .03, z);
  coche.g.rotation.order = 'YXZ'; coche.g.rotation.y = a; coche.g.rotation.x = -Math.atan(pista.pendiente(s)); coche.g.rotation.z = fuera ? -Math.sign(d) * .3 * Math.min(1, fuera) : 0; coche.paso(dt, reloj, extra);
}
function verCarrera(dt) {
  const v = k.e.v, b = k.f?.aero.balance ?? 1, bache = F.D.terrenos[k.terreno ?? 'tierra'].bache, bote = Math.min(1, v / 14) * bache * .012 * Math.sin(k.s * 2.3) * (quieto ? 0 : 1);
  const derrape = k.psi + k.curva * Math.min(2.2, v * .12) * (1 + Math.max(0, b - 1) * 3) * .55;
  const aceler = k.f ? ((k.gas ? Math.min(k.f.motor, k.f.traccion) : 0) - k.f.resistencia * 0) / k.c.masa : 0;
  colocar(yo, k.s, k.d, derrape, { vel: k.atras ? -3 : v, volante: k.volante, morro: -.011 * aceler + (tecla.freno && modo === 'carrera' ? .03 : 0) + bote, balanceo: -k.curva * v * v * .008 * (1 + k.c.suspension * .04), hunde: bote * 2 }, dt);
  const t = modo === 'carrera' ? (cuenta > 0 ? 0 : k.t - multa * 0) : 0;
  for (const r of rivales) { const s = Math.max(3, r.fan.s(t)), s0 = r.s0 ?? s, vel = Math.min(45, Math.max(0, s - s0) / Math.max(dt, .001)); r.s0 = s; colocar(r.coche, Math.min(s + (t ? 0 : 0), pista.largo + 25), r.d ?? r.fan.d, 0, { vel, volante: pista.kappa(s + 4) * 6, balanceo: -pista.kappa(s) * vel * vel * .006 }, dt); if (!r.mio) r.coche.g.visible = true; }
  // cámara: detrás, siguiendo más a la carretera que al coche
  const alto = innerWidth < innerHeight, lejos = alto ? 8.4 : 6.6, a = pista.rumbo(k.s) + k.psi * .55, p = yo.g.position;
  v1.set(p.x - Math.sin(a) * lejos, p.y + 2.5 + (alto ? .8 : 0), p.z - Math.cos(a) * lejos); if (modo === 'pista') { const q = reloj * .1; v1.set(p.x + Math.sin(a + 2.5 + Math.sin(q) * .6) * 7.5, p.y + 1.7, p.z + Math.cos(a + 2.5 + Math.sin(q) * .6) * 7.5); }
  v1.y = Math.max(v1.y, mundo.alturaEn(v1.x, v1.z) + 1.6, pista.altura(Math.max(0, k.s - lejos)) + 1.9);
  if (!camPos) camPos = v1.clone(); else camPos.lerp(v1, 1 - Math.exp(-dt * (6 + v * .12)));
  tiembla = quieto ? 0 : Math.min(1, v / 40) * bache * .03; cam.position.copy(camPos); cam.position.y += Math.sin(reloj * 31) * tiembla;
  v2.set(p.x + Math.sin(a) * 5, p.y + 1.1, p.z + Math.cos(a) * 5); if (modo === 'pista') v2.set(p.x, p.y + .4, p.z); cam.lookAt(v2);
  const fov = (alto ? 70 : 58) + Math.min(16, v * .42); if (Math.abs(cam.fov - fov) > .05) { cam.fov += (fov - cam.fov) * Math.min(1, dt * 3); cam.updateProjectionMatrix(); }
  mundo.seguir(p.x, p.y, p.z); polvo.paso(dt, v); rend.render(mundo.escena, cam);
}
function crearPolvo() {
  const N = 160, pos = new Float32Array(N * 3).fill(-999), col = new Float32Array(N * 4), vel = Array.from({ length: N }, () => [0, 0, 0, 0]), geo = new T.BufferGeometry(); geo.setAttribute('position', new T.BufferAttribute(pos, 3)); geo.setAttribute('color', new T.BufferAttribute(col, 4));
  const c = document.createElement('canvas'); c.width = c.height = 32; const q = c.getContext('2d'), r = q.createRadialGradient(16, 16, 0, 16, 16, 16); r.addColorStop(0, '#fff'); r.addColorStop(1, '#fff0'); q.fillStyle = r; q.fillRect(0, 0, 32, 32);
  const p = new T.Points(geo, new T.PointsMaterial({ size: 1.1, map: new T.CanvasTexture(c), vertexColors: true, transparent: true, depthWrite: false })); p.frustumCulled = false; mundo.escena.add(p);
  const COL = { tierra: [.62, .42, .24], grava: [.6, .56, .5], barro: [.22, .13, .07], roca: [.6, .55, .5] }; let i = 0, resto = 0;
  return { paso(dt, v) {
    resto += dt * Math.min(70, v * (k.patina ? 5 : 1.6)) * (k.terreno === 'roca' ? .35 : 1);
    while (resto > 1) { resto--; const l = Math.random() < .5 ? -.75 : .75, a = yo.g.rotation.y, o = yo.g.position; i = (i + 1) % N; pos.set([o.x + Math.cos(a) * l - Math.sin(a) * 1.3, o.y + .2, o.z - Math.sin(a) * l - Math.cos(a) * 1.3], i * 3); const b = k.terreno === 'barro' ? 3 : 1; vel[i] = [(Math.random() - .5) * 2 - Math.sin(a) * v * .12, 1 + Math.random() * b, (Math.random() - .5) * 2 - Math.cos(a) * v * .12, 1]; col.set([...COL[k.terreno ?? 'tierra'], .5], i * 4); }
    for (let j = 0; j < N; j++) if (vel[j][3] > 0) { const w = vel[j]; w[3] -= dt * 1.1; w[1] -= dt * 2.4; pos[j * 3] += w[0] * dt; pos[j * 3 + 1] += w[1] * dt; pos[j * 3 + 2] += w[2] * dt; col[j * 4 + 3] = Math.max(0, w[3]) * .5; }
    geo.attributes.position.needsUpdate = geo.attributes.color.needsUpdate = true;
  } };
}
function verHud() {
  $('tiempo').firstChild.textContent = num(k.t, 1); $('tiempo').lastChild.textContent = practica ? 'Práctica' : `${posicion}.º de ${rivales.filter(r => !r.mio).length + 1}`;
  $('kmh').innerHTML = `${Math.round(k.e.v * 3.6)} <small>km/h</small>`; $('rpm').style.width = lim(k.rpm() / F.rpmCorte(k.c), 0, 1) * 100 + '%'; $('marcha').textContent = k.atras ? 'Atrás' : `Marcha ${k.e.marcha}`;
  $('temp').textContent = `${Math.round(k.e.temp)} °C`; $('temp').style.color = k.e.temp > 105 ? 'var(--mal)' : k.e.temp > 95 ? 'var(--ama)' : ''; $('rpm').style.background = k.uso > .9 || k.patina ? 'var(--naranja)' : '';
  const m = $('via').children; rivales.forEach((r, i) => { m[i].style.left = lim(r.fan.s(cuenta > 0 ? 0 : k.t) / pista.largo, 0, 1) * 100 + '%'; }); m[m.length - 1].style.left = lim(k.s / pista.largo, 0, 1) * 100 + '%';
}

/* ---------- tarjetas ---------- */
function tarjeta(html, acciones) { modo === 'fin' || ir('fin'); const c = $('caja').firstElementChild; c.innerHTML = html + '<div class="fila"></div>'; acciones.forEach(([t, f, s]) => { const b = document.createElement('button'); b.className = 'b' + (s ? ' s' : ''); b.textContent = t; b.onclick = () => { S.encender(); S.toque(); f(); }; c.lastElementChild.append(b); }); c.querySelector('button').focus({ preventScroll: true }); }
function tarjetaAveria() { tarjeta('<h2>El motor petardea y no sube</h2><p>Uno de los cuatro cilindros no se enciende: hay una bujía rota. Ábrelo y cámbiala.</p>', [['Abrir el motor', () => { zona = 'motor'; elegido = 'bujias'; ir('taller'); }]]); }
function resultado() {
  if (practica) { const s = k.tiempos.slice(pista.inicioSector[2] / 10).reduce((a, b) => a + b, 0), i = pista.estimar(g.ficha).sectores[2]; return tarjeta(`<h2>La Cresta</h2><div class="g">${num(s, 2)} s</div><p>Aquí manda el aire: con más carga pasas las curvas más rápido, con menos corres más en las rectas. Lo ideal para este coche ronda los ${num(i)} s saliendo ya lanzado.</p>`, [['Repetir', () => salir(true)], ['Ir al túnel', () => ir('tunel'), 1], ['Subir entera', () => salir(), 1]]); }
  const t = k.t, record = !g.mejor || t < g.mejor, antes = g.mejor, ruta = pista.ruta, inf = F.analizar(g.ficha, ruta, k.tiempos), sec = [0, 0, 0]; ruta.tramos.forEach((x, i) => { sec[x.sector - 1] += k.tiempos[i]; });
  const ideal = F.recorrer(F.aCoche(g.ficha), ruta).sectores, consejo = inf.consejos[0], manos = Math.max(0, inf.manos), coche = Math.max(0, inf.coche), tot = Math.max(.1, manos + coche), peor = sec.map((x, i) => x - ideal[i]), donde = peor.indexOf(Math.max(...peor));
  if (record) { g.mejor = t; g.tiempos = [...k.tiempos]; g.fichaMejor = g.ficha; } g.intro = true; guardar();
  const c = consejo?.cambio, pza = c && F.pieza(c.hueco, c.pieza), soloAngulo = c && g.ficha.piezas[c.hueco].pieza === c.pieza, texto = c && consejo.gana > .15 ? (soloAngulo ? `Pon el alerón a <b>${c.aleron}°</b>` : `Prueba <b>${CORTO[c.hueco].toLowerCase()}: ${pza.nombre.toLowerCase()}</b>`) + `. Te daría unos ${num(consejo.gana)} s, sobre todo en ${['El Escalón', 'El Barrizal', 'La Cresta'][consejo.sector]}.` : 'Ninguna pieza suelta te da mucho más. Ahora toca conducir mejor o combinar varias.';
  const repetir = ['Repetir', () => salir()];
  tarjeta(`<div class="fila" style="justify-content:space-between"><h2>${posicion}.º de 4</h2><span>${record ? (antes ? `Récord, ${num(antes - t, 2)} s mejor` : 'Tu primer tiempo') : `A ${num(t - g.mejor, 2)} s de tu récord`}</span></div><div class="g">${num(t, 2)} s</div>
    <table><tr><th>Sector</th><th>Tú</th><th>Ideal con este coche</th></tr>${sec.map((x, i) => `<tr><td>${['El Escalón', 'El Barrizal', 'La Cresta'][i]}</td><td>${num(x)}</td><td>${num(ideal[i])}</td></tr>`).join('')}</table>
    <div><h3>Caja negra: dónde se te van ${num(tot)} s</h3><div class="rep" style="margin-top:6px"><span style="flex:${Math.max(.14, manos / tot)};background:#1c78b4;color:#fff">Manos ${num(manos)} s</span><span style="flex:${Math.max(.14, coche / tot)};background:var(--ama);color:#232c35">Coche ${num(coche)} s</span></div></div>
    <p>${texto}${manos > coche * 1.3 && manos > 3 ? ` Pero ganas más conduciendo: donde más se te va es en ${['El Escalón', 'El Barrizal', 'La Cresta'][donde]}.` : ''} <span class="nota">Es una estimación.</span></p>`,
    c && consejo.gana > .15 ? [['Montar y repetir', () => { historial.push(g.ficha); g.ficha = F.aplicar(g.ficha, c); guardar(); taller.poner(g.ficha); salir(); }], [...repetir, 1], ['Taller', () => { zona = Object.keys(ZONAS).find(z => ZONAS[z].includes(c.hueco)); elegido = c.hueco; ir(zona === 'aire' ? 'tunel' : 'taller'); }, 1]] : [repetir, ['Taller', () => ir('taller'), 1]]);
}

/* ---------- taller y túnel ---------- */
const COLORES = ['#f2541b', '#1c8fd6', '#f7b818', '#e9dcc0', '#3f7d4e', '#2b2f36'];
function abrirTaller() { taller.zona(modo === 'tunel' ? 'tunel' : zona); anterior = g.ficha; elegir(elegido, true); }
function elegir(h, inicio) { if (!ZONAS[modo === 'tunel' ? 'aire' : zona].includes(h)) return; if (!inicio) S.toque(); elegido = h; if (modo === 'tunel') { taller.motor.elegido = taller.coche.elegido = h; } else taller.elegir(h); pintarPanel(); }
function montar(h, id) {
  if (g.ficha.piezas[h].pieza === id) return; const rota = g.ficha.piezas.bujias.pieza === 'rota' && h === 'bujias';
  historial.push(g.ficha); anterior = g.ficha; g.ficha = F.con(g.ficha, h, id); g.ficha = F.conAleron(g.ficha, Math.min(g.ficha.aleron, F.aCoche(g.ficha).aleronMax)); cambiada(h); S.encaje();
  if (rota) { taller.est.rpm = 750; avisoTaller = 'Bujía nueva. Mantén pulsado Arrancar y escucha.'; pintarPanel(); }
}
let avisoTaller = '';
function cambiada(h) { guardar(); taller.poner(g.ficha, h); yo.poner(g.ficha); pintarPanel(); }
const claseDe = x => Math.abs(x) < .05 ? '' : x < 0 ? 'ma' : 'me', dif = x => Math.abs(x) < .05 ? '=' : signo(x) + ' s';
function pintarPanel() {
  const tunel = modo === 'tunel', z = tunel ? 'aire' : zona, hs = ZONAS[z], h = F.hueco(elegido), rota = g.ficha.piezas.bujias.pieza === 'rota', base = pista.estimar(rota ? F.con(g.ficha, 'bujias', 'serie') : g.ficha), P = $('panel'), y = P.scrollTop, tx = P.querySelector('#huecos')?.scrollLeft ?? 0;
  P.innerHTML = `${tunel ? '' : `<div class="tira" id="zonas">${[['motor', 'Motor'], ['chasis', 'Ruedas y chasis']].map(([i, t]) => `<button data-z="${i}" aria-pressed="${i === zona}">${t}</button>`).join('')}</div>`}
    <div class="tira" id="huecos">${hs.map(i => `<button data-h="${i}" aria-pressed="${i === elegido}" class="${g.ficha.piezas[i].pieza === 'serie' ? '' : 'cam'}">${CORTO[i]}</button>`).join('')}</div>
    ${tunel ? '<div id="tun"></div>' : ''}
    <div><h2>${h.nombre}</h2><p>${elegido === 'bujias' && rota ? '<b class="me">Una está rota.</b> Elige unas nuevas.' : HUECOS[elegido][0]}</p>${avisoTaller ? `<p class="ma"><b>${avisoTaller}</b></p>` : ''}</div>
    <div id="cartas">${h.piezas.filter(p => !p.oculta).map(p => { const puesta = g.ficha.piezas[elegido].pieza === p.id, f = F.con(g.ficha, elegido, p.id), r = pista.estimar(elegido !== 'bujias' && rota ? F.con(f, 'bujias', 'serie') : f), d = r.tiempo - base.tiempo;
      return `<button data-p="${p.id}" aria-pressed="${puesta}"><b>${p.nombre}</b><span class="g ${puesta || rota && elegido === 'bujias' ? '' : claseDe(d)}">${puesta ? 'Montado' : rota && elegido === 'bujias' ? 'Montar' : dif(d)}</span><span class="q">${HUECOS[elegido][1][p.id]}</span>${puesta || rota && elegido === 'bujias' ? '' : `<span class="sec">${r.sectores.map((s, i) => `<span>${SECTORES[i]} <span class="${claseDe(s - base.sectores[i])}">${dif(s - base.sectores[i])}</span></span>`).join('')}</span>`}</button>`; }).join('')}</div>
    <p class="nota">Tiempo estimado en la montaña respecto a lo que llevas puesto. Verde es más rápido.</p>
    ${tunel ? '' : `<div id="datos"></div><canvas id="curva"></canvas><p class="nota">Fuerza del motor según sus vueltas. Naranja, ahora; gris, antes del último cambio.</p>${zona === 'chasis' ? `<div id="colores">${COLORES.map(c => `<button style="background:${c}" data-c="${c}" aria-label="Pintar de ${c}" aria-pressed="${c === g.color}"></button>`).join('')}</div>` : ''}`}`;
  P.scrollTop = y; const tira = $('huecos'); tira.scrollLeft = tx; const act = tira.querySelector('[aria-pressed=true]'); if (act && (act.offsetLeft < tira.scrollLeft || act.offsetLeft + act.offsetWidth > tira.scrollLeft + tira.clientWidth)) tira.scrollLeft = act.offsetLeft - 30;
  for (const b of P.querySelectorAll('[data-z]')) b.onclick = () => { S.encender(); avisoTaller = ''; zona = b.dataset.z; elegido = ZONAS[zona][0]; taller.zona(zona); P.scrollTop = 0; elegir(elegido); };
  for (const b of P.querySelectorAll('[data-h]')) b.onclick = () => { S.encender(); avisoTaller = ''; elegir(b.dataset.h); };
  for (const b of P.querySelectorAll('[data-p]')) b.onclick = () => { S.encender(); avisoTaller = ''; montar(elegido, b.dataset.p); };
  for (const b of P.querySelectorAll('[data-c]')) b.onclick = () => { g.color = b.dataset.c; yo.pintar(g.color); taller.coche.pintar(g.color); guardar(); pintarPanel(); };
  if (tunel) mandosTunel(); else { fichaTecnica(); curva(); } flotantes();
}
function fichaTecnica() {
  const d = f => { const c = F.aCoche(f), e = pista.estimar(f); return [F.par(c, 2500, 80, 0, false) * F.M.marchas[0] * c.final / F.M.radioRueda * F.M.rendimiento / 9.81, F.potenciaMaxima(c)[0], c.masa, e.tempMaxima]; }, a = d(g.ficha), b = d(anterior ?? g.ficha);
  $('datos').innerHTML = [['Empuje abajo', 'kg', 350, 750, 1], ['Potencia', 'CV', 70, 190, 1], ['Peso', 'kg', 1090, 1240, -1], ['Calor en carrera', '°C', 78, 118, -1]].map(([t, u, x, y, s], i) => { const q = Math.round(a[i]) - Math.round(b[i]); return `<div><span>${t}</span><b>${Math.round(a[i])} ${u}${q ? ` <span class="${q * s > 0 ? 'ma' : 'me'}">${signo(q, 0)}</span>` : ''}</b><div class="med"><i style="width:${lim((a[i] - x) / (y - x), .03, 1) * 100}%"></i></div></div>`; }).join('');
}
function curva() {
  const c = $('curva'); if (!c) return; const w = c.clientWidth, h = c.clientHeight, r = Math.min(2, devicePixelRatio); c.width = w * r; c.height = h * r; const x = c.getContext('2d'); x.scale(r, r);
  const X = n => 26 + (n - 1000) / 6200 * (w - 32), Y = p => h - 18 - p / 240 * (h - 24); x.font = '13px Saira, sans-serif'; x.fillStyle = '#b5bdc2'; x.strokeStyle = '#43515e'; x.lineWidth = 1; for (const n of [2000, 4000, 6000]) { x.beginPath(); x.moveTo(X(n), 4); x.lineTo(X(n), h - 18); x.stroke(); x.textAlign = 'center'; x.fillText(n, X(n), h - 3); }
  for (const [f, col, g2] of [[anterior ?? g.ficha, '#8494a0', 2], [g.ficha, '#f2541b', 3.5]]) { const q = F.aCoche(f); x.beginPath(); for (let n = 1000; n < F.rpmCorte(q); n += 60) x.lineTo(X(n), Y(F.par(q, n, 80, 0, false))); x.strokeStyle = col; x.lineWidth = g2; x.lineJoin = 'round'; x.stroke(); }
  if (taller.est.rpm > 1000) { const q = F.aCoche(g.ficha), n = Math.min(taller.est.rpm, F.rpmCorte(q) - 60); x.beginPath(); x.arc(X(n), Y(F.par(q, n, 80, 0, false)), 6, 0, 7); x.fillStyle = '#fff'; x.fill(); }
}
let acelera = false, encendido = false;
function flotantes() {
  const f = $('flot'), rota = g.ficha.piezas.bujias.pieza === 'rota'; f.innerHTML = '';
  const b = (t, h, s = 1) => { const e = document.createElement('button'); e.className = 'b' + (s ? ' s' : ''); e.textContent = t; if (h) e.onclick = () => { S.encender(); h(); }; f.append(e); return e; };
  if (modo === 'tunel') b('Probar en La Cresta', () => salir(true), 0); else {
    if (zona === 'chasis') b(taller.coche.metaCapo ? 'Cerrar el capó' : 'Abrir el capó', () => { taller.coche.metaCapo = taller.coche.metaCapo ? 0 : 1.05; S.encaje(); flotantes(); });
    if (zona === 'motor') { b(taller.motor.meta ? 'Juntar' : 'Despiezar', () => { taller.motor.meta = taller.motor.meta ? 0 : 1; taller.est.meta.r = taller.motor.meta ? 7.6 : 4.3; S.toque(); flotantes(); });
      const a = b('Arrancar', null); a.onpointerdown = e => { S.encender(); a.setPointerCapture(e.pointerId); acelera = encendido = true; }; a.onpointerup = a.onpointercancel = () => { acelera = false; }; a.oncontextmenu = e => e.preventDefault(); a.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { S.encender(); acelera = encendido = true; e.preventDefault(); } }; a.onkeyup = () => { acelera = false; }; }
    if (!rota) b('A la pista', () => salir(), 0);
  }
  if (historial.length) b('Deshacer', () => { anterior = g.ficha; g.ficha = historial.pop(); S.encaje(); cambiada(); });
}
function mandosTunel() {
  $('tun').innerHTML = `<label><span>Viento <output id="ov"></output></span><input type="range" id="rv" min="0" max="160" step="5" value="${Math.round(taller.est.viento * 3.6)}"></label><label><span>Ángulo del alerón <output id="oa"></output></span><input type="range" id="ra" min="0" max="${F.aCoche(g.ficha).aleronMax}" step="1" value="${g.ficha.aleron}" ${F.aCoche(g.ficha).aleronMax ? '' : 'disabled'}></label><div id="basc"></div><div style="margin:10px 0 4px" class="fila"><span id="bal"></span></div><div id="nivel"><i></i></div><p id="punta" style="margin-top:10px"></p><p class="nota">El humo es una representación; las cifras son las mismas que usa la carrera. Arrastra arriba o abajo sobre el coche para mover el humo.</p>`;
  $('rv').oninput = e => { S.encender(); taller.est.viento = e.target.value / 3.6; lecturas(); }; $('ra').oninput = e => { g.ficha = F.conAleron(g.ficha, +e.target.value); taller.est.ficha = g.ficha; taller.coche.poner(g.ficha); lecturas(); }; $('ra').onchange = () => { guardar(); taller.poner(g.ficha); yo.poner(g.ficha); pintarPanel(); }; lecturas();
}
function punta(c) { let v = 10; for (; v < 70; v += .1) { let m = 0; for (let j = 1; j <= F.M.marchas.length; j++) { const n = Math.max(F.rpm(c, v, j), 2000); m = Math.max(m, F.par(c, n, 85, 0, false) * F.M.marchas[j - 1] * c.final / F.M.radioRueda * F.M.rendimiento); } if (m < c.masa * 9.81 * .02 + F.aero(c, v).resistencia) break; } return v; }
function lecturas() {
  const c = F.aCoche(g.ficha), a = F.aero(c, taller.est.viento), kg = n => Math.round(n / 9.81), di = n => kg(n) >= 0 ? `${kg(n)} kg` : `−${-kg(n)} kg`; $('ov').textContent = `${Math.round(taller.est.viento * 3.6)} km/h`; $('oa').textContent = `${g.ficha.aleron}°`;
  $('basc').innerHTML = `<div>Delante<b>${di(a.delantera)}</b><span class="nota">${a.delantera < 0 ? 'el morro flota' : 'pegado al suelo'}</span></div><div>Detrás<b>${di(a.trasera)}</b><span class="nota">${a.trasera < 0 ? 'la trasera flota' : 'pegada al suelo'}</span></div>`;
  $('nivel').firstElementChild.style.left = lim(50 + (a.balance - 1) * 280, 4, 96) + '%'; $('bal').innerHTML = a.enPerdida ? '<b class="me">Demasiado ángulo: el aire se despega del alerón</b>' : a.balance < .95 ? '<b class="me">Poco morro: en curva rápida se irá recto</b>' : a.balance > 1.05 ? '<b class="me">Poca trasera: en curva rápida se cruzará</b>' : '<b class="ma">Equilibrado</b>';
  $('punta').innerHTML = `El aire frena con <b>${kg(a.resistencia)} kg</b>. Punta en llano: <b>${Math.round(punta(c) * 3.6)} km/h</b>. La Cresta: <b>${num(pista.estimar(g.ficha.piezas.bujias.pieza === 'rota' ? F.con(g.ficha, 'bujias', 'serie') : g.ficha).sectores[2])} s</b>.`;
}

/* ---------- bucle ---------- */
let antes = 0, lentos = 0, cuadros = 0, pintaCurva = 0;
function bucle(ahora) {
  requestAnimationFrame(bucle); const real = (ahora - antes) / 1000, dt = Math.min(.05, real || .016); antes = ahora; reloj += dt;
  if (++cuadros > 60 && real < .5) { lentos += real > .03 ? 1 : -.5; lentos = Math.max(0, lentos); if (lentos > 50 && calidad > .8) { calidad = Math.max(.75, calidad * .8); rend.setPixelRatio(calidad); medir(); lentos = 0; if (calidad < 1) rend.shadowMap.type = T.BasicShadowMap; } }
  if (avisoT > 0 && (avisoT -= dt) <= 0) $('aviso').textContent = '';
  if (modo === 'pista') { const f = k.s > pista.largo - 20; if (f) { k = crearCorredor(pista, k.fichaDe ?? g.ficha, pista.inicioSector[2] + 20, 12); camPos = null; } for (let r = dt; r > 1e-5; r -= 1 / 60) k.paso(autopiloto(pista, k, { margen: .7 }), Math.min(r, 1 / 60)); if (k.parado > 2) k = crearCorredor(pista, F.fichaNueva(), pista.inicioSector[2] + 20, 12); verCarrera(dt); }
  else if (modo === 'carrera') { pasoCarrera(dt); if (modo === 'carrera') { verCarrera(dt); verHud(); } }
  else if (modo === 'taller' || modo === 'tunel') {
    const e = taller.est, corte = F.rpmCorte(F.aCoche(g.ficha)) - 100, meta = acelera ? corte : encendido ? 850 : 0; e.rpm += (meta - e.rpm) * Math.min(1, dt * (acelera ? .16 / F.aCoche(g.ficha).inercia + .4 : 1.8));
    if (modo === 'taller' && encendido) { S.motor(Math.max(500, e.rpm), acelera ? .8 : 0, { grave: g.ficha.piezas.escape.pieza === 'par' ? 1 : g.ficha.piezas.escape.pieza === 'libre' ? -.8 : 0, rota: g.ficha.piezas.bujias.pieza === 'rota', volumen: .8 }); if ((pintaCurva += dt) > .06) { pintaCurva = 0; curva(); } } else S.callar();
    if (modo === 'tunel') S.viento(e.viento / 45); taller.paso(dt); taller.dibujar();
  }
}
// para las pruebas automáticas
window.ebc = { get g() { return g; }, get k() { return k; }, get modo() { return modo; }, ir, salir, elegir, montar, tecla, F, get pista() { return pista; }, set prueba(f) { prueba = f; }, piloto: o => autopiloto(pista, k, o), avanza(s) { for (let t = 0; t < s && modo === 'carrera'; t += 1 / 60) pasoCarrera(1 / 60); }, set cuenta(v) { cuenta = v; }, taller: () => taller, info: () => rend.info.render };
