import type { EngineVoice } from '../render/cars';
import { clamp } from '../core/math';
import { Dial, filter, gain } from './voices';

interface Tuning {
  a: OscillatorType;
  b: OscillatorType;
  /** Hz at standstill and per m/s. */
  base: number;
  per: number;
  ratio: number;
  filter: number;
  noise: number;
  noiseF: number;
  /** Rattle depth and its speed per m/s. */
  chop: number;
  chopPer: number;
  gain: number;
}

const T: Record<EngineVoice, Tuning> = {
  motor: { a: 'sawtooth', b: 'square', base: 38, per: 0.95, ratio: 0.5, filter: 620, noise: 0.05, noiseF: 900, chop: 0.25, chopPer: 0.35, gain: 0.13 },
  cart: { a: 'triangle', b: 'square', base: 90, per: 0.5, ratio: 1.51, filter: 1500, noise: 0.34, noiseF: 2600, chop: 0.8, chopPer: 0.28, gain: 0.08 },
  jet: { a: 'sawtooth', b: 'sawtooth', base: 55, per: 0.7, ratio: 1.005, filter: 420, noise: 0.42, noiseF: 700, chop: 0.08, chopPer: 0.2, gain: 0.13 },
  squeak: { a: 'sine', b: 'triangle', base: 230, per: 2.2, ratio: 1.5, filter: 2400, noise: 0.03, noiseF: 1200, chop: 0.7, chopPer: 0.09, gain: 0.05 },
  hum: { a: 'sine', b: 'triangle', base: 70, per: 0.8, ratio: 2.01, filter: 900, noise: 0.04, noiseF: 500, chop: 0.12, chopPer: 0.1, gain: 0.16 },
  clockwork: { a: 'square', b: 'triangle', base: 60, per: 0.55, ratio: 3, filter: 1300, noise: 0.18, noiseF: 4200, chop: 0.92, chopPer: 0.2, gain: 0.07 },
  bubble: { a: 'sine', b: 'sine', base: 95, per: 1.1, ratio: 1.33, filter: 700, noise: 0.10, noiseF: 420, chop: 0.75, chopPer: 0.14, gain: 0.15 },
  paper: { a: 'triangle', b: 'sine', base: 120, per: 0.4, ratio: 0.5, filter: 500, noise: 0.38, noiseF: 1500, chop: 0.55, chopPer: 0.16, gain: 0.05 },
  organ: { a: 'square', b: 'sawtooth', base: 55, per: 1.0, ratio: 2, filter: 1100, noise: 0.02, noiseF: 900, chop: 0.05, chopPer: 0.2, gain: 0.07 },
  purr: { a: 'sawtooth', b: 'triangle', base: 30, per: 0.4, ratio: 1.5, filter: 300, noise: 0.12, noiseF: 260, chop: 0.7, chopPer: 0.17, gain: 0.17 },
};

/** Continuous sound under the car. Two oscillators, a hiss and a rattle, re-tuned per form. */
export class EngineSound {
  private out: GainNode;
  private wind: GainNode;
  private a: OscillatorNode;
  private b: OscillatorNode;
  private dials: Record<'a' | 'b' | 'lp' | 'bp' | 'hiss' | 'rate' | 'depth' | 'out' | 'wind', Dial>;
  private voice: EngineVoice = 'motor';
  private swap = 0;
  /** An engine that has been silent for a while is taken off the desk, and then it costs nothing. */
  private until = 0;
  private plugged = true;

  constructor(
    private ctx: AudioContext,
    private dest: AudioNode,
    noise: AudioBuffer,
  ) {
    this.out = gain(ctx, dest);
    const trem = gain(ctx, this.out, 1);
    const lp = filter(ctx, 'lowpass', 600, 1.6, trem);
    const osc = (type: OscillatorType, v?: number): OscillatorNode => {
      const o = ctx.createOscillator();
      o.type = type;
      o.frequency.automationRate = 'k-rate';
      if (v) o.connect(gain(ctx, lp, v));
      o.start();
      return o;
    };
    this.a = osc(T.motor.a, 0.6);
    this.b = osc(T.motor.b, 0.4);
    const hiss = gain(ctx, trem);
    const bp = filter(ctx, 'bandpass', 900, 0.8, hiss);
    const src = ctx.createBufferSource();
    src.buffer = noise;
    src.loop = true;
    src.connect(bp);
    // Wind belongs to speed, not to any car.
    this.wind = gain(ctx, dest);
    src.connect(filter(ctx, 'bandpass', 520, 0.5, this.wind));
    src.start();
    const depth = gain(ctx, trem.gain as unknown as AudioNode);
    const lfo = osc('triangle');
    lfo.connect(depth);
    const turns = { a: this.a.frequency, b: this.b.frequency, lp: lp.frequency, bp: bp.frequency, hiss: hiss.gain, rate: lfo.frequency, depth: depth.gain, out: this.out.gain, wind: this.wind.gain };
    this.dials = Object.fromEntries(Object.entries(turns).map(([k, p]) => [k, new Dial(p)])) as typeof this.dials;
  }

  private tune(v: EngineVoice): void {
    this.voice = v;
    this.a.type = T[v].a;
    this.b.type = T[v].b;
  }

  /** `on` is 0..1 so menus and crashes can fade it. */
  update(v: EngineVoice, speed: number, boost: number, air: number, on: number): void {
    const now = this.ctx.currentTime;
    if (on > 0) this.until = now + 1.5;
    if (this.plugged !== (now < this.until)) {
      this.plugged = !this.plugged;
      for (const n of [this.out, this.wind]) this.plugged ? n.connect(this.dest) : n.disconnect(this.dest);
    }
    if (!this.plugged) return;
    // Waveforms cannot be crossfaded in place: go silent, swap, come back.
    if (v !== this.voice && this.swap === 0) this.swap = now + 0.14;
    const quiet = this.swap > 0;
    if (quiet && now > this.swap) {
      this.tune(v);
      this.swap = 0;
    }
    const t = T[this.voice];
    const d = this.dials;
    const f = (t.base + speed * t.per) * (1 + boost * 0.22 + air * 0.12);
    d.a.to(f, now, 0.06);
    d.b.to(f * t.ratio, now, 0.06);
    d.lp.to(t.filter * (0.6 + speed / 90 + boost * 0.9), now, 0.06);
    d.bp.to(t.noiseF * (0.7 + speed / 160), now, 0.06);
    d.hiss.to(t.noise * clamp(speed / 70, 0, 1.4) * (1 - air * 0.75), now, 0.06);
    d.rate.to(2 + speed * t.chopPer, now, 0.06);
    d.depth.to(t.chop * 0.5 * (1 - air * 0.8), now, 0.06);
    d.out.to(quiet ? 0 : t.gain * on * (0.55 + clamp(speed / 120, 0, 1) * 0.35 + boost * 0.3), now, 0.035);
    d.wind.to(on * clamp((speed - 35) / 90, 0, 1) * (0.05 + air * 0.035 + boost * 0.03), now, 0.12);
  }
}
