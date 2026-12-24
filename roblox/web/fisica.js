// Traducción a JavaScript de roblox/src/shared. Los números salen de datos/modelo.json, generado
// desde Luau: aquí no hay ninguno propio. `node probar-fisica.mjs` compara los dos.
export let D, M;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const porHueco = {};

export function cargar(datos) {
  D = datos; M = datos.modelo;
  for (const h of D.huecos) porHueco[h.id] = Object.fromEntries(h.piezas.map(p => [p.id, p]));
}

/* ---------- Ficha ---------- */
export const hueco = id => D.huecos.find(h => h.id === id);
export const pieza = (h, id) => porHueco[h]?.[id];
export function fichaNueva(cambios = {}, aleron = D.aleronInicial, grado = 1) {
  const piezas = {};
  for (const h of D.huecos) piezas[h.id] = { pieza: cambios[h.id] ?? 'serie', grado };
  return { version: D.version, piezas, aleron };
}
export const con = (f, h, id, grado = 1) => ({ ...f, piezas: { ...f.piezas, [h]: { pieza: id, grado } } });
export const conAleron = (f, a) => ({ ...f, aleron: a });

const factorGrado = (signo, g) => signo === '+' ? 1 + M.gradoBeneficio * (g - 1) : signo === '-' ? 1 - M.gradoContra * (g - 1) : 1;

export function aCoche(ficha, gradoMaximo = M.gradoMax) {
  const c = {}, modos = {};
  for (const k of D.campos) { c[k.id] = k.base; modos[k.id] = k.modo; }
  for (const h of D.huecos) {
    const m = ficha.piezas[h.id], p = porHueco[h.id][m.pieza], g = Math.min(m.grado, gradoMaximo);
    let bien = p.neumatico != null;
    for (const [id, d] of Object.entries(p.datos)) {
      if (d.signo === '+') bien = true;
      const k = factorGrado(d.signo, g);
      if (modos[id] === 'producto') c[id] *= 1 + (d.valor - 1) * k; else c[id] += d.valor * k;
    }
    if (!bien && p.id !== 'serie' && !p.oculta) c.par *= 1 + M.gradoPar * (g - 1);
    if (p.neumatico) { c.neumatico = p.neumatico; c.neumaticoGrado = g; }
  }
  c.aleron = clamp(ficha.aleron, 0, c.aleronMax);
  c.masa = M.masaBase + c.kg;
  return c;
}

/* ---------- Motor ---------- */
export const rpmCorte = c => M.rpmCorte * c.corte;
export const picado = (c, temp) => Math.max(0, M.picadoCompresion * c.compresion + M.picadoTemp * Math.max(0, temp - M.tempPicado) - c.margenBujia);
export function par(c, n, temp, polvo, protegido) {
  const corte = rpmCorte(c);
  if (n >= corte || n <= 0) return 0;
  const litros = M.litros * c.cilindrada, x = n / c.pico - 1;
  const caida = x < 0 ? c.caida : M.caidaAlta;
  const forma = Math.max(M.formaMinima, 1 - caida * x * x);
  const aire = Math.min(1, M.aire * c.flujo / (litros * n));
  const det = Math.max(M.minimoPicado, 1 - M.perdidaPicado * picado(c, temp));
  const bajo = clamp((M.rpmBajo + M.suavizadoBajo - n) / M.suavizadoBajo, 0, 1);
  let p = M.parBase * (litros / M.litros) * (1 + M.parPorCompresion * c.compresion);
  p *= c.par * (1 + (c.parBajo - 1) * bajo) * (1 - c.perdidaPolvo * polvo);
  p *= forma * aire * det;
  p *= Math.min(1, (corte - n) / (corte * M.suavizadoCorte));
  return protegido ? p * M.parProteccion : p;
}
export const kW = (p, n) => p * n / 9549;
function maximo(c, f) {
  let mejor = 0, rpm = 0;
  for (let n = 1000; n <= Math.floor(rpmCorte(c)); n += 20) { const y = f(n); if (y > mejor) { mejor = y; rpm = n; } }
  return [mejor, rpm];
}
export const potenciaMaxima = c => maximo(c, n => par(c, n, M.tempSalida, 0, false) * n / 7024);
export const parMaximo = c => maximo(c, n => par(c, n, M.tempSalida, 0, false));
export function calentamiento(c, kw, v, temp) {
  const sale = M.enfriamiento * c.refrigeracion * (M.enfriamientoParado + v / M.velocidadEnfriar) * (temp - M.tempAire);
  return (M.calorPorKW * kw * c.calor - sale) / M.inerciaTermica;
}

/* ---------- Aerodinámica ---------- */
export function coeficientes(c) {
  const suelo = clamp(1 - M.sueloPorCm * c.suspension, M.sueloMin, M.sueloMax), a = c.aleron;
  const exceso = Math.max(0, a - c.aleronPerdida);
  const ala = Math.max(0, c.aleronCarga * (a - exceso) - M.perdidaPorGrado * exceso);
  return [c.delFijo + c.delSuelo * suelo + M.repartoAleronDel * ala, c.trasFijo + c.trasSuelo * suelo + ala,
    c.cda + c.aleronBase + c.aleronCuad * a * a, exceso > 0];
}
export function aero(c, v, cos = 1) {
  const [del, tras, cda, enPerdida] = coeficientes(c), q = M.densidadMedia * v * v;
  const delantera = M.exageracion * q * del, trasera = M.exageracion * q * tras, eje = c.masa * M.gravedad * cos / 2;
  const repartoDel = Math.max(.05, 1 + delantera / eje), repartoTras = Math.max(.05, 1 + trasera / eje);
  return {
    delantera, trasera, resistencia: q * cda, repartoDel, repartoTras,
    repartoCurva: M.ejeDebil * Math.min(repartoDel, repartoTras) + (1 - M.ejeDebil) * Math.max(repartoDel, repartoTras),
    balance: repartoDel / repartoTras, enPerdida,
  };
}

/* ---------- Dinámica ---------- */
const RPM = 60 / (2 * Math.PI);
export const estadoInicial = (v = 0) => ({ v, temp: M.tempSalida, marcha: 1, pausa: 0, protegido: false });
export const alturaLibre = c => M.despejeBase + c.suspension + c.despeje;
export function agarre(c, t) {
  const serie = t.agarre.serie, d = t.agarre[c.neumatico] - serie, g = c.neumaticoGrado - 1;
  const mu = serie + d * (d > 0 ? 1 + M.gradoBeneficio * g : 1 - M.gradoContra * g);
  return mu * (1 - M.bacheRigidez * t.bache * c.rigidez);
}
const angulo = p => { const h = Math.sqrt(1 + p * p); return [p / h, 1 / h]; };
export const rpm = (c, v, m) => v * M.marchas[m - 1] * c.final / M.radioRueda * RPM;
function empuje(c, e, polvo, m) {
  const n = Math.max(rpm(c, e.v, m), M.rpmEmbrague), p = par(c, n, e.temp, polvo, e.protegido);
  return [p * M.marchas[m - 1] * c.final / M.radioRueda * M.rendimiento, kW(p, n)];
}
export function fuerzas(c, e, tramo, ayuda) {
  const t = tramo.terreno, [sen, cos] = angulo(tramo.pendiente), a = aero(c, e.v, cos), peso = c.masa * M.gravedad, mu = agarre(c, t);
  const giro = c.giro * (1 - M.giroPorCm * c.suspension), lateral = mu * M.gravedad * cos * giro * a.repartoCurva;
  const uso = tramo.radio > 0 ? Math.min(1, e.v * e.v / tramo.radio / lateral) : 0;
  const apoyo = Math.max(0, peso * cos + a.delantera + a.trasera), lado = 2 * t.desequilibrio * c.rigidez * (1 - c.bloqueo);
  const total = mu * apoyo * Math.sqrt(1 - uso * uso);
  let traccion = total * (1 - Math.min(1, lado));
  if (ayuda) traccion *= 1 - (1 - ayuda) * c.patina;
  const roce = clamp((tramo.surco - alturaLibre(c)) * M.rocePorCm, 0, M.roceMaximo) * c.roce;
  const [motor, potencia] = empuje(c, e, t.polvo, e.marcha), rel = M.marchas[e.marcha - 1] * c.final / M.radioRueda;
  return { motor, traccion, resistencia: peso * (sen + t.rodadura * cos) + a.resistencia + roce, freno: total,
    masaEfectiva: c.masa + c.inercia * rel * rel, potencia, aceleracionLateral: lateral, aero: a, roce };
}
function marchaIdeal(c, e, tramo, f) {
  const m = e.marcha, polvo = tramo.terreno.polvo, actual = Math.min(f.motor, f.traccion);
  if (m < M.marchas.length) {
    const larga = Math.min(empuje(c, e, polvo, m + 1)[0], f.traccion);
    if (larga > actual && larga > f.resistencia) {
      const tras = { ...e, v: Math.max(0, e.v - f.resistencia / c.masa * M.pausaCambio) };
      if (empuje(c, tras, polvo, m + 1)[0] > f.resistencia) return m + 1;
    }
  }
  if (m > 1 && rpm(c, e.v, m - 1) < rpmCorte(c) * M.rpmReducir) {
    if (Math.min(empuje(c, e, polvo, m - 1)[0], f.traccion) > actual * M.margenReducir) return m - 1;
  }
  return m;
}
export function avanzar(c, e, tramo, f, mandos, dt) {
  const gas = clamp(mandos.gas, 0, 1);
  let { marcha, pausa } = e;
  if (pausa === 0) { marcha = marchaIdeal(c, e, tramo, f); if (marcha !== e.marcha) pausa = M.pausaCambio; }
  const parado = Math.min(pausa, dt) / dt;
  let fuerza = f.motor * gas; const patina = fuerza > f.traccion;
  if (patina) fuerza = mandos.ayuda ? f.traccion : f.traccion * (1 - M.perdidaPatinar * c.patina);
  const usado = f.motor > 0 ? Math.min(gas, fuerza / f.motor) : 0;
  const neta = fuerza * (1 - parado) - f.resistencia - f.freno * clamp(mandos.freno, 0, 1);
  const v = Math.max(0, e.v + neta / f.masaEfectiva * dt);
  const temp = e.temp + calentamiento(c, f.potencia * usado * (1 - parado), e.v, e.temp) * dt;
  return [{ v, temp, marcha, pausa: Math.max(0, pausa - dt), protegido: e.protegido ? temp > M.tempRecupera : temp > M.tempProteccion, patina },
    (e.v + v) / 2 * dt];
}
export const paso = (c, e, tramo, mandos, dt) => avanzar(c, e, tramo, fuerzas(c, e, tramo, mandos.ayuda), mandos, dt);

/* ---------- Trazado y simulador ---------- */
export function recorridos(pista) {
  let lista = [{ id: '', facil: true, tramos: [] }];
  pista.sectores.forEach((s, i) => {
    const rutas = [...s.rutas].sort((a, b) => (b.facil === true) - (a.facil === true)), sig = [];
    for (const r of rutas) for (const previo of lista) {
      const tramos = [...previo.tramos];
      for (const x of r.trazado) for (let k = 0; k < Math.max(1, Math.round(x.largo / M.pasoTramo)); k++)
        tramos.push({ pendiente: x.pendiente, terreno: D.terrenos[x.terreno], radio: x.radio ?? 0, surco: x.surco ?? 0, sector: i + 1 });
      sig.push({ id: rutas.length === 1 ? previo.id : previo.id === '' ? r.id : `${previo.id}+${r.id}`, facil: previo.facil && (rutas.length === 1 || r.facil === true), tramos });
    }
    lista = sig;
  });
  return lista;
}
function limiteCurva(c, tramo, p) {
  if (tramo.radio <= 0) return M.velocidadMaxima;
  const cos = angulo(tramo.pendiente)[1], porV2 = (aero(c, 10, cos).repartoCurva - 1) / 100, giro = c.giro * (1 - M.giroPorCm * c.suspension);
  const sin = tramo.radio * agarre(c, tramo.terreno) * M.gravedad * cos * giro, div = 1 - sin * porV2;
  return div <= 0 ? M.velocidadMaxima : Math.min(M.velocidadMaxima, Math.sqrt(sin / div) * p.curva);
}
export function recorrer(c, rec, p = D.pilotos.ideal, salida) {
  const tr = rec.tramos, n = tr.length, curva = [], frenada = [], borde = []; borde[n] = M.velocidadMaxima;
  for (let i = n - 1; i >= 0; i--) {
    curva[i] = limiteCurva(c, tr[i], p);
    const f = fuerzas(c, { ...estadoInicial(Math.min(curva[i], borde[i + 1]) * .7) }, tr[i]);
    frenada[i] = Math.max(.5, (f.freno * p.freno + f.resistencia) / c.masa);
    borde[i] = Math.min(curva[i], Math.sqrt(borde[i + 1] ** 2 + 2 * frenada[i] * M.pasoTramo));
  }
  let e = salida ?? estadoInicial(), t = 0, tempMaxima = e.temp;
  const tiempos = [], velocidades = [], sectores = [];
  for (let i = 0; i < n; i++) {
    let resto = M.pasoTramo; const inicio = t, tramo = tr[i];
    while (resto > 1e-6) {
      if (t > M.tiempoMaximo) return { terminado: false, tiempo: Infinity, tempMaxima, ruta: rec.id, tiempos, velocidades, sectores };
      let dt = M.dt; const f = fuerzas(c, e, tramo, p.traccion), man = { gas: p.gas, freno: 0, ayuda: p.traccion };
      const tope = Math.min(curva[i], Math.sqrt(borde[i + 1] ** 2 + 2 * frenada[i] * Math.max(0, resto - e.v * dt)));
      const pedida = (tope - e.v) / dt * f.masaEfectiva + f.resistencia;
      if (pedida < 0) { man.gas = 0; man.freno = Math.min(1, -pedida / f.freno); }
      else if (pedida < Math.min(f.motor * p.gas, f.traccion)) man.gas = pedida / f.motor;
      else if (e.v < .1 && Math.min(f.motor, f.traccion) <= f.resistencia) man.gas = 0;
      let [sig, m] = avanzar(c, e, tramo, f, man, dt);
      if (m > resto) {
        const a = (sig.v - e.v) / dt, vb = Math.sqrt(Math.max(0, e.v * e.v + 2 * a * resto));
        dt = Math.min(dt, 2 * resto / Math.max(1e-6, e.v + vb));
        [sig] = avanzar(c, e, tramo, f, man, dt); m = resto;
      }
      t += dt; resto -= m; e = sig; tempMaxima = Math.max(tempMaxima, e.temp);
    }
    tiempos[i] = t - inicio; velocidades[i] = e.v; sectores[tramo.sector - 1] = (sectores[tramo.sector - 1] ?? 0) + tiempos[i];
  }
  return { terminado: true, tiempo: t, tempMaxima, ruta: rec.id, tiempos, velocidades, sectores };
}
export function simular(c, pista, p) {
  let mejor; for (const r of recorridos(pista)) { const x = recorrer(c, r, p); if (!mejor || x.tiempo < mejor.tiempo) mejor = x; }
  return mejor;
}

/* ---------- Categoría y caja negra ---------- */
export const cvPorTonelada = c => potenciaMaxima(c)[0] / (c.masa / 1000);
export function categoria(ficha) {
  for (const k of D.categorias) if (k.limite == null || typeof k.limite !== 'number' || cvPorTonelada(aCoche(ficha, k.gradoMax)) <= k.limite) return k.id;
  return 'S';
}
export function cambios(ficha) {
  const l = [];
  for (const h of D.huecos) for (const p of h.piezas) if (!p.oculta && ficha.piezas[h.id].pieza !== p.id)
    l.push({ hueco: h.id, pieza: p.id, aleron: Math.min(ficha.aleron, aCoche(con(ficha, h.id, p.id)).aleronMax) });
  for (let a = 0; a <= aCoche(ficha).aleronMax; a += 2) if (a !== ficha.aleron) l.push({ hueco: 'aleron', pieza: ficha.piezas.aleron.pieza, aleron: a });
  return l;
}
export const aplicar = (f, x) => conAleron(con(f, x.hueco, x.pieza), x.aleron);
export function mejorar(ficha, coste, pasadas = 2) {
  let mejor = coste(ficha);
  for (let k = 0; k < pasadas; k++) {
    const antes = mejor;
    for (const h of D.huecos) { const base = ficha; for (const x of cambios(base)) if (x.hueco === h.id) { const f = aplicar(base, x), t = coste(f); if (t < mejor) { ficha = f; mejor = t; } } }
    if (mejor === antes) break;
  }
  return [ficha, mejor];
}
export function analizar(ficha, rec, tiempos) {
  const ideal = f => recorrer(aCoche(f), rec), actual = ideal(ficha);
  const real = tiempos.reduce((a, b) => a + b, 0), destreza = tiempos.map((t, i) => clamp(actual.tiempos[i] / Math.max(t, 1e-3), .3, 1.1));
  const consejos = [];
  for (const cambio of cambios(ficha)) {
    const n = ideal(aplicar(ficha, cambio)); if (!n.terminado) continue;
    let gana = 0; const s = [];
    rec.tramos.forEach((t, i) => { const d = (actual.tiempos[i] - n.tiempos[i]) / destreza[i]; gana += d; s[t.sector - 1] = (s[t.sector - 1] ?? 0) + d; });
    consejos.push({ cambio, gana, sector: s.indexOf(Math.max(...s)) });
  }
  consejos.sort((a, b) => b.gana - a.gana);
  const [, mejor] = mejorar(ficha, f => ideal(f).tiempo);
  return { ideal: actual.tiempo, manos: real - actual.tiempo, coche: actual.tiempo - mejor, consejos };
}
