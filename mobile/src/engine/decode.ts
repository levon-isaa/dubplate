// Reads uncompressed WAV and AIFF audio and turns it into mono samples at 8000 Hz, a chunk at a time,
// so a long track never has to sit in memory at full quality.

export type PcmInfo = {
  kind: 'wav' | 'aiff';
  rate: number;
  channels: number;
  bits: number;
  float: boolean;
  big: boolean; // big-endian samples
  start: number; // byte offset of the first sample
  bytes: number; // bytes of sample data
};

// A message that can be shown to the person who picked the file.
export class AudioFormatError extends Error {}

export type ReadAt = (offset: number, length: number) => Promise<Uint8Array>;

const str = (b: Uint8Array, o: number) => String.fromCharCode(b[o], b[o + 1], b[o + 2], b[o + 3]);
const u16le = (b: Uint8Array, o: number) => b[o] | (b[o + 1] << 8);
const u32le = (b: Uint8Array, o: number) => (b[o] | (b[o + 1] << 8) | (b[o + 2] << 16) | (b[o + 3] << 24)) >>> 0;
const u16be = (b: Uint8Array, o: number) => (b[o] << 8) | b[o + 1];
const u32be = (b: Uint8Array, o: number) => ((b[o] << 24) | (b[o + 1] << 16) | (b[o + 2] << 8) | b[o + 3]) >>> 0;

// AIFF stores its sample rate as an 80-bit extended float.
function ext80(b: Uint8Array, o: number) {
  const exp = ((b[o] & 0x7f) << 8) | b[o + 1];
  const hi = u32be(b, o + 2);
  const lo = u32be(b, o + 6);
  if (exp === 0 && hi === 0 && lo === 0) return 0;
  const v = (hi * 4294967296 + lo) * Math.pow(2, exp - 16383 - 63);
  return b[o] & 0x80 ? -v : v;
}

const NOT_AUDIO = 'This file is not a WAV or AIFF file. Export the track as WAV or AIFF and try again.';
const COMPRESSED = 'This file is compressed audio. Export the track as uncompressed WAV or AIFF and try again.';

function check(info: PcmInfo): PcmInfo {
  const okBits = info.float ? info.bits === 32 || info.bits === 64 : [8, 16, 24, 32].includes(info.bits);
  if (!okBits || info.channels < 1 || info.channels > 16 || !(info.rate >= 4000 && info.rate <= 384000)) {
    throw new AudioFormatError('This audio format is not supported. Export the track as 16 or 24-bit WAV or AIFF and try again.');
  }
  if (info.bytes <= 0) throw new AudioFormatError('This file has no audio in it.');
  return info;
}

export async function readInfo(read: ReadAt, size: number): Promise<PcmInfo> {
  if (size < 12) throw new AudioFormatError(NOT_AUDIO);
  const head = await read(0, 12);
  const magic = str(head, 0);
  if (magic === 'RIFF' && str(head, 8) === 'WAVE') return check(await readWav(read, size));
  if (magic === 'FORM' && (str(head, 8) === 'AIFF' || str(head, 8) === 'AIFC')) return check(await readAiff(read, size, str(head, 8) === 'AIFC'));
  if (magic === 'RF64') throw new AudioFormatError('This WAV is over 4 GB. Export a shorter or smaller file and try again.');
  throw new AudioFormatError(NOT_AUDIO);
}

async function readWav(read: ReadAt, size: number): Promise<PcmInfo> {
  let pos = 12;
  let fmt: Omit<PcmInfo, 'start' | 'bytes'> | null = null;
  for (let guard = 0; pos + 8 <= size && guard < 1000; guard++) {
    const ch = await read(pos, 8);
    const id = str(ch, 0);
    const len = u32le(ch, 4);
    if (id === 'fmt ') {
      const f = await read(pos + 8, Math.min(len, 40));
      let code = u16le(f, 0);
      if (code === 0xfffe && len >= 26) code = u16le(f, 24); // WAVE_FORMAT_EXTENSIBLE: the real format is in the sub-format
      if (code !== 1 && code !== 3) throw new AudioFormatError(COMPRESSED);
      fmt = { kind: 'wav', channels: u16le(f, 2), rate: u32le(f, 4), bits: u16le(f, 14), float: code === 3, big: false };
    } else if (id === 'data') {
      if (!fmt) throw new AudioFormatError(NOT_AUDIO);
      const start = pos + 8;
      // Some recorders leave the length at 0 or the maximum while writing. Then the data runs to the end of the file.
      const bytes = len === 0 || len === 0xffffffff || start + len > size ? size - start : len;
      return { ...fmt, start, bytes };
    }
    pos += 8 + len + (len & 1);
  }
  throw new AudioFormatError(NOT_AUDIO);
}

async function readAiff(read: ReadAt, size: number, aifc: boolean): Promise<PcmInfo> {
  let pos = 12;
  let fmt: Omit<PcmInfo, 'start' | 'bytes'> | null = null;
  for (let guard = 0; pos + 8 <= size && guard < 1000; guard++) {
    const ch = await read(pos, 8);
    const id = str(ch, 0);
    const len = u32be(ch, 4);
    if (id === 'COMM') {
      const c = await read(pos + 8, Math.min(len, 26));
      const channels = u16be(c, 0);
      const bits = u16be(c, 6);
      const rate = Math.round(ext80(c, 8));
      let big = true;
      let float = false;
      if (aifc && len >= 22) {
        const comp = str(c, 18);
        if (comp === 'sowt') big = false;
        else if (comp === 'fl32' || comp === 'FL32' || comp === 'fl64' || comp === 'FL64') float = true;
        else if (comp !== 'NONE' && comp !== 'twos') throw new AudioFormatError(COMPRESSED);
      }
      fmt = { kind: 'aiff', channels, rate, bits: float ? (str(c, 18).endsWith('64') ? 64 : 32) : bits, float, big };
    } else if (id === 'SSND') {
      if (!fmt) {
        // COMM usually comes first, but the spec allows any order. Look for it after the sound data.
        const after = pos + 8 + len + (len & 1);
        const rest = await readAiffComm(read, size, after, aifc);
        if (!rest) throw new AudioFormatError(NOT_AUDIO);
        fmt = rest;
      }
      const s = await read(pos + 8, 8);
      const offset = u32be(s, 0);
      const start = pos + 16 + offset;
      const bytes = Math.min(len - 8 - offset, size - start);
      return { ...fmt, start, bytes };
    }
    pos += 8 + len + (len & 1);
  }
  throw new AudioFormatError(NOT_AUDIO);
}

async function readAiffComm(read: ReadAt, size: number, from: number, aifc: boolean) {
  let pos = from;
  for (let guard = 0; pos + 8 <= size && guard < 1000; guard++) {
    const ch = await read(pos, 8);
    const len = u32be(ch, 4);
    if (str(ch, 0) === 'COMM') {
      const c = await read(pos + 8, Math.min(len, 26));
      const comp = aifc && len >= 22 ? str(c, 18) : 'NONE';
      const float = comp.toLowerCase().startsWith('fl');
      if (!float && comp !== 'NONE' && comp !== 'twos' && comp !== 'sowt') throw new AudioFormatError(COMPRESSED);
      return {
        kind: 'aiff' as const, channels: u16be(c, 0), rate: Math.round(ext80(c, 8)),
        bits: float ? (comp.endsWith('64') ? 64 : 32) : u16be(c, 6), float, big: comp !== 'sowt',
      };
    }
    pos += 8 + len + (len & 1);
  }
  return null;
}

// Raw sample bytes to mono floats. Keeps any half-finished frame for the next chunk.
export class PcmReader {
  private carry = new Uint8Array(0);
  private readonly bps: number;
  private readonly frame: number;
  private readonly info: PcmInfo;

  constructor(info: PcmInfo) {
    this.info = info;
    this.bps = info.bits / 8;
    this.frame = this.bps * info.channels;
  }

  push(chunk: Uint8Array): Float32Array {
    let b = chunk;
    if (this.carry.length) {
      b = new Uint8Array(this.carry.length + chunk.length);
      b.set(this.carry);
      b.set(chunk, this.carry.length);
    }
    const frames = Math.floor(b.length / this.frame);
    this.carry = b.slice(frames * this.frame);
    const out = new Float32Array(frames);
    const dv = new DataView(b.buffer, b.byteOffset, frames * this.frame);
    const { channels, bits, float, big, kind } = this.info;
    const le = !big;
    const bps = this.bps;
    const inv = 1 / channels;
    for (let i = 0, o = 0; i < frames; i++) {
      let sum = 0;
      for (let c = 0; c < channels; c++, o += bps) {
        let v: number;
        if (float) v = bits === 32 ? dv.getFloat32(o, le) : dv.getFloat64(o, le);
        else if (bits === 16) v = dv.getInt16(o, le) / 32768;
        else if (bits === 24) {
          const x = le
            ? b[o] | (b[o + 1] << 8) | (b[o + 2] << 16)
            : (b[o] << 16) | (b[o + 1] << 8) | b[o + 2];
          v = ((x << 8) >> 8) / 8388608;
        } else if (bits === 32) v = dv.getInt32(o, le) / 2147483648;
        else v = kind === 'wav' ? (b[o] - 128) / 128 : dv.getInt8(o) / 128; // 8-bit WAV is unsigned, AIFF is signed
        sum += v;
      }
      out[i] = sum * inv;
    }
    return out;
  }
}

// Low-pass and resample to the fingerprint rate. The filter keeps everything below 3 kHz and removes
// what would fold back into it, which is all the fingerprint looks at.
export class Downsampler {
  private h: Float32Array;
  private half: number;
  private step: number;
  private buf = new Float32Array(0);
  private base = 0; // absolute index of buf[0]
  private k = 0; // index of the next output sample

  constructor(src: number, dst = 8000) {
    this.step = src / dst;
    if (src <= dst) {
      this.h = new Float32Array([1]);
      this.half = 0;
      return;
    }
    let n = Math.ceil((3.3 * src) / 2000);
    if (n % 2 === 0) n += 1;
    const fc = 4000 / src;
    const m = (n - 1) / 2;
    const h = new Float32Array(n);
    let sum = 0;
    for (let i = 0; i < n; i++) {
      const x = i - m;
      const sinc = x === 0 ? 2 * fc : Math.sin(2 * Math.PI * fc * x) / (Math.PI * x);
      const w = 0.54 - 0.46 * Math.cos((2 * Math.PI * i) / (n - 1));
      h[i] = sinc * w;
      sum += h[i];
    }
    for (let i = 0; i < n; i++) h[i] /= sum;
    this.h = h;
    this.half = m;
  }

  push(x: Float32Array): Float32Array {
    if (x.length) {
      const nb = new Float32Array(this.buf.length + x.length);
      nb.set(this.buf);
      nb.set(x, this.buf.length);
      this.buf = nb;
    }
    return this.drain(false);
  }

  end(): Float32Array {
    return this.drain(true);
  }

  private drain(final: boolean): Float32Array {
    const { h, half, buf, base, step } = this;
    const avail = base + buf.length;
    const upsample = h.length === 1 && step < 1;
    const maxOut = Math.max(0, Math.ceil(avail / step) - this.k + 1);
    const out = new Float32Array(maxOut);
    let n = 0;
    for (;;) {
      const p = this.k * step;
      if (upsample) {
        const i = Math.floor(p);
        if (i + 1 >= avail && !(final && i < avail)) break;
        const a = buf[i - base] ?? 0;
        const b2 = buf[i + 1 - base] ?? a;
        out[n++] = a + (b2 - a) * (p - i);
      } else {
        const c = Math.round(p);
        if (final ? c >= avail : c + half >= avail) break;
        let s = 0;
        const from = c - half - base;
        for (let j = 0; j < h.length; j++) {
          const idx = from + j;
          if (idx >= 0 && idx < buf.length) s += buf[idx] * h[j];
        }
        out[n++] = s;
      }
      this.k++;
      if (n >= out.length) break;
    }
    const keep = Math.round(this.k * step) - half - 1 - base;
    if (keep > 0) {
      this.buf = buf.slice(Math.min(keep, buf.length));
      this.base += Math.min(keep, buf.length);
    }
    return out.subarray(0, n);
  }
}
