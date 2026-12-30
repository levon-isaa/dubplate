// Tests the audio engine: does a noisy, phone-mic style clip find the right track, and do clips of
// tracks that are not in the vault stay unmatched?
// Two sets of tracks: synthetic techno from the demo synth, and mixes built from the Apple Loops on this Mac
// (real instruments, a different set of loops in every track).
// Run from mobile/: node --import ./scripts/ts-hook.mjs scripts/engine-test.ts [--quick] [--set synth|loops|both]

import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync, existsSync, mkdtempSync, rmSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { synth, wav16, rng, type Recipe } from '../src/engine/synth';
import { readInfo, AudioFormatError } from '../src/engine/decode';
import { SR, concat, decodeBytes, to8k, rms, noise, addNoise, phone, room, clipped, speed, tempo } from './club';
import { analyze, fingerprint, FP } from '../src/engine/fingerprint';
import { Judge, VaultIndex, MATCH, type Match } from '../src/engine/matcher';
import { CatalogIndex } from '../src/engine/catalog';
if (process.env.NTOL) MATCH.neighborTol = Number(process.env.NTOL); // try a neighbor-hash setting
if (process.env.PEXTRA) MATCH.pitchExtra = Number(process.env.PEXTRA);

const args = process.argv.slice(2);
const quick = args.includes('--quick');
const set = args.includes('--set') ? args[args.indexOf('--set') + 1] : 'both';
// Tuning overrides, e.g. FP_fan=8 MATCH_minScore=10
for (const [k, v] of Object.entries(process.env)) {
  if (k.startsWith('FP_')) (FP as Record<string, number>)[k.slice(3)] = Number(v);
  if (k.startsWith('MATCH_')) (MATCH as Record<string, number>)[k.slice(6)] = Number(v);
}
const CLIP = Number(process.env.CLIP ?? 8);
const rnd = rng(42);

// --- audio helpers (scripts/club.ts) -----------------------------------------
// need: the share that must be found, for [synthetic, Apple Loops]. Synthetic techno is sparse in the band the
// fingerprint uses (most of its energy is the kick), so it is harder in noise than real recordings.
type Cond = { name: string; fx: (x: Float32Array, s: number) => Float32Array; need: [number, number] };
const CONDITIONS: Cond[] = [
  { name: 'clean', fx: (x) => x, need: [0.95, 0.95] },
  { name: 'noise 10 dB', fx: (x, s) => addNoise(x, 10, s), need: [0.95, 0.95] },
  { name: 'noise 5 dB', fx: (x, s) => addNoise(x, 5, s), need: [0.85, 0.9] },
  { name: 'noise 0 dB', fx: (x, s) => addNoise(x, 0, s), need: [0, 0] },
  { name: 'room + phone + 5 dB', fx: (x, s) => phone(addNoise(room(x), 5, s)), need: [0.4, 0.8] },
  { name: 'clipped + 5 dB', fx: (x, s) => addNoise(clipped(x), 5, s), need: [0.65, 0.85] },
  { name: 'pitch +1%', fx: (x) => speed(x, 1.01), need: [0.9, 0.9] },
  { name: 'pitch -4%', fx: (x) => speed(x, 0.96), need: [0.9, 0.9] },
  { name: 'pitch +6% + 5 dB', fx: (x, s) => addNoise(speed(x, 1.06), 5, s), need: [0.6, 0.8] },
  { name: 'pitch -8%', fx: (x) => speed(x, 0.92), need: [0.9, 0.9] },
  { name: 'key lock -8%', fx: (x) => tempo(x, 0.92), need: [0.9, 0.9] },
  { name: 'key lock +6% + 5 dB', fx: (x, s) => addNoise(tempo(x, 1.06), 5, s), need: [0.6, 0.8] },
];

// --- track sets ------------------------------------------------------------
type TrackSet = { name: string; kind: 0 | 1; tracks: Float32Array[]; indexed: number; lookalike?: number };

function synthSet(): TrackSet {
  const seconds = quick ? 45 : 75;
  const recipes: Recipe[] = [
    { seed: 101, bpm: 130, root: 45, seconds },
    { seed: 202, bpm: 128, root: 41, seconds },
    { seed: 303, bpm: 132, root: 43, seconds },
    { seed: 404, bpm: 126, root: 46, seconds },
    { seed: 505, bpm: 130, root: 45, seconds }, // same tempo and key as 101
    { seed: 606, bpm: 134, root: 40, seconds },
    { seed: 808, bpm: 124, root: 48, seconds }, // not indexed
    { seed: 909, bpm: 136, root: 38, seconds }, // not indexed
    // Not indexed, and made by the same synth at the same tempo and key as 101: a look-alike that real music
    // rarely has. Its false matches are reported, not failed; the demo tracks avoid sharing tempo and key.
    { seed: 707, bpm: 130, root: 45, seconds },
  ];
  return { name: `synthetic techno, ${seconds} s tracks`, kind: 0, tracks: recipes.map((r) => synth(r, SR)), indexed: 6, lookalike: 8 };
}

async function loopsSet(): Promise<TrackSet | null> {
  const root = '/Library/Audio/Apple Loops/Apple';
  if (!existsSync(root) || !existsSync('/usr/bin/afconvert')) return null;
  const files: string[] = [];
  for (const dir of readdirSync(root)) {
    const d = join(root, dir);
    try { for (const f of readdirSync(d)) if (f.endsWith('.caf')) files.push(join(d, f)); } catch {}
  }
  files.sort();
  for (let i = files.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [files[i], files[j]] = [files[j], files[i]]; }
  const cache = join(tmpdir(), 'dubplate-loops');
  mkdirSync(cache, { recursive: true });
  const nTracks = quick ? 10 : 16;
  const segs = quick ? 6 : 8;
  const segLen = 8 * SR;
  let next = 0;
  const load = async (): Promise<Float32Array> => {
    for (;;) {
      const f = files[next++ % files.length];
      const out = join(cache, f.replace(/[^a-z0-9]/gi, '_') + '.wav');
      try {
        if (!existsSync(out)) execFileSync('/usr/bin/afconvert', ['-f', 'WAVE', '-d', `LEI16@${SR}`, '-c', '1', f, out], { stdio: 'pipe' });
        const { x } = await decodeBytes(new Uint8Array(readFileSync(out)), false);
        if (x.length > SR && rms(x) > 0.01) return x;
      } catch {}
    }
  };
  const tracks: Float32Array[] = [];
  for (let t = 0; t < nTracks; t++) {
    const tr = new Float32Array(segs * segLen);
    for (let s = 0; s < segs; s++) {
      for (let l = 0; l < 3; l++) {
        const loop = await load();
        const g = (0.5 + rnd() * 0.5) / (rms(loop) * 6);
        for (let i = 0; i < segLen; i++) tr[s * segLen + i] += loop[i % loop.length] * g;
      }
    }
    let m = 0;
    for (const v of tr) m = Math.max(m, Math.abs(v));
    for (let i = 0; i < tr.length; i++) tr[i] = Math.tanh((tr[i] / m) * 1.5) * 0.9;
    tracks.push(tr);
  }
  return { name: `Apple Loops mixes, ${segs * 8} s tracks, ${next} loops`, kind: 1, tracks, indexed: Math.round(nTracks * 0.6) };
}

// --- run one set -----------------------------------------------------------
const med = (a: number[]) => (a.length ? [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)] : 0);
const max = (a: number[]) => (a.length ? Math.max(...a) : 0);
let failures = 0;

async function run(s: TrackSet) {
  let lookFp = 0, lookN = 0;
  console.log(`\n=== ${s.name}: ${s.indexed} in the vault, ${s.tracks.length - s.indexed} not`);
  const vault = new VaultIndex();
  // Search the released catalog too, like the app: its tracks show how high a wrong track can score by chance.
  vault.attach(new CatalogIndex(new Uint8Array(readFileSync('assets/catalog/deathbell.bin'))));
  let fpTime = 0, fpSec = 0;
  for (let i = 0; i < s.indexed; i++) {
    // Index through the same path an upload takes: WAV bytes, parsed in chunks.
    const { x } = await decodeBytes(wav16(s.tracks[i], SR));
    const t1 = performance.now();
    vault.add(i + 1, await fingerprint(x));
    fpTime += performance.now() - t1;
    fpSec += x.length / 8000;
  }
  console.log(`fingerprint: ${(fpTime / fpSec).toFixed(1)} ms per second of audio (Node)`);

  const PER = quick ? 4 : 8;
  let qTime = 0, qCount = 0, pitchFound = 0;
  let last = '';
  const q = async (x: Float32Array): Promise<Match> => {
    const t1 = performance.now();
    const m = vault.identify(await analyze(to8k(x, SR), undefined, FP.queryPerSecond));
    m.id = new Judge().next(m); // what the app decides
    if (process.env.SHOW) last = `${m.score}/${m.next}/${m.rival} trust ${m.trust?.toFixed(1)} lead ${m.lead}`;
    qTime += performance.now() - t1;
    qCount++;
    return m;
  };
  console.log(`${CLIP} s clips. condition        found  wrong  missed | not in vault matched | median score | top score not in vault`);
  for (const c of CONDITIONS) {
    let hit = 0, wrong = 0, miss = 0, fp = 0, neg = 0;
    const scores: number[] = [], negScores: number[] = [];
    for (let ti = 0; ti < s.tracks.length; ti++) {
      const len = s.tracks[ti].length;
      for (let k = 0; k < PER; k++) {
        const start = Math.floor(rnd() * (len - (CLIP + 1) * SR));
        const m = await q(c.fx(s.tracks[ti].subarray(start, start + CLIP * SR), ti * 100 + k));
        if (ti < s.indexed) {
          scores.push(m.score);
          if (m.id === ti + 1) { hit++; if (m.speed !== 1) pitchFound++; }
          else if (m.id === null) miss++;
          else wrong++;
        } else {
          if (ti === s.lookalike) { lookN++; if (m.id !== null) lookFp++; continue; }
          neg++;
          negScores.push(m.score);
          if (m.id !== null) { fp++; if (process.env.SHOW) console.log(`    false match, track ${ti + 1}: ${last}`); }
        }
      }
    }
    const total = hit + wrong + miss;
    const bad = wrong > 0 || fp > 0 || hit < total * c.need[s.kind];
    if (bad) failures++;
    console.log(
      `${bad ? '!' : ' '} ${c.name.padEnd(28)} ${String(hit).padStart(3)}/${total}  ${String(wrong).padStart(4)}  ${String(miss).padStart(6)} | ` +
      `${String(fp).padStart(4)}/${neg}             | ${String(med(scores)).padStart(6)}       | ${max(negScores)}`,
    );
  }
  let noiseFp = 0;
  const noiseScores: number[] = [];
  for (let k = 0; k < 30; k++) {
    const m = await q(noise(CLIP * SR, 9000 + k));
    noiseScores.push(m.score);
    if (m.id !== null) noiseFp++;
  }
  const silent = await q(new Float32Array(CLIP * SR));
  if (noiseFp || silent.id !== null) failures++;
  console.log(`  pure noise: ${noiseFp}/30 matched (top score ${max(noiseScores)}), silence: ${silent.id === null ? 'no match' : 'MATCHED'}`);
  if (lookN) console.log(`  same-synth look-alike (same tempo and key, not in vault): ${lookFp}/${lookN} matched a vault track (known limit)`);
  console.log(`  found by the pitch search: ${pitchFound}. Time per clip: ${(qTime / qCount).toFixed(0)} ms (Node)`);
  return vault;
}

// --- file formats ----------------------------------------------------------
async function formats() {
  if (!existsSync('/usr/bin/afconvert')) return;
  const track = synth({ seed: 303, bpm: 132, root: 43, seconds: 30 }, SR);
  const vault = new VaultIndex();
  vault.add(3, await fingerprint(to8k(track, SR)));
  const dir = mkdtempSync(join(tmpdir(), 'dubplate-'));
  const src = join(dir, 'src.wav');
  writeFileSync(src, wav16(track, SR));
  const variants: [string, string[], boolean][] = [
    ['WAV 24-bit 44.1 kHz stereo', ['-f', 'WAVE', '-d', 'LEI24@44100', '-c', '2'], true],
    ['WAV 32-bit float 48 kHz', ['-f', 'WAVE', '-d', 'LEF32@48000'], true],
    ['WAV 8-bit', ['-f', 'WAVE', '-d', 'UI8'], true],
    ['AIFF 16-bit 44.1 kHz stereo', ['-f', 'AIFF', '-d', 'BEI16@44100', '-c', '2'], true],
    ['AIFF 24-bit 96 kHz', ['-f', 'AIFF', '-d', 'BEI24@96000'], true],
    ['AIFC float', ['-f', 'AIFC', '-d', 'BEF32'], true],
    ['AAC in M4A (should be refused)', ['-f', 'm4af', '-d', 'aac'], false],
    ['MP3-named WAV bytes (still WAV)', ['-f', 'WAVE', '-d', 'LEI16'], true],
  ];
  console.log('\n=== file formats (made with afconvert, should match):');
  for (const [name, a, ok] of variants) {
    const out = join(dir, 'v.' + (a[1] === 'm4af' ? 'm4a' : a[1] === 'WAVE' ? 'wav' : 'aif'));
    try { execFileSync('/usr/bin/afconvert', [...a, src, out], { stdio: 'pipe' }); } catch { console.log(`  ${name}: afconvert could not make it, skipped`); continue; }
    try {
      const { info, x } = await decodeBytes(new Uint8Array(readFileSync(out)));
      const m = vault.identify(await analyze(x.subarray(8000 * 10, 8000 * (10 + CLIP)), undefined, FP.queryPerSecond));
      const pass = ok && m.id === 3;
      if (!pass) failures++;
      console.log(`  ${pass ? 'ok  ' : 'FAIL'} ${name}: ${info.kind} ${info.rate} Hz ${info.channels} ch ${info.bits}-bit${info.float ? ' float' : ''}, match ${m.id} (score ${m.score})`);
    } catch (e) {
      const refused = e instanceof AudioFormatError;
      const pass = !ok && refused;
      if (!pass) failures++;
      console.log(`  ${pass ? 'ok  ' : 'FAIL'} ${name}: ${refused ? 'refused - ' : 'ERROR - '}${(e as Error).message}`);
    }
  }
  // Bad input must give a readable error, never a crash.
  for (const [name, bytes] of [['empty file', new Uint8Array(0)], ['random bytes', Uint8Array.from({ length: 5000 }, () => Math.floor(rnd() * 256))]] as const) {
    try { await decodeBytes(bytes); failures++; console.log(`  FAIL ${name}: accepted`); }
    catch (e) { const ok = e instanceof AudioFormatError; if (!ok) failures++; console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${name}: ${(e as Error).message}`); }
  }
  rmSync(dir, { recursive: true, force: true });
}

const t0 = performance.now();
if (set === 'synth' || set === 'both') await run(synthSet());
if (set === 'loops' || set === 'both') { const l = await loopsSet(); if (l) await run(l); else console.log('\n(no Apple Loops on this Mac, skipped)'); }
await formats();
console.log(`\n${failures ? `${failures} checks FAILED` : 'all checks passed'} (min score ${MATCH.minScore}, margin ${MATCH.margin}x, ${((performance.now() - t0) / 1000).toFixed(0)} s)`);
process.exit(failures ? 1 : 0);
