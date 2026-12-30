// Tests matching on the real released catalog, with the fingerprints the app ships (assets/catalog/deathbell.bin)
// and the downloaded audio in ../catalog-audio for the clips. Each clip is a 12 s scan tried like the app does
// (at 4, 6, 8, 10 and 12 s, on all the audio so far, with a scan's denser peaks), in club conditions: crowd
// noise, a room and a phone mic, CDJ pitch (+4%, or anywhere within +/-6%), and all of them together; then the
// same with key lock on (the tempo changes within +/-6%, the pitch stays):
//   - scans of tracks in the catalog should find the right track;
//   - scans of tracks left out of the index (heldOut) must not match anything: in a club that is an unreleased
//     track or one from another label, and naming a wrong released track is the worst outcome.
// Four rules: "plain" takes the first try that passes MATCH.minScore and MATCH.margin; "strict" also needs
// MATCH.catalogExtra and MATCH.catalogMargin; "judge" is strict at once, or plain twice in a row at the right place
// (matcher.ts Judge); "judge+" is what the app does: judge, plus tries at 14 and 16 s on all the audio so far
// while the last try has a candidate waiting or one track leads (Judge.pending); on a lead alone, only a sure
// match counts after 12 s (MATCH.lateStrict).
// Run from mobile/: node --import ./scripts/ts-hook.mjs scripts/catalog-test.ts [heldOut] [tested]
// ONLY=<condition> runs one condition (ONLY=clean); DEBUG_LATE=1 prints every try at 14 and 16 s;
// EXTRA_WIN=12 makes those tries use the last 12 s, as before Dec 13 2026.

import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { rng } from '../src/engine/synth';
import { FP, analyze } from '../src/engine/fingerprint';
import { Judge, MATCH, VaultIndex } from '../src/engine/matcher';
import { CatalogIndex, buildCatalog, catalogPrints } from '../src/engine/catalog';
import { SR, addNoise, decodeBytes, phone, room, speed, tempo, to8k } from './club';

const AUDIO = join('..', 'catalog-audio');
const nOut = Number(process.argv[2] ?? 49);
const nTest = Number(process.argv[3] ?? 100);
const SCAN = 12;
const TRIES = process.env.TRIES ? process.env.TRIES.split(',').map(Number) : [4, 6, 8, 10, 12];
const EXTRA = process.env.EXTRA ? process.env.EXTRA.split(',').map(Number) : [14, 16, 18, 20, 22, 24]; // "judge+": the app keeps listening while Judge.promising (store.tsx)
const LONG = !!process.env.LONG; // LONG=1: judge+ keeps listening through EXTRA even with nothing pending
const EXTRA_WIN = Number(process.env.EXTRA_WIN ?? 99); // seconds of audio a try past 12 s uses at most (the app: all so far)
const rnd = rng(7);

type Cond = { name: string; fx: (x: Float32Array, s: number) => Float32Array };
const CONDS: Cond[] = [
  { name: 'clean', fx: (x) => x },
  { name: 'noise 5 dB', fx: (x, s) => addNoise(x, 5, s) },
  { name: 'room + phone + 5 dB', fx: (x, s) => phone(addNoise(room(x), 5, s)) },
  { name: 'pitch +4% + 5 dB', fx: (x, s) => addNoise(speed(x, 1.04), 5, s) },
  { name: 'pitch +/-6% + 5 dB', fx: (x, s) => addNoise(speed(x, 1 + (rng(s + 9)() * 2 - 1) * 0.06), 5, s) },
  { name: 'club: all of it', fx: (x, s) => phone(addNoise(room(speed(x, 1 + (rng(s + 9)() * 2 - 1) * 0.06)), 5, s)) },
  { name: 'key lock +/-6% + 5 dB', fx: (x, s) => addNoise(tempo(x, 1 + (rng(s + 9)() * 2 - 1) * 0.06), 5, s) },
  { name: 'club, key lock: all of it', fx: (x, s) => phone(addNoise(room(tempo(x, 1 + (rng(s + 9)() * 2 - 1) * 0.06)), 5, s)) },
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

// Clips: 2 from each tested track, 3 from each left-out track.
const tmp = mkdtempSync(join(tmpdir(), 'dubplate-cat-'));
const clips: { id: number; inside: boolean; x: Float32Array }[] = [];
for (const i of [...tested, ...out]) {
  const id = prints[i].id;
  const wav = join(tmp, 'a.wav');
  execFileSync('/usr/bin/afconvert', ['-f', 'WAVE', '-d', `LEI16@${SR}`, '-c', '1', fileOf.get(id)!, wav], { stdio: 'pipe' });
  const { x } = await decodeBytes(new Uint8Array(readFileSync(wav)), false);
  rmSync(wav);
  const len = x.length / SR;
  const inside = !out.has(i);
  for (let k = 0; k < (inside ? 2 : 3); k++) {
    const at = Math.floor((10 + rnd() * Math.max(1, len - 30)) * SR);
    clips.push({ id, inside, x: x.slice(at, at + (EXTRA[EXTRA.length - 1] + 1) * SR) });
  }
  process.stdout.write(`\rclips from ${clips.length} spots`);
}
rmSync(tmp, { recursive: true, force: true });
console.log('');

const bin = buildCatalog(inIndex);
if (process.env.NTOL) MATCH.neighborTol = Number(process.env.NTOL); // try a neighbor-hash setting
if (process.env.PEXTRA) MATCH.pitchExtra = Number(process.env.PEXTRA);
if (process.env.RIVAL) MATCH.rivalMargin = Number(process.env.RIVAL);
if (process.env.CANDM) MATCH.candMargin = Number(process.env.CANDM);
if (process.env.ALT) MATCH.altShare = Number(process.env.ALT);
if (process.env.ALTLOCK) MATCH.altLock = process.env.ALTLOCK === '1';
if (process.env.LATERIVAL) MATCH.lateRival = Number(process.env.LATERIVAL);
if (process.env.ANYEARLIER) MATCH.anyEarlier = process.env.ANYEARLIER === '1';
if (process.env.LATESTRICT) MATCH.lateStrict = process.env.LATESTRICT === '1';
if (process.env.NCOARSE) MATCH.neighborCoarse = process.env.NCOARSE === '1';
const vault = new VaultIndex();
vault.attach(new CatalogIndex(bin));
const RULES = ['plain', 'strict', 'judge', 'judge+'] as const;
for (const [ci, c] of CONDS.entries()) {
  if (process.env.ONLY && !c.name.startsWith(process.env.ONLY)) continue; // run one condition only
  const tally = Object.fromEntries(RULES.map((r) => [r, { found: 0, wrong: 0, fp: 0, at: 0, notes: [] as string[] }]));
  let inN = 0, outN = 0, ms = 0, tries = 0, longIn = 0, longOut = 0; // long: listened past 12 s
  for (const [k, clip] of clips.entries()) {
    const x = to8k(c.fx(clip.x, 100 * k + ci), SR);
    const got: Record<string, { id: number; t: number } | null> = { plain: null, strict: null, judge: null, 'judge+': null };
    const judge = new Judge();
    for (const t of TRIES) {
      const start = Math.max(0, t - SCAN);
      const pk = await analyze(x.subarray(start * 8000, t * 8000), undefined, FP.queryPerSecond);
      const t0 = performance.now();
      const m = vault.identify(pk);
      ms += performance.now() - t0;
      tries++;
      if (!got.plain && m.cand !== null) got.plain = { id: m.cand, t };
      if (!got.strict && m.id !== null) got.strict = { id: m.id, t };
      const j = judge.next(m, start);
      if (!got.judge && j !== null) got.judge = { id: j, t };
      if (got.plain && got.strict && got.judge) break;
    }
    got['judge+'] = got.judge;
    if (!got['judge+'] && judge.promising) { if (clip.inside) longIn++; else longOut++; }
    for (const t of EXTRA) {
      if (got['judge+'] || (!judge.promising && !LONG)) break;
      judge.extend();
      const start = Math.max(0, t - EXTRA_WIN);
      const pk = await analyze(x.subarray(start * 8000, t * 8000), undefined, FP.queryPerSecond);
      const lm = vault.identify(pk);
      const j = judge.next(lm, start);
      if (process.env.DEBUG_LATE) console.log(`    late ${clip.inside ? 'in ' : 'out'} ${name.get(clip.id)} ${t} s: id ${name.get(lm.id ?? -1) ?? '-'} cand ${name.get(lm.cand ?? -1) ?? '-'} lead ${name.get(lm.lead ?? -1) ?? '-'} ${lm.score}/${lm.next} at ${lm.at.toFixed(1)} -> ${j === null ? '-' : name.get(j)}`);
      if (j !== null) got['judge+'] = { id: j, t };
    }
    if (clip.inside) inN++; else outN++;
    for (const r of RULES) {
      const g = got[r];
      if (!g) continue;
      const T = tally[r];
      if (!clip.inside) { T.fp++; T.notes.push(`    ${r} false match: ${name.get(clip.id)} -> ${name.get(g.id)}`); }
      else if (g.id === clip.id) { T.found++; T.at += g.t; }
      else { T.wrong++; T.notes.push(`    ${r} wrong: ${name.get(clip.id)} -> ${name.get(g.id)}`); }
    }
  }
  console.log(`=== ${c.name} (${(ms / tries).toFixed(0)} ms per try; judge+ listened past 12 s on ${longIn}/${inN} tracks in the index, ${longOut}/${outN} left out)`);
  for (const r of RULES) {
    const T = tally[r];
    console.log(`  ${r.padEnd(7)} found ${T.found}/${inN} (${Math.round((100 * T.found) / inN)}%, after ${(T.at / Math.max(1, T.found)).toFixed(1)} s on average), wrong ${T.wrong} | left out matched ${T.fp}/${outN}`);
    for (const n of T.notes) console.log(n);
  }
}
console.log(`(min score ${MATCH.minScore}, margin ${MATCH.margin}x; strict: +${MATCH.catalogExtra} and ${MATCH.catalogMargin}x; scans keep ${FP.queryPerSecond} peaks/s and ${FP.queryFan} pairs per peak)`);
