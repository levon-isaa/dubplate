import type { Recipe } from './synth';

// Synth recipes for the demo tracks. Tempo and key differ between tracks, so look-alikes are unlikely.
// scripts/make-demo-audio.ts turns these into WAV files to play for a test scan, and into the fingerprints
// the app ships with (demoPrints.ts).
const R = (seed: number, bpm: number, root: number): Recipe => ({ seed, bpm, root, seconds: 60 });

export const DEMO_RECIPES: Record<number, Recipe> = {
  1: R(1101, 130, 45),
  2: R(2202, 128, 41),
  3: R(3303, 134, 43),
  4: R(4404, 125, 48),
  5: R(5505, 136, 39),
};

// The unknown ID that fans keep scanning and nobody has uploaded yet.
export const UNKNOWN_RECIPE = R(6606, 132, 46);

// Recipes for "use a demo file" on a plain upload, one after another.
export const demoRecipe = (n: number): Recipe => R(7000 + n * 101, [127, 133, 129, 135][n % 4], [50, 37, 44, 42][n % 4]);

export const DEMO_FILES: Record<number, string> = {
  1: 'hall-tool.wav',
  2: 'sevan-pressure.wav',
  3: 'basalt.wav',
  4: 'night-ferry.wav',
  5: 'mtkvari-loop.wav',
};
export const UNKNOWN_FILE = 'unknown-id.wav';
