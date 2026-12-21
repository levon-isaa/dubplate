// Draws the app icon, the splash image and the web favicon from the Dubplate mark:
// a sphere in lime halftone dots, lit from the top left, on near-black with a soft lime glow.
// No libraries: shapes are drawn per pixel with smooth edges and written as PNG with node's zlib.
// Run from mobile/: node scripts/make-icons.mjs

import { writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';

const LIME = [0xe3, 0xf5, 0x3d];
const BG = [0x0e, 0x0e, 0x10];

// CRC32 for PNG chunks.
const CRC = new Uint32Array(256).map((_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc32 = (buf) => {
  let c = 0xffffffff;
  for (const b of buf) c = CRC[(c ^ b) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};
function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}
function png(w, h, rgba, alpha) {
  const ch = alpha ? 4 : 3;
  const raw = Buffer.alloc((w * ch + 1) * h);
  for (let y = 0; y < h; y++) {
    raw[y * (w * ch + 1)] = 0;
    for (let x = 0; x < w; x++) {
      for (let c = 0; c < ch; c++) raw[y * (w * ch + 1) + 1 + x * ch + c] = Math.round(Math.max(0, Math.min(255, rgba[(y * w + x) * 4 + c])));
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8;
  ihdr[9] = alpha ? 6 : 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

// Paint over a pixel with a color at a given coverage (0 to 1).
function over(img, i, rgb, a) {
  if (a <= 0) return;
  const k = Math.min(1, a);
  img[i] = img[i] * (1 - k) + rgb[0] * k;
  img[i + 1] = img[i + 1] * (1 - k) + rgb[1] * k;
  img[i + 2] = img[i + 2] * (1 - k) + rgb[2] * k;
  img[i + 3] = img[i + 3] + (255 - img[i + 3]) * k;
}

// The mark, drawn into a square of side s: a sphere lit from the top left, in lime halftone dots
// (the same recipe as Logo in src/components/Logo.tsx). n: dots across. bg: fill the background (icon)
// or leave it clear (splash). glow: a soft lime light behind the sphere.
function draw(s, { bg, glow, n = 17, inset = 0 }) {
  const img = new Float64Array(s * s * 4);
  const area = s * (1 - inset * 2);
  const o = s * inset;
  const R = 0.48;
  const p = area / n;
  // The dots: centre and radius, on a grid, sized by the light on the sphere.
  const dots = new Map();
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const x = (i + 0.5) / n - 0.5, y = (j + 0.5) / n - 0.5;
      const r = Math.hypot(x, y) / R;
      if (r > 1) continue;
      const z = Math.sqrt(1 - r * r);
      const light = Math.max(0.06, Math.min(1, (-0.55 * (x / R) - 0.6 * (y / R) + 0.58 * z) * 1.1));
      dots.set(j * n + i, [o + (x + 0.5) * area, o + (y + 0.5) * area, p * 0.52 * Math.sqrt(light)]);
    }
  }
  const gx = o + area * 0.42, gy = o + area * 0.4; // the glow sits toward the lit side
  for (let y = 0; y < s; y++) {
    for (let x = 0; x < s; x++) {
      const i = (y * s + x) * 4;
      const px = x + 0.5, py = y + 0.5;
      if (bg) {
        // A faint vertical sheen on the background.
        const t = py / s;
        over(img, i, [BG[0] + 8 * (1 - t), BG[1] + 8 * (1 - t), BG[2] + 10 * (1 - t)], 1);
      }
      if (glow) {
        const d = Math.hypot(px - gx, py - gy) / (area * 0.42);
        over(img, i, LIME, glow * Math.exp(-d * d * 1.6));
      }
      // Only the dots in this cell and its neighbours can cover this pixel.
      const ci = Math.floor((px - o) / p), cj = Math.floor((py - o) / p);
      for (let dj = -1; dj <= 1; dj++) {
        for (let di = -1; di <= 1; di++) {
          const d = dots.get((cj + dj) * n + (ci + di));
          if (!d || ci + di < 0 || ci + di >= n) continue;
          const a = Math.max(0, Math.min(1, d[2] - Math.hypot(px - d[0], py - d[1]) + 0.5));
          over(img, i, LIME, a);
        }
      }
    }
  }
  return img;
}

writeFileSync('assets/icon.png', png(1024, 1024, draw(1024, { bg: true, glow: 0.16, inset: 0.14 }), false));
writeFileSync('assets/splash-icon.png', png(512, 512, draw(512, { bg: false, glow: 0, inset: 0.04 }), true));
writeFileSync('assets/favicon.png', png(48, 48, draw(48, { bg: true, glow: 0.14, n: 9, inset: 0.08 }), false));
console.log('Wrote assets/icon.png, assets/splash-icon.png and assets/favicon.png');
