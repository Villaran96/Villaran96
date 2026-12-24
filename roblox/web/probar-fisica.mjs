// Comprueba que fisica.js calcula lo mismo que Luau, con los casos de ../export/modelo.json.
import fs from 'node:fs';
import * as F from './fisica.js';
const d = JSON.parse(fs.readFileSync(new URL('../export/modelo.json', import.meta.url)));
F.cargar(d);
let malos = 0, comparados = 0;
function igual(a, b, ruta) {
  if (typeof b === 'number') { comparados++; if (!(Math.abs(a - b) <= 1e-6 * Math.max(1, Math.abs(b)))) { malos++; if (malos < 10) console.log(ruta, a, '≠', b); } }
  else if (b && typeof b === 'object') for (const k in b) igual(a?.[k], b[k], ruta + '.' + k);
  else { comparados++; if (a !== b) { malos++; if (malos < 10) console.log(ruta, a, '≠', b); } }
}
d.casos.forEach(({ tipo, entrada: e, salida }, i) => {
  const c = F.aCoche(e.ficha, e.gradoMaximo); let r;
  if (tipo === 'coche') r = { coche: c, categoria: F.categoria(e.ficha), cvPorTonelada: F.cvPorTonelada(c) };
  if (tipo === 'par') r = { par: F.par(c, e.n, e.temp, e.polvo, e.protegido) };
  if (tipo === 'aero') r = { aero: F.aero(c, e.v) };
  if (tipo === 'paso') { const t = { ...e.tramo, terreno: d.terrenos[e.tramo.terreno] }; const [estado, metros] = F.paso(c, e.estado, t, e.mandos, e.dt); r = { estado, metros, fuerzas: F.fuerzas(c, e.estado, t, e.mandos.ayuda) }; }
  if (tipo === 'simular') r = F.simular(c, d.pistas[e.pista], d.pilotos[e.piloto]);
  igual(r, salida, `${i} ${tipo}`);
});
console.log(`${d.casos.length} casos, ${comparados} valores, ${malos} distintos`);
process.exit(malos ? 1 : 0);
