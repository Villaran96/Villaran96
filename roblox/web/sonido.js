// Sonido sintetizado: motor (sigue las rpm del modelo), rodadura, golpes de montaje y viento.
let ac, m, r, v, maestro;
const ruidoBuf = () => { const b = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return b; };
export let mudo = false;
export function silenciar(x) { mudo = x; if (maestro) maestro.gain.setTargetAtTime(x ? 0 : .5, ac.currentTime, .05); }
// Solo desde un gesto del jugador.
export function encender() {
  if (ac) { ac.resume(); return; }
  try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch { return; }
  maestro = ac.createGain(); maestro.gain.value = mudo ? 0 : .5; const comp = ac.createDynamicsCompressor(); maestro.connect(comp).connect(ac.destination);
  const filtro = ac.createBiquadFilter(); filtro.type = 'lowpass'; filtro.frequency.value = 500; const g = ac.createGain(); g.gain.value = 0;
  const osc = [['sawtooth', 1, .34], ['square', .5, .22], ['triangle', 2, .16], ['sawtooth', .505, .16]].map(([type, k, vol]) => { const o = ac.createOscillator(), a = ac.createGain(); o.type = type; a.gain.value = vol; o.connect(a).connect(filtro); o.start(); return [o, k]; });
  const am = ac.createGain(); am.gain.value = 1; filtro.connect(am).connect(g).connect(maestro); m = { osc, filtro, g, am };
  const bucle = (tipo, f) => { const s = ac.createBufferSource(); s.buffer = ruidoBuf(); s.loop = true; const q = ac.createBiquadFilter(); q.type = tipo; q.frequency.value = f; const a = ac.createGain(); a.gain.value = 0; s.connect(q).connect(a).connect(maestro); s.start(); return { q, a }; };
  r = bucle('lowpass', 300); v = bucle('bandpass', 700);
}
// carga 0..1 (gas), grave: escape de par, picado y rota: petardeo
export function motor(rpm, carga, { grave = 0, picado = 0, rota = false, volumen = 1 } = {}) {
  if (!m) return; const t = ac.currentTime, f = rpm / 30; // 4 cilindros: 2 explosiones por vuelta
  for (const [o, k] of m.osc) o.frequency.setTargetAtTime(f * k * (1 + (rota ? (Math.random() - .5) * .12 : 0)), t, .03);
  m.filtro.frequency.setTargetAtTime((260 + rpm * .22 + carga * 900) * (1 - grave * .35), t, .05);
  const fallo = (rota && Math.random() < .3) || Math.random() < picado * .5 ? .25 : 1;
  m.am.gain.setTargetAtTime(fallo, t, .012); m.g.gain.setTargetAtTime(volumen * (.1 + carga * .16 + rpm / 60000), t, .05);
}
export function rodar(vel, patina, terreno) { if (!r) return; const t = ac.currentTime; r.q.frequency.setTargetAtTime(terreno === 'barro' ? 240 : terreno === 'grava' ? 900 : 420, t, .1); r.a.gain.setTargetAtTime(Math.min(.3, vel / 110 + (patina ? .13 : 0)), t, .08); }
export function viento(x) { if (!v) return; const t = ac.currentTime; v.q.frequency.setTargetAtTime(350 + x * 900, t, .2); v.a.gain.setTargetAtTime(x * .35, t, .2); }
export function callar() { if (!m) return; const t = ac.currentTime; for (const a of [m.g, r.a, v.a]) a.gain.setTargetAtTime(0, t, .08); }
function nota(tipo, f, f2, dur, vol, cuando = 0) { if (!ac) return; const t = ac.currentTime + cuando, o = ac.createOscillator(), a = ac.createGain(); o.type = tipo; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f2, t + dur); a.gain.setValueAtTime(vol, t); a.gain.exponentialRampToValueAtTime(.001, t + dur); o.connect(a).connect(maestro); o.start(t); o.stop(t + dur); }
export const encaje = () => { nota('square', 1900, 700, .05, .25, .28); nota('triangle', 320, 110, .22, .7, .28); nota('sine', 2600, 2200, .3, .12, .3); };
export const toque = () => nota('triangle', 700, 500, .06, .2);
export const pitido = alto => nota('square', alto ? 1050 : 620, alto ? 1050 : 620, alto ? .45 : .14, .18);
export const hito = () => [0, .1, .2].forEach((c, i) => nota('triangle', 520 * 1.26 ** i, 520 * 1.26 ** i, .25, .3, c));
