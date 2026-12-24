import { clamp } from '../core/math';
import type { Save } from '../core/save';
import { FLIP_SECONDS, type Game } from '../game';
import { CARS } from '../render/cars';
import type { FlipPlan } from '../sim/director';
import type { SimEvent } from '../sim/types';
import type { Who } from '../scenes/film';
import { HIT } from '../render/post';
import { EngineSound } from './engine';
import { Foley } from './foley';
import { Song } from './song';
import { Dial, filter, gain, hiss, hz, kick, noiseBuffer, roomImpulse, tone, VOICES } from './voices';

/** The clipper never lets anything past -1 dBFS. */
const CEILING = 0.89;
/** Extra room before the compressor; Chrome's adds make-up gain by itself. */
const HEADROOM = 0.42;

/**
 * music + effects -> headroom gain -> compressor -> soft clipper -> speakers.
 * Nothing exists until the first click or key, because browsers refuse sound before that.
 */
export class Sound {
  ctx: AudioContext | null = null;
  private pre!: GainNode;
  private fade!: GainNode;
  private music!: GainNode;
  private tone!: BiquadFilterNode;
  private open!: Dial;
  /** From far left to far right. Made once: a new one for every effect would have to be cleared away again. */
  private seats: StereoPannerNode[] = [];
  private sfx!: GainNode;
  private room!: GainNode;
  private noise!: AudioBuffer;
  private tap!: AnalyserNode;
  private tapData!: Float32Array<ArrayBuffer>;
  private engine!: EngineSound;
  private foley!: Foley;
  /** Engine level during a film, 0..1. */
  private filmCar = 0;
  private song: Song | null = null;
  private plan: FlipPlan | null = null;
  private combo = 0;
  private comboAt = 0;
  private loudest = 0;
  private sawNaN = false;
  private rms = 0;
  private lastSkid = 0;
  private heard = -1;

  constructor(
    private game: Game,
    private save: Save,
  ) {}

  /** Call from a user gesture. */
  wake(): void {
    if (this.ctx) {
      // An iPhone calls it "interrupted" after a phone call.
      if (this.ctx.state !== 'running' && !document.hidden) void this.ctx.resume();
      return;
    }
    const ctx = (this.ctx = new AudioContext({ latencyHint: 'interactive' }));
    const clip = ctx.createWaveShaper();
    const curve = new Float32Array(2049);
    for (let i = 0; i < curve.length; i++) {
      const x = (i / (curve.length - 1)) * 2 - 1;
      curve[i] = (Math.tanh(x * 1.35) / Math.tanh(1.35)) * CEILING;
    }
    clip.curve = curve;
    clip.connect(ctx.destination);
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16;
    comp.knee.value = 14;
    comp.ratio.value = 6;
    comp.attack.value = 0.004;
    comp.release.value = 0.16;
    comp.connect(clip);
    this.tap = ctx.createAnalyser();
    this.tap.fftSize = 16384;
    this.tapData = new Float32Array(this.tap.fftSize);
    comp.connect(this.tap);
    this.fade = gain(ctx, comp);
    this.pre = gain(ctx, this.fade, HEADROOM);
    this.fade.gain.setTargetAtTime(1, ctx.currentTime, 0.4);
    this.music = gain(ctx, this.pre);
    this.tone = filter(ctx, 'lowpass', 14000, 0.4, this.music);
    this.open = new Dial(this.tone.frequency);
    this.sfx = gain(ctx, this.pre);
    const verb = ctx.createConvolver();
    this.room = gain(ctx, verb, 0.55);
    verb.connect(this.tone);
    // The room can join a moment later, when nothing is waiting for it.
    this.late(700, () => void roomImpulse(ctx, 1.9).then((b) => (verb.buffer = b)));
    this.noise = noiseBuffer(ctx);
    this.engine = new EngineSound(ctx, this.sfx, this.noise);
    this.foley = new Foley(ctx, this.noise, this.sfx, this.music, this.room);
    this.volumes();
    this.beat = setInterval(() => this.pump(), 40);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        this.fade.gain.setTargetAtTime(0, ctx.currentTime, 0.02);
        this.late(140, () => document.hidden && void ctx.suspend());
      } else {
        void ctx.resume();
        this.fade.gain.setTargetAtTime(1, ctx.currentTime, 0.12);
      }
    });
    if (this.plan) this.flip(this.plan);
  }

  private beat = 0;
  private dues = new Set<number>();

  /** In a moment, unless the sound has been put away by then. */
  private late(ms: number, then: () => void): void {
    const id = setTimeout(() => {
      this.dues.delete(id);
      then();
    }, ms);
    this.dues.add(id);
  }

  /** Puts everything away. The next touch would start it anew. */
  dispose(): void {
    clearInterval(this.beat);
    for (const id of this.dues) clearTimeout(id);
    this.dues.clear();
    this.song?.fade(0);
    void this.ctx?.close();
    this.ctx = null;
  }

  volumes(): void {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.music.gain.setTargetAtTime(this.save.settings.music * 0.9, t, 0.08);
    this.sfx.gain.setTargetAtTime(this.save.settings.sfx, t, 0.08);
  }

  private pump(): void {
    if (!this.ctx || this.ctx.state !== 'running') return;
    this.song?.pump(this.ctx.currentTime + 0.2);
  }

  /** New flip, new key, tempo and band. */
  flip(plan: FlipPlan): void {
    this.plan = plan;
    if (!this.ctx) return;
    const has = (id: string): boolean => plan.mods.some((m) => m.id === id);
    const spec = plan.flip.music;
    const bpm = spec.bpm * (has('moon') ? 0.88 : 1) * (has('late') ? 1.12 : 1);
    const first = plan.index === 0;
    this.song?.fade(first ? 0.35 : 0.9);
    this.song = new Song(this.ctx, spec, plan.seed, this.tone, this.room, this.noise, bpm, has('tape') ? 24 : 0);
    if (!first && !this.game.attract) this.whoosh(plan);
  }

  /** Sounds and voices of the films. The song makes room for them. */
  film(name: string): void {
    if (!this.ctx || this.ctx.state !== 'running') return;
    if (name.startsWith('car:')) this.filmCar = Number(name.slice(4));
    else this.foley.cue(name);
  }

  speak(text: string, who: Who): void {
    if (this.ctx?.state === 'running') this.foley.speak(text, who);
  }

  private resting = false;
  private humAt = 0;

  /** The room behind the menus has no band, only a clock, some weather and somebody humming. */
  private bedside(on: boolean): void {
    this.resting = on;
    if (!on) {
      this.foley.hush();
      return;
    }
    this.song?.fade(1.4);
    this.song = null;
    this.foley.cue(this.save.home > 0 ? 'amb:dawn:0.7' : 'amb:room:0.8');
    this.humAt = (this.ctx as AudioContext).currentTime + 2.5;
  }

  /** A film begins or ends. */
  curtain(on: boolean): void {
    this.filmCar = 0;
    if (!this.ctx) return;
    this.foley.hush();
    this.resting = false;
    if (!on) return;
    this.song?.fade(1.2);
    this.song = null;
  }

  /** The Lull pulls, the world gives way, the next one lands. Timed to the three beats of the picture. */
  private whoosh(plan: FlipPlan): void {
    const c = this.ctx as AudioContext;
    const t = c.currentTime;
    const out = this.sfx;
    const how = plan.transition;
    if (this.game.calm || how === 'bleed' || how === 'blink') {
      hiss(c, this.noise, t, { v: 0.2, type: 'bandpass', f: 260, to: 2200, q: 0.9, a: 0.5, d: 0.3, sweep: 1.1, out });
      return;
    }
    // Where the new world hits, in seconds.
    const hit = HIT[how] * FLIP_SECONDS;
    // Pull: everything is sucked away for a moment
    this.fade.gain.cancelScheduledValues(t);
    this.fade.gain.setTargetAtTime(1, t, 0.02);
    hiss(c, this.noise, t, { v: 0.3, type: 'bandpass', f: 220, to: 6800, q: 1.1, a: Math.max(0.06, hit - 0.05), d: 0.025, sweep: hit, out });
    tone(c, t, { type: 'sawtooth', f: 58, to: 196, v: 0.1, a: hit * 0.8, d: 0.03, time: hit, out });
    if (how === 'slice') for (let i = 0; i < 5; i++) {
      const at = t + 0.02 + i * 0.038;
      tone(c, at, { type: 'triangle', f: 2100 + i * 430, to: 3300 + i * 390, v: 0.06, a: 0.002, d: 0.03, time: 0.07, out: this.pan((i - 2) * 4) });
      hiss(c, this.noise, at, { v: 0.12, type: 'bandpass', f: 6200, q: 4, d: 0.02, out: this.pan((i - 2) * 4) });
    }
    if (how === 'mask') {
      for (const m of [40, 46, 51, 57]) VOICES.choir(c, { f: hz(m), t, dur: hit + 0.1, v: 1, out: this.room });
      hiss(c, this.noise, t + 0.05, { v: 0.24, type: 'bandpass', f: 5400, to: 3300, q: 1.2, a: 0.1, d: 0.14, sweep: 0.5, out });
    }
    if (how === 'rip') hiss(c, this.noise, t + 0.04, { v: 0.5, type: 'bandpass', f: 1500, to: 5200, q: 0.8, a: 0.1, d: 0.14, sweep: 0.5, out });
    if (how === 'drift') for (let i = 0; i < 4; i++) tone(c, t + i * 0.09, { f: 520 - i * 60, to: 170, v: 0.1, a: 0.03, d: 0.05, time: 0.22, out: this.room });
    if (how === 'collapse') tone(c, t, { f: 640, to: 32, v: 0.34, a: 0.01, d: 0.05, time: hit, out });
    // Hit: sub, crack, and a shard of glass that belongs to the new key
    tone(c, t + hit, { f: 118, to: 27, v: 0.85, a: 0.002, d: 0.24, time: 0.85, out });
    kick(c, t + hit, 1, out, 44);
    hiss(c, this.noise, t + hit, { v: 0.55, type: 'bandpass', f: 3800, to: 420, q: 0.6, a: 0.002, d: 0.09, sweep: 0.35, out });
    hiss(c, this.noise, t + hit, { v: 0.3, type: 'highpass', f: 5200, d: 0.02, out });
    if (how === 'shatter' || how === 'slice') for (let i = 0; i < 11; i++) tone(c, t + hit + i * 0.03, { f: 2400 + ((i * 977) % 3600), v: 0.04, d: 0.05, out: this.pan(((i * 5) % 13) - 6) });
    for (let i = 0; i < 3; i++) VOICES.glass(c, { f: this.tuned(i * 2 + 1) * 2, t: t + hit + 0.05 + i * 0.05, dur: 0.6, v: 0.5, out: this.room });
    if (plan.flip.kind === 'boss') for (const [i, m] of [31, 32, 31, 37].entries()) VOICES.brass(c, { f: hz(m), t: t + hit + 0.2 + i * 0.42, dur: 0.36, v: 1, out });
  }

  /** Once per frame. Follows speed, fever and phase; hands the beat to the shaders. */
  update(): void {
    const g = this.game;
    if (!this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    if (this.song) g.beat = this.song.pulse();
    // Ears are slower than eyes: thirty times a second is plenty for everything that glides.
    if (now - this.heard < 0.03) return;
    this.heard = now;
    const s = g.sim;
    const c = s.car;
    if (g.lounge !== this.resting) this.bedside(g.lounge);
    if (this.resting && this.ctx.currentTime > this.humAt) {
      // She hums it now and then, and stops where they always stopped. Once he is awake she does not have to.
      const home = this.save.home > 0;
      this.foley.theme(0, 99, home, 'keys', 0.74);
      this.humAt = this.ctx.currentTime + 34;
    }
    const live = g.phase === 'drive' && !s.awake && g.falseWake <= 0;
    const v = CARS[g.world.carId].voice;
    if (g.phase === 'film') this.engine.update('motor', this.filmCar > 0 ? 34 : 12, 0, 0, this.filmCar);
    else this.engine.update(v, c.speed, c.boosting ? 1 : 0, c.grounded ? 0 : 1, live && !g.attract ? 1 : 0);
    const heat = s.delirium > 0 ? 1 : clamp((s.fever - 37) / 5, 0, 1);
    if (this.song) {
      this.song.wild = s.delirium > 0;
      this.song.fevered.to(g.attract ? 0.3 : 0.12 + Math.max(heat * 0.85, clamp(s.chain / 20, 0, 1) * 0.8), now, 0.3);
      this.song.drummed.to(g.attract ? 0.35 : 0.9, now, 0.3);
    }
    const spec = s.flip.def.music;
    const open = (spec.tone ?? 13000) * (0.75 + heat * 0.35 + (c.boosting ? 0.25 : 0)) * (g.slow < 0.9 ? 0.45 : 1);
    const cut = g.phase === 'pause' ? 480 : g.phase === 'over' ? 900 : g.phase === 'ending' ? 2400 : g.attract ? 3800 : open;
    this.open.to(clamp(cut, 200, 16000), now, 0.09);
  }

  // ---------------------------------------------------------------- effects

  /** Somewhere between left and right, for something `x` metres beside the car. */
  private pan(x: number): AudioNode {
    const i = Math.round(clamp(x / 9, -0.8, 0.8) * 10);
    let p = this.seats[i + 8];
    if (!p) {
      p = this.seats[i + 8] = (this.ctx as AudioContext).createStereoPanner();
      p.pan.value = i / 10;
      p.connect(this.sfx);
    }
    return p;
  }

  /** A pitch that belongs to the music currently playing. */
  private tuned(i: number): number {
    return this.song?.tuned(i) ?? 440;
  }

  event(e: SimEvent): void {
    if (!this.ctx || this.ctx.state !== 'running' || this.game.attract) return;
    const c = this.ctx;
    const t = c.currentTime;
    const n = this.noise;
    const out = this.sfx;
    const car = this.game.sim.car;
    switch (e.type) {
      case 'jump':
        tone(c, t, { type: 'triangle', f: e.air ? 330 : 190, to: e.air ? 820 : 520, v: 0.17, d: 0.05, time: 0.17, out });
        break;
      case 'land':
        if (e.force > 6) {
          kick(c, t, clamp(e.force / 26, 0.2, 1), out, 40);
          hiss(c, n, t, { v: 0.12 * clamp(e.force / 22, 0.2, 1), type: 'lowpass', f: 900, to: 200, d: 0.06, out });
        }
        break;
      case 'near': {
        const p = this.pan(e.side * 8);
        hiss(c, n, t, { v: 0.34, type: 'bandpass', f: 2800, to: 480, q: 1.4, a: 0.05, d: 0.09, sweep: 0.32, out: p });
        // Every link of a chain sounds one step higher than the last.
        tone(c, t + 0.02, { f: this.tuned(Math.min(16, 3 + this.game.sim.chain)), v: 0.1, d: 0.12, out: p });
        break;
      }
      case 'crash':
        hiss(c, n, t, { v: 0.6, type: 'lowpass', f: 5200, to: 240, d: 0.2, sweep: 0.6, out });
        tone(c, t, { f: 120, to: 26, v: 0.6, d: 0.2, time: 0.6, out });
        for (let i = 0; i < 9; i++) tone(c, t + 0.02 + i * 0.028, { type: 'square', f: 900 + ((i * 1367) % 4200), v: 0.03, d: 0.035, out });
        break;
      case 'smash':
        hiss(c, n, t, { v: 0.38, type: 'bandpass', f: 1800, to: 500, q: 0.8, d: 0.1, out });
        tone(c, t, { type: 'triangle', f: this.tuned(3) / 2, v: 0.2, d: 0.1, out });
        break;
      case 'fall':
        tone(c, t, { f: 720, to: 70, v: 0.22, a: 0.02, d: 0.12, time: 0.85, out });
        break;
      case 'rail':
        hiss(c, n, t, { v: 0.26, type: 'bandpass', f: 3400, to: 1700, q: 3, a: 0.01, d: 0.09, out: this.pan(e.side * 9) });
        break;
      case 'kick': {
        const k = Math.min(1, (e.n - 1) / 14);
        if (e.n === 1) hiss(c, n, t, { v: 0.24, type: 'bandpass', f: 300, to: 3000, q: 0.8, a: 0.09, d: 0.16, sweep: 0.45, out });
        else {
          // Hammering climbs the scale of the dream, left foot, right foot.
          const p = this.pan(e.n % 2 ? 4 : -4);
          tone(c, t, { type: 'triangle', f: this.tuned(Math.min(15, e.n)) / 2, to: this.tuned(Math.min(15, e.n)), v: 0.11 + k * 0.05, a: 0.003, d: 0.05, time: 0.07, out: p });
          hiss(c, n, t, { v: 0.12 + k * 0.1, type: 'bandpass', f: 500 + k * 900, to: 2600 + k * 3600, q: 1.1, a: 0.006, d: 0.05, sweep: 0.1, out: p });
        }
        break;
      }
      case 'pickup':
        this.pickup(e.kind, e.x, t);
        break;
      case 'door':
        for (const [i, m] of [0, 4, 7, 11, 14].entries()) VOICES.glass(c, { f: hz(62 + m), t: t + i * 0.07, dur: 0.6, v: 0.9, out });
        tone(c, t, { type: 'sawtooth', f: 90, to: 160, v: 0.05, a: 0.1, d: 0.1, time: 0.5, out });
        break;
      case 'delirium':
        if (e.on) {
          for (let i = 0; i < 14; i++) VOICES.saw(c, { f: this.tuned(i), t: t + i * 0.045, dur: 0.1, v: 0.8, out });
          hiss(c, n, t, { v: 0.4, type: 'bandpass', f: 400, to: 9000, q: 0.7, a: 0.5, d: 0.25, sweep: 0.8, out });
        } else tone(c, t, { type: 'sawtooth', f: 880, to: 110, v: 0.1, d: 0.12, time: 0.6, out });
        break;
      case 'challenge': {
        const seq = e.phase === 'start' ? [0, 3] : e.phase === 'won' ? [0, 1, 2, 3, 5] : [2, 0];
        seq.forEach((i, k) => VOICES['music-box'](c, { f: this.tuned(i) * (e.phase === 'lost' ? 0.5 : 1), t: t + k * 0.1, dur: 0.2, v: 1, out }));
        break;
      }
      case 'note':
        VOICES.keys(c, { f: this.tuned(e.lane % 12) / (e.lane < 5 ? 2 : 1), t, dur: 0.3, v: 0.95, out: this.pan(e.lane - 7) });
        break;
      case 'boss':
        hiss(c, n, t, { v: 0.4, type: 'bandpass', f: 900, to: 260, q: 1, d: 0.18, out });
        [0, 6, 12].forEach((d, i) => VOICES.fm(c, { f: hz(38 - d * (e.phase === 'dead' ? 1 : -0.4)), t: t + i * 0.09, dur: 0.24, v: 1, out }));
        if (e.phase === 'dead') for (let i = 0; i < 10; i++) VOICES.bell(c, { f: this.tuned(9 - i), t: t + 0.3 + i * 0.12, dur: 0.4, v: 0.8, out });
        break;
      case 'wake':
        // In the story nobody wakes up. The strings go tight and the floor goes away.
        if (this.game.night) {
          for (let i = 0; i < 4; i++) this.late(i * 70, () => this.foley.string(i, 0.7));
          tone(c, t + 0.1, { type: 'sawtooth', f: 260, to: 22, v: 0.24, a: 0.01, d: 0.12, time: 0.7, out });
          tone(c, t + 1.05, { f: 120, to: 30, v: 0.8, a: 0.002, d: 0.2, time: 0.6, out });
        } else this.alarm(t + 0.5);
        break;
      case 'caught':
        [2, 0, 4].forEach((k, i) => VOICES['music-box'](c, { f: this.tuned(k), t: t + 0.1 + i * 0.1, dur: 0.3, v: 0.9, out }));
        break;
      case 'eye':
        [0, 4].forEach((k, i) => VOICES['music-box'](c, { f: this.tuned(k), t: t + i * 0.14, dur: 0.3, v: 0.8, out }));
        break;
      case 'rings':
        if (e.count === e.of) [0, 2, 4, 7, 9].forEach((k, i) => VOICES.bell(c, { f: this.tuned(k) * 2, t: t + 0.12 + i * 0.07, dur: 0.35, v: 0.7, out }));
        break;
      case 'lesson':
        if (e.phase === 'done') [2, 4, 7].forEach((k, i) => VOICES['music-box'](c, { f: this.tuned(k), t: t + i * 0.09, dur: 0.25, v: 1, out }));
        else VOICES['music-box'](c, { f: this.tuned(0), t, dur: 0.2, v: 0.6, out });
        break;
      case 'slip': {
        const p = this.pan(e.side * 8);
        hiss(c, n, t, { v: 0.4, type: 'bandpass', f: 900, to: 7200, q: 1.3, a: 0.02, d: 0.05, sweep: 0.14, out: p });
        tone(c, t, { type: 'sawtooth', f: 420, to: 60, v: 0.13, a: 0.002, d: 0.05, time: 0.17, out: p });
        tone(c, t + 0.03, { f: 110, to: 44, v: 0.4, a: 0.003, d: 0.08, time: 0.2, out });
        break;
      }
      case 'phase':
        for (let i = 0; i < 4; i++) VOICES.glass(c, { f: this.tuned(4 + i * 2) * 2, t: t + i * 0.03, dur: 0.25, v: 0.8, out });
        hiss(c, n, t, { v: 0.2, type: 'bandpass', f: 5200, to: 1500, q: 2, d: 0.08, out });
        break;
      case 'shout':
        this.foley.speak('Hey!', 'robin');
        hiss(c, n, t, { v: 0.4, type: 'bandpass', f: 700, to: 2600, q: 0.7, a: 0.01, d: 0.2, sweep: 0.4, out });
        break;
      case 'chain':
        if (e.n % 5 === 0) for (const [i, k] of [0, 2, 4].entries()) VOICES.saw(c, { f: this.tuned(k + Math.min(8, e.n / 5)), t: t + i * 0.035, dur: 0.12, v: 0.6, out });
        break;
      case 'bank':
        if (e.n >= 3) {
          const k = Math.min(7, 2 + Math.floor(e.n / 4));
          for (let i = 0; i < k; i++) VOICES['music-box'](c, { f: this.tuned(i), t: t + i * 0.05, dur: 0.25, v: 0.9, out });
          kick(c, t + k * 0.05, 0.5, out, 52);
        }
        break;
      case 'broken':
        if (e.n >= 3) for (let i = 0; i < 5; i++) tone(c, t + 0.06 + i * 0.06, { type: 'triangle', f: this.tuned(6 - i) * 0.5, to: this.tuned(6 - i) * 0.44, v: 0.09, d: 0.06, out });
        break;
      case 'dawn':
        [0, 2, 4, 7, 9, 11].forEach((k, i) => VOICES.bell(c, { f: this.tuned(k), t: t + i * 0.09, dur: 0.8, v: 0.8, out }));
        break;
      case 'arrived':
        // The handbrake, then the engine ticking as it cools.
        for (let i = 0; i < 5; i++) hiss(c, n, t + i * 0.045, { v: 0.16, type: 'bandpass', f: 1500, q: 2, d: 0.012, out });
        for (let i = 0; i < 7; i++) tone(c, t + 1.1 + i * i * 0.13, { type: 'triangle', f: 2300 - i * 90, v: 0.045, d: 0.012, time: 0.03, out });
        break;
      case 'cue':
        this.cue(e.name, t, e.x ?? car.x);
        break;
      case 'flip':
        break;
    }
  }

  private alarm(t: number): void {
    const c = this.ctx as AudioContext;
    for (let i = 0; i < 6; i++) for (const k of [0, 0.09]) tone(c, t + i * 0.42 + k, { type: 'square', f: 1900, v: 0.05, d: 0.018, time: 0.07, out: this.sfx });
    // Morning, with birds
    for (let i = 0; i < 9; i++) {
      const at = t + 2.8 + i * 0.37 + (i % 3) * 0.11;
      tone(c, at, { f: 2600 + ((i * 531) % 1400), to: 3900 + ((i * 311) % 900), v: 0.03, a: 0.01, d: 0.03, time: 0.09, out: this.pan((i % 5) * 4 - 8) });
    }
  }

  private pickup(kind: string, x: number, t: number): void {
    const c = this.ctx as AudioContext;
    const out = this.pan(x);
    if (kind === 'mote') {
      // A trail of lights climbs the scale of the song.
      this.combo = t - this.comboAt < 0.9 ? Math.min(this.combo + 1, 11) : 0;
      this.comboAt = t;
      VOICES['music-box'](c, { f: this.tuned(this.combo), t, dur: 0.1, v: 0.55, out });
    } else if (kind === 'memory') {
      // Wood, a lot of it, then a chord that takes its time.
      kick(c, t, 1, out, 58);
      hiss(c, this.noise, t, { v: 0.6, type: 'bandpass', f: 1500, to: 380, q: 0.8, d: 0.07, sweep: 0.16, out });
      for (let i = 0; i < 9; i++) tone(c, t + 0.015 + i * 0.03 + (i % 3) * 0.01, { type: 'square', f: 240 + ((i * 1367) % 520), to: 120, v: 0.05 / (1 + i * 0.15), d: 0.02, time: 0.05, out });
      [0, 2, 4, 7].forEach((k, i) => {
        VOICES.keys(c, { f: this.tuned(k), t: t + 0.05 + i * 0.1, dur: 1.6, v: 0.8, out });
        VOICES['music-box'](c, { f: this.tuned(k) * 2, t: t + 0.5 + i * 0.16, dur: 0.6, v: 0.55, out });
      });
    } else if (kind === 'shard') for (let i = 0; i < 7; i++) VOICES.glass(c, { f: this.tuned(i + 2) * 2, t: t + i * 0.055, dur: 0.3, v: 0.85, out });
    else if (kind === 'ring') {
      VOICES.bell(c, { f: this.tuned(3), t, dur: 0.2, v: 0.9, out });
      VOICES.bell(c, { f: this.tuned(5), t: t + 0.08, dur: 0.2, v: 0.9, out });
    } else if (kind === 'pad') {
      hiss(c, this.noise, t, { v: 0.3, type: 'bandpass', f: 500, to: 5200, q: 1, a: 0.05, d: 0.12, sweep: 0.35, out });
      tone(c, t, { type: 'sawtooth', f: 140, to: 560, v: 0.08, d: 0.06, time: 0.25, out });
    } else if (kind === 'ramp' || kind === 'bounce') {
      tone(c, t, { f: 170, to: 760, v: 0.26, d: 0.08, time: 0.28, out });
      for (let i = 0; i < 5; i++) tone(c, t + 0.05 + i * 0.06, { f: 420 - i * 40, to: 300, v: 0.07 / (i + 1), d: 0.03, out });
    }
  }

  /** One of the named cues, from outside the simulation. */
  say(name: string): void {
    if (this.ctx?.state === 'running') this.cue(name, this.ctx.currentTime, 0);
  }

  /** Sounds that belong to one flip's rule. */
  private cue(name: string, t: number, x: number): void {
    const c = this.ctx as AudioContext;
    const n = this.noise;
    const out = this.sfx;
    if (name.startsWith('sheep')) {
      const k = Number(name.slice(6)) || 1;
      this.baa(t, 1 + ((k * 37) % 23) / 60, this.pan(x));
      VOICES['music-box'](c, { f: this.tuned(k % 9), t, dur: 0.1, v: 0.8, out });
      return;
    }
    switch (name) {
      case 'bump':
        tone(c, t, { type: 'square', f: 1250, to: 620, v: 0.11, d: 0.03, time: 0.09, out: this.pan(x) });
        VOICES.bell(c, { f: this.tuned(((t * 7) | 0) % 8), t, dur: 0.12, v: 1, out: this.pan(x) });
        break;
      case 'tock':
        for (const k of [0, 0.5, 1]) tone(c, t + k, { type: 'triangle', f: k % 1 ? 900 : 640, v: 0.2, d: 0.03, out });
        tone(c, t, { f: 98, v: 0.3, a: 0.01, d: 0.7, out });
        break;
      case 'squeak':
        for (let i = 0; i < 3; i++) tone(c, t + i * 0.13, { f: 1500 + i * 120, to: 2100, v: 0.05, a: 0.02, d: 0.03, time: 0.1, out });
        break;
      case 'crackle':
        for (let i = 0; i < 9; i++) hiss(c, n, t + ((i * 71) % 40) / 100, { v: 0.16, f: 4800, d: 0.006, out });
        break;
      case 'zap':
        tone(c, t, { type: 'sawtooth', f: 2600, to: 60, v: 0.28, d: 0.09, time: 0.35, out });
        hiss(c, n, t, { v: 0.42, f: 2400, d: 0.1, out });
        break;
      case 'applause':
        for (let i = 0; i < 26; i++) hiss(c, n, t + ((i * 137) % 100) / 90, { v: 0.05, type: 'bandpass', f: 1100 + ((i * 331) % 1500), q: 1.6, d: 0.012, out: this.pan(((i * 53) % 18) - 9) });
        break;
      case 'surge':
        kick(c, t, 0.8, out, 36);
        kick(c, t + 0.2, 0.55, out, 34);
        break;
      case 'skid':
        if (t - this.lastSkid > 0.16) {
          this.lastSkid = t;
          hiss(c, n, t, { v: 0.07, type: 'bandpass', f: 5200, to: 3600, q: 4, a: 0.03, d: 0.07, out: this.pan(x) });
        }
        break;
      case 'relay':
        tone(c, t, { type: 'square', f: 90, v: 0.16, d: 0.02, out });
        tone(c, t + 0.03, { type: 'sawtooth', f: 60, to: 240, v: 0.07, d: 0.1, time: 0.3, out });
        break;
      case 'channel':
        hiss(c, n, t, { v: 0.26, f: 900, a: 0.004, d: 0.05, out });
        tone(c, t + 0.1, { f: 1000, v: 0.05, d: 0.03, time: 0.12, out });
        break;
      case 'shake':
        for (let i = 0; i < 16; i++) tone(c, t + i * 0.055, { f: 3900 + ((i * 419) % 1900), v: 0.035, d: 0.05, out: this.pan(Math.sin(i * 1.4) * 8) });
        tone(c, t, { f: 70, to: 46, v: 0.4, a: 0.02, d: 0.25, time: 0.8, out });
        break;
      case 'ringing':
        for (let i = 0; i < 10; i++) for (const f of [1480, 1890]) tone(c, t + i * 0.045, { type: 'triangle', f: f + (i % 2) * 30, v: 0.06, d: 0.035, out });
        break;
      case 'bite':
        kick(c, t + 0.06, 1, out, 30);
        hiss(c, n, t, { v: 0.32, type: 'lowpass', f: 1500, to: 180, d: 0.09, out });
        break;
      case 'unsure':
        tone(c, t, { type: 'triangle', f: 330, to: 247, v: 0.13, a: 0.02, d: 0.06, time: 0.3, out });
        break;
      case 'thud':
        kick(c, t, 0.9, out, 34);
        break;
      case 'secret':
        [0, 1, 2, 3, 4, 5, 7, 9].forEach((i, k) => VOICES['music-box'](c, { f: this.tuned(i), t: t + k * 0.075, dur: 0.2, v: 0.9, out }));
        break;
      case 'honk':
        for (const [k, f] of [[0, 1], [0.32, 1.12], [0.5, 0.94]] as const) this.baa(t + k, 1.75 * f, out);
        break;
      case 'phone':
        for (let r = 0; r < 2; r++) for (let i = 0; i < 14; i++) tone(c, t + r * 1.6 + i * 0.05, { type: 'triangle', f: i % 2 ? 1320 : 1660, v: 0.05, d: 0.03, out });
        break;
      case 'bell':
        for (const [i, m] of [72, 76, 79].entries()) VOICES.bell(c, { f: hz(m), t: t + i * 0.2, dur: 0.5, v: 0.8, out });
        break;
      case 'bubble':
        for (let i = 0; i < 8; i++) tone(c, t + i * 0.13, { f: 260 + ((i * 97) % 240), to: 700 + i * 40, v: 0.08, d: 0.03, time: 0.09, out });
        break;
      case 'ufo':
        for (let i = 0; i < 9; i++) tone(c, t + i * 0.2, { f: i % 2 ? 620 : 880, to: i % 2 ? 880 : 620, v: 0.07, a: 0.05, d: 0.05, time: 0.2, out });
        break;
      default:
        break;
    }
  }

  /** A sheep, more or less: a wobbling saw through two vowels. */
  private baa(t: number, pitch: number, out: AudioNode): void {
    const c = this.ctx as AudioContext;
    const g = c.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.55, t + 0.05);
    g.gain.setTargetAtTime(0, t + 0.34, 0.07);
    g.connect(out);
    const o = c.createOscillator();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(215 * pitch, t);
    o.frequency.linearRampToValueAtTime(178 * pitch, t + 0.45);
    const lfo = c.createOscillator();
    lfo.frequency.value = 21;
    const d = c.createGain();
    d.gain.value = 17;
    lfo.connect(d);
    d.connect(o.frequency);
    for (const [f, v] of [[760, 0.6], [1750, 0.32]] as const) {
      const b = c.createBiquadFilter();
      b.type = 'bandpass';
      b.frequency.value = f * pitch;
      b.Q.value = 5;
      const a = c.createGain();
      a.gain.value = v;
      o.connect(b);
      b.connect(a);
      a.connect(g);
    }
    o.start(t);
    lfo.start(t);
    o.stop(t + 1);
    lfo.stop(t + 1);
  }

  ui(kind: 'move' | 'ok' | 'back' | 'tick' | 'stamp'): void {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const t = this.ctx.currentTime;
    if (kind === 'tick') tone(this.ctx, t, { type: 'triangle', f: 1240, v: 0.035, d: 0.008, time: 0.02, out: this.sfx });
    else if (kind === 'stamp') {
      kick(this.ctx, t, 1, this.sfx, 46);
      hiss(this.ctx, this.noise, t, { v: 0.4, type: 'lowpass', f: 2400, to: 300, d: 0.06, out: this.sfx });
      for (const [i, m] of [65, 69, 72, 77].entries()) VOICES['music-box'](this.ctx, { f: hz(m), t: t + 0.08 + i * 0.05, dur: 0.4, v: 0.7, out: this.sfx });
    } else if (kind === 'move') tone(this.ctx, t, { type: 'triangle', f: 660, v: 0.06, d: 0.02, out: this.sfx });
    else tone(this.ctx, t, { type: 'triangle', f: kind === 'ok' ? 520 : 420, to: kind === 'ok' ? 1040 : 260, v: 0.12, d: 0.05, time: 0.14, out: this.sfx });
  }

  // ---------------------------------------------------------------- measuring

  /** Peak and level right before the clipper. Test and debug only. */
  measure(reset = false): { state: string; peak: number; rms: number; nan: boolean; time: number; song: string } {
    if (!this.ctx) return { state: 'none', peak: 0, rms: 0, nan: false, time: 0, song: '' };
    this.tap.getFloatTimeDomainData(this.tapData);
    let sum = 0;
    let top = 0;
    for (const v of this.tapData) {
      if (!Number.isFinite(v)) this.sawNaN = true;
      const a = Math.abs(v);
      if (a > top) top = a;
      sum += v * v;
    }
    this.rms = Math.sqrt(sum / this.tapData.length);
    this.loudest = Math.max(this.loudest, top);
    const out = { state: this.ctx.state, peak: this.loudest, rms: this.rms, nan: this.sawNaN, time: this.ctx.currentTime, song: this.plan?.flip.id ?? '' };
    if (reset) this.loudest = 0;
    return out;
  }
}
