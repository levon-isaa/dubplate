// Step 1 of learning the match rule (MATCH.trustMin, README "Learning the match rule"): makes 24 s scans of the
// released catalog in clubs, halls, rooms, noise and at other pitches, and keeps them at 8 kHz in $LAB/<seed>/.
// 49 tracks are left out of the index. SEED picks other tracks and spots, AT=intro the start of each track, CONDS some
// of the conditions, SHARD=k/n one of n parts, to run them side by side. About 2.5 GB a seed.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { rng } from '../src/engine/synth';
import { catalogPrints } from '../src/engine/catalog';
import { SR, addNoise, decodeBytes, hall, phone, rms, room, speed, tempo, to8k } from './club';
const SEED = Number(process.env.SEED ?? 7), [sh, nsh] = (process.env.SHARD ?? '0/1').split('/').map(Number);
const LEN = 27, rnd = rng(SEED), INTRO = process.env.AT === 'intro', dir = join(process.env.LAB!, `${SEED}${INTRO ? 'i' : ''}`), WANT = process.env.CONDS?.split(','); mkdirSync(dir, { recursive: true });
const loudMic = (x: Float32Array) => { const y = phone(x); const k = 0.35 / Math.max(1e-6, rms(y)); return y.map((v) => Math.tanh(v * k)); };
const factor = (s: number, max: number) => 1 + (rng(s + 9)() * 2 - 1) * max;
const mix = (a: Float32Array, b: Float32Array, db: number) => { const k = (rms(a) / Math.max(1e-6, rms(b))) * Math.pow(10, -db / 20); return a.map((v, i) => v + (b[i] ?? 0) * k); };
const CONDS: [string, (x: Float32Array, s: number, o: Float32Array) => { x: Float32Array; f: number; lock: boolean }][] = [
  ['club', (x, s) => { const f = factor(s, 0.06); return { x: phone(addNoise(room(speed(x, f)), 5, s)), f, lock: false }; }],
  ['hard', (x, s) => { const f = factor(s, 0.08); return { x: loudMic(addNoise(hall(speed(x, f), 1.2, -3, s), 0, s)), f, lock: false }; }],
  ['hardlock', (x, s) => { const f = factor(s, 0.08); return { x: loudMic(addNoise(hall(tempo(x, f), 1.2, -3, s), 0, s)), f, lock: true }; }],
  ['blend', (x, s, o) => { const f = factor(s, 0.06); return { x: phone(addNoise(room(mix(speed(x, f), speed(o, factor(s + 5, 0.06)), 6)), 5, s)), f, lock: false }; }],
  ['clean', (x) => ({ x, f: 1, lock: false })],
  // Not loud: where a track that shares a loop with another is most likely to pass for it.
  ['light', (x, s) => ({ x: phone(addNoise(room(x), 12, s)), f: 1, lock: false })],
  ['pitched', (x, s) => { const f = factor(s, 0.08); return { x: addNoise(speed(x, f), 15, s), f, lock: false }; }],
  ['locked', (x, s) => { const f = factor(s, 0.08); return { x: addNoise(tempo(x, f), 10, s), f, lock: true }; }],
  ['noisy', (x, s) => ({ x: addNoise(x, 3, s), f: 1, lock: false })],
  // Between club and hard club: a hall of 0.8 s with as much reverb as direct sound, crowd at 3 dB.
  ['mid', (x, s) => { const f = factor(s, 0.06); return { x: loudMic(addNoise(hall(speed(x, f), 0.8, 0, s), 3, s)), f, lock: false }; }],
];
const prints = catalogPrints(new Uint8Array(readFileSync('assets/catalog/deathbell.bin')));
const A = join('..', 'catalog-audio');
const fileOf = new Map((JSON.parse(readFileSync(join(A, 'catalog.json'), 'utf8')) as any[]).flatMap((r) => r.tracks.map((t: any) => [t.id, join(A, t.file)] as const)));
const order = [...prints.keys()];
for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
const out = order.slice(0, 49), tested = order.slice(49, 149), outSet = new Set(out);
if (sh === 0) writeFileSync(`${dir}/out.json`, JSON.stringify(out.map((i) => prints[i].id)));
// Spots need the lengths of all tracks in order only for the random draws: one draw per clip, so draw them up front.
const plan = [...tested, ...out].flatMap((i) => Array.from({ length: outSet.has(i) ? 3 : 2 }, () => ({ i, r: rnd() })));
const tmp = mkdtempSync(join(tmpdir(), 'dp-gen-'));
const load = async (k: number) => {
  const { i, r } = plan[k], wav = join(tmp, 'a.wav');
  execFileSync('/usr/bin/afconvert', ['-f', 'WAVE', '-d', `LEI16@${SR}`, '-c', '1', fileOf.get(prints[i].id)!, wav], { stdio: 'pipe' });
  const { x } = await decodeBytes(new Uint8Array(readFileSync(wav)), false); rmSync(wav);
  const at = Math.floor((10 + r * Math.max(1, x.length / SR - 30)) * SR);
  const a2 = INTRO ? 15 * (k - plan.findIndex((p) => p.i === i)) * SR : at;
  return { id: prints[i].id, inside: !outSet.has(i), x: x.slice(a2, a2 + LEN * SR), spot: a2 / SR };
};
const nIn = 200;
for (let k = sh; k < plan.length; k += nsh) {
  const c = await load(k);
  let q = nIn + ((k * 7 + 3) % (plan.length - nIn)); if (plan[q].i === plan[k].i) q = nIn + ((k * 7 + 4) % (plan.length - nIn));
  const o = await load(q);
  for (const [ci, [n, fx]] of CONDS.entries()) {
    if ((WANT && !WANT.includes(n)) || existsSync(`${dir}/${n}-${k}.json`)) continue;
    const r = fx(c.x, 100 * k + (ci === 3 ? 3 : ci), o.x);
    const y = to8k(r.x, SR).slice(0, 24 * 8000);
    writeFileSync(`${dir}/${n}-${k}.f32`, new Uint8Array(y.buffer, y.byteOffset, y.byteLength));
    writeFileSync(`${dir}/${n}-${k}.json`, JSON.stringify({ id: c.id, inside: c.inside, f: r.f, lock: r.lock, spot: c.spot }));
  }
}
rmSync(tmp, { recursive: true, force: true });
