import { Rng, type DreamCode } from '../core/rng';
import type { Flip, Modifier } from '../flips/types';

/**
 * How one dream becomes the next. The first six are the Lull at work: it pulls a string and the picture gives way.
 * `bleed` is the gentle one for calm mode and first light, `blink` is only ever heavy eyelids.
 */
export const TRANSITIONS = ['slice', 'mask', 'rip', 'drift', 'collapse', 'shatter', 'bleed', 'blink'] as const;
export type TransitionId = (typeof TRANSITIONS)[number];
/** What the director may roll. Bosses always arrive with the mask. */
export const CUTS: readonly TransitionId[] = ['slice', 'rip', 'drift', 'collapse', 'shatter', 'slice', 'mask'];

export interface FlipPlan {
  index: number;
  flip: Flip;
  mods: Modifier[];
  /** Seconds of simulation time. */
  duration: number;
  seed: number;
  transition: TransitionId;
  /** You dream that you woke up. */
  falseWake: boolean;
  /** How hard it is. The endless dream simply counts; the story sets it. */
  level: number;
}

/** One night of the story, or what is left of it. */
export interface Route {
  stops: readonly { flip: Flip; mods: Modifier[]; level: number; wake?: boolean }[];
  /** Seconds on the bed before the first dream. */
  lead: number;
  /** How many dreams of the night were skipped, so that each keeps its own road wherever the drive began. */
  offset: number;
  /** Every dream of the night, also those before the place it was started from. Their windows weaken the boss. */
  dreams: readonly string[];
}

/** Flips available at a given dream depth: 12 to start, 3 more per level. */
export const poolSize = (depth: number): number => 12 + depth * 3;

/**
 * Rolls the whole dream from its code. Plans depend on the code and nothing else, so
 * neither the player nor the renderer can shift what comes next.
 */
export class FlipDirector {
  private rng: Rng;
  private plans: FlipPlan[] = [];
  private bag: Flip[] = [];
  private bossBag: Flip[] = [];
  private last = '';
  private woke = false;
  /** Set when the player asked for a dream by name. */
  conjured = false;
  private forced = new Map<number, { flip: Flip; mods: Modifier[]; duration?: number }>();

  constructor(
    readonly code: DreamCode,
    private flips: readonly Flip[],
    private mods: readonly Modifier[],
    private home: Flip,
    readonly route: Route | null = null,
  ) {
    this.rng = new Rng(code.seed).fork('director');
  }

  at(index: number): FlipPlan {
    const r = this.route;
    const row = index === 0 ? 0 : index + (r?.offset ?? 0);
    while (this.plans.length <= row) this.plans.push(this.roll(this.plans.length));
    const plan = row === index ? (this.plans[row] as FlipPlan) : { ...(this.plans[row] as FlipPlan), index };
    const f = this.forced.get(index);
    if (r && !f) {
      if (index === 0) return { ...plan, duration: r.lead, level: r.stops[0]?.level ?? 0 };
      const stop = r.stops[Math.min(index, r.stops.length) - 1] as Route['stops'][number];
      const boss = stop.flip.kind === 'boss';
      const [lo, hi] = stop.flip.duration;
      // A story boss stays until it is beaten.
      return { ...plan, flip: stop.flip, mods: stop.mods, level: stop.level, falseWake: index > 1 && stop.wake === true, transition: boss ? 'mask' : plan.transition === 'mask' ? 'slice' : plan.transition, duration: boss ? 1e9 : (lo + (hi - lo) * 0.4) * 0.92 };
    }
    return f ? { ...plan, flip: f.flip, mods: f.mods, duration: f.duration ?? plan.duration, falseWake: r ? false : plan.falseWake } : plan;
  }

  /** Debug only. The underlying roll still happens, so later plans do not move. */
  force(index: number, flip: Flip, mods: Modifier[], duration?: number): void {
    this.forced.set(index, { flip, mods, ...(duration === undefined ? {} : { duration }) });
  }

  private roll(index: number): FlipPlan {
    const r = this.rng;
    const seed = r.int(0, 0x7fffffff);
    const cut = r.pick(CUTS);
    const spread = r.next();
    if (index === 0) return { index, flip: this.home, mods: [], duration: 14, seed, transition: cut, falseWake: false, level: 0 };

    let flip: Flip;
    const secret = r.next();
    const secrets = this.flips.filter((f) => f.kind === 'secret');
    if (index % 6 === 5) {
      if (this.bossBag.length === 0) this.bossBag = r.shuffle(this.flips.filter((f) => f.kind === 'boss' && !f.story));
      flip = this.bossBag.pop() ?? this.draw();
    } else if (index > 3 && secret < 0.05 && secrets.length > 0) {
      flip = r.pick(secrets);
      if (flip.id === this.last) flip = secrets.find((f) => f.id !== this.last) ?? flip;
    } else {
      flip = this.draw();
    }
    // Tonight's dream on a Monday always contains Monday.
    const night = /^NIGHT-OF-(\d+)-(\d+)-(\d+)$/.exec(this.code.words);
    if (index === 4 && night && new Date(Number(night[1]), Number(night[2]) - 1, Number(night[3])).getDay() === 1) flip = secrets.find((f) => f.id === 'commute') ?? flip;
    this.last = flip.id;
    const falseWake = !this.woke && index >= 6 && flip.kind === 'normal' && r.next() < 0.22;
    this.woke ||= falseWake;

    // Dreams stack deeper the longer you sleep.
    const count = flip.kind !== 'normal' ? 0 : index < 3 ? 0 : r.next() < 0.3 + index * 0.02 ? (r.next() < 0.25 + index * 0.02 ? 2 : 1) : 0;
    const allowed = r.shuffle(this.mods.filter((m) => !flip.bans?.includes(m.id)));
    const mods: Modifier[] = [];
    for (const m of allowed) {
      if (mods.length >= count) break;
      if (!mods.some((o) => o.kind === m.kind)) mods.push(m);
    }
    const [lo, hi] = flip.duration;
    const transition = flip.kind === 'boss' ? 'mask' : cut;
    return { index, flip, mods, duration: lo + (hi - lo) * spread, seed, transition, falseWake, level: index };
  }

  /** Shuffled bag: every flip is seen before any repeats. */
  private draw(): Flip {
    if (this.bag.length === 0) {
      const pool = this.flips.filter((f) => f.kind === 'normal').slice(0, poolSize(this.code.depth));
      this.bag = this.rng.shuffle(pool.slice());
      const top = this.bag[this.bag.length - 1];
      if (this.bag.length > 1 && top?.id === this.last) this.bag.unshift(this.bag.pop() as Flip);
    }
    return this.bag.pop() ?? this.home;
  }
}
