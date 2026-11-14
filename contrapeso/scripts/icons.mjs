// Genera los iconos de la app (PNG y SVG) a partir del logo, sin dependencias.
// Uso: node scripts/icons.mjs  →  assets/icons/*.png y assets/icons/icon.svg
//
// El logo se describe con figuras simples (rectángulos redondeados, círculos y un
// triángulo) en un lienzo de 32 × 32 y se pinta con suavizado (16 muestras por píxel).

import { mkdir, writeFile } from 'node:fs/promises';
import { deflateSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const out = `${root}assets/icons/`;

const BG = [13, 16, 19];
const SHAPES = [
  { kind: 'tri', a: [16, 9], b: [11, 25], c: [21, 25], color: [217, 164, 65] },
  { kind: 'rrect', x: 3, y: 7.2, w: 26, h: 2.4, r: 1.2, color: [232, 236, 240] },
  { kind: 'circle', cx: 6.5, cy: 13, r: 4, color: [140, 203, 250] },
  { kind: 'circle', cx: 25.5, cy: 13, r: 4, color: [245, 163, 198] },
];

function insideRRect(px, py, { x, y, w, h, r }) {
  if (px < x || py < y || px > x + w || py > y + h) return false;
  const cx = Math.min(Math.max(px, x + r), x + w - r);
  const cy = Math.min(Math.max(py, y + r), y + h - r);
  return (px - cx) ** 2 + (py - cy) ** 2 <= r * r;
}
const sideOf = (p, a, b) => (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);
function insideTri(p, { a, b, c }) {
  const d1 = sideOf(p, a, b);
  const d2 = sideOf(p, b, c);
  const d3 = sideOf(p, c, a);
  return !((d1 < 0 || d2 < 0 || d3 < 0) && (d1 > 0 || d2 > 0 || d3 > 0));
}
function hit(shape, x, y) {
  if (shape.kind === 'circle') return (x - shape.cx) ** 2 + (y - shape.cy) ** 2 <= shape.r * shape.r;
  if (shape.kind === 'rrect') return insideRRect(x, y, shape);
  return insideTri([x, y], shape);
}

/**
 * Pinta el icono. maskable: fondo a sangre y el logo en el 72 % central (zona segura
 * de Android). Si no, cuadrado con esquinas redondeadas y fondo transparente fuera.
 */
function render(size, { maskable = false } = {}) {
  const px = new Uint8Array(size * size * 4);
  const scale = maskable ? 0.72 : 1;
  const off = (1 - scale) * 16;
  const S = 4;
  for (let j = 0; j < size; j += 1) {
    for (let i = 0; i < size; i += 1) {
      let r = 0; let g = 0; let b = 0; let a = 0;
      for (let sy = 0; sy < S; sy += 1) {
        for (let sx = 0; sx < S; sx += 1) {
          const u = ((i + (sx + 0.5) / S) / size) * 32;
          const v = ((j + (sy + 0.5) / S) / size) * 32;
          const inBg = maskable || insideRRect(u, v, { x: 0, y: 0, w: 32, h: 32, r: 7 });
          if (!inBg) continue;
          const lu = (u - off) / scale;
          const lv = (v - off) / scale;
          let col = BG;
          for (const sh of SHAPES) if (hit(sh, lu, lv)) col = sh.color;
          r += col[0]; g += col[1]; b += col[2]; a += 255;
        }
      }
      const n = S * S;
      const k = (j * size + i) * 4;
      const cov = a / n;
      px[k] = cov ? Math.round((r / n) * (255 / cov)) : 0;
      px[k + 1] = cov ? Math.round((g / n) * (255 / cov)) : 0;
      px[k + 2] = cov ? Math.round((b / n) * (255 / cov)) : 0;
      px[k + 3] = Math.round(cov);
    }
  }
  return encodePng(size, size, px);
}

const CRC = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();
function crc32(buf) {
  let c = 0xffffffff;
  for (const x of buf) c = CRC[(c ^ x) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}
function encodePng(w, h, rgba) {
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y += 1) {
    raw[y * (w * 4 + 1)] = 0;
    Buffer.from(rgba.buffer, y * w * 4, w * 4).copy(raw, y * (w * 4 + 1) + 1);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; ihdr[9] = 6; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0)),
  ]);
}

export const ICON_SVG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="7" fill="#0d1013"/><path d="M16 9 L11 25 H21 Z" fill="#d9a441"/><rect x="3" y="7.2" width="26" height="2.4" rx="1.2" fill="#e8ecf0"/><circle cx="6.5" cy="13" r="4" fill="#8ccbfa"/><circle cx="25.5" cy="13" r="4" fill="#f5a3c6"/></svg>';

/** Escribe todos los iconos en assets/icons. */
export async function writeIcons() {
  await mkdir(out, { recursive: true });
  const files = [
    ['icon-192.png', render(192)],
    ['icon-512.png', render(512)],
    ['maskable-512.png', render(512, { maskable: true })],
    // iPhone: fondo opaco (iOS pone negro donde hay transparencia).
    ['apple-touch-icon.png', render(180, { maskable: true })],
    ['icon.svg', Buffer.from(ICON_SVG)],
  ];
  for (const [name, buf] of files) await writeFile(out + name, buf);
  return files.map(([n]) => n);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  console.log(`Iconos generados en assets/icons: ${(await writeIcons()).join(', ')}`);
}

export { render, encodePng };
