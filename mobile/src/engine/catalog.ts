import { FP } from './fingerprint';
import { MATCH, QBITS, Votes, voteHash, type Source } from './matcher';

// A read-only fingerprint index for a label's released catalog. It is built on a computer from the released
// audio (scripts/make-catalog.ts) and ships with the app as one binary file; the audio never does.
//
// File layout, all little-endian 32-bit words:
//   magic 'DBC1', version 1, track count, posting count,
//   track ids (one word each),
//   bucket starts (BUCKETS + 1 words),
//   postings: [hash low bits (2) | slot (15) | time (15)], grouped by bucket (the hash's top 20 bits).
// A hash is 22 bits (fingerprint.ts), a time is a frame (32 ms), so a track can be up to 17 minutes long.

const MAGIC = 0x31434244; // 'DBC1'
const HASH_BITS = 22;
const LOW = 2; // hash bits kept in the posting
const BUCKETS = 1 << (HASH_BITS - LOW);
export const CAT_MAX_FRAMES = 1 << 15;
const MAX_TRACKS = 1 << 15;

export class CatalogIndex implements Source {
  readonly ids: Uint32Array;
  // A catalog match needs more: hundreds of tracks from one scene share sounds (samples, loops, presets),
  // and a released track named wrongly is worse than no match.
  readonly extraScore = MATCH.catalogExtra;
  readonly margin = MATCH.catalogMargin;
  private starts: Uint32Array;
  private posts: Uint32Array;

  constructor(bytes: Uint8Array) {
    if (bytes.byteOffset % 4) bytes = bytes.slice();
    const w = new Uint32Array(bytes.buffer, bytes.byteOffset, bytes.byteLength >> 2);
    if (w[0] !== MAGIC || w[1] !== 1) throw new Error('Not a catalog index');
    const n = w[2], np = w[3];
    let o = 4;
    this.ids = w.subarray(o, o + n); o += n;
    this.starts = w.subarray(o, o + BUCKETS + 1); o += BUCKETS + 1;
    this.posts = w.subarray(o, o + np);
    if (this.posts.length !== np) throw new Error('The catalog index is cut short');
  }

  get slots() {
    return this.ids.length;
  }

  idOf(slot: number) {
    return this.ids[slot];
  }

  get postings() {
    return this.posts.length;
  }

  private sl: number[] = [];
  private tl: number[] = [];
  vote(keys: Uint32Array, out: Votes, base: number) {
    const { starts, posts, sl, tl } = this;
    for (let a = 0; a < keys.length; ) {
      const h = keys[a] >>> QBITS;
      let e = a + 1;
      while (e < keys.length && keys[e] >>> QBITS === h) e++;
      const b = h >>> LOW;
      if (b < BUCKETS) {
        // A bucket is sorted, so this hash's postings (its low bits on top) sit together: find the first.
        const low = h & ((1 << LOW) - 1);
        const first = (low << 30) >>> 0;
        let lo = starts[b], hi = starts[b + 1];
        while (lo < hi) {
          const mid = (lo + hi) >>> 1;
          if (posts[mid] < first) lo = mid + 1;
          else hi = mid;
        }
        let n = 0;
        for (let i = lo, end = starts[b + 1]; i < end; i++) {
          const p = posts[i];
          if (p >>> 30 !== low) break;
          sl[n] = (p >>> 15) & 0x7fff;
          tl[n] = p & 0x7fff;
          n++;
        }
        if (n) voteHash(keys, a, e, sl, tl, n, base, out);
      }
      a = e;
    }
  }
}

// Hashes found more often than this in a catalog are left out of its index ("stop hashes", like stop words in
// a text search). A few very common sounds, like a steady tone or a kick, make them: they line up with every
// track, so they say little about which one is playing. In Death Bell's catalog they are 0.7% of a scan's
// hashes but brought in 43% of the votes, which the phone has to sort and count.
export const CATALOG_STOP = 400;

// Builds the index file from each track's fingerprint ([hash, time, ...] as fingerprint.ts makes it).
export function buildCatalog(tracks: { id: number; print: Uint32Array }[], stop = CATALOG_STOP): Uint8Array {
  if (tracks.length > MAX_TRACKS) throw new Error('Too many tracks for one catalog index');
  const per = new Uint32Array(1 << HASH_BITS); // postings per hash
  for (const { print } of tracks) {
    for (let i = 0; i < print.length; i += 2) if (print[i + 1] < CAT_MAX_FRAMES) per[print[i]]++;
  }
  const count = new Uint32Array(BUCKETS + 1);
  let np = 0;
  for (const { print } of tracks) {
    for (let i = 0; i < print.length; i += 2) {
      if (print[i + 1] >= CAT_MAX_FRAMES || per[print[i]] > stop) continue;
      count[(print[i] >>> LOW) + 1]++;
      np++;
    }
  }
  const starts = new Uint32Array(BUCKETS + 1);
  for (let b = 1; b <= BUCKETS; b++) starts[b] = starts[b - 1] + count[b];
  const posts = new Uint32Array(np);
  const fill = starts.slice(0, BUCKETS);
  tracks.forEach(({ print }, slot) => {
    for (let i = 0; i < print.length; i += 2) {
      const t = print[i + 1];
      const h = print[i];
      if (t >= CAT_MAX_FRAMES || per[h] > stop) continue;
      posts[fill[h >>> LOW]++] = (((h & ((1 << LOW) - 1)) << 30) | (slot << 15) | t) >>> 0;
    }
  });
  // Sort each bucket, so equal hashes sit together (vote() relies on it) and the file compresses well.
  for (let b = 0; b < BUCKETS; b++) if (starts[b + 1] - starts[b] > 1) posts.subarray(starts[b], starts[b + 1]).sort();
  const out = new Uint32Array(4 + tracks.length + BUCKETS + 1 + np);
  out.set([MAGIC, 1, tracks.length, np]);
  let o = 4;
  tracks.forEach(({ id }, i) => { out[o + i] = id; });
  o += tracks.length;
  out.set(starts, o); o += BUCKETS + 1;
  out.set(posts, o);
  return new Uint8Array(out.buffer);
}


// The fingerprints back out of an index file, per track (for the build scripts).
export function catalogPrints(bytes: Uint8Array): { id: number; print: Uint32Array }[] {
  const w = new Uint32Array(bytes.buffer, bytes.byteOffset, bytes.byteLength >> 2);
  const n = w[2];
  const ids = w.subarray(4, 4 + n);
  const starts = w.subarray(4 + n, 4 + n + BUCKETS + 1);
  const posts = w.subarray(4 + n + BUCKETS + 1);
  const lists: number[][] = Array.from({ length: n }, () => []);
  for (let b = 0; b < BUCKETS; b++) {
    for (let i = starts[b]; i < starts[b + 1]; i++) {
      const p = posts[i];
      lists[(p >>> 15) & 0x7fff].push(((b << LOW) | (p >>> 30)) >>> 0, p & 0x7fff);
    }
  }
  return lists.map((l, i) => ({ id: ids[i], print: Uint32Array.from(l) }));
}

// Keeps the first `fan` pairs of each peak, as if the print had been made with that fan. A peak's pairs go to
// the next peaks in time order, so the first ones are those with the smallest time gap (then frequency).
export function reduceFan(print: Uint32Array, fan: number): Uint32Array {
  const byPeak = new Map<number, number[]>(); // (time, frequency) -> hashes
  for (let i = 0; i < print.length; i += 2) {
    const h = print[i];
    const key = print[i + 1] * 1024 + (h >>> 13);
    const l = byPeak.get(key);
    if (l) l.push(h);
    else byPeak.set(key, [h]);
  }
  const dt = (h: number) => h & 63;
  const df = (h: number) => (h >>> 6) & 127;
  const out: number[] = [];
  for (const key of [...byPeak.keys()].sort((a, b) => a - b)) {
    const l = byPeak.get(key)!.sort((a, b) => dt(a) - dt(b) || df(a) - df(b));
    for (const h of l.slice(0, fan)) out.push(h, Math.floor(key / 1024));
  }
  return Uint32Array.from(out);
}

export const CATALOG_FAN = Math.min(4, FP.fan);
