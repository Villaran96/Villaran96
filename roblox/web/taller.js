// Escena del taller y del túnel de viento. Solo imagen: los números los pide juego.js a fisica.js.
import * as T from './lib/three.module.min.js';
import { crearMotor, crearCoche } from './modelos.js';
import * as F from './fisica.js';

export function crearTaller(renderer, lienzo) {
  const escena = new T.Scene(); escena.background = new T.Color(0x232c35); escena.fog = new T.Fog(0x232c35, 15, 34);
  const cam = new T.PerspectiveCamera(38, 1, .05, 60);
  const luz = (c, i, x, y, z) => { const l = new T.DirectionalLight(c, i); l.position.set(x, y, z); escena.add(l); return l; };
  const ppal = luz(0xffe2bd, 3.2, -3, 5, 4); ppal.castShadow = true; ppal.shadow.mapSize.set(1024, 1024); Object.assign(ppal.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: 1, far: 14 }); ppal.shadow.normalBias = .02;
  luz(0x9ec7ee, 1.5, 5, 2.5, 2); luz(0xffb98a, 1.8, 0, 3, -5); escena.add(new T.HemisphereLight(0xb8cde0, 0x51443a, 1.1));
  const suelo = new T.Mesh(new T.CircleGeometry(14, 48).rotateX(-Math.PI / 2), new T.MeshStandardMaterial({ color: 0x3a4753, roughness: .85 })); suelo.receiveShadow = true; escena.add(suelo);
  const aro = new T.Mesh(new T.RingGeometry(3.05, 3.12, 64).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: 0xf2541b })); aro.position.y = .004; escena.add(aro);

  const pm = new T.PMREMGenerator(renderer), sala = new T.Scene(); sala.background = new T.Color(0x39434d);
  for (const [c, x, y, z, w, h] of [[0xfff0d8, -4, 5, 3, 5, 3], [0xbfdcff, 6, 3, 1, 4, 5], [0xffc79a, 0, 3, -6, 7, 2.5], [0x54483e, 0, -5, 0, 12, 12]]) { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(y > 0 ? 6 : 1), side: 2 })); m.position.set(x, y, z); m.lookAt(0, 0, 0); sala.add(m); }
  escena.environment = pm.fromScene(sala, .03).texture; escena.environmentIntensity = .75; pm.dispose();

  // túnel: ventilador, rejilla y básculas
  const tunel = new T.Group(); escena.add(tunel); const oscuro = new T.MeshStandardMaterial({ color: 0x1b2229, roughness: .7 }), crema = new T.MeshStandardMaterial({ color: 0xe9dcc0, roughness: .6 });
  const boca = new T.Mesh(new T.TorusGeometry(1.9, .16, 10, 40), crema); boca.position.set(0, 1.75, 5.2); tunel.add(boca);
  const helice = new T.Group(); for (let i = 0; i < 7; i++) { const p = new T.Mesh(new T.BoxGeometry(.42, 1.7, .05).translate(0, .95, 0), oscuro); p.rotation.set(0, .5, 0); const h = new T.Group(); h.add(p); h.rotation.z = i / 7 * 6.283; helice.add(h); } helice.position.copy(boca.position); tunel.add(helice);
  const basculas = [1.25, -1.25].map(z => { const m = new T.Mesh(new T.BoxGeometry(2.1, .05, .8), new T.MeshStandardMaterial({ color: 0x1c8fd6, roughness: .5 })); m.position.set(0, .02, z); m.receiveShadow = true; tunel.add(m); return m; });

  const motor = crearMotor(), coche = crearCoche(); motor.g.scale.setScalar(.36); motor.g.position.y = .72; escena.add(motor.g, coche.g);
  const pie = new T.Mesh(new T.CylinderGeometry(.7, .85, .12, 32), crema); pie.position.y = .06; pie.receiveShadow = true; escena.add(pie);

  // ---- humo: puntos que recorren 14 líneas a varias alturas; cada una sigue el perfil real del coche
  const LINEAS = 14, POR = 200, N = LINEAS * POR, hp = new Float32Array(N * 3), hc = new Float32Array(N * 3), hg = new T.BufferGeometry(); hg.setAttribute('position', new T.BufferAttribute(hp, 3)); hg.setAttribute('color', new T.BufferAttribute(hc, 3));
  const cv = document.createElement('canvas'); cv.width = cv.height = 64; const x2 = cv.getContext('2d'), gr = x2.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,.9)'); gr.addColorStop(.4, 'rgba(255,255,255,.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); x2.fillStyle = gr; x2.fillRect(0, 0, 64, 64);
  const humo = new T.Points(hg, new T.PointsMaterial({ size: .13, map: new T.CanvasTexture(cv), vertexColors: true, transparent: true, opacity: .8, depthWrite: false, blending: T.AdditiveBlending })); humo.frustumCulled = false; tunel.add(humo);
  const Z0 = 4.2, Z1 = -5, M = 60; let perfiles = [];
  const rayo = new T.Raycaster(), abajo = new T.Vector3(0, -1, 0);
  function medir() {
    coche.g.updateMatrixWorld(true); perfiles = [];
    for (const x of [-.4, .4]) { const h = []; for (let i = 0; i <= M; i++) { rayo.set(new T.Vector3(x, 4, Z0 + (Z1 - Z0) * i / M), abajo); const c = rayo.intersectObject(coche.caja, true).find(q => { let o = q.object; while (o) { if (!o.visible) return false; o = o.parent; } return true; }); h.push(c ? c.point.y : 0); }
      const s = h.map((_, i) => { let m = 0; for (let j = -7; j <= 7; j++) m = Math.max(m, (h[i + j] ?? 0) * (1 - Math.abs(j) / 9) ** (j < 0 ? .5 : 1)); return m; }); perfiles.push(s.map((_, i) => (s[Math.max(0, i - 1)] + s[i] + s[Math.min(M, i + 1)]) / 3)); }
  }

  const est = { zona: 'motor', viento: 0, humoY: .75, ficha: null, t: 0, rpm: 750, ang: { x: .42, y: .32, r: 3.4 }, meta: { x: .42, y: .32, r: 3.4 }, foco: new T.Vector3(0, 1.2, 0), metaFoco: new T.Vector3(0, 1.2, 0), lejos: 1 };
  const VISTAS = { motor: [-.0 + .42, .34, 4.3, 0, 1.18, 0], chasis: [.75, .22, 8.6, 0, .75, 0], aire: [2.2, .24, 8, 0, .8, 0], tunel: [1.42, .1, 9.2, 0, .95, -.1] };
  const CERCA = { neumaticos: [.9, .16, 7, 0, .6, .5], suspension: [.75, .02, 5.4, .3, .55, 1], diferencial: [2.75, .01, 4.6, 0, .5, -1.2], final: [2.75, .01, 4.6, 0, .5, -1.2], aleron: [2.5, .3, 5, 0, 1.3, -1.7], splitter: [.5, .12, 4.8, 0, .4, 1.9], capo: [.5, .5, 4.8, 0, .9, 1.2], bajos: [1.2, .02, 5, 0, .35, 0] };
  const ver = v => { [est.meta.x, est.meta.y, est.meta.r] = v; est.metaFoco.set(v[3], v[4], v[5]); };
  const api = {
    escena, cam, motor, coche, est,
    zona(z) { est.zona = z; const m = z === 'motor'; motor.g.visible = pie.visible = m; coche.g.visible = !m; tunel.visible = z === 'tunel'; aro.visible = z !== 'tunel'; ver(VISTAS[z]); if (z === 'tunel') medir(); },
    poner(ficha, nuevo) { est.ficha = ficha; motor.poner(ficha, nuevo); coche.poner(ficha, nuevo); if (est.zona === 'tunel') medir(); },
    elegir(h) { motor.elegido = coche.elegido = h; if (est.zona === 'chasis' || est.zona === 'aire') ver(CERCA[h] ?? VISTAS[est.zona]); },
    alTocar: null,
    medida(w, h, panel) { cam.aspect = w / h; cam.fov = w < h ? 52 : 38; est.lejos = w < h ? 1.4 : 1; cam.setViewOffset(w, h, panel[0] / 2, panel[1] / 2, w, h); cam.updateProjectionMatrix(); },
    paso(dt) {
      est.t += dt; const k = Math.min(1, dt * 5), a = est.ang, m = est.meta; for (const q of ['x', 'y', 'r']) a[q] += (m[q] - a[q]) * k; est.foco.lerp(est.metaFoco, k);
      cam.position.set(est.foco.x + Math.sin(a.x) * Math.cos(a.y) * a.r * est.lejos, Math.max(.12, est.foco.y + Math.sin(a.y) * a.r * est.lejos), est.foco.z + Math.cos(a.x) * Math.cos(a.y) * a.r * est.lejos); cam.lookAt(est.foco);
      if (est.zona === 'motor') motor.paso(dt, est.rpm, est.t); else {
        const v = est.zona === 'tunel' ? est.viento : 0, ae = est.ficha && F.aero(F.aCoche(est.ficha), v), kg = ae ? [ae.delantera, ae.trasera].map(n => n / 9.81) : [0, 0];
        coche.paso(dt, est.t, { hunde: -(kg[0] + kg[1]) / 9000, morro: (kg[0] - kg[1]) / 9000, vel: v });
        if (est.zona === 'tunel') { helice.rotation.z += v * dt * .5; soplar(dt, v, ae); basculas.forEach((b, i) => { b.position.y = .02 - Math.max(-.02, Math.min(.03, kg[i] / 9000)); }); }
      }
    },
    dibujar() { renderer.render(escena, cam); },
  };
  let fase = 0;
  function soplar(dt, v, ae) {
    fase += dt * v / 60; humo.visible = v > 1; if (!perfiles.length) return;
    const ala = est.ficha.piezas.aleron.pieza === 'sin' ? 0 : est.ficha.aleron, colaZ = -1.75;
    for (let l = 0; l < LINEAS; l++) for (let i = 0; i < POR; i++) {
      const u = i / POR, f = u * M, j = Math.min(M - 1, Math.floor(f)), z = Z0 + (Z1 - Z0) * u, x = l % 2 ? .4 : -.4, P = perfiles[l % 2];
      const H = P[j] + (P[j + 1] - P[j]) * (f - j) + .04, y0 = Math.max(.04, est.humoY + ((l >> 1) - 3) * .17); let y = y0 + H * Math.exp(-y0 / (H * 1.6)), xx = x;
      const tras = Math.max(0, colaZ - z); let agita = tras * .035 * (H < .1 ? 1 : .3);
      if (tras) { const cerca = Math.exp(-(((y - 1.35) / .7) ** 2)); y += tras * ala * .012 * cerca; if (ae.enPerdida) agita += tras * .28 * cerca; }
      const q = (l * POR + i) * 3, n = l * 12.9 + i * 78.2; hp[q] = xx + Math.sin(est.t * 9 + n) * agita; hp[q + 1] = Math.max(.05, y + Math.sin(est.t * 11 + n * 1.7) * agita); hp[q + 2] = z;
      const soplo = .55 + .45 * Math.sin((u * 9 - fase * 9 + l * .21) * 6.283); const pega = Math.min(1, Math.max(0, 1.25 - (y - H) * 2.2)) * Math.min(1, H), b = Math.min(1, v / 12) * Math.sin(u * 3.14) ** .4 * soplo; // pegado al coche, cálido; libre, frío
      hc[q] = b * (.45 + .55 * pega); hc[q + 1] = b * (.62 - .1 * pega); hc[q + 2] = b * (.78 - .5 * pega);
    }
    hg.attributes.position.needsUpdate = hg.attributes.color.needsUpdate = true;
  }
  // ---- dedo: girar, pellizcar y tocar piezas
  const dedos = new Map(); let mov = 0, sep = 0; const pto = new T.Vector2();
  lienzo.addEventListener('pointerdown', e => { if (!api.activo) return; dedos.set(e.pointerId, [e.clientX, e.clientY]); mov = 0; sep = 0; lienzo.setPointerCapture(e.pointerId); });
  lienzo.addEventListener('pointermove', e => {
    if (!api.activo || !dedos.has(e.pointerId)) return; const [x, y] = dedos.get(e.pointerId), dx = e.clientX - x, dy = e.clientY - y; dedos.set(e.pointerId, [e.clientX, e.clientY]); mov += Math.abs(dx) + Math.abs(dy);
    if (dedos.size === 2) { const [a, b] = [...dedos.values()], s = Math.hypot(a[0] - b[0], a[1] - b[1]); if (sep) zoom(sep / s); sep = s; return; }
    if (est.zona === 'tunel' && Math.abs(dy) > Math.abs(dx)) { est.humoY = Math.min(2.2, Math.max(.15, est.humoY - dy * .008)); return; }
    est.meta.x -= dx * .008; est.meta.y = Math.min(1.3, Math.max(-.12, est.meta.y + dy * .006));
  });
  const zoom = k => { est.meta.r = Math.min(11, Math.max(1.7, est.meta.r * k)); };
  const soltar = e => { if (!dedos.delete(e.pointerId) || mov > 9 || !api.activo) return; const r = lienzo.getBoundingClientRect(); pto.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1); rayo.setFromCamera(pto, cam);
    const c = rayo.intersectObject(est.zona === 'motor' ? motor.g : coche.g, true).find(q => { let o = q.object; while (o) { if (!o.visible) return false; o = o.parent; } return q.object.userData.hueco; }); if (c) api.alTocar?.(c.object.userData.hueco); };
  lienzo.addEventListener('pointerup', soltar); lienzo.addEventListener('pointercancel', e => dedos.delete(e.pointerId));
  lienzo.addEventListener('wheel', e => { if (api.activo) { zoom(1 + Math.sign(e.deltaY) * .08); e.preventDefault(); } }, { passive: false });
  return api;
}
