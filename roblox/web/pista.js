// De los tramos de 10 m (datos) a una carretera en el espacio. Coordenadas: s = metros recorridos,
// d = metros a la izquierda del centro. No depende de three.js.
import * as F from './fisica.js';
export const ANCHO = 5, BORDE = 9, PASO = 2;

// Signo de cada curva (1 = izquierda), elegido para que la montaña no se cruce consigo misma.
const GIROS = [1, -1, 1, 1, -1, 1, -1, -1, -1];

export function crearPista() {
  // De las rutas del diseño, esta versión usa la rampa directa y los surcos: el atajo atasca algunos montajes y aquí no hay otro camino.
  const rec = F.recorridos(F.D.pistas.montana).find(r => r.id === 'rampa+surcos');
  const largo = rec.tramos.length * 10, ultimo = rec.tramos.at(-1);
  const tramos = [...rec.tramos, ...Array.from({ length: 6 }, () => ({ ...ultimo, radio: 0, pendiente: 0 }))]; // escapatoria tras la meta
  const n = tramos.length * 10 / PASO + 1;

  // curvatura: la de los datos, más un vaivén suave en las rectas para que haya algo que trazar
  const kappa = new Float32Array(n), alto = new Float32Array(n);
  let curva = -1, radio = 0, y = 0;
  for (let i = 0; i < n; i++) {
    const t = tramos[Math.min(tramos.length - 1, Math.floor(i * PASO / 10))];
    if (t.radio && t.radio !== radio) curva++;
    radio = t.radio;
    kappa[i] = radio ? GIROS[curva] / radio : t.pendiente > .3 ? 0 : i * PASO >= largo ? 0 : Math.sin(i * PASO / 27) / (t.sector === 3 ? 230 : 120);
    alto[i] = y; y += t.pendiente * PASO;
  }
  const suave = (a, r) => a.map((_, i) => { let s = 0, m = 0; for (let j = Math.max(0, i - r); j <= Math.min(n - 1, i + r); j++) { s += a[j]; m++; } return s / m; });
  const h = suave(alto, 4), kp = suave(kappa, 1);
  const x = new Float32Array(n), z = new Float32Array(n), a = new Float32Array(n);
  for (let i = 1; i < n; i++) {
    a[i] = a[i - 1] + (kp[i - 1] + kp[i]) / 2 * PASO; const m = (a[i] + a[i - 1]) / 2;
    x[i] = x[i - 1] + Math.sin(m) * PASO; z[i] = z[i - 1] + Math.cos(m) * PASO;
  }
  const lerp = (v, s) => { const f = Math.min(n - 1.001, Math.max(0, s / PASO)), i = Math.floor(f); return v[i] + (v[i + 1] - v[i]) * (f - i); };
  const indice = s => Math.min(tramos.length - 1, Math.max(0, Math.floor(s / 10)));
  const p = {
    largo, tramos, n, x, z, h, a, kp, indice,
    inicioSector: [1, 2, 3].map(k => tramos.findIndex(t => t.sector === k) * 10),
    kappa: s => lerp(kp, s), rumbo: s => lerp(a, s), altura: s => lerp(h, s),
    pendiente: s => (lerp(h, s + 2) - lerp(h, s - 2)) / 4,
    punto(s, d) { const r = lerp(a, s); return [lerp(x, s) + Math.cos(r) * d, lerp(h, s), lerp(z, s) - Math.sin(r) * d + Math.min(0, s)]; }, // s < 0: explanada de salida
    tramo(s, d) {
      const t = tramos[indice(s)];
      if (Math.abs(d) <= ANCHO) return t;
      return { ...t, surco: 0, terreno: { ...F.D.terrenos.grava, rodadura: .2, polvo: .4 } };
    },
  };
  p.ruta = { id: 'web', tramos: tramos.slice(0, largo / 10) };
  p.estimar = ficha => F.recorrer(F.aCoche(ficha), p.ruta);
  return p;
}
