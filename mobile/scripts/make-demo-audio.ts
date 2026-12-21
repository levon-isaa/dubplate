// Makes the demo tracks: WAV files in demo-audio/ to play from a laptop or speaker for a test scan,
// and src/engine/demoPrints.ts, the fingerprints of the vault's demo tracks that ship with the app.
// Also checks that no demo track is mistaken for another.
// Run from mobile/: node --import ./scripts/ts-hook.mjs scripts/make-demo-audio.ts

import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { synth, wav16 } from '../src/engine/synth';
import { Downsampler } from '../src/engine/decode';
import { FP, analyze, fingerprint } from '../src/engine/fingerprint';
import { VaultIndex, printToBytes } from '../src/engine/matcher';
import { DEMO_RECIPES, DEMO_FILES, UNKNOWN_RECIPE, UNKNOWN_FILE, demoRecipe } from '../src/engine/demos';
import { fromBase64 } from '../src/engine/b64';

const SR = 22050;
const to8k = (x: Float32Array) => { const d = new Downsampler(SR); const a = d.push(x), b = d.end(); const o = new Float32Array(a.length + b.length); o.set(a); o.set(b, a.length); return o; };

mkdirSync('demo-audio', { recursive: true });
const vault = new VaultIndex();
const lines: string[] = [];
const audio = new Map<number, Float32Array>();
for (const [id, r] of Object.entries(DEMO_RECIPES)) {
  const x = synth(r, SR);
  audio.set(Number(id), x);
  writeFileSync(join('demo-audio', DEMO_FILES[Number(id)]), wav16(x, SR));
  const p = await fingerprint(to8k(x));
  vault.add(Number(id), p);
  const b64 = Buffer.from(printToBytes(p)).toString('base64');
  if (fromBase64(b64).length !== p.byteLength) throw new Error('base64 round trip failed');
  lines.push(`  ${id}: '${b64}',`);
  console.log(`track ${id}: ${DEMO_FILES[Number(id)]}, ${p.length / 2} hashes`);
}
const unknown = synth(UNKNOWN_RECIPE, SR);
writeFileSync(join('demo-audio', UNKNOWN_FILE), wav16(unknown, SR));

writeFileSync('src/engine/demoPrints.ts',
  '// Made by scripts/make-demo-audio.ts from the recipes in demos.ts. Do not edit.\n' +
  '// Fingerprints of the demo tracks in the vault, as base64 [hash, time, hash, time, ...] Uint32 pairs.\n' +
  `export const DEMO_PRINTS: Record<number, string> = {\n${lines.join('\n')}\n};\n`);

// Every 8 s clip of a demo track must find that track; clips of the unknown ID and of demo uploads must find nothing.
let bad = 0;
const check = async (name: string, x: Float32Array, want: number | null) => {
  const y = to8k(x);
  let ok = 0, n = 0;
  for (let s = 0; s + 8 <= 60; s += 4) {
    const m = vault.identify(await analyze(y.subarray(s * 8000, (s + 8) * 8000), undefined, FP.queryPerSecond));
    n++;
    if (m.id === want) ok++;
    else if (m.id !== null) { bad++; console.log(`  WRONG: ${name} at ${s} s matched ${m.id} (score ${m.score})`); }
  }
  console.log(`${name}: ${ok}/${n} clips ${want === null ? 'matched nothing, as they should' : 'found it'}`);
  if (want !== null && ok < n - 1) bad++;
};
for (const [id, x] of audio) await check(`track ${id}`, x, id);
await check('unknown ID', unknown, null);
for (let n = 0; n < 4; n++) await check(`demo upload ${n + 1}`, synth(demoRecipe(n), SR), null);
console.log(bad ? `${bad} problems` : `ok. WAV files are in demo-audio/`);
process.exit(bad ? 1 : 0);
