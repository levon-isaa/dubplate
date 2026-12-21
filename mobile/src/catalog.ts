import { Platform } from 'react-native';
import { Asset } from 'expo-asset';
import { File } from 'expo-file-system';
import meta from './catalog/deathbell.json';
import spotify from './catalog/spotify.json';
import { CatalogIndex } from './engine/catalog';
import type { Track } from './data';

// The label's released catalog: every track Death Bell Records has out on Bandcamp, with real titles, artists,
// dates and covers. The fingerprints were made on a computer from the released audio (scripts/make-catalog.ts);
// the audio is not in the app. A scan of one of these tracks matches as OUT NOW.

// t title, c catalog number (DBR061), a artist, d release date, u its page on the label's Bandcamp, art cover id.
export type Release = { t: string; c?: string; a: string; d: string; u: string; art: number };
// same: a track released twice (on its EP and a compilation) is fingerprinted once; scans match that id.
type Entry = { id: number; r: number; n: number; t: string; a: string; s: number; same?: number };
const M = meta as { label: string; site: string; built: string; releases: Release[]; tracks: Entry[] };

export const CATALOG_LABEL = M.label;
export const RELEASES = M.releases; // newest first
const byId = new Map(M.tracks.map((t) => [t.id, t]));
const byRelease = new Map<string, Entry[]>();
for (const t of M.tracks) {
  const u = M.releases[t.r].u;
  byRelease.set(u, [...(byRelease.get(u) ?? []), t]);
}

export const releaseUrl = (r: Release) => M.site + r.u;

// The catalog on Spotify, where the label has it there: track and album ids by Bandcamp track id and release path,
// found on a computer (scripts/spotify-links.ts). Empty until that runs.
const SP = spotify as { tracks: Record<string, string>; releases: Record<string, string> };
export const spotifyTrackUrl = (id: number) => (SP.tracks[id] ? `https://open.spotify.com/track/${SP.tracks[id]}` : undefined);
export const spotifyAlbumUrl = (u: string) => (SP.releases[u] ? `https://open.spotify.com/album/${SP.releases[u]}` : undefined);
export const releaseCover = (r: Release, big = false) => `https://f4.bcbits.com/img/a${r.art}_${big ? 10 : 2}.jpg`;
export const releaseOf = (u: string) => M.releases.find((r) => r.u === u);
export const releaseByUrl = (url: string) => M.releases.find((r) => releaseUrl(r) === url);
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
// "14 Apr 2026"
export const releaseDate = (d: string) => (d ? `${Number(d.slice(8, 10))} ${MONTHS[Number(d.slice(5, 7)) - 1]} ${d.slice(0, 4)}` : '');
export const minutes = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
export const lengthOf = (id: number) => byId.get(id)?.s ?? 0;
export const yearOf = (date: string) => date.slice(0, 4);
// The artists in a credit like "Tøtal, KamavoSian" or "Pøl, Hedström & Pflug".
export const artistsOf = (a: string) => a.split(/\s*(?:,|&)\s*/).map((x) => x.trim()).filter(Boolean);

const asTrack = (c: Entry): Track => {
  const r = M.releases[c.r];
  return {
    id: c.id, title: c.t, artist: c.a, label: M.label, vis: 'show', out: true, scans: 0, wait: 0,
    week: [0, 0, 0, 0, 0, 0, 0, 0], cities: {}, release: { title: r.t, url: releaseUrl(r), art: r.art, date: r.d },
  };
};

// A catalog track as a Track with no scans yet, or null if the id is not in the catalog.
export function catalogTrack(id: number | null | undefined): Track | null {
  const c = id == null ? undefined : byId.get(id);
  return c ? asTrack(c) : null;
}

export const releaseTracks = (u: string) => (byRelease.get(u) ?? []).slice().sort((a, b) => a.n - b.n).map(asTrack);

// Names compared without accents, case or a leading underscore: "_förm" is Förm, "Tøtal" is Total.
const norm = (x: string) => x.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[øØ]/g, 'o').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const SPLIT = /\s*(?:,|&|\+|\band\b|\bx\b|\bvs\.?|\bfeat\.?|\bft\.?|\bfeaturing\b)\s*/i;
const credits = new Map<number, string[]>();
for (const t of M.tracks) {
  const names = t.a.split(SPLIT).map(norm);
  // Remixes, edits and versions credit the remixer in the title: "Son (Tøtal Remix)".
  for (const m of t.t.matchAll(/\(([^()]+?)\s+(?:remix|rework|edit|version|mix|dub)\)/gi)) names.push(...m[1].split(SPLIT).map(norm));
  credits.set(t.id, names.filter(Boolean));
}

// Tracks an artist made, played on or remixed, newest first.
export function catalogByArtist(name: string): Track[] {
  const n = norm(name);
  if (!n) return [];
  return M.tracks.filter((t) => credits.get(t.id)?.includes(n)).map(asTrack);
}

// The fingerprint index, loaded once from the file that ships with the app. Null on the web or if it fails.
let index: Promise<CatalogIndex | null> | null = null;
// How loading went, saved with each scan (Hist.mic.cat): the number of tracks, or the error.
export let catalogStatus = 'not loaded yet';
export function loadCatalog() {
  if (!index) {
    index = (async () => {
      if (Platform.OS === 'web') return null;
      try {
        const a = Asset.fromModule(require('../assets/catalog/deathbell.bin'));
        catalogStatus = `loading ${a.uri}`;
        await a.downloadAsync();
        const c = new CatalogIndex(await new File(a.localUri ?? a.uri).bytes());
        catalogStatus = `${c.slots} tracks`;
        return c;
      } catch (e) {
        catalogStatus = `failed: ${String(e)} (${catalogStatus})`;
        console.warn('The released catalog did not load', e);
        return null;
      }
    })();
  }
  return index;
}
