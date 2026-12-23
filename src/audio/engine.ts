import type { EngineVoice } from '../render/cars';
import { clamp } from '../core/math';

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
  private a: OscillatorNode;
  private b: OscillatorNode;
  private ga: GainNode;
  private lp: BiquadFilterNode;
  private bp: BiquadFilterNode;
  private hiss: GainNode;
  private wind: GainNode;
  private lfo: OscillatorNode;
  private depth: GainNode;
  private voice: EngineVoice = 'motor';
  private swap = 0;

  constructor(
    private ctx: AudioContext,
    dest: AudioNode,
    noise: AudioBuffer,
  ) {
    const g = (v: number, to: AudioNode): GainNode => {
      const n = ctx.createGain();
      n.gain.value = v;
      n.connect(to);
      return n;
    };
    this.out = g(0, dest);
    const trem = g(1, this.out);
    this.lp = ctx.createBiquadFilter();
    this.lp.type = 'lowpass';
    this.lp.Q.value = 1.6;
    this.lp.connect(trem);
    this.ga = g(0.6, this.lp);
    const gb = g(0.4, this.lp);
    this.a = ctx.createOscillator();
    this.b = ctx.createOscillator();
    this.a.connect(this.ga);
    this.b.connect(gb);
    this.bp = ctx.createBiquadFilter();
    this.bp.type = 'bandpass';
    this.bp.Q.value = 0.8;
    this.hiss = g(0, trem);
    this.bp.connect(this.hiss);
    const src = ctx.createBufferSource();
    src.buffer = noise;
    src.loop = true;
    src.connect(this.bp);
    // Wind belongs to speed, not to any car.
    this.wind = g(0, dest);
    const wf = ctx.createBiquadFilter();
    wf.type = 'bandpass';
    wf.frequency.value = 520;
    wf.Q.value = 0.5;
    wf.connect(this.wind);
    src.connect(wf);
    this.lfo = ctx.createOscillator();
    this.lfo.type = 'triangle';
    this.depth = ctx.createGain();
    this.depth.gain.value = 0;
    this.depth.connect(trem.gain);
    this.lfo.connect(this.depth);
    for (const o of [this.a, this.b, this.lfo]) o.start();
    src.start();
    this.tune('motor');
  }

  private tune(v: EngineVoice): void {
    const t = T[v];
    this.voice = v;
    this.a.type = t.a;
    this.b.type = t.b;
  }

  /** `on` is 0..1 so menus and crashes can fade it. */
  update(v: EngineVoice, speed: number, boost: number, air: number, on: number): void {
    const now = this.ctx.currentTime;
    // Waveforms cannot be crossfaded in place: go silent, swap, come back.
    if (v !== this.voice && this.swap === 0) this.swap = now + 0.14;
    const quiet = this.swap > 0;
    if (quiet && now > this.swap) {
      this.tune(v);
      this.swap = 0;
    }
    const t = T[this.voice];
    const set = (p: AudioParam, x: number, k = 0.06): void => {
      p.setTargetAtTime(x, now, k);
    };
    const f = (t.base + speed * t.per) * (1 + boost * 0.22 + air * 0.12);
    set(this.a.frequency, f);
    set(this.b.frequency, f * t.ratio);
    set(this.lp.frequency, t.filter * (0.6 + speed / 90 + boost * 0.9));
    set(this.bp.frequency, t.noiseF * (0.7 + speed / 160));
    set(this.hiss.gain, t.noise * clamp(speed / 70, 0, 1.4) * (1 - air * 0.75));
    set(this.lfo.frequency, 2 + speed * t.chopPer);
    set(this.depth.gain, t.chop * 0.5 * (1 - air * 0.8));
    set(this.out.gain, quiet ? 0 : t.gain * on * (0.55 + clamp(speed / 120, 0, 1) * 0.35 + boost * 0.3), 0.035);
    set(this.wind.gain, on * clamp((speed - 35) / 90, 0, 1) * (0.05 + air * 0.035 + boost * 0.03), 0.12);
  }
}
