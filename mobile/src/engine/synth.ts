// A small techno machine for the demo tracks: kick, hats, clap, percussion, a bassline, stabs and an arp,
// all chosen from one seed. The same seed always gives the same track, so a demo track can be played
// out loud and matched against the fingerprint the app ships with.

export type Recipe = { seed: number; bpm: number; root: number; seconds: number };

export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const SCALES = [
  [0, 2, 3, 5, 7, 8, 10], // minor
  [0, 2, 3, 5, 7, 9, 10], // dorian
  [0, 1, 3, 5, 7, 8, 10], // phrygian
];
const CHORDS = [
  [0, 3, 7],
  [0, 3, 7, 10],
  [0, 5, 7],
  [0, 7, 12],
];
const hz = (midi: number) => 440 * Math.pow(2, (midi - 69) / 12);

// Renders a track. Yields its progress (0 to 1) every second of audio, so the phone can stay responsive.
export function* synthSteps(r: Recipe, sr = 22050): Generator<number, Float32Array, void> {
  const rand = rng(r.seed);
  const pick = <T,>(a: T[]) => a[Math.floor(rand() * a.length)];
  const len = Math.floor(r.seconds * sr);
  const out = new Float32Array(len);
  const stepLen = (60 / r.bpm / 4) * sr; // samples per 16th note

  // The sound of this track.
  const kickBase = 42 + rand() * 14;
  const kickSweep = 80 + rand() * 90;
  const kickDecay = 5 + rand() * 5;
  const swing = rand() * 0.12;
  const scale = pick(SCALES);
  const chord = pick(CHORDS);
  const stabSaw = rand() < 0.5;
  const stabCut = 0.08 + rand() * 0.25;
  const stabDecay = 6 + rand() * 10;
  const hatDecay = 30 + rand() * 40;
  const hatOpen = rand() < 0.6;
  const hatTone = 0.3 + rand() * 0.5;
  const rolling = rand() < 0.5; // rolling 16th bass, or a sparse line
  const bassOct = pick([-24, -12]);
  const percHz = 170 + rand() * 260;
  const percMask = Array.from({ length: 16 }, () => rand() < 0.25);
  const ghostMask = Array.from({ length: 16 }, () => rand() < 0.5);
  const hasArp = rand() < 0.7;
  const arpLen = pick([3, 5, 6, 7]);
  const arpNotes = Array.from({ length: arpLen }, () => pick(scale) + pick([12, 24]));
  const clapEvery = rand() < 0.5 ? 8 : 16;

  // Patterns. A phrase is 4 bars of 16 steps; each phrase mutates a little so the track never loops exactly.
  const makeBass = () => Array.from({ length: 16 }, (_, i) =>
    rolling ? (i % 4 === 0 ? -1 : pick([0, 0, 0, 12, 7, scale[2]])) : (i % 4 === 0 ? -1 : rand() < 0.45 ? pick([0, 0, 7, scale[2], 10, 12]) : -1));
  const makeStab = () => Array.from({ length: 16 }, () => (rand() < 0.28 ? pick(scale) + pick([0, 12]) : -1));
  let bass = makeBass();
  let stab = makeStab();
  let phrase = -1;

  let kickPh = 0, bassPh = 0, bassLp = 0, bassBp = 0, stabLp = 0;
  let hatPrev = 0, hatLp = 0, clapBp1 = 0, clapBp2 = 0, percPh = 0, arpPh = 0, arpLp = 0;
  const stabPh = new Float64Array(chord.length);
  const noise = rng(r.seed ^ 0x9e3779b9);

  for (let i = 0; i < len; i++) {
    if (i % sr === 0 && i > 0) yield i / len;
    // Swing pushes every second 16th late.
    const raw = i / stepLen;
    let idx = Math.floor(raw);
    let frac = raw - idx;
    if (idx % 2 === 1) {
      if (frac < swing) { idx -= 1; frac += 1; } else frac -= swing;
    }
    const inStep = (frac * stepLen) / sr; // seconds since this 16th began
    const pos = ((idx % 16) + 16) % 16;
    const bar = Math.floor(idx / 16);
    const ph = Math.floor(bar / 4);
    if (ph !== phrase) {
      phrase = ph;
      if (ph > 0) {
        for (let k = 0; k < 3; k++) bass[Math.floor(rand() * 16)] = rand() < 0.4 ? -1 : pick([0, 7, scale[2], 10, 12]);
        for (let k = 0; k < 3; k++) stab[Math.floor(rand() * 16)] = rand() < 0.6 ? -1 : pick(scale) + pick([0, 12]);
        if (ph % 4 === 0) { bass = makeBass(); stab = makeStab(); }
      }
    }
    const section = bar % 32;
    const breakdown = section >= 28;
    const intro = bar < 4;

    let v = 0;
    // Kick: a falling sine.
    const beatT = (((i / stepLen) % 4) * stepLen) / sr;
    if (!breakdown) {
      const f = kickBase + kickSweep * Math.exp(-beatT * 30);
      kickPh += (2 * Math.PI * f) / sr;
      v += Math.sin(kickPh) * Math.exp(-beatT * kickDecay) * 0.9;
    }
    // Hats: off-beat, plus ghost 16ths from this track's mask.
    const n = noise() * 2 - 1;
    hatLp += hatTone * (n - hatLp);
    const hp = hatLp - hatPrev;
    hatPrev = hatLp;
    if (pos % 4 === 2) v += hp * Math.exp(-inStep * (hatOpen ? hatDecay * 0.4 : hatDecay)) * 0.3;
    else if (ghostMask[pos]) v += hp * Math.exp(-inStep * 80) * 0.1;
    // Clap.
    if (!intro && !breakdown && (clapEvery === 8 ? pos % 8 === 4 : pos === 12)) {
      clapBp1 += 0.35 * (n - clapBp1);
      clapBp2 += 0.35 * (clapBp1 - clapBp2);
      v += (clapBp1 - clapBp2) * Math.exp(-inStep * 18) * 0.9;
    }
    // Percussion: a tuned blip on this track's own steps.
    if (percMask[pos] && !intro) {
      const f = percHz * (1 + 0.5 * Math.exp(-inStep * 40));
      percPh += (2 * Math.PI * f) / sr;
      v += Math.sin(percPh) * Math.exp(-inStep * 25) * 0.25;
    }
    // Bass: a saw through a closing low-pass, a little resonant.
    const bn = intro ? -1 : bass[pos];
    if (bn >= 0) {
      bassPh = (bassPh + hz(r.root + bassOct + bn) / sr) % 1;
      const saw = bassPh * 2 - 1;
      const cut = 0.03 + 0.3 * Math.exp(-inStep * (rolling ? 22 : 12));
      bassBp += cut * (bassLp - bassBp);
      bassLp += cut * (saw - bassLp + (bassLp - bassBp) * 0.6);
      v += bassLp * Math.exp(-inStep * (rolling ? 9 : 4)) * 0.45;
    } else {
      bassLp *= 0.995;
    }
    // Stabs: a chord, short and filtered.
    const sn = breakdown || intro ? -1 : stab[pos];
    if (sn >= 0) {
      let c = 0;
      for (let k = 0; k < chord.length; k++) {
        stabPh[k] = (stabPh[k] + hz(r.root + 12 + sn + chord[k]) / sr) % 1;
        c += stabSaw ? stabPh[k] * 2 - 1 : stabPh[k] < 0.5 ? 1 : -1;
      }
      stabLp += stabCut * (c / chord.length - stabLp);
      v += stabLp * Math.exp(-inStep * stabDecay) * 0.32;
    }
    // Arp: a short repeating melody, louder in the breakdown.
    if (hasArp && bar >= 8) {
      const note = arpNotes[idx % arpLen];
      arpPh = (arpPh + hz(r.root + 12 + note) / sr) % 1;
      const tri = 1 - 4 * Math.abs(arpPh - 0.5);
      arpLp += 0.3 * (tri - arpLp);
      v += arpLp * Math.exp(-inStep * 12) * (breakdown ? 0.3 : 0.14);
    }

    out[i] = Math.tanh(v * 1.2);
  }
  let m = 0;
  for (let i = 0; i < len; i++) m = Math.max(m, Math.abs(out[i]));
  if (m > 0) for (let i = 0; i < len; i++) out[i] *= 0.89 / m;
  return out;
}

export function synth(r: Recipe, sr = 22050): Float32Array {
  const g = synthSteps(r, sr);
  for (;;) {
    const s = g.next();
    if (s.done) return s.value;
  }
}

export async function synthAsync(r: Recipe, sr = 22050, progress?: (p: number) => void): Promise<Float32Array> {
  const g = synthSteps(r, sr);
  for (;;) {
    const s = g.next();
    if (s.done) return s.value;
    progress?.(s.value);
    await new Promise<void>((res) => setTimeout(res, 0));
  }
}

// 16-bit mono WAV bytes, for playing a demo track.
export function wav16(x: Float32Array, sr: number): Uint8Array {
  const b = new Uint8Array(44 + x.length * 2);
  const dv = new DataView(b.buffer);
  const tag = (o: number, s: string) => { for (let i = 0; i < 4; i++) b[o + i] = s.charCodeAt(i); };
  tag(0, 'RIFF');
  dv.setUint32(4, 36 + x.length * 2, true);
  tag(8, 'WAVE');
  tag(12, 'fmt ');
  dv.setUint32(16, 16, true);
  dv.setUint16(20, 1, true);
  dv.setUint16(22, 1, true);
  dv.setUint32(24, sr, true);
  dv.setUint32(28, sr * 2, true);
  dv.setUint16(32, 2, true);
  dv.setUint16(34, 16, true);
  tag(36, 'data');
  dv.setUint32(40, x.length * 2, true);
  for (let i = 0; i < x.length; i++) dv.setInt16(44 + i * 2, Math.max(-32768, Math.min(32767, Math.round(x[i] * 32767))), true);
  return b;
}
