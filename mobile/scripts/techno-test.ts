// Tests the "is it techno?" check (src/audio/techno.ts) on this Mac: Death Bell tracks (clean, and in a loud room)
// must never come out as "not techno", while Apple Loops mixes per genre, speech and singing voices (say) should.
// Needs catalog-audio/ (see make-catalog.ts) and Apple's sound classifier (scripts/classify.swift, built here with
// swiftc). Run from mobile/: node --import ./scripts/ts-hook.mjs scripts/techno-test.ts
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { SR, addNoise, decodeBytes, phone, room, to8k } from './club';
import { wav16 } from '../src/engine/synth';
import { rhythm, vibe } from '../src/audio/techno';

const AUDIO = join('..', 'catalog-audio');
const OUT = mkdtempSync(join(tmpdir(), 'dubplate-techno-'));
const R = 8000, LEN = 12 * R; // like a scan: 12 s (at 8 kHz here; the app gives the classifier the mic's own rate)
let seed = 11;
const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
async function load(file: string, rate: number): Promise<Float32Array> {
  const wav = join(OUT, 'tmp.wav');
  execFileSync('/usr/bin/afconvert', ['-f', 'WAVE', '-d', `LEI16@${rate}`, '-c', '1', file, wav], { stdio: 'pipe' });
  const { x } = await decodeBytes(new Uint8Array(readFileSync(wav)), false);
  rmSync(wav);
  return x;
}
const loop = (x: Float32Array, n: number) => { const y = new Float32Array(n); for (let i = 0; i < n; i++) y[i] = x.length ? x[i % x.length] : 0; return y; };
const clips: { file: string; group: string; what: string; techno: boolean }[] = [];
function save(group: string, what: string, y: Float32Array, techno: boolean) {
  let p = 1e-9;
  for (const v of y) p = Math.max(p, Math.abs(v));
  const file = `${clips.length}.wav`;
  writeFileSync(join(OUT, file), wav16(y.slice(0, LEN).map((v) => (v / p) * 0.8), R));
  clips.push({ file, group, what, techno });
}

// Techno: 30 Death Bell tracks from 0 s, 20 s and the middle; the same from 0 s and the middle in a loud room.
const audio = JSON.parse(readFileSync(join(AUDIO, 'catalog.json'), 'utf8'));
const seen = new Set<number>();
const all = audio.flatMap((r: any) => r.tracks).filter((t: any) => !seen.has(t.id) && seen.add(t.id));
for (let i = 0; i < 30; i++) {
  const t = all[Math.floor((i * all.length) / 30) + 3];
  const x = await load(join(AUDIO, t.file), SR);
  for (const [tag, at] of [['intro', 0], ['20 s', 20 * SR], ['middle', Math.floor(x.length / 2)]] as const) {
    save('techno', `${t.file} (${tag})`, to8k(x.slice(at, at + 13 * SR), SR), true);
    if (tag !== '20 s') save('techno, loud room', `${t.file} (${tag})`, to8k(phone(addNoise(room(x.slice(at, at + 13 * SR)), 5, 40 + i)), SR), true);
  }
  process.stdout.write(`\rtechno clips: ${clips.length}`);
}
// Apple Loops: per genre folder, 5 mixes of 3 loops each.
const LOOPS = '/Library/Audio/Apple Loops/Apple';
for (const dir of readdirSync(LOOPS)) {
  const files = (readdirSync(join(LOOPS, dir), { recursive: true }) as string[]).filter((f) => String(f).endsWith('.caf')).map((f) => join(LOOPS, dir, String(f)));
  if (files.length < 3) continue;
  for (let k = 0; k < 5; k++) {
    const y = new Float32Array(LEN);
    for (let j = 0; j < 3; j++) { const x = loop(await load(files[Math.floor(rnd() * files.length)], R), LEN); const g = 0.5 + rnd(); for (let i = 0; i < LEN; i++) y[i] += g * x[i]; }
    save(`loops: ${dir.replace(/^\d+ /, '')}`, dir, y, false);
  }
}
// Voices: speech, and say's singing voices alone and over hip hop loops.
const hh = (readdirSync(join(LOOPS, '01 Hip Hop'), { recursive: true }) as string[]).filter((f) => String(f).endsWith('.caf')).map((f) => join(LOOPS, '01 Hip Hop', String(f)));
const talk = 'So I told him the after party is at the old factory, but nobody knows the address yet. Anyway, are you coming or not?';
const song = 'Tonight we dance until the morning light, hold me close and never let me go, baby tonight.';
for (const [k, v] of ['Samantha', 'Daniel', 'Good News', 'Cellos', 'Bad News'].entries()) {
  const aiff = join(OUT, 'say.aiff');
  const sung = !['Samantha', 'Daniel'].includes(v);
  try { execFileSync('/usr/bin/say', ['-v', v, '-o', aiff, sung ? song : talk], { stdio: 'pipe' }); } catch { continue; }
  const voice = loop(await load(aiff, R), LEN);
  rmSync(aiff);
  save(sung ? 'singing' : 'speech', `say ${v}`, voice, false);
  if (sung && hh.length) { const b = loop(await load(hh[(k * 37) % hh.length], R), LEN); save('singing over a beat', `say ${v} + loop`, voice.map((s, i) => s + 0.5 * b[i]), false); }
}
console.log(`\r${clips.length} clips. Classifying...`);

// Apple's sound classifier, over all clips at once.
const bin = join(OUT, 'classify');
execFileSync('/usr/bin/swiftc', ['-O', join('scripts', 'classify.swift'), '-o', bin], { stdio: 'pipe' });
const lines = execFileSync(bin, clips.map((c) => join(OUT, c.file)), { maxBuffer: 1 << 26 }).toString().trim().split('\n');
const heard = new Map(lines.map((l) => JSON.parse(l)).map((r: any) => [r.file, Object.fromEntries(Object.entries(r.keys ?? {}).map(([k, v]) => [k, Number(v)]))]));

const groups = new Map<string, Record<string, number>>();
let wrong = 0;
for (const c of clips) {
  const { x } = await decodeBytes(new Uint8Array(readFileSync(join(OUT, c.file))), false);
  const r = rhythm(x, R);
  const v = vibe(r, vibe(r, null) === 'techno' ? null : (heard.get(c.file) as Record<string, number>) ?? null);
  const g = groups.get(c.group) ?? {};
  g[v] = (g[v] ?? 0) + 1;
  groups.set(c.group, g);
  const top = Object.entries((heard.get(c.file) ?? {}) as Record<string, number>).sort((a, b) => b[1] - a[1]).filter(([k], i) => i < 4 || (process.env.SHOW && ["guitar", "synthesizer"].includes(k))).map(([k, n]) => `${k} ${n.toFixed(2)}`).join(', ');
  if (c.techno && v !== 'techno' && v !== 'unsure') { wrong++; console.log(`  techno called "${v}": ${c.what} (${r.bpm} BPM, pulse ${r.pulse.toFixed(2)}; heard ${top})`); }
  if (process.env.SHOW) console.log(`  ${c.group}: ${v} - ${c.what} (${r.bpm} BPM, pulse ${r.pulse.toFixed(2)}; heard ${top})`);
}
for (const [g, t] of groups) console.log(`${g.padEnd(26)} ${Object.entries(t).map(([k, n]) => `${k} ${n}`).join(', ')}`);
console.log(wrong ? `${wrong} techno clips got a joke: FAILED` : 'No techno clip got a joke.');
rmSync(OUT, { recursive: true, force: true });
process.exit(wrong ? 1 : 0);
