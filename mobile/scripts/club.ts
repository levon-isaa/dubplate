// Club-like audio effects for engine tests: crowd noise, a room, a phone mic, clipping, CDJ pitch (with key lock
// on or off).
// Shared by engine-test.ts and catalog-test.ts. All effects work at SR (22050 Hz).

import { readInfo, PcmReader, Downsampler } from '../src/engine/decode';
import { rng } from '../src/engine/synth';

export const SR = 22050;

export const concat = (parts: Float32Array[]) => {
  const out = new Float32Array(parts.reduce((s, p) => s + p.length, 0));
  let o = 0;
  for (const p of parts) { out.set(p, o); o += p.length; }
  return out;
};

export async function decodeBytes(bytes: Uint8Array, toRate = true) {
  const read = async (o: number, n: number) => bytes.subarray(o, Math.min(bytes.length, o + n));
  const info = await readInfo(read, bytes.length);
  const pcm = new PcmReader(info);
  const ds = toRate ? new Downsampler(info.rate) : null;
  const parts: Float32Array[] = [];
  const CH = 65536 + 3; // an odd size, so sample frames get split across chunks
  for (let o = info.start; o < info.start + info.bytes; o += CH) {
    const x = pcm.push(bytes.subarray(o, Math.min(info.start + info.bytes, o + CH)));
    parts.push(ds ? ds.push(x) : x);
  }
  if (ds) parts.push(ds.end());
  return { info, x: concat(parts) };
}

export const to8k = (x: Float32Array, sr: number) => { const ds = new Downsampler(sr); return concat([ds.push(x), ds.end()]); };
export const rms = (x: Float32Array) => Math.sqrt(x.reduce((s, v) => s + v * v, 0) / Math.max(1, x.length));

// Crowd-like noise: rumble plus band noise with a slow swell.
export function noise(n: number, seed: number) {
  const r = rng(seed);
  const out = new Float32Array(n);
  let lp = 0, bp1 = 0, bp2 = 0;
  for (let i = 0; i < n; i++) {
    const w = r() * 2 - 1;
    lp += 0.02 * (w - lp);
    bp1 += 0.25 * (w - bp1);
    bp2 += 0.25 * (bp1 - bp2);
    const swell = 0.6 + 0.4 * Math.sin((2 * Math.PI * i) / (SR * 1.7) + seed);
    out[i] = lp * 6 + (bp1 - bp2) * 2 * swell + w * 0.15;
  }
  return out;
}
// Level within the band the fingerprint looks at (about 250 Hz to 3 kHz), so a kick below it does not count.
export function band(x: Float32Array) {
  const out = new Float32Array(x.length);
  let hp = 0, prev = 0, lp = 0;
  for (let i = 0; i < x.length; i++) {
    hp = 0.93 * (hp + x[i] - prev);
    prev = x[i];
    lp += 0.6 * (hp - lp);
    out[i] = lp;
  }
  return out;
}
export function addNoise(x: Float32Array, snrDb: number, seed: number) {
  const nz = noise(x.length, seed);
  const k = rms(band(x)) / (rms(band(nz)) * Math.pow(10, snrDb / 20));
  return x.map((v, i) => v + nz[i] * k);
}
// Phone speaker or mic: no lows, rolled-off highs.
export function phone(x: Float32Array) {
  const out = new Float32Array(x.length);
  let hp = 0, prev = 0, lp = 0;
  for (let i = 0; i < x.length; i++) {
    hp = 0.95 * (hp + x[i] - prev);
    prev = x[i];
    lp += 0.45 * (hp - lp);
    out[i] = lp;
  }
  return out;
}
// A room: early reflections and a short tail.
export function room(x: Float32Array) {
  const out = Float32Array.from(x);
  for (const [ms, g] of [[11, 0.5], [23, 0.4], [37, 0.3], [53, 0.25]]) {
    const d = Math.round((ms / 1000) * SR);
    for (let i = d; i < x.length; i++) out[i] += x[i - d] * g;
  }
  const d = Math.round(0.071 * SR);
  for (let i = d; i < out.length; i++) out[i] += out[i - d] * 0.45;
  return out;
}
// A club hall: diffuse reverb (a decaying cloud of 3000 echoes over rt60 seconds) at drr dB direct-to-reverb.
// Smoother than room(), whose few strong echoes and 71 ms loop comb the spectrum.
export function hall(x: Float32Array, rt60 = 0.8, drr = 0, seed = 1) {
  const r = rng(seed + 77);
  const taps = 3000, len = Math.round(rt60 * SR), pre = Math.round(0.008 * SR);
  const d = new Int32Array(taps), g = new Float32Array(taps);
  let e = 0;
  for (let i = 0; i < taps; i++) {
    d[i] = pre + Math.floor(r() * len);
    g[i] = (r() * 2 - 1) * Math.exp((-6.9 * d[i]) / len);
    e += g[i] * g[i];
  }
  const k = Math.sqrt(Math.pow(10, -drr / 10) / e);
  const out = Float32Array.from(x);
  for (let j = 0; j < taps; j++) {
    const dj = d[j], gj = g[j] * k;
    for (let i = dj; i < x.length; i++) out[i] += x[i - dj] * gj;
  }
  return out;
}
export const clipped = (x: Float32Array) => x.map((v) => Math.tanh(v * 4));
// CDJ pitch without key lock: plays faster and higher.
export function speed(x: Float32Array, f: number) {
  const n = Math.floor(x.length / f);
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const p = i * f;
    const j = Math.floor(p);
    out[i] = x[j] + ((x[j + 1] ?? x[j]) - x[j]) * (p - j);
  }
  return out;
}
// CDJ pitch with key lock (Master Tempo): faster or slower, same pitch. A WSOLA time stretch: 46 ms frames with
// half overlap, each taken near its place in the input where it best continues the frame before.
export function tempo(x: Float32Array, f: number) {
  const N = 1024, H = N / 2, TOL = 256;
  const win = new Float32Array(N).map((_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / N));
  const n = Math.floor(x.length / f);
  const out = new Float32Array(n + N);
  let prev = -1;
  for (let k = 0; k * H < n; k++) {
    const nominal = Math.round(k * H * f);
    let pos = Math.min(nominal, x.length - N);
    if (prev >= 0 && prev + H + N <= x.length) {
      const nat = prev + H; // where the previous frame would carry on
      let best = -Infinity;
      for (let p = Math.max(0, nominal - TOL); p <= Math.min(x.length - N, nominal + TOL); p++) {
        let c = 0;
        for (let i = 0; i < N; i += 4) c += x[nat + i] * x[p + i];
        if (c > best) { best = c; pos = p; }
      }
    }
    if (pos < 0) break;
    for (let i = 0; i < N; i++) out[k * H + i] += x[pos + i] * win[i];
    prev = pos;
  }
  return out.subarray(0, n);
}
