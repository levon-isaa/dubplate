import { fromBase64 } from '../engine/b64';
import { DEMO_PRINTS } from '../engine/demoPrints';
import { FP } from '../engine/fingerprint';
import { VaultIndex, bytesToPrint, printToBytes, type Match } from '../engine/matcher';
import { readBin, removeBin, writeBin } from '../persist';

// The vault's fingerprint index, on this phone. Demo tracks come with the app; uploads are fingerprinted here.
export const vault = new VaultIndex();

let loaded = false;
// Runs when an account opens: the demo prints once, then this account's own uploads only.
export function loadVault(uploadIds: number[]) {
  if (!loaded) {
    loaded = true;
    for (const [id, b64] of Object.entries(DEMO_PRINTS)) vault.add(Number(id), bytesToPrint(fromBase64(b64)));
  }
  resetVault();
  for (const id of uploadIds) {
    const b = readBin('fp', id);
    if (b) vault.add(id, bytesToPrint(b));
  }
}

// Back to the demo tracks only.
export function resetVault() {
  for (const id of vault.ids()) if (!(id in DEMO_PRINTS)) vault.remove(id);
}

export function savePrint(id: number, print: Uint32Array) {
  vault.add(id, print);
  writeBin('fp', id, printToBytes(print));
}

export function dropPrint(id: number) {
  vault.remove(id);
  removeBin('fp', id);
}

// A scan with no match keeps its peaks (never the audio), so it can be checked again on later uploads.
export function saveQuery(k: number, peaks: Int32Array) {
  writeBin('q', k, new Uint8Array(peaks.buffer.slice(peaks.byteOffset, peaks.byteOffset + peaks.byteLength)));
}
export function loadQuery(k: number): Int32Array | null {
  const b = readBin('q', k);
  return b ? new Int32Array(b.buffer.slice(b.byteOffset, b.byteOffset + (b.byteLength & ~3))) : null;
}
export function dropQuery(k: number) {
  removeBin('q', k);
}

const FRAMES_PER_SECOND = FP.rate / FP.hop;

// Peaks between two times, shifted to start at zero.
export function windowOf(pk: Int32Array, from: number, to: number) {
  const a = Math.round(from * FRAMES_PER_SECOND);
  const b = Math.round(to * FRAMES_PER_SECOND);
  const out: number[] = [];
  for (let i = 0; i < pk.length; i += 2) if (pk[i] >= a && pk[i] < b) out.push(pk[i] - a, pk[i + 1]);
  return Int32Array.from(out);
}

export const peaksSeconds = (pk: Int32Array) => (pk.length ? (pk[pk.length - 2] + 1) / FRAMES_PER_SECOND : 0);

// Checks peaks in 8 s windows, 2 s apart, and returns the best match (or the best near-miss).
// all: false leaves out the released catalog, for checking old scans against a new upload.
export function identifyLong(pk: Int32Array, all = true): Match {
  const len = peaksSeconds(pk);
  let best: Match = { id: null, cand: null, lead: null, speed: 1, score: 0, next: 0, at: 0 };
  for (let s = 0; ; s += 2) {
    const m = vault.identify(windowOf(pk, s, s + 8), true, all);
    const better = m.id !== null ? best.id === null || m.score > best.score : best.id === null && m.score > best.score;
    if (better) best = m;
    if (s + 8 >= len) break;
  }
  return best;
}
