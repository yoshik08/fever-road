import { Rng } from '../core/rng';
import type { MusicSpec, ScaleId } from '../flips/types';
import { Dial, gain, hiss, hz, kick, snare, tone, VOICES } from './voices';

export const SCALES: Record<ScaleId, number[]> = {
  minor: [0, 2, 3, 5, 7, 8, 10], major: [0, 2, 4, 5, 7, 9, 11], dorian: [0, 2, 3, 5, 7, 9, 10], phrygian: [0, 1, 3, 5, 7, 8, 10], lydian: [0, 2, 4, 6, 7, 9, 11],
  mixolydian: [0, 2, 4, 5, 7, 9, 10], locrian: [0, 1, 3, 5, 6, 8, 10], harmonic: [0, 2, 3, 5, 7, 8, 11], whole: [0, 2, 4, 6, 8, 10], pentatonic: [0, 2, 4, 7, 9],
  blues: [0, 3, 5, 6, 7, 10], hirajoshi: [0, 2, 3, 7, 8], octatonic: [0, 1, 3, 4, 6, 7, 9, 10],
};

/** 16 steps each. Digits are velocity 0..9. */
const KITS: Record<MusicSpec['drums'], { k?: string; s?: string; h?: string; o?: string; x?: string; steps?: number }> = {
  none: {},
  four: { k: '9000900090009000', s: '0000800000008000', h: '0060006000600060', o: '3131313131313131' },
  break: { k: '9000000090900000', s: '0000900100009003', h: '6050605060506050', o: '0000000000000040' },
  half: { k: '9000000000300000', s: '0000000090000000', h: '4030403040304030' },
  waltz: { k: '900000000000', s: '000050005000', h: '300030003000', steps: 12 },
  march: { k: '9000900090009000', s: '0050505500505555', h: '4000400040004000' },
  trap: { k: '9000003000900000', s: '0000000090000000', h: '5050505555505533' },
  heart: { k: '9000600000000000', x: '0000000000000000' },
  clock: { k: '9000000060000000', x: '7000300050003000', h: '0020002000200020' },
  shuffle: { k: '9000000390000000', s: '0000800000008000', h: '6004600460046004' },
  taiko: { k: '9000006000906000', x: '0000500000005050' },
  industrial: { k: '9009000090090000', s: '0000900000009000', h: '2222222222222222', x: '0040000000400004' },
};

interface Beat {
  t: number;
  kind: 0 | 1;
}

/** One flip's worth of music: written once from its seed, then played with variations. */
export class Song {
  readonly bus: GainNode;
  readonly pads: GainNode;
  readonly rhythm: GainNode;
  readonly melody: GainNode;
  readonly sparkle: GainNode;
  /** How loud the fever layer and the drums are, from outside. */
  readonly fevered: Dial;
  readonly drummed: Dial;
  private next: number;
  private step = 0;
  private bar = 0;
  private rng: Rng;
  private motif: (number | null)[];
  private answer: (number | null)[];
  private bassline: number[];
  private arpLine: number[];
  private steps: number;
  private secs: number;
  readonly startedAt: number;
  beats: Beat[] = [];
  stopped = false;
  wild = false;

  constructor(
    private ctx: AudioContext,
    readonly spec: MusicSpec,
    seed: number,
    out: AudioNode,
    private wet: AudioNode,
    private noise: AudioBuffer,
    readonly bpm: number,
    private detune = 0,
  ) {
    const t = ctx.currentTime;
    this.startedAt = this.next = t + 0.12;
    this.rng = new Rng(seed).fork('song');
    this.bus = ctx.createGain();
    this.bus.gain.setValueAtTime(0, t);
    this.bus.gain.setTargetAtTime(1, t + 0.05, 0.28);
    this.bus.connect(out);
    const part = (v: number, send: number): GainNode => {
      const g = gain(ctx, this.bus, v);
      g.connect(gain(ctx, this.wet, send * (spec.reverb ?? 0.3)));
      return g;
    };
    this.pads = part(0.9, 0.9);
    this.rhythm = part(0.9, 0.12);
    this.melody = part(0.85, 0.8);
    this.sparkle = part(0.25, 0.8);
    this.fevered = new Dial(this.sparkle.gain);
    this.drummed = new Dial(this.rhythm.gain);
    const kit = KITS[spec.drums];
    this.steps = kit.steps ?? 16;
    this.secs = 60 / bpm / 4;

    const r = this.rng;
    const density = spec.density ?? 0.5;
    const line = (): (number | null)[] => {
      let at = r.pick([0, 2, 4]);
      return Array.from({ length: this.steps }, (_, i) => {
        const strong = i % 4 === 0;
        if (!r.chance(strong ? 0.35 + density * 0.55 : i % 2 === 0 ? density * 0.6 : density * 0.16)) return null;
        // Mostly steps, now and then a leap that has to come back.
        at += r.chance(0.18) ? r.pick([-4, 3, 4]) : r.pick([-2, -1, -1, 1, 1, 2]);
        at = Math.max(-3, Math.min(9, at));
        return at;
      });
    };
    this.motif = line();
    this.answer = this.motif.map((n, i) => (i < this.steps / 2 ? n : r.chance(0.6) ? (n === null ? null : n + r.pick([-1, 1, 2])) : (line()[i] ?? null)));
    const shapes = ['9000009000900000', '9009009000909000', '9000900090009000', '9090909090909090', '9000000000006000', '9005009005009050'];
    const pick = r.pick(density > 0.55 ? shapes : [shapes[0], shapes[4], shapes[1]] as string[]);
    this.bassline = [...pick].slice(0, this.steps).map(Number);
    this.arpLine = Array.from({ length: 8 }, () => r.int(0, 5));
  }

  /** Scale degree to MIDI, octaves included. */
  note(degree: number, octave = 0): number {
    const s = SCALES[this.spec.scale];
    const o = Math.floor(degree / s.length);
    return this.spec.root + (s[degree - o * s.length] as number) + (o + octave) * 12;
  }

  private chord(): number {
    const c = this.spec.chords ?? [0, 5, 3, 4];
    return c[this.bar % c.length] as number;
  }

  /** Nearest audible chord tone for sounds that should fit in. */
  tuned(i: number): number {
    return hz(this.note(this.chord() + [0, 2, 4, 7, 9, 11][i % 6]! + Math.floor(i / 6) * SCALES[this.spec.scale].length, 1));
  }

  pump(until: number): void {
    if (this.stopped) return;
    // After a long sleep there is no point in catching up.
    if (this.next < this.ctx.currentTime - 0.3) this.next = this.ctx.currentTime + 0.05;
    while (this.next < until) {
      const swing = this.step % 2 ? (this.spec.swing ?? 0) * this.secs : 0;
      this.play(this.step, this.next + swing);
      this.next += this.secs;
      this.step++;
      if (this.step >= this.steps) {
        this.step = 0;
        this.bar++;
      }
    }
    const now = this.ctx.currentTime;
    while (this.beats.length > 24 || (this.beats[0] && this.beats[0].t < now - 2)) this.beats.shift();
  }

  private play(i: number, t: number): void {
    const { ctx, spec } = this;
    const at = (kit?: string): number => Number(kit?.[i] ?? 0) / 9;
    const kit = KITS[spec.drums];
    const human = 0.9 + this.rng.next() * 0.2;
    const root = this.chord();
    const bar = this.steps * this.secs;
    const voice = (id: keyof typeof VOICES, midi: number, dur: number, v: number, out: AudioNode, when = t): void =>
      VOICES[id](ctx, { f: hz(midi), t: when, dur, v, out, detune: this.detune ? Math.sin(when * 1.7) * this.detune : 0 });

    // Harmony
    if (i === 0) {
      const low = spec.root < 48 ? 1 : 0;
      for (const [k, d] of [0, 2, 4, 6].entries()) {
        if (k === 3 && this.bar % 2 === 0) continue;
        voice(spec.pad, this.note(root + d, low), bar * 0.96, 0.75, this.pads, t + k * 0.012);
      }
    }
    // Low end
    const b = this.bassline[i] ?? 0;
    if (b > 0) {
      const up = i > 0 && this.rng.chance(0.14) ? 4 : 0;
      let m = this.note(root + up, -1);
      while (m > 47) m -= 12;
      while (m < 28) m += 12;
      voice(spec.bass, m, this.secs * (b > 6 ? 1.7 : 0.9), (b / 9) * human, this.rhythm);
    }
    // Arpeggio lives in the fever layer
    if (spec.arp && (i % 2 === 0 || this.wild)) {
      const n = this.arpLine[(i / (this.wild ? 1 : 2) + this.bar) % 8 | 0] as number;
      voice(spec.arp, this.note(root + [0, 2, 4, 7, 9, 11][n]!, spec.root < 48 ? 2 : 1), this.secs * 0.9, 0.62 * human, this.sparkle);
    }
    // Melody: call, call, answer, rest
    const phrase = this.bar % 4;
    const m = phrase === 3 ? null : phrase === 2 ? this.answer[i] : this.motif[i];
    if (m !== null && m !== undefined && this.bar > 0) {
      voice(spec.lead, this.note(root + m, spec.root < 48 ? 2 : 1), this.secs * (i % 4 === 0 ? 2.6 : 1.4), (i % 4 === 0 ? 0.9 : 0.68) * human, this.melody);
    }
    // Drums
    const fill = this.bar % 8 === 7 && i >= this.steps - 4;
    const k = at(kit.k);
    if (k > 0) {
      kick(ctx, t, k * human, this.rhythm, spec.drums === 'taiko' ? 58 : spec.drums === 'heart' ? 40 : 46);
      this.beats.push({ t, kind: 0 });
    }
    const s = Math.max(at(kit.s), fill && kit.s ? 0.4 + (i % 4) * 0.15 : 0);
    if (s > 0) {
      snare(ctx, this.noise, t, s * human, this.rhythm);
      this.beats.push({ t, kind: 1 });
    }
    const h = Math.max(at(kit.h), this.wild ? 0.5 : 0);
    if (h > 0) hiss(ctx, this.noise, t, { v: 0.055 * h * human, f: 8200, d: 0.014, out: this.rhythm });
    const o = at(kit.o);
    if (o > 0) hiss(ctx, this.noise, t, { v: 0.045 * o, f: 7000, d: 0.05, out: this.rhythm });
    const x = at(kit.x);
    if (x > 0) {
      if (spec.drums === 'clock') tone(ctx, t, { type: 'square', f: i % 8 ? 1900 : 2500, v: 0.05 * x, d: 0.008, out: this.rhythm });
      else if (spec.drums === 'taiko') kick(ctx, t, x * 0.7, this.rhythm, 96);
      else hiss(ctx, this.noise, t, { v: 0.13 * x, type: 'bandpass', f: 900, q: 6, d: 0.05, out: this.rhythm });
    }
  }

  /** Kick and snare envelopes plus beat and bar phase, for the shaders. */
  pulse(): [number, number, number, number] {
    const now = this.ctx.currentTime;
    let k = 0;
    let s = 0;
    for (const b of this.beats) {
      if (b.t > now) continue;
      const e = Math.exp(-(now - b.t) * 7);
      if (b.kind === 0) k = Math.max(k, e);
      else s = Math.max(s, e);
    }
    const p = Math.max(0, (now - this.startedAt) / (this.secs * 4));
    const beatsPerBar = this.steps / 4;
    return [k, s, Math.max(p % 1, 1e-4), (p % beatsPerBar) / beatsPerBar];
  }

  /** Fade first, let the scheduled voices run out, disconnect last. */
  fade(seconds: number): void {
    if (this.stopped) return;
    this.stopped = true;
    const t = this.ctx.currentTime;
    this.bus.gain.cancelScheduledValues(t);
    this.bus.gain.setValueAtTime(this.bus.gain.value, t);
    this.bus.gain.setTargetAtTime(0, t, seconds / 4);
    for (const p of [this.pads, this.rhythm, this.melody, this.sparkle]) p.gain.setTargetAtTime(0, t, seconds / 4);
    setTimeout(() => {
      for (const p of [this.bus, this.pads, this.rhythm, this.melody, this.sparkle]) p.disconnect();
    }, seconds * 1000 + 2600);
  }
}
