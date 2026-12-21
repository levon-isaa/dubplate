// Our engine with the key-lock search (Dec 2026) on the bake-off clips. The same run as ours.ts, which made the
// baseline results/ours.json with the engine before the key-lock search: this copy writes
// results/ours-keylock.json, so the baseline stays.
// Run from mobile/: node --import ./scripts/ts-hook.mjs ../bakeoff/scripts/ours-keylock.ts

import { readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { FP, analyze } from '../../mobile/src/engine/fingerprint';
import { Judge, VaultIndex } from '../../mobile/src/engine/matcher';
import { CatalogIndex, buildCatalog, catalogPrints } from '../../mobile/src/engine/catalog';
import { decodeBytes, to8k } from '../../mobile/scripts/club';

const ROOT = resolve(import.meta.dirname, '..', '..');
const B = join(ROOT, 'bakeoff');
const { refs } = JSON.parse(readFileSync(join(B, 'refs.json'), 'utf8')) as { refs: { id: number }[] };
const keep = new Set(refs.map((r) => r.id));
const prints = catalogPrints(new Uint8Array(readFileSync(join(ROOT, 'mobile/assets/catalog/deathbell.bin'))));
const vault = new VaultIndex();
vault.attach(new CatalogIndex(buildCatalog(prints.filter((p) => keep.has(p.id)))));
const man = JSON.parse(readFileSync(join(B, 'clips/manifest.json'), 'utf8')) as { clips: { file: string }[] };

const res: Record<string, { id: number; t: number; score: number } | null> = {};
let ms = 0;
for (const [k, c] of man.clips.entries()) {
  const { info, x } = await decodeBytes(new Uint8Array(readFileSync(join(B, 'clips', c.file))), false);
  const y = to8k(x, info.rate);
  const judge = new Judge();
  let got: (typeof res)[string] = null;
  for (const t of [4, 6, 8, 10, 12]) {
    const start = Math.max(0, t - 12);
    const pk = await analyze(y.subarray(start * 8000, t * 8000), undefined, FP.queryPerSecond);
    const t0 = performance.now();
    const m = vault.identify(pk);
    ms += performance.now() - t0;
    const id = judge.next(m, start);
    if (id !== null) { got = { id, t, score: m.score }; break; }
  }
  res[c.file] = got;
  if (k % 20 === 19) process.stdout.write(`\r${k + 1} clips`);
}
writeFileSync(join(B, 'results/ours-keylock.json'), JSON.stringify(res, null, 1));
console.log(`\nours-keylock: ${man.clips.length} clips, ${(ms / man.clips.length).toFixed(0)} ms of search per clip`);
