import { Downsampler } from '../engine/decode';

// Microphone audio for one scan, kept in memory at 8000 Hz and thrown away when the scan ends. The last 12 s are
// also kept at the mic's own rate (16 kHz), for Shazam (audio/shazam.ts).
// The capture of the latest scan, for the test hook only (FanScan in screens/Fan.tsx): a test scan launched from
// the Mac saves what the mic heard, so it can be studied there. Normal scans never save audio.
export const testTap: { last: Capture | null } = { last: null };

export class Capture {
  private ds: Downsampler | null = null;
  private rate = 0;
  private raw = new Float32Array(0); // a ring of the last 12 s at this.rate
  private rawN = 0; // samples written to the ring in all
  private buf = new Float32Array(8000 * 16);
  private n = 0;
  private energy = 0;
  private peak = 0; // the loudest sample, at the mic's own rate
  private clipped = 0; // samples at or near full scale
  private rawAll = 0; // samples at the mic's own rate, in all
  level = 0; // 0 to 1, for the sequencer

  reset() {
    testTap.last = this;
    this.ds = null;
    this.rawN = 0;
    this.n = 0;
    this.energy = 0;
    this.peak = 0;
    this.clipped = 0;
    this.rawAll = 0;
    this.level = 0;
  }

  push(data: ArrayBuffer, sampleRate: number, channels: number) {
    const raw = new Float32Array(data, 0, Math.floor(data.byteLength / 4));
    let mono = raw;
    if (channels > 1) {
      mono = new Float32Array(Math.floor(raw.length / channels));
      for (let i = 0; i < mono.length; i++) {
        let s = 0;
        for (let c = 0; c < channels; c++) s += raw[i * channels + c];
        mono[i] = s / channels;
      }
    }
    if (!this.ds || this.rate !== sampleRate) {
      this.ds = new Downsampler(sampleRate);
      this.rate = sampleRate;
      this.raw = new Float32Array(Math.round(sampleRate * 12));
      this.rawN = 0;
    }
    for (let i = 0; i < mono.length; i++) this.raw[(this.rawN + i) % this.raw.length] = mono[i];
    this.rawN += mono.length;
    let e = 0;
    for (let i = 0; i < mono.length; i++) {
      const v = mono[i];
      e += v * v;
      const a = v < 0 ? -v : v;
      if (a > this.peak) this.peak = a;
      if (a >= 0.98) this.clipped++;
    }
    this.rawAll += mono.length;
    const rms = Math.sqrt(e / Math.max(1, mono.length));
    this.level = Math.max(0, Math.min(1, (20 * Math.log10(rms + 1e-9) + 60) / 50));
    const y = this.ds.push(mono);
    if (this.n + y.length > this.buf.length) {
      const nb = new Float32Array(Math.max(this.buf.length * 2, this.n + y.length));
      nb.set(this.buf.subarray(0, this.n));
      this.buf = nb;
    }
    this.buf.set(y, this.n);
    this.n += y.length;
    for (let i = 0; i < y.length; i++) this.energy += y[i] * y[i];
  }

  get seconds() {
    return this.n / 8000;
  }

  // True when the mic heard next to nothing, like a muted or blocked mic.
  get quiet() {
    return this.n === 0 || Math.sqrt(this.energy / this.n) < 0.0005;
  }

  // How loud the scan was: level in dB below full scale, the loudest sample, the share of samples at full scale.
  stats() {
    const rms = this.n ? Math.sqrt(this.energy / this.n) : 0;
    return { db: Math.round(20 * Math.log10(rms + 1e-9)), peak: Math.round(this.peak * 100) / 100, clip: Math.round((this.clipped / Math.max(1, this.rawAll)) * 1e4) / 1e4 };
  }

  last(seconds: number) {
    return this.buf.slice(Math.max(0, this.n - Math.round(seconds * 8000)), this.n);
  }

  all() {
    return this.buf.slice(0, this.n);
  }

  // The last seconds (up to 12) at the mic's own rate.
  recent(seconds: number) {
    const L = this.raw.length;
    const n = Math.min(this.rawN, L, Math.round(seconds * this.rate));
    const x = new Float32Array(n);
    for (let i = 0; i < n; i++) x[i] = this.raw[(this.rawN - n + i) % L];
    return { x, rate: this.rate };
  }
}
