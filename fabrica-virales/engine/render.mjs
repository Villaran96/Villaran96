// Renderiza la escena fotograma a fotograma con Chromium y la codifica con ffmpeg.
// Uso:
//   node engine/render.mjs proyectos/misterio-001 --estilo cine                    (vídeo completo, sin audio)
//   node engine/render.mjs proyectos/misterio-001 --fotos 1.5,12,40 --estilo cine  (fotogramas sueltos para revisar)
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');

const ENGINE = path.dirname(fileURLToPath(import.meta.url));
const RAIZ = path.dirname(ENGINE);
const args = process.argv.slice(2);
const proyecto = args[0];
const opt = (n, d) => { const i = args.indexOf('--' + n); return i >= 0 ? args[i + 1] : d; };
const estilo = opt('estilo', 'cine');
const FPS = +opt('fps', 30);
const WORKERS = +opt('hilos', 3);
const escala = opt('escala', '1');

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.woff2': 'font/woff2' };
const server = http.createServer((req, res) => {
  const u = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  const f = u.startsWith('/node_modules/') || u.startsWith('/escena/') ? path.join(ENGINE, u) : path.join(RAIZ, u);
  fs.readFile(f, (e, d) => { if (e) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-store' }); res.end(d); });
});
await new Promise(r => server.listen(0, r));
const escena = JSON.parse(fs.readFileSync(path.join(RAIZ, proyecto, 'guion.json'))).escena || 'main';
const URLBASE = `http://127.0.0.1:${server.address().port}/escena/index.html?proyecto=${encodeURIComponent(proyecto)}&estilo=${estilo}&escala=${escala}&escena=${escena}`;

const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
async function nuevaPagina() {
  const page = await browser.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
  page.on('pageerror', e => console.error('ERROR página:', e.message));
  page.on('console', m => { if (m.type() === 'error') console.error('consola:', m.text()); });
  await page.goto(URLBASE);
  await page.waitForFunction(() => window.listo === true, null, { timeout: 120000 });
  return page;
}

const build = path.join(RAIZ, proyecto, 'build');
fs.mkdirSync(build, { recursive: true });

if (opt('fotos')) {
  const page = await nuevaPagina();
  const dir = path.join(build, 'fotos'); fs.mkdirSync(dir, { recursive: true });
  for (const spec of opt('fotos').split(',')) {
    const t0 = Date.now();
    const t = spec.includes(':') ? await page.evaluate(([id, d]) => window.inicioLinea(id) + d, spec.split(':').map(Number)) : +spec;
    await page.evaluate(t => window.renderAt(t), t);
    const f = path.join(dir, `${estilo}_${spec.replace(':', 'L')}.jpg`);
    await page.screenshot({ path: f, type: 'jpeg', quality: 90 });
    console.log(f, Date.now() - t0, 'ms');
  }
} else {
  const page0 = await nuevaPagina();
  const dur = await page0.evaluate(() => window.duracion);
  await page0.close();
  const N = Math.ceil(dur * FPS);
  const desde = +opt('desde', 0), hasta = Math.min(N, +opt('hasta', N));
  console.log(`duración ${dur.toFixed(2)} s → ${N} fotogramas, ${WORKERS} hilos`);
  const trozo = Math.ceil((hasta - desde) / WORKERS);
  const t0 = Date.now(); let hechos = 0;
  const partes = await Promise.all([...Array(WORKERS).keys()].map(async w => {
    const a = desde + w * trozo, b = Math.min(hasta, a + trozo);
    const out = path.join(build, `parte_${estilo}_${w}.mp4`);
    if (a >= b) return null;
    const page = await nuevaPagina();
    const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-',
      '-c:v', 'libx264', '-preset', 'medium', '-crf', '16', '-pix_fmt', 'yuv420p', out], { stdio: ['pipe', 'inherit', 'inherit'] });
    for (let i = a; i < b; i++) {
      await page.evaluate(t => window.renderAt(t), i / FPS);
      const img = await page.screenshot({ type: 'jpeg', quality: 94 });
      if (!ff.stdin.write(img)) await new Promise(r => ff.stdin.once('drain', r));
      if (++hechos % 60 === 0) { const s = (Date.now() - t0) / 1000; console.log(`${hechos}/${hasta - desde}  ${(s / hechos).toFixed(2)} s/fotograma  quedan ~${((hasta - desde - hechos) * s / hechos / 60).toFixed(1)} min`); }
    }
    ff.stdin.end(); await new Promise(r => ff.on('close', r)); await page.close();
    return out;
  }));
  const lista = path.join(build, `lista_${estilo}.txt`);
  fs.writeFileSync(lista, partes.filter(Boolean).map(p => `file '${p}'`).join('\n'));
  await new Promise(r => spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', lista, '-c', 'copy', path.join(build, `video_${estilo}.mp4`)], { stdio: 'inherit' }).on('close', r));
  console.log('listo:', path.join(build, `video_${estilo}.mp4`), ((Date.now() - t0) / 60000).toFixed(1), 'min');
}
await browser.close();
server.close();
