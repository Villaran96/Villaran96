// Escena "ascensor": el piso que no existe.
// Ascensor metálico con fluorescente, pasillo de sótano infinito, cámara de seguridad y una figura al fondo.
// Todo procedural. window.renderAt(t) renderiza el instante t de forma determinista.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { BokehPass } from 'three/addons/postprocessing/BokehPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const Q = new URLSearchParams(location.search);
const PROYECTO = Q.get('proyecto');
const ESCALA = parseFloat(Q.get('escala') || '1');
const W = 1080, H = 1920;

// ---------- utilidades ----------
function prng(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a, b, k) => a + (b - a) * k;
const smooth = (a, b, x) => { const k = clamp((x - a) / (b - a)); return k * k * (3 - 2 * k); };
const ease = k => k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const hash = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

// ---------- guion y tiempos ----------
const guion = await (await fetch(`/${PROYECTO}/guion.json`)).json();
let tiempos;
try { tiempos = await (await fetch(`/${PROYECTO}/build/tiempos.json`)).json(); }
catch {
  let t = 0.35; tiempos = { lineas: [] };
  for (const l of guion.lineas) {
    const ws = l.texto.split(' '); const d = l.texto.length * 0.066; let a = t;
    const pal = ws.map(w => { const s = a; a += d * (w.length + 1) / (l.texto.length + 1); return { w, s, e: a }; });
    tiempos.lineas.push({ id: l.id, texto: l.texto, s: t, e: t + d, palabras: pal, efecto: l.efecto });
    t += d + l.pausa;
  }
  tiempos.duracion = t;
}
const L = id => tiempos.lineas.find(l => l.id === id);
const norm = w => w.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-zñ0-9]/g, '');
const P = (id, w, n = 0) => { const ps = L(id).palabras.filter(p => norm(p.w).startsWith(w)); return ps[n] || ps.at(-1) || L(id).palabras.at(-1); };
window.duracion = tiempos.duracion;
window.inicioLinea = id => L(id).s;

// ---------- renderer ----------
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1);
renderer.setSize(W * ESCALA, H * ESCALA, false);
renderer.domElement.style.width = W + 'px'; renderer.domElement.style.height = H + 'px';
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.25;
document.body.insertBefore(renderer.domElement, document.body.firstChild);
RectAreaLightUniformsLib.init();

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x030405);
scene.fog = new THREE.FogExp2(0x040506, 0.034);
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.22;
const camera = new THREE.PerspectiveCamera(50, W / H, 0.02, 80);

function canvasTex(w, h, draw, rx = 1, ry = 1, srgb = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
const std = (o) => new THREE.MeshStandardMaterial(o);
function caja(w, h, d, m, x, y, z, padre = scene, sombras = true) {
  const me = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); me.position.set(x, y, z);
  me.castShadow = me.receiveShadow = sombras; padre.add(me); return me;
}

// =====================================================================
// ASCENSOR (cabina 1.5 x 2.3 x 1.6; puertas en z = +0.8)
// =====================================================================
const CW = 1.5, CH = 2.3, CD = 1.6, ZP = CD / 2;
const cepillado = canvasTex(512, 512, (g, w, h) => {
  const r = prng(11); g.fillStyle = '#b7bcc2'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 2600; i++) { const y = r() * h, l = 40 + r() * 400, a = .03 + r() * .08;
    g.fillStyle = r() < .5 ? `rgba(255,255,255,${a})` : `rgba(40,44,50,${a})`; g.fillRect(r() * w, y, l, 1); }
  for (let i = 0; i < 40; i++) { g.strokeStyle = `rgba(30,30,30,${.05 + r() * .12})`; g.lineWidth = .6; g.beginPath(); // arañazos
    const x = r() * w, y = r() * h; g.moveTo(x, y); g.lineTo(x + (r() - .5) * 120, y + (r() - .5) * 60); g.stroke(); }
  for (let i = 0; i < 25; i++) { const x = r() * w, y = r() * h, rr = 10 + r() * 40; // huellas
    const gr = g.createRadialGradient(x, y, 0, x, y, rr); gr.addColorStop(0, 'rgba(120,110,100,.12)'); gr.addColorStop(1, 'rgba(120,110,100,0)'); g.fillStyle = gr; g.fillRect(x - rr, y - rr, rr * 2, rr * 2); }
});
const rugosCep = canvasTex(512, 512, (g, w, h) => {
  const r = prng(12); g.fillStyle = '#5a5a5a'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 3000; i++) { g.fillStyle = `rgba(${r() < .5 ? 255 : 0},${r() < .5 ? 255 : 0},${r() < .5 ? 255 : 0},.08)`; g.fillRect(r() * w, r() * h, 30 + r() * 300, 1); }
}, 1, 1, false);
const acero = std({ color: 0xd4d8dc, metalness: .92, roughness: .34, map: cepillado, roughnessMap: rugosCep });
const aceroOsc = std({ color: 0x7b8086, metalness: .9, roughness: .4, map: cepillado });
const cabina = new THREE.Group(); scene.add(cabina);
// paneles de pared con juntas
function pared(ancho, alto, pos, rotY, paneles) {
  const g = new THREE.Group(); g.position.copy(pos); g.rotation.y = rotY; cabina.add(g);
  const pw = ancho / paneles;
  for (let i = 0; i < paneles; i++) {
    const m = caja(pw - .008, alto - .2, .02, acero, -ancho / 2 + pw * (i + .5), alto / 2 + .1, 0, g);
    m.material = acero.clone(); m.material.map = cepillado.clone(); m.material.map.offset.set(i * .37, i * .21); m.material.map.needsUpdate = true;
  }
  caja(ancho, .1, .03, aceroOsc, 0, .05, .005, g); // zócalo
  return g;
}
pared(CW, CH, V(0, 0, -ZP), 0, 3);                 // fondo
pared(CD, CH, V(-CW / 2, 0, 0), Math.PI / 2, 3);  // izquierda
pared(CD, CH, V(CW / 2, 0, 0), -Math.PI / 2, 3);  // derecha
// frontal: dos jambas y dintel alrededor de la puerta (hueco 0.9 x 2.05)
const PH = 2.05, PW = .9;
const frontal = new THREE.Group(); frontal.position.z = ZP; frontal.rotation.y = Math.PI; cabina.add(frontal);
caja((CW - PW) / 2, CH, .03, acero, -(PW / 2 + (CW - PW) / 4), CH / 2, 0, frontal);
caja((CW - PW) / 2, CH, .03, acero, (PW / 2 + (CW - PW) / 4), CH / 2, 0, frontal);
caja(PW, CH - PH, .03, acero, 0, PH + (CH - PH) / 2, 0, frontal);
// suelo de granito
const granito = canvasTex(512, 512, (g, w, h) => {
  const r = prng(5); g.fillStyle = '#26272a'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 26000; i++) { const v = 20 + r() * 90; g.fillStyle = `rgba(${v},${v},${v + 4},${.5 + r() * .5})`; g.fillRect(r() * w, r() * h, 1 + r() * 2.5, 1 + r() * 2.5); }
  for (let i = 0; i < 30; i++) { g.fillStyle = 'rgba(10,8,6,.12)'; g.beginPath(); g.arc(r() * w, r() * h, 10 + r() * 50, 0, 7); g.fill(); }
}, 2, 2);
const sueloC = new THREE.Mesh(new THREE.PlaneGeometry(CW, CD), std({ map: granito, roughness: .45, metalness: .05 }));
sueloC.rotation.x = -Math.PI / 2; sueloC.receiveShadow = true; cabina.add(sueloC);
// techo con difusor
const techo = new THREE.Mesh(new THREE.PlaneGeometry(CW, CD), std({ color: 0x2a2c30, roughness: .8 }));
techo.rotation.x = Math.PI / 2; techo.position.y = CH; cabina.add(techo);
const difusorMat = new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0xe9f1ff, emissiveIntensity: 1.6 });
const difusor = new THREE.Mesh(new THREE.PlaneGeometry(.9, .55), difusorMat); difusor.rotation.x = Math.PI / 2; difusor.position.y = CH - .005; cabina.add(difusor);
caja(.96, .02, .61, aceroOsc, 0, CH - .012, 0, cabina, false);
const luzCabina = new THREE.RectAreaLight(0xe6efff, 9, .9, .55); luzCabina.position.set(0, CH - .02, 0); luzCabina.lookAt(0, 0, 0); cabina.add(luzCabina);
const focoCabina = new THREE.SpotLight(0xe6efff, 10, 7, 1.15, .9, 1.4); focoCabina.position.set(0, CH - .05, -.1);
focoCabina.target.position.set(0, 0, .2); focoCabina.castShadow = true; focoCabina.shadow.mapSize.set(1024, 1024); focoCabina.shadow.bias = -.0008;
cabina.add(focoCabina, focoCabina.target);
// luz que sale de la cabina hacia el pasillo
const derrame = new THREE.SpotLight(0xdfe8ff, 0, 9, .55, .8, 1.5); derrame.position.set(0, 2.1, .3); derrame.target.position.set(0, 0, 4);
derrame.castShadow = true; derrame.shadow.mapSize.set(1024, 1024); scene.add(derrame, derrame.target);
// pasamanos
const barra = new THREE.Mesh(new THREE.CylinderGeometry(.018, .018, CW - .2, 16), std({ color: 0xcfd3d8, metalness: 1, roughness: .18 }));
barra.rotation.z = Math.PI / 2; barra.position.set(0, .92, -ZP + .07); barra.castShadow = true; cabina.add(barra);
for (const x of [-.6, .6]) caja(.02, .02, .07, std({ color: 0xcfd3d8, metalness: 1, roughness: .2 }), x, .92, -ZP + .035, cabina);
// puertas correderas
const matPuerta = std({ color: 0xc9ced3, metalness: .92, roughness: .3, map: cepillado });
const puertaI = caja(PW / 2 + .01, PH, .025, matPuerta, -PW / 4, PH / 2, ZP + .03, cabina);
const puertaD = caja(PW / 2 + .01, PH, .025, matPuerta, PW / 4, PH / 2, ZP + .03, cabina);
for (const p of [puertaI, puertaD]) caja(.004, PH, .028, aceroOsc, (p === puertaI ? 1 : -1) * (PW / 4 + .003), 0, 0, p, false);
// botonera (jamba derecha vista desde dentro: x positiva)
const BX = PW / 2 + (CW - PW) / 4, BZ = ZP - .02;
const placa = caja(.16, .78, .012, std({ color: 0x23262a, metalness: .8, roughness: .35 }), BX, 1.22, BZ, cabina);
placa.rotation.y = Math.PI;
const etiquetas = ['7', '6', '5', '4', '3', '2', '1', '0', 'S', '◀▶', '▶◀', '🔔'];
const botones = {};
function texBoton(txt) {
  return canvasTex(128, 128, (g, w, h) => { g.fillStyle = '#1a1c1f'; g.fillRect(0, 0, w, h); g.fillStyle = '#e8e8e8';
    g.font = `bold ${txt.length > 1 ? 44 : 66}px Arial`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, w / 2, h / 2 + 4); });
}
etiquetas.forEach((e, i) => {
  const col = i < 9 ? i % 2 : (i - 9) % 2, fila = i < 9 ? Math.floor(i / 2) : 5 + Math.floor((i - 9) / 2);
  const x = BX + (i === 8 ? 0 : (col ? -.035 : .035)), y = 1.52 - fila * .072 - (i >= 9 ? .04 : 0);
  const g = new THREE.Group(); g.position.set(x, y, BZ - .008); g.rotation.y = Math.PI; cabina.add(g);
  const aro = new THREE.Mesh(new THREE.CylinderGeometry(.021, .021, .006, 32), std({ color: 0xbfc4c9, metalness: 1, roughness: .2 })); aro.rotation.x = Math.PI / 2; g.add(aro);
  const luzAro = new THREE.Mesh(new THREE.TorusGeometry(.0185, .0022, 8, 40), new THREE.MeshStandardMaterial({ color: 0x111111, emissive: 0xff8a1e, emissiveIntensity: 0 })); luzAro.position.z = .0035; g.add(luzAro);
  const cara = new THREE.Mesh(new THREE.CylinderGeometry(.016, .016, .008, 32), std({ color: 0xffffff, metalness: .3, roughness: .5, map: texBoton(e) }));
  cara.rotation.x = Math.PI / 2; cara.rotation.y = Math.PI / 2; cara.position.z = .004; g.add(cara);
  botones[e] = { g, cara, luzAro };
});
// placa de capacidad
const capTex = canvasTex(256, 128, (g, w, h) => { g.fillStyle = '#c9c3b2'; g.fillRect(0, 0, w, h); g.fillStyle = '#222'; g.font = 'bold 30px Arial'; g.textAlign = 'center';
  g.fillText('630 kg · 8 PERSONAS', w / 2, 52); g.font = '20px Arial'; g.fillText('Nº FAB. 0703-1987', w / 2, 92); });
const cap = new THREE.Mesh(new THREE.PlaneGeometry(.11, .055), std({ map: capTex, roughness: .6 })); cap.position.set(BX, .78, BZ - .007); cap.rotation.y = Math.PI; cabina.add(cap);
// display LED
const ledCanvas = document.createElement('canvas'); ledCanvas.width = 256; ledCanvas.height = 160;
const ledTex = new THREE.CanvasTexture(ledCanvas); ledTex.colorSpace = THREE.SRGBColorSpace;
const ledMat = new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0xffffff, emissiveMap: ledTex, emissiveIntensity: 2.2 });
const ledMarco = caja(.12, .075, .01, std({ color: 0x0b0b0b, roughness: .3, metalness: .2 }), BX, 1.66, BZ - .006, cabina, false);
const led = new THREE.Mesh(new THREE.PlaneGeometry(.1, .0625), ledMat); led.position.set(BX, 1.66, BZ - .0115); led.rotation.y = Math.PI; cabina.add(led);
// display sobre la puerta
const led2 = new THREE.Mesh(new THREE.PlaneGeometry(.16, .1), ledMat); led2.position.set(0, PH + .12, ZP - .02); led2.rotation.y = Math.PI; cabina.add(led2);
let ledActual = '';
function pintarLED(txt, flecha) {
  const k = txt + flecha; if (k === ledActual) return; ledActual = k;
  const g = ledCanvas.getContext('2d'); g.fillStyle = '#060000'; g.fillRect(0, 0, 256, 160);
  // matriz de puntos apagados
  g.fillStyle = 'rgba(255,40,20,.07)'; for (let x = 6; x < 256; x += 9) for (let y = 6; y < 160; y += 9) { g.beginPath(); g.arc(x, y, 2.6, 0, 7); g.fill(); }
  g.fillStyle = '#ff3b1f'; g.shadowColor = '#ff2a10'; g.shadowBlur = 14;
  g.font = 'bold 112px "Courier New", monospace'; g.textAlign = 'right'; g.textBaseline = 'middle'; g.fillText(txt, 236, 86);
  if (flecha) { g.beginPath(); const y0 = 80, s = flecha === 'arriba' ? -1 : 1;
    g.moveTo(22, y0 - 28 * s); g.lineTo(62, y0 - 28 * s); g.lineTo(42, y0 + 26 * s); g.closePath(); g.fill(); }
  ledTex.needsUpdate = true;
}

// =====================================================================
// PASILLO (sale recto desde la puerta, eje +z)
// =====================================================================
const PA = 1.9, PAH = 2.55, PL = 34, Z0 = ZP + .06;
const pasillo = new THREE.Group(); scene.add(pasillo);
const paredTex = canvasTex(512, 512, (g, w, h) => {
  const r = prng(21);
  g.fillStyle = '#7f8574'; g.fillRect(0, 0, w, h * .55);            // pintura verde grisácea
  g.fillStyle = '#4d5246'; g.fillRect(0, h * .55, w, h * .45);       // zócalo pintado más oscuro
  g.fillStyle = '#2f3229'; g.fillRect(0, h * .55 - 6, w, 8);
  for (let i = 0; i < 160; i++) { const x = r() * w, l = 40 + r() * 260; // chorretones de humedad
    const gr = g.createLinearGradient(0, 0, 0, l); gr.addColorStop(0, 'rgba(40,36,26,.25)'); gr.addColorStop(1, 'rgba(40,36,26,0)'); g.fillStyle = gr; g.fillRect(x, r() * 40, 2 + r() * 10, l); }
  for (let i = 0; i < 9000; i++) { g.fillStyle = `rgba(${r() < .5 ? 0 : 255},${r() < .5 ? 0 : 255},${r() < .5 ? 0 : 240},${r() * .05})`; g.fillRect(r() * w, r() * h, 2, 2); }
  for (let i = 0; i < 12; i++) { g.fillStyle = 'rgba(200,200,185,.25)'; const x = r() * w, y = r() * h * .5; g.beginPath(); // desconchones
    g.ellipse(x, y, 6 + r() * 22, 4 + r() * 12, r() * 3, 0, 7); g.fill(); }
}, PL / 3.2, 1);
const baldosa = canvasTex(512, 512, (g, w, h) => { // baldosa hidráulica gastada
  const r = prng(33), n = 4, s = w / n;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const x = i * s, y = j * s; g.fillStyle = (i + j) % 2 ? '#8a7f6c' : '#5c4f42'; g.fillRect(x, y, s, s);
    g.save(); g.translate(x + s / 2, y + s / 2); g.rotate(Math.PI / 4); g.fillStyle = (i + j) % 2 ? '#6d3c2e' : '#9a8f78'; g.fillRect(-s * .22, -s * .22, s * .44, s * .44); g.restore();
    g.fillStyle = 'rgba(20,18,15,.9)'; g.beginPath(); g.arc(x + s / 2, y + s / 2, s * .07, 0, 7); g.fill();
    g.strokeStyle = 'rgba(15,12,10,.8)'; g.lineWidth = 2; g.strokeRect(x, y, s, s);
  }
  for (let i = 0; i < 14000; i++) { const v = r(); g.fillStyle = `rgba(${v < .5 ? 20 : 200},${v < .5 ? 18 : 190},${v < .5 ? 14 : 170},${r() * .12})`; g.fillRect(r() * w, r() * h, 1 + r() * 3, 1 + r() * 3); }
  for (let i = 0; i < 20; i++) { g.strokeStyle = 'rgba(10,8,6,.5)'; g.lineWidth = .8; g.beginPath(); let x = r() * w, y = r() * h; g.moveTo(x, y); // grietas
    for (let k = 0; k < 6; k++) { x += (r() - .5) * 30; y += (r() - .5) * 30; g.lineTo(x, y); } g.stroke(); }
}, PA / .9, PL / .9);
const suelo = new THREE.Mesh(new THREE.PlaneGeometry(PA, PL), std({ map: baldosa, roughness: .55, metalness: 0 }));
suelo.rotation.x = -Math.PI / 2; suelo.position.set(0, 0, Z0 + PL / 2); suelo.receiveShadow = true; pasillo.add(suelo);
const techoP = new THREE.Mesh(new THREE.PlaneGeometry(PA, PL), std({ color: 0x5d5c55, roughness: .95 }));
techoP.rotation.x = Math.PI / 2; techoP.position.set(0, PAH, Z0 + PL / 2); pasillo.add(techoP);
for (const s of [-1, 1]) {
  const p = new THREE.Mesh(new THREE.PlaneGeometry(PL, PAH), std({ map: paredTex, roughness: .9 }));
  p.position.set(s * PA / 2, PAH / 2, Z0 + PL / 2); p.rotation.y = -s * Math.PI / 2; p.receiveShadow = true; pasillo.add(p);
}
const fondo = new THREE.Mesh(new THREE.PlaneGeometry(PA, PAH), std({ map: paredTex, roughness: .9 })); fondo.position.set(0, PAH / 2, Z0 + PL); fondo.rotation.y = Math.PI; pasillo.add(fondo);
// puertas de trasteros a los lados
const maderaTex = canvasTex(128, 256, (g, w, h) => { const r = prng(9); g.fillStyle = '#3b2a1e'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 300; i++) { g.fillStyle = `rgba(${r() < .5 ? 20 : 90},${r() < .5 ? 12 : 60},8,${.1 + r() * .2})`; g.fillRect(r() * w, 0, 1 + r() * 3, h); } });
const r0 = prng(99);
for (let z = Z0 + 2.2, i = 0; z < Z0 + PL - 2; z += 3.1 + r0() * 1.4, i++) {
  const s = i % 2 ? 1 : -1;
  const marco = caja(.06, 2.12, 1.0, std({ color: 0x2b2620, roughness: .8 }), s * (PA / 2 - .02), 1.06, z, pasillo);
  const hoja = caja(.04, 2.0, .86, std({ map: maderaTex, roughness: .75 }), s * (PA / 2 - .035), 1.0, z, pasillo);
  const num = canvasTex(64, 32, (g) => { g.fillStyle = '#b9ad8c'; g.fillRect(0, 0, 64, 32); g.fillStyle = '#222'; g.font = 'bold 22px Arial'; g.textAlign = 'center'; g.fillText('T-' + (i + 1), 32, 24); });
  const pl = new THREE.Mesh(new THREE.PlaneGeometry(.12, .06), std({ map: num })); pl.position.set(s * (PA / 2 - .058), 1.7, z); pl.rotation.y = -s * Math.PI / 2; pasillo.add(pl);
  const pomo = new THREE.Mesh(new THREE.SphereGeometry(.03, 12, 8), std({ color: 0x8c7a4a, metalness: .9, roughness: .35 })); pomo.position.set(s * (PA / 2 - .07), 1.0, z - .33); pasillo.add(pomo);
}
// tuberías por el techo
for (const x of [-.6, -.45]) { const t = new THREE.Mesh(new THREE.CylinderGeometry(.045, .045, PL, 12), std({ color: 0x4b4a44, metalness: .6, roughness: .6 })); t.rotation.x = Math.PI / 2; t.position.set(x, PAH - .12, Z0 + PL / 2); t.castShadow = true; pasillo.add(t); }
// fluorescentes (apagados) y uno que parpadea al fondo
const tuboOff = std({ color: 0x8a8d86, roughness: .5, emissive: 0x000000 });
const tuboOnMat = new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0xdff2ea, emissiveIntensity: 3 });
for (let z = Z0 + 3; z < Z0 + PL; z += 4.5) { caja(.14, .05, 1.25, aceroOsc, 0, PAH - .025, z, pasillo, false); const t = caja(.07, .04, 1.18, tuboOff, 0, PAH - .06, z, pasillo, false); t.userData.z = z; }
const ZF = Z0 + 24.6; // fluorescente del fondo
const tuboFondo = caja(.07, .04, 1.18, tuboOnMat, 0, PAH - .065, ZF, pasillo, false);
const luzFondo = new THREE.SpotLight(0xd6efe4, 55, 12, 1.3, .7, 1.4); luzFondo.position.set(0, PAH - .1, ZF); luzFondo.target.position.set(0, 0, ZF + .4);
luzFondo.castShadow = true; luzFondo.shadow.mapSize.set(1024, 1024); luzFondo.shadow.bias = -.001; pasillo.add(luzFondo, luzFondo.target);
const rebote = new THREE.PointLight(0x9fb8ad, 2, 6, 2); rebote.position.set(0, 1.2, ZF - 1); pasillo.add(rebote);
// cartel de salida verde
const salidaTex = canvasTex(256, 96, (g, w, h) => { g.fillStyle = '#0d8a3c'; g.fillRect(0, 0, w, h); g.fillStyle = '#f2fff4'; g.font = 'bold 52px Arial'; g.textAlign = 'center'; g.fillText('SALIDA', w / 2 + 20, 66);
  g.fillRect(20, 30, 30, 36); });
const salida = new THREE.Mesh(new THREE.PlaneGeometry(.34, .13), new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0xffffff, emissiveMap: salidaTex, emissiveIntensity: 1.4 }));
salida.position.set(PA / 2 - .01, 2.25, Z0 + 28); salida.rotation.y = -Math.PI / 2; pasillo.add(salida);
const luzRellano = new THREE.SpotLight(0xcfe6dc, 0, 4, .9, .6, 1.6); luzRellano.position.set(0, PAH - .05, Z0 + .75); luzRellano.target.position.set(0, 0, Z0 + .6); luzRellano.castShadow = true; luzRellano.shadow.mapSize.set(1024, 1024); scene.add(luzRellano, luzRellano.target);
const tuboRellano = caja(.07, .04, 1.18, tuboOnMat, 0, PAH - .065, Z0 + .75, pasillo, false);
const luzSalida = new THREE.PointLight(0x2cff7a, .7, 3, 2); luzSalida.position.set(PA / 2 - .25, 2.2, Z0 + 28); pasillo.add(luzSalida);

// =====================================================================
// PERSONAJES
// =====================================================================
const piel = std({ color: 0xc8987c, roughness: .55 });
// --- Protagonista (visto en la cámara de seguridad): abrigo oscuro, pelo corto
function capsula(r, l, m, seg = 14) { const me = new THREE.Mesh(new THREE.CapsuleGeometry(r, l, 6, seg), m); me.castShadow = me.receiveShadow = true; return me; }
function pieza(p, x, y, z) { const g = new THREE.Group(); g.position.set(x, y, z); p.add(g); return g; }
function crearProta() {
  const J = { raiz: new THREE.Group() }; const abrigo = std({ color: 0x2d3138, roughness: .85 }), pant = std({ color: 0x1d2433, roughness: .85 }), zap = std({ color: 0x1b1b1b, roughness: .5 });
  J.cadera = pieza(J.raiz, 0, .94, 0);
  J.pecho = pieza(J.cadera, 0, .26, 0);
  const torso = capsula(.18, .3, abrigo); torso.scale.set(1.08, 1, .7); torso.position.y = .02; J.pecho.add(torso);
  const faldon = new THREE.Mesh(new THREE.CylinderGeometry(.19, .23, .42, 20), abrigo); faldon.scale.z = .7; faldon.position.y = -.33; faldon.castShadow = true; J.pecho.add(faldon);
  const cuello = new THREE.Mesh(new THREE.TorusGeometry(.085, .035, 8, 20), abrigo); cuello.rotation.x = Math.PI / 2; cuello.position.y = .27; J.pecho.add(cuello);
  J.cuello = pieza(J.pecho, 0, .3, 0);
  J.cabeza = pieza(J.cuello, 0, .1, 0);
  const cr = new THREE.Mesh(new THREE.SphereGeometry(.11, 28, 20), piel); cr.scale.set(.88, 1.12, 1); cr.position.y = .1; cr.castShadow = true; J.cabeza.add(cr);
  const pelo = new THREE.Mesh(new THREE.SphereGeometry(.115, 28, 16, 0, Math.PI * 2, 0, Math.PI * .55), std({ color: 0x1c1612, roughness: .95 })); pelo.scale.set(.92, 1.1, 1.04); pelo.position.set(0, .12, -.01); pelo.rotation.x = -.35; J.cabeza.add(pelo);
  for (const s of [-1, 1]) { const o = new THREE.Mesh(new THREE.SphereGeometry(.02, 10, 8), piel); o.scale.set(.5, 1, .8); o.position.set(s * .1, .1, 0); J.cabeza.add(o);
    const ojo = new THREE.Mesh(new THREE.SphereGeometry(.012, 10, 8), std({ color: 0x1a120c, roughness: .3 })); ojo.scale.z = .5; ojo.position.set(s * .035, .115, .098); J.cabeza.add(ojo);
    const ceja = new THREE.Mesh(new THREE.BoxGeometry(.035, .008, .01), std({ color: 0x1c1612 })); ceja.position.set(s * .035, .14, .1); J.cabeza.add(ceja); }
  const nariz = new THREE.Mesh(new THREE.ConeGeometry(.014, .04, 8), piel); nariz.position.set(0, .085, .11); nariz.rotation.x = Math.PI / 2.3; J.cabeza.add(nariz);
  const boca = new THREE.Mesh(new THREE.BoxGeometry(.035, .006, .01), std({ color: 0x5a2e28 })); boca.position.set(0, .05, .1); J.cabeza.add(boca);
  for (const s of [-1, 1]) {
    const lado = s < 0 ? 'D' : 'I';
    const h = pieza(J.pecho, s * .21, .22, 0); const b = capsula(.055, .25, abrigo); b.position.y = -.15; h.add(b);
    const c = pieza(h, 0, -.3, 0); const a = capsula(.05, .22, abrigo); a.position.y = -.13; c.add(a);
    const m = pieza(c, 0, -.28, 0); const mm = capsula(.035, .05, piel); mm.scale.z = .6; mm.position.y = -.03; m.add(mm);
    J['hombro' + lado] = h; J['codo' + lado] = c;
    const mu = pieza(J.cadera, s * .1, -.02, 0); const ms = capsula(.075, .33, pant); ms.position.y = -.22; mu.add(ms);
    const ro = pieza(mu, 0, -.44, 0); const sh = capsula(.06, .33, pant); sh.position.y = -.2; ro.add(sh);
    const pie = capsula(.05, .16, zap); pie.rotation.x = Math.PI / 2; pie.scale.set(1, 1, .75); pie.position.set(0, -.45, .05); ro.add(pie);
    J['muslo' + lado] = mu; J['rodilla' + lado] = ro;
  }
  return J;
}
const prota = crearProta(); prota.raiz.position.set(0, 0, -.25); scene.add(prota.raiz);

// --- Mano en primer plano (pulsando botones)
function crearMano() {
  const g = new THREE.Group();
  const manga = new THREE.Mesh(new THREE.CylinderGeometry(.045, .05, .35, 20), std({ color: 0x2d3138, roughness: .9 })); manga.rotation.x = Math.PI / 2; manga.position.z = -.24; g.add(manga);
  const puno = new THREE.Mesh(new THREE.CylinderGeometry(.038, .042, .05, 20), piel); puno.rotation.x = Math.PI / 2; puno.position.z = -.07; g.add(puno);
  const palma = capsula(.032, .05, piel, 18); palma.rotation.x = Math.PI / 2; palma.scale.set(1.25, 1, .62); palma.position.z = -.02; g.add(palma);
  const dedo = (x, y, rot, largo, flex) => { const d = new THREE.Group(); d.position.set(x, y, .025); d.rotation.set(flex, rot, 0); g.add(d);
    const f1 = capsula(.0085, largo * .5, piel, 10); f1.rotation.x = Math.PI / 2; f1.position.z = largo * .3; d.add(f1);
    const d2 = pieza(d, 0, 0, largo * .6); d2.rotation.x = flex * .9; const f2 = capsula(.0078, largo * .4, piel, 10); f2.rotation.x = Math.PI / 2; f2.position.z = largo * .22; d2.add(f2);
    const una = new THREE.Mesh(new THREE.SphereGeometry(.007, 10, 6), std({ color: 0xe3b9a6, roughness: .3 })); una.scale.set(1, .5, 1.3); una.position.set(0, .005, largo * .4); d2.add(una); return d; };
  dedo(-.022, .004, 0, .085, 0);               // índice estirado
  dedo(-.004, -.006, 0, .08, 1.6); dedo(.013, -.008, 0, .074, 1.7); dedo(.028, -.008, .1, .062, 1.75);
  const pulgar = dedo(-.024, -.02, -.25, .05, 1.25); pulgar.rotation.z = .4;
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  return g;
}
const manoReal = crearMano(); const mano = new THREE.Group(); mano.add(manoReal); manoReal.position.set(.022, -.004, -.112); scene.add(mano); mano.visible = false;

// --- Cabeza esculpida: cuencas, pómulos, nariz, boca y mandíbula desplazando una esfera
function cabezaEsculpida(material) {
  const g = new THREE.SphereGeometry(.1, 96, 72); const pos = g.attributes.position, v = new THREE.Vector3();
  const rasgos = [ // [x, y, z, radio, amplitud]
    [.032, .028, .085, .024, -.018], [-.032, .028, .085, .024, -.018],      // cuencas de los ojos
    [.032, .058, .085, .022, .005], [-.032, .058, .085, .022, .005],        // arco superciliar
    [0, -.008, .096, .017, .024], [0, .02, .093, .013, .012],               // nariz
    [.056, 0, .068, .026, .009], [-.056, 0, .068, .026, .009],              // pómulos
    [.046, -.042, .072, .026, -.012], [-.046, -.042, .072, .026, -.012],    // mejillas hundidas
    [0, -.105, .065, .03, .007],                                            // barbilla
    [.076, .045, .02, .03, -.007], [-.076, .045, .02, .03, -.007],          // sienes
  ];
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i); v.x *= .82; v.y *= 1.3; v.z *= .95;
    if (v.y < -.02) v.x *= 1 - .28 * smooth(-.02, -.12, v.y);              // mandíbula estrecha
    const n = v.clone().normalize(); let d = 0;
    for (const [x, y, z, r, a] of rasgos) { const q = (v.x - x) ** 2 + (v.y - y) ** 2 + (v.z - z) ** 2; d += a * Math.exp(-q / (r * r)); }
    d += -.004 * Math.exp(-((v.x / .034) ** 2) - (((v.y + .056) / .007) ** 2)) * (v.z > 0 ? 1 : 0); // línea de la boca
    v.addScaledVector(n, d); pos.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, material); m.castShadow = m.receiveShadow = true; return m;
}

// --- La figura: alta, abrigo negro largo, pelo negro lacio, cara pálida
function crearFigura() {
  const J = { raiz: new THREE.Group() }; const negro = std({ color: 0x0c0c0e, roughness: .95 }); const palida = std({ color: 0x77736b, roughness: .72 });
  const perfil = []; for (let i = 0; i <= 12; i++) { const y = i / 12; perfil.push(new THREE.Vector2(.2 + .1 * (1 - y) + .03 * Math.sin(y * 9), y * 1.45)); }
  const abrigo = new THREE.Mesh(new THREE.LatheGeometry(perfil, 28), negro); abrigo.scale.z = .7; abrigo.castShadow = true; J.raiz.add(abrigo);
  J.pecho = pieza(J.raiz, 0, 1.45, 0);
  const hombros = capsula(.13, .26, negro); hombros.rotation.z = Math.PI / 2; hombros.scale.set(1, 1, .7); J.pecho.add(hombros);
  J.cuello = pieza(J.pecho, 0, .1, .02); const cu = capsula(.038, .09, palida); cu.position.y = .06; J.cuello.add(cu);
  const solapa = new THREE.Mesh(new THREE.CylinderGeometry(.065, .1, .12, 20, 1, true), negro); solapa.position.y = .03; solapa.material.side = THREE.DoubleSide; J.cuello.add(solapa);
  J.cabeza = pieza(J.cuello, 0, .15, 0);
  const cr = cabezaEsculpida(palida); cr.position.y = .1; J.cabeza.add(cr);
  J.ojos = [-1, 1].map(s => { const o = new THREE.Mesh(new THREE.SphereGeometry(.0125, 20, 14), std({ color: 0x020202, roughness: .05, metalness: 0 }));
    o.position.set(s * .032, .128, .064); o.scale.set(1, .85, .8); J.cabeza.add(o); return o; });
  J.boca = new THREE.Mesh(new THREE.SphereGeometry(.03, 20, 12), new THREE.MeshBasicMaterial({ color: 0x030101 })); J.boca.scale.set(1.1, .1, .35); J.boca.position.set(0, .044, .082); J.cabeza.add(J.boca);
  // pelo: mechones largos que caen delante y detrás
  const peloM = std({ color: 0x060606, roughness: .78, metalness: 0 }); const rp = prng(77);
  J.pelo = [];
  for (let i = 0; i < 90; i++) {
    const a = (i / 90) * Math.PI * 2, frente = Math.cos(a) > .55;
    if (frente && Math.abs(Math.sin(a)) < .45) continue; // la cara queda al descubierto entre dos cortinas de pelo
    const largo = .5 + rp() * .4;
    const m = capsula(.006 + rp() * .007, largo, peloM, 6); m.geometry.translate(0, -largo / 2, 0);
    const g = pieza(J.cabeza, Math.sin(a) * .085, .21, Math.cos(a) * .08);
    g.rotation.set(-Math.cos(a) * (frente ? .05 : .22), 0, Math.sin(a) * .2 + (rp() - .5) * .1); g.add(m);
    J.pelo.push(g);
  }
  const casquete = new THREE.Mesh(new THREE.SphereGeometry(.098, 24, 16, 0, Math.PI * 2, 0, Math.PI * .42), peloM); casquete.scale.set(.86, 1.3, .98); casquete.position.set(0, .14, -.008); casquete.rotation.x = -.2; J.cabeza.add(casquete);
  // brazos largos colgando, manos pálidas con dedos largos
  for (const s of [-1, 1]) {
    const h = pieza(J.pecho, s * .2, -.02, 0); const b = capsula(.05, .55, negro); b.position.y = -.32; h.add(b);
    const m = pieza(h, 0, -.66, 0); const p = capsula(.025, .05, palida); p.scale.z = .5; p.position.y = -.03; m.add(p);
    for (let d = 0; d < 4; d++) { const dd = capsula(.006, .11, palida, 6); dd.position.set((d - 1.5) * .011, -.12, 0); dd.rotation.z = (d - 1.5) * .05; m.add(dd); }
    J['hombro' + (s < 0 ? 'D' : 'I')] = h;
  }
  J.raiz.traverse(o => { if (o.isMesh) o.castShadow = true; });
  return J;
}
const fig = crearFigura(); scene.add(fig.raiz);

// =====================================================================
// POSPROCESADO
// =====================================================================
const composer = new EffectComposer(renderer); composer.setSize(W * ESCALA, H * ESCALA);
composer.addPass(new RenderPass(scene, camera));
const bokeh = new BokehPass(scene, camera, { focus: 1, aperture: .004, maxblur: .006 }); composer.addPass(bokeh);
const bloom = new UnrealBloomPass(new THREE.Vector2(W * ESCALA / 2, H * ESCALA / 2), .45, .5, .85); composer.addPass(bloom);
const post = new ShaderPass({
  uniforms: { tDiffuse: { value: null }, semilla: { value: 0 }, cctv: { value: 0 }, negro: { value: 0 }, flash: { value: 0 }, res: { value: new THREE.Vector2(W, H) } },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
  fragmentShader: `uniform sampler2D tDiffuse; uniform float semilla, cctv, negro, flash; uniform vec2 res; varying vec2 vUv;
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)) + semilla*17.3)*43758.5453); }
    void main(){
      vec2 uv = vUv; vec2 d = uv-.5;
      if (cctv > .5) { uv = .5 + d*(1. - .22*dot(d,d)); uv = floor(uv*vec2(540.,960.))/vec2(540.,960.); }   // ojo de pez y baja resolución
      vec2 dd = uv-.5; float r = length(dd);
      float ca = cctv > .5 ? .004 : .0016;
      vec3 c = vec3(texture2D(tDiffuse, uv - dd*ca).r, texture2D(tDiffuse, uv).g, texture2D(tDiffuse, uv + dd*ca).b);
      float l = dot(c, vec3(.299,.587,.114));
      if (cctv > .5) { c = vec3(l)*vec3(.86,1.,.9)*1.25; c *= .92 + .08*sin(uv.y*res.y*1.6); c += (h(uv*res)-.5)*.16; }
      else { c = mix(vec3(l), c, .82); c = mix(c, c*vec3(.92,1.02,1.06), .5*(1.-l)); c += (h(uv*res)-.5)*.055; }
      c *= 1. - 1.25*pow(r, 2.4);
      c = c*(1.-negro) + flash;
      gl_FragColor = vec4(c, 1.); }`
});
composer.addPass(post);
composer.addPass(new OutputPass());

// =====================================================================
// HISTORIA
// =====================================================================
const T = {
  pulsa7: P(4, 'septimo').s - .1,
  baja: P(6, 'baja').s,
  m1: P(7, 'uno').s, m2: P(7, 'dos').s, m3: P(7, 'tres').s,
  abre1: P(9, 'abren').s - .3,
  alguien: P(11, 'alguien').s, mirando: P(11, 'mirandote').s,
  c1: P(12, 'una').s, c2: P(12, 'dos').s, c3: P(12, 'tres').s,
  cierra: P(13, 'cierran').s - .2,
  sube: L(14).s,
  siete: P(15, 'siete').s - .15,
  abre2: P(15, 'abren').s - .3,
  delante: P(17, 'delante').s - .25,
  susto: P(18, 'casa').e + .05,
  loop: L(19).s - .05,
};

function estado(t) {
  const loop = t >= T.loop; const u = loop ? t - T.loop : t;
  const e = { puertas: 0, piso: '0', flecha: '', fig: null, luz: 1, pasilloLuz: 1, moviendo: 0, piso7: false };
  if (loop || t < L(3).s) { // gancho / bucle: puertas abiertas al sótano, figura al fondo
    e.puertas = 1; e.piso = '-3'; e.fig = { z: ZF - .45, giro: .35 * smooth(1.2, 3, u) };
    return e;
  }
  e.piso = t < T.m1 ? '0' : t < T.m2 ? '-1' : t < T.m3 ? '-2' : '-3';
  if (t >= T.baja && t < L(8).s + .3) e.flecha = 'abajo';
  e.moviendo = t >= T.baja - .4 && t < L(8).e ? 1 : 0;
  e.puertas = smooth(T.abre1, T.abre1 + 1.7, t) * (1 - smooth(T.cierra, T.cierra + 1.9, t));
  if (t >= T.alguien - .15 && t < T.cierra + 2) e.fig = { z: t > T.cierra + .9 ? ZF - 11 : ZF - .45, giro: .4 * smooth(T.mirando, T.mirando + 1.2, t) };
  if (t >= T.sube) { // sube hasta el 7
    const k = smooth(T.sube, T.siete, t); const n = Math.round(lerp(-3, 7, k)); e.piso = String(n); e.flecha = k < 1 ? 'arriba' : ''; e.moviendo = k < 1 ? 1 : 0;
    e.puertas = smooth(T.abre2, T.abre2 + 1.7, t); e.piso7 = true;
    if (t >= T.delante) e.fig = { z: Z0 + .55, giro: .25 + .15 * smooth(L(18).s, T.susto, t), cerca: true };
  }
  // parpadeos de la luz de la cabina
  const parpadeo = (a, b, f = 18) => t > a && t < b && hash(Math.floor(t * f)) < .45;
  if (parpadeo(L(8).e - .4, L(8).e + .3) || parpadeo(T.alguien - .3, T.alguien + .25) || parpadeo(T.cierra + .7, T.cierra + 1.1, 24) || parpadeo(T.delante - .35, T.delante + .05, 22)) e.luz = .05;
  if (t >= T.susto - .05) e.luz = t < T.susto + .35 ? (hash(Math.floor(t * 30)) < .5 ? 0 : 1.6) : 0;
  return e;
}

// =====================================================================
// CÁMARA Y PLANOS
// =====================================================================
const PLANOS = [
  [0, 'gancho'], [L(3).s, 'cctv'], [T.pulsa7 - .5, 'boton'], [L(5).s, 'display'], [L(8).s, 'cctv'], [L(9).s, 'puertas'],
  [L(10).s, 'pasillo'], [L(12).s, 'cerrar'], [L(13).s, 'cierre'], [L(14).s, 'cctv'], [T.siete - .2, 'display'], [T.abre2 - .1, 'puertas'],
  [L(16).s, 'pasillo2'], [T.delante, 'delante'], [L(18).s - .05, 'cara'], [T.loop, 'gancho'],
].map(([s, n]) => ({ s, n }));

let shake = 0;
function camara(t, e) {
  let pl = PLANOS[0]; for (const p of PLANOS) if (t >= p.s) pl = p;
  const i = PLANOS.indexOf(pl), dur = (PLANOS[i + 1]?.s ?? window.duracion) - pl.s, u = t - pl.s, k = clamp(u / dur);
  let pos, mira, fov = 50, foco = null, cctv = 0;
  const vibra = e.moviendo ? .0025 : 0;
  switch (pl.n) {
    case 'gancho': pos = V(0, 1.63, lerp(-.42, -.12, ease(clamp(u / 5)))); mira = V(0, 1.45, 20); fov = lerp(48, 34, ease(clamp(u / 5))); break;
    case 'cctv': pos = V(-.66, 2.22, .7); mira = V(.25, .75, -.55); fov = 92; cctv = 1; break;
    case 'boton': { const b = botones['7'].g.getWorldPosition(new THREE.Vector3()); pos = b.clone().add(V(-.2, .06, -.24 + .03 * k)); mira = b.clone().add(V(0, -.02, 0)); fov = 34; foco = pos.distanceTo(b); break; }
    case 'display': pos = V(BX - .1, 1.6, BZ - .3 + .04 * k); mira = V(BX - .005, 1.65, BZ); fov = 34; foco = .3; break;
    case 'puertas': pos = V(0, 1.62, -.32); mira = V(0, 1.38, 3); fov = 52; break;
    case 'pasillo': pos = V(0, 1.62, lerp(-.25, .2, ease(k))); mira = V(0, 1.42, 22); fov = lerp(46, 22, ease(k)); break;
    case 'cerrar': { const b = botones['▶◀'].g.getWorldPosition(new THREE.Vector3()); pos = b.clone().add(V(-.17, .05, -.2)); mira = b.clone(); fov = 34; foco = pos.distanceTo(b); break; }
    case 'cierre': pos = V(0, 1.6, -.3); mira = V(0, 1.4, 12); fov = lerp(44, 36, k); break;
    case 'pasillo2': pos = V(0, 1.62, lerp(-.3, -.1, k)); mira = V(0, 1.42, 18); fov = lerp(48, 40, k); break;
    case 'delante': pos = V(0, 1.58, lerp(-.3, -.22, k)); mira = V(0, 1.95, 1.5); fov = 54; break;
    case 'cara': pos = V(.02, 1.74, lerp(.42, .62, ease(k))); mira = V(0, 1.98, 1.5); fov = 46; foco = .85; break;
  }
  shake = t >= T.susto && t < T.loop ? .02 * (1 - smooth(T.susto, T.susto + 1.2, t)) : 0;
  camera.position.copy(pos).add(V(Math.sin(t * 1.1) * .006 + Math.sin(t * 93) * (vibra + shake), Math.sin(t * .8) * .005 + Math.sin(t * 71) * (vibra + shake), 0));
  camera.fov = fov; camera.lookAt(mira); camera.updateProjectionMatrix();
  bokeh.enabled = foco !== null; if (foco) bokeh.uniforms.focus.value = foco;
  post.uniforms.cctv.value = cctv;
  return pl.n;
}

// =====================================================================
// ANIMACIÓN POR FOTOGRAMA
// =====================================================================
const subs = document.getElementById('subs'), negroDiv = document.getElementById('negro');
document.getElementById('marca').textContent = guion.cuenta || '';
const cctvDiv = document.createElement('div'); cctvDiv.id = 'cctv'; document.body.appendChild(cctvDiv);
Object.assign(cctvDiv.style, { position: 'absolute', left: '64px', top: '120px', right: '64px', fontFamily: '"Courier New", monospace', fontSize: '40px', color: 'rgba(235,255,240,.85)', textShadow: '0 0 6px rgba(0,0,0,.9)', fontWeight: 'bold', lineHeight: '1.3' });

function animar(t) {
  const e = estado(t);
  // puertas
  const ab = ease(e.puertas);
  puertaI.position.x = -PW / 4 - ab * (PW / 2 - .02); puertaD.position.x = PW / 4 + ab * (PW / 2 - .02);
  pasillo.visible = ab > .001;
  // LED
  pintarLED(e.piso, e.flecha);
  // luces
  const fl = hash(Math.floor(t * 9)) < .22 ? (hash(Math.floor(t * 33)) < .5 ? .15 : .6) : 1; // fluorescente del fondo que parpadea
  const lc = e.luz; luzCabina.intensity = 9 * lc; focoCabina.intensity = 10 * lc; difusorMat.emissiveIntensity = 1.6 * lc;
  derrame.intensity = (e.fig && e.fig.cerca ? 0 : 14) * lc * ab;
  luzRellano.intensity = e.fig && e.fig.cerca ? 16 * fl * (lc > .5 ? 1 : .3) : 0;
  if (e.fig && e.fig.cerca) { luzCabina.intensity *= .45; focoCabina.intensity *= .3; }
  const fondoOn = !(e.piso7 && t < T.delante) || true;
  luzFondo.intensity = 55 * fl * (fondoOn ? 1 : 0); tuboOnMat.emissiveIntensity = 3 * fl; rebote.intensity = 2 * fl;
  // botones encendidos
  const on7 = t >= T.pulsa7 + .25 && t < T.siete + 1 && t < T.loop;
  botones['7'].luzAro.material.emissiveIntensity = on7 ? 3 : 0;
  const pulsos = [T.c1, T.c2, T.c3].some(c => t >= c - .05 && t < c + .2);
  botones['▶◀'].luzAro.material.emissiveIntensity = pulsos ? 3 : 0;
  botones['▶◀'].cara.position.z = pulsos ? -.003 : .004; botones['7'].cara.position.z = t >= T.pulsa7 + .2 && t < T.pulsa7 + .4 ? -.003 : .004;
  // mano: pulsa el 7 / pulsa cerrar tres veces
  mano.visible = false;
  const apunta = (nombre, tp) => { const b = botones[nombre].g.getWorldPosition(new THREE.Vector3());
    const d = Math.min(Math.abs(t - tp - .1), .5); const prof = d < .12 ? 0 : (d - .12) * .5;
    mano.visible = true; mano.position.copy(b).add(V(0, 0, -.006 - prof)); mano.rotation.set(.1, .2, 0); };
  if (t > T.pulsa7 - .6 && t < T.pulsa7 + .7) apunta('7', T.pulsa7 + .1);
  for (const c of [T.c1, T.c2, T.c3]) if (t > c - .28 && t < c + .26) apunta('▶◀', c);
  // protagonista (solo en la cámara de seguridad)
  const sube = t >= T.sube && t < T.loop;
  prota.raiz.visible = true;
  prota.raiz.position.set(sube ? .05 : 0, 0, sube ? -.52 : -.22);
  prota.pecho.rotation.x = sube ? -.12 : 0;
  prota.cabeza.rotation.set(t > L(7).s && t < L(9).s ? -.45 : sube ? -.35 : .05, 0, sube ? .08 : 0);
  const resp = Math.sin(t * (sube ? 4.5 : 2.2)) * .012; prota.pecho.scale.set(1 + resp, 1 + resp * .5, 1 + resp);
  prota.hombroI.rotation.set(sube ? .1 : .05, 0, .1); prota.hombroD.rotation.set(.05, 0, -.1);
  prota.codoI.rotation.x = -.2; prota.codoD.rotation.x = -.25;
  // figura
  fig.raiz.visible = !!e.fig;
  if (e.fig) {
    fig.raiz.position.set(e.fig.cerca ? .04 : .12, 0, e.fig.z); fig.raiz.rotation.y = Math.PI;
    fig.cabeza.rotation.set(e.fig.cerca ? .25 : .05, 0, e.fig.giro);
    fig.cuello.rotation.x = e.fig.cerca ? .2 : 0;
    fig.pecho.rotation.x = e.fig.cerca ? .12 : 0;
    const habla = t > L(18).s && t < T.susto ? .5 + .5 * Math.sin(t * 24) * Math.sin(t * 7) : 0;
    const grito = smooth(T.susto, T.susto + .2, t);
    fig.boca.scale.set(1.1 + .4 * grito, .1 + .45 * habla + 2.4 * grito, .35);
    fig.pelo.forEach((p, i) => p.rotation.z += Math.sin(t * .7 + i) * .0008);
  }
  // fundido a negro tras el susto
  post.uniforms.negro.value = t > T.susto + .6 && t < T.loop ? smooth(T.susto + .6, T.susto + .9, t) * (1 - smooth(T.loop - .2, T.loop, t)) : 0;
  post.uniforms.flash.value = t >= T.susto && t < T.susto + .08 ? .35 : 0;
  return e;
}

// ---------- subtítulos ----------
function trozos(lin) {
  const out = []; let cur = [];
  for (const p of lin.palabras) { cur.push(p); const txt = cur.map(x => x.w).join(' ');
    if (cur.length >= 3 || txt.length > 15 || /[.,:!?…]$/.test(p.w)) { out.push(cur); cur = []; } }
  if (cur.length) out.push(cur); return out;
}
let ultimo = '';
function subtitulos(t, plano) {
  let lin = null; for (const l of tiempos.lineas) if (t >= l.s - .05) lin = l;
  let html = '';
  const g = lin && guion.lineas.find(x => x.id === lin.id);
  if (lin && t < lin.e + Math.min(.5, g.pausa)) {
    const gr = trozos(lin); let tr = gr[0]; for (const x of gr) if (t >= x[0].s - .05) tr = x;
    const act = lin.palabras.filter(q => t >= q.s - .04).at(-1);
    html = tr.map(p => { const on = p === act, dicho = !on && t >= p.s; const pop = on ? 1 + .1 * (1 - smooth(0, .12, t - p.s)) : 1;
      return `<span class="${on ? 'on' : dicho ? 'dicho' : ''}" style="transform:scale(${pop.toFixed(3)})">${p.w}</span>`; }).join(' ');
    subs.className = lin.efecto === 'demonio' ? 'demonio' : '';
  }
  if (html !== ultimo) { subs.innerHTML = html; ultimo = html; }
  // rótulo de cámara de seguridad
  if (plano === 'cctv') { const s = 3 * 3600 + 4 * 60 + 12 + Math.floor(t); const hh = String(Math.floor(s / 3600)).padStart(2, '0'), mm = String(Math.floor(s / 60) % 60).padStart(2, '0'), ss = String(s % 60).padStart(2, '0');
    cctvDiv.innerHTML = `CAM 02 · ASCENSOR<br>${hh}:${mm}:${ss}<span style="float:right;color:#ff3b30">${Math.floor(t * 2) % 2 ? '●' : '&nbsp;'} REC</span>`; cctvDiv.style.display = 'block'; }
  else cctvDiv.style.display = 'none';
}

let frame = 0;
window.renderAt = async (t) => {
  const e = animar(t);
  const plano = camara(t, e);
  prota.raiz.visible = plano === 'cctv';
  post.uniforms.semilla.value = (frame++ % 997) * .37 + t;
  subtitulos(t, plano);
  composer.render();
  await new Promise(r => requestAnimationFrame(() => r()));
  return true;
};
await document.fonts.ready;
window.listo = true;
if (Q.get('t')) window.renderAt(parseFloat(Q.get('t')));
