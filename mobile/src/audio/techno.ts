// Is it techno? A scan with no match asks this before it says "no match", so a fan who scans pop, rap or a guitar
// band gets a joke instead (Dubplate is only for underground techno). Two things decide it, both on the phone:
// - the rhythm, from the audio itself: techno has a kick on every beat, at about 118-160 BPM;
// - what Apple's built-in sound classifier hears (SoundAnalysis, in modules/dubplate-shazam): rapping, singing,
//   guitar, people talking.
// It says "not techno" only when it is clear: a kick on every beat at a techno tempo always counts as techno, and a
// beatless intro or a quiet room is "not sure", which keeps the usual no-match screen. Nothing is sent anywhere.

export type Rhythm = {
  bpm: number; // the beat, between 80 and 160 BPM (0 when there is no clear beat)
  pulse: number; // how regular the low end (the kick) is at that beat and its multiples, 0-1
};

// The kick's onsets: energy below about 150 Hz in 10 ms frames, then how much each frame rises.
const FRAME_S = 0.01;
function lowOnsets(x: Float32Array, rate: number): Float32Array {
  // Two one-pole low-pass filters in a row, at about 150 Hz.
  const a = Math.exp((-2 * Math.PI * 150) / rate);
  const hop = Math.max(1, Math.round(rate * FRAME_S));
  const frames = Math.floor(x.length / hop);
  const env = new Float32Array(frames);
  let y1 = 0, y2 = 0;
  for (let f = 0, i = 0; f < frames; f++) {
    let e = 0;
    for (let k = 0; k < hop; k++, i++) {
      y1 = (1 - a) * x[i] + a * y1;
      y2 = (1 - a) * y1 + a * y2;
      e += y2 * y2;
    }
    env[f] = Math.log(1e-9 + e / hop);
  }
  const on = new Float32Array(frames);
  for (let f = 1; f < frames; f++) on[f] = Math.max(0, env[f] - env[f - 1]);
  // Take away the slow trend, so a loud room does not look like a beat.
  let mean = 0;
  for (const v of on) mean += v;
  mean /= Math.max(1, frames);
  for (let f = 0; f < frames; f++) on[f] = Math.max(0, on[f] - mean);
  return on;
}

// Normalized autocorrelation of v at lag L.
function ac(v: Float32Array, L: number): number {
  let s = 0, a = 0, b = 0;
  for (let i = 0; i + L < v.length; i++) { s += v[i] * v[i + L]; a += v[i] * v[i]; b += v[i + L] * v[i + L]; }
  return a > 0 && b > 0 ? s / Math.sqrt(a * b) : 0;
}

export function rhythm(x: Float32Array, rate: number): Rhythm {
  const on = lowOnsets(x, rate);
  if (on.length < 400) return { bpm: 0, pulse: 0 };
  // Beat periods from 80 to 160 BPM (75 to 37.5 frames). A period counts with its double, so a kick on every
  // beat (four on the floor) beats a pattern that only repeats every two beats.
  let best = 0, bestL = 0;
  const lo = Math.floor(60 / 160 / FRAME_S), hi = Math.ceil(60 / 80 / FRAME_S);
  for (let L = lo; L <= hi; L++) {
    const s = (ac(on, L) + ac(on, 2 * L) + ac(on, 4 * L)) / 3;
    if (s > best) { best = s; bestL = L; }
  }
  if (!bestL) return { bpm: 0, pulse: 0 };
  // A finer period between the frame steps (parabola through the neighbors).
  const f = (L: number) => (ac(on, L) + ac(on, 2 * L) + ac(on, 4 * L)) / 3;
  const y0 = f(bestL - 1), y1 = f(bestL), y2 = f(bestL + 1);
  const d = y0 - 2 * y1 + y2 < 0 ? (0.5 * (y0 - y2)) / (y0 - 2 * y1 + y2) : 0;
  const period = (bestL + Math.max(-0.5, Math.min(0.5, d))) * FRAME_S;
  return { bpm: Math.round(60 / period), pulse: Math.max(0, best) };
}

// What the sound classifier heard: mean confidence per class over the scan (identifiers of SNClassifierIdentifier
// version1, such as music, speech, singing, rapping, guitar).
export type Heard = Record<string, number>;

export type Vibe = 'techno' | 'unsure' | 'talk' | 'rap' | 'vocals' | 'guitar' | 'acoustic';

// The verdict. Thresholds from scripts/techno-test.ts: on 90 Death Bell clips and 60 more in a loud room, singing
// stayed under 0.11, speech under 0.07 and the acoustic instruments under 0.13; guitar reached 0.60, always under the synth.
export const VIBE = {
  pulse: 0.3, // a kick this regular at a techno tempo (bpm) counts as techno, whatever else is heard
  bpm: [116, 165],
  talk: 0.5, // speech at least this, and music under talkMusic: people talking
  talkMusic: 0.35,
  rap: 0.3, // rapping, or speech at least rapSpeech over music
  rapSpeech: 0.6,
  vocals: 0.35, // singing and choir together
  guitar: 0.5, // and more guitar than synth: a Death Bell intro had guitar 0.60 under synth 0.85
  acoustic: 0.35, // violin, orchestra, saxophone, trumpet, acoustic guitar
};

export function vibe(r: Rhythm, h: Heard | null): Vibe {
  const v = (k: string) => h?.[k] ?? 0;
  // Techno: a regular kick at a techno tempo (or at half of it).
  const bpm = r.bpm < 100 ? r.bpm * 2 : r.bpm;
  if (r.pulse >= VIBE.pulse && bpm >= VIBE.bpm[0] && bpm <= VIBE.bpm[1]) return 'techno';
  if (!h) return 'unsure';
  if (v('speech') >= VIBE.talk && v('music') < VIBE.talkMusic) return 'talk';
  if (v('rapping') >= VIBE.rap || v('speech') >= VIBE.rapSpeech) return 'rap';
  if (v('singing') + v('choir_singing') >= VIBE.vocals) return 'vocals';
  if (v('guitar') >= VIBE.guitar && v('guitar') > v('synthesizer')) return 'guitar';
  if (Math.max(v('violin_fiddle'), v('orchestra'), v('saxophone'), v('trumpet'), v('acoustic_guitar')) >= VIBE.acoustic) return 'acoustic';
  return 'unsure';
}
