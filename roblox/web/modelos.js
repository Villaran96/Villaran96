// Carga los modelos de Blender y monta coche y motor según la ficha.
import * as T from './lib/three.module.min.js';
import { GLTFLoader } from './lib/GLTFLoader.js';
import { D } from './fisica.js';
const LETRA = ['serie', 'a', 'b'];
export const letra = (h, id) => id === 'rota' ? 'serie' : LETRA[D.huecos.find(x => x.id === h).piezas.findIndex(p => p.id === id)];
let motorGeo, cocheGeo, mj, cj;

export async function cargarModelos(progreso) {
  const l = new GLTFLoader(), json = u => fetch(u).then(r => r.json()), glb = u => fetch(u).then(r => r.arrayBuffer()).then(b => l.parseAsync(b, ''));
  let k = 0; const paso = p => p.then(x => (progreso(++k / 4), x));
  const r = await Promise.all([paso(json('datos/motor.json')), paso(json('datos/coche.json')), paso(glb('datos/motor.glb')), paso(glb('datos/coche.glb'))]);
  [mj, cj] = r; motorGeo = indexar(r[2].scene); cocheGeo = indexar(r[3].scene);
}
function indexar(escena) { const m = {}; for (const o of [...escena.children]) m[o.name] = o; return m; }
const base = (ruta, nombre) => { const o = ruta[nombre]; if (!o) throw new Error('Falta el modelo ' + nombre); const c = o.clone(true); c.position.set(0, 0, 0); c.rotation.set(0, 0, 0); return c; };
const cadaMalla = (o, f) => o.traverse(x => x.isMesh && f(x));

export function crearMotor() {
  const g = new T.Group(), piezas = [];
  for (const [nombre, p] of Object.entries(mj.piezas)) {
    if (nombre === 'motor_carrera') continue;
    p.montaje.forEach((m, i) => {
      const o = base(motorGeo, nombre); o.position.set(...m.posicion); o.rotation.x = T.MathUtils.degToRad(m.giro_x); g.add(o);
      const q = { o, nombre, i, hueco: p.hueco, variante: p.variante, pos: o.position.clone(), eje: new T.Vector3(...p.despiece.eje), dist: p.despiece.distancia, entra: 0, tipo: nombre.replace(/_(serie|a|b)(?=_|$)/, '') };
      cadaMalla(o, x => { x.material = x.material.clone(); x.castShadow = x.receiveShadow = true; x.userData.hueco = p.hueco; }); piezas.push(q);
    });
  }
  const an = mj.animacion, rad = an.desfase_grados.map(T.MathUtils.degToRad), motor = { g, piezas, th: 0, abierto: 0, meta: 0, codo: .43, elegido: null };
  motor.poner = (ficha, nuevo) => {
    for (const q of piezas) if (q.hueco && q.variante) { q.o.visible = letra(q.hueco, ficha.piezas[q.hueco].pieza) === q.variante; if (q.hueco === nuevo && q.o.visible) q.entra = 1; }
    motor.codo = an.media_carrera[letra('ciguenal', ficha.piezas.ciguenal.pieza)];
  };
  motor.paso = (dt, rpm, t) => {
    motor.th += Math.min(rpm, 900) / 60 * 6.283 * dt * .5; motor.abierto += (motor.meta - motor.abierto) * Math.min(1, dt * 5);
    for (const q of piezas) {
      q.entra = Math.max(0, q.entra - dt * 2); const e = q.entra ** 2, f = q.dist * motor.abierto + (e ? e * 3 : 0), th = motor.th;
      q.o.position.copy(q.pos);
      if (q.tipo === 'motor_pistones' || q.tipo === 'motor_biela') {
        const a = th + rad[q.i], r = motor.codo, L = an.biela, sy = r * Math.cos(a), sz = r * Math.sin(a);
        if (q.tipo === 'motor_biela') { q.o.position.y = sy; q.o.position.z = sz; q.o.rotation.x = -Math.asin(sz / L); } else q.o.position.y = sy + Math.sqrt(L * L - sz * sz);
      } else if (q.tipo === 'motor_ciguenal' || q.tipo === 'motor_volante') q.o.rotation.x = th; else if (q.tipo.startsWith('motor_levas')) q.o.rotation.x = th / 2;
      q.o.position.addScaledVector(q.eje, f);
      const brillo = motor.elegido && q.hueco === motor.elegido ? .22 + .16 * Math.sin(t * 5) : 0; cadaMalla(q.o, x => { x.material.emissive?.setHex(0xf2541b); x.material.emissiveIntensity = brillo; });
    }
  };
  return motor;
}

export function crearCoche({ color = 0xf2541b, fantasma = false } = {}) {
  const g = new T.Group(), caja = new T.Group(), ruedas = [], piezas = []; g.add(caja); let pintura = [];
  const fino = fantasma && new T.MeshStandardMaterial({ color, transparent: true, opacity: .38, roughness: .5, depthWrite: false });
  const preparar = (o, hueco) => cadaMalla(o, x => {
    if (fantasma) { x.material = fino; return; }
    x.castShadow = true; x.receiveShadow = true; x.userData.hueco = hueco; x.material = x.material.clone();
    if (x.material.name === 'pintura') { x.material.color.set(color); x.material.roughness = .38; x.material.metalness = .05; pintura.push(x.material); }
  });
  for (const [nombre, p] of Object.entries(cj.piezas)) p.montaje.forEach((m, i) => {
    const o = base(cocheGeo, nombre), esRueda = p.hueco === 'neumaticos'; preparar(o, p.hueco); let nodo = o;
    if (p.centro_malla && /diferencial|final/.test(nombre) && Math.abs(p.centro_malla[2]) > .8) { nodo = new T.Group(); o.position.set(0, .35, -1.25); nodo.add(o); }
    if (esRueda) { nodo = new T.Group(); nodo.add(o); g.add(nodo); } else (p.sube_con?.includes('suspension') === false || p.hueco === 'suspension' ? g : caja).add(nodo);
    nodo.position.set(...m.posicion); if (m.giro_y) nodo.rotation.y = T.MathUtils.degToRad(m.giro_y);
    piezas.push({ o: nodo, giro: o, nombre, hueco: p.hueco, variante: p.variante, pos: nodo.position.clone(), eje: new T.Vector3(...(m.despiece_eje ?? p.despiece?.eje ?? [0, 1, 0])), entra: 0, rueda: esRueda, eleva: nodo.parent === g, capo: p.hueco === 'capo', hoja: nombre.endsWith('_hoja'), giroY: nodo.rotation.y });
  });
  if (cj.motor_carrera && !fantasma) { const o = base(motorGeo, 'motor_carrera'), k = cj.motor_carrera; preparar(o); const s = new T.Group(); s.add(o); s.position.set(...k.posicion); s.scale.setScalar(k.escala); s.rotation.y = T.MathUtils.degToRad(k.giro_y ?? 0); caja.add(s); }
  const coche = { g, caja, piezas, elegido: null, altura: 0, metaAltura: 0, sube: 0, capo: 0, metaCapo: 0, morro: 0, balanceo: 0, giroRueda: 0 };
  coche.poner = (ficha, nuevo) => {
    for (const q of piezas) if (q.hueco && q.variante) { q.o.visible = letra(q.hueco, ficha.piezas[q.hueco].pieza) === q.variante; if (q.hueco === nuevo && q.o.visible) q.entra = 1; }
    for (const q of piezas) if (q.hoja) q.giro.rotation.x = T.MathUtils.degToRad(ficha.aleron);
    coche.sube = cj.alturas.neumaticos[letra('neumaticos', ficha.piezas.neumaticos.pieza)]; coche.metaAltura = cj.alturas.suspension[letra('suspension', ficha.piezas.suspension.pieza)] + coche.sube;
  };
  coche.pintar = c => pintura.forEach(m => m.color.set(c));
  // vel en m/s, volante -1..1, morro y balanceo en radianes
  coche.paso = (dt, t, { vel = 0, volante = 0, morro = 0, balanceo = 0, hunde = 0 } = {}) => {
    const k = Math.min(1, dt * 7); coche.altura += (coche.metaAltura + hunde - coche.altura) * k; coche.morro += (morro - coche.morro) * k; coche.balanceo += (balanceo - coche.balanceo) * k;
    coche.capo += (coche.metaCapo - coche.capo) * k; caja.position.y = coche.altura; caja.rotation.set(coche.morro, 0, coche.balanceo); coche.giroRueda += vel / .35 * dt;
    for (const q of piezas) {
      q.entra = Math.max(0, q.entra - dt * 2); q.o.position.copy(q.pos).addScaledVector(q.eje, q.entra ** 2 * .9); if (q.eleva) q.o.position.y += coche.sube; if (q.capo) q.o.rotation.x = -coche.capo;
      if (q.rueda) { q.giro.rotation.x = q.giroY ? -coche.giroRueda : coche.giroRueda; q.o.rotation.y = q.giroY + (q.pos.z > 0 ? volante * .5 : 0); }
      if (!fantasma && (coche.elegido || q.brilla)) { q.brilla = q.hueco === coche.elegido && !!q.hueco; const b = q.brilla ? .18 + .14 * Math.sin(t * 5) : 0; cadaMalla(q.o, x => { x.material.emissive?.setHex(0xf2541b); x.material.emissiveIntensity = b; }); }
    }
  };
  return coche;
}
