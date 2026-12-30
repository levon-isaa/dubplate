import { FP, SECONDS_PER_FRAME, landmarks, scaledLandmarks } from './fingerprint';

// Matching: hash -> every (track, time) where that hash occurs, in one or more indexes (sources).
// A query matches a track when many of its hashes agree on one time offset into that track.
// The vault index below holds the demo tracks and this phone's uploads; a read-only catalog index
// (catalog.ts, a label's released tracks) can be attached to it, and one query searches both.

export const MATCH = {
  minScore: 12, // hashes that must line up
  margin: 3, // and the best track must beat the next one by this much
  pitchExtra: 4, // a match found at another pitch needs this many more, since more pitches were tried
  pitchStep: 0.0025, // pitch steps tried, as a fraction
  pitchMax: 0.08, // up to +/-8%, the range of a CDJ pitch fader
  pitchRefine: 3, // 0: try every step. n: try every other step, then the steps next to the n best
  // Key lock (Master Tempo) on: the tempo changes up to +/-8% but the pitch stays, so only time is scaled. A match
  // is far less sensitive to time than to frequency, so the steps can be wider: every 2% first, then 1% either side
  // of the 2 best, then 0.5% either side of the best. About 13 queries.
  tempoStep: 0.005, // the finest step
  tempoCoarse: 0.02, // the first steps tried
  tempoMax: 0.08, // 0: no key-lock search
  tempoRefine: 2, // the first refinement tries either side of this many of the best
  catalogExtra: 13, // a match in a released catalog (catalog.ts) needs this many more hashes
  catalogMargin: 3.5, // and must beat the next track by this much
  // How sure a match in a released catalog is (Match.trust), from several clues at once instead of a fixed score and
  // margin (Dec 30 2026): scripts/trust-fit.py learned the weights from thousands of test scans, most of them with the
  // scan's own track left out of the index. trustMin: sure enough to say it is this track. trustKeep: worth listening
  // on past 16 s. trustScore: with fewer aligned hashes than this, no trust at all.
  trustMin: 3,
  trustKeep: -2,
  trustScore: 9,
  // Pitch and key-lock searches also make the neighbor hash where undoing the speed lands a peak within this much
  // of halfway between two frames or bins (scaledLandmarks). At another speed the clip's bins and frames do not line
  // up with the track's, and rounding loses about half of a pitched track's hashes otherwise. More than 0.1 also
  // matches near-copies (mixes of the same loops, a remix) more easily at a pitch than at the original speed. 0: off.
  neighborTol: 0.1,
  // true: every pitch tried gets the neighbor hashes. false: only the finer steps around the best pitches, and the
  // best of the first steps tried again (most of the gain for less time).
  neighborCoarse: false,
};

// The weights of the clues in Match.trust (VaultIndex.weigh). A track that leads by a lot (margin), with rare hashes (rarity) spread over
// many seconds and frequencies, is right even at a low score. The score itself counts against it: in a loud room every
// track scores low, but a high score with a small lead means clear audio that shares a sound with another track.
// In order: 1, score, margin, rarity, seconds, tones, bands, top, lock, speed, time (as made in weigh).
const TRUST = [-9.45, -4.12, 5.31, 4.79, 2.04, 1.61, 1.23, -2.11, -0.75, -2.46, -0.95];

export type Match = {
  id: number | null;
  cand: number | null; // the best track if it passes the plain rules (MATCH.minScore, MATCH.margin), even where
  // its index asks for more (a released catalog)
  lead: number | null; // the best track, whatever its score
  speed: number; // 1 = original pitch, 1.04 = played 4% fast
  lock?: boolean; // played with key lock: speed is the tempo, the pitch is the original
  score: number; // aligned hashes for the best track
  next: number; // the same for the runner-up
  at: number; // seconds into the track where the clip starts
  rival?: number; // the best score of any other track at any pitch or tempo tried (identify)
  trust?: number; // how sure this is that the best track is right (MATCH.trustMin)
  clues?: number[]; // what trust is made of (VaultIndex.weigh), for scripts/trust-data.ts
  released?: boolean; // the best track is in an attached source, such as a released catalog
};

// Which of two matches to keep: a match beats a candidate beats nothing, then the higher score.
const rank = (m: Match) => (m.id !== null ? 2 : m.cand !== null ? 1 : 0);
const better = (m: Match, b: Match) => rank(m) > rank(b) || (rank(m) === rank(b) && m.score > b.score);

// A vote is one number: slot * SPAN + (offset + PAD), where slot numbers the tracks of all sources together and
// offset is (time in the track - time in the clip), in frames.
export const SPAN = 1 << 18;
export const PAD = 4096; // clips up to about 2 minutes
const MAX_SLOTS = Math.floor(0xffffffff / SPAN); // 16383

// A growing list of votes. The phone runs JavaScript without a JIT (Hermes), so the hot loops below write into
// typed arrays directly instead of calling a method per vote.
export class Votes {
  a = new Uint32Array(4096);
  n = 0;
  // Makes room for k more votes.
  reserve(k: number) {
    if (this.n + k <= this.a.length) return;
    let len = this.a.length * 2;
    while (len < this.n + k) len *= 2;
    const b = new Uint32Array(len);
    b.set(this.a.subarray(0, this.n));
    this.a = b;
  }
}

// A clip's hashes as one sorted list of keys, hash * QT + clip time (in frames), so the times of one hash sit
// together. Clip times are below QT (about 32 s): the app matches up to 24 s at a time.
export const QBITS = 10;
export const QT = 1 << QBITS;
export function queryKeys(lm: Uint32Array): Uint32Array {
  const keys = new Uint32Array(lm.length >> 1);
  let n = 0;
  for (let i = 0; i < lm.length; i += 2) {
    const t = lm[i + 1];
    if (t < QT) keys[n++] = lm[i] * QT + t;
  }
  return keys.subarray(0, n).sort();
}

// Each distinct hash in a clip votes once per (track, offset), give or take two frames (voteHash). A sound that
// repeats on every beat, like a kick, makes the same hash again and again; without this it could line up with any
// track at the same tempo.
export interface Source {
  readonly slots: number;
  readonly extraScore?: number; // a match here needs this many more hashes than MATCH.minScore
  readonly margin?: number; // and this margin instead of MATCH.margin
  idOf(slot: number): number;
  // Adds the votes for a clip (queryKeys). base is this source's first slot number.
  vote(keys: Uint32Array, out: Votes, base: number): void;
}

const T = 131072; // 2^17 frames, about 70 minutes: the longest upload

// Adds the votes of one hash, found at n places (slot, time) in a source, for its clip times keys[a..b).
// A hash that repeats in the clip and in a track (a sound on every beat) votes once per repeat, at offsets that
// differ by the gap between the clip's beats and the track's. Where those land within a frame or two of each
// other, the scoring below (which lets an offset wobble by one frame) would count the one hash two or three times,
// and a beat that lines up with another track at some pitch could pass for a match. So votes of one hash closer
// than DEDUP frames are kept once.
const DEDUP = 3;
const tmp = new Votes();
export function voteHash(keys: Uint32Array, a: number, b: number, slots: ArrayLike<number>, times: ArrayLike<number>, n: number, base: number, out: Votes) {
  if (b - a === 1) {
    const tq = (keys[a] & (QT - 1)) - PAD;
    out.reserve(n);
    const arr = out.a;
    let o = out.n;
    for (let i = 0; i < n; i++) {
      const off = times[i] - tq;
      if (off >= 0) arr[o++] = (base + slots[i]) * SPAN + off;
    }
    out.n = o;
    return;
  }
  tmp.n = 0;
  tmp.reserve((b - a) * n);
  const ta = tmp.a;
  let o = 0;
  for (let k = a; k < b; k++) {
    const tq = (keys[k] & (QT - 1)) - PAD;
    for (let i = 0; i < n; i++) {
      const off = times[i] - tq;
      if (off >= 0 && off < SPAN) ta[o++] = (base + slots[i]) * SPAN + off;
    }
  }
  const v = ta.subarray(0, o).sort();
  out.reserve(o);
  const arr = out.a;
  let m = out.n, last = -DEDUP;
  for (let i = 0; i < o; i++) if (v[i] - last >= DEDUP) { arr[m++] = v[i]; last = v[i]; }
  out.n = m;
}

export class VaultIndex implements Source {
  private map = new Map<number, number[]>(); // hash -> slot * T + time
  private seen = new Uint8Array(1 << 19); // one bit per 22-bit hash: is it in the map? Most are not.
  private slotIds: number[] = []; // slot -> track id
  private prints = new Map<number, Uint32Array>();
  private extra: Source[] = [];

  has(id: number) {
    return this.prints.has(id);
  }

  get size() {
    return this.prints.size;
  }

  get slots() {
    return this.slotIds.length;
  }

  idOf(slot: number) {
    return this.slotIds[slot];
  }

  ids() {
    return [...this.prints.keys()];
  }

  // Searches another index too, such as a label's released catalog.
  attach(src: Source) {
    if (!this.extra.includes(src)) this.extra.push(src);
  }

  add(id: number, print: Uint32Array) {
    if (this.prints.has(id)) this.remove(id);
    this.prints.set(id, print);
    const slot = this.slotIds.length;
    this.slotIds.push(id);
    for (let i = 0; i < print.length; i += 2) {
      const h = print[i];
      const v = slot * T + (print[i + 1] % T);
      const list = this.map.get(h);
      if (list) list.push(v);
      else { this.map.set(h, [v]); this.seen[h >>> 3] |= 1 << (h & 7); }
    }
  }

  remove(id: number) {
    if (!this.prints.delete(id)) return;
    const keep = [...this.prints];
    this.map.clear();
    this.seen.fill(0);
    this.slotIds = [];
    this.prints.clear();
    for (const [k, p] of keep) this.add(k, p);
  }

  private sl: number[] = [];
  private tl: number[] = [];
  vote(keys: Uint32Array, out: Votes, base: number) {
    const sl = this.sl, tl = this.tl, seen = this.seen;
    for (let a = 0; a < keys.length; ) {
      const h = keys[a] >>> QBITS;
      let b = a + 1;
      while (b < keys.length && keys[b] >>> QBITS === h) b++;
      if (seen[h >>> 3] & (1 << (h & 7))) {
        const list = this.map.get(h)!;
        for (let j = 0; j < list.length; j++) {
          sl[j] = Math.floor(list[j] / T);
          tl[j] = list[j] % T;
        }
        voteHash(keys, a, b, sl, tl, list.length, base, out);
      }
      a = b;
    }
  }

  // Finds the track a clip comes from, from the clip's peaks. Tries the original pitch first, then pitches
  // nearby, as a DJ may have the track pitched up or down: with key lock off (speed and pitch change together),
  // then with key lock on (only the tempo changes). all: false searches this vault only.
  identify(pk: Int32Array, pitch = true, all = true): Match {
    const m = this.search(pk, pitch, all);
    if (all) this.weigh(pk, m);
    return m;
  }

  private search(pk: Int32Array, pitch: boolean, all: boolean): Match {
    const fan = FP.queryFan;
    const plain = this.query(landmarks(pk, fan), MATCH.minScore, all);
    plain.rival = plain.next;
    if (plain.cand !== null || !pitch) return plain;
    const tried: Match[] = [plain];
    const done = (r: Match) => {
      r.rival = 0;
      for (const t of tried) if (t !== r) r.rival = Math.max(r.rival, t.lead !== r.lead ? t.score : t.next);
      r.rival = Math.max(r.rival, r.next);
      return r;
    };
    const min = MATCH.minScore + MATCH.pitchExtra;
    const { pitchStep, pitchRefine, tempoStep, tempoCoarse, tempoRefine } = MATCH;
    const tol = (fine: boolean) => (fine || MATCH.neighborCoarse ? MATCH.neighborTol : 0);
    const best = this.sweep(plain, pitchStep, pitchRefine ? 2 * pitchStep : pitchStep, MATCH.pitchMax, pitchRefine, (speed, fine) => {
      const m = this.query(scaledLandmarks(pk, speed, false, fan, tol(fine)), min, all);
      m.speed = speed;
      tried.push(m);
      return m;
    });
    if (best.id !== null || !MATCH.tempoMax) return done(best);
    const lock = this.sweep(plain, tempoStep, tempoCoarse, MATCH.tempoMax, tempoRefine, (tempo, fine) => {
      const m = this.query(scaledLandmarks(pk, tempo, true, fan, tol(fine)), min, all);
      m.speed = tempo;
      m.lock = true;
      tried.push(m);
      return m;
    });
    return done(better(lock, best) ? lock : best);
  }

  // Tries scale factors 1 +/- k * step up to max and returns the best match, plain (factor 1) included. A track a
  // little off its factor still scores, a little lower, so it first tries every coarse step, then halves the
  // step down to step: either side of the n best (refine) at the first level, either side of the best after that.
  // at(f, fine): fine is true for the steps after the first ones. When the first steps were made with fewer hashes
  // (MATCH.neighborCoarse false), the best of them are tried again with all of them.
  private sweep(plain: Match, step: number, coarse: number, max: number, refine: number, at: (f: number, fine: boolean) => Match): Match {
    const tried: Match[] = [plain];
    for (let k = 1; k * coarse <= max + 1e-9; k++) for (const sign of [1, -1]) tried.push(at(1 + sign * k * coarse, false));
    tried.sort((a, b) => (better(a, b) ? -1 : better(b, a) ? 1 : 0));
    let around = tried.slice(0, refine);
    if (!MATCH.neighborCoarse && MATCH.neighborTol > 0) around = around.map((m) => (m.speed === 1 ? m : at(m.speed, true)));
    let best = around.reduce((b, m) => (better(m, b) ? m : b), tried[0]);
    for (let gap = coarse / 2; gap > step - 1e-9 && around.length; gap /= 2) {
      for (const m of around) {
        for (const f of [m.speed - gap, m.speed + gap]) {
          if (Math.abs(f - 1) > max + 1e-9) continue;
          const r = at(f, true);
          if (better(r, best)) best = r;
        }
      }
      around = [best];
    }
    return best;
  }

  // Sets m.trust: scores the clip again at the match's speed, each hash counting more the fewer places it has, and
  // looks at which hashes line up with the best track.
  private weigh(pk: Int32Array, m: Match) {
    if (m.lead === null) return;
    m.released = !this.prints.has(m.lead);
    if (m.score < MATCH.trustScore) return;
    const sources: Source[] = [this, ...this.extra];
    let lead = -1, out = -1; // slots of the best track, and of the one left out (tests)
    for (let q = 0, base = 0; q < sources.length; base += sources[q++].slots) {
      for (let z = 0; z < sources[q].slots; z++) {
        const id = sources[q].idOf(z);
        if (id === m.lead && lead < 0) lead = base + z;
        else if (id === this.without) out = base + z;
      }
    }
    const tol = m.speed === 1 && !m.lock ? 0 : MATCH.neighborTol;
    const keys = queryKeys(scaledLandmarks(pk, m.speed, !!m.lock, FP.queryFan, tol));
    const one = this.votes;
    const weight: number[] = [], first: number[] = []; // per distinct hash: its weight, its first key
    let n = 0;
    for (let a = 0; a < keys.length; ) {
      const h = keys[a] >>> QBITS;
      let b = a + 1;
      while (b < keys.length && keys[b] >>> QBITS === h) b++;
      one.n = 0;
      for (let q = 0, base = 0; q < sources.length; base += sources[q++].slots) sources[q].vote(keys.subarray(a, b), one, base);
      if (n + one.n > this.packed.length) { const g = new Float64Array(2 * (n + one.n)); g.set(this.packed.subarray(0, n)); this.packed = g; }
      // The hash's number rides along in the low 16 bits (a scan has far fewer distinct hashes).
      for (let i = 0; i < one.n; i++) this.packed[n++] = one.a[i] * 65536 + weight.length;
      weight.push(Math.log(83000 / Math.max(1, one.n / (b - a))) / 7);
      first.push(a);
      a = b;
    }
    const v = this.packed.subarray(0, n).sort();
    const off = Math.round(m.at / SECONDS_PER_FRAME);
    let lo = 0, sum = 0, W = 0, next = 0, hits = 0;
    const secs = new Set<number>(), bands = new Set<number>(), tones = new Map<number, number>();
    for (let i = 0; i < n; i++) {
      const vote = Math.floor(v[i] / 65536), hash = v[i] % 65536;
      const slot = Math.floor(vote / SPAN);
      sum += weight[hash];
      while (Math.floor(v[lo] / 65536) < vote - 2) sum -= weight[v[lo++] % 65536];
      if (Math.floor(v[lo] / 65536 / SPAN) !== slot) continue;
      if (slot !== lead) { if (sum > next && slot !== out) next = sum; continue; }
      if (sum > W) W = sum;
      if (Math.abs((vote % SPAN) - PAD - off) > 1) continue;
      hits++;
      const key = keys[first[hash]], f1 = key >>> (QBITS + 13);
      secs.add(Math.floor(((key & (QT - 1)) * SECONDS_PER_FRAME) / m.speed));
      bands.add(f1 >> 5);
      tones.set(f1, (tones.get(f1) ?? 0) + 1);
    }
    const len = pk.length ? (pk[pk.length - 2] * SECONDS_PER_FRAME) : 0;
    let top = 0;
    for (const c of tones.values()) if (c > top) top = c;
    m.clues = [
      1,
      Math.log(m.score / 10), // score
      Math.log(m.score / Math.max(m.rival ?? 0, m.next, 2)), // margin over every other track, at any pitch tried
      Math.log((W + 1) / (next + 1)), // rarity: the same margin with rare hashes counting more
      Math.log(secs.size + 1), // seconds of the scan with a hash that lines up
      Math.log(tones.size + 1), // different frequencies among them
      bands.size / 5, // and how widely those are spread
      top / Math.max(1, hits), // the share of the most common one: a single repeating sound
      m.lock ? 1 : 0,
      Math.abs(m.speed - 1) * 10,
      len / 12, // more time, more chances to line up by luck
    ];
    m.trust = m.clues.reduce((sum, c, i) => sum + c * TRUST[i], 0);
  }
  private packed = new Float64Array(1 << 17);

  // Scores every track in this vault and the attached sources for a clip, and picks the best, or none.
  private votes = new Votes();
  without: number | null = null; // tests only: leaves this track out of every search
  query(q: Uint32Array, min = MATCH.minScore, all = true): Match {
    const keys = queryKeys(q);
    const sources: Source[] = all ? [this, ...this.extra] : [this];
    const bases: number[] = [];
    let base = 0;
    const out = this.votes;
    out.n = 0;
    for (const src of sources) {
      bases.push(base);
      src.vote(keys, out, base);
      base += src.slots;
      if (base > MAX_SLOTS) throw new Error('Too many tracks to match against');
    }

    // Count equal votes. Best offset per track, letting the offset wobble by one frame.
    const v = out.a.subarray(0, out.n).sort();
    let skip = -1;
    if (this.without !== null) for (let q = 0; q < sources.length; q++) for (let z = 0; z < sources[q].slots; z++) if (sources[q].idOf(z) === this.without) skip = bases[q] + z;
    let bestSlot = -1, bestScore = 0, bestOff = 0, next = 0;
    const slotBest = new Int32Array(base); // best score so far per track
    let i = 0;
    let pk = -2, pc = 0; // previous distinct vote and its count
    while (i < v.length) {
      const k = v[i];
      let c = 0;
      while (i < v.length && v[i] === k) { c++; i++; }
      const nk = i < v.length ? v[i] : -2;
      let nc = 0;
      if (nk === k + 1) for (let j = i; j < v.length && v[j] === nk; j++) nc++;
      const s = c + (pk === k - 1 ? pc : 0) + nc;
      const slot = Math.floor(k / SPAN);
      if (s > slotBest[slot] && slot !== skip) {
        slotBest[slot] = s;
        if (s > bestScore) {
          if (slot !== bestSlot) next = Math.max(next, bestScore);
          bestSlot = slot;
          bestScore = s;
          bestOff = (k % SPAN) - PAD;
        } else if (slot !== bestSlot && s > next) next = s;
      }
      pk = k;
      pc = c;
    }
    if (bestSlot < 0) return { id: null, cand: null, lead: null, speed: 1, score: 0, next: 0, at: 0 };
    let si = sources.length - 1;
    while (bases[si] > bestSlot) si--;
    const src = sources[si];
    const id = src.idOf(bestSlot - bases[si]);
    const fair = bestScore >= min && bestScore >= MATCH.margin * Math.max(next, 2);
    const ok = fair && bestScore >= min + (src.extraScore ?? 0) && bestScore >= (src.margin ?? MATCH.margin) * Math.max(next, 2);
    return {
      id: ok ? id : null,
      cand: fair ? id : null,
      lead: id,
      speed: 1,
      score: bestScore,
      next,
      at: Math.max(0, bestOff * SECONDS_PER_FRAME),
    };
  }
}

// Fingerprints are stored as plain bytes.
export const printToBytes = (p: Uint32Array) => new Uint8Array(p.buffer.slice(p.byteOffset, p.byteOffset + p.byteLength));
export const bytesToPrint = (b: Uint8Array) => new Uint32Array(b.buffer.slice(b.byteOffset, b.byteOffset + (b.byteLength & ~3)));

// Decides at each try of a scan whether it is a match: by trust (MATCH.trustMin), or for this phone's own vault
// (uploads) also by the plain rules (Match.id).
export class Judge {
  private keep = false;

  // True when listening longer may still find the track: the last try was not sure, but not hopeless either. A track
  // heard faintly, in a room or a club, often gets there only after 16 to 24 s.
  get promising() { return this.keep; }

  next(m: Match): number | null {
    const trust = m.trust ?? -Infinity;
    this.keep = trust >= MATCH.trustKeep;
    if (m.id !== null && !m.released) return m.id;
    return trust >= MATCH.trustMin ? m.lead : null;
  }
}
