import { clamp, lerp } from '../core/math';
import type { PatternId } from '../flips/types';
import type { Sim } from './sim';
import { flight, RAMP_HALF, RAMP_TOP, type Entity } from './types';

const DEFAULT_WEIGHTS: Partial<Record<PatternId, number>> = {
  single: 2, pair: 3, gate: 3, hurdle: 2.4, slalom: 2, movers: 1.6, ramp: 1.8, motes: 2.2, pads: 1, wall: 1.2,
};

/** Extra distance between rows in the first dream of a night. */
const CALM = 0.5;

/** How far ahead of the car the road is populated. */
export const HORIZON = 460;

/**
 * Lays rows of things on the road ahead. Uses the flip's own RNG fork and its nominal speed, never
 * the car's actual speed, so the layout of a flip depends only on the seed.
 */
export function spawnAhead(g: Sim): void {
  const f = g.flip;
  if (g.homeward && f.def.kind === 'home') return;
  while (f.nextRow < g.car.s + HORIZON) {
    const s = f.nextRow;
    // The second window only stands there if the first was missed.
    const w = f.windows[0];
    if (w !== undefined && s + 60 > w) {
      f.windows.shift();
      // Rolled either way, or whoever has opened the first would get another road from here on.
      const side = f.rng.range(-0.5, 0.5);
      if (!f.remembered) g.lightWindow(w, side);
    }
    // Stop populating what the car can no longer reach before the flip.
    const custom = f.def.spawn.custom;
    const used = custom ? custom(g, s) : pattern(g, s);
    // The first dreams of a night leave more road between things. By the fifth it is all there.
    const calm = f.def.kind === 'normal' ? clamp((5 - f.plan.level) / 4, 0, 1) : 0;
    f.nextRow = s + Math.max(used, 6) * (1 + CALM * calm + Math.min(g.mercy, 6) * 0.16);
  }
}

/** Metres covered in `sec` seconds at this flip's nominal pace. */
export const metres = (g: Sim, sec: number): number => g.flip.nominal * sec;

export function rowGap(g: Sim): number {
  const spacing = g.flip.def.spawn.spacing ?? 1;
  return metres(g, lerp(1.25, 0.82, g.flip.difficulty) * spacing * g.flip.rng.range(0.9, 1.25));
}

export function pattern(g: Sim, s: number): number {
  const f = g.flip;
  const r = f.rng;
  const weights = f.def.spawn.weights ?? DEFAULT_WEIGHTS;
  let id = r.weighted(weights);
  // Two walls of the same idea in a row read as repetition.
  if (id === f.lastPattern) id = r.weighted(weights);
  f.lastPattern = id;
  const gap = rowGap(g);
  return run(g, id, s) + gap;
}

export function run(g: Sim, id: PatternId, s: number): number {
  const f = g.flip;
  const r = f.rng;
  const hw = f.def.road.halfWidth;
  const wrap = f.def.road.edge === 'wrap';
  const lim = wrap ? hw : hw - 1.4;
  const lane = (): number => r.range(-lim, lim);

  switch (id) {
    case 'single': {
      const x = lane();
      g.spawn('block', s, x);
      trail(g, s - 14, x + (x > 0 ? -4 : 4), 5);
      if (r.chance(0.12)) g.spawn('shard', s + 4, clamp(x + r.sign() * 2.6, -lim, lim));
      return 0;
    }
    case 'pair': {
      const c = r.range(-lim * 0.55, lim * 0.55);
      const open = lerp(5.2, 3.9, f.difficulty);
      g.spawn(r.chance(0.6) ? 'block' : 'tower', s, c - open);
      g.spawn(r.chance(0.6) ? 'block' : 'tower', s + r.range(-3, 3), c + open);
      trail(g, s - 10, c, 5);
      return 0;
    }
    case 'gate': {
      // A line across the road with one opening.
      const open = lerp(6.4, 5, f.difficulty);
      const c = r.range(-lim + open / 2, lim - open / 2);
      for (let x = -lim; x <= lim + 0.01; x += 3.1) {
        if (Math.abs(x - c) > open / 2 + 0.7) g.spawn('block', s + Math.abs(x - c) * 0.35, x);
      }
      if (r.chance(0.5)) trail(g, s - 8, c, 6);
      else if (r.chance(0.3)) g.spawn('shard', s, c, 1);
      return 0;
    }
    case 'hurdle': {
      g.spawn('bar', s, 0);
      const x = lane() * 0.7;
      arc(g, s - 14, x, 30, 2.6, 5, 'mote');
      return 4;
    }
    case 'slalom': {
      const n = r.int(3, 5);
      const step = metres(g, lerp(0.52, 0.42, f.difficulty));
      let side = r.sign();
      for (let i = 0; i < n; i++) {
        const x = side * r.range(0.6, lim * 0.45);
        g.spawn('tower', s + i * step, x);
        g.spawn('mote', s + i * step, clamp(x - side * 3.2, -lim, lim), 0.8);
        side = -side;
      }
      return (n - 1) * step;
    }
    case 'movers': {
      const n = f.difficulty > 0.5 ? 2 : 1;
      for (let i = 0; i < n; i++) {
        const e = g.spawn('mover', s + i * metres(g, 0.5), 0);
        e.amp = lim * r.range(0.6, 0.95);
        e.freq = r.range(1.1, 1.9);
        e.phase = r.range(0, 6.28);
      }
      return (n - 1) * metres(g, 0.5);
    }
    case 'rollers': {
      const n = r.int(2, 3);
      for (let i = 0; i < n; i++) g.spawn('roller', s + i * 16, lane()).vs = -r.range(9, 18);
      return n * 12;
    }
    case 'ramp': {
      const x = wrap ? lane() : lane() * 0.75;
      const [ramp] = g.ramp(s, x);
      const len = (ramp as Entity).len;
      if (r.chance(0.35)) g.spawn('shard', s + RAMP_HALF + len * 0.62, x, flight(len * 0.62, len, (ramp as Entity).rise, RAMP_TOP) - 0.3);
      // Something to be glad you flew over.
      const n = r.int(1, 3);
      for (let i = 0; i < n; i++) g.spawn('block', s + len * 0.4 + i * 5, clamp(x + r.range(-3, 3), -lim, lim));
      return len;
    }
    case 'motes': {
      const a = lane() * 0.8;
      const b = lane() * 0.8;
      for (let i = 0; i < 12; i++) {
        const t = i / 11;
        g.spawn('mote', s + i * 5, lerp(a, b, t) + Math.sin(t * 6.28) * 1.6, 0.8);
      }
      if (r.chance(0.18)) g.spawn('shard', s + 62, b, 0.9);
      return 50;
    }
    case 'pads': {
      const x = lane() * 0.8;
      for (let i = 0; i < 3; i++) g.spawn('pad', s + i * 13, clamp(x + i * r.range(-2, 2), -lim, lim));
      return 26;
    }
    case 'gap': {
      const len = metres(g, lerp(0.3, 0.42, f.difficulty));
      g.hole(s, s + len, 0, 0);
      arc(g, s - 4, r.range(-3, 3), len + 8, 3, 5, 'mote');
      return len + metres(g, 0.25);
    }
    case 'bridge': {
      const len = metres(g, r.range(0.8, 1.3));
      const x = r.range(-lim * 0.5, lim * 0.5);
      const w = lerp(3, 2.3, f.difficulty);
      g.hole(s, s + len, x, w);
      for (let i = 0; i < 6; i++) g.spawn('mote', s + (len * (i + 0.5)) / 6, x, 0.8);
      if (r.chance(0.3)) g.spawn('shard', s + len * 0.5, x + r.sign() * (w + 2), 2.4);
      return len + metres(g, 0.3);
    }
    case 'slams': {
      const n = r.int(2, 3);
      for (let i = 0; i < n; i++) {
        const e = g.spawn('slam', s + i * metres(g, 0.45), lane());
        e.phase = r.range(0, 6.28);
        e.freq = r.range(2.4, 3.4);
      }
      return (n - 1) * metres(g, 0.45);
    }
    case 'wall': {
      const side = r.sign();
      g.spawn('wall', s, side * hw * 0.5);
      if (r.chance(0.5)) g.spawn('wall', s + metres(g, 0.75), -side * hw * 0.5);
      else trail(g, s - 6, -side * hw * 0.5, 5);
      return metres(g, 0.6);
    }
    case 'trampolines': {
      let x = lane() * 0.7;
      let top = x;
      const step = metres(g, 0.95);
      const n = r.int(2, 4);
      for (let i = 0; i < n; i++) {
        const e = g.spawn('bounce', s + i * step, x);
        const next = clamp(x + r.range(-5, 5), -lim, lim);
        e.len = step;
        e.rise = 5.4;
        e.aim = next;
        for (let k = 1; k <= 3; k++) {
          const u = k / 4;
          g.spawn('mote', e.s + step * u, x + (next - x) * Math.min(1, u * 1.35), flight(step * u, step, e.rise, 0.5) - 0.2);
        }
        if (i === 0) top = lerp(x, next, 0.67);
        x = next;
      }
      // Over the first hop, where that one is highest.
      if (r.chance(0.4)) g.spawn('shard', s + step * 0.5, top, 6.5);
      // The next row starts counting here, but he is still in the air for one more step, and wants to see what he comes down in front of.
      return (n - 1) * step + metres(g, 0.3);
    }
  }
}

export function trail(g: Sim, s: number, x: number, n: number): void {
  const lim = g.flip.def.road.halfWidth - 1.2;
  for (let i = 0; i < n; i++) g.spawn('mote', s + i * 5, clamp(x, -lim, lim), 0.8);
}

export function arc(g: Sim, s: number, x: number, len: number, height: number, n: number, kind: 'mote' | 'ring'): void {
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n;
    g.spawn(kind, s + len * t, x, 0.8 + 4 * height * t * (1 - t));
  }
}
