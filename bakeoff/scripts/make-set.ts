// Builds the bake-off test set: the same 12 s clips for every engine (ours, Panako, ACRCloud).
//   - References: the Death Bell catalog the app ships, minus 49 tracks left out (the same split as
//     mobile/scripts/catalog-test.ts). refs.json lists them with their audio files.
//   - Clips: one spot from 40 tracks in the references and 20 left-out tracks ("distractors", which must not
//     match), in 14 conditions: clean; CDJ pitch at -8, -4, +4, +8% with key lock off (speed) and on (tempo);
//     crowd noise 5 dB; a room, a phone mic and 5 dB noise; those with a random pitch within +/-6% (club); and a
//     diffuse hall reverb with a phone mic and 5 dB noise.
//   - Each clip is a 12 s WAV (22050 Hz, mono, 16-bit) in bakeoff/clips/<condition>/; clips/manifest.json is
//     the answer sheet.
// Run from mobile/: node --import ./scripts/ts-hook.mjs ../bakeoff/scripts/make-set.ts

import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { rng } from '../../mobile/src/engine/synth';
import { wav16 } from '../../mobile/src/engine/synth';
import { catalogPrints } from '../../mobile/src/engine/catalog';
import { SR, addNoise, decodeBytes, hall, phone, room, speed, tempo } from '../../mobile/scripts/club';

const ROOT = resolve(import.meta.dirname, '..', '..');
const AUDIO = join(ROOT, 'catalog-audio');
const OUT = join(ROOT, 'bakeoff', 'clips');
const N_OUT = 49, N_IN = 40, N_DIS = 20, SCAN = 12, SRC = 14;

const rand6 = (s: number) => 1 + (rng(s + 9)() * 2 - 1) * 0.06;
const CONDS: { key: string; label: string; fx: (x: Float32Array, s: number) => Float32Array }[] = [
  { key: 'clean', label: 'Clean', fx: (x) => x },
  { key: 'speed-8', label: 'Pitch -8%, key lock off', fx: (x) => speed(x, 0.92) },
  { key: 'speed-4', label: 'Pitch -4%, key lock off', fx: (x) => speed(x, 0.96) },
  { key: 'speed+4', label: 'Pitch +4%, key lock off', fx: (x) => speed(x, 1.04) },
  { key: 'speed+8', label: 'Pitch +8%, key lock off', fx: (x) => speed(x, 1.08) },
  { key: 'tempo-8', label: 'Pitch -8%, key lock on', fx: (x) => tempo(x, 0.92) },
  { key: 'tempo-4', label: 'Pitch -4%, key lock on', fx: (x) => tempo(x, 0.96) },
  { key: 'tempo+4', label: 'Pitch +4%, key lock on', fx: (x) => tempo(x, 1.04) },
  { key: 'tempo+8', label: 'Pitch +8%, key lock on', fx: (x) => tempo(x, 1.08) },
  { key: 'noise', label: 'Crowd noise 5 dB', fx: (x, s) => addNoise(x, 5, s) },
  { key: 'room', label: 'Room, phone mic, noise 5 dB', fx: (x, s) => phone(addNoise(room(x), 5, s)) },
  { key: 'club-speed', label: 'Club: room, phone, noise, pitch within +/-6%, key lock off', fx: (x, s) => phone(addNoise(room(speed(x, rand6(s))), 5, s)) },
  { key: 'club-tempo', label: 'Club: room, phone, noise, pitch within +/-6%, key lock on', fx: (x, s) => phone(addNoise(room(tempo(x, rand6(s))), 5, s)) },
  // Added after the first run, at the end so the clips above stay the same: a smoother, more realistic reverb.
  { key: 'hall', label: 'Hall reverb (0.8 s), phone mic, noise 5 dB', fx: (x, s) => phone(addNoise(hall(x, 0.8, 0, s), 5, s)) },
];

// The same split as catalog-test.ts.
const prints = catalogPrints(new Uint8Array(readFileSync(join(ROOT, 'mobile/assets/catalog/deathbell.bin'))));
const meta = JSON.parse(readFileSync(join(ROOT, 'mobile/src/catalog/deathbell.json'), 'utf8')) as { tracks: { id: number; t: string; a: string }[] };
const name = new Map(meta.tracks.map((t) => [t.id, `${t.a} - ${t.t}`]));
const audio = JSON.parse(readFileSync(join(AUDIO, 'catalog.json'), 'utf8')) as { tracks: { id: number; file: string }[] }[];
const fileOf = new Map(audio.flatMap((r) => r.tracks.map((t) => [t.id, join(AUDIO, t.file)] as const)));
const rnd = rng(7);
const order = [...prints.keys()];
for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
const out = order.slice(0, N_OUT);
const inside = order.slice(N_OUT, N_OUT + N_IN);
const distract = out.slice(0, N_DIS);

const refs = prints.map((p, i) => ({ id: p.id, name: name.get(p.id)!, file: fileOf.get(p.id)! })).filter((_, i) => !out.includes(i));
mkdirSync(OUT, { recursive: true });
writeFileSync(join(ROOT, 'bakeoff', 'refs.json'), JSON.stringify({ refs, leftOut: out.map((i) => prints[i].id) }, null, 1));
console.log(`${refs.length} references, ${out.length} left out; clips from ${inside.length} references and ${distract.length} distractors`);

const peak = (x: Float32Array) => { let m = 1e-9; for (const v of x) m = Math.max(m, Math.abs(v)); return x.map((v) => (v / m) * 0.89); };
const tmp = mkdtempSync(join(tmpdir(), 'dubplate-set-'));
const clips: { file: string; cond: string; id: number; inside: boolean; name: string; at: number }[] = [];
for (const [k, i] of [...inside, ...distract].entries()) {
  const id = prints[i].id;
  const wav = join(tmp, 'a.wav');
  execFileSync('/usr/bin/afconvert', ['-f', 'WAVE', '-d', `LEI16@${SR}`, '-c', '1', fileOf.get(id)!, wav], { stdio: 'pipe' });
  const { x } = await decodeBytes(new Uint8Array(readFileSync(wav)), false);
  rmSync(wav);
  const at = Math.floor((10 + rnd() * Math.max(1, x.length / SR - 30)) * SR);
  const src = x.slice(at, at + SRC * SR);
  for (const [ci, c] of CONDS.entries()) {
    const y = peak(c.fx(src, 1000 * ci + k).slice(0, SCAN * SR));
    const file = join(c.key, `${String(k).padStart(2, '0')}-${id}.wav`);
    mkdirSync(join(OUT, c.key), { recursive: true });
    writeFileSync(join(OUT, file), wav16(y, SR));
    clips.push({ file, cond: c.key, id, inside: k < inside.length, name: name.get(id)!, at: at / SR });
  }
  process.stdout.write(`\r${k + 1} tracks`);
}
rmSync(tmp, { recursive: true, force: true });
writeFileSync(join(OUT, 'manifest.json'), JSON.stringify({ conds: CONDS.map(({ key, label }) => ({ key, label })), clips }, null, 1));
console.log(`\n${clips.length} clips in ${OUT}`);
