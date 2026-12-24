import type { Sim } from './sim';
import type { Entity } from './types';

export type StepId = 'steer' | 'jump' | 'boost' | 'near' | 'ramp' | 'eyes' | 'fever' | 'window';

interface Step {
  id: StepId;
  /** Puts what the step needs on the road, `s` metres along. */
  lay?(g: Sim, s: number, m: Mem): void;
  done(g: Sim, m: Mem): boolean;
  /** Lay it again if the car drove past without managing it. */
  missed?(g: Sim, m: Mem): boolean;
}

interface Mem {
  t: number;
  things: Entity[];
  a: number;
  b: number;
}

const AHEAD = 105;
const past = (g: Sim, m: Mem): boolean => m.things.length > 0 && m.things.every((e) => e.s < g.car.s - 6);

const STEPS: readonly Step[] = [
  {
    id: 'steer',
    lay: (g, s, m) => {
      // One light to the left, one to the right, until both have been fetched.
      for (const [i, x] of [-5.2, 5.2].entries()) for (let k = 0; k < 4; k++) m.things.push(g.spawn('mote', s + i * 60 + k * 5, x, 0.8));
    },
    done: (_g, m) => {
      for (const e of m.things) if (e.hit >= 0) e.x0 < 0 ? (m.a = 1) : (m.b = 1);
      return m.a > 0 && m.b > 0;
    },
    missed: past,
  },
  {
    id: 'jump',
    lay: (g, s, m) => {
      const e = g.spawn('bar', s, 0);
      m.things.push(e);
    },
    done: (g, m) => m.things.some((e) => e.hit < 0 && e.s < g.car.s - 3),
    missed: (g, m) => m.things.some((e) => e.hit >= 0) || past(g, m),
  },
  {
    id: 'boost',
    done: (g, m) => {
      if (g.car.boosting) m.a += 1 / 120;
      return m.a > 1.1;
    },
  },
  {
    id: 'near',
    lay: (g, s, m) => {
      m.a = g.stats.nears;
      for (let i = 0; i < 4; i++) m.things.push(g.spawn('block', s + i * 34, i % 2 ? 2.6 : -2.6));
    },
    done: (g, m) => g.stats.nears > m.a,
    missed: past,
  },
  {
    id: 'ramp',
    lay: (g, s, m) => {
      m.a = g.stats.rings;
      m.things.push(...g.ramp(s, 0));
    },
    done: (g, m) => g.stats.rings >= m.a + 2,
    missed: past,
  },
  { id: 'eyes', done: (_g, m) => m.t > 5.2 },
  { id: 'fever', done: (_g, m) => m.t > 5.2 },
  {
    id: 'window',
    lay: (g, s, m) => {
      m.a = g.stats.memories.length;
      m.things.push(g.spawn('memory', s + 40, 0));
    },
    done: (g, m) => g.stats.memories.length > m.a && m.t > 1,
    missed: past,
  },
];
export const LESSON_STEPS = STEPS.map((s) => s.id);

/** The first drive: one thing at a time, each repeated until it works. Nothing can hurt. */
export class Lesson {
  index = -1;
  mem: Mem = { t: 0, things: [], a: 0, b: 0 };
  /** Seconds of rest after finishing a step. */
  private rest: number;

  over = false;

  /** `wait` seconds of open road before the first word. */
  constructor(wait = 1.6) {
    this.rest = wait;
  }

  get step(): StepId | null {
    return this.rest > 0 || this.over ? null : (STEPS[this.index]?.id ?? null);
  }

  /** Runs instead of the obstacle generator. */
  tick(g: Sim, dt: number): void {
    if (this.over) return;
    if (this.rest > 0) {
      this.rest -= dt;
      if (this.rest > 0) return;
      this.index++;
      const next = STEPS[this.index];
      if (!next) {
        this.finish(g);
        return;
      }
      this.mem = { t: 0, things: [], a: 0, b: 0 };
      next.lay?.(g, g.car.s + AHEAD, this.mem);
      g.events.push({ type: 'lesson', step: next.id, phase: 'start' });
      return;
    }
    const step = STEPS[this.index] as Step;
    this.mem.t += dt;
    if (step.done(g, this.mem)) {
      g.events.push({ type: 'lesson', step: step.id, phase: 'done' });
      this.rest = step.id === 'window' ? 6 : 1.1;
    } else if (step.missed?.(g, this.mem)) {
      // Keep what was already managed; only the props come back. And they are solid again by then, or he would learn to drive through them.
      this.mem.things = [];
      g.car.invuln = Math.min(g.car.invuln, 1);
      step.lay?.(g, g.car.s + AHEAD, this.mem);
    }
  }

  /** Lets the first real dream begin. Also what the skip key does. */
  finish(g: Sim): void {
    if (this.over) return;
    this.over = true;
    g.flip.plan = { ...g.flip.plan, duration: g.flip.t + 0.6 };
  }
}
