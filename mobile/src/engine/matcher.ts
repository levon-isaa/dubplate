import { FP, SECONDS_PER_FRAME, landmarks, scaledLandmarks } from './fingerprint';

// Matching: hash -> every (track, time) where that hash occurs, in one or more indexes (sources).
// A query matches a track when many of its hashes agree on one time offset into that track.
// The vault index below holds the demo tracks and this phone's uploads; a read-only catalog index
// (catalog.ts, a label's released tracks) can be attached to it, and one query searches both.

export const MATCH = {
  minScore: 12, // hashes that must line up
  margin: 3, // and the best track must beat the next one by this much
  candMargin: 3, // a candidate in a released catalog (Match.cand), confirmed over two tries, needs only this much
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
  // A scan keeps listening past 12 s while one track leads the rest by this much (Judge.pending), even below
  // MATCH.margin: a faint scan or a sparse intro may make it a candidate with more audio.
  leadMargin: 2,
  // Past 12 s the app keeps listening, up to 24 s, while a candidate waits for a second try or one track is still a
  // likely lead: this score and this far ahead of the next (Dec 30 2026). The second rule stops most scans that
  // would end as no match anyway, so they do not listen all 24 s.
  longMin: 11,
  longLead: 1.5,
  // Past 12 s with no candidate waiting (only a lead), be stricter: more tries are more chances for a track of the
  // same label to agree twice by chance. Candidates then need lateRival instead of rivalMargin (below); 0 takes
  // only a sure match, as before Dec 22 2026, which lost intros that two late tries had found at the right place.
  lateStrict: true,
  lateRival: 2,
  // A candidate may agree with any earlier try that had the same track at the same place, not only the try just
  // before: an intro loop sounds the same every bar, so one try in between can place it a bar or two off.
  anyEarlier: true,
  // Techno repeats: an intro loop comes back every few bars and often again in the outro, so one track can score
  // almost as well at several places. A candidate also keeps the other places where its track scores at least this
  // share of its best (Match.alts), and two tries agree when any of their places line up. 0: best place only.
  // Not for key-lock matches: stretching only the time lines a drum loop up with other tracks' drums at many places.
  altShare: 0.7,
  altLock: false,
  // A candidate that waits for a second try must also beat the best other track at every pitch and tempo tried by
  // this much (Match.rival). Intros are mostly drums, and the label's producers share drum samples: when the scan's
  // own track is not in the index, the tempo search stretches the drums until they line up with another track, and
  // then other tracks at other pitches score about as high too (0.9-1.2x). Right matches: median 3x. 0: off.
  rivalMargin: 1.5,
  // Pitch and key-lock searches also make the neighbor hash where undoing the speed lands a peak within this much
  // of halfway between two frames or bins (scaledLandmarks). At another speed the clip's bins and frames do not line
  // up with the track's, and rounding loses about half of a pitched track's hashes otherwise. More than 0.1 also
  // matches near-copies (mixes of the same loops, a remix) more easily at a pitch than at the original speed. 0: off.
  neighborTol: 0.1,
  // true: every pitch tried gets the neighbor hashes. false: only the finer steps around the best pitches, and the
  // best of the first steps tried again (most of the gain for less time).
  neighborCoarse: false,
};

export type Match = {
  id: number | null;
  cand: number | null; // the best track if it passes the plain rules (MATCH.minScore, MATCH.margin), even where
  // its index asks for more (a released catalog): Judge confirms those over two tries
  lead: number | null; // the best track, whatever its score
  speed: number; // 1 = original pitch, 1.04 = played 4% fast
  lock?: boolean; // played with key lock: speed is the tempo, the pitch is the original
  score: number; // aligned hashes for the best track
  next: number; // the same for the runner-up
  at: number; // seconds into the track where the clip starts
  rival?: number; // the best score of any other track at any pitch or tempo tried (identify)
  alts?: number[]; // a candidate's other places in its track, in seconds, that score nearly as well (MATCH.altShare)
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
// together. Clip times are below QT (about 32 s): the app matches 8 to 12 s at a time.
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

  // Scores every track in this vault and the attached sources for a clip, and picks the best, or none.
  private votes = new Votes();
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
      if (s > slotBest[slot]) {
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
    const cand = bestScore >= min && bestScore >= Math.min(MATCH.margin, MATCH.candMargin) * Math.max(next, 2);
    return {
      id: ok ? id : null,
      cand: cand ? id : null,
      lead: id,
      speed: 1,
      score: bestScore,
      next,
      at: Math.max(0, bestOff * SECONDS_PER_FRAME),
      alts: cand && !ok && MATCH.altShare > 0 ? places(v, bestSlot, bestOff, MATCH.altShare * bestScore) : undefined,
    };
  }
}

// The places (seconds into the track) other than best where one track's votes score at least min, best first,
// at most 8, each more than ALT_GAP from the others. v: the sorted votes of a query.
const ALT_GAP = Math.round(0.6 / SECONDS_PER_FRAME);
function places(v: Uint32Array, slot: number, best: number, min: number): number[] {
  const lo = lowerBound(v, slot * SPAN), hi = lowerBound(v, (slot + 1) * SPAN);
  const found: [number, number][] = []; // [score, offset]
  let pk = -2, pc = 0;
  for (let i = lo; i < hi; ) {
    const k = v[i];
    let c = 0;
    while (i < hi && v[i] === k) { c++; i++; }
    let nc = 0;
    if (i < hi && v[i] === k + 1) for (let j = i; j < hi && v[j] === k + 1; j++) nc++;
    const s = c + (pk === k - 1 ? pc : 0) + nc;
    if (s >= min) found.push([s, (k % SPAN) - PAD]);
    pk = k;
    pc = c;
  }
  found.sort((a, b) => b[0] - a[0]);
  const keep: number[] = [best];
  for (const [, off] of found) {
    if (keep.length > 8) break;
    if (keep.every((o) => Math.abs(o - off) > ALT_GAP)) keep.push(off);
  }
  return keep.slice(1).map((o) => Math.max(0, o * SECONDS_PER_FRAME));
}
function lowerBound(v: Uint32Array, x: number): number {
  let a = 0, b = v.length;
  while (a < b) { const m = (a + b) >>> 1; if (v[m] < x) a = m + 1; else b = m; }
  return a;
}

// Fingerprints are stored as plain bytes.
export const printToBytes = (p: Uint32Array) => new Uint8Array(p.buffer.slice(p.byteOffset, p.byteOffset + p.byteLength));
export const bytesToPrint = (b: Uint8Array) => new Uint32Array(b.buffer.slice(b.byteOffset, b.byteOffset + (b.byteLength & ~3)));

// Decides a scan from its tries (the app tries every 2 s on the audio so far). A match that passes its index's
// rules counts at once. A weaker match in a released catalog (Match.cand) counts when a later try finds the same
// track again at the same place in it (MATCH.anyEarlier): one shared sample or loop between two tracks can fool
// one try, but rarely two at the right place.
export class Judge {
  private prev: { m: Match; start: number } | null = null;
  private earlier: { m: Match; start: number }[] = []; // MATCH.anyEarlier
  private leads = false;
  private likely = false;
  private strict = false; // only a sure match counts from now on (MATCH.lateStrict)

  // True when the last try had a candidate that a next try could confirm, or a track clearly ahead of the rest
  // (MATCH.leadMargin): more audio may make it a candidate. The app keeps listening while this is true.
  get pending() { return this.prev !== null || this.leads; }

  // True when listening longer may still find the track (MATCH.longMin, longLead). A track heard faintly, in a room
  // or a club, often gets there only after 16 to 24 s.
  get promising() { return this.pending || this.likely; }

  // Call before each try past the usual length (12 s). Listening on for a lead alone, with no candidate waiting,
  // makes the rest of the scan strict.
  extend() {
    if (this.prev === null && MATCH.lateStrict) this.strict = true;
  }

  // start: where this try's audio starts, in seconds from the start of the scan.
  next(m: Match, start: number): number | null {
    if (m.id !== null) return m.id;
    this.leads = m.lead !== null && m.score >= MATCH.minScore && m.score >= MATCH.leadMargin * Math.max(m.next, 2);
    this.likely = m.lead !== null && m.score >= MATCH.longMin && m.score >= MATCH.longLead * Math.max(m.next, 2);
    const p = this.prev;
    const late = this.strict && MATCH.lateRival > 0;
    const margin = late ? MATCH.lateRival : MATCH.rivalMargin;
    const cand = m.cand !== null && m.score >= margin * Math.max(m.rival ?? m.next, 2) ? m.cand : null;
    this.prev = cand !== null ? { m, start } : null;
    if (this.strict && !late) return null;
    if (cand === null) return null;
    const at = (x: Match) => (x.lock && !MATCH.altLock ? [x.at] : [x.at, ...(x.alts ?? [])]);
    const agrees = (q: { m: Match; start: number }) =>
      q.m.cand === cand && at(m).some((a) => at(q.m).some((b) => Math.abs(a - b - (start - q.start) * m.speed) <= 0.6));
    const hit = (p && agrees(p)) || (MATCH.anyEarlier && this.earlier.some(agrees));
    this.earlier.push({ m, start });
    return hit ? cand : null;
  }
}
