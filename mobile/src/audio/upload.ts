import { File } from 'expo-file-system';
import { AudioFormatError, Downsampler, PcmReader, readInfo } from '../engine/decode';
import { analyze, landmarks, pause } from '../engine/fingerprint';
import { synthAsync, type Recipe } from '../engine/synth';

// Turns an uploaded track into a fingerprint, on the phone. The audio is read in chunks, mixed down to
// 8000 Hz mono, fingerprinted, and never stored.

export type Step = 'read' | 'print' | 'check';
export type Progress = (step: Step, p: number) => void;
export type Printed = { peaks: Int32Array; print: Uint32Array; seconds: number; format: string };

const MAX_MINUTES = 20;

const concat = (parts: Float32Array[]) => {
  const out = new Float32Array(parts.reduce((s, p) => s + p.length, 0));
  let o = 0;
  for (const p of parts) { out.set(p, o); o += p.length; }
  return out;
};

export async function printFile(uri: string, onProgress: Progress): Promise<Printed> {
  const file = new File(uri);
  if (!file.exists) throw new AudioFormatError('The file could not be opened. Pick it again.');
  const size = file.size;
  const h = file.open();
  try {
    const read = async (o: number, n: number) => { h.offset = o; return h.readBytes(n); };
    const info = await readInfo(read, size);
    const seconds = info.bytes / ((info.bits / 8) * info.channels) / info.rate;
    if (seconds > MAX_MINUTES * 60) throw new AudioFormatError(`This file is over ${MAX_MINUTES} minutes long. Upload one track at a time.`);
    if (seconds < 10) throw new AudioFormatError('This file is shorter than 10 seconds. Upload the full track.');
    const pcm = new PcmReader(info);
    const ds = new Downsampler(info.rate);
    const parts: Float32Array[] = [];
    const CH = 1 << 19;
    h.offset = info.start;
    for (let o = 0; o < info.bytes; o += CH) {
      const chunk = await h.readBytes(Math.min(CH, info.bytes - o));
      if (!chunk.length) break;
      parts.push(ds.push(pcm.push(chunk)));
      onProgress('read', o / info.bytes);
      await pause();
    }
    parts.push(ds.end());
    const peaks = await analyze(concat(parts), (p) => onProgress('print', p));
    const format = `${info.kind.toUpperCase()}, ${info.float ? '32-bit float' : `${info.bits}-bit`}, ${(info.rate / 1000).toFixed(info.rate % 1000 ? 1 : 0)} kHz`;
    return { peaks, print: landmarks(peaks), seconds, format };
  } finally {
    h.close();
  }
}

// A demo file: synthesized on the phone, then fingerprinted the same way as a real upload.
export async function printRecipe(recipe: Recipe, onProgress: Progress): Promise<Printed> {
  const x = await synthAsync(recipe, 22050, (p) => onProgress('read', p));
  const ds = new Downsampler(22050);
  const y = concat([ds.push(x), ds.end()]);
  const peaks = await analyze(y, (p) => onProgress('print', p));
  return { peaks, print: landmarks(peaks), seconds: recipe.seconds, format: 'Demo file, made on this phone' };
}
