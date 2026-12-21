import { useSyncExternalStore } from 'react';
import { type Where, here, km, locate, onWhere } from './where';
import { AppState } from 'react-native';
import { readJson, writeJson } from './persist';
import { P } from './theme';

// Live scene data: events, venues, artists and labels from Resident Advisor (ra.co).
// RA has no official public API. This uses the GraphQL endpoint its own website uses, with plain requests.
// That is fine for a prototype on one phone. Before launch we need RA's permission or a partner feed.
// What is fetched is cached on the phone (live.json), so screens open at once and work offline.

export const AREAS = { Yerevan: 264, Tbilisi: 188 } as const; // RA areas: Armenia (all), Tbilisi
export type City = keyof typeof AREAS;
export const CITIES: City[] = ['Yerevan', 'Tbilisi'];

export const FORM_ID = '83214'; // Förm on RA
export const LABEL_ID = '17001'; // Death Bell Records, the label
const PROMOTER_OF: Record<string, string> = { [LABEL_ID]: '90929' }; // the promoter that runs the label's nights

export type Ref = { id: string; name: string };
export type Face = Ref & { image?: string; followers?: number };
export type Ev = {
  id: string;
  title: string;
  date: string; // YYYY-MM-DD, the night it is listed for
  start?: string; // HH:MM, venue time
  end?: string;
  venue: string;
  city: string;
  lat?: number;
  lng?: number;
  artists: Ref[]; // lineup names that have an RA page
  extra?: string[]; // lineup names without one
  going?: number;
  promoters?: Ref[];
  about?: string;
  flyer?: string; // the front of the flyer, an image URL
  genres?: string[]; // RA's genre tags. Many club nights have none.
  full?: boolean; // the event page has been fetched, not just its listing
};
export type Person = {
  id: string; name: string; image?: string; followers: number; country?: string; bio?: string; url?: string;
  labels: Ref[]; related: Face[]; next: string[]; past: string[]; at: number;
};
export type Lab = {
  id: string; name: string; image?: string; followers: number; since?: string; city: string; bio?: string;
  roster: Face[]; next: string[]; past: string[]; at: number;
};

type Data = {
  v: 2;
  events: Record<string, Ev>;
  byCity: Record<string, { ids: string[]; at: number }>;
  people: Record<string, Person>;
  labels: Record<string, Lab>;
  names: Record<string, string>; // lowercased artist name -> RA id
  city: City;
  auto?: boolean; // the city follows your location (the default). Off once you pick a city yourself.
};
export type LiveState = Data & { busy: number; error: string };

// ---------- The cache and who listens to it ----------

const empty = (): Data => ({ v: 2, events: {}, byCity: {}, people: {}, labels: {}, names: {}, city: 'Yerevan', auto: true });

// Version 1 had no flyers: keep it, but mark the city lists as old so they load again with flyers.
function load(): LiveState {
  const d = readJson<Data | (Omit<Data, 'v'> & { v: 1 })>('live');
  const data: Data = !d ? empty()
    : d.v === 2 ? { ...empty(), ...d }
    : d.v === 1 ? { ...empty(), ...d, v: 2, byCity: Object.fromEntries(Object.entries(d.byCity).map(([c, x]) => [c, { ...x, at: 0 }])), people: {}, labels: {} }
    : empty();
  return { ...data, busy: 0, error: '' };
}

let state: LiveState = load();
const subs = new Set<() => void>();
let saveT: ReturnType<typeof setTimeout> | null = null;

function set(p: Partial<LiveState>) {
  state = { ...state, ...p };
  subs.forEach((f) => f());
  if (saveT) clearTimeout(saveT);
  saveT = setTimeout(() => writeJson('live', prune(state)), 800);
}

// Keep the cache small: the 500 most recent events, and everything still referenced.
function prune(s: LiveState): Data {
  const { busy: _b, error: _e, ...d } = s;
  const ids = Object.values(d.events).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 500).map((e) => e.id);
  const keep = new Set(ids);
  return { ...d, events: Object.fromEntries(Object.entries(d.events).filter(([id]) => keep.has(id))) };
}

export const live = {
  get: () => state,
  subscribe(f: () => void) { subs.add(f); return () => { subs.delete(f); }; },
};

export function useLive() {
  return useSyncExternalStore(live.subscribe, live.get);
}

export function forgetLive() {
  set({ ...empty(), city: state.city, auto: state.auto });
}

// ---------- Talking to RA ----------

const RA = 'https://ra.co/graphql';
const inflight = new Map<string, Promise<unknown>>();

async function ra<T>(query: string, variables?: Record<string, unknown>): Promise<T> {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), 15000);
  try {
    const r = await fetch(RA, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ query, variables }),
      signal: ctl.signal,
    });
    if (!r.ok) throw new Error(`Resident Advisor answered ${r.status}.`);
    const j = await r.json();
    if (j.errors?.length) throw new Error(j.errors[0]?.message ?? 'Resident Advisor sent an error.');
    return j.data as T;
  } finally {
    clearTimeout(t);
  }
}

// One request per key at a time. busy counts what is loading; error is the last failure, cleared on success.
function job<T>(key: string, run: () => Promise<T>): Promise<T | null> {
  const going = inflight.get(key);
  if (going) return going as Promise<T | null>;
  set({ busy: state.busy + 1 });
  const p = run()
    .then((v) => { set({ busy: state.busy - 1, error: '' }); return v; })
    .catch(() => { set({ busy: state.busy - 1, error: "Can't reach Resident Advisor right now." }); return null; })
    .finally(() => inflight.delete(key));
  inflight.set(key, p);
  return p;
}

const id = (x: string) => (/^\d+$/.test(x) ? x : '0');

type RaVenue = { id?: string; name?: string; area?: { name?: string; country?: { name?: string } }; country?: { name?: string }; location?: { latitude?: number; longitude?: number } } | null;
type RaEvent = {
  id: string; title: string; date: string; startTime?: string; endTime?: string; attending?: number;
  venue?: RaVenue; artists?: Ref[]; lineup?: string; content?: string; promoters?: Ref[];
  images?: { filename?: string; type?: string }[]; genres?: { name?: string }[];
};

const VENUE = 'venue { id name area { name country { name } } location { latitude longitude } }';
const EV = `id title date startTime endTime attending ${VENUE} artists { id name } images { filename type } genres { name }`;

// RA lists Armenia as one area, "All". Our scene there is Yerevan.
function cityOf(v: RaVenue | undefined, fallback: string) {
  const area = v?.area?.name;
  const country = v?.area?.country?.name ?? v?.country?.name;
  if (area && area !== 'All') return area;
  if (country === 'Armenia') return 'Yerevan';
  return country ?? fallback;
}

const hm = (iso?: string) => (iso && iso.length >= 16 ? iso.slice(11, 16) : undefined);
const text = (html?: string | null) => (html ?? '').replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&nbsp;/g, ' ').replace(/\n{3,}/g, '\n\n').trim();

function toEv(e: RaEvent, fallbackCity = ''): Ev {
  const prev = state.events[e.id];
  return {
    ...prev,
    id: e.id,
    title: e.title?.trim() || prev?.title || 'Untitled night',
    date: e.date.slice(0, 10),
    start: hm(e.startTime) ?? prev?.start,
    end: hm(e.endTime) ?? prev?.end,
    venue: e.venue?.name ?? prev?.venue ?? 'TBA',
    city: e.venue ? cityOf(e.venue, fallbackCity || prev?.city || '') : prev?.city ?? fallbackCity,
    lat: e.venue?.location?.latitude ?? prev?.lat,
    lng: e.venue?.location?.longitude ?? prev?.lng,
    artists: e.artists ?? prev?.artists ?? [],
    going: e.attending ?? prev?.going,
    flyer: (e.images?.find((i) => i.type === 'FLYERFRONT') ?? e.images?.[0])?.filename || prev?.flyer,
    genres: e.genres ? e.genres.map((g) => g.name ?? '').filter(Boolean) : prev?.genres,
  };
}

function remember(evs: Ev[], people?: Record<string, Person>) {
  const events = { ...state.events };
  const names = { ...state.names };
  for (const e of evs) {
    events[e.id] = e;
    for (const a of e.artists) names[a.name.toLowerCase()] = a.id;
  }
  for (const p of Object.values(people ?? {})) names[p.name.toLowerCase()] = p.id;
  return { events, names };
}

const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const shift = (days: number) => { const d = new Date(); d.setDate(d.getDate() + days); return ymd(d); };

const STALE = 15 * 60 * 1000;

// A city's nights from two weeks ago to six weeks ahead.
export function refreshCity(city: City, force = false) {
  const had = state.byCity[city];
  if (!force && had && Date.now() - had.at < STALE) return Promise.resolve(null);
  return job(`city:${city}`, async () => {
    const q = `query($f: FilterInputDtoInput){ eventListings(filters: $f, pageSize: 100, page: 1){ data { event { ${EV} } } } }`;
    const d = await ra<{ eventListings: { data: { event: RaEvent }[] } }>(q, {
      f: { areas: { eq: AREAS[city] }, listingDate: { gte: shift(-14), lte: shift(45) } },
    });
    const evs = d.eventListings.data.map((x) => toEv(x.event, city));
    const ids = [...new Set(evs.map((e) => e.id))];
    set({ ...remember(evs), byCity: { ...state.byCity, [city]: { ids, at: Date.now() } } });
  });
}

export function refreshAll(force = false) {
  return Promise.all(CITIES.map((c) => refreshCity(c, force)));
}

// The full event: lineup names without RA pages, the text, promoters, map location.
export function loadEvent(eid: string) {
  if (state.events[eid]?.full) return Promise.resolve(null);
  return job(`event:${eid}`, async () => {
    const d = await ra<{ event: RaEvent | null }>(`{ event(id: ${id(eid)}){ ${EV} lineup content promoters { id name } } }`);
    if (!d.event) return;
    const e = toEv(d.event);
    const tagged = new Set(e.artists.map((a) => a.name.toLowerCase()));
    const extra = (d.event.lineup ?? '')
      .split('\n')
      .filter((l) => !/<artist/i.test(l))
      .map((l) => text(l))
      .filter((l) => l && l.length <= 40 && !/:$/.test(l) && !tagged.has(l.toLowerCase()))
      .slice(0, 16);
    const full: Ev = { ...e, extra, about: text(d.event.content).slice(0, 1500), promoters: d.event.promoters ?? [], full: true };
    set(remember([full]));
  });
}

export function loadArtist(aid: string, force = false) {
  const had = state.people[aid];
  if (!force && had && Date.now() - had.at < STALE * 4) return Promise.resolve(null);
  return job(`artist:${aid}`, async () => {
    type R = {
      artist: {
        id: string; name: string; image?: string; followerCount?: number; contentUrl?: string; country?: { name?: string }; residentCountry?: { name?: string };
        biography?: { blurb?: string } | null; labels?: Ref[]; relatedArtists?: { id: string; name: string; image?: string; followerCount?: number }[];
        next?: RaEvent[]; past?: RaEvent[];
      } | null;
    };
    const d = await ra<R>(`{ artist(id: ${id(aid)}){ id name image followerCount contentUrl country { name } residentCountry { name } biography { blurb }
      labels(limit: 4){ id name } relatedArtists(limit: 8){ id name image followerCount }
      next: events(limit: 8, type: LATEST){ ${EV} } past: events(limit: 6, type: PREVIOUS){ ${EV} } } }`);
    const a = d.artist;
    if (!a) return;
    const next = (a.next ?? []).map((e) => toEv(e));
    const past = (a.past ?? []).map((e) => toEv(e));
    const p: Person = {
      id: a.id, name: a.name, image: a.image || undefined, followers: a.followerCount ?? 0,
      country: a.residentCountry?.name ?? a.country?.name, bio: text(a.biography?.blurb) || undefined, url: a.contentUrl || undefined,
      labels: a.labels ?? [],
      related: (a.relatedArtists ?? []).map((r) => ({ id: r.id, name: r.name, image: r.image || undefined, followers: r.followerCount })),
      next: next.map((e) => e.id), past: past.map((e) => e.id), at: Date.now(),
    };
    set({ ...remember([...next, ...past], { [p.id]: p }), people: { ...state.people, [p.id]: p } });
  });
}

export function loadLabel(lid: string, force = false) {
  const had = state.labels[lid];
  if (!force && had && Date.now() - had.at < STALE * 4) return Promise.resolve(null);
  return job(`label:${lid}`, async () => {
    type R = {
      label: {
        id: string; name: string; imageUrl?: string; followerCount?: number; blurb?: string; dateEstablished?: string;
        area?: { name?: string; country?: { name?: string } }; artists?: { id: string; name: string; image?: string; followerCount?: number }[];
      } | null;
      promoter?: { next?: RaEvent[]; past?: RaEvent[] } | null;
    };
    const pid = PROMOTER_OF[lid];
    const d = await ra<R>(`{ label(id: ${id(lid)}){ id name imageUrl followerCount blurb dateEstablished area { name country { name } }
      artists(limit: 40){ id name image followerCount } }
      ${pid ? `promoter(id: ${pid}){ next: events(limit: 8, type: LATEST){ ${EV} } past: events(limit: 8, type: PREVIOUS){ ${EV} } }` : ''} }`);
    const l = d.label;
    if (!l) return;
    const next = (d.promoter?.next ?? []).map((e) => toEv(e));
    const past = (d.promoter?.past ?? []).map((e) => toEv(e));
    const roster = (l.artists ?? []).map((r) => ({ id: r.id, name: r.name, image: r.image || undefined, followers: r.followerCount }));
    const lab: Lab = {
      id: l.id, name: l.name, image: l.imageUrl || undefined, followers: l.followerCount ?? 0, since: l.dateEstablished || undefined,
      city: cityOf({ area: l.area }, ''), bio: text(l.blurb) || undefined, roster,
      next: next.map((e) => e.id), past: past.map((e) => e.id), at: Date.now(),
    };
    const names = remember([...next, ...past]);
    for (const r of roster) names.names[r.name.toLowerCase()] = r.id;
    set({ ...names, labels: { ...state.labels, [lab.id]: lab } });
  });
}

// An artist typed into an upload: find their RA page by name. Exact names only, so a wrong page never shows.
const plain = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
export async function findArtist(name: string): Promise<string | null> {
  const known = state.names[name.toLowerCase().trim()];
  if (known) return known;
  const r = await job(`find:${name.toLowerCase()}`, () =>
    ra<{ search: { id: string; value: string }[] }>(`{ search(searchTerm: ${JSON.stringify(name.slice(0, 60))}, limit: 8, indices: [ARTIST]){ id value } }`));
  const hit = r?.search.find((x) => x.value.toLowerCase() === name.toLowerCase().trim()) ?? r?.search.find((x) => plain(x.value) === plain(name));
  if (hit) set({ names: { ...state.names, [name.toLowerCase().trim()]: hit.id } });
  return hit?.id ?? null;
}

// Picking a city yourself stops it following your location, until you pick "Near me" again.
export function setCity(city: City) {
  set({ city, auto: false });
  refreshCity(city);
}

// ---------- Near you ----------

// The middle of each city. You count as in a city within 150 km of it.
const CENTER: Record<City, { lat: number; lng: number }> = {
  Yerevan: { lat: 40.1811, lng: 44.5136 },
  Tbilisi: { lat: 41.7151, lng: 44.8271 },
};
const NEAR_KM = 150;

export function nearestCity(p: { lat: number; lng: number }) {
  return CITIES.map((city) => ({ city, km: km(p, CENTER[city]) })).sort((a, b) => a.km - b.km)[0];
}

// Following your location: the city is the one you're in. Outside both, it stays as it was.
function followHere() {
  const p = here();
  if (state.auto === false || !p) return;
  const n = nearestCity(p);
  if (n.km <= NEAR_KM && n.city !== state.city) {
    set({ city: n.city });
    refreshCity(n.city);
  }
}

export function followMe() {
  set({ auto: true });
  followHere();
  return locate(true);
}

// How Nights relates to where you are: near (you're in the city shown), far (outside both cities,
// with the distance to the nearest), or nothing known.
export function nearness(L: LiveState, w: Where): { near: boolean; far?: { city: City; km: number } } {
  if (L.auto === false || w.status !== 'granted' || w.lat === undefined || w.lng === undefined) return { near: false };
  const n = nearestCity({ lat: w.lat, lng: w.lng });
  if (n.km > NEAR_KM) return { near: false, far: n };
  return { near: n.city === L.city };
}

// How far a night is from you, when you're in its city and RA has the venue on the map.
// Some RA venues have wrong map points (thousands of km away): those show no distance.
export function distanceTo(e: Ev, w: Where) {
  if (w.lat === undefined || w.lng === undefined || e.lat === undefined || e.lng === undefined) return undefined;
  const d = km({ lat: w.lat, lng: w.lng }, { lat: e.lat, lng: e.lng });
  return d <= NEAR_KM ? d : undefined;
}

// Fetch what the first screens need, and refresh when the app comes back to the front.
let started = false;
export function startLive() {
  if (started) return;
  started = true;
  refreshAll();
  loadLabel(LABEL_ID);
  loadArtist(FORM_ID);
  onWhere(followHere);
  locate(); // never asks here: Nights asks the first time it opens
  AppState.addEventListener('change', (st) => { if (st === 'active') { refreshAll(); locate(); } });
}

// ---------- Reading the cache ----------

// Dubplate is for the techno scene, and RA lists every night in a city (pop and house parties, hip-hop,
// jam sessions, even fight screenings). A city's nights keep only techno:
// - A night with genres on RA stays when one is techno or close to it (industrial, electro, EBM, acid).
// - A night without genres (Bassiani, KHIDI and Mtkvarze tag none) stays at the scene's clubs below,
//   or when at least half of its lineup also plays nights that stay.
// Nights of artists and labels you follow are not filtered.
const TECHNO = /techno|industrial|^electro$|^ebm$|acid/i;
const vkey = (v: string) => v.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const CLUBS = new Set(['Bassiani', 'KHIDI', 'Mtkvarze', 'Left Bank', 'Tbili Orgia', 'Cafe Gallery', 'The How', 'Hayfilm Cluster', 'Hayfilm Studio'].map(vkey));
const technoCache = new WeakMap<Record<string, Ev>, Set<string>>();
export function technoIds(events: Record<string, Ev>): Set<string> {
  const had = technoCache.get(events);
  if (had) return had;
  const all = Object.values(events);
  const tagged = (e: Ev) => !!e.genres?.length;
  const yes = new Set(all.filter((e) => (tagged(e) ? e.genres!.some((g) => TECHNO.test(g)) : CLUBS.has(vkey(e.venue)))).map((e) => e.id));
  const djs = new Set(all.filter((e) => yes.has(e.id)).flatMap((e) => e.artists.map((a) => a.id)));
  const scene = (e: Ev) => e.artists.length > 0 && e.artists.filter((a) => djs.has(a.id)).length * 2 >= e.artists.length;
  for (const e of all) if (!yes.has(e.id) && !tagged(e) && scene(e)) yes.add(e.id);
  technoCache.set(events, yes);
  return yes;
}

export function cityEvents(s: LiveState, city: string): Ev[] {
  const ids = s.byCity[city]?.ids ?? [];
  const techno = technoIds(s.events);
  return ids.filter((x) => techno.has(x)).map((x) => s.events[x]).filter((e): e is Ev => !!e).sort((a, b) => a.date.localeCompare(b.date) || (a.start ?? '').localeCompare(b.start ?? ''));
}

export const eventsOf = (s: LiveState, ids: string[]) => ids.map((x) => s.events[x]).filter((e): e is Ev => !!e);

export const personByName = (s: LiveState, name: string): Person | undefined => {
  const pid = s.names[name.toLowerCase().trim()];
  return pid ? s.people[pid] : undefined;
};

// The picture for an artist we know only by name: from their page, a roster or a related list.
export function faceOf(s: LiveState, name: string): string | undefined {
  const pid = s.names[name.toLowerCase().trim()];
  if (!pid) return undefined;
  if (s.people[pid]?.image) return s.people[pid].image;
  for (const l of Object.values(s.labels)) { const r = l.roster.find((x) => x.id === pid); if (r?.image) return r.image; }
  for (const p of Object.values(s.people)) { const r = p.related.find((x) => x.id === pid); if (r?.image) return r.image; }
  return undefined;
}

export const labelByName = (s: LiveState, name: string) => Object.values(s.labels).find((l) => l.name.toLowerCase() === name.toLowerCase());

// Stable colors: Förm is orange and Death Bell lime, as before. Everyone else gets one from their id.
const SWATCH = [P.coral, P.orange, P.lilac, P.mint, P.yellow, P.pink, P.lime, P.white];
export function colorOf(key: string, name = '') {
  if (key === FORM_ID || name === 'Förm') return P.orange;
  if (key === LABEL_ID || name === 'Death Bell Records') return P.lime;
  let h = 7;
  for (const c of key || name) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return SWATCH[h % SWATCH.length];
}
export const evColor = (eid: string) => colorOf(`e${eid}`);

export const raUrl = (path: string) => `https://ra.co${path}`;

// "Updated 4 min ago", for the line that says where the data comes from.
export function updatedName(at?: number) {
  if (!at) return 'Not loaded yet';
  const min = Math.floor((Date.now() - at) / 60000);
  if (min < 1) return 'Updated just now';
  if (min < 60) return `Updated ${min} min ago`;
  if (min < 24 * 60) return `Updated ${Math.floor(min / 60)} h ago`;
  return `Updated ${Math.floor(min / (24 * 60))} days ago`;
}
