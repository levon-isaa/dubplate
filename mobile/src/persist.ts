import { Platform } from 'react-native';
import { Directory, File, Paths } from 'expo-file-system';

// Everything the app keeps lives in Documents/dubplate on this phone:
//   accounts.json         the accounts made on this phone, and who is signed in (src/auth.ts)
//   live.json             the last events, artists and labels fetched from Resident Advisor
//   u/<account>/          each account's own data:
//     state.json          what the app knows (tracks, scans, lists, follows, promos)
//     fp/<id>.bin         fingerprints of tracks uploaded on this phone
//     q/<scan>.bin        fingerprints of scans that found no match, checked again on every upload
// Audio is never stored. The web preview keeps nothing.

const web = Platform.OS === 'web';
const root = () => new Directory(Paths.document, 'dubplate');

function dir(name?: string) {
  const d = name ? new Directory(root(), name) : root();
  if (!d.exists) d.create({ intermediates: true, idempotent: true });
  return d;
}

// The signed-in account's folder. Set by src/auth.ts before the app's data loads.
let user: string | null = null;
export function setUser(id: string | null) { user = id; }
const userRoot = () => (user ? new Directory(root(), 'u', user) : root());
function mine(name?: string) {
  const d = name ? new Directory(userRoot(), name) : userRoot();
  if (!d.exists) d.create({ intermediates: true, idempotent: true });
  return d;
}

// Before accounts, the app's data sat right in Documents/dubplate. The first account made on
// the phone takes it over, so nothing scanned or uploaded is lost.
export function adoptLegacy(id: string) {
  if (web) return;
  try {
    const to = new Directory(root(), 'u', id);
    const state = new File(root(), 'state.json');
    if (!state.exists) return;
    if (!to.exists) to.create({ intermediates: true, idempotent: true });
    state.move(to);
    for (const name of ['fp', 'q']) {
      const d = new Directory(root(), name);
      if (d.exists) d.move(to);
    }
  } catch {}
}

export function readJson<T>(name: string): T | null {
  if (web) return null;
  try {
    const f = new File(dir(), `${name}.json`);
    return f.exists ? (JSON.parse(f.textSync()) as T) : null;
  } catch {
    return null;
  }
}

export function writeJson(name: string, value: unknown) {
  if (web) return;
  try {
    new File(dir(), `${name}.json`).write(JSON.stringify(value));
  } catch {}
}

export function readState<T>(): T | null {
  if (web) return null;
  try {
    const f = new File(mine(), 'state.json');
    return f.exists ? (JSON.parse(f.textSync()) as T) : null;
  } catch {
    return null;
  }
}

export function writeState(state: unknown) {
  if (web) return;
  try {
    new File(mine(), 'state.json').write(JSON.stringify(state));
  } catch {}
}

export function readBin(folder: 'fp' | 'q', name: string | number): Uint8Array | null {
  if (web) return null;
  try {
    const f = new File(mine(folder), `${name}.bin`);
    return f.exists ? f.bytesSync() : null;
  } catch {
    return null;
  }
}

export function writeBin(folder: 'fp' | 'q', name: string | number, bytes: Uint8Array) {
  if (web) return;
  try {
    new File(mine(folder), `${name}.bin`).write(bytes);
  } catch {}
}

export function removeBin(folder: 'fp' | 'q', name: string | number) {
  if (web) return;
  try {
    const f = new File(mine(folder), `${name}.bin`);
    if (f.exists) f.delete();
  } catch {}
}

// "Start the demo over": removes the signed-in account's data. The account itself stays.
export function clearAll() {
  if (web) return;
  try {
    const d = userRoot();
    if (d.exists) d.delete();
  } catch {}
}

export function deleteFile(uri: string) {
  if (web) return;
  try {
    const f = new File(uri);
    if (f.exists) f.delete();
  } catch {}
}
