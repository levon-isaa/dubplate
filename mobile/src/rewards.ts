import { P } from './theme';
import { Track, seen } from './data';
import type { Hist } from './store';

// Fan rewards, worked out from the fan's own scans.
// Early ear: the first 50 fans to scan an ID get early pre-order access when it comes out.
export const EARLY = 50;

export type Badge = { key: string; name: string; how: string; have: number; need: number; color: string };

export function badges(hist: Hist[], checkins: string[], byId: (id: number | null) => Track | null): Badge[] {
  const found = new Set(hist.filter((h) => seen(byId(h.id)) !== 'none').map((h) => h.id)).size;
  const early = hist.some((h) => h.rank !== undefined && h.rank <= EARLY && seen(byId(h.id)) !== 'none') ? 1 : 0;
  const late = hist.some((h) => h.late) ? 1 : 0;
  // A not-techno scan (a joke) does not earn Night shift.
  const night = hist.some((h) => { const d = new Date(h.at); return !h.vibe && !isNaN(d.getTime()) && d.getHours() < 6; }) ? 1 : 0;
  return [
    { key: 'digger', name: 'Crate digger', how: 'Find 5 different IDs', have: Math.min(found, 5), need: 5, color: P.orange },
    { key: 'early', name: 'Early ear', how: `Be one of the first ${EARLY} to scan an ID`, have: early, need: 1, color: P.lime },
    { key: 'detective', name: 'Detective', how: 'A scan that matched later', have: late, need: 1, color: P.lilac },
    { key: 'night', name: 'Night shift', how: 'Scan between midnight and 6:00', have: night, need: 1, color: P.pink },
    { key: 'regular', name: 'Scene regular', how: 'Check in at 3 events', have: Math.min(checkins.length, 3), need: 3, color: P.mint },
  ];
}

// The fan's place among everyone who scanned this ID, if they are in the early group.
export function earlyRank(hist: Hist[], id: number) {
  const r = hist.filter((h) => h.id === id && h.rank !== undefined).map((h) => h.rank as number);
  const best = r.length ? Math.min(...r) : undefined;
  return best !== undefined && best <= EARLY ? best : undefined;
}
