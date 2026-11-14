// Genera index.html (la web lista para tu dominio) a partir de page.html.
// page.html es la misma página sin <head> propio: así se publica la vista previa en claude.ai.
// Uso: node scripts/build.mjs [--site https://tudominio.es]
import { readFile, writeFile, readdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { writeIcons } from './icons.mjs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const siteArg = process.argv.indexOf('--site');
const site = siteArg > 0 ? String(process.argv[siteArg + 1] || '').replace(/\/$/, '') : '';

const TITLE = 'Contrapeso · Oddsmatcher y calculadoras de matched betting';
const DESCRIPTION = 'Oddsmatcher con cuotas reales, calculadoras favor-contra, combinadas y rollover, guía paso a paso de Bet365, Winamax, DAZN Bet, Sportium y Retabet y registro de beneficios.';

const page = await readFile(`${root}page.html`, 'utf8');
const body = page
  .replace(/<title>.*?<\/title>\s*/s, '')
  .replace(/<meta name="claude:viewport-fit-sides"[^>]*>\s*/, '')
  .replace(/<meta name="description"[^>]*>\s*/, '');
const headLinks = body.match(/^(<link [^>]*>\s*)+/m)?.[0] || '';
const rest = body.replace(headLinks, '');

const favicon = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="7" fill="#0d1013"/><path d="M16 9 L11 25 H21 Z" fill="#d9a441"/><rect x="3" y="7.2" width="26" height="2.4" rx="1.2" fill="#e8ecf0"/><circle cx="6.5" cy="13" r="4" fill="#8ccbfa"/><circle cx="25.5" cy="13" r="4" fill="#f5a3c6"/></svg>')}`;

const html = `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${TITLE}</title>
<meta name="description" content="${DESCRIPTION}">
<meta name="theme-color" content="#0d1013" media="(prefers-color-scheme: dark)">
<meta name="theme-color" content="#f2f4f6" media="(prefers-color-scheme: light)">
<meta property="og:title" content="Contrapeso">
<meta property="og:description" content="${DESCRIPTION}">
${site ? `<meta property="og:url" content="${site}/">\n<link rel="canonical" href="${site}/">\n` : ''}<link rel="icon" href="${favicon}">
<link rel="manifest" href="manifest.webmanifest">
<link rel="apple-touch-icon" href="assets/icons/apple-touch-icon.png">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
<meta name="apple-mobile-web-app-title" content="Contrapeso">
<style>:root{padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px)}[hidden]{display:none!important}img{max-width:100%}</style>
${headLinks.trim()}
</head>
<body>
${rest.trim()}
</body>
</html>
`;
await writeFile(`${root}index.html`, html);
console.log('index.html generado');

/* ------------------------------------------------------------ app instalable */

const icons = await writeIcons();
console.log(`iconos: ${icons.join(', ')}`);

const manifest = {
  name: 'Contrapeso · matched betting',
  short_name: 'Contrapeso',
  description: DESCRIPTION,
  lang: 'es',
  dir: 'ltr',
  start_url: './#inicio',
  scope: './',
  display: 'standalone',
  orientation: 'any',
  background_color: '#0d1013',
  theme_color: '#0d1013',
  categories: ['finance', 'sports', 'utilities'],
  icons: [
    { src: 'assets/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
    { src: 'assets/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
    { src: 'assets/icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    { src: 'assets/icons/icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' },
  ],
  shortcuts: [
    { name: 'Oddsmatcher', short_name: 'Cuotas', url: './#oddsmatcher', icons: [{ src: 'assets/icons/icon-192.png', sizes: '192x192' }] },
    { name: 'Calculadora', short_name: 'Calcular', url: './#calculadora', icons: [{ src: 'assets/icons/icon-192.png', sizes: '192x192' }] },
    { name: 'Mis bonos', short_name: 'Bonos', url: './#bonos', icons: [{ src: 'assets/icons/icon-192.png', sizes: '192x192' }] },
    { name: 'Saldos', short_name: 'Saldos', url: './#saldos', icons: [{ src: 'assets/icons/icon-192.png', sizes: '192x192' }] },
  ],
};
await writeFile(`${root}manifest.webmanifest`, `${JSON.stringify(manifest, null, 2)}\n`);

// Lo que se guarda en el móvil para abrir sin conexión, y una versión que cambia si cambia algo.
async function listFiles(dir, ext) {
  const out = [];
  for (const e of await readdir(`${root}${dir}`, { withFileTypes: true })) {
    if (e.isDirectory()) out.push(...await listFiles(`${dir}/${e.name}`, ext));
    else if (ext.test(e.name)) out.push(`${dir}/${e.name}`);
  }
  return out;
}
const precache = ['./', 'index.html', 'manifest.webmanifest', ...(await listFiles('css', /\.css$/)), ...(await listFiles('js', /\.js$/)), ...(await listFiles('assets/icons', /\.(png|svg)$/))].sort();
const hash = createHash('sha256');
for (const f of precache) if (f !== './') hash.update(f).update(await readFile(`${root}${f}`));
const version = hash.digest('hex').slice(0, 12);
const sw = (await readFile(`${root}scripts/sw.template.js`, 'utf8'))
  .replace("'__VERSION__'", JSON.stringify(version))
  .replace('__PRECACHE__', JSON.stringify(precache.map((f) => (f === './' ? f : `./${f}`)), null, 2));
await writeFile(`${root}sw.js`, sw);
console.log(`manifest.webmanifest y sw.js generados (versión ${version}, ${precache.length} archivos)`);
