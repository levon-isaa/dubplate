import React, { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, AppState, Linking, Platform, Share } from 'react-native';
import * as Haptics from 'expo-haptics';
import { requestRecordingPermissionsAsync, useAudioStream } from 'expo-audio';
import {
  DEMO_TRACKS, FeedItem, HOME_CITY, LABEL, Promo, Track, UNCLAIMED, Vis, dayOffset, fans, hhmm, joinable, monthDay, plural, scanSay, seen,
} from './data';
import { forgetLive, type Ref } from './live';
import { AudioFormatError } from './engine/decode';
import { FP, analyze, pause } from './engine/fingerprint';
import type { Recipe } from './engine/synth';
import { Capture } from './audio/capture';
import { audioRoute, classifySound, shazam, shazamTrack, type AudioRoute } from './audio/shazam';
import { rhythm, vibe as vibeOf, type Vibe } from './audio/techno';
import { joke } from './jokes';
import { dropPrint, dropQuery, identifyLong, loadQuery, loadVault, resetVault, saveQuery, savePrint, vault, windowOf } from './audio/vault';
import { catalogStatus, catalogTrack, loadCatalog } from './catalog';
import { Judge } from './engine/matcher';
import { printFile, printRecipe, type Progress } from './audio/upload';
import { playRecipe, stopPlaying } from './audio/player';
import { allowNotifications, notify, onNotificationTap } from './notify';
import { clearAll, deleteFile, readState, writeState } from './persist';
import { earlyRank } from './rewards';

// All app state. What matters between launches is saved on this phone (see persist.ts).
// Scans use the real microphone and the fingerprint engine; uploads are fingerprinted on the phone.
// Events, artists and labels are live from Resident Advisor (live.ts).
// The label's released tracks are real (catalog.ts: Death Bell's Bandcamp catalog, matched by fingerprint).
// Other fans' numbers and anything "sent" to other people are demo data.

export type Mode = 'fan' | 'lab';
export type FanTab = 'scan' | 'nights' | 'ids';
export type LabTab = 'dash' | 'vault' | 'promos';
export type Route =
  | { k: 'track'; id: number; fresh?: number } // a fan's page for an ID. fresh: the scan that just found it
  | { k: 'artist'; id: string; name: string } // id: the RA artist id, or '' when only the name is known
  | { k: 'label'; id: string; name: string }
  | { k: 'event'; id: string } // an RA event id
  | { k: 'labTrack'; id: number } // the label's page for a track
  | { k: 'release'; u: string } // a release from the label's catalog (catalog.ts), by its Bandcamp page
  | { k: 'upload'; claim: boolean }
  | { k: 'promo'; id: string }
  | { k: 'promoNew'; track?: number }
  | { k: 'plan' }
  | { k: 'badges' };

// What the app keeps about an event the fan checked in to or scanned at, so it still reads right offline.
export type EvLite = { id: string; name: string; venue: string; city: string; date: string };

// late: found no match at first, matched once a label uploaded the track. q: its fingerprint is kept for that.
// rank: this fan's place among everyone who scanned the ID, counted on the first scan.
export type Hist = { k: number; id: number | null; time: string; at: string; city: string; event?: string; late?: boolean; rank?: number; speed?: number; lock?: boolean; q?: boolean;
  // Not techno (src/audio/techno.ts): what it heard instead. Such a scan shows a joke and keeps no fingerprint.
  vibe?: Vibe; bpm?: number;
  // How the scan heard: mic level (dB below full scale), loudest sample, share at full scale, and iOS's sound route.
  // tries: each try's [seconds of audio, best score, runner-up, candidate 0/1, match 0/1, search ms].
  mic?: { db: number; peak: number; clip: number; route?: AudioRoute; cat?: string; tries?: number[][] } };
// A real scan at an event, credited to the DJ the fan marked as playing ('' if nobody was marked).
export type Heard = { event: string; id: number; dj: string; at: string };
// hit: the short moment after a scan, while the sequencer bursts in the color of the result.
export type Scan = { phase: 'idle' | 'listening' | 'hit' | 'done' | 'denied' | 'error'; started: number; result: number | null; speed: number; quiet: boolean; k: number; msg: string; vibe?: Vibe };

type Saved = {
  v: 4;
  tracks: Track[];
  joined: number[];
  hist: Hist[];
  nextK: number;
  follows: string[]; // 'a:Förm', 'l:Death Bell Records'
  here: string | null; // the event the fan checked in to, for that night only
  hereDj: Ref | null; // who the fan says is playing now
  evs: Record<string, EvLite>;
  checkins: string[];
  heard: Heard[];
  feed: FeedItem[];
  promos: Promo[];
  unclaimed: { n: number; asked: number };
  claimedId: number | null;
  founding: boolean;
  demoUploads: number;
  notifAsked: boolean;
};

// Each tab keeps its own stack of open pages, keyed 'fan:nights', 'lab:vault' and so on.
export type State = Saved & {
  mode: Mode;
  fanTab: FanTab;
  labTab: LabTab;
  stacks: Record<string, Route[]>;
  scan: Scan;
};

const IDLE: Scan = { phase: 'idle', started: 0, result: null, speed: 1, quiet: false, k: 0, msg: '' };

const fresh = (): Saved => ({
  v: 4, tracks: DEMO_TRACKS, joined: [], hist: [], nextK: 1, follows: [`l:${LABEL}`], here: null, hereDj: null, evs: {}, checkins: [], heard: [], feed: [],
  promos: [], unclaimed: { n: UNCLAIMED.n, asked: UNCLAIMED.asked }, claimedId: null, founding: false, demoUploads: 0, notifAsked: false,
});

const view = { mode: 'fan' as Mode, fanTab: 'scan' as FanTab, labTab: 'dash' as LabTab, stacks: {} as Record<string, Route[]>, scan: IDLE };

// A scan listens for up to 12 seconds and tries to match at these points (in seconds of audio). When the 12 s try
// has a likely track that a second try must confirm, or one track clearly leads the rest (Judge.pending), it keeps
// listening for up to 2 more tries: a track heard faintly (a loud room, music on the phone's own speaker, a sparse
// intro) can need them. Each try uses all the audio so far, up to 16 s.
const SCAN_TRIES = [4, 6, 8, 10, 12];
const SCAN_EXTRA = [14, 16];
const SCAN_SECONDS = 12;

// Version 2 used made-up artists, labels, events and DJs. Their follows, check-ins, event scans and promos go;
// the demo tracks become Förm's; scans, lists and uploads stay.
const MADE_UP = ['Nairi Static', 'Hollow Arc', 'Vesna K', 'Aras Dune', 'Teo Marr', 'Ilan Vos', 'Mira Sol', 'Kavkaz Tapes'];
type SavedV3 = Omit<Saved, 'v'> & { v: 3 };
function migrate(o: Omit<Saved, 'v' | 'hereDj' | 'evs'> & { v: 2 }): SavedV3 {
  const demo = new Map(DEMO_TRACKS.map((t) => [t.id, t]));
  return {
    ...o,
    v: 3,
    tracks: o.tracks.map((t) => { const d = demo.get(t.id); return d && !t.upload ? { ...t, artist: d.artist, label: d.label } : t; }),
    follows: o.follows.filter((k) => !MADE_UP.includes(k.slice(2))),
    here: null, hereDj: null, evs: {}, heard: [],
    promos: o.promos.filter((p) => !p.demo),
  };
}

// Version 4: released music is the label's real catalog (catalog.ts), so the synthetic demo track Basalt is an
// unreleased example now, like the other demo loops.
function toV4(o: SavedV3): Saved {
  const basalt = DEMO_TRACKS.find((t) => t.id === 3)!;
  return { ...o, v: 4, tracks: o.tracks.map((t) => (t.id === 3 && !t.upload && t.out ? { ...t, out: false, wait: basalt.wait, preorder: undefined } : t)) };
}

function init(): State {
  const raw = readState<Saved | SavedV3 | (Omit<Saved, 'v' | 'hereDj' | 'evs'> & { v: 2 })>();
  const saved = raw?.v === 4 ? raw : raw?.v === 3 ? toV4(raw) : raw?.v === 2 ? toV4(migrate(raw)) : null;
  const s: Saved = saved ? { ...fresh(), ...saved } : fresh();
  // A check-in is for one night: it ends when the next day starts (at 6 in the morning).
  if (s.here && (!s.evs[s.here] || dayOffset(s.evs[s.here].date) < 0)) { s.here = null; s.hereDj = null; }
  // Released tracks take their title, artist and cover from the catalog as it is now (it is rebuilt from Bandcamp).
  s.tracks = s.tracks.map((t) => {
    const c = t.release ? catalogTrack(t.id) : null;
    return c ? { ...t, title: c.title, artist: c.artist, label: c.label, release: c.release } : t;
  });
  return { ...s, ...view };
}

const savedPart = (s: State): Saved => ({
  v: 4, tracks: s.tracks, joined: s.joined, hist: s.hist, nextK: s.nextK, follows: s.follows, here: s.here, hereDj: s.hereDj, evs: s.evs,
  checkins: s.checkins, heard: s.heard, feed: s.feed, promos: s.promos, unclaimed: s.unclaimed, claimedId: s.claimedId, founding: s.founding,
  demoUploads: s.demoUploads, notifAsked: s.notifAsked,
});

// ---------- Navigation ----------

export const tabKey = (s: { mode: Mode; fanTab: FanTab; labTab: LabTab }, mode: Mode = s.mode) => `${mode}:${mode === 'fan' ? s.fanTab : s.labTab}`;

// Two routes are the same page if they show the same thing (a fresh scan result is still that ID's page).
function routeKey(r: Route) {
  switch (r.k) {
    case 'artist':
    case 'label': return `${r.k}:${r.id || r.name.toLowerCase()}`;
    case 'upload': return `upload:${r.claim}`;
    case 'release': return `release:${r.u}`;
    case 'promoNew': return `promoNew:${r.track ?? ''}`;
    case 'plan':
    case 'badges': return r.k;
    default: return `${r.k}:${r.id}`;
  }
}

// Drop pages from every stack, for example the upload form once the track is in the vault.
const dropPages = (stacks: Record<string, Route[]>, drop: (r: Route) => boolean) =>
  Object.fromEntries(Object.entries(stacks).map(([k, v]) => [k, v.filter((r) => !drop(r))]));

type Action =
  | { type: 'mode'; mode: Mode }
  | { type: 'fanTab'; tab: FanTab }
  | { type: 'labTab'; tab: LabTab }
  | { type: 'push'; route: Route; mode?: Mode }
  | { type: 'open'; tab: FanTab; route: Route }
  | { type: 'pop' }
  | { type: 'scanStart'; started: number }
  | { type: 'scanDone'; h: Hist; quiet: boolean }
  | { type: 'scanPhase'; phase: Scan['phase']; msg?: string }
  | { type: 'scanHit'; id: number | null; ext?: Track; vibe?: Vibe }
  | { type: 'join'; id: number }
  | { type: 'joinMany'; ids: number[] }
  | { type: 'release'; id: number; preorder: boolean; at: string }
  | { type: 'follow'; key: string }
  | { type: 'checkIn'; ev: EvLite }
  | { type: 'setDj'; dj: Ref | null }
  | { type: 'added'; track: Track; claiming: boolean; late: number[]; demo: boolean }
  | { type: 'remove'; id: number }
  | { type: 'vis'; id: number; vis: Vis }
  | { type: 'promo'; p: Promo }
  | { type: 'founding' }
  | { type: 'notifAsked' }
  | { type: 'reset' };

const bump = (t: Track, city: string, n = 1): Track => ({
  ...t,
  scans: t.scans + n,
  week: [...t.week.slice(0, -1), (t.week[t.week.length - 1] ?? 0) + n],
  cities: { ...t.cities, [city]: (t.cities[city] ?? 0) + n },
});

function reducer(s: State, a: Action): State {
  switch (a.type) {
    // Switching between fan and label keeps each side where it was.
    case 'mode': return { ...s, mode: a.mode };
    // Tapping the tab you are on goes back to its top; tapping another tab keeps the pages open on both.
    case 'fanTab': {
      if (a.tab !== s.fanTab || s.mode !== 'fan') return { ...s, mode: 'fan', fanTab: a.tab };
      return { ...s, stacks: { ...s.stacks, [`fan:${a.tab}`]: [] }, scan: a.tab === 'scan' && s.scan.phase !== 'listening' ? IDLE : s.scan };
    }
    case 'labTab': {
      if (a.tab !== s.labTab || s.mode !== 'lab') return { ...s, mode: 'lab', labTab: a.tab };
      return { ...s, stacks: { ...s.stacks, [`lab:${a.tab}`]: [] } };
    }
    // Opening a page that is already open behind this one goes back to it instead of stacking a copy.
    case 'push': {
      const mode = a.mode ?? s.mode;
      const k = tabKey(s, mode);
      const stack = s.stacks[k] ?? [];
      const i = stack.findIndex((r) => routeKey(r) === routeKey(a.route));
      if (mode === s.mode && i >= 0 && i === stack.length - 1 && JSON.stringify(stack[i]) === JSON.stringify(a.route)) return s;
      const next = i >= 0 ? [...stack.slice(0, i), a.route] : [...stack, a.route];
      return { ...s, mode, stacks: { ...s.stacks, [k]: next } };
    }
    // From a notification: the fan side, on that tab, with just this page open.
    case 'open': return { ...s, mode: 'fan', fanTab: a.tab, stacks: { ...s.stacks, [`fan:${a.tab}`]: [a.route] } };
    case 'pop': { const k = tabKey(s); return { ...s, stacks: { ...s.stacks, [k]: (s.stacks[k] ?? []).slice(0, -1) } }; }
    case 'scanStart': return { ...s, scan: { ...IDLE, phase: 'listening', started: a.started } };
    case 'scanPhase': return { ...s, scan: { ...IDLE, phase: a.phase, msg: a.msg ?? '' } };
    case 'scanHit': {
      // A Shazam match joins the fan's tracks now, so the result burst can show its color.
      const add = a.ext && !s.tracks.some((t) => t.id === a.ext!.id) ? [a.ext] : [];
      return { ...s, tracks: add.length ? [...s.tracks, ...add] : s.tracks, scan: { ...s.scan, phase: 'hit', result: a.id, vibe: a.vibe } };
    }
    case 'scanDone': {
      const { h, quiet } = a;
      const t = h.id === null ? null : s.tracks.find((x) => x.id === h.id) ?? catalogTrack(h.id);
      // A released track from the catalog joins this fan's tracks on its first scan, so its scans count.
      const known = !!t && s.tracks.some((x) => x.id === t.id);
      const base = {
        ...s,
        tracks: !t ? s.tracks : known ? s.tracks.map((x) => (x.id === t.id ? bump(x, h.city) : x)) : [...s.tracks, bump(t, h.city)],
        heard: h.id !== null && h.event ? [...s.heard, { event: h.event, id: h.id, dj: s.hereDj?.name ?? '', at: h.time }] : s.heard,
        hist: quiet ? s.hist : [h, ...s.hist],
        nextK: s.nextK + 1,
      };
      // A match fans may see opens that ID's page, with the result at the top. Back goes to Tap to ID.
      if (!quiet && t && seen(t) !== 'none') {
        return { ...base, scan: IDLE, stacks: { ...s.stacks, 'fan:scan': [{ k: 'track', id: t.id, fresh: h.k }] } };
      }
      return { ...base, scan: { phase: 'done', started: s.scan.started, result: h.id, speed: h.speed ?? 1, quiet, k: h.k, msg: '', vibe: h.vibe } };
    }
    case 'join': {
      const on = s.joined.includes(a.id);
      return {
        ...s,
        joined: on ? s.joined.filter((x) => x !== a.id) : [...s.joined, a.id],
        tracks: s.tracks.map((t) => (t.id === a.id ? { ...t, wait: Math.max(0, t.wait + (on ? -1 : 1)) } : t)),
      };
    }
    case 'joinMany': {
      const add = a.ids.filter((id) => !s.joined.includes(id));
      return { ...s, joined: [...s.joined, ...add], tracks: s.tracks.map((t) => (add.includes(t.id) ? { ...t, wait: t.wait + 1 } : t)) };
    }
    case 'release': {
      const t = s.tracks.find((x) => x.id === a.id);
      return {
        ...s,
        tracks: s.tracks.map((x) => (x.id === a.id ? { ...x, out: true, wait: 0, preorder: a.preorder } : x)),
        feed: t ? [{ k: `o${a.id}`, kind: 'out', who: t.artist, track: a.id, at: a.at }, ...s.feed] : s.feed,
      };
    }
    case 'follow': return { ...s, follows: s.follows.includes(a.key) ? s.follows.filter((x) => x !== a.key) : [...s.follows, a.key] };
    case 'checkIn': {
      const leaving = s.here === a.ev.id;
      return {
        ...s, here: leaving ? null : a.ev.id, hereDj: null, evs: { ...s.evs, [a.ev.id]: a.ev },
        checkins: leaving || s.checkins.includes(a.ev.id) ? s.checkins : [...s.checkins, a.ev.id],
      };
    }
    case 'setDj': return { ...s, hereDj: a.dj };
    case 'added': {
      let t = a.track;
      const late = new Set(a.late);
      const lateHist = s.hist.filter((h) => late.has(h.k));
      // Claiming: the demo's made-up scans of the unknown ID move to this track.
      if (a.claiming) t = { ...t, scans: s.unclaimed.n, wait: s.unclaimed.asked, week: [0, 0, 0, 0, 0, 0, 0, s.unclaimed.n], cities: { Yerevan: s.unclaimed.n } };
      // This fan's own scans that match now count too, and the fan joins the release list.
      // The oldest one gets the fan's place in line (hist is newest first), for early pre-order access.
      const oldest = lateHist[lateHist.length - 1];
      const rank = t.scans + 1;
      for (const h of lateHist) t = bump(t, h.city);
      const autoJoin = lateHist.length > 0 && joinable(t) && !s.joined.includes(t.id);
      if (autoJoin) t = { ...t, wait: t.wait + 1 };
      // If the fan's last scan result is one that just matched, the Scan tab opens the match instead.
      const showNow = s.scan.phase === 'done' && late.has(s.scan.k) && seen(t) !== 'none';
      const stacks = dropPages(s.stacks, (r) => r.k === 'upload');
      return {
        ...s,
        tracks: [...s.tracks, t],
        hist: s.hist.map((h) => (late.has(h.k) ? { ...h, id: t.id, late: true, q: false, rank: h.k === oldest?.k ? rank : undefined } : h)),
        scan: showNow ? IDLE : s.scan,
        joined: autoJoin ? [...s.joined, t.id] : s.joined,
        feed: t.vis === 'hidden' ? s.feed : [{ k: `u${t.id}`, kind: 'id', who: t.artist, track: t.id, at: t.upload?.at }, ...s.feed],
        unclaimed: a.claiming ? { n: 0, asked: 0 } : s.unclaimed,
        claimedId: a.claiming ? t.id : s.claimedId,
        demoUploads: s.demoUploads + (a.demo ? 1 : 0),
        stacks: { ...stacks, 'lab:vault': [{ k: 'labTrack', id: t.id }], ...(showNow ? { 'fan:scan': [{ k: 'track', id: t.id, fresh: s.scan.k }] } : {}) },
        labTab: 'vault',
      };
    }
    case 'remove': return {
      ...s,
      tracks: s.tracks.filter((t) => t.id !== a.id),
      joined: s.joined.filter((x) => x !== a.id),
      hist: s.hist.map((h) => (h.id === a.id ? { ...h, id: null, late: false } : h)),
      feed: s.feed.filter((f) => f.track !== a.id),
      claimedId: s.claimedId === a.id ? null : s.claimedId,
      stacks: dropPages(s.stacks, (r) => ((r.k === 'labTrack' || r.k === 'track') && r.id === a.id) || (r.k === 'promoNew' && r.track === a.id)),
    };
    case 'vis': return { ...s, tracks: s.tracks.map((t) => (t.id === a.id ? { ...t, vis: a.vis } : t)) };
    case 'promo': return { ...s, promos: [a.p, ...s.promos], stacks: { ...dropPages(s.stacks, (r) => r.k === 'promoNew'), 'lab:promos': [{ k: 'promo', id: a.p.id }] }, labTab: 'promos' };
    case 'founding': return { ...s, founding: true };
    case 'notifAsked': return { ...s, notifAsked: true };
    case 'reset': return { ...fresh(), ...view };
  }
}

export type Source = { kind: 'file'; uri: string; name: string } | { kind: 'demo'; recipe: Recipe; name: string };
export type Uploaded = { seconds: number; hashes: number; format: string; late: number; claimed: number };

type Store = {
  s: State;
  byId: (id: number | null | undefined) => Track | null;
  route: Route | null;
  depth: number;
  level: Animated.Value;
  toastMsg: { msg: string; key: number };
  toast: (msg: string) => void;
  share: (message: string) => void;
  setMode: (m: Mode) => void;
  setFanTab: (t: FanTab) => void;
  setLabTab: (t: LabTab) => void;
  push: (r: Route, mode?: Mode) => void;
  pop: () => void;
  scan: () => void;
  cancelScan: () => void;
  resetScan: () => void;
  openSettings: () => void;
  join: (id: number) => void;
  joinMany: (ids: number[]) => void;
  release: (id: number, preorder: boolean) => void;
  follow: (kind: 'a' | 'l', name: string) => void;
  following: (kind: 'a' | 'l', name: string) => boolean;
  checkIn: (ev: EvLite) => void;
  setDj: (dj: Ref | null) => void;
  upload: (d: { title: string; artist: string; vis: Vis; source: Source; claim: boolean }, onProgress: Progress) => Promise<Uploaded>;
  removeTrack: (id: number) => void;
  setVis: (id: number, vis: Vis) => void;
  sendPromo: (p: { track: number; djs: string[]; note: string }) => void;
  takeFounding: () => void;
  playing: string | null;
  play: (key: string, recipe: Recipe) => void;
  stop: () => void;
  reset: () => void;
};

const Ctx = createContext<Store | null>(null);

const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
const HIT_MS = 1000;
const HIT_NOT_MS = 1500; // NOT TECHNO is more to read than ID
async function waitFor(cond: () => boolean, ms: number) {
  const end = Date.now() + ms;
  while (!cond() && Date.now() < end) await wait(150);
}

// The web preview has no microphone engine: it cycles through demo outcomes instead.
const WEB_SEQ: (number | null)[] = [1, 2, 3, null];
let webN = 0;

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [s, dispatch] = useReducer(reducer, undefined, init);
  const [toastMsg, setToastMsg] = useState({ msg: '', key: 0 });
  const [playing, setPlaying] = useState<string | null>(null);
  const ref = useRef(s);
  ref.current = s;

  // The vault index loads just after the first screen is up.
  const vaultReady = useRef<Promise<void> | null>(null);
  if (!vaultReady.current) {
    const ids = s.tracks.filter((t) => t.upload).map((t) => t.id);
    // The label's released catalog is searched too, once its index has loaded.
    vaultReady.current = new Promise((res) => setTimeout(() => {
      loadVault(ids);
      loadCatalog().then((c) => { if (c) vault.attach(c); res(); });
    }, 30));
  }

  // Save after changes settle.
  useEffect(() => {
    const t = setTimeout(() => writeState(savedPart(s)), 400);
    return () => clearTimeout(t);
  }, [s.tracks, s.joined, s.hist, s.follows, s.here, s.hereDj, s.evs, s.checkins, s.heard, s.feed, s.promos, s.unclaimed, s.claimedId, s.founding, s.demoUploads, s.notifAsked]); // eslint-disable-line react-hooks/exhaustive-deps

  const toast = useCallback((msg: string) => {
    setToastMsg((t) => ({ msg, key: t.key + 1 }));
    AccessibilityInfo.announceForAccessibility(msg);
  }, []);

  const share = useCallback((message: string) => {
    try {
      Share.share({ message }).catch(() => toast('Sharing is not available here.'));
    } catch {
      toast('Sharing is not available here.');
    }
  }, [toast]);

  const byId = useCallback((id: number | null | undefined) => (id == null ? null : ref.current.tracks.find((t) => t.id === id) ?? catalogTrack(id)), []);

  // ---------- Scanning ----------

  const capture = useRef(new Capture()).current;
  const listening = useRef(false);
  const token = useRef(0);
  const scanRoute = useRef<AudioRoute | null>(null); // iOS's sound route during this scan, for Hist.mic
  const scanTries = useRef<number[][]>([]); // what each try of this scan found, for Hist.mic
  const level = useRef(new Animated.Value(0)).current;
  const { stream } = useAudioStream({
    sampleRate: 16000,
    channels: 1,
    encoding: 'float32',
    onBuffer: (b) => {
      if (!listening.current) return;
      capture.push(b.data, b.sampleRate, b.channels);
      level.setValue(capture.level);
    },
  });

  const stopMic = useCallback(() => {
    listening.current = false;
    try { stream.stop(); } catch {}
    level.setValue(0);
  }, [stream, level]);

  // ext: a released track outside Dubplate's catalogs that Shazam named (id is then its id). lock: matched with key
  // lock on, so speed is the tempo and the pitch was the original.
  // vibe: no match, and clearly not techno (rap, singing, guitar, talking): a joke instead of the no-match screen.
  const finish = useCallback(async (tk: number, id: number | null, speed: number, peaks: Int32Array | null, quiet: boolean, ext?: Track, lock?: boolean, vibe?: { v: Vibe; bpm: number }) => {
    if (token.current !== tk) return;
    stopMic();
    const c = ref.current;
    const now = new Date();
    const ev = c.here ? c.evs[c.here] : undefined;
    if (ext) id = ext.id;
    const t = id === null ? null : c.tracks.find((x) => x.id === id) ?? ext ?? catalogTrack(id);
    const first = !!t && !c.hist.some((h) => h.id === id);
    const h: Hist = {
      k: c.nextK, id, time: hhmm(now), at: now.toISOString(), city: ev?.city ?? HOME_CITY, event: ev?.id,
      speed: Math.abs(speed - 1) > 0.001 ? speed : undefined, lock: Math.abs(speed - 1) > 0.001 && lock ? true : undefined,
      rank: first && t ? t.scans + 1 : undefined, mic: { ...capture.stats(), route: scanRoute.current ?? undefined, cat: catalogStatus, tries: scanTries.current },
      ...(vibe && id === null ? { vibe: vibe.v, bpm: vibe.bpm || undefined } : {}),
    };
    // No match: keep the fingerprint (never the audio) to check again when labels add tracks.
    if (id === null && peaks && !quiet && !h.vibe) { saveQuery(h.k, peaks); h.q = true; }
    const none = quiet || seen(t) === 'none';
    Haptics.notificationAsync(none ? Haptics.NotificationFeedbackType.Warning : Haptics.NotificationFeedbackType.Success).catch(() => {});
    AccessibilityInfo.announceForAccessibility(quiet ? 'It was too quiet to hear a track.' : h.vibe ? `Not techno. ${joke(h.vibe, h.k).title}` : scanSay(t));
    // A short burst of the dots in the color of the result, then the ID page, the no-match screen or the joke.
    // The scan is saved even if the fan leaves the tab during the burst.
    if (!quiet) {
      dispatch({ type: 'scanHit', id: none ? null : id, ext, vibe: h.vibe });
      await wait(h.vibe ? HIT_NOT_MS : HIT_MS);
    }
    dispatch({ type: 'scanDone', h, quiet });
    // The no-match screen promises a notification if the track turns up, so ask for permission now.
    if (h.q && !c.notifAsked) { dispatch({ type: 'notifAsked' }); allowNotifications().catch(() => {}); }
  }, [stopMic]);

  const cancelScan = useCallback(() => {
    token.current++;
    stopMic();
    if (ref.current.scan.phase === 'listening') dispatch({ type: 'scanPhase', phase: 'idle' });
  }, [stopMic]);

  const scan = useCallback(async () => {
    if (ref.current.scan.phase === 'listening' || ref.current.scan.phase === 'hit') return;
    stopPlaying();
    setPlaying(null);
    const tk = ++token.current;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});

    if (Platform.OS === 'web') {
      dispatch({ type: 'scanStart', started: Date.now() });
      await wait(2400);
      finish(tk, WEB_SEQ[webN++ % WEB_SEQ.length], 1, null, false);
      return;
    }

    let granted = false;
    try { granted = (await requestRecordingPermissionsAsync()).granted; } catch {}
    if (token.current !== tk) return;
    if (!granted) { dispatch({ type: 'scanPhase', phase: 'denied' }); return; }

    capture.reset();
    scanRoute.current = null;
    scanTries.current = [];
    listening.current = true;
    try {
      await stream.start();
    } catch {
      listening.current = false;
      dispatch({ type: 'scanPhase', phase: 'error', msg: 'The microphone could not start. Close other apps that use it and try again.' });
      return;
    }
    dispatch({ type: 'scanStart', started: Date.now() });
    AccessibilityInfo.announceForAccessibility('Listening');
    await vaultReady.current;

    // Try to match as the audio comes in: at 4, 6, 8, 10 and 12 seconds, each time on all the audio so far (more
    // audio, more hashes that line up; in a loud room that is what finds the track). A weaker match with a
    // released catalog track needs two tries in a row to agree (Judge); while one is waiting, try at 14 and 16 s.
    const judge = new Judge();
    for (const sec of [...SCAN_TRIES, ...SCAN_EXTRA]) {
      if (sec > SCAN_SECONDS && !judge.pending) break;
      if (sec > SCAN_SECONDS) judge.extend();
      await waitFor(() => capture.seconds >= sec || token.current !== tk, sec * 1000 + 3000);
      if (token.current !== tk) return;
      if (sec === SCAN_TRIES[0]) scanRoute.current = audioRoute();
      if (capture.seconds < 3 || capture.quiet) continue;
      // All the audio so far: up to 12 s, then at 14 and 16 s all of it (a faint track keeps gaining hashes).
      const win = Math.max(SCAN_SECONDS, sec);
      const start = Math.max(0, capture.seconds - win); // where the audio below starts
      const heard = capture.seconds; // seconds of audio this try uses
      const pk = await analyze(capture.last(win), undefined, FP.queryPerSecond);
      if (token.current !== tk) return;
      const t0 = Date.now();
      const m = vault.identify(pk);
      scanTries.current.push([Math.round(heard * 10) / 10, m.score, m.next, m.cand !== null ? 1 : 0, m.id !== null ? 1 : 0, Date.now() - t0]);
      const id = judge.next(m, start);
      if (id !== null) { finish(tk, id, m.speed, null, false, undefined, m.lock); return; }
      await pause();
    }
    const quiet = capture.quiet;
    // Not one of Dubplate's tracks: ask Shazam's catalog, for released music from anywhere (iPhone only).
    if (!quiet) {
      const r = capture.recent(10);
      const hit = await shazam(r.x, r.rate);
      if (token.current !== tk) return;
      if (hit) { finish(tk, null, 1, null, false, shazamTrack(hit)); return; }
    }
    // Nothing matched: is it techno at all? Rap, singing, a guitar band or people talking get a joke instead.
    let v: { v: Vibe; bpm: number } | undefined;
    if (!quiet) {
      const r = capture.recent(12);
      const beat = rhythm(r.x, r.rate);
      // A kick on every beat at a techno tempo is techno whatever else is heard, so the classifier runs only without it.
      const said = vibeOf(beat, null) === 'techno' ? 'techno' : vibeOf(beat, await classifySound(r.x, r.rate));
      if (token.current !== tk) return;
      if (said !== 'techno' && said !== 'unsure') v = { v: said, bpm: beat.bpm };
    }
    finish(tk, null, 1, quiet || v ? null : await analyze(capture.all(), undefined, FP.queryPerSecond), quiet, undefined, undefined, v);
  }, [capture, stream, finish]);

  // Stop listening when the app goes to the background. Not on 'inactive': the system's mic dialog makes the
  // app inactive for a moment, and cancelling then would swallow the fan's first tap.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (st) => { if (st === 'background') cancelScan(); });
    return () => sub.remove();
  }, [cancelScan]);

  // ---------- Fan actions ----------

  const askNotifications = useCallback(() => {
    if (ref.current.notifAsked) return;
    dispatch({ type: 'notifAsked' });
    allowNotifications().catch(() => {});
  }, []);

  const join = useCallback((id: number) => {
    const joining = !ref.current.joined.includes(id);
    dispatch({ type: 'join', id });
    if (joining) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      toast("You'll get a notification the day it's out.");
      askNotifications();
    }
  }, [toast, askNotifications]);

  const joinMany = useCallback((ids: number[]) => {
    const add = ids.filter((id) => !ref.current.joined.includes(id));
    if (!add.length) return;
    dispatch({ type: 'joinMany', ids: add });
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    toast(add.length === 1 ? "You're on 1 more release list." : `You're on ${add.length} more release lists.`);
    askNotifications();
  }, [toast, askNotifications]);

  const follow = useCallback((kind: 'a' | 'l', name: string) => {
    const key = `${kind}:${name}`;
    const on = ref.current.follows.includes(key);
    dispatch({ type: 'follow', key });
    if (!on) {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
      toast(`Following ${name}. Their nights and new IDs show up for you.`);
      askNotifications();
    }
  }, [toast, askNotifications]);

  const following = useCallback((kind: 'a' | 'l', name: string) => ref.current.follows.includes(`${kind}:${name}`), []);

  const checkIn = useCallback((ev: EvLite) => {
    const leaving = ref.current.here === ev.id;
    dispatch({ type: 'checkIn', ev });
    if (leaving) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    else Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    toast(leaving ? 'Checked out.' : `You're checked in at ${ev.name}. Mark who's playing, and your scans count for their set.`);
  }, [toast]);

  const setDj = useCallback((dj: Ref | null) => {
    dispatch({ type: 'setDj', dj });
    Haptics.selectionAsync().catch(() => {});
  }, []);

  // ---------- Label actions ----------

  const release = useCallback((id: number, preorder: boolean) => {
    const c = ref.current;
    const t = c.tracks.find((x) => x.id === id);
    if (!t) return;
    dispatch({ type: 'release', id, preorder, at: new Date().toISOString() });
    toast(t.wait
      ? `Release alert${preorder ? ' with pre-order link' : ''} sent to ${fans(t.wait)}. Demo: only this phone gets it.`
      : 'Marked as released. No fans were waiting yet.');
    // This phone's fan side is on the list: it gets the real notification.
    if (c.joined.includes(id)) {
      const r = earlyRank(c.hist, id);
      const name = t.vis === 'protected' ? `the secret ID from ${t.label} is "${t.title}" by ${t.artist}` : `"${t.title}" by ${t.artist}`;
      notify('Out now', `${name[0].toUpperCase()}${name.slice(1)}.${r ? ` You were #${r} to find it: your early pre-order link is ready.` : preorder ? ' Pre-order link inside.' : ''}`, { track: id });
    }
  }, [toast]);

  const upload = useCallback(async (d: { title: string; artist: string; vis: Vis; source: Source; claim: boolean }, onProgress: Progress): Promise<Uploaded> => {
    await vaultReady.current;
    let printed;
    try {
      printed = d.source.kind === 'file' ? await printFile(d.source.uri, onProgress) : await printRecipe(d.source.recipe, onProgress);
    } finally {
      if (d.source.kind === 'file') deleteFile(d.source.uri); // the picked copy; the audio is not kept
    }
    if (printed.print.length / 2 < 150) throw new AudioFormatError('There is not enough sound in this file to fingerprint. Is it silent?');
    onProgress('check', 0);
    await pause();

    // Already in the vault? Check three spots without the pitch search.
    for (const f of [0.25, 0.5, 0.75]) {
      const at = Math.max(0, printed.seconds * f - 4);
      const m = vault.identify(windowOf(printed.peaks, at, at + 8), false);
      const dup = m.id !== null ? ref.current.tracks.find((t) => t.id === m.id && !t.release) : null;
      if (dup) throw new AudioFormatError(`This audio is already in the vault as "${dup.title}" by ${dup.artist}.`);
      const out = catalogTrack(m.id);
      if (out) throw new AudioFormatError(`This track is already out: "${out.title}" by ${out.artist}, on ${out.label}.`);
    }

    const id = Date.now();
    savePrint(id, printed.print);

    // Check the kept fingerprints of earlier scans that found nothing.
    const c = ref.current;
    const pending = c.hist.filter((h) => h.id === null && h.q);
    const late: number[] = [];
    for (let i = 0; i < pending.length; i++) {
      const pk = loadQuery(pending[i].k);
      if (pk && identifyLong(pk, false).id === id) late.push(pending[i].k);
      onProgress('check', (i + 1) / pending.length);
      await pause();
    }
    late.forEach(dropQuery);

    const claiming = d.claim && c.unclaimed.n > 0;
    const track: Track = {
      id, title: d.title, artist: d.artist, label: LABEL, vis: d.vis, out: false, scans: 0, wait: 0,
      week: [0, 0, 0, 0, 0, 0, 0, 0], cities: {},
      recipe: d.source.kind === 'demo' ? d.source.recipe : undefined,
      upload: { file: d.source.name, seconds: Math.round(printed.seconds), hashes: printed.print.length / 2, at: new Date().toISOString() },
    };
    dispatch({ type: 'added', track, claiming, late, demo: d.source.kind === 'demo' });

    // The fan side of this phone hears about it like any fan would.
    const v = seen(track);
    if (late.length && v !== 'none') {
      const h = c.hist.find((x) => x.k === late[0]);
      const what = v === 'secret' ? `a secret ID from ${LABEL}` : `"${track.title}" by ${track.artist}`;
      notify('Found it', `The track you scanned at ${h?.time ?? 'an earlier scan'} is ${what}. You're on the release list.`, { track: id });
    } else if (v !== 'none' && (c.follows.includes(`a:${track.artist}`) || c.follows.includes(`l:${LABEL}`))) {
      const who = c.follows.includes(`a:${track.artist}`) ? track.artist : LABEL;
      notify(`New ID from ${who}`, v === 'secret' ? 'A secret ID just went into the vault.' : `"${track.title}" just went into the vault.`, { track: id });
    }
    return { seconds: printed.seconds, hashes: printed.print.length / 2, format: printed.format, late: late.length, claimed: claiming ? c.unclaimed.n : 0 };
  }, []);

  const removeTrack = useCallback((id: number) => {
    dropPrint(id);
    dispatch({ type: 'remove', id });
    toast('Removed from the vault. Its fingerprint is deleted.');
  }, [toast]);

  const sendPromo = useCallback((p: { track: number; djs: string[]; note: string }) => {
    const d = new Date();
    dispatch({ type: 'promo', p: { id: `p${d.getTime()}`, ...p, sent: monthDay(d) } });
    toast(`Promo sent to ${plural(p.djs.length, 'DJ')}. Demo: nothing was sent.`);
  }, [toast]);

  const takeFounding = useCallback(() => {
    dispatch({ type: 'founding' });
    toast("You're a founding label. Demo only: no payment is taken.");
  }, [toast]);

  // ---------- Demo audio ----------

  const play = useCallback((key: string, recipe: Recipe) => {
    if (ref.current.scan.phase === 'listening') return;
    setPlaying(key);
    playRecipe(recipe).catch(() => { setPlaying(null); toast('Could not play the demo audio.'); });
  }, [toast]);

  const stop = useCallback(() => { stopPlaying(); setPlaying(null); }, []);

  const reset = useCallback(() => {
    cancelScan();
    stopPlaying();
    setPlaying(null);
    clearAll();
    resetVault();
    forgetLive();
    dispatch({ type: 'reset' });
    toast('The demo is back to the start. Your scans and uploads are deleted.');
  }, [cancelScan, toast]);

  // Tapping a notification opens what it is about.
  useEffect(() => onNotificationTap((go) => {
    cancelScan();
    if (go.track && ref.current.tracks.some((t) => t.id === go.track)) dispatch({ type: 'open', tab: 'ids', route: { k: 'track', id: go.track } });
    else if (go.tab) { dispatch({ type: 'mode', mode: 'fan' }); dispatch({ type: 'fanTab', tab: go.tab }); }
  }), [cancelScan]);

  const stack = s.stacks[tabKey(s)] ?? [];
  const route = stack[stack.length - 1] ?? null;
  const depth = stack.length;

  const value = useMemo<Store>(() => ({
    s, byId, route, depth, level, toastMsg, toast, share,
    setMode: (mode) => { if (mode !== ref.current.mode) { cancelScan(); dispatch({ type: 'mode', mode }); } },
    setFanTab: (tab) => { if (tab !== 'scan') cancelScan(); dispatch({ type: 'fanTab', tab }); },
    setLabTab: (tab) => dispatch({ type: 'labTab', tab }),
    push: (r, mode) => { cancelScan(); dispatch({ type: 'push', route: r, mode }); },
    pop: () => dispatch({ type: 'pop' }),
    scan, cancelScan,
    resetScan: () => dispatch({ type: 'scanPhase', phase: 'idle' }),
    openSettings: () => { Linking.openSettings().catch(() => {}); },
    join, joinMany, release, follow, following, checkIn, setDj, upload, removeTrack,
    setVis: (id, vis) => dispatch({ type: 'vis', id, vis }),
    sendPromo, takeFounding, playing, play, stop, reset,
  }), [s, byId, route, depth, level, toastMsg, toast, share, cancelScan, scan, join, joinMany, release, follow, following, checkIn, setDj, upload, removeTrack, sendPromo, takeFounding, playing, play, stop, reset]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStore() {
  const v = useContext(Ctx);
  if (!v) throw new Error('useStore must be used inside StoreProvider');
  return v;
}
