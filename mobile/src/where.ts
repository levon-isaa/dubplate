import { useSyncExternalStore } from 'react';
import * as Location from 'expo-location';

// Where you are, so Nights opens on the nights near you.
// The position stays in memory on this phone: it is never saved, and never sent anywhere
// (nights are loaded from Resident Advisor by city, not by position).
export type Where = {
  status: 'unknown' | 'asking' | 'granted' | 'denied'; // unknown: not asked yet, or location is off
  lat?: number;
  lng?: number;
};

let where: Where = { status: 'unknown' };
const subs = new Set<() => void>();
function set(p: Partial<Where>) {
  where = { ...where, ...p };
  subs.forEach((f) => f());
}

export const whereNow = () => where;
export function onWhere(f: () => void) {
  subs.add(f);
  return () => { subs.delete(f); };
}
export const useWhere = () => useSyncExternalStore(onWhere, whereNow);

const within = <T,>(p: Promise<T>, ms: number) =>
  Promise.race([p, new Promise<null>((r) => setTimeout(() => r(null), ms))]);

// Reads the position if you allowed it. ask: shows the iPhone's question if you haven't answered it yet.
let going: Promise<void> | null = null;
export function locate(ask = false) {
  if (going) return going;
  going = (async () => {
    try {
      let p = await Location.getForegroundPermissionsAsync();
      if (p.status === 'undetermined' && ask) {
        set({ status: 'asking' });
        p = await Location.requestForegroundPermissionsAsync();
      }
      if (p.status !== 'granted') { set({ status: p.status === 'denied' ? 'denied' : 'unknown' }); return; }
      set({ status: 'granted' });
      const last = await Location.getLastKnownPositionAsync({ maxAge: 30 * 60 * 1000 });
      if (last) set({ lat: last.coords.latitude, lng: last.coords.longitude });
      const now = await within(Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }), 12000);
      if (now) set({ lat: now.coords.latitude, lng: now.coords.longitude });
    } catch {
      // Keep what we had.
    } finally {
      going = null;
    }
  })();
  return going;
}

type Pt = { lat: number; lng: number };
export const here = (): Pt | null => (where.lat !== undefined && where.lng !== undefined ? { lat: where.lat, lng: where.lng } : null);

// Distance in km, straight line.
export function km(a: Pt, b: Pt) {
  const r = Math.PI / 180;
  const h = Math.sin(((b.lat - a.lat) * r) / 2) ** 2
    + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(((b.lng - a.lng) * r) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
}

export const kmName = (k: number) =>
  k < 0.975 ? `${Math.max(50, Math.round((k * 1000) / 50) * 50)} m` : `${k < 9.95 ? k.toFixed(1) : Math.round(k)} km`;
