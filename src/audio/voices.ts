import type { InstrumentId } from '../flips/types';

const TINY = 0.0001;

export const hz = (midi: number): number => 440 * Math.pow(2, (midi - 69) / 12);

/** Two seconds of white noise, shared by everything that hisses. */
export function noiseBuffer(ctx: BaseAudioContext): AudioBuffer {
  const b = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const d = b.getChannelData(0);
  let s = 0x2545f491;
  for (let i = 0; i < d.length; i++) {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    d[i] = (s >>> 0) / 2147483648 - 1;
  }
  return b;
}

/** Decaying stereo noise: a room made of arithmetic. In one go it would cost a phone several frames, so it is made in small bites. */
export async function roomImpulse(ctx: BaseAudioContext, seconds: number): Promise<AudioBuffer> {
  const n = Math.floor(ctx.sampleRate * seconds);
  const b = ctx.createBuffer(2, n, ctx.sampleRate);
  let s = 0x9e3779b9;
  for (let c = 0; c < 2; c++) {
    const d = b.getChannelData(c);
    let lp = 0;
    for (let i = 0; i < n; i++) {
      if (i % 9000 === 0) await new Promise((r) => setTimeout(r));
      s ^= s << 13;
      s ^= s >>> 17;
      s ^= s << 5;
      const t = i / n;
      const w = (s >>> 0) / 2147483648 - 1;
      // The tail gets duller as it dies.
      const k = 0.55 - 0.45 * t;
      lp += (w - lp) * k;
      d[i] = lp * Math.pow(1 - t, 2.6) * (i < 400 ? i / 400 : 1);
    }
  }
  return b;
}

/** A knob that is only turned when it has somewhere to go. A curve that has arrived costs nothing. */
export class Dial {
  private at = NaN;

  constructor(private p: AudioParam) {}

  to(x: number, now: number, k: number): void {
    if (Math.abs(x - this.at) <= Math.abs(this.at) * 0.002 + 1e-6) return;
    this.at = x;
    this.p.setTargetAtTime(x, now, k);
  }
}

export interface Note {
  f: number;
  t: number;
  /** Seconds until release starts. */
  dur: number;
  /** 0..1 */
  v: number;
  out: AudioNode;
  detune?: number;
}

/** Attack, hold, release without a single discontinuity. Returns the time the voice may stop. */
function envelope(g: AudioParam, n: Note, peak: number, a: number, sustain: number, decay: number, release: number): number {
  const p = Math.max(peak * n.v, TINY);
  g.setValueAtTime(0, n.t);
  g.linearRampToValueAtTime(p, n.t + a);
  g.setTargetAtTime(p * sustain, n.t + a, decay);
  const off = n.t + Math.max(n.dur, a + 0.01);
  g.setTargetAtTime(0, off, release);
  return off + release * 7;
}

type Voice = (ctx: BaseAudioContext, n: Note) => void;

const osc = (ctx: BaseAudioContext, type: OscillatorType, f: number, n: Note, to: AudioNode, stop: number, cents = 0): OscillatorNode => {
  const o = ctx.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(Math.min(f, 12000), n.t);
  o.detune.setValueAtTime(cents + (n.detune ?? 0), n.t);
  o.connect(to);
  o.start(n.t);
  o.stop(stop);
  return o;
};

export const gain = (ctx: BaseAudioContext, to: AudioNode, v = 0): GainNode => {
  const g = ctx.createGain();
  g.gain.value = v;
  g.connect(to);
  return g;
};

/** Its curve is followed once in 128 samples. Nobody hears the difference to every sample, and that would cost a sine and a cosine each time. */
export const filter = (ctx: BaseAudioContext, type: BiquadFilterType, f: number, q: number, to: AudioNode): BiquadFilterNode => {
  const b = ctx.createBiquadFilter();
  b.type = type;
  b.frequency.automationRate = 'k-rate';
  b.frequency.value = Math.min(f, 16000);
  b.Q.value = q;
  b.connect(to);
  return b;
};

/** Two-operator FM: the backbone of the bells and electric keys. */
const fm = (ratio: number, index: number, peak: number, a: number, decay: number, sustain: number, release: number, idxDecay: number): Voice => (ctx, n) => {
  const g = gain(ctx, n.out);
  const end = envelope(g.gain, n, peak, a, sustain, decay, release);
  const c = osc(ctx, 'sine', n.f, n, g, end);
  const mg = ctx.createGain();
  mg.gain.setValueAtTime(n.f * index * n.v, n.t);
  mg.gain.setTargetAtTime(n.f * index * 0.08, n.t, idxDecay);
  mg.connect(c.frequency);
  osc(ctx, 'sine', n.f * ratio, n, mg, end);
};

const sweep = (type: OscillatorType, detunes: number[], peak: number, from: number, to: number, time: number, q: number, a: number, sustain: number, decay: number, release: number): Voice => (ctx, n) => {
  const g = gain(ctx, n.out);
  const end = envelope(g.gain, n, peak, a, sustain, decay, release);
  const f = filter(ctx, 'lowpass', from, q, g);
  f.frequency.setValueAtTime(Math.min(from * (0.6 + n.v * 0.6), 15000), n.t);
  f.frequency.setTargetAtTime(Math.min(to, 15000), n.t + 0.004, time);
  for (const d of detunes) osc(ctx, type, n.f, n, f, end, d);
};

export const VOICES: Record<InstrumentId, Voice> = {
  pad: sweep('sawtooth', [-9, 7, 0], 0.075, 420, 1300, 0.9, 0.5, 0.5, 0.8, 0.8, 0.5),
  choir: (ctx, n) => {
    const g = gain(ctx, n.out);
    const end = envelope(g.gain, n, 0.3, 0.35, 0.8, 0.6, 0.45);
    // Three formants of an open vowel.
    const src = ctx.createGain();
    for (const [f, q, v] of [[620, 7, 1], [1180, 9, 0.5], [2650, 10, 0.22]] as const) {
      const v1 = gain(ctx, g, v);
      src.connect(filter(ctx, 'bandpass', f, q, v1));
    }
    const vib = ctx.createGain();
    vib.gain.setValueAtTime(0, n.t);
    vib.gain.linearRampToValueAtTime(9, n.t + 0.7);
    osc(ctx, 'sine', 5.1, n, vib, end);
    for (const d of [-8, 6]) vib.connect(osc(ctx, 'sawtooth', n.f, n, src, end, d).detune);
  },
  glass: fm(2.76, 1.3, 0.13, 0.004, 0.5, 0.12, 0.35, 0.18),
  pluck: sweep('triangle', [0, 4], 0.22, 3600, 500, 0.09, 1, 0.003, 0.05, 0.16, 0.09),
  keys: fm(1, 1.5, 0.19, 0.003, 0.55, 0.16, 0.16, 0.22),
  bell: fm(3.51, 2.2, 0.11, 0.002, 0.8, 0.05, 0.5, 0.35),
  saw: sweep('sawtooth', [-11, 11], 0.085, 2600, 900, 0.16, 1.4, 0.006, 0.45, 0.2, 0.09),
  square: sweep('square', [0], 0.075, 3000, 1500, 0.12, 0.8, 0.003, 0.4, 0.12, 0.05),
  organ: (ctx, n) => {
    const g = gain(ctx, n.out);
    const end = envelope(g.gain, n, 0.085, 0.014, 0.85, 0.3, 0.07);
    for (const [r, v] of [[1, 1], [2, 0.55], [3, 0.32], [4, 0.14]] as const) osc(ctx, 'sine', n.f * r, n, gain(ctx, g, v), end);
  },
  brass: sweep('sawtooth', [-6, 5], 0.09, 500, 2300, 0.07, 1.1, 0.03, 0.75, 0.3, 0.09),
  acid: sweep('sawtooth', [0], 0.13, 2700, 260, 0.1, 9, 0.004, 0.5, 0.14, 0.05),
  sub: (ctx, n) => {
    const g = gain(ctx, n.out);
    const end = envelope(g.gain, n, 0.34, 0.012, 0.8, 0.3, 0.07);
    osc(ctx, 'sine', n.f, n, g, end);
    osc(ctx, 'triangle', n.f * 2, n, gain(ctx, g, 0.12), end);
  },
  fm: fm(2, 2.6, 0.13, 0.004, 0.2, 0.3, 0.09, 0.12),
  reed: (ctx, n) => {
    const g = gain(ctx, n.out);
    const end = envelope(g.gain, n, 0.13, 0.04, 0.75, 0.3, 0.09);
    const f = filter(ctx, 'bandpass', Math.min(n.f * 2.4, 4200), 0.9, g);
    osc(ctx, 'square', n.f, n, f, end, -3);
    osc(ctx, 'sawtooth', n.f, n, f, end, 5);
  },
  'music-box': (ctx, n) => {
    const g = gain(ctx, n.out);
    const end = envelope(g.gain, { ...n, dur: 0.05 }, 0.17, 0.002, 0.3, 0.09, 0.32);
    osc(ctx, 'sine', n.f * 2, n, g, end);
    osc(ctx, 'sine', n.f * 8.1, n, gain(ctx, g, 0.13), end);
  },
};

// ------------------------------------------------------------------ percussion

export function kick(ctx: BaseAudioContext, t: number, v: number, out: AudioNode, f = 46): void {
  const g = gain(ctx, out);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(0.62 * v, t + 0.004);
  g.gain.setTargetAtTime(0, t + 0.03, 0.075);
  const o = ctx.createOscillator();
  o.frequency.setValueAtTime(f * 3.6, t);
  o.frequency.exponentialRampToValueAtTime(f, t + 0.085);
  o.connect(g);
  o.start(t);
  o.stop(t + 0.7);
}

export function hiss(
  ctx: BaseAudioContext, buf: AudioBuffer, t: number,
  o: { v: number; type?: BiquadFilterType; f: number; to?: number; q?: number; a?: number; d: number; out: AudioNode; sweep?: number },
): void {
  const g = gain(ctx, o.out);
  const a = o.a ?? 0.002;
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(o.v, t + a);
  g.gain.setTargetAtTime(0, t + a, o.d);
  const f = filter(ctx, o.type ?? 'highpass', o.f, o.q ?? 0.7, g);
  f.frequency.setValueAtTime(o.f, t);
  if (o.to) f.frequency.exponentialRampToValueAtTime(o.to, t + (o.sweep ?? a + o.d * 3));
  const s = ctx.createBufferSource();
  s.buffer = buf;
  s.loop = true;
  s.connect(f);
  // Every hiss reads another part of the tape.
  s.start(t, (t * 0.7317) % 1.4);
  s.stop(t + a + o.d * 8);
}

export function snare(ctx: BaseAudioContext, buf: AudioBuffer, t: number, v: number, out: AudioNode, f = 190): void {
  hiss(ctx, buf, t, { v: 0.2 * v, f: 1700, d: 0.055, out });
  tone(ctx, t, { type: 'triangle', f, to: f * 0.7, v: 0.2 * v, d: 0.045, out });
}

export function tone(ctx: BaseAudioContext, t: number, o: { type?: OscillatorType; f: number; to?: number; v: number; a?: number; d: number; time?: number; out: AudioNode }): void {
  const g = gain(ctx, o.out);
  const a = o.a ?? 0.003;
  const time = o.time ?? a + o.d * 3;
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(o.v, t + a);
  g.gain.setTargetAtTime(0, t + Math.max(a, time - o.d * 3), o.d);
  const s = ctx.createOscillator();
  s.type = o.type ?? 'sine';
  s.frequency.setValueAtTime(Math.max(o.f, 1), t);
  if (o.to) s.frequency.exponentialRampToValueAtTime(Math.max(o.to, 1), t + time);
  s.connect(g);
  s.start(t);
  s.stop(t + time + o.d * 7);
}
