// A harder club test than catalog-test.ts, with a diagnosis of every scan that fails. Same clips (same seed), on the
// real released catalog with the shipped fingerprints, scanned like the app does (tries every 2 s from 4 to 16 s on all the audio
// so far, then every 2 s up to 24 s while Judge.promising).
// Conditions:
//   - "club": catalog-test's club (a room, crowd noise at 5 dB, a phone mic, CDJ pitch within +/-6%);
//   - "hard club": a big hall (1.2 s reverb, more reverb than direct sound), crowd noise at 0 dB, a phone mic that
//     clips, CDJ pitch anywhere within +/-8%;
//   - the same with key lock on (tempo within +/-8%, pitch the same);
//   - "blend": the club, with a second track (one left out of the index, like an unreleased one) mixed in 6 dB
//     lower at its own pitch, as in a DJ's transition.
// For each scan of a track in the index that is not found, it asks the index again at the exact pitch or tempo the
// clip was played at (an "oracle" the app cannot have), to tell why:
//   - search: at the exact pitch the track passes, so the pitch search missed it;
//   - weak: at the exact pitch the track leads but below the bar (too few hashes or too close to the next);
//   - lost: even at the exact pitch another track leads or nothing does: the sound itself lost the track's hashes.
// Run from mobile/: node --import ./scripts/ts-hook.mjs scripts/club-test.ts [heldOut] [tested] (about 35 minutes)
// ONLY=<condition name start> runs one condition (club and blend take about 4 minutes each, the hard ones 15).
// DEBUG=1 prints each miss with its reason.
// AT=intro scans the start of each track (intros) instead of spots further in.
// CLIP=<part of a title> traces that track's clips try by try, and for a wrong match checks for shared material.
// NTOL and NCOARSE override MATCH.neighborTol and MATCH.neighborCoarse.

import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { rng } from '../src/engine/synth';
import { FP, SECONDS_PER_FRAME, analyze, landmarks, retime, stretch } from '../src/engine/fingerprint';
import { Judge, MATCH, VaultIndex, type Match } from '../src/engine/matcher';
import { CatalogIndex, buildCatalog, catalogPrints } from '../src/engine/catalog';
import { SR, addNoise, decodeBytes, hall, phone, rms, room, speed, tempo, to8k } from './club';

const AUDIO = join('..', 'catalog-audio');
const nOut = Number(process.argv[2] ?? 49);
const nTest = Number(process.argv[3] ?? 100);
const TRIES = process.env.TRIES ? process.env.TRIES.split(',').map(Number) : [4, 6, 8, 10, 12, 14, 16];
const EXTRA = process.env.EXTRA ? process.env.EXTRA.split(',').map(Number) : [18, 20, 22, 24];
const LONG = !!process.env.LONG; // LONG=1: keep listening through EXTRA even with nothing pending
const LEN = Number(process.env.LEN ?? 25); // seconds of audio per clip
const rnd = rng(Number(process.env.SEED ?? 7)); // SEED=11 picks other tracks and spots

// A phone mic in a loud club: no lows, rolled-off highs, and its input stage clips on the peaks.
const loudMic = (x: Float32Array) => {
  const y = phone(x);
  const k = 0.35 / Math.max(1e-6, rms(y)); // loud enough that the peaks clip
  return y.map((v) => Math.tanh(v * k));
};
const factor = (s: number, max: number) => 1 + (rng(s + 9)() * 2 - 1) * max;
const mix = (a: Float32Array, b: Float32Array, db: number) => {
  const k = (rms(a) / Math.max(1e-6, rms(b))) * Math.pow(10, -db / 20);
  return a.map((v, i) => v + (b[i] ?? 0) * k);
};

type Out = { x: Float32Array; f: number; lock: boolean };
type Cond = { name: string; fx: (x: Float32Array, s: number, other: Float32Array) => Out };
const CONDS: Cond[] = [
  { name: 'club', fx: (x, s) => { const f = factor(s, 0.06); return { x: phone(addNoise(room(speed(x, f)), 5, s)), f, lock: false }; } },
  { name: 'hard club', fx: (x, s) => { const f = factor(s, 0.08); return { x: loudMic(addNoise(hall(speed(x, f), 1.2, -3, s), 0, s)), f, lock: false }; } },
  { name: 'hard club, key lock', fx: (x, s) => { const f = factor(s, 0.08); return { x: loudMic(addNoise(hall(tempo(x, f), 1.2, -3, s), 0, s)), f, lock: true }; } },
  { name: 'blend', fx: (x, s, o) => { const f = factor(s, 0.06); return { x: phone(addNoise(room(mix(speed(x, f), speed(o, factor(s + 5, 0.06)), 6)), 5, s)), f, lock: false }; } },
  // Simpler ones, at the end so the conditions above keep their seeds. Mostly for AT=intro.
  { name: 'clean', fx: (x) => ({ x, f: 1, lock: false }) },
  { name: 'noise', fx: (x, s) => ({ x: addNoise(x, 5, s), f: 1, lock: false }) },
  { name: 'room', fx: (x, s) => ({ x: phone(addNoise(room(x), 5, s)), f: 1, lock: false }) },
  { name: 'pitch', fx: (x, s) => { const f = factor(s, 0.06); return { x: addNoise(speed(x, f), 5, s), f, lock: false }; } },
];

const prints = catalogPrints(new Uint8Array(readFileSync('assets/catalog/deathbell.bin')));
const meta = JSON.parse(readFileSync('src/catalog/deathbell.json', 'utf8')) as { tracks: { id: number; t: string; a: string }[] };
const name = new Map(meta.tracks.map((t) => [t.id, `${t.a} - ${t.t}`]));
const audio = JSON.parse(readFileSync(join(AUDIO, 'catalog.json'), 'utf8')) as { tracks: { id: number; file: string }[] }[];
const fileOf = new Map(audio.flatMap((r) => r.tracks.map((t) => [t.id, join(AUDIO, t.file)] as const)));

const order = [...prints.keys()];
for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
const out = new Set(order.slice(0, nOut));
const tested = order.slice(nOut, nOut + nTest);
const inIndex = prints.filter((_, i) => !out.has(i));
console.log(`${prints.length} tracks in the shipped index: ${inIndex.length} kept for the test (${tested.length} clipped), ${out.size} left out`);

// Clips: 2 from each tested track, 3 from each left-out track (the same spots as catalog-test.ts). AT=intro takes
// them from the start of each track instead: at 0 and 15 s (and 30 s for left-out tracks).
const tmp = mkdtempSync(join(tmpdir(), 'dubplate-club-'));
const clips: { id: number; inside: boolean; x: Float32Array; spot: number }[] = [];
for (const i of [...tested, ...out]) {
  const id = prints[i].id;
  const wav = join(tmp, 'a.wav');
  execFileSync('/usr/bin/afconvert', ['-f', 'WAVE', '-d', `LEI16@${SR}`, '-c', '1', fileOf.get(id)!, wav], { stdio: 'pipe' });
  const { x } = await decodeBytes(new Uint8Array(readFileSync(wav)), false);
  rmSync(wav);
  const len = x.length / SR;
  const inside = !out.has(i);
  for (let k = 0; k < (inside ? 2 : 3); k++) {
    const r = rnd();
    const at = Math.floor((process.env.AT === 'intro' ? 15 * k : 10 + r * Math.max(1, len - 30)) * SR);
    clips.push({ id, inside, x: x.slice(at, at + LEN * SR), spot: Math.round(at / SR) });
  }
  process.stdout.write(`\rclips from ${clips.length} spots`);
}
rmSync(tmp, { recursive: true, force: true });
console.log('');
const others = clips.filter((c) => !c.inside);

// Where in the clip the hashes that agree with a match sit, in seconds of the clip; builds the track's hash index.
const printOf = new Map(prints.map((p) => [p.id, p.print]));
const byHash = new Map<number, Map<number, number[]>>();
function support(pk: Int32Array, m: Match) {
  let idx = byHash.get(m.lead!);
  if (!idx) {
    idx = new Map();
    const tr = printOf.get(m.lead!)!;
    for (let i = 0; i < tr.length; i += 2) { const l = idx.get(tr[i]); if (l) l.push(tr[i + 1]); else idx.set(tr[i], [tr[i + 1]]); }
    byHash.set(m.lead!, idx);
  }
  const q = landmarks(m.lock ? retime(pk, m.speed) : stretch(pk, m.speed), FP.queryFan);
  const off = Math.round(m.at / SECONDS_PER_FRAME);
  const times: number[] = [];
  for (let i = 0; i < q.length; i += 2) {
    const l = idx.get(q[i]);
    if (l?.some((tt) => Math.abs(tt - q[i + 1] - off) <= 1)) times.push((q[i + 1] / m.speed) * SECONDS_PER_FRAME);
  }
  return times.sort((a, b) => a - b);
}
// One track's best aligned score for a clip's landmarks (for CLIP traces).
function scoreFor(q: Uint32Array, id: number) {
  support(new Int32Array(0), { id, cand: null, lead: id, speed: 1, score: 0, next: 0, at: 0 }); // builds the track's index
  const idx = byHash.get(id)!;
  const h = new Map<number, number>();
  for (let i = 0; i < q.length; i += 2) {
    const seen = new Set<number>();
    for (const tt of idx.get(q[i]) ?? []) { const o = tt - q[i + 1]; if (!seen.has(o)) { seen.add(o); h.set(o, (h.get(o) ?? 0) + 1); } }
  }
  let best = 0, at = 0;
  for (const [o, c] of h) { const s = c + (h.get(o - 1) ?? 0) + (h.get(o + 1) ?? 0); if (s > best) { best = s; at = o; } }
  return `${best} at ${(at * SECONDS_PER_FRAME).toFixed(1)} s`;
}
if (process.env.NTOL) MATCH.neighborTol = Number(process.env.NTOL); // try a neighbor-hash setting
if (process.env.PEXTRA) MATCH.pitchExtra = Number(process.env.PEXTRA);
if (process.env.NCOARSE) MATCH.neighborCoarse = process.env.NCOARSE === '1';
if (process.env.TRUST) MATCH.trustMin = Number(process.env.TRUST);
if (process.env.KEEP) MATCH.trustKeep = Number(process.env.KEEP);
const vault = new VaultIndex();
vault.attach(new CatalogIndex(buildCatalog(inIndex)));

const tally: string[] = [];
for (const [ci, c] of CONDS.entries()) {
  if (process.env.ONLY && !c.name.startsWith(process.env.ONLY)) continue;
  let inN = 0, outN = 0, found = 0, wrong = 0, fp = 0, at = 0, ms = 0, tries = 0;
  const why = { search: 0, weak: 0, lost: 0 };
  const spotFound = new Map<number, number>(), spotAll = new Map<number, number>(); // per clip start, in seconds
  const notes: string[] = [];
  const t0c = performance.now();
  for (const [k, clip] of clips.entries()) {
    if (process.env.CLIP && !name.get(clip.id)!.includes(process.env.CLIP)) continue; // trace one track's clips
    const other = others[(k * 7 + 3) % others.length];
    const o = c.fx(clip.x, 100 * k + ci, other.id === clip.id ? others[(k * 7 + 4) % others.length].x : other.x);
    const x = to8k(o.x, SR);
    const judge = new Judge();
    let got: number | null = null, when = 0, last: Int32Array | null = null;
    for (const t of [...TRIES, ...EXTRA]) {
      if (t > 16 && !judge.promising && !LONG) break;
      const pk = await analyze(x.subarray(0, t * 8000), undefined, FP.queryPerSecond);
      if (t === 12) last = pk;
      const t0 = performance.now();
      const m = vault.identify(pk);
      ms += performance.now() - t0;
      tries++;
      const j = judge.next(m);
      if (process.env.CLIP) console.log(`  ${name.get(clip.id)} clip ${k} at ${((o.f - 1) * 100).toFixed(1)}%${o.lock ? ' lock' : ''}, ${t} s: trust ${m.trust?.toFixed(1) ?? '-'} | lead ${name.get(m.lead ?? -1) ?? '-'} ${m.score}/${m.next} at ${m.at.toFixed(1)} s, ${((m.speed - 1) * 100).toFixed(2)}%${m.lock ? ' lock' : ''} -> ${j === null ? '-' : name.get(j)}`);
      if (j !== null) { got = j; when = t; break; }
    }
    if (process.env.CLIP && got !== null && got !== clip.id) {
      // Is it shared material? The clean clip (no club) at the speed of the wrong match relative to the real one.
      const at12 = await analyze(x.subarray(0, when * 8000), undefined, FP.queryPerSecond);
      const clean = await analyze(to8k(clip.x, SR).subarray(0, 12 * 8000), undefined, FP.queryPerSecond);
      const mw = vault.identify(at12);
      const r = mw.lock ? mw.speed / o.f : mw.speed / o.f;
      const q = (pk: Int32Array, f: number, lock: boolean) => landmarks(lock ? retime(pk, f) : stretch(pk, f), FP.queryFan);
      console.log(`  club clip at the real ${((o.f - 1) * 100).toFixed(1)}%: real track ${scoreFor(q(at12, o.f, o.lock), clip.id)}, wrong track ${scoreFor(q(at12, o.f, o.lock), got)}`);
      console.log(`  club clip at the wrong match's ${((mw.speed - 1) * 100).toFixed(2)}%${mw.lock ? ' lock' : ''}: real ${scoreFor(q(at12, mw.speed, !!mw.lock), clip.id)}, wrong ${scoreFor(q(at12, mw.speed, !!mw.lock), got)}`);
      console.log(`  clean clip at 0%: real ${scoreFor(q(clean, 1, false), clip.id)}, wrong ${scoreFor(q(clean, 1, false), got)}; at ${((r - 1) * 100).toFixed(2)}%${mw.lock ? ' lock' : ''}: real ${scoreFor(q(clean, r, !!mw.lock), clip.id)}, wrong ${scoreFor(q(clean, r, !!mw.lock), got)}`);
      const mc = vault.identify(clean);
      console.log(`  clean clip identify: ${name.get(mc.id ?? mc.lead ?? -1)} ${mc.score}/${mc.next} at ${((mc.speed - 1) * 100).toFixed(2)}%`);
    }
    if (clip.inside) { inN++; spotAll.set(clip.spot, (spotAll.get(clip.spot) ?? 0) + 1); } else outN++;
    if (got !== null) {
      if (!clip.inside) { fp++; notes.push(`  false match: ${name.get(clip.id)} -> ${name.get(got)}`); }
      else if (got === clip.id) { found++; at += when; spotFound.set(clip.spot, (spotFound.get(clip.spot) ?? 0) + 1); }
      else { wrong++; notes.push(`  WRONG: ${name.get(clip.id)} -> ${name.get(got)}`); }
      continue;
    }
    if (!clip.inside || !last) continue;
    // Why it was missed: the 12 s try again at the exact pitch or tempo (time only for key lock).
    const pk = o.lock ? retime(last, o.f) : stretch(last, o.f);
    const m = vault.query(landmarks(pk, FP.queryFan), MATCH.minScore + MATCH.pitchExtra);
    const kind = m.lead === clip.id && m.id !== null ? 'search' : m.lead === clip.id ? 'weak' : 'lost';
    why[kind]++;
    if (process.env.DEBUG) notes.push(`  ${kind}: ${name.get(clip.id)} from ${clip.spot} s at ${((o.f - 1) * 100).toFixed(1)}%: exact pitch ${m.lead === clip.id ? 'leads' : `lead ${name.get(m.lead ?? -1) ?? '-'}`} ${m.score}/${m.next}`);
  }
  const line = `=== ${c.name}: found ${found}/${inN} (${Math.round((100 * found) / inN)}%, after ${(at / Math.max(1, found)).toFixed(1)} s), wrong ${wrong}, left out matched ${fp}/${outN} | missed: search ${why.search}, weak ${why.weak}, lost ${why.lost} | ${(ms / tries).toFixed(0)} ms per try, ${((performance.now() - t0c) / 1000).toFixed(0)} s`;
  console.log(line);
  if (process.env.AT === 'intro') console.log('  found by start: ' + [...spotAll].map(([sp, n]) => `${sp} s ${spotFound.get(sp) ?? 0}/${n}`).join(', '));
  for (const n of notes) console.log(n);
  tally.push(line);
}
console.log(`(trust ${MATCH.trustMin}, listens on from ${MATCH.trustKeep}; scans keep ${FP.queryPerSecond} peaks/s and ${FP.queryFan} pairs per peak)`);
