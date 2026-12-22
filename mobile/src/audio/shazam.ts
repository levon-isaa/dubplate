import { Platform } from 'react-native';
import { requireOptionalNativeModule } from 'expo';
import { toBase64 } from '../engine/b64';
import type { Track } from '../data';

// Shazam's catalog, for released music outside Dubplate's catalogs. A scan asks it only when Dubplate's own engine
// finds nothing, so an unreleased track (which Shazam cannot know) always wins. ShazamKit (modules/dubplate-shazam)
// makes a signature on the phone and sends only that to Apple, never the audio. It needs the ShazamKit App Service
// on the app's identifier (a paid Apple Developer account); until then every answer is an error and the scan ends
// as no match, as before.

type Raw = {
  title?: string; artist?: string; isrc?: string; shazamId?: string; art?: string; apple?: string; web?: string;
  none?: boolean; error?: string; code?: number; domain?: string;
};
const Native = Platform.OS === 'ios'
  ? requireOptionalNativeModule<{ match(pcm: string, sampleRate: number): Promise<Raw>; classify?(pcm: string, sampleRate: number): Promise<Record<string, number | string>>; audioRoute(): AudioRoute; testPlay(path: string): boolean; testStop(): void }>('DubplateShazam')
  : null;

// What iOS reports about sound during a scan (category, mode, mic and speaker, another app playing, volume).
export type AudioRoute = { category: string; mode: string; inputs: string[]; outputs: string[]; otherAudio: boolean; volume: number; gain: number };
export function audioRoute(): AudioRoute | null {
  try { return Native?.audioRoute?.() ?? null; } catch { return null; }
}

// Test hook only (FanScan in screens/Fan.tsx): plays a file through the scan's own sound session, and stops it.
export function testPlay(path: string): boolean {
  try { return Native?.testPlay?.(path) ?? false; } catch { return false; }
}
export function testStop() {
  try { Native?.testStop?.(); } catch {}
}

export type ShazamHit = { title: string; artist: string; isrc?: string; key: string; art?: string; apple?: string; web?: string };

// The last error, for the dev log and the README's notes. Null after a clean answer.
export let shazamError: string | null = null;

// After an error or a timeout, scans skip Shazam for 10 minutes, so a no-match does not keep waiting for an answer
// that will not come (without the App Service Apple answers every request with ShazamKit error 202, after about 2 s).
const PAUSE_MS = 10 * 60_000;
let pausedUntil = 0;
const fail = (why: string) => { shazamError = why; pausedUntil = Date.now() + PAUSE_MS; return null; };

// 16-bit little-endian samples as base64, the way the native module takes audio.
function pcm16(x: Float32Array): string {
  const pcm = new Uint8Array(x.length * 2);
  const dv = new DataView(pcm.buffer);
  for (let i = 0; i < x.length; i++) dv.setInt16(i * 2, Math.round(Math.max(-1, Math.min(1, x[i])) * 32767), true);
  return toBase64(pcm);
}

// What Apple's built-in sound classifier hears (src/audio/techno.ts): class -> mean confidence. Runs on the phone
// (SoundAnalysis), nothing is sent. Null where it cannot run (no native module, an error, or over timeoutMs).
export async function classifySound(x: Float32Array, rate: number, timeoutMs = 3000): Promise<Record<string, number> | null> {
  if (!Native?.classify || !rate || x.length < rate * 3) return null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const r = await Promise.race([
      Native.classify(pcm16(x), rate),
      new Promise<null>((res) => { timer = setTimeout(() => res(null), timeoutMs); }),
    ]);
    if (!r || typeof r.error === 'string') { if (__DEV__) console.log('Sound classifier:', r?.error ?? 'timed out'); return null; }
    const out: Record<string, number> = {};
    for (const [k, v] of Object.entries(r)) if (typeof v === 'number') out[k] = v;
    return out;
  } catch (e) {
    if (__DEV__) console.log('Sound classifier failed', e);
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function shazam(x: Float32Array, rate: number, timeoutMs = 8000): Promise<ShazamHit | null> {
  if (!Native || !rate || x.length < rate * 3 || Date.now() < pausedUntil) return null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const r = await Promise.race([
      Native.match(pcm16(x), rate),
      new Promise<null>((res) => { timer = setTimeout(() => res(null), timeoutMs); }),
    ]);
    if (!r) return fail('timed out');
    if (r.error) {
      if (__DEV__) console.log(`Shazam: ${r.domain ?? ''} ${r.code ?? ''}: ${r.error}`);
      return fail(`${r.domain ?? ''} ${r.code ?? ''}: ${r.error}`.trim());
    }
    shazamError = null;
    if (r.none || !r.title) return null;
    return {
      title: r.title, artist: r.artist ?? '', isrc: r.isrc || undefined, key: r.shazamId || r.isrc || `${r.artist}|${r.title}`,
      art: r.art || undefined, apple: r.apple || undefined, web: r.web || undefined,
    };
  } catch (e) {
    if (__DEV__) console.log('Shazam failed', e);
    return fail(String(e));
  } finally {
    clearTimeout(timer);
  }
}

// Ids for these tracks start at 5 billion: above Bandcamp's track ids, below upload ids (milliseconds).
export const EXT_BASE = 5_000_000_000;

// A Shazam match as a Track: released, no label on Dubplate, no scans yet. The same song always gets the same id.
export function shazamTrack(h: ShazamHit): Track {
  let x = 2166136261;
  for (let i = 0; i < h.key.length; i++) x = Math.imul(x ^ h.key.charCodeAt(i), 16777619);
  return {
    id: EXT_BASE + (x >>> 0), title: h.title, artist: h.artist, label: '', vis: 'show', out: true, scans: 0, wait: 0,
    week: [0, 0, 0, 0, 0, 0, 0, 0], cities: {}, ext: { art: h.art, apple: h.apple, web: h.web, isrc: h.isrc },
  };
}
