import { P } from './theme';
import type { Recipe } from './engine/synth';
import { DEMO_RECIPES } from './engine/demos';

export type Vis = 'show' | 'protected' | 'hidden';

export type Track = {
  id: number;
  title: string;
  artist: string;
  label: string;
  vis: Vis;
  out: boolean;
  scans: number;
  wait: number;
  week: number[]; // scans per week, oldest first, last 8 weeks
  cities: Record<string, number>;
  recipe?: Recipe; // demo tracks: the synth recipe, so the audio can be played for a test scan
  upload?: { file: string; seconds: number; hashes: number; at: string }; // fingerprinted on this phone
  preorder?: boolean;
  // A released track from the label's catalog (catalog.ts): real title and artist, its release on Bandcamp.
  release?: { title: string; url: string; art: number; date: string };
  // A released track outside Dubplate's catalogs, identified by Shazam (audio/shazam.ts): cover, Apple Music and
  // Shazam pages. It has no label on Dubplate.
  ext?: { art?: string; apple?: string; web?: string; isrc?: string };
};

// A released track's cover, from Bandcamp's image server (350 px, or 1200 px for big art).
export const coverOf = (t: Track | null | undefined, big = false) =>
  t?.ext?.art ? t.ext.art : t?.release?.art ? `https://f4.bcbits.com/img/a${t.release.art}_${big ? 10 : 2}.jpg` : undefined;

// Spotify links without its API (since 2026 the API needs a paid Premium account): a search on Spotify for the
// artist and title. Released tracks and releases use it unless scripts/spotify-links.ts found the exact page.
// The app's own link (spotify:search:) keeps the words; Spotify's mobile web page drops them, so it is only the
// fallback when the Spotify app is not installed.
const spotifyQuery = (q: string) => encodeURIComponent(q.replace(/\s+/g, ' ').trim());
export const spotifyApp = (q: string) => `spotify:search:${spotifyQuery(q)}`;
export const spotifyWeb = (q: string) => `https://open.spotify.com/search/${spotifyQuery(q)}`;

// What a fan is allowed to see for a match.
export type Seen = 'none' | 'secret' | 'show' | 'out';

export const LABEL = 'Death Bell Records';
export const HOME_CITY = 'Yerevan';

// Förm and Death Bell Records are the owner's own artist name and label. Artists, labels, venues and events
// come live from Resident Advisor (live.ts). The demo tracks below are the label's own demo uploads: their
// titles and other fans' scan numbers are made up, and each is synthesized from its recipe in engine/demos.ts.

export const DEMO_TRACKS: Track[] = [
  { id: 1, title: 'Untitled (Hall Tool)', artist: 'Förm', label: LABEL, vis: 'show', out: false, scans: 214, wait: 96, week: [4, 9, 12, 18, 22, 31, 44, 74], cities: { Yerevan: 120, Tbilisi: 48, Berlin: 30, Almaty: 16 }, recipe: DEMO_RECIPES[1] },
  { id: 2, title: 'Sevan Pressure', artist: 'Förm', label: LABEL, vis: 'protected', out: false, scans: 139, wait: 61, week: [10, 12, 15, 14, 20, 18, 22, 28], cities: { Yerevan: 70, Tbilisi: 41, Istanbul: 28 }, recipe: DEMO_RECIPES[2] },
  { id: 3, title: 'Basalt', artist: 'Förm', label: LABEL, vis: 'show', out: false, scans: 88, wait: 34, week: [5, 5, 7, 9, 10, 14, 18, 20], cities: { Yerevan: 40, Berlin: 30, Tbilisi: 18 }, recipe: DEMO_RECIPES[3] },
  { id: 4, title: 'Night Ferry', artist: 'Förm', label: LABEL, vis: 'hidden', out: false, scans: 57, wait: 23, week: [0, 0, 2, 5, 8, 11, 14, 17], cities: { Tbilisi: 31, Yerevan: 26 }, recipe: DEMO_RECIPES[4] },
  { id: 5, title: 'Mtkvari Loop', artist: 'Förm', label: LABEL, vis: 'show', out: false, scans: 31, wait: 12, week: [0, 0, 0, 0, 3, 6, 9, 13], cities: { Tbilisi: 22, Yerevan: 9 }, recipe: DEMO_RECIPES[5] },
];

// The unknown ID: a track other fans keep scanning that nobody has uploaded yet (demo numbers). Its audio is a
// demo recipe too (UNKNOWN_RECIPE), so it can be played for a scan (no match), then claimed from the dashboard.
export const UNCLAIMED = { n: 38, asked: 14 };

// ---------- Dates ----------

// Event dates are the night they are listed for. Until 6 in the morning, "tonight" is still last night's date.
const pad = (n: number) => String(n).padStart(2, '0');
export const ymd = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export function tonightKey(now = new Date()) {
  const d = new Date(now);
  if (d.getHours() < 6) d.setDate(d.getDate() - 1);
  return ymd(d);
}
const utc = (date: string) => { const [y, m, d] = date.split('-').map(Number); return Date.UTC(y, m - 1, d); };
// Days from tonight: 0 tonight, negative in the past, positive coming up.
export const dayOffset = (date: string) => Math.round((utc(date) - utc(tonightKey())) / 86400000);

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const weekday = (date: string) => DAYS[new Date(utc(date)).getUTCDay()];
export const monthOf = (date: string) => MONTHS[Number(date.slice(5, 7)) - 1];
export const dayOfMonth = (date: string) => Number(date.slice(8, 10));
export function dateName(date: string) {
  const off = dayOffset(date);
  if (off === 0) return 'Tonight';
  if (off === -1) return 'Last night';
  if (off === 1) return 'Tomorrow';
  const d = new Date(utc(date));
  const year = d.getUTCFullYear() !== new Date().getFullYear() ? ` ${d.getUTCFullYear()}` : '';
  return `${DAYS[d.getUTCDay()]} ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}${year}`;
}
export const monthDay = (d: Date) => `${d.getDate()} ${MONTHS[d.getMonth()]}`;

// ---------- Feed ----------

export type FeedItem = {
  k: string;
  kind: 'id' | 'out' | 'event';
  who: string; // artist or label name
  track?: number;
  event?: string; // an RA event id
  at?: string; // ISO time, for items made on this phone
};

// ---------- Promo pool ----------

// DJs get private promos from the label. Support is measured by real fan scans of the track at their sets.
export type Promo = { id: string; track: number; djs: string[]; note: string; sent: string; demo?: boolean };

// ---------- Helpers ----------

export const visName: Record<Vis, string> = { show: 'Shown to fans', protected: 'Protected', hidden: 'Hidden' };

export const statusName = (t: Track) => (t.out ? 'Out now' : visName[t.vis]);

// The color of a track says what fans see when they scan it.
export const statusColor = (t: Track) => (t.out ? P.yellow : t.vis === 'hidden' ? P.grey : t.vis === 'protected' ? P.lilac : P.coral);
export const seenColor: Record<Seen, string> = { none: P.grey, secret: P.lilac, out: P.yellow, show: P.coral };

// Each track gets its own shape in dots, from its number (components/Dots.tsx).
export const shapeOf = (id: number) => id;

export const fans = (n: number) => (n === 1 ? '1 fan' : `${n} fans`);
export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

// Hidden looks like no match, protected shows only the label, and once a track is out it is public.
export const seen = (t?: Track | null): Seen =>
  !t ? 'none' : t.out ? 'out' : t.vis === 'hidden' ? 'none' : t.vis === 'protected' ? 'secret' : 'show';

// A fan can join the release list for what they can see and is not out yet.
export const joinable = (t?: Track | null): t is Track => seen(t) === 'show' || seen(t) === 'secret';

// What a screen reader says when a scan finishes.
export function scanSay(t?: Track | null): string {
  const v = seen(t);
  if (v === 'none' || !t) return 'No match. Not in the vault yet. We keep checking.';
  if (v === 'secret') return 'Protected ID. The artist keeps this one secret.';
  if (v === 'out') return `Released: ${t.title} by ${t.artist}.`;
  return `Unreleased ID: ${t.title} by ${t.artist}.`;
}

export function cityTotals(tracks: Track[]) {
  const c: Record<string, number> = {};
  tracks.forEach((t) => Object.entries(t.cities).forEach(([k, v]) => { c[k] = (c[k] ?? 0) + v; }));
  return c;
}

export const weekTotals = (tracks: Track[]) =>
  Array.from({ length: 8 }, (_, i) => tracks.reduce((a, t) => a + (t.week[i] ?? 0), 0));

export const topCity = (c: Record<string, number>) => Object.entries(c).sort((a, b) => b[1] - a[1])[0]?.[0] ?? '-';

export const hhmm = (d: Date) => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;

export function agoName(days: number) {
  if (days <= 0) return 'Today';
  if (days === 1) return 'Yesterday';
  return `${days} days ago`;
}
