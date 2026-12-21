// Lets a scan hear music that plays on the same iPhone (Dec 2026, the owner scanned a track playing on the phone).
// expo-audio's audio stream sets the iOS audio session to .record, which stops every other app's audio as soon as
// a scan starts, so the phone heard only the room. This changes it to .playAndRecord with .mixWithOthers: Spotify,
// Bandcamp or Safari keep playing, on the speaker (.defaultToSpeaker) or on Bluetooth headphones if they are on
// (.allowBluetoothA2DP; the phone's mic cannot hear those). The mode stays .measurement (no gain control or other
// processing on the mic, as before). Runs after npm install (package.json "postinstall"), and is safe to run again.

import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const file = fileURLToPath(new URL('../node_modules/expo-audio/ios/AudioStream.swift', import.meta.url));
const from = 'try session.setCategory(.record, mode: .measurement)';
const to = 'try session.setCategory(.playAndRecord, mode: .measurement, options: [.mixWithOthers, .defaultToSpeaker, .allowBluetoothA2DP]) // Dubplate: scripts/patch-expo-audio.mjs';

const src = readFileSync(file, 'utf8');
if (src.includes(to)) {
  console.log('expo-audio: already patched (scans let other apps keep playing).');
} else if (src.split(from).length === 2) {
  writeFileSync(file, src.replace(from, to));
  console.log('expo-audio: patched, scans let other apps keep playing.');
} else {
  console.error(`expo-audio: could not find "${from}" in ${file}. expo-audio changed: update scripts/patch-expo-audio.mjs, or scans will stop music playing on the phone.`);
  process.exit(1);
}
