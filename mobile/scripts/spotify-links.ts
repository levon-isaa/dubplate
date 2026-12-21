// Finds Death Bell's releases and tracks on Spotify and saves their ids in src/catalog/spotify.json, so ID and
// release pages can say "Listen on Spotify". Runs on this Mac with the Spotify app's keys in ../keys/
// (spotify-client-id.txt, spotify-client-secret.txt); the keys never go into the app.
// A release counts only when the Spotify album's label says Death Bell (Spotify brought the label field back in
// December 2026; title, artist and track count alone matched 2 other labels' albums). Tracks are matched by their
// full title first (versions in brackets count), then by title without brackets, then by track number, each Spotify
// track once. Run it again after make-catalog.ts.
// Run from mobile/: node --import ./scripts/ts-hook.mjs scripts/spotify-links.ts

import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const KEYS = join('..', 'keys');
const key = (f: string) => {
  try { return readFileSync(join(KEYS, f), 'utf8').trim(); } catch { console.log(`Missing ../keys/${f} (see README, "Shazam and Spotify").`); process.exit(1); }
};
const id = key('spotify-client-id.txt');
const secret = key('spotify-client-secret.txt');
const M = JSON.parse(readFileSync('src/catalog/deathbell.json', 'utf8')) as {
  label: string;
  releases: { t: string; a: string; d: string; u: string }[];
  tracks: { id: number; r: number; n: number; t: string; a: string }[];
};

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const tok = await fetch('https://accounts.spotify.com/api/token', {
  method: 'POST',
  headers: { Authorization: `Basic ${Buffer.from(`${id}:${secret}`).toString('base64')}`, 'Content-Type': 'application/x-www-form-urlencoded' },
  body: 'grant_type=client_credentials',
});
if (!tok.ok) { console.log(`Spotify did not accept the keys (HTTP ${tok.status}). Check the two files in keys/.`); process.exit(1); }
const token = ((await tok.json()) as { access_token: string }).access_token;

async function get(path: string): Promise<any> {
  for (let attempt = 0; ; attempt++) {
    const r = await fetch(`https://api.spotify.com/v1${path}`, { headers: { Authorization: `Bearer ${token}` } });
    if (r.status === 429) {
      // Personal apps have a daily quota across all of the account's apps (each album in /albums?ids= counts once);
      // a full run uses about half of it. Stop then, and keep the last spotify.json.
      const body = (await r.json().catch(() => ({}))) as any;
      const wait = Number(r.headers.get('retry-after') ?? 2);
      if (body?.error?.reason === 'QUOTA_EXCEEDED' || wait > 60) {
        console.log(`\nSpotify's daily quota is used up; try again in about ${Math.ceil(wait / 3600)} h. spotify.json was not changed.`);
        process.exit(1);
      }
      if (attempt < 5) { await sleep(1000 * wait); continue; }
    }
    if (!r.ok) throw new Error(`${path}: HTTP ${r.status}`);
    return r.json();
  }
}

// Names compared without accents, case, punctuation, "EP"/"LP" or anything in brackets.
const norm = (x: string) => x.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[øØ]/g, 'o').replace(/^_/, '').toLowerCase();
const bare = (x: string) => norm(x).replace(/\([^)]*\)|\[[^\]]*\]/g, ' ').replace(/\b(ep|lp|e\.p\.)\b/g, ' ').replace(/[^a-z0-9]+/g, ' ').trim();
const words = (x: string) => new Set(bare(x).split(' ').filter(Boolean));
// The whole title, version included: "Message (Heavy mix)" and "Message - Heavy mix" are the same.
const full = (x: string) => norm(x).replace(/[^a-z0-9]+/g, ' ').trim();
const close = (a: string, b: string) => {
  if (bare(a) === bare(b)) return true;
  const A = words(a), B = words(b);
  const common = [...A].filter((w) => B.has(w)).length;
  return common >= Math.max(1, Math.min(A.size, B.size)) && Math.abs(A.size - B.size) <= 1;
};

const out = { built: new Date().toISOString().slice(0, 10), tracks: {} as Record<string, string>, releases: {} as Record<string, string> };
let found = 0, tracksFound = 0;
for (const [ri, r] of M.releases.entries()) {
  const mine = M.tracks.filter((t) => t.r === ri);
  const various = /^various( artists)?$/i.test(r.a) || r.a === M.label;
  const q = `${bare(r.t)}${various ? '' : ` ${bare(r.a)}`}`;
  const res = await get(`/search?type=album&limit=10&q=${encodeURIComponent(q)}`);
  const cands = (res.albums?.items ?? []).filter((a: any) => a && close(a.name, r.t));
  let pick: any = null;
  if (cands.length) {
    const albums = await get(`/albums?ids=${cands.slice(0, 20).map((a: any) => a.id).join(',')}`);
    pick = (albums.albums ?? []).find((a: any) => a && /death\s*bell/i.test(a.label ?? '')) ?? null;
  }
  if (!pick) { process.stdout.write(`\r${ri + 1}/${M.releases.length} releases, ${found} found`); continue; }
  found++;
  out.releases[r.u] = pick.id;
  const items: any[] = pick.tracks?.items ?? [];
  const used = new Set<string>();
  const free = (f: (x: any) => boolean) => items.find((x) => !used.has(x.id) && f(x));
  const take = (t: (typeof mine)[number], m: any) => { used.add(m.id); out.tracks[t.id] = m.id; tracksFound++; };
  const left = mine.filter((t) => { const m = free((x) => full(x.name) === full(t.t)); if (m) take(t, m); return !m; });
  const last = left.filter((t) => { const m = free((x) => close(x.name, t.t)); if (m) take(t, m); return !m; });
  if (items.length === mine.length) for (const t of last) { const m = free((x) => x.track_number === t.n); if (m) take(t, m); }
  process.stdout.write(`\r${ri + 1}/${M.releases.length} releases, ${found} found`);
  await sleep(150);
}
writeFileSync('src/catalog/spotify.json', JSON.stringify(out) + '\n');
console.log(`\nOn Spotify: ${found} of ${M.releases.length} releases, ${tracksFound} of ${M.tracks.length} tracks. Saved src/catalog/spotify.json.`);
