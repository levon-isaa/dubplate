import { FeedItem, Promo, Track, dayOffset, seen } from './data';
import { CITIES, Ev, LABEL_ID, LiveState, cityEvents, eventsOf, labelByName, personByName } from './live';
import type { EvLite, Heard } from './store';

// Things worked out from what happened on this phone and the live data from Resident Advisor.

// IDs scanned at an event. Only real scans count: there are no made-up tracklists any more.
export type EventItem = { at: string; id: number; dj: string; scans: number };
export function eventItems(eventId: string, heard: Heard[]): EventItem[] {
  const items: EventItem[] = [];
  for (const h of heard) {
    if (h.event !== eventId) continue;
    const it = items.find((i) => i.id === h.id && i.dj === h.dj);
    if (it) it.scans += 1;
    else items.push({ at: h.at, id: h.id, dj: h.dj, scans: 1 });
  }
  return items;
}

// Promo support: for each DJ, the nights where fans scanned the track while the fan marked that DJ as playing.
export type Support = { dj: string; plays: { event: EvLite; scans: number }[]; scans: number };
export function promoSupport(p: Promo, heard: Heard[], evs: Record<string, EvLite>): Support[] {
  return p.djs.map((dj) => {
    const by = new Map<string, number>();
    for (const h of heard) if (h.id === p.track && h.dj === dj) by.set(h.event, (by.get(h.event) ?? 0) + 1);
    const plays = [...by].map(([e, scans]) => ({ event: evs[e] ?? { id: e, name: 'A night', venue: '', city: '', date: '' }, scans }));
    return { dj, plays, scans: plays.reduce((a, x) => a + x.scans, 0) };
  });
}

// Upcoming nights (tonight to 30 days ahead) in our cities, plus those of artists and labels we have pages for.
function upcoming(L: LiveState) {
  const seenIds = new Set<string>();
  const all = [
    ...CITIES.flatMap((c) => cityEvents(L, c)),
    ...Object.values(L.people).flatMap((p) => eventsOf(L, p.next)),
    ...Object.values(L.labels).flatMap((l) => eventsOf(L, l.next)),
  ];
  return all
    .filter((e) => { const off = dayOffset(e.date); if (off < 0 || off > 30 || seenIds.has(e.id)) return false; seenIds.add(e.id); return true; })
    .sort((a, b) => a.date.localeCompare(b.date));
}

const followSets = (follows: string[]) => ({
  artists: follows.filter((k) => k.startsWith('a:')).map((k) => k.slice(2).toLowerCase()),
  labels: follows.filter((k) => k.startsWith('l:')).map((k) => k.slice(2)),
});

// News from who you follow, from this phone: new IDs in the vault and release days. Hidden tracks never show.
export function followedNews(local: FeedItem[], byId: (id: number | null) => Track | null, follows: string[]): FeedItem[] {
  const { artists, labels } = followSets(follows);
  return local.filter((f) => {
    const t = f.track !== undefined ? byId(f.track) : null;
    if (!t || seen(t) === 'none') return false;
    return artists.includes(t.artist.toLowerCase()) || labels.includes(t.label);
  });
}

// Nights coming up (tonight to 30 days ahead, any city) with someone you follow: an artist on the lineup,
// a followed label's own night (from its promoter on RA), or a followed artist's gigs from their RA page.
export type Followed = { e: Ev; who: string };
export function followedNights(L: LiveState, follows: string[]): Followed[] {
  const { artists, labels } = followSets(follows);
  const nightOf = new Map<string, string>();
  for (const n of labels) for (const eid of labelByName(L, n)?.next ?? []) if (!nightOf.has(eid)) nightOf.set(eid, n);
  const out: Followed[] = [];
  for (const e of upcoming(L)) {
    const who = e.artists.find((a) => artists.includes(a.name.toLowerCase()))?.name ?? nightOf.get(e.id);
    if (who) out.push({ e, who });
  }
  for (const a of artists) {
    const p = personByName(L, a);
    for (const e of p ? eventsOf(L, p.next) : []) if (dayOffset(e.date) >= 0 && !out.some((x) => x.e.id === e.id)) out.push({ e, who: p!.name });
  }
  return out.sort((x, y) => x.e.date.localeCompare(y.e.date));
}

// Who to suggest following: the label, its roster on RA, then artists playing soon in the selected city.
export type Suggestion = { kind: 'a' | 'l'; id: string; name: string; sub: string; image?: string };
export function suggestions(L: LiveState, follows: string[], max = 10): Suggestion[] {
  const out: Suggestion[] = [];
  const has = (kind: string, name: string) => follows.includes(`${kind}:${name}`) || out.some((x) => x.kind === kind && x.name.toLowerCase() === name.toLowerCase());
  const lab = L.labels[LABEL_ID];
  if (lab && !has('l', lab.name)) out.push({ kind: 'l', id: lab.id, name: lab.name, sub: `Label, ${lab.city || 'Yerevan'}`, image: lab.image });
  const counts = new Map<string, { id: string; name: string; n: number; date: string; venue: string }>();
  for (const e of cityEvents(L, L.city)) {
    const off = dayOffset(e.date);
    if (off < 0 || off > 30) continue;
    for (const a of e.artists) {
      const c = counts.get(a.id);
      if (c) c.n += 1; else counts.set(a.id, { id: a.id, name: a.name, n: 1, date: e.date, venue: e.venue });
    }
  }
  const soon = [...counts.values()].sort((a, b) => b.n - a.n || a.date.localeCompare(b.date));
  const roster = (lab?.roster ?? []).slice().sort((a, b) => (b.followers ?? 0) - (a.followers ?? 0));
  for (const r of roster.slice(0, 5)) if (!has('a', r.name)) out.push({ kind: 'a', id: r.id, name: r.name, sub: lab!.name, image: r.image });
  for (const a of soon) {
    if (out.length >= max) break;
    if (!has('a', a.name)) out.push({ kind: 'a', id: a.id, name: a.name, sub: `Plays ${a.venue}`, image: L.people[a.id]?.image });
  }
  return out.slice(0, max);
}

// DJs a label can send promos to: its roster, Förm, and DJs on upcoming lineups in Yerevan and Tbilisi.
export function promoDjs(L: LiveState): { name: string; sub: string }[] {
  const out: { name: string; sub: string }[] = [];
  const add = (name: string, sub: string) => { if (!out.some((x) => x.name.toLowerCase() === name.toLowerCase())) out.push({ name, sub }); };
  const lab = L.labels[LABEL_ID];
  add('Förm', 'Death Bell Records');
  for (const r of (lab?.roster ?? []).slice().sort((a, b) => (b.followers ?? 0) - (a.followers ?? 0))) add(r.name, lab!.name);
  for (const c of CITIES) for (const e of cityEvents(L, c)) {
    if (dayOffset(e.date) < 0) continue;
    for (const a of e.artists) add(a.name, `Plays in ${c}`);
  }
  return out.slice(0, 30);
}
