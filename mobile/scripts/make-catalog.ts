// Builds the released catalog that ships with the app, from the label's released audio in ../catalog-audio
// (one folder per release and catalog.json, made by downloading the label's Bandcamp streams):
//   assets/catalog/deathbell.bin   the fingerprint index (engine/catalog.ts). No audio.
//   src/catalog/deathbell.json      releases and tracks: titles, artists, dates, cover ids, Bandcamp pages.
// Prints keep CATALOG_FAN pairs per peak (clips keep FP.fan), which costs little and saves a quarter of the size.
// A track released twice (on its EP and on a compilation) is kept once in the index: two copies would tie and
// neither could match. The other copy points to it (same).
// Run from mobile/: node --import ./scripts/ts-hook.mjs scripts/make-catalog.ts [--reuse]
//   --reuse takes the fingerprints from ../catalog-audio/prints.bin (written by the last full run) instead of
//   the audio, so titles, credits and duplicates are redone in seconds.

import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { landmarks, peaks, spectrogram } from '../src/engine/fingerprint';
import { CATALOG_FAN, CatalogIndex, buildCatalog, catalogPrints, reduceFan } from '../src/engine/catalog';
import { SPAN, Votes, queryKeys } from '../src/engine/matcher';
import { SR, decodeBytes, to8k } from './club';

const AUDIO = join('..', 'catalog-audio');
const BIN = 'assets/catalog/deathbell.bin';
// Every track's full fingerprint (FP.fan pairs per peak, duplicates too), kept next to the audio for --reuse.
const FULL = join(AUDIO, 'prints.bin');
const REUSE = process.argv.includes('--reuse');
const old = REUSE ? new Map(catalogPrints(new Uint8Array(readFileSync(FULL))).map((p) => [p.id, p.print])) : null;
const full: { id: number; print: Uint32Array }[] = [];

type InTrack = { id: number; num: number; title: string; artist: string | null; duration: number; file: string };
type InRelease = { slug: string; url: string; title: string; artist: string; date: string; art_id: number; tracks: InTrack[] };
const releases = JSON.parse(readFileSync(join(AUDIO, 'catalog.json'), 'utf8')) as InRelease[];

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const isoDate = (d: string) => {
  const m = /(\d{1,2}) (\w{3}) (\d{4})/.exec(d ?? '');
  return m ? `${m[3]}-${String(MONTHS.indexOf(m[2]) + 1).padStart(2, '0')}-${m[1].padStart(2, '0')}` : '';
};
// Compilations credit each track as "Artist - Title", with or without the artist field set too.
const VA = /^(various( artists)?|va|death bell( records)?)$/i;
// Spellings of one artist: "_förm" on some releases is Förm, the label owner's artist name.
const alias = (a: string) => a.split(/\s*,\s*/).map((x) => (/^_förm$/i.test(x) ? 'Förm' : x)).join(', ');
const ws = (x: string) => x.normalize('NFC').replace(/[\s\u2028\u2029]+/g, ' ').trim();
const plain = (x: string) => x.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[øØ]/g, 'o').toLowerCase().replace(/[^a-z0-9]+/g, '');
// "Type95 [DBRVA009]": the catalog number goes in its own field.
const CODE = /\s*\[([A-Z][A-Z ]*-?\s*\d+)\]\s*$/i;
function splitCode(x: string) {
  const m = CODE.exec(x);
  return m ? { t: ws(x.slice(0, m.index)) || m[1], c: m[1].replace(/\s+/g, '') } : { t: x, c: '' };
}
// "Wacky Kid - Prelude" by Wacky Kid is "Prelude" (some titles repeat the name twice). With several artists
// ("Tøtal, KamavoSian"), any one of them counts.
function dropArtist(title: string, artist: string) {
  const names = new Set([artist, ...artist.split(/\s*(?:,|&)\s*/)].map(plain));
  for (;;) {
    const m = /^(.+?)\s+[-–]\s+(.+)$/.exec(title);
    if (!m || !names.has(plain(m[1]))) return title;
    title = m[2].trim();
  }
}
function credit(r: InRelease, t: InTrack): { artist: string; title: string } {
  const title = splitCode(ws(t.title)).t;
  if (t.artist) return { artist: alias(ws(t.artist)), title: dropArtist(title, ws(t.artist)) };
  const m = /^(.+?)\s+[-–]\s+(.+)$/.exec(title);
  if (m && VA.test(ws(r.artist))) return { artist: alias(m[1].trim()), title: m[2].trim() };
  return { artist: alias(ws(r.artist)), title: dropArtist(title, ws(r.artist)) };
}
function releaseName(r: InRelease) {
  const { t, c } = splitCode(ws(r.title));
  return { t: dropArtist(dropArtist(t, ws(r.artist)), 'Various Artists'), c };
}

const outRel: { t: string; c?: string; a: string; d: string; u: string; art: number }[] = [];
const outTr: { id: number; r: number; n: number; t: string; a: string; s: number; same?: number }[] = [];
const prints: { id: number; print: Uint32Array }[] = [];
const tmp = mkdtempSync(join(tmpdir(), 'dubplate-make-'));
const seen = new Set<number>();
let seconds = 0, missing = 0, done = 0;
const total = releases.reduce((a, r) => a + r.tracks.length, 0);

releases.sort((a, b) => isoDate(b.date).localeCompare(isoDate(a.date)));
for (const r of releases) {
  const ri = outRel.length;
  const name = releaseName(r);
  outRel.push({ t: name.t, ...(name.c ? { c: name.c } : {}), a: alias(ws(r.artist)), d: isoDate(r.date), u: r.url.replace('https://deathbellrecords.bandcamp.com/', ''), art: r.art_id });
  for (const t of r.tracks) {
    done++;
    const file = join(AUDIO, t.file);
    if (!t.id || seen.has(t.id) || !(old ? old.has(t.id) : existsSync(file))) { missing++; continue; }
    seen.add(t.id);
    let print = old?.get(t.id);
    if (!print) {
      const wav = join(tmp, 'a.wav');
      execFileSync('/usr/bin/afconvert', ['-f', 'WAVE', '-d', `LEI16@${SR}`, '-c', '1', file, wav], { stdio: 'pipe' });
      const { x } = await decodeBytes(new Uint8Array(readFileSync(wav)), false);
      rmSync(wav);
      const { frames, s } = await spectrogram(to8k(x, SR));
      print = landmarks(peaks(s, frames));
    }
    full.push({ id: t.id, print });
    prints.push({ id: t.id, print: reduceFan(print, CATALOG_FAN) });
    seconds += t.duration;
    const c = credit(r, t);
    outTr.push({ id: t.id, r: ri, n: t.num, t: c.title, a: c.artist, s: Math.round(t.duration) });
    process.stdout.write(`\r${done}/${total} ${r.slug}`.padEnd(70));
  }
}
rmSync(tmp, { recursive: true, force: true });
if (!REUSE) writeFileSync(FULL, buildCatalog(full));

// Duplicates: look up three 8 s stretches of each track. Another track that scores at least 30% of the track's
// own score in two of them is the same recording.
const all = new CatalogIndex(buildCatalog(prints));
const W = 250; // frames, 8 s
function slotScores(q: Uint32Array) {
  const votes = new Votes();
  all.vote(queryKeys(q), votes, 0);
  const counts = new Map<number, number>();
  for (const v of votes.a.subarray(0, votes.n)) counts.set(v, (counts.get(v) ?? 0) + 1);
  const best = new Map<number, number>();
  for (const [k, c] of counts) {
    const sc = c + (counts.get(k - 1) ?? 0) + (counts.get(k + 1) ?? 0);
    const slot = Math.floor(k / SPAN);
    if (sc > (best.get(slot) ?? 0)) best.set(slot, sc);
  }
  return best;
}
const parent = prints.map((_, i) => i);
const root = (i: number): number => (parent[i] === i ? i : (parent[i] = root(parent[i])));
for (const [i, { print }] of prints.entries()) {
  let maxT = 0;
  for (let k = 1; k < print.length; k += 2) maxT = Math.max(maxT, print[k]);
  const hits = new Map<number, number>();
  for (const f of [0.25, 0.5, 0.75]) {
    const a = Math.floor(maxT * f);
    const q: number[] = [];
    for (let k = 0; k < print.length; k += 2) if (print[k + 1] >= a && print[k + 1] < a + W) q.push(print[k], print[k + 1] - a);
    const sc = slotScores(Uint32Array.from(q));
    const self = sc.get(i) ?? 0;
    for (const [j, v] of sc) if (j !== i && self > 0 && v >= 0.3 * self) hits.set(j, (hits.get(j) ?? 0) + 1);
  }
  for (const [j, n] of hits) if (n >= 2) parent[root(j)] = root(i);
  process.stdout.write(`\rduplicates: checked ${i + 1}/${prints.length}`);
}
// Keep the copy on the artist's own release (not a compilation), then the first released.
const relOf = new Map(outTr.map((t) => [t.id, outRel[t.r]]));
const rank = (i: number) => {
  const r = relOf.get(prints[i].id)!;
  return `${VA.test(r.a) ? 1 : 0}${r.d}`;
};
const keep = new Map<number, number>();
for (const i of prints.keys()) {
  const g = root(i);
  const k = keep.get(g);
  if (k === undefined || rank(i) < rank(k)) keep.set(g, i);
}
const dropped = new Set<number>();
for (const i of prints.keys()) {
  const k = keep.get(root(i))!;
  if (k === i) continue;
  dropped.add(i);
  const t = outTr.find((x) => x.id === prints[i].id)!;
  t.same = prints[k].id;
  console.log(`\nsame recording: ${t.a} - ${t.t} (${relOf.get(t.id)!.t}) is kept as ${prints[k].id} (${relOf.get(prints[k].id)!.t})`);
}

const bin = buildCatalog(prints.filter((_, i) => !dropped.has(i)));
mkdirSync('assets/catalog', { recursive: true });
mkdirSync('src/catalog', { recursive: true });
writeFileSync('assets/catalog/deathbell.bin', bin);
writeFileSync('src/catalog/deathbell.json', JSON.stringify({
  label: 'Death Bell Records',
  site: 'https://deathbellrecords.bandcamp.com/',
  built: new Date().toISOString().slice(0, 10),
  releases: outRel,
  tracks: outTr,
}));
const hashes = prints.filter((_, i) => !dropped.has(i)).reduce((a, p) => a + p.print.length / 2, 0);
console.log(`\n${outRel.length} releases, ${outTr.length} tracks (${missing} skipped), ${(seconds / 3600).toFixed(1)} hours`);
console.log(`index: ${(bin.byteLength / 1e6).toFixed(1)} MB, ${prints.length - dropped.size} prints, ${(hashes / seconds).toFixed(0)} hashes per second (fan ${CATALOG_FAN})`);
