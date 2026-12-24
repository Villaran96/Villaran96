// Conducción en coordenadas de la carretera. Las fuerzas son las de fisica.js; aquí solo se añade
// cómo gira el coche según el volante, que en Roblox hará su propio motor de física.
import * as F from './fisica.js';
import { BORDE } from './pista.js';
const lim = (x, a, b) => Math.min(b, Math.max(a, x));
export const AYUDA = { direccion: .6, giroMinimo: 6.5, sobra: 1.3 };

export function crearCorredor(pista, ficha, s = 2, v = 0) {
  const c = F.aCoche(ficha), k = { c, s, d: -1.5, psi: 0, volante: 0, e: F.estadoInicial(v), t: 0, tiempos: Array(pista.largo / 10).fill(0), lado: Array(pista.largo / 10).fill(0), uso: 0, exceso: 0, curva: 0, parado: 0, inicio: s, fin: false, gas: 0 };
  k.paso = (man, dt) => {
    const tramo = pista.tramo(k.s, k.d), vel = k.e.v, i = pista.indice(k.s);
    const dv = man.volante - k.volante; k.volante += lim(dv, -dt * (man.volante ? 4 : 7), dt * (man.volante ? 4 : 7));
    const base = F.fuerzas(c, k.e, tramo.radio ? { ...tramo, radio: 0 } : tramo, .9), limite = base.aceleracionLateral / Math.max(vel * vel, .01);
    const maximo = Math.min(1 / AYUDA.giroMinimo, AYUDA.sobra * limite), ayuda = AYUDA.direccion * (1 - .6 * Math.abs(k.volante));
    const pedida = k.volante * maximo + ayuda * (pista.kappa(k.s + vel * .15) - 1.4 * k.psi / Math.max(6, vel));
    const curva = lim(pedida, -limite, limite), uso = Math.min(.92, Math.abs(curva) / limite);
    k.exceso = Math.max(0, Math.abs(pedida) / limite - 1); k.uso = uso; k.curva = curva;
    const real = { ...tramo, radio: uso > .02 && vel > .5 ? vel * vel / (base.aceleracionLateral * uso) : 0 };
    const f = F.fuerzas(c, k.e, real, .9), marchaAtras = man.freno && vel < .3 && !man.gas;
    [k.e] = F.avanzar(c, k.e, real, f, { gas: man.gas, freno: man.freno, ayuda: .9 }, dt);
    k.e.v = Math.max(0, k.e.v - Math.min(.6, k.exceso) * 5 * dt); k.gas = man.gas; k.f = f;
    const mv = marchaAtras ? -3 : (vel + k.e.v) / 2, kap = pista.kappa(k.s);
    const ds = mv * Math.cos(k.psi) * dt / Math.max(.25, 1 - kap * k.d);
    k.s = Math.max(1, k.s + ds); k.d += mv * Math.sin(k.psi) * dt; k.psi = lim(k.psi + curva * mv * dt - kap * ds, -1.3, 1.3);
    if (Math.abs(k.d) > BORDE - 1) { k.d = Math.sign(k.d) * (BORDE - 1); k.psi += (-Math.sign(k.d) * .14 - k.psi) * Math.min(1, 5 * dt); k.e.v *= 1 - .7 * dt; }
    k.atras = marchaAtras; k.terreno = tramo.terreno.id; k.roce = f.roce > 0; k.patina = k.e.patina || k.exceso > .05;
    k.parado = man.gas > .5 && k.e.v < .7 ? k.parado + dt : 0;
    if (!k.fin) {
      k.t += dt; if (i < k.tiempos.length) { k.tiempos[i] += dt; k.lado[i] += k.d * dt; }
      if (k.s >= pista.largo) k.fin = true;
    }
  };
  k.rpm = () => Math.max(F.rpm(c, k.e.v, k.e.marcha), k.gas > .1 ? 2000 : 900);
  return k;
}

// Posición en la pista de un rival o fantasma a partir de sus tiempos por tramo de 10 m.
export function crearFantasma(tiempos, d = 0) {
  const acum = [0]; for (const t of tiempos) acum.push(acum.at(-1) + t);
  return { total: acum.at(-1), d, s(t) { if (t >= acum.at(-1)) return tiempos.length * 10; let i = 1; while (acum[i] < t) i++; return (i - 1 + (t - acum[i - 1]) / Math.max(1e-6, tiempos[i - 1])) * 10; } };
}

// Conductor automático: sirve para probar y para el paseo de la portada.
export function autopiloto(pista, k, { margen = .85, carril = null } = {}) {
  const v = k.e.v; let tope = 60;
  for (let q = 0; q < 90; q += 4) { const kap = Math.abs(pista.kappa(k.s + q)); if (kap > .004) { const tr = pista.tramo(k.s + q, 0), a = F.fuerzas(k.c, { ...k.e, v: Math.sqrt(7 / kap) }, { ...tr, radio: 0 }, .9).aceleracionLateral; tope = Math.min(tope, Math.sqrt(margen ** 2 * a / kap + 2 * 5 * margen * Math.max(0, q - 3))); } }
  const meta = carril ?? -1.5, kq = pista.kappa(k.s + v * .15) - .025 * (k.d - meta) - .28 * k.psi;
  const lims = (k.f?.aceleracionLateral ?? 8) / Math.max(v * v, .01), max = Math.min(1 / AYUDA.giroMinimo, AYUDA.sobra * lims), ay = AYUDA.direccion;
  const volante = Math.max(-1, Math.min(1, (kq - ay * (pista.kappa(k.s + v * .15) - 1.4 * k.psi / Math.max(6, v))) / max));
  return { volante, gas: v < tope ? 1 : 0, freno: v > tope * 1.06 ? Math.min(1, (v - tope) / 3) : 0 };
}
