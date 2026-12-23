import { clamp, smooth, TAU } from '../core/math';
import { Rng } from '../core/rng';
import type { PathShape } from '../flips/types';

interface Feature {
  s0: number;
  len: number;
  kind: 'loop' | 'corkscrew' | 'drop';
  sign: number;
}

/**
 * The shape of a road as pure numbers: which way it points at any distance. The renderer bends the world with it
 * and the simulation feels it, so hills and corners mean something to the car.
 */
export class Course {
  private features: Feature[] = [];
  private waves: { a: number; k: number; p: number }[][] = [];

  constructor(
    private shape: PathShape,
    seed: number,
  ) {
    const r = new Rng(seed).fork('path');
    const waves = (len: number): { a: number; k: number; p: number }[] =>
      [1, 0.61, 0.37].map((m, i) => ({ a: [0.62, 0.3, 0.14][i] as number, k: TAU / (len * m * r.range(0.85, 1.2)), p: r.range(0, TAU) }));
    this.waves = [waves(shape.yawLen), waves(shape.pitchLen)];
    const f = shape.features;
    if (f) {
      const total = (f.loop ?? 0) + (f.corkscrew ?? 0) + (f.drop ?? 0);
      let s = 260;
      while (s < 5200 && total > 0) {
        const kind = r.weighted(f) as Feature['kind'];
        const len = kind === 'loop' ? r.range(260, 330) : kind === 'corkscrew' ? r.range(220, 320) : 240;
        this.features.push({ s0: s, len, kind, sign: r.sign() });
        s += len + (1000 / total) * r.range(0.7, 1.3);
      }
    }
  }

  private wave(set: number, s: number): number {
    let v = 0;
    for (const w of this.waves[set] as { a: number; k: number; p: number }[]) v += w.a * Math.sin(s * w.k + w.p);
    return v;
  }

  /** Yaw, pitch and roll of the road, set pieces included. */
  angles(s: number): [number, number, number] {
    const sh = this.shape;
    const ease = smooth(20, 170, s);
    let yaw = this.wave(0, s) * sh.yaw * ease;
    let pitch = this.wave(1, s) * sh.pitch * ease + (sh.slope ?? 0) + (sh.curve ?? 0) * s;
    const turn = (this.wave(0, s + 6) - this.wave(0, s - 6)) * sh.yaw * ease;
    let roll = clamp(turn * sh.bank * 4, -1.1, 1.1);
    for (const f of this.features) {
      const t = (s - f.s0) / f.len;
      if (t <= 0) continue;
      const u = clamp(t, 0, 1);
      if (f.kind === 'loop') {
        const e = u - (Math.sin(u * TAU) / TAU) * 0.35;
        pitch = pitch * (1 - Math.sin(Math.PI * u) * (t < 1 ? 1 : 0)) + e * TAU;
        if (t < 1) yaw += f.sign * 0.24 * (1 - Math.cos(u * TAU)) * 0.5;
      } else if (f.kind === 'corkscrew') {
        const e = u * u * (3 - 2 * u);
        roll = roll + f.sign * e * TAU;
      } else if (t < 1) pitch += -Math.sin(u * TAU) * 0.55;
    }
    return [yaw, pitch, roll];
  }

  /** What the car feels: climb in radians and sideways turn in radians per metre, positive to the left. */
  feel(s: number): { climb: number; turn: number } {
    const sh = this.shape;
    const ease = smooth(20, 170, s);
    return { climb: this.wave(1, s) * sh.pitch * ease, turn: ((this.wave(0, s + 3) - this.wave(0, s - 3)) / 6) * sh.yaw * ease };
  }
}
