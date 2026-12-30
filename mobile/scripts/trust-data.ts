// Step 2 of learning the match rule: scans the clips of trust-clips.ts like the app does, once with the clip's own track
// in the index and once without it (then any match is false), and writes every try with its clues as JSON lines.
// DIR=<seed, or seed + i for intros> COND=<condition> SHARD=k/n LAB=<folder> trust-data.ts <out.jsonl>
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { FP, analyze } from '../src/engine/fingerprint';
import { VaultIndex } from '../src/engine/matcher';
import { CatalogIndex, buildCatalog, catalogPrints } from '../src/engine/catalog';

const LAB = process.env.LAB!, DIR = process.env.DIR!, cond = process.env.COND!;
const [sh, nsh] = (process.env.SHARD ?? '0/1').split('/').map(Number);
const leftOut = new Set<number>(JSON.parse(readFileSync(join(LAB, DIR.replace('i', ''), 'out.json'), 'utf8')));
const vault = new VaultIndex();
vault.attach(new CatalogIndex(buildCatalog(catalogPrints(new Uint8Array(readFileSync('assets/catalog/deathbell.bin'))).filter((p) => !leftOut.has(p.id)))));
const lines: string[] = [];
const clips = readdirSync(join(LAB, DIR)).filter((f) => f.startsWith(cond + '-') && f.endsWith('.json')).map((f) => Number(f.slice(cond.length + 1, -5))).sort((a, b) => a - b);
for (const k of clips.filter((n) => n % nsh === sh)) {
  const p = join(LAB, DIR, `${cond}-${k}`);
  const c = JSON.parse(readFileSync(p + '.json', 'utf8'));
  const b = readFileSync(p + '.f32');
  const x = new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength));
  const tries: [number, Int32Array][] = [];
  for (let t = 4; t <= 24; t += 2) tries.push([t, await analyze(x.subarray(0, t * 8000), undefined, FP.queryPerSecond)]);
  for (const side of c.inside ? ['in', 'out'] : ['out']) {
    vault.without = side === 'out' && c.inside ? c.id : null;
    const tr = [];
    for (const [t, pk] of tries) {
      const m = vault.identify(pk);
      tr.push({ t, lead: m.lead, clues: m.clues?.map((v) => Math.round(v * 1000) / 1000) });
      if (side === 'in' && m.score >= 60 && m.score >= 5 * Math.max(m.rival ?? 0, m.next, 2)) break; // any rule takes it
    }
    lines.push(JSON.stringify({ cond, dir: DIR, k, side, own: c.id, tr }));
  }
}
writeFileSync(process.argv[2], lines.join('\n') + '\n');
