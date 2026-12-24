// Escena de la montaña: cielo, terreno, carretera, árboles, rocas y señales. Todo por código.
import * as T from './lib/three.module.min.js';
import { ANCHO, PASO } from './pista.js';

export const C = { crema: 0xe9dcc0, naranja: 0xf2541b, azul: 0x1c8fd6, amarillo: 0xf7b818, noche: 0x2a333d };
const lineal = h => new T.Color(h);
const mezcla = (a, b, t) => a + (b - a) * t, suave = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };

let semilla = 7;
export const azar = () => (semilla = (semilla * 16807) % 2147483647) / 2147483647;
const hash = (x, z) => { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); };
function ruido(x, z) {
  const i = Math.floor(x), j = Math.floor(z), u = x - i, v = z - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v);
  return mezcla(mezcla(hash(i, j), hash(i + 1, j), a), mezcla(hash(i, j + 1), hash(i + 1, j + 1), a), b);
}
const montes = (x, z) => ruido(x / 70, z / 70) * .6 + ruido(x / 28, z / 28) * .28 + ruido(x / 11, z / 11) * .12;

function texturaGrano(contraste) {
  const N = 256, c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d'), im = g.createImageData(N, N), v = new Float32Array(N * N);
  for (const [paso, peso] of [[64, .2], [32, .2], [16, .2], [8, .2], [2, .2]]) { // octavas que casan en los bordes
    const m = N / paso, r = Array.from({ length: m * m }, azar), en = (i, j) => r[(j % m) * m + i % m];
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const i = Math.floor(x / paso), j = Math.floor(y / paso), a = suave(0, 1, x / paso - i), b = suave(0, 1, y / paso - j);
      v[y * N + x] += peso * mezcla(mezcla(en(i, j), en(i + 1, j), a), mezcla(en(i, j + 1), en(i + 1, j + 1), a), b);
    }
  }
  for (let i = 0; i < N * N; i++) { const k = 255 - contraste * suave(.25, .75, v[i]); im.data.set([k, k, k, 255], i * 4); }
  g.putImageData(im, 0, 0);
  const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t;
}

function malla(pos, col, uv, idx, opciones) {
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new T.Float32BufferAttribute(col, 3));
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  const m = new T.Mesh(g, new T.MeshStandardMaterial({ vertexColors: true, roughness: .95, ...opciones })); m.receiveShadow = true; return m;
}

export function crearMundo(pista) {
  semilla = 7;
  const escena = new T.Scene(), fondo = lineal(0xf0c79a);
  escena.fog = new T.Fog(fondo, 90, 620);
  const cielo = new T.Mesh(new T.SphereGeometry(900, 24, 16), new T.ShaderMaterial({
    side: T.BackSide, depthWrite: false, fog: false,
    uniforms: { sol: { value: new T.Vector3(-.55, .32, .6).normalize() } },
    vertexShader: 'varying vec3 p;void main(){p=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec3 p;uniform vec3 sol;void main(){float h=p.y;vec3 c=mix(vec3(.94,.62,.36),vec3(.42,.62,.78),smoothstep(-.02,.38,h));c=mix(c,vec3(.16,.33,.55),smoothstep(.3,.95,h));
      float s=max(0.,dot(normalize(p),sol));c+=vec3(1.,.75,.4)*pow(s,18.)*.35+vec3(1.,.9,.7)*smoothstep(.9985,.9992,s);gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
    }` }));
  escena.add(cielo);
  escena.add(new T.HemisphereLight(0xcfe0f0, 0x9a7a58, 2.1));
  const sol = new T.DirectionalLight(0xffe0b0, 3.4); sol.castShadow = true; sol.shadow.mapSize.set(1536, 1536);
  Object.assign(sol.shadow.camera, { left: -32, right: 32, top: 32, bottom: -32, near: 10, far: 220 }); sol.shadow.bias = -.0006; sol.shadow.normalBias = .06;
  escena.add(sol, sol.target);
  const dirSol = cielo.material.uniforms.sol.value;

  // ---- terreno
  let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
  for (let i = 0; i < pista.n; i++) { x0 = Math.min(x0, pista.x[i]); x1 = Math.max(x1, pista.x[i]); z0 = Math.min(z0, pista.z[i]); z1 = Math.max(z1, pista.z[i]); }
  const margen = 170, celda = 6; x0 -= margen; z0 -= margen; x1 += margen; z1 += margen;
  const nx = Math.ceil((x1 - x0) / celda) + 1, nz = Math.ceil((z1 - z0) / celda) + 1;
  function suelo(x, z) {
    let sw = 0, sh = 0, dm = 1e9;
    for (let i = -16; i < pista.n; i += 2) {
      const j = Math.max(0, i), dx = x - pista.x[j], dz = z - pista.z[j] - Math.min(0, i) * PASO, d2 = dx * dx + dz * dz, w = 1 / ((d2 + 3) ** 3);
      sw += w; sh += w * pista.h[j]; if (d2 < dm) dm = d2;
    }
    const d = Math.sqrt(dm), lejos = suave(10, 70, d);
    return [sh / sw - .9 * (1 - suave(8, 14, d)) + (montes(x, z) - .42) * 46 * lejos - suave(60, 190, d) * 26, d];
  }
  const alturas = new Float32Array(nx * nz), dist = new Float32Array(nx * nz), pos = [], col = [], uv = [], idx = [];
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const x = x0 + i * celda, z = z0 + j * celda, [y, d] = suelo(x, z); alturas[j * nx + i] = y; dist[j * nx + i] = d; pos.push(x, y, z); uv.push(x / 14, z / 14);
    if (i && j) { const a = (j - 1) * nx + i - 1; idx.push(a, a + nx, a + 1, a + 1, a + nx, a + nx + 1); }
  }
  const hierba = lineal(0x7d8a3c), seca = lineal(0xb58d4a), roca = lineal(0x8a7a70), aux = new T.Color();
  const pend = (i, j) => { const g = (a, b) => alturas[Math.min(nz - 1, Math.max(0, b)) * nx + Math.min(nx - 1, Math.max(0, a))]; return Math.hypot(g(i + 1, j) - g(i - 1, j), g(i, j + 1) - g(i, j - 1)) / (2 * celda); };
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const x = x0 + i * celda, z = z0 + j * celda;
    aux.copy(hierba).lerp(seca, suave(.3, .7, ruido(x / 34, z / 34))).lerp(roca, suave(.42, .75, pend(i, j) + suave(55, 95, alturas[j * nx + i]) * .3));
    const v = .85 + .3 * hash(i, j); col.push(aux.r * v, aux.g * v, aux.b * v);
  }
  const grano = texturaGrano(80), terreno = malla(pos, col, uv, idx, { map: grano, flatShading: true }); escena.add(terreno);
  const alturaEn = (x, z) => {
    const u = (x - x0) / celda, v = (z - z0) / celda, i = Math.max(0, Math.min(nx - 2, Math.floor(u))), j = Math.max(0, Math.min(nz - 2, Math.floor(v))), a = u - i, b = v - j, q = j * nx + i;
    return mezcla(mezcla(alturas[q], alturas[q + 1], a), mezcla(alturas[q + nx], alturas[q + nx + 1], a), b);
  };

  // ---- carretera
  const cols = { tierra: lineal(0xb0743c), grava: lineal(0xa59c8c), barro: lineal(0x56351d), roca: lineal(0x97897f) }, arcen = lineal(0x8d7a42);
  const perfil = [-10, -7.5, -5.6, -5, -4.2, -3.4, -2.6, -1.8, -1, -.25, .25, 1, 2, 3, 4, 5, 5.6, 7.5, 10], np = perfil.length;
  const RODADAS = new Set([-3.4, -1.8, 1, 3]);
  const rp = [], rc = [], ru = [], ri = [];
  for (let i = -14; i < pista.n; i++) {
    const s = i * PASO, k = pista.kp[Math.max(0, i)], t = pista.tramos[pista.indice(s)];
    perfil.forEach((d0, q) => {
      const tope = k ? .86 / Math.abs(k) : 99, d = k * d0 > 0 ? Math.sign(d0) * Math.min(Math.abs(d0), tope) : d0, fuera = Math.abs(d0) > 5.3;
      const [x, y, z] = pista.punto(s, d), rod = t.sector === 2 && RODADAS.has(d0);
      rp.push(x, y + (fuera ? (Math.abs(d0) > 9 ? -3.2 : -.35 * (Math.abs(d0) - 5.3)) : rod ? -.16 : 0) + (fuera ? 0 : .05 * ruido(x, z)), z); ru.push(x / 5, z / 5);
      aux.copy(cols[t.terreno.id]); if (fuera) aux.lerp(arcen, Math.abs(d0) > 7 ? .8 : .45);
      const v = (.82 + .32 * hash(i, q)) * (rod ? .72 : 1); rc.push(aux.r * v, aux.g * v, aux.b * v);
      if (i > -14 && q) { const a = (i + 13) * np + q - 1; ri.push(a, a + np, a + 1, a + 1, a + np, a + np + 1); }
    });
  }
  const carretera = malla(rp, rc, ru, ri, { map: grano, side: T.DoubleSide }); escena.add(carretera);

  // ---- vegetación y rocas
  const m4 = new T.Matrix4(), q4 = new T.Quaternion(), e = new T.Euler(), v3 = new T.Vector3(), esc = new T.Vector3();
  function plantar(geo, mat, n, min, max, tam, inclina) {
    const im = new T.InstancedMesh(geo, mat, n); let k = 0;
    for (let v = 0; v < n * 14 && k < n; v++) {
      const i = Math.floor(azar() * (nx - 2)), j = Math.floor(azar() * (nz - 2)), d = dist[j * nx + i]; if (d < min || d > max || (!inclina && pend(i, j) > .55)) continue;
      const x = x0 + (i + azar()) * celda, z = z0 + (j + azar()) * celda, s = tam * (.6 + azar() * .8);
      let libre = true; for (let p = 0; p < pista.n; p += 3) if ((pista.x[p] - x) ** 2 + (pista.z[p] - z) ** 2 < (min - 1) ** 2) { libre = false; break; }
      if (!libre) continue;
      q4.setFromEuler(e.set(inclina ? azar() * 6 : 0, azar() * 6, inclina ? azar() * 6 : 0));
      im.setMatrixAt(k, m4.compose(v3.set(x, alturaEn(x, z) - .1 * s, z), q4, esc.set(s, s * (.8 + azar() * .5), s)));
      const c = .75 + azar() * .4; im.setColorAt(k++, aux.setRGB(c, c, c * .95));
    }
    im.count = k; im.castShadow = true; im.receiveShadow = true; im.computeBoundingSphere(); escena.add(im);
  }
  const pino = juntar([[new T.CylinderGeometry(.16, .22, 1.2, 5).translate(0, .6, 0), 0x5b3d26], [new T.ConeGeometry(1.5, 2.2, 7).translate(0, 2, 0), 0x5b7d42], [new T.ConeGeometry(1.15, 1.9, 7).translate(0, 3.2, 0), 0x688c48], [new T.ConeGeometry(.75, 1.6, 7).translate(0, 4.3, 0), 0x7a9c50]]);
  plantar(pino, new T.MeshStandardMaterial({ vertexColors: true, roughness: 1, flatShading: true }), 620, 14, 150, 1.5);
  plantar(new T.IcosahedronGeometry(1, 0), new T.MeshStandardMaterial({ color: 0x94857a, roughness: 1, flatShading: true }), 260, 12, 120, 1.3, true);

  // ---- balizas en las curvas, por fuera
  const balizas = []; for (let i = 0; i < pista.n; i += 3) { const k = pista.kp[i]; if (Math.abs(k) > .007) balizas.push([i * PASO, k > 0 ? -6.3 : 6.3]); }
  const bz = new T.InstancedMesh(juntar([[new T.BoxGeometry(.22, 1.1, .22).translate(0, .4, 0), C.crema], [new T.BoxGeometry(.24, .3, .24).translate(0, .72, 0), C.naranja]]), new T.MeshStandardMaterial({ vertexColors: true, roughness: .7 }), balizas.length);
  balizas.forEach(([s, d], i) => { const [x, y, z] = pista.punto(s, d); bz.setMatrixAt(i, m4.makeRotationY(pista.rumbo(s)).setPosition(x, y - .3, z)); }); bz.castShadow = true; escena.add(bz);

  // ---- arcos de salida, sectores y meta
  function arco(s, texto, color) {
    const g = new T.Group(), mat = new T.MeshStandardMaterial({ color: C.noche, roughness: .6 });
    for (const x of [-6.4, 6.4]) { const p = new T.Mesh(new T.BoxGeometry(.35, 6, .35), mat); p.position.set(x, 2.4, 0); p.castShadow = true; g.add(p); }
    const c = document.createElement('canvas'); c.width = 1024; c.height = 128; const k = c.getContext('2d');
    k.fillStyle = color; k.fillRect(0, 0, 1024, 128); k.fillStyle = color === '#e9dcc0' ? '#2a333d' : '#fff'; k.font = '700 84px Saira, Arial Narrow, sans-serif'; k.textAlign = 'center'; k.textBaseline = 'middle'; k.fillText(texto, 512, 70);
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace;
    const cartel = new T.Mesh(new T.BoxGeometry(13.2, 1.65, .3), [mat, mat, mat, mat, mat, new T.MeshStandardMaterial({ map: t, roughness: .7 })]); cartel.position.y = 5.4; cartel.castShadow = true; g.add(cartel);
    g.position.set(...pista.punto(s, 0)); g.rotation.y = pista.rumbo(s); escena.add(g);
  }
  arco(24, 'SALIDA', '#e9dcc0'); arco(pista.inicioSector[1], 'EL BARRIZAL', '#7a4a26'); arco(pista.inicioSector[2], 'LA CRESTA', '#1c8fd6'); arco(pista.largo, 'CUMBRE', '#f2541b');

  return {
    escena, alturaEn,
    seguir(x, y, z) { cielo.position.set(x, y, z); sol.target.position.set(x, y, z); sol.position.set(x + dirSol.x * 90, y + dirSol.y * 90 + 25, z + dirSol.z * 90); },
  };
}

// Une geometrías simples pintando cada una de un color.
export function juntar(partes) {
  const pos = [], nor = [], col = [], c = new T.Color();
  for (const [g0, color] of partes) {
    const g = g0.index ? g0.toNonIndexed() : g0; pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array); c.set(color);
    for (let i = 0; i < g.attributes.position.count; i++) col.push(c.r, c.g, c.b);
  }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new T.Float32BufferAttribute(col, 3)); return g;
}
