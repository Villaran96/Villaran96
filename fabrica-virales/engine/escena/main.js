// Escena 3D del episodio "bosque": bosque nocturno, protagonista con linterna y criatura.
// Todo es procedural (nada descargado): personajes articulados, bosque, luces y cámara.
// Se controla con window.renderAt(t) para renderizar fotograma a fotograma de forma determinista.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

const Q = new URLSearchParams(location.search);
const PROYECTO = Q.get('proyecto');
const ESTILO = Q.get('estilo') || 'cine';           // clasico | cine | pesadilla
const ESCALA = parseFloat(Q.get('escala') || '1');  // <1 para previsualizar rápido
const W = 1080, H = 1920;
const CINE = ESTILO !== 'clasico';

// ---------- utilidades ----------
function prng(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const rnd = prng(20261210);
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a, b, k) => a + (b - a) * k;
const smooth = (a, b, x) => { const k = clamp((x - a) / (b - a)); return k * k * (3 - 2 * k); };
const ease = k => k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
const V = (x, y, z) => new THREE.Vector3(x, y, z);

// ---------- datos del guion ----------
const guion = await (await fetch(`/${PROYECTO}/guion.json`)).json();
let tiempos;
try { tiempos = await (await fetch(`/${PROYECTO}/build/tiempos.json`)).json(); }
catch { // tiempos estimados mientras no exista la locución
  let t = 0.35; tiempos = { lineas: [] };
  for (const l of guion.lineas) {
    const ws = l.texto.split(' '); const d = l.texto.length * 0.068; let a = t;
    const pal = ws.map(w => { const s = a; a += d * (w.length + 1) / (l.texto.length + 1); return { w, s, e: a }; });
    tiempos.lineas.push({ id: l.id, texto: l.texto, s: t, e: t + d, palabras: pal, efecto: l.efecto });
    t += d + l.pausa;
  }
  tiempos.duracion = t;
}
const L = id => tiempos.lineas.find(l => l.id === id);
const palabra = (id, w) => L(id).palabras.find(p => p.w.toLowerCase().startsWith(w)) || L(id).palabras.at(-1);
window.duracion = tiempos.duracion;
window.inicioLinea = id => L(id).s;

// ---------- renderer ----------
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(1);
renderer.setSize(W * ESCALA, H * ESCALA, false);
renderer.domElement.style.width = W + 'px'; renderer.domElement.style.height = H + 'px';
renderer.shadowMap.enabled = CINE;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = CINE ? 1.75 : 1.5;
document.body.insertBefore(renderer.domElement, document.body.firstChild);

const scene = new THREE.Scene();
const FOG = new THREE.Color(ESTILO === 'pesadilla' ? 0x121a14 : 0x16202a);
scene.background = FOG.clone();
scene.fog = new THREE.FogExp2(FOG, CINE ? 0.05 : 0.04);
const camera = new THREE.PerspectiveCamera(52, W / H, 0.05, 120);

// ---------- materiales ----------
function mat(color, rough = 0.85, extra = {}) {
  return CINE ? new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0, ...extra })
              : new THREE.MeshLambertMaterial({ color, flatShading: true, ...extra });
}
function canvasTex(w, h, draw, rep = 1) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep, rep);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

// ---------- suelo ----------
const sueloTex = canvasTex(512, 512, (g, w, h) => {
  const r = prng(7); g.fillStyle = '#3d3226'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 9000; i++) { // tierra y hojas secas
    const x = r() * w, y = r() * h, s = 1 + r() * 3.2, k = r();
    g.fillStyle = k < .45 ? `rgba(${60 + r() * 40},${40 + r() * 25},${22 + r() * 10},.8)` : k < .8 ? `rgba(${70 + r() * 35},${48 + r() * 22},${28},.7)` : `rgba(20,16,12,.7)`;
    g.save(); g.translate(x, y); g.rotate(r() * 6.3); g.fillRect(-s, -s * .45, s * 2, s * .9); g.restore();
  }
  for (let i = 0; i < 60; i++) { // ramitas
    g.strokeStyle = `rgba(${45 + r() * 30},${33 + r() * 20},20,.9)`; g.lineWidth = 1 + r() * 1.5;
    const x = r() * w, y = r() * h, a = r() * 6.3, l = 10 + r() * 30; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
  }
}, 40);
const suelo = new THREE.Mesh(new THREE.PlaneGeometry(160, 160), mat(0xffffff, 1, { map: sueloTex }));
suelo.rotation.x = -Math.PI / 2; suelo.receiveShadow = true; scene.add(suelo);

// ---------- bosque ----------
const CAMINO = z => Math.sin(z * 0.08) * 0.6; // ligera curva del sendero
const cortezaTex = canvasTex(128, 512, (g, w, h) => {
  const r = prng(3); g.fillStyle = '#4a4038'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 400; i++) { g.fillStyle = `rgba(${r() < .5 ? 15 : 70},${r() < .5 ? 12 : 58},${r() < .5 ? 10 : 46},${.25 + r() * .4})`; g.fillRect(r() * w, r() * h, 1 + r() * 4, 20 + r() * 90); }
});
cortezaTex.repeat.set(2, 3);
const troncos = [];
for (let i = 0; i < 900; i++) {
  const x = (rnd() - .5) * 90, z = 30 - rnd() * 100;
  const dCamino = Math.abs(x - CAMINO(z));
  if (z > -40 && z < 18 && dCamino < 1.7) continue;
  if (Math.hypot(x - 2.2, z + 21) < 2.2) continue; // claro donde ocurre el final
  troncos.push({ x, z, r: .12 + rnd() * .26, h: 9 + rnd() * 9, inc: (rnd() - .5) * .06, rot: rnd() * 6 });
}
const geoTronco = new THREE.CylinderGeometry(.7, 1, 1, CINE ? 10 : 6, 1); geoTronco.translate(0, .5, 0);
const bosque = new THREE.InstancedMesh(geoTronco, mat(0xffffff, .95, { map: cortezaTex }), troncos.length);
const m4 = new THREE.Matrix4(), qq = new THREE.Quaternion(), ee = new THREE.Euler();
troncos.forEach((t, i) => {
  ee.set(t.inc, t.rot, t.inc * .7); qq.setFromEuler(ee);
  m4.compose(V(t.x, 0, t.z), qq, V(t.r, t.h, t.r)); bosque.setMatrixAt(i, m4);
});
bosque.castShadow = bosque.receiveShadow = CINE; scene.add(bosque);
// ramas muertas
const ramas = new THREE.InstancedMesh(new THREE.CylinderGeometry(.02, .05, 1, 5).translate(0, .5, 0), mat(0x2a221b, .95), 1400);
for (let i = 0; i < 1400; i++) {
  const t = troncos[Math.floor(rnd() * troncos.length)];
  const y = 2.2 + rnd() * (t.h - 3), a = rnd() * 6.3, l = .6 + rnd() * 1.8;
  ee.set(0, a, 1.0 + rnd() * .9); qq.setFromEuler(ee);
  m4.compose(V(t.x + Math.cos(a) * t.r * .8, y, t.z - Math.sin(a) * t.r * .8), qq, V(1 + rnd(), l, 1 + rnd())); ramas.setMatrixAt(i, m4);
}
ramas.castShadow = CINE; scene.add(ramas);
// arbustos y helechos bajos
const arbustos = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, CINE ? 1 : 0), mat(0x1c2617, .9, CINE ? { flatShading: true } : {}), 380);
for (let i = 0; i < 380; i++) {
  let x = (rnd() - .5) * 70, z = 25 - rnd() * 90;
  if (Math.abs(x - CAMINO(z)) < 1.9 && z > -40 && z < 18) x += 4 * Math.sign(x || 1);
  const s = .25 + rnd() * .55; ee.set(0, rnd() * 6, 0); qq.setFromEuler(ee);
  m4.compose(V(x, s * .3, z), qq, V(s * 1.4, s * .7, s * 1.2)); arbustos.setMatrixAt(i, m4);
}
arbustos.castShadow = arbustos.receiveShadow = CINE; scene.add(arbustos);
// troncos caídos
for (let i = 0; i < 14; i++) {
  const x = (rnd() < .5 ? -1 : 1) * (2.2 + rnd() * 9), z = 10 - rnd() * 50;
  const m = new THREE.Mesh(new THREE.CylinderGeometry(.18, .22, 3 + rnd() * 3, 8), mat(0x2f261e, .95, { map: cortezaTex }));
  m.position.set(x, .18, z); m.rotation.set(Math.PI / 2, 0, rnd() * 3); m.castShadow = m.receiveShadow = CINE; scene.add(m);
}

// ---------- luces ----------
const hemi = new THREE.HemisphereLight(0x7d93b5, 0x2a2018, CINE ? 1.5 : 2.2); scene.add(hemi);
const luna = new THREE.DirectionalLight(0xa9c0e6, CINE ? 2.4 : 2.6);
luna.position.set(-8, 14, 6); luna.castShadow = CINE;
luna.shadow.mapSize.set(2048, 2048); Object.assign(luna.shadow.camera, { left: -10, right: 10, top: 10, bottom: -10, near: 1, far: 40 });
luna.shadow.bias = -0.0008; luna.shadow.normalBias = 0.03;
scene.add(luna, luna.target);
const relleno = new THREE.PointLight(0xa0b0cc, 5, 9, 1.6); scene.add(relleno); // luz de relleno que sigue a cámara

// ---------- personajes articulados ----------
function capsula(r, l, m, seg = CINE ? 14 : 6) {
  const g = new THREE.CapsuleGeometry(r, l, CINE ? 6 : 2, seg); const me = new THREE.Mesh(g, m);
  me.castShadow = CINE; me.receiveShadow = CINE; return me;
}
function pieza(padre, x, y, z) { const g = new THREE.Group(); g.position.set(x, y, z); padre.add(g); return g; }

function crearPersona(o) {
  const k = o.alto / 1.78, raiz = new THREE.Group();
  const piel = mat(o.piel, .6), ropa = mat(o.ropa, .9), pant = mat(o.pantalon, .85), zap = mat(o.zapato, .6);
  const J = { raiz };
  J.cadera = pieza(raiz, 0, .94 * k, 0);
  const pelvis = capsula(.15 * k, .08 * k, pant); pelvis.rotation.z = Math.PI / 2; pelvis.scale.set(1, 1, .75); J.cadera.add(pelvis);
  J.columna = pieza(J.cadera, 0, .06 * k, 0);
  J.pecho = pieza(J.columna, 0, .2 * k, 0);
  const torso = capsula(.17 * k * o.ancho, .26 * k, ropa); torso.scale.set(1.1, 1, .72); torso.position.y = .05 * k; J.pecho.add(torso);
  J.torso = torso;
  if (o.capucha) { const cap = new THREE.Mesh(new THREE.TorusGeometry(.1 * k, .045 * k, 8, 16), ropa); cap.rotation.x = Math.PI / 2.3; cap.position.set(0, .3 * k, -.05 * k); cap.castShadow = CINE; J.pecho.add(cap); }
  J.cuello = pieza(J.pecho, 0, .3 * k, 0);
  const lc = o.criatura ? .17 : .07; const cuello = capsula(.048 * k * (o.criatura ? .75 : 1), lc * k, piel); cuello.position.y = (lc / 2 + .005) * k; J.cuello.add(cuello);
  J.cabeza = pieza(J.cuello, 0, (lc + .04) * k, 0);
  const craneo = new THREE.Mesh(new THREE.SphereGeometry(.112 * k, CINE ? 28 : 8, CINE ? 20 : 6), piel);
  craneo.scale.set(.9, 1.12 * o.cabezaLarga, 1); craneo.position.y = .1 * k; craneo.castShadow = CINE; J.cabeza.add(craneo);
  const mandibula = new THREE.Mesh(new THREE.SphereGeometry(.085 * k, 16, 10), piel); mandibula.scale.set(.95, .7, .95); mandibula.position.set(0, .03 * k, .02 * k); if (o.criatura) J.cabeza.add(mandibula);
  if (o.pelo) { const pelo = new THREE.Mesh(new THREE.SphereGeometry(.12 * k, 28, 16, 0, Math.PI * 2, 0, Math.PI * .5), mat(o.pelo, .98)); pelo.scale.set(.93, 1.15, 1.02); pelo.position.set(0, .135 * k, -.01 * k); pelo.rotation.x = -.18; J.cabeza.add(pelo);
    const banda = new THREE.Mesh(new THREE.TorusGeometry(.104 * k, .016 * k, 8, 28), mat(o.pelo, .98)); banda.rotation.x = Math.PI / 2 - .18; banda.scale.set(1, 1.1, 1); banda.position.set(0, .14 * k, -.005 * k); J.cabeza.add(banda); }
  // cara
  const ojoM = new THREE.MeshStandardMaterial({ color: o.ojos, roughness: .2, emissive: o.ojosBrillo || 0x000000 });
  J.ojos = [-1, 1].map(s => {
    const g = pieza(J.cabeza, s * .037 * k, .118 * k, (o.criatura ? .094 : .1) * k);
    if (!o.criatura) { const b = new THREE.Mesh(new THREE.SphereGeometry(.016 * k, 14, 10), new THREE.MeshStandardMaterial({ color: 0xdcd6cc, roughness: .3 })); b.scale.set(1.2, .72, .5); g.add(b); }
    const p = new THREE.Mesh(new THREE.SphereGeometry((o.criatura ? .03 : .0095) * k, 12, 8), ojoM); p.position.z = (o.criatura ? -.004 : .0075) * k; p.scale.set(o.criatura ? .8 : 1, o.criatura ? 1.6 : 1, .5); if (o.criatura) g.rotation.z = s * .35; g.add(p);
    return g;
  });
  J.cejas = (o.criatura ? [] : [-1, 1]).map(s => { const c = new THREE.Mesh(new THREE.BoxGeometry(.035 * k, .007 * k, .01 * k), mat(o.criatura ? o.piel : 0x2a1d14)); c.position.set(s * .037 * k, .136 * k, .104 * k); J.cabeza.add(c); return c; });
  const nariz = new THREE.Mesh(new THREE.ConeGeometry(.014 * k, .045 * k, 6), piel); nariz.position.set(0, .085 * k, .108 * k); nariz.rotation.x = Math.PI / 2.3; J.cabeza.add(nariz);
  J.boca = new THREE.Mesh(new THREE.SphereGeometry(.022 * k, 12, 8), new THREE.MeshBasicMaterial({ color: 0x120607 }));
  J.boca.scale.set(o.criatura ? 1.1 : 1.2, .18, .4); J.boca.position.set(0, .05 * k, .1 * k); J.cabeza.add(J.boca);
  // brazos
  for (const s of [-1, 1]) {
    const lado = s < 0 ? 'D' : 'I'; // derecha = -x local (mirando a +z)
    const hombro = pieza(J.pecho, s * .2 * k * o.ancho, .24 * k, 0);
    const ub = capsula(.052 * k * o.grosor, .24 * k * o.brazo, ropaManga(o, ropa, piel)); ub.position.y = -.15 * k * o.brazo; hombro.add(ub);
    const codo = pieza(hombro, 0, -.3 * k * o.brazo, 0);
    const ab = capsula(.045 * k * o.grosor, .22 * k * o.brazo, o.criatura ? piel : ropa); ab.position.y = -.13 * k * o.brazo; codo.add(ab);
    const mano = pieza(codo, 0, -.27 * k * o.brazo, 0);
    const palma = capsula(.032 * k, .045 * k, piel); palma.scale.set(1, 1, .55); palma.position.y = -.03 * k; mano.add(palma);
    const dedos = [];
    for (let d = 0; d < (o.criatura ? 5 : 4); d++) {
      const dg = pieza(mano, (d - 1.5) * .016 * k, -.07 * k, .008 * k);
      const dm = capsula(.008 * k, (o.criatura ? .12 : .045) * k, piel, 6); dm.position.y = -(o.criatura ? .07 : .03) * k; dg.add(dm);
      dg.rotation.x = -.25; dedos.push(dg);
    }
    J['hombro' + lado] = hombro; J['codo' + lado] = codo; J['mano' + lado] = mano; J['dedos' + lado] = dedos;
  }
  // piernas
  for (const s of [-1, 1]) {
    const lado = s < 0 ? 'D' : 'I';
    const muslo = pieza(J.cadera, s * .095 * k, -.02 * k, 0);
    const mm = capsula(.075 * k * o.grosor, .32 * k * o.pierna, pant); mm.position.y = -.21 * k * o.pierna; muslo.add(mm);
    const rodilla = pieza(muslo, 0, -.43 * k * o.pierna, 0);
    const sm = capsula(.06 * k * o.grosor, .32 * k * o.pierna, pant); sm.position.y = -.2 * k * o.pierna; rodilla.add(sm);
    const tobillo = pieza(rodilla, 0, -.42 * k * o.pierna, 0);
    let pie;
    if (o.criatura) { pie = capsula(.035 * k, .16 * k, piel); pie.rotation.x = Math.PI / 2; pie.position.set(0, -.03 * k, .07 * k); }
    else { pie = capsula(.05 * k, .17 * k, zap, 12); pie.rotation.x = Math.PI / 2; pie.scale.set(1, 1, .8); pie.position.set(0, -.045 * k, .05 * k);
      const calcetin = capsula(.045 * k, .04 * k, mat(0xdedbd4, .9), 10); calcetin.position.y = -.005 * k; tobillo.add(calcetin);
      const suela = new THREE.Mesh(new THREE.BoxGeometry(.1 * k, .025 * k, .27 * k), mat(0xcfccc4, .7)); suela.position.set(0, -.083 * k, .05 * k); tobillo.add(suela); }
    tobillo.add(pie);
    J['muslo' + lado] = muslo; J['rodilla' + lado] = rodilla; J['tobillo' + lado] = tobillo;
  }
  J.k = k;
  return J;
}
function ropaManga(o, ropa, piel) { return o.criatura ? piel : ropa; }

// Protagonista: chaval con sudadera granate, vaqueros y zapatillas blancas
const P = crearPersona({ alto: 1.78, piel: 0xc99a7e, ropa: 0x7a1f26, pantalon: 0x22324f, zapato: 0xefefec, pelo: 0x26292e, ojos: 0x1a0f08, ancho: 1, grosor: 1, brazo: 1, pierna: 1, cabezaLarga: 1, capucha: true });
scene.add(P.raiz);
// Criatura: alta, delgadísima, piel gris pálida, ojos negros
const C = crearPersona({ alto: 2.15, piel: 0x86877c, ropa: 0x86877c, pantalon: 0x7d7d72, zapato: 0x7d7d72, ojos: 0x000000, ojosBrillo: 0x000000, ancho: .78, grosor: .62, brazo: 1.32, pierna: 1.05, cabezaLarga: 1.18, criatura: true });
scene.add(C.raiz);

// Linterna en la mano derecha
const linterna = new THREE.Group(); P.manoD.add(linterna);
linterna.position.set(0, -.075 * P.k, .03); linterna.rotation.x = -Math.PI / 2;
const cuerpoL = new THREE.Mesh(new THREE.CylinderGeometry(.018, .022, .17, 12), mat(0x1b1b1d, .4, { metalness: .6 })); cuerpoL.rotation.x = Math.PI / 2; cuerpoL.position.z = -.02; linterna.add(cuerpoL);
const lente = new THREE.Mesh(new THREE.CircleGeometry(.02, 16), new THREE.MeshBasicMaterial({ color: 0xfff2d8 })); lente.position.z = .066; linterna.add(lente);
const foco = new THREE.SpotLight(0xffe6c2, CINE ? 140 : 90, 26, .36, .55, 1.6);
foco.castShadow = CINE; foco.shadow.mapSize.set(1024, 1024); foco.shadow.bias = -0.0015; foco.shadow.camera.near = .2;
foco.position.z = .07; linterna.add(foco); const focoT = new THREE.Object3D(); focoT.position.z = 5; linterna.add(focoT); foco.target = focoT;
// haz volumétrico
const largoHaz = 9;
const geoHaz = new THREE.CylinderGeometry(.03, Math.tan(.36) * largoHaz, largoHaz, 32, 1, true); geoHaz.translate(0, -largoHaz / 2, 0); geoHaz.rotateX(-Math.PI / 2);
const matHaz = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  uniforms: { fuerza: { value: CINE ? .22 : .14 }, largo: { value: largoHaz } },
  vertexShader: `varying float vz; varying vec3 vN; varying vec3 vV;
    void main(){ vz = position.z; vec4 mv = modelViewMatrix*vec4(position,1.); vN = normalize(normalMatrix*normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix*mv; }`,
  fragmentShader: `uniform float fuerza; uniform float largo; varying float vz; varying vec3 vN; varying vec3 vV;
    void main(){ float d = clamp(vz/largo,0.,1.); float borde = pow(abs(dot(vN,vV)),1.6);
      float a = fuerza*pow(1.-d,2.2)*borde; gl_FragColor = vec4(vec3(1.,.93,.8)*a,1.); }`
});
const haz = new THREE.Mesh(geoHaz, matHaz); haz.position.z = .065; linterna.add(haz);
// motas de polvo en el haz
const motasG = new THREE.BufferGeometry(); const NM = 260, motasP = new Float32Array(NM * 3), motasS = [];
for (let i = 0; i < NM; i++) motasS.push([rnd(), rnd(), rnd(), rnd()]);
motasG.setAttribute('position', new THREE.BufferAttribute(motasP, 3));
const motas = new THREE.Points(motasG, new THREE.PointsMaterial({ color: 0xffeccc, size: .022, transparent: true, opacity: .55, blending: THREE.AdditiveBlending, depthWrite: false }));
if (CINE) linterna.add(motas);

// Móvil en la mano izquierda
const movil = new THREE.Group(); P.manoI.add(movil); movil.position.set(0, -.09, .02);
const pantallaTex = canvasTex(256, 512, (g, w, h) => {
  const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#1b2b48'); gr.addColorStop(1, '#0d1424'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  g.fillStyle = '#fff'; g.font = 'bold 64px sans-serif'; g.textAlign = 'center'; g.fillText('03:12', w / 2, 150);
  g.font = 'bold 26px sans-serif'; g.fillStyle = '#ff6b6b'; g.fillText('SIN SERVICIO', w / 2, 210);
  g.fillStyle = 'rgba(255,255,255,.7)'; g.font = '22px sans-serif'; g.fillText('Batería 4%', w / 2, 460);
});
const carcasa = new THREE.Mesh(new THREE.BoxGeometry(.085, .17, .009), mat(0x111111, .3)); movil.add(carcasa);
const pantalla = new THREE.Mesh(new THREE.PlaneGeometry(.077, .16), new THREE.MeshBasicMaterial({ map: pantallaTex, color: 0x9a9a9a })); pantalla.position.z = .0051; pantalla.rotation.z = Math.PI; movil.add(pantalla);
movil.rotation.set(-.35, 0, 0);
const luzMovil = new THREE.PointLight(0x7fa6ff, 0, 1.2, 2); luzMovil.position.z = .1; movil.add(luzMovil);

// ---------- posprocesado ----------
const composer = new EffectComposer(renderer);
composer.setSize(W * ESCALA, H * ESCALA);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(W * ESCALA / 2, H * ESCALA / 2), .55, .6, .82);
if (CINE) composer.addPass(bloom);
const grano = new ShaderPass({
  uniforms: { tDiffuse: { value: null }, semilla: { value: 0 }, grano: { value: ESTILO === 'pesadilla' ? .11 : CINE ? .065 : 0 },
    vin: { value: CINE ? 1.15 : .6 }, ca: { value: ESTILO === 'pesadilla' ? .0035 : CINE ? .0013 : 0 }, satur: { value: ESTILO === 'pesadilla' ? .55 : CINE ? .88 : 1 },
    tinte: { value: ESTILO === 'pesadilla' ? new THREE.Vector3(.92, 1.03, .95) : new THREE.Vector3(1, 1, 1) }, flash: { value: 0 } },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
  fragmentShader: `uniform sampler2D tDiffuse; uniform float semilla, grano, vin, ca, satur, flash; uniform vec3 tinte; varying vec2 vUv;
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)) + semilla*13.7)*43758.5453); }
    void main(){ vec2 d = vUv-.5; float r = length(d);
      vec3 c = vec3(texture2D(tDiffuse, vUv - d*ca).r, texture2D(tDiffuse, vUv).g, texture2D(tDiffuse, vUv + d*ca).b);
      float l = dot(c, vec3(.299,.587,.114)); c = mix(vec3(l), c, satur) * tinte;
      c = mix(c, c*vec3(.9,1.,1.12), .35*(1.-l));            // sombras frías
      c *= 1. - vin*pow(r, 2.3);                               // viñeta
      c += (h(vUv*vec2(1080.,1920.)) - .5) * grano;            // grano de película
      c += flash; gl_FragColor = vec4(c, 1.); }`
});
composer.addPass(grano);
composer.addPass(new OutputPass());

// ---------- animación de personajes ----------
function pose(J, p) { // p: valores por articulación (radianes)
  for (const [n, v] of Object.entries(p)) {
    if (!J[n]) continue;
    if (typeof v === 'number') J[n].rotation.x = v; else J[n].rotation.set(v[0] ?? 0, v[1] ?? 0, v[2] ?? 0);
  }
}
function andar(J, fase, f = 1) { // ciclo de caminar
  const s = Math.sin(fase), c = Math.cos(fase);
  pose(J, {
    musloI: -.42 * s * f, musloD: .42 * s * f,
    rodillaI: (.12 + .65 * Math.max(0, Math.sin(fase - 1.1))) * f, rodillaD: (.12 + .65 * Math.max(0, Math.sin(fase + Math.PI - 1.1))) * f,
    tobilloI: .25 * s * f - .1 * f, tobilloD: -.25 * s * f - .1 * f,
    hombroI: [.32 * s * f, 0, .08], codoI: -.25 - .15 * Math.max(0, s) * f,
  });
  J.cadera.position.y = .94 * J.k - .025 * Math.abs(c) * f;
  J.cadera.rotation.y = .06 * s * f; J.pecho.rotation.y = -.1 * s * f;
}
function quieto(J, t, miedo = 0) {
  pose(J, { musloI: -.03, musloD: .03, rodillaI: .06, rodillaD: .06, tobilloI: -.03, tobilloD: -.03, hombroI: [.05, 0, .1], codoI: -.3 });
  J.cadera.position.y = .94 * J.k - .01; J.cadera.rotation.y = 0; J.pecho.rotation.y = 0;
  J.pecho.scale.setScalar(1 + Math.sin(t * (2.2 + miedo * 3)) * (.008 + miedo * .012)); // respiración
}

// ---------- historia ----------
const VEL = 1.15;                                   // m/s caminando
const tPara = L(7).s + .35;                         // se detiene al oír su nombre
const tGiro0 = L(7).s + .5, tGiro1 = L(8).e;        // gira hacia la voz
const tPaso0 = L(10).s + .1, tPaso1 = L(10).s + 1.5;
const tApaga = palabra(13, 'linterna').e - .05;    // clic: apaga la linterna
const tSusto = palabra(18, 'esperando').e + .05;   // golpe al terminar la frase
const tLoop = L(19).s - .05;
const YAW0 = Math.PI, GIRO = -.75;                   // mirando a -z; gira a su derecha (hacia +x)

function estadoProta(t) {
  if (t >= tLoop) t = t - tLoop + .4;               // el final repite la apertura (bucle)
  let yaw = YAW0, pos = V(0, 0, 0), dist;
  const tAndar = Math.min(t, tPara);
  dist = tAndar * VEL;
  pos.set(CAMINO(-dist), 0, -dist);
  const fase = dist / 1.35 * Math.PI * 2;
  let giro = smooth(tGiro0, tGiro1, t);
  if (t < tLoop) yaw = YAW0 + GIRO * giro;
  // paso hacia la voz
  const kp = smooth(tPaso0, tPaso1, t);
  const dirV = V(Math.sin(yaw), 0, Math.cos(yaw));
  pos.addScaledVector(dirV, kp * 1.3);
  return { t, pos, yaw, fase, andando: t < tPara, kp, giro };
}

function animar(t) {
  const st = estadoProta(t);
  const tt = st.t;
  P.raiz.position.copy(st.pos); P.raiz.rotation.y = st.yaw;
  // cuerpo
  if (st.andando) andar(P, st.fase, smooth(0, .4, tt) * (1 - smooth(tPara - .35, tPara, tt)) + .0001);
  else if (st.kp > 0 && st.kp < 1) andar(P, (tt - tPaso0) * 5.2, Math.sin(st.kp * Math.PI) * .9);
  else quieto(P, tt, smooth(L(11).s, L(12).e, tt) * (tt < tLoop ? 1 : 0));
  if (st.andando) P.pecho.scale.setScalar(1);
  // brazo derecho con linterna apuntando al frente
  const apunta = tt >= L(16).s && tt < tLoop ? .55 : 0; // en el final la baja, paralizado
  const bajaL = smooth(L(5).s - .45, L(5).s, tt) * (1 - smooth(L(6).s + .1, L(6).s + .6, tt));
  pose(P, { hombroD: [-1.05 + apunta + bajaL * .75 + (st.andando ? Math.sin(st.fase) * .05 : 0), 0, -.12], codoD: -.35 + apunta * .3, manoD: [.0, 0, 0] });
  P.dedosD.forEach(d => d.rotation.x = -1.2);
  // móvil (línea 5)
  const kMovil = smooth(L(5).s - .45, L(5).s, tt) * (1 - smooth(L(6).s + .1, L(6).s + .6, tt));
  movil.visible = kMovil > .02;
  luzMovil.intensity = kMovil * .5;
  if (kMovil > 0) pose(P, { hombroI: [lerp(.3, -.45, kMovil), 0, lerp(.08, -.3, kMovil)], codoI: lerp(-.3, -1.55, kMovil), manoI: [lerp(0, .3, kMovil), 0, 0] });
  // cabeza: mira al frente, gira hacia la voz, tiembla de miedo
  const miedo = smooth(L(11).s, L(12).s + .5, tt) * (tt < tLoop ? 1 : 0);
  const cabezaGiro = tt < tLoop ? -.55 * smooth(L(7).s + .2, L(7).s + .9, tt) * (1 - .6 * smooth(tGiro0, tGiro1, tt)) : 0;
  let cabX = st.andando ? .12 : .04, cabY = cabezaGiro;
  if (tt >= L(16).s && tt < tLoop) { cabY = .35 * smooth(L(16).s + 1.5, L(17).e, tt) * -1; cabX = -.05; } // ladea la cabeza hacia la criatura
  P.cabeza.rotation.set(cabX + Math.sin(tt * 37) * .006 * miedo, cabY + Math.sin(tt * 29) * .008 * miedo, 0);
  // expresión
  const ojosAbiertos = 1 + .45 * Math.max(miedo, tt >= L(16).s && tt < tLoop ? 1 : 0);
  P.ojos.forEach(o => o.scale.set(ojosAbiertos, ojosAbiertos, 1));
  P.cejas.forEach((c, i) => { c.position.y = (.136 + .01 * (ojosAbiertos - 1) / .45) * P.k; c.rotation.z = (i ? -1 : 1) * .25 * (ojosAbiertos - 1); });
  P.boca.scale.y = .18 + .5 * (tt >= tSusto && tt < tLoop ? 1 : 0) + .2 * miedo;
  // parpadeo
  const parpadeo = (tt % 3.7) < .12 && miedo < .5 ? .1 : 1; P.ojos.forEach(o => o.scale.y *= parpadeo);

  // linterna encendida / apagada (y parpadeos en el susto)
  let on = tt < tApaga || tt >= tLoop ? 1 : 0;
  if (tt >= tSusto && tt < tSusto + .9) { const f = Math.floor((tt - tSusto) * 14); on = [1, 0, 1, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0][f] ?? 0; }
  if (tt < .25 && t < tLoop) on = smooth(0, .25, tt); // se enciende al empezar
  foco.intensity = (CINE ? 140 : 90) * on; matHaz.uniforms.fuerza.value = (CINE ? .22 : .14) * on; lente.material.color.setScalar(on ? 1 : .08);
  motas.visible = on > .5 && CINE;
  const mp = motasG.attributes.position.array;
  motasS.forEach((s, i) => { const z = ((s[0] * 6 + tt * .07 * (s[3] + .3)) % 6) + .4, rr = Math.tan(.33) * z * Math.sqrt(s[1]);
    mp[i * 3] = Math.cos(s[2] * 6.28 + tt * .2) * rr; mp[i * 3 + 1] = Math.sin(s[2] * 6.28 + tt * .2) * rr; mp[i * 3 + 2] = z; });
  motasG.attributes.position.needsUpdate = true;

  // criatura
  C.raiz.visible = false;
  const lejos = tt > L(9).s - .3 && tt < L(10).s + .2;
  if (lejos) { // silueta lejana entre los árboles, hacia la voz
    C.raiz.visible = true;
    const d = V(Math.sin(st.yaw), 0, Math.cos(st.yaw));
    C.raiz.position.copy(st.pos).addScaledVector(d, 8.5).add(V(.6, 0, 0)); C.raiz.rotation.y = st.yaw + Math.PI;
    quieto(C, tt); pose(C, { hombroI: [.05, 0, .12], hombroD: [.05, 0, -.12], codoI: -.1, codoD: -.1, columna: .15, cuello: .2 });
    C.cabeza.rotation.set(.1, 0, .35 * smooth(L(9).s, L(9).e, tt));
  }
  if (tt >= L(16).s - .2 && tt < tLoop) {
    C.raiz.visible = true;
    // poses clave: 0 agachada pegada al suelo, 1 de rodillas erguida, 2 de pie encorvada asomando por su hombro
    const K = [
      { a: -.35, b: 2.2, col: .95, pe: .35, cu: .35, dz: -1.0, dx: .3 },
      { a: -.12, b: 1.85, col: .22, pe: .12, cu: .15, dz: -.78, dx: .3 },
      { a: -.55, b: 1.05, col: .3, pe: .22, cu: -.05, dz: -.82, dx: .38 },
    ];
    const k1 = ease(smooth(L(16).s, L(16).e, tt)), k2 = ease(smooth(L(18).s - .6, L(18).s + .3, tt));
    const mix = n => lerp(lerp(K[0][n], K[1][n], k1), K[2][n], k2);
    const a = mix('a'), b = mix('b');
    const agarra = ease(smooth(L(17).s, L(17).s + 1.2, tt)) * (1 - k2 * .4);
    pose(C, {
      musloI: a, musloD: a + .05, rodillaI: b, rodillaD: b - .05, tobilloI: -.4, tobilloD: -.4,
      columna: mix('col'), pecho: mix('pe'), cuello: mix('cu'),
      hombroI: [lerp(-.2, -1.95, agarra), 0, lerp(.2, -.18, agarra)], codoI: lerp(-.2, -.1, agarra),
      hombroD: [lerp(-.1, -.5, k2), 0, -.2], codoD: lerp(-.2, -.6, k2),
    });
    // altura de cadera para que el punto más bajo (rodilla o pie) toque el suelo
    const L1 = .43 * C.k * 1.05, L2 = .42 * C.k * 1.05;
    C.cadera.position.y = Math.max(L1 * Math.cos(a) + .05, L1 * Math.cos(a) + L2 * Math.cos(a + b) + .09) + Math.sin(tt * 1.7) * .008;
    const yaw = st.yaw, f = V(Math.sin(yaw), 0, Math.cos(yaw)), dch = V(-Math.cos(yaw), 0, Math.sin(yaw));
    C.raiz.position.copy(st.pos).addScaledVector(f, mix('dz')).addScaledVector(dch, mix('dx'));
    C.raiz.rotation.y = yaw + .12 - .25 * k2;
    C.cabeza.rotation.set(lerp(.25, .05, k1) - .15 * k2, -.35 * k2, lerp(.45, .2, k1) + .15 * k2);
    C.dedosI.forEach((d, i) => d.rotation.x = lerp(-.2, -1.1 - i * .05, agarra));
    C.dedosD.forEach(d => d.rotation.x = -.4);
    const habla = tt > L(18).s && tt < tSusto ? .5 + .5 * Math.sin(tt * 26) * Math.sin(tt * 9) : 0;
    const grito = ease(smooth(tSusto, tSusto + .25, tt));
    C.boca.scale.set(1.1 + .3 * grito, .18 + .5 * habla + 2.4 * grito, .4);
  }
  return st;
}

// ---------- cámara ----------
const PLANOS = [
  [1, 'apertura'], [4, 'lateral'], [5, 'movil'], [6, 'pies'], [7, 'frontal'], [9, 'pov'], [10, 'paso'],
  [11, 'cara'], [13, 'apagon'], [16, 'dos'], [18, 'susto'], [19, 'apertura'],
].map(([id, n], i) => ({ n, s: i === 0 ? 0 : L(id).s - .12 }));

const _f = new THREE.Vector3(), _r = new THREE.Vector3();
function local(st, x, y, z) { // coordenadas relativas al protagonista (x: su izquierda, z: delante)
  _f.set(Math.sin(st.yaw), 0, Math.cos(st.yaw)); _r.set(Math.cos(st.yaw), 0, -Math.sin(st.yaw));
  return st.pos.clone().addScaledVector(_r, x).addScaledVector(_f, z).setY(y);
}
let sacudida = 0;
function camara(t, st) {
  let pl = PLANOS[0]; for (const p of PLANOS) if (t >= p.s) pl = p;
  const u = t - pl.s, idx = PLANOS.indexOf(pl), dur = (PLANOS[idx + 1]?.s ?? window.duracion) - pl.s, k = clamp(u / dur);
  let pos, mira, fov = 52; sacudida = 0;
  const s0 = estadoProta(Math.min(t, tPara));
  switch (pl.n) {
    case 'apertura': { const a = ease(clamp(u / 4.5)); pos = local(st, lerp(.9, .4, a), lerp(3.0, 1.85, a), lerp(5.2, 3.0, a)); mira = local(st, 0, lerp(1.25, 1.45, a), 0); fov = 50; break; }
    case 'lateral': pos = local(st, 2.5, 1.45, lerp(1.2, .4, k)); mira = local(st, 0, 1.15, .6); fov = 48; break;
    case 'movil': { const pm = new THREE.Vector3(); movil.getWorldPosition(pm); _f.set(Math.sin(st.yaw), 0, Math.cos(st.yaw)); _r.set(Math.cos(st.yaw), 0, -Math.sin(st.yaw)); pos = pm.clone().addScaledVector(_f, -lerp(.3, .24, k)).addScaledVector(_r, .1).add(V(0, .36, 0)); mira = pm.clone().add(V(0, .04, 0)); fov = 40; break; }
    case 'pies': pos = local(st, 1.0, .28, lerp(1.4, .9, k)); mira = local(st, 0, .25, -.2); fov = 55; break;
    case 'frontal': pos = local(st, lerp(.6, .35, k), 1.62, lerp(2.6, 1.7, k)); mira = local(st, 0, 1.62, 0); fov = 46; break;
    case 'pov': { pos = local(st, -.38, 1.78, -.55); const d = V(Math.sin(st.yaw), 0, Math.cos(st.yaw)); mira = st.pos.clone().addScaledVector(d, 12).setY(1.55 - .1 * k); fov = lerp(50, 36, ease(k)); break; }
    case 'paso': { const b = { pos: estadoProta(tPaso0).pos, yaw: st.yaw }; pos = local(b, 3.2, 1.6, 1.8); mira = local(b, 0, 1.0, .8); fov = 50; break; }
    case 'cara': pos = local(st, .1, 1.66, lerp(1.0, .7, ease(k))); mira = local(st, 0, 1.76, 0); fov = 44; break;
    case 'apagon': pos = local(st, lerp(.9, .6, k), 1.45, lerp(3.4, 2.8, k)); mira = local(st, 0, 1.3, 0); fov = 48; break;
    case 'dos': pos = local(st, lerp(2.9, 2.5, k), 1.4, lerp(.2, 0, k)); mira = local(st, 0, 1.2, -.3); fov = 52; break;
    case 'susto': pos = local(st, lerp(.42, .34, ease(k)), 1.7, lerp(1.2, .85, ease(k)) - (t >= tSusto ? .12 * smooth(tSusto, tSusto + .2, t) : 0)); mira = local(st, -.22, 1.8, -.3); fov = 46; sacudida = t >= tSusto ? .03 * (1 - smooth(tSusto, tSusto + 1.4, t)) : 0; break;
  }
  lente.visible = pl.n !== 'movil';
  camera.fov = fov; camera.position.copy(pos);
  if (sacudida) camera.position.add(V(Math.sin(t * 61) * sacudida, Math.sin(t * 47 + 1) * sacudida, 0));
  // pequeño balanceo de cámara en mano
  camera.position.y += Math.sin(t * 1.3) * .012; camera.position.x += Math.sin(t * .9) * .01;
  camera.lookAt(mira); camera.updateProjectionMatrix();
  relleno.position.copy(camera.position).add(V(0, .3, 0));
  relleno.intensity = 5 * (t >= tApaga && t < tLoop ? .6 : 1);
  luna.position.copy(st.pos).add(V(-8, 14, 6)); luna.target.position.copy(st.pos);
  return pl.n;
}

// ---------- subtítulos ----------
const subs = document.getElementById('subs');
document.getElementById('marca').textContent = guion.cuenta || '';
const negro = document.getElementById('negro');
function trozos(lin) { // grupos de hasta 3-4 palabras
  const out = []; let cur = [];
  for (const p of lin.palabras) { cur.push(p); const txt = cur.map(x => x.w).join(' ');
    if (cur.length >= 3 || txt.length > 15 || /[.,:!?…]$/.test(p.w) && cur.length >= 2) { out.push(cur); cur = []; } }
  if (cur.length) out.push(cur); return out;
}
let ultimoHTML = '';
function subtitulos(t) {
  let lin = null;
  for (const l of tiempos.lineas) if (t >= l.s - .05) lin = l;
  let html = '';
  if (lin && t < lin.e + Math.min(.6, (guion.lineas.find(g => g.id === lin.id).pausa))) {
    const grupos = trozos(lin);
    let g = grupos[0]; for (const gr of grupos) if (t >= gr[0].s - .05) g = gr;
    html = g.map(p => { const act = lin.palabras.filter(q => t >= q.s - .04).at(-1); const on = p === act; const dicho = !on && t >= p.s;
      const pop = on ? 1 + .1 * (1 - smooth(0, .12, t - p.s)) : 1;
      return `<span class="${on ? 'on' : dicho ? 'dicho' : ''}" style="transform:scale(${pop.toFixed(3)})">${p.w}</span>`; }).join(' ');
    subs.className = lin.efecto === 'demonio' ? 'demonio' : '';
  }
  if (html !== ultimoHTML) { subs.innerHTML = html; ultimoHTML = html; }
}

// ---------- render de un instante ----------
let frame = 0;
window.renderAt = async (t) => {
  const st = animar(t);
  camara(t, st);
  grano.uniforms.semilla.value = (frame++ % 997) * .37 + t;
  grano.uniforms.flash.value = t >= tSusto && t < tSusto + .12 ? .25 : 0;
  // fundido a negro breve tras el susto y entrada al bucle
  negro.style.opacity = (t > tSusto + 1.2 && t < tLoop ? smooth(tSusto + 1.2, tSusto + 1.6, t) * (1 - smooth(tLoop - .25, tLoop, t)) : 0).toFixed(3);
  subtitulos(t);
  composer.render();
  await new Promise(r => requestAnimationFrame(() => r()));
  return true;
};
await document.fonts.ready;
window.listo = true;
if (Q.get('t')) window.renderAt(parseFloat(Q.get('t')));
