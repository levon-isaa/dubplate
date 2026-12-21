import { FFT } from './fft';

// The fingerprint, the same idea Shazam published: find the loudest points in the spectrogram
// (a "constellation"), pair nearby points, and hash each pair as (frequency, frequency gap, time gap).
// Pairs survive crowd noise and a bad phone mic because only the strongest peaks are used, and
// a match needs many pairs that line up at the same time offset.

export const FP = {
  rate: 8000, // Hz
  n: 1024, // FFT size, 128 ms
  hop: 256, // 32 ms between frames
  lo: 32, // lowest bin used, 250 Hz
  hi: 384, // first bin not used, 3000 Hz
  nearF: 9, // a peak is the biggest within this many bins either side
  nearT: 4, // and this many frames either side
  perSecond: 24, // most peaks kept per second, for a track's fingerprint
  fan: 5, // pairs made from each peak
  // A scan keeps more peaks and pairs than a track's fingerprint: in a loud room crowd noise takes some of the
  // peak places, so the track's own peaks rank lower, and the extra ones still find the track's pairs.
  queryPerSecond: 36,
  queryFan: 8,
  maxDt: 63, // furthest pair, in frames (2 seconds)
  maxDf: 63, // widest pair, in bins
};

export const SECONDS_PER_FRAME = FP.hop / FP.rate;
const BINS = FP.hi - FP.lo;

export const pause = () => new Promise<void>((r) => setTimeout(r, 0));

// Log power spectrogram for the bins in use. Two real frames go through one complex FFT.
export async function spectrogram(x: Float32Array, progress?: (p: number) => void) {
  const { n, hop, lo, hi } = FP;
  const frames = x.length < n ? 0 : Math.floor((x.length - n) / hop) + 1;
  const s = new Float32Array(frames * BINS);
  const fft = new FFT(n);
  const win = new Float64Array(n);
  for (let i = 0; i < n; i++) win[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / n);
  const re = new Float64Array(n);
  const im = new Float64Array(n);
  for (let t = 0; t < frames; t += 2) {
    const a = t * hop;
    const b = (t + 1) * hop;
    const two = t + 1 < frames;
    for (let i = 0; i < n; i++) {
      re[i] = x[a + i] * win[i];
      im[i] = two ? x[b + i] * win[i] : 0;
    }
    fft.run(re, im);
    const oa = t * BINS;
    const ob = (t + 1) * BINS;
    for (let k = lo; k < hi; k++) {
      const rk = re[k], ik = im[k], rn = re[n - k], inn = im[n - k];
      const pa = ((rk + rn) * (rk + rn) + (ik - inn) * (ik - inn)) * 0.25;
      s[oa + k - lo] = Math.log(pa + 1e-10);
      if (two) {
        const pb = ((ik + inn) * (ik + inn) + (rk - rn) * (rk - rn)) * 0.25;
        s[ob + k - lo] = Math.log(pb + 1e-10);
      }
    }
    if (progress && t % 512 === 0) {
      progress(t / frames);
      await pause();
    }
  }
  return { frames, s };
}

// Peaks as [t, f, t, f, ...], sorted by time. Each bin is compared with its own average first,
// so a boomy room or a thin phone speaker (a fixed EQ) does not move the peaks.
export function peaks(s: Float32Array, frames: number, perSecond: number = FP.perSecond): Int32Array {
  const { nearF, nearT } = FP;
  if (!frames) return new Int32Array(0);
  const mean = new Float64Array(BINS);
  for (let t = 0; t < frames; t++) for (let f = 0; f < BINS; f++) mean[f] += s[t * BINS + f];
  for (let f = 0; f < BINS; f++) mean[f] /= frames;
  const w = new Float32Array(s.length);
  for (let t = 0; t < frames; t++) for (let f = 0; f < BINS; f++) w[t * BINS + f] = s[t * BINS + f] - mean[f];

  // Largest value within nearF bins, per frame.
  const fmax = new Float32Array(w.length);
  for (let t = 0; t < frames; t++) {
    const o = t * BINS;
    for (let f = 0; f < BINS; f++) {
      let m = -Infinity;
      const a = Math.max(0, f - nearF);
      const b = Math.min(BINS - 1, f + nearF);
      for (let g = a; g <= b; g++) if (w[o + g] > m) m = w[o + g];
      fmax[o + f] = m;
    }
  }

  // Keep points that are the largest in their neighborhood and clearly above the bin's average.
  const cand: number[] = []; // t, f, value
  for (let t = 0; t < frames; t++) {
    const o = t * BINS;
    for (let f = 0; f < BINS; f++) {
      const v = w[o + f];
      if (v < 0.5 || v !== fmax[o + f]) continue;
      let top = true;
      for (let u = Math.max(0, t - nearT); u <= Math.min(frames - 1, t + nearT) && top; u++) {
        if (u !== t && fmax[u * BINS + f] >= v) top = false;
      }
      if (top) cand.push(t, f, v);
    }
  }

  // Keep the strongest few per second so loud passages do not crowd out the rest.
  const block = Math.round(1 / (FP.hop / FP.rate));
  const out: number[] = [];
  let i = 0;
  while (i < cand.length) {
    const b0 = Math.floor(cand[i] / block);
    let j = i;
    const grp: [number, number, number][] = [];
    while (j < cand.length && Math.floor(cand[j] / block) === b0) {
      grp.push([cand[j], cand[j + 1], cand[j + 2]]);
      j += 3;
    }
    grp.sort((p, q) => q[2] - p[2]);
    const keep = grp.slice(0, perSecond).sort((p, q) => p[0] - q[0] || p[1] - q[1]);
    for (const [t, f] of keep) out.push(t, f);
    i = j;
  }
  return Int32Array.from(out);
}

// Pairs each peak with the next few after it. Returns [hash, time, hash, time, ...].
export function landmarks(pk: Int32Array, fan: number = FP.fan): Uint32Array {
  const { maxDt, maxDf } = FP;
  const count = pk.length >> 1;
  const out = new Uint32Array(count * fan * 2);
  let n = 0;
  for (let i = 0; i < count; i++) {
    const t1 = pk[i * 2];
    const f1 = pk[i * 2 + 1];
    let made = 0;
    for (let j = i + 1; j < count && made < fan; j++) {
      const dt = pk[j * 2] - t1;
      if (dt > maxDt) break;
      if (dt < 1) continue;
      const df = pk[j * 2 + 1] - f1;
      if (df < -maxDf || df > maxDf) continue;
      out[n++] = ((f1 << 13) | ((df + maxDf) << 6) | dt) >>> 0;
      out[n++] = t1;
      made++;
    }
  }
  return out.slice(0, n);
}

// Mono samples at 8000 Hz to peaks. A scan asks for FP.queryPerSecond.
export async function analyze(x: Float32Array, progress?: (p: number) => void, perSecond: number = FP.perSecond): Promise<Int32Array> {
  const { frames, s } = await spectrogram(x, progress ? (p) => progress(p * 0.8) : undefined);
  await pause();
  const pk = peaks(s, frames, perSecond);
  progress?.(0.95);
  return pk;
}

// Mono samples at 8000 Hz to a fingerprint.
export async function fingerprint(x: Float32Array, progress?: (p: number) => void): Promise<Uint32Array> {
  return landmarks(await analyze(x, progress));
}

// A DJ playing a track faster (CDJ pitch without key lock) makes it shorter and higher by the same factor.
// Undo that on the clip's peaks, so the clip can be compared with the original at each pitch step.
export function stretch(pk: Int32Array, speed: number): Int32Array {
  const out = new Int32Array(pk.length);
  let n = 0;
  for (let i = 0; i < pk.length; i += 2) {
    const f = Math.round((pk[i + 1] + FP.lo) / speed) - FP.lo;
    if (f < 0 || f >= BINS) continue;
    out[n++] = Math.round(pk[i] * speed);
    out[n++] = f;
  }
  return out.subarray(0, n);
}

// With key lock (Master Tempo) a CDJ changes only the tempo: the track gets shorter or longer at the same pitch.
// Undo that on the clip's peaks: times only, frequencies stay.
export function retime(pk: Int32Array, tempo: number): Int32Array {
  const out = new Int32Array(pk.length);
  for (let i = 0; i < pk.length; i += 2) {
    out[i] = Math.round(pk[i] * tempo);
    out[i + 1] = pk[i + 1];
  }
  return out;
}

// The pairs a clip played at another speed makes once the speed is undone: the same pairs as
// landmarks(stretch(pk, f)) (key lock off) or landmarks(retime(pk, f)) (key lock on). Undoing the speed puts a peak
// between two frames or two bins, and rounding it picks one; the track's own peak may sit in the other. So where a
// value lands within tol of halfway, the hash with the other one is made too. tol 0: just the rounded hashes.
export function scaledLandmarks(pk: Int32Array, f: number, lock: boolean, fan: number = FP.queryFan, tol = 0): Uint32Array {
  const { maxDt, maxDf, lo } = FP;
  const n0 = pk.length >> 1;
  const T = new Float64Array(n0), F = new Float64Array(n0);
  let n = 0;
  for (let i = 0; i < n0; i++) {
    const fr = lock ? pk[i * 2 + 1] : (pk[i * 2 + 1] + lo) / f - lo;
    const r = Math.round(fr);
    if (r < 0 || r >= BINS) continue;
    T[n] = pk[i * 2] * f;
    F[n] = fr;
    n++;
  }
  // The value rounding did not pick, when x is within tol of halfway; else -1.
  const other = (x: number) => {
    const r = Math.round(x), d = x - r;
    return tol > 0 && Math.abs(d) >= 0.5 - tol ? (d > 0 ? r + 1 : r - 1) : -1;
  };
  let out = new Uint32Array(Math.max(16, n * fan * 4));
  let m = 0;
  const push = (h: number, t: number) => {
    if (m + 2 > out.length) { const b = new Uint32Array(out.length * 2); b.set(out); out = b; }
    out[m++] = h;
    out[m++] = t;
  };
  const fs1 = [0, 0], fs2 = [0, 0], dts = [0, 0];
  for (let i = 0; i < n; i++) {
    const t1 = Math.round(T[i]), f1 = Math.round(F[i]);
    let k1 = 1;
    fs1[0] = f1;
    const o1 = other(F[i]);
    if (o1 >= 0 && o1 < BINS) fs1[k1++] = o1;
    let made = 0;
    for (let j = i + 1; j < n && made < fan; j++) {
      const dt = Math.round(T[j]) - t1;
      if (dt > maxDt) break;
      if (dt < 1) continue;
      const f2 = Math.round(F[j]);
      if (f2 - f1 < -maxDf || f2 - f1 > maxDf) continue;
      made++;
      let k2 = 1, kd = 1;
      fs2[0] = f2;
      dts[0] = dt;
      const o2 = other(F[j]);
      if (o2 >= 0 && o2 < BINS) fs2[k2++] = o2;
      const od = other(T[j] - T[i]);
      if (od >= 1 && od <= maxDt && od !== dt) dts[kd++] = od;
      for (let a = 0; a < k1; a++) {
        for (let b = 0; b < k2; b++) {
          const df = fs2[b] - fs1[a];
          if (df < -maxDf || df > maxDf) continue;
          for (let c = 0; c < kd; c++) push(((fs1[a] << 13) | ((df + maxDf) << 6) | dts[c]) >>> 0, t1);
        }
      }
    }
  }
  return out.slice(0, m);
}
