import { Platform } from 'react-native';
import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import { File, Paths } from 'expo-file-system';
import { synthAsync, wav16, type Recipe } from '../engine/synth';

// Plays a demo track out loud, so another phone can scan it. Only demo tracks can be played:
// real uploads are fingerprinted and their audio is never kept.

let player: AudioPlayer | null = null;

export async function playRecipe(recipe: Recipe, onProgress?: (p: number) => void) {
  if (Platform.OS === 'web') throw new Error('Playing demo audio needs the phone app.');
  const f = new File(Paths.cache, `demo-${recipe.seed}-${recipe.bpm}-${recipe.root}-${recipe.seconds}.wav`);
  if (!f.exists) {
    const x = await synthAsync(recipe, 22050, onProgress);
    f.write(wav16(x, 22050));
  }
  await setAudioModeAsync({ playsInSilentMode: true, allowsRecording: false, shouldPlayInBackground: false, interruptionMode: 'doNotMix' });
  stopPlaying();
  player = createAudioPlayer(f.uri);
  player.loop = true;
  player.play();
}

export function stopPlaying() {
  if (!player) return;
  try {
    player.pause();
    player.remove();
  } catch {}
  player = null;
}
