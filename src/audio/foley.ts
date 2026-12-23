import type { Who } from '../scenes/film';
import { hiss, hz, kick, noiseBuffer, tone, VOICES } from './voices';

/**
 * Wren's tune. She hums it at the bedside and stops where the two of them always stopped, one note early.
 * Only the very last scene plays `THEME_END`.
 */
const THEME: readonly (readonly [midi: number, beats: number])[] = [
  [72, 1], [69, 0.5], [67, 0.5], [65, 1], [67, 1], [69, 1], [72, 1], [74, 1.5], [72, 0.5], [69, 1], [67, 2.4],
];
const THEME_END = 65;
const CHORDS: readonly (readonly number[])[] = [[41, 57, 60], [38, 57, 62], [46, 58, 62], [43, 55, 58]];

type Bed = 'rain' | 'drone' | 'deep' | 'room' | 'dawn';

/** Sound for the films: weather that stays, noises that happen, voices that nearly speak. */
export class Foley {
  private beds = new Map<Bed, GainNode>();
  private noise: AudioBuffer;

  constructor(
    private ctx: AudioContext,
    private out: AudioNode,
    private music: AudioNode,
    private wet: AudioNode,
  ) {
    this.noise = noiseBuffer(ctx);
  }

  private gain(v: number, to: AudioNode): GainNode {
    const g = this.ctx.createGain();
    g.gain.value = v;
    g.connect(to);
    return g;
  }

  private loop(type: BiquadFilterType, f: number, q: number, v: number, to: AudioNode, lfo?: [hz: number, depth: number]): void {
    const c = this.ctx;
    const src = c.createBufferSource();
    src.buffer = this.noise;
    src.loop = true;
    src.playbackRate.value = 0.7 + ((f * 7) % 10) / 20;
    const b = c.createBiquadFilter();
    b.type = type;
    b.frequency.value = f;
    b.Q.value = q;
    const g = this.gain(v, to);
    src.connect(b);
    b.connect(g);
    if (lfo) {
      const o = c.createOscillator();
      o.frequency.value = lfo[0];
      const d = this.gain(lfo[1], b.frequency as unknown as AudioNode);
      o.connect(d);
      o.start();
    }
    src.start();
  }

  private pad(freqs: readonly number[], type: OscillatorType, cut: number, v: number, to: AudioNode): void {
    const c = this.ctx;
    const f = c.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = cut;
    f.connect(this.gain(v, to));
    freqs.forEach((x, i) => {
      const o = c.createOscillator();
      o.type = type;
      o.frequency.value = x;
      o.detune.value = (i % 2 ? 7 : -7) * (1 + i * 0.3);
      const trem = this.gain(0.5, f);
      const l = c.createOscillator();
      l.frequency.value = 0.07 + i * 0.031;
      l.connect(this.gain(0.35, trem.gain as unknown as AudioNode));
      l.start();
      o.connect(trem);
      o.start();
    });
  }

  /** A bed is built the first time it is wanted and then only faded. */
  private bed(id: Bed): GainNode {
    const old = this.beds.get(id);
    if (old) return old;
    const g = this.gain(0, this.out);
    this.beds.set(id, g);
    if (id === 'rain') {
      this.loop('highpass', 2600, 0.4, 0.10, g);
      this.loop('bandpass', 780, 0.5, 0.17, g, [0.13, 180]);
      this.loop('lowpass', 210, 0.6, 0.30, g);
    } else if (id === 'drone') this.pad([hz(29), hz(36), hz(41)], 'sawtooth', 210, 0.34, g);
    else if (id === 'deep') {
      this.pad([hz(24), hz(31), hz(36.5)], 'sawtooth', 260, 0.42, g);
      this.pad([hz(60), hz(61), hz(67)], 'sine', 1800, 0.035, g);
      this.loop('bandpass', 320, 1.6, 0.22, g, [0.09, 160]);
    } else if (id === 'room') {
      this.loop('lowpass', 190, 0.7, 0.10, g);
      this.pad([hz(41), hz(48), hz(53)], 'triangle', 420, 0.10, g);
    } else {
      this.loop('bandpass', 1900, 0.4, 0.016, g);
      this.pad([hz(53), hz(60), hz(65), hz(69)], 'triangle', 900, 0.09, g);
    }
    return g;
  }

  /** Everything off, soon. */
  hush(seconds = 0.6): void {
    for (const g of this.beds.values()) g.gain.setTargetAtTime(0, this.ctx.currentTime, seconds / 3);
  }

  /** The tune, or a part of it. `whole` adds the note that has been missing all along. */
  theme(from = 0, notes = 99, whole = false, voice: keyof typeof VOICES = 'keys', slow = 0.62): void {
    const c = this.ctx;
    const t0 = c.currentTime + 0.05;
    let at = 0;
    const list = THEME.slice(from, from + notes);
    if (whole) list.push([THEME_END, 4]);
    list.forEach(([m, beats], i) => {
      VOICES[voice](c, { f: hz(m), t: t0 + at, dur: beats * slow * 0.95, v: 0.85, out: this.music });
      VOICES['music-box'](c, { f: hz(m), t: t0 + at, dur: 0.4, v: 0.35, out: this.wet });
      if (Math.abs(at / slow - Math.round(at / slow / 4) * 4) < 0.01 || i === 0) {
        const ch = CHORDS[Math.round(at / slow / 4) % CHORDS.length] as readonly number[];
        ch.forEach((n, k) => VOICES.keys(c, { f: hz(n), t: t0 + at + k * 0.05, dur: slow * 3.6, v: 0.42, out: this.music }));
      }
      at += beats * slow;
    });
    if (whole) [41, 53, 57, 60, 65].forEach((n, k) => VOICES.keys(c, { f: hz(n), t: t0 + at - 4 * slow + k * 0.09, dur: 3, v: 0.5, out: this.music }));
  }

  /** One of the Lull's strings being pulled tight. */
  string(i: number, v = 1): void {
    const c = this.ctx;
    const t = c.currentTime;
    const f = hz([38, 41, 44, 47, 50, 53][i % 6] as number);
    for (const [k, a] of [[1, 1], [2.01, 0.6], [3.02, 0.35], [4.98, 0.22]] as const) tone(c, t, { type: 'sawtooth', f: f * k * 1.5, to: f * k, v: 0.085 * a * v, a: 0.002, d: 0.16, time: 0.5, out: this.out });
    hiss(c, this.noise, t, { v: 0.3 * v, type: 'bandpass', f: 5200, to: 1800, q: 5, d: 0.03, sweep: 0.12, out: this.out });
    kick(c, t, 0.7 * v, this.out, 38);
    VOICES.glass(c, { f: f * 8, t: t + 0.01, dur: 0.5, v: 0.6 * v, out: this.wet });
  }

  cue(name: string): void {
    const c = this.ctx;
    const t = c.currentTime;
    const out = this.out;
    const n = this.noise;
    const [head, a, b] = name.split(':');
    switch (head) {
      case 'amb':
        this.bed(a as Bed).gain.setTargetAtTime(Number(b), t, Number(b) > 0 ? 0.5 : 0.35);
        break;
      case 'theme':
        this.theme(Number(a ?? 0), a === '0' ? 5 : 99);
        break;
      case 'themeend':
        this.theme(0, 99, true);
        break;
      case 'pass':
        hiss(c, n, t, { v: 0.5, type: 'bandpass', f: 380, to: 1500, q: 0.7, a: 0.55, d: 0.22, sweep: 0.6, out });
        tone(c, t, { type: 'sawtooth', f: 96, to: 62, v: 0.14, a: 0.5, d: 0.2, time: 1.2, out });
        break;
      case 'thunder':
        for (let i = 0; i < 5; i++) hiss(c, n, t + 0.25 + i * 0.13, { v: 0.42 / (1 + i * 0.4), type: 'lowpass', f: 260 - i * 30, to: 60, a: 0.03, d: 0.4, sweep: 1.6, out });
        break;
      case 'buzz':
        for (let i = 0; i < 2; i++) tone(c, t + i * 0.42, { type: 'square', f: 158, v: 0.05, a: 0.01, d: 0.02, time: 0.26, out });
        break;
      case 'hush':
        tone(c, t, { f: 90, to: 38, v: 0.4, a: 0.02, d: 0.2, time: 0.7, out });
        break;
      case 'pulse':
        for (let i = 0; i < Number(a ?? 4); i++) for (const [d, v] of [[0, 0.8], [0.22, 0.5]] as const) kick(c, t + i * 0.98 + d, v, out, 40);
        break;
      case 'sting': {
        const k = Number(a ?? 0);
        const base = [32, 33, 31][k % 3] as number;
        [0, 6, 11, 13].slice(0, 2 + k).forEach((m, i) => VOICES.brass(c, { f: hz(base + 12 + m), t: t + i * 0.012, dur: 0.5 + k * 0.4, v: 0.55 + k * 0.2, out: this.wet }));
        hiss(c, n, t, { v: 0.16 + k * 0.12, type: 'bandpass', f: 7000, to: 400, q: 0.8, a: 0.005, d: 0.25, sweep: 0.9, out });
        tone(c, t, { f: 60, to: 28, v: 0.4 + k * 0.12, a: 0.004, d: 0.3, time: 1.1, out });
        break;
      }
      case 'skid':
        for (const f of [880, 1170, 1410]) tone(c, t, { type: 'sawtooth', f, to: f * 0.62, v: 0.035, a: 0.05, d: 0.25, time: 2.2, out });
        hiss(c, n, t, { v: 0.5, type: 'bandpass', f: 2400, to: 700, q: 1.2, a: 0.03, d: 0.5, sweep: 2.4, out });
        break;
      case 'tick':
        for (let i = 0; i < 8; i++) tone(c, t + i * i * 0.075, { type: 'triangle', f: 2300 - i * 80, v: 0.05, d: 0.012, time: 0.03, out });
        break;
      case 'cardoor':
        kick(c, t, 0.7, out, 62);
        hiss(c, n, t, { v: 0.3, type: 'bandpass', f: 900, q: 1, d: 0.03, out });
        hiss(c, n, t + 0.62, { v: 0.5, type: 'lowpass', f: 700, to: 200, d: 0.05, out });
        kick(c, t + 0.62, 0.9, out, 56);
        for (let i = 0; i < 9; i++) hiss(c, n, t + 1.0 + i * 0.42, { v: 0.09, type: 'bandpass', f: 1300 + (i % 2) * 400, q: 1.4, a: 0.02, d: 0.05, out });
        break;
      case 'dooropen':
        hiss(c, n, t, { v: 0.2, type: 'bandpass', f: 1800, q: 3, d: 0.02, out });
        for (let i = 0; i < 7; i++) tone(c, t + 0.12 + i * 0.09, { type: 'sawtooth', f: 210 + i * 24, to: 260 + i * 26, v: 0.018, a: 0.02, d: 0.03, time: 0.1, out });
        break;
      case 'keysdrop':
        for (let i = 0; i < 11; i++) tone(c, t + [0, 0.02, 0.05, 0.11, 0.13, 0.19, 0.24, 0.26, 0.33, 0.38, 0.46][i]!, { type: 'triangle', f: 3200 + ((i * 1361) % 3400), v: 0.07 / (1 + i * 0.16), d: 0.05, out: this.wet });
        break;
      case 'splash':
        hiss(c, n, t, { v: 0.75, type: 'lowpass', f: 3800, to: 160, a: 0.004, d: 0.3, sweep: 1.1, out });
        tone(c, t, { f: 130, to: 24, v: 0.8, a: 0.004, d: 0.4, time: 1.5, out });
        for (let i = 0; i < 12; i++) tone(c, t + 0.35 + i * 0.09, { f: 200 + ((i * 97) % 300), to: 560 + i * 30, v: 0.05, d: 0.03, time: 0.08, out: this.wet });
        break;
      case 'shh':
        hiss(c, n, t, { v: 0.32, type: 'bandpass', f: 5200, to: 3600, q: 1.1, a: 0.12, d: 0.32, sweep: 1.1, out: this.wet });
        hiss(c, n, t + 0.02, { v: 0.12, type: 'bandpass', f: 5600, to: 3400, q: 1.1, a: 0.14, d: 0.3, sweep: 1.1, out });
        break;
      case 'string':
        this.string(Number(a ?? 0));
        break;
      case 'snap':
        this.snap();
        break;
      case 'bedrise':
        tone(c, t, { type: 'triangle', f: 44, to: 88, v: 0.3, a: 0.5, d: 0.2, time: 1.1, out });
        for (let i = 0; i < 6; i++) tone(c, t + 0.75 + i * 0.05, { type: 'triangle', f: 300 - i * 22, v: 0.05, d: 0.03, out: this.wet });
        break;
      case 'rush':
        hiss(c, n, t, { v: 0.55, type: 'bandpass', f: 180, to: 5200, q: 0.8, a: 0.95, d: 0.08, sweep: 1.05, out });
        for (const m of [43, 49, 54, 60]) VOICES.choir(c, { f: hz(m), t, dur: 1.0, v: 0.9, out: this.wet });
        break;
      case 'breath':
        hiss(c, n, t, { v: 0.09, type: 'bandpass', f: 700, to: 1300, q: 1, a: 0.5, d: 0.2, sweep: 0.8, out });
        hiss(c, n, t + 1.4, { v: 0.07, type: 'bandpass', f: 1100, to: 500, q: 1, a: 0.3, d: 0.35, sweep: 1, out });
        break;
      case 'clock':
        for (let i = 0; i < Number(a ?? 6); i++) tone(c, t + i, { type: 'square', f: i % 2 ? 1700 : 2200, v: 0.012, d: 0.006, out });
        break;
      case 'page':
        hiss(c, n, t, { v: 0.12, type: 'bandpass', f: 2400, to: 4600, q: 0.9, a: 0.08, d: 0.07, sweep: 0.3, out });
        break;
      case 'rustle':
        for (let i = 0; i < 4; i++) hiss(c, n, t + i * 0.11, { v: 0.08, type: 'bandpass', f: 1500 + i * 300, q: 0.7, a: 0.05, d: 0.07, out });
        break;
      case 'birds':
        for (let i = 0; i < 16; i++) tone(c, t + i * 0.43 + (i % 3) * 0.12, { f: 2600 + ((i * 531) % 1400), to: 3900 + ((i * 311) % 900), v: 0.026, a: 0.01, d: 0.03, time: 0.09, out: this.wet });
        break;
      case 'knock':
        // Knuckles on wood, on tin or on a blanket
        for (let i = 0; i < Number(a ?? 3); i++) {
          const at = t + i * 0.27;
          const tin = b === 'tin';
          kick(c, at, tin ? 0.85 : 0.75, out, tin ? 92 : 70);
          hiss(c, n, at, { v: tin ? 0.34 : 0.26, type: 'bandpass', f: tin ? 620 : 980, q: tin ? 3 : 1.6, d: 0.03, out });
          if (tin) for (const f of [187, 311]) tone(c, at, { type: 'triangle', f, v: 0.09, a: 0.001, d: 0.12, time: 0.3, out: this.wet });
        }
        break;
      case 'phone':
        for (let i = 0; i < Number(a ?? 1); i++) for (let j = 0; j < 14; j++) tone(c, t + i * 2.4 + j * 0.05 + (j > 6 ? 0.18 : 0), { type: 'triangle', f: j % 2 ? 1480 : 1180, v: 0.05, a: 0.001, d: 0.03, time: 0.05, out: this.wet });
        break;
      case 'train':
        for (let i = 0; i < 16; i++) for (const d of [0, 0.11]) kick(c, t + i * 0.34 + d, 0.5 * Math.min(1, (i + 2) / 5), out, 58);
        hiss(c, n, t, { v: 0.4, type: 'bandpass', f: 300, to: 900, q: 0.6, a: 1.2, d: 1.2, sweep: 4.5, out });
        break;
      case 'bell':
        for (let i = 0; i < Number(a ?? 6); i++) tone(c, t + i * 0.42, { type: 'triangle', f: i % 2 ? 740 : 880, v: 0.07, a: 0.001, d: 0.12, time: 0.3, out: this.wet });
        break;
      case 'engineoff':
        tone(c, t, { type: 'sawtooth', f: 74, to: 30, v: 0.22, a: 0.02, d: 0.14, time: 0.9, out });
        this.cue('tick');
        break;
      case 'radio':
        VOICES.reed(c, { f: hz(65), t, dur: 0.5, v: 0.5, out: this.wet });
        [69, 72, 74, 72, 69, 67].forEach((m, i) => VOICES.reed(c, { f: hz(m), t: t + 0.5 + i * 0.34, dur: 0.3, v: 0.5, out: this.wet }));
        hiss(c, n, t, { v: 0.05, type: 'bandpass', f: 1900, q: 0.8, a: 0.05, d: 1.4, out });
        break;
      case 'watches':
        for (let i = 0; i < 40; i++) tone(c, t + i * 0.061 + ((i * 7) % 5) * 0.011, { type: 'square', f: 2600 + ((i * 397) % 1900), v: 0.008, d: 0.005, out });
        break;
      case 'thud':
        kick(c, t, 1, out, 34);
        hiss(c, n, t, { v: 0.2, type: 'lowpass', f: 420, to: 90, d: 0.12, out });
        break;
      case 'chime':
        [65, 69, 72, 77].forEach((m, i) => VOICES['music-box'](c, { f: hz(m), t: t + i * 0.11, dur: 0.5, v: 0.8, out: this.wet }));
        break;
      default:
        break;
    }
  }

  /** A string giving way. */
  snap(): void {
    const c = this.ctx;
    const t = c.currentTime;
    tone(c, t, { type: 'sawtooth', f: 1900, to: 90, v: 0.2, a: 0.001, d: 0.06, time: 0.28, out: this.out });
    hiss(c, this.noise, t, { v: 0.5, type: 'highpass', f: 2600, d: 0.03, out: this.out });
    for (let i = 0; i < 6; i++) VOICES.glass(c, { f: hz(86 - i * 3), t: t + 0.04 + i * 0.05, dur: 0.3, v: 0.6, out: this.wet });
  }

  /** Somebody talking in the next room: every syllable is there, no word is. */
  speak(text: string, who: Who): void {
    if (!who || who === 'you') return;
    const c = this.ctx;
    const syllables = Math.max(1, (text.toLowerCase().match(/[aeiouy]+/g) ?? []).length);
    const [base, wide, rate, v, cut] = who === 'wren' ? [228, 0.16, 0.135, 0.13, 3200] : who === 'robin' ? [128, 0.12, 0.15, 0.12, 2400] : who === 'dad' ? [102, 0.09, 0.17, 0.11, 1300] : [74, 0.05, 0.27, 0.2, 1500];
    let t = c.currentTime + 0.06;
    let seed = text.length * 7 + text.charCodeAt(0);
    const rnd = (): number => ((seed = (seed * 48271 + 11) % 2147483647) / 2147483647);
    const vowels = [[730, 1090], [530, 1840], [390, 1990], [570, 840], [440, 1020]] as const;
    const to = who === 'lull' ? this.wet : this.out;
    for (let i = 0; i < syllables; i++) {
      const last = i === syllables - 1;
      const f = base * (1 + (rnd() - 0.5) * 2 * wide) * (last && !text.endsWith('?') ? 0.86 : text.endsWith('?') && last ? 1.22 : 1 - (i / syllables) * 0.06);
      const len = rate * (0.65 + rnd() * 0.6) * (last ? 1.6 : 1);
      const g = c.createGain();
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(v, t + 0.02);
      g.gain.setTargetAtTime(0, t + len * 0.6, len * 0.22);
      const lp = c.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = cut;
      lp.connect(to);
      g.connect(lp);
      const o = c.createOscillator();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(f, t);
      o.frequency.linearRampToValueAtTime(f * (last ? 0.88 : 0.97), t + len);
      const [f1, f2] = vowels[Math.floor(rnd() * vowels.length)] as readonly [number, number];
      for (const [ff, a] of [[f1, 1], [f2, 0.45], [2700, 0.12]] as const) {
        const b = c.createBiquadFilter();
        b.type = 'bandpass';
        b.frequency.value = ff * (who === 'wren' ? 1.12 : who === 'lull' ? 0.7 : 0.95);
        b.Q.value = 6;
        const m = c.createGain();
        m.gain.value = a;
        o.connect(b);
        b.connect(m);
        m.connect(g);
      }
      if (who === 'lull') hiss(c, this.noise, t, { v: 0.05, type: 'bandpass', f: 2600 + rnd() * 1800, q: 2, a: 0.04, d: 0.06, out: this.wet });
      o.start(t);
      o.stop(t + len * 2.4);
      t += len + (rnd() < 0.18 ? rate * 0.8 : 0.012);
    }
  }
}
