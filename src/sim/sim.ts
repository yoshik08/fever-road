import type { Controls } from '../core/input';
import { clamp, damp, mod, sat } from '../core/math';
import { Rng, type DreamCode } from '../core/rng';
import type { Flip, Modifier } from '../flips/types';
import { CHALLENGES, type Challenge } from './challenges';
import { NO_POWERS, type Powers } from '../nights';
import { FlipDirector, type FlipPlan, type Route } from './director';
import { Course } from './course';
import { Lesson } from './lesson';
import { spawnAhead } from './spawner';
import { BASE_PHYSICS, DT, flight, isHazard, RAMP_HALF, RAMP_TOP, type Entity, type Hole, type Kind, type LogEntry, type Physics, type SimEvent } from './types';

const COYOTE = 0.1;
const BUFFER = 0.12;
/** Tight box for crashes. */
const CAR_W = 0.72;
const CAR_D = 1.55;
const CAR_H = 1.0;
/** Extra reach of the near-miss box. */
const NEAR = 1.55;
const FEVER_LOW = 37;
const FEVER_HIGH = 42;
export const MAX_LUCIDITY = 3;
/** Slips that can be saved up, and seconds until one comes back. */
export const SLIPS = 2;
const SLIP_BACK = 5;
const SLIP_TIME = 0.12;
const SLIP_WIDE = 5.6;
/** Seconds the car is made of nothing after a slip begins. */
const GHOST = 0.46;
/** Presses of the boost closer together than this belong to one run of them. */
const KICK_GAP = 0.42;
/** Seconds without a crash that open an eye again. */
const CLEAN = 14;

const SIZE: Record<Kind, [w: number, h: number, d: number]> = {
  block: [1.35, 2, 1.3],
  bar: [0, 0.95, 0.5],
  tower: [1.05, 8, 1.05],
  wall: [0, 4.6, 0.7],
  mover: [1.35, 2, 1.3],
  roller: [1.7, 3, 1.5],
  slam: [1.7, 3, 1.7],
  mote: [1.35, 1.4, 1.5],
  shard: [1.5, 1.7, 1.6],
  ring: [2.6, 3, 1],
  pad: [2, 0.6, 3.2],
  // Tall, because a car that comes down from a jump should still find it.
  ramp: [2.9, 5, 3],
  bounce: [2.2, 0.9, 2.2],
  door: [2, 4.6, 0.8],
  memory: [2, 3.4, 1.8],
};

export interface CarState {
  s: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  speed: number;
  grounded: boolean;
  coyote: number;
  buffer: number;
  jumpsLeft: number;
  /** What the car would do by itself, in m/s. The boost adds to this, for as long as it is held. */
  cruise: number;
  boosting: boolean;
  /** Presses of the boost in quick succession, and the seconds since the last one. */
  kicks: number;
  kicked: number;
  airTime: number;
  /** Seconds since the last touchdown. */
  ground: number;
  invuln: number;
  fell: boolean;
  /** The current jump came from the player, so letting go early shortens it. */
  hop: boolean;
  /** Where the wheels point, -1 to 1. The car follows it with a delay. */
  wheel: number;
  /** 0..1. Grows while driving cleanly and makes the car faster. A crash spends it. */
  flow: number;
  /** Flight started by a ramp or a trampoline. */
  ride: Ride | null;
  /** Sideways slip in progress. */
  slip: { t: number; from: number; to: number; side: number } | null;
  /** Slips left, with fractions. */
  charge: number;
  /** Seconds left of going through things. */
  ghost: number;
}

const newCar = (): CarState => ({
  s: 0, x: 0, y: 0, vx: 0, vy: 0, speed: 34, grounded: true, coyote: 0, buffer: 0, jumpsLeft: 0, cruise: 34, boosting: false,
  kicks: 0, kicked: 9, airTime: 0, ground: 1, invuln: 2, fell: false, hop: false, wheel: 0, flow: 0, ride: null, slip: null, charge: SLIPS, ghost: 0,
});

/** A flight is a fixed line over the road, not a throw, so it meets its rings at any speed. */
export interface Ride {
  /** Distance at which the car leaves the lip. */
  s0: number;
  len: number;
  rise: number;
  from: number;
  aim: number;
  kind: 'ramp' | 'bounce';
  flying: boolean;
  rings: number;
  ringsOf: number;
}

export interface ActiveFlip {
  plan: FlipPlan;
  def: Flip;
  mods: Modifier[];
  phys: Physics;
  /** Rolls the road and nothing else. Rows are laid by distance, so a roll taken at some moment would give fast drivers another road. */
  rng: Rng;
  /** For everything that is rolled at a moment: where the eye looks, which way the wheel pulls, what is asked of him. */
  dice: Rng;
  /** Simulation seconds inside this flip. */
  t: number;
  nominal: number;
  difficulty: number;
  nextRow: number;
  lastPattern: string;
  /** Scratch numbers for the flip's own rules. Cleared on every flip. */
  mem: Record<string, number>;
  /** Presentational time scale the flip asks for, for example near giant clocks. */
  timeScale: number;
  /** Sideways acceleration applied by the flip this step. */
  force: number;
  /** Speed multiplier set by the flip this step. */
  push: number;
  course: Course;
  /** Distance at which this dream's lit window stands, and its second chance. */
  windows: number[];
  /** Stretch without obstacles around a window, so it can be reached and read. */
  quiet: { from: number; to: number; e: Entity } | null;
  remembered: boolean;
}

export interface RunStats {
  distance: number;
  nears: number;
  airTime: number;
  bestAir: number;
  flips: number;
  smashes: number;
  motes: number;
  shards: number;
  peakFever: number;
  topSpeed: number;
  challenges: number;
  crashes: number;
  bosses: number;
  sheep: number;
  rings: number;
  /** Longest chain, and slips through something solid. */
  chain: number;
  phases: number;
  /** Flips whose window was reached this run. */
  memories: string[];
  seen: string[];
  mods: string[];
}

/** An endless dream, a night of the story (the very first one explains itself), or the way home. */
export type RunMode = 'dream' | 'lesson' | 'story' | 'homeward';

/** What a run starts with besides its code. */
export interface Terms {
  powers?: Powers;
  route?: Route;
  /** Dreams whose window has been lit before. */
  known?: readonly string[];
  /** Carried over from a checkpoint. */
  score?: number;
  unders?: number;
  seconds?: number;
}

export class Sim {
  /** The two root streams. Gameplay code may only touch `play`. */
  play!: Rng;
  visual!: Rng;
  director!: FlipDirector;
  code!: DreamCode;

  tick = 0;
  time = 0;
  car!: CarState;
  prev!: { s: number; x: number; y: number };
  flip!: ActiveFlip;
  entities: Entity[] = [];
  holes: Hole[] = [];
  score = 0;
  fever = FEVER_LOW;
  delirium = 0;
  lucidity = MAX_LUCIDITY;
  awake = false;
  stats!: RunStats;
  challenge: { def: Challenge; t: number; mem: Record<string, number>; reward: number } | null = null;
  events: SimEvent[] = [];
  log: LogEntry[] = [];
  logging = false;
  /** Set by hidden modes. */
  immortal = false;
  /** The first drive explains itself. Null in every other run. */
  lesson: Lesson | null = null;
  /** The last road: nothing to hit, nothing to lose. */
  homeward = false;
  /** Boss health, or 0 when no boss is around. */
  bossHp = 0;
  bossMax = 0;
  /** What the freed parts of him can do. */
  powers: Powers = NO_POWERS;
  /** Times in a row he has been pulled under in this one dream. The road empties, and Wren holds on harder. */
  mercy = 0;
  /** Crashes she will still catch in this dream. */
  held = 0;
  /** Things done in a row without a crash or a pause. The pot is paid out when the chain ends by itself. */
  chain = 0;
  pot = 0;
  chainT = 0;
  chainMax = 1;
  /** Story: times pulled under tonight, seconds driven tonight, and whether it has been won. */
  unders = 0;
  seconds = 0;
  won = false;
  private known: readonly string[] = [];
  private mark: { score: number; stats: RunStats } | null = null;
  lastInput: Controls = { steer: 0, boost: false, jump: false, jumpEdge: false };
  private ids = 0;
  private pool: Entity[] = [];
  private feverHold = 0;
  /** Seconds since anything went wrong, counted only while an eye is closed. */
  private clean = 0;
  private groundV = 0;
  private challengeAt = 0;
  private doorAt = 0;

  constructor(
    private flips: readonly Flip[],
    private mods: readonly Modifier[],
    private home: Flip,
  ) {}

  get maxLucidity(): number {
    return MAX_LUCIDITY + (this.powers.eye ? 1 : 0);
  }

  /** The last dream of a story night. */
  get final(): boolean {
    const r = this.director.route;
    return r !== null && this.flip.plan.index >= r.stops.length;
  }

  /** Starts a run. Everything the simulation owns is rebuilt here, so a restart cannot leak state. */
  reset(code: DreamCode, mode: RunMode = 'dream', terms: Terms = {}): void {
    this.code = code;
    this.powers = terms.powers ?? NO_POWERS;
    this.known = terms.known ?? [];
    this.unders = terms.unders ?? 0;
    this.seconds = terms.seconds ?? 0;
    this.won = false;
    this.chain = this.pot = this.chainT = 0;
    this.lesson = null;
    this.homeward = mode === 'homeward';
    const root = new Rng(code.seed);
    this.play = root.fork('gameplay');
    this.visual = root.fork('visual');
    this.director = new FlipDirector(code, this.flips, this.mods, this.home, terms.route ?? null);
    this.tick = 0;
    this.time = 0;
    this.ids = 0;
    this.score = terms.score ?? 0;
    this.fever = FEVER_LOW;
    this.delirium = 0;
    this.lucidity = this.maxLucidity;
    this.awake = false;
    this.challenge = null;
    this.events.length = 0;
    this.log.length = 0;
    this.feverHold = 0;
    this.clean = 0;
    this.groundV = 0;
    this.lastInput = { steer: 0, boost: false, jump: false, jumpEdge: false };
    this.stats = {
      distance: 0, nears: 0, airTime: 0, bestAir: 0, flips: 0, smashes: 0, motes: 0, shards: 0, peakFever: FEVER_LOW, topSpeed: 0,
      challenges: 0, crashes: 0, bosses: 0, sheep: 0, rings: 0, chain: 0, phases: 0, memories: [], seen: [], mods: [],
    };
    this.car = newCar();
    this.prev = { s: 0, x: 0, y: 0 };
    if (mode === 'lesson') this.lesson = new Lesson(3.4);
    this.enterFlip(0);
  }

  get multiplier(): number {
    return (1 + (this.fever - FEVER_LOW)) * (this.delirium > 0 ? 2 : 1);
  }

  note(what: string): void {
    if (this.logging) this.log.push({ tick: this.tick, what });
  }

  // ---------------------------------------------------------------- flips

  /** `again` puts the same dream back to its beginning instead of moving on. */
  enterFlip(index: number, again = false): void {
    const plan = this.director.at(index);
    const def = plan.flip;
    for (const e of this.entities) this.pool.push(e);
    this.entities.length = 0;
    this.holes.length = 0;
    const phys: Physics = { ...BASE_PHYSICS, ...def.physics };
    for (const m of plan.mods) m.physics?.(phys);
    const nominal = (48 + Math.min(plan.level, 14) * 2.4) * phys.speed;
    const old = this.flip as ActiveFlip | undefined;
    const c = this.car;
    // As high over the new road as it was over the old one, whatever hill that was on.
    const above = old && index > 0 && !again ? Math.max(0, c.y - this.heightAt(c.x, c.s)) : 0;
    // Keep the car where it was across the road, scaled to the new width.
    if (old && index > 0) {
      const from = old.def.road.halfWidth;
      const wrapped = old.def.road.edge === 'wrap' ? mod(c.x + from, 2 * from) - from : c.x;
      c.x = clamp(wrapped / from, -0.6, 0.6) * def.road.halfWidth;
    }
    const rng = this.play.fork(plan.seed);
    this.flip = {
      plan, def, mods: plan.mods, phys, rng, dice: rng.fork('dice'), t: 0, nominal, difficulty: sat((plan.level - 1 - (again ? this.mercy * 2.5 : 0)) / 14),
      nextRow: index === 0 ? 190 : nominal * 3.4, lastPattern: '', mem: {}, timeScale: 1, force: 0, push: 1,
      course: new Course(def.road.shape, plan.seed), windows: [], quiet: null, remembered: false,
    };
    c.s = 0;
    c.y = above + this.heightAt(c.x, 0);
    c.grounded &&= above < 0.2;
    c.vx *= 0.3;
    c.fell = false;
    c.ride = null;
    c.invuln = Math.max(c.invuln, 2.4);
    this.prev = { s: c.s, x: c.x, y: c.y };
    this.bossHp = this.bossMax = 0;
    const r = this.flip.rng;
    if (def.kind === 'normal') this.flip.windows = [0.4, 0.74].map((k) => nominal * plan.duration * (k + r.range(-0.05, 0.05)));
    this.challengeAt = def.kind === 'normal' && plan.level > 1 && r.chance(0.62) ? r.range(5, 8) : Infinity;
    this.doorAt = def.kind === 'normal' && plan.level > 1 && r.chance(0.14) ? r.range(11, 16) : Infinity;
    if (this.challenge) this.endChallenge(false);
    if (!again) this.mercy = 0;
    this.held = Math.min(5, Math.max(0, this.mercy - 1));
    if (index > 0 && !again) {
      this.stats.flips = index;
      this.score += 500 * this.multiplier;
      if (this.lucidity < this.maxLucidity) this.lucidity++;
      // A chain survives the change of dream.
      if (this.chain > 0) this.chainT = Math.max(this.chainT, 4.5);
    }
    if (!this.stats.seen.includes(def.id)) this.stats.seen.push(def.id);
    for (const m of plan.mods) if (!this.stats.mods.includes(m.id)) this.stats.mods.push(m.id);
    c.slip = null;
    c.ghost = 0;
    if (!again) this.mark = { score: this.score, stats: { ...this.stats, memories: [...this.stats.memories], seen: [...this.stats.seen], mods: [...this.stats.mods] } };
    def.start?.(this);
    this.events.push({ type: again ? 'again' : 'flip', index });
    if (this.final && this.bossMax > 0) this.weaken();
    this.note(`flip ${index} ${def.id} [${plan.mods.map((m) => m.id).join('+')}] ${plan.duration.toFixed(3)}s ${plan.transition}`);
    if (this.lesson && index === 0) this.flip.plan = { ...plan, duration: 1e9 };
    else spawnAhead(this);
  }

  /** Every door on the way here takes something out of whoever waits at the end, and so does every second try. */
  private weaken(): void {
    const lit = (this.director.route?.dreams ?? []).filter((id) => this.known.includes(id) || this.stats.memories.includes(id)).length;
    const off = Math.max(0, Math.min(this.bossMax - 2, Math.floor(lit / 2)));
    // Two times under, and what he did to it stays done.
    const tired = Math.floor(this.mercy / 2);
    if (off + tired <= 0) return;
    this.bossHp = Math.max(1, this.bossMax - off - tired);
    if (off > 0 && this.mercy === 0) this.events.push({ type: 'weak', lit, off });
    this.note(`weak ${off}`);
  }

  /**
   * Pulled under: the same dream from the top, with everything earned since then taken back. Somebody who only wanted to begin again is not
   * worn out, so `chosen` empties no road and tires no boss.
   */
  again(chosen = false): void {
    const m = this.mark;
    if (m) {
      this.score = m.score;
      // Windows stay lit. Nothing takes those back.
      const memories = [...new Set([...m.stats.memories, ...this.stats.memories])];
      this.stats = { ...m.stats, memories, crashes: this.stats.crashes, seen: [...m.stats.seen], mods: [...m.stats.mods] };
    }
    this.unders++;
    if (!chosen) this.mercy++;
    this.awake = false;
    this.lucidity = this.maxLucidity;
    this.fever = FEVER_LOW;
    this.feverHold = this.delirium = this.clean = 0;
    this.chain = this.pot = this.chainT = 0;
    this.challenge = null;
    // Nothing of the way he went under, not the hill under the wheels nor a finger on the jump, reaches into the next try.
    this.groundV = 0;
    Object.assign(this.car, newCar());
    this.note('again');
    this.enterFlip(this.flip.plan.index, true);
    this.car.speed = this.flip.nominal * 0.75;
  }

  /** One more thing done well in a row. */
  link(points: number): void {
    this.chain++;
    this.stats.chain = Math.max(this.stats.chain, this.chain);
    this.pot += points * this.multiplier * (1 + Math.min(this.chain - 1, 40) * 0.08);
    this.chainMax = 3.6 - Math.min(this.chain, 40) * 0.035;
    this.chainT = this.chainMax;
    this.events.push({ type: 'chain', n: this.chain, pot: this.pot });
  }

  private bank(): void {
    const points = Math.floor(this.pot);
    this.score += points;
    this.events.push({ type: 'bank', n: this.chain, points });
    this.note(`bank ${this.chain} ${points}`);
    this.chain = this.pot = this.chainT = 0;
  }

  heightAt(x: number, s: number): number {
    const h = this.flip.def.road.height;
    return h ? h.js(x, s, this.flip.t) : 0;
  }

  spawn(kind: Kind, s: number, x: number, y = 0): Entity {
    const size = SIZE[kind];
    const hw = this.flip.def.road.halfWidth;
    const e = this.pool.pop() ?? ({} as Entity);
    e.id = ++this.ids;
    e.kind = kind;
    e.s = s;
    e.x = e.x0 = x;
    e.y = e.y0 = y;
    e.w = kind === 'bar' ? hw : kind === 'wall' ? hw * 0.5 : size[0];
    e.h = size[1];
    e.d = size[2];
    e.amp = 0;
    e.freq = 1;
    e.phase = 0;
    e.vs = 0;
    // A cheap hash keeps shape variation from consuming gameplay rolls.
    e.seed = ((this.ids * 0.61803398875) % 1 + (s * 0.0137) % 1) % 1;
    e.tag = 0;
    e.len = 0;
    e.rise = 0;
    e.aim = x;
    e.born = this.time;
    e.hit = -1;
    e.passed = false;
    // Around a lit window the road stays empty.
    const q = this.flip.quiet;
    if (q && kind !== 'memory' && s > q.from && s < q.to && isHazard(kind)) {
      e.hit = -2;
      return e;
    }
    this.entities.push(e);
    this.note(`spawn ${kind} #${e.id} s=${s.toFixed(3)} x=${x.toFixed(3)} y=${y.toFixed(3)}`);
    return e;
  }

  hole(s0: number, s1: number, x: number, w: number): void {
    const q = this.flip.quiet;
    // A window over a gap moves onto the bridge, or up into the jump.
    if (q && s0 < q.e.s && s1 > q.e.s) {
      if (w > 0) q.e.x = q.e.x0 = x;
      else q.e.y = q.e.y0 = 2.2;
    }
    this.holes.push({ s0, s1, x, w });
    this.note(`hole s=${s0.toFixed(3)}..${s1.toFixed(3)} x=${x.toFixed(3)} w=${w.toFixed(3)}`);
  }

  /** Sideways distance from the car, going the short way round on tubes. */
  dx(x: number): number {
    const r = this.flip.def.road;
    const d = x - this.car.x;
    return r.edge === 'wrap' ? mod(d + r.halfWidth, 2 * r.halfWidth) - r.halfWidth : d;
  }

  solidAt(x: number, s: number): boolean {
    for (const h of this.holes) if (s > h.s0 && s < h.s1 && Math.abs(x - h.x) >= h.w) return false;
    return this.flip.def.road.solid?.(x, s, this.flip.t) ?? true;
  }

  // ---------------------------------------------------------------- step

  step(input: Controls): void {
    this.lastInput = input;
    const f = this.flip;
    const c = this.car;
    this.prev.s = c.s;
    this.prev.x = c.x;
    this.prev.y = c.y;
    if (this.awake || this.won) return;
    this.tick++;
    this.time = this.tick * DT;
    this.seconds += DT;
    f.t += DT;
    f.force = 0;
    f.push = 1;
    f.timeScale = 1;
    f.def.tick?.(this, DT);
    for (const m of f.mods) m.tick?.(this, DT);
    this.drive(input);
    this.moveEntities();
    this.collide();
    this.scoring();
    if (this.lesson && f.plan.index === 0) this.lesson.tick(this, DT);
    else spawnAhead(this);
    this.runChallenge();
    if (this.awake) return;
    if (f.t >= this.doorAt) {
      this.doorAt = Infinity;
      // The road there has been laid already. The first of a dozen places a car fits through.
      let s = 0;
      let x = 0;
      for (let i = 0; i < 12; i++) {
        s = c.s + f.nominal * (2.6 + i * 0.1);
        x = f.dice.range(-0.5, 0.5) * f.def.road.halfWidth;
        if (this.passable(s, x)) break;
      }
      this.spawn('door', s, x);
    }
    if (f.t < f.plan.duration) return;
    if (this.final) {
      if (this.chain > 0) this.bank();
      this.won = true;
      this.note('dawn');
      this.events.push({ type: 'dawn' });
    } else this.enterFlip(f.plan.index + 1);
  }

  /** Road under the wheels, and nothing solid there or right before it. */
  private passable(s: number, x: number): boolean {
    for (const d of [-7, 0, 7]) if (!this.solidAt(x, s + d)) return false;
    const at = this.dx(x);
    return !this.entities.some((e) => isHazard(e.kind) && e.hit < 0 && Math.abs(e.s - s) < 15 && Math.abs(this.dx(e.x0) - at) < e.w + e.amp + 1.6);
  }

  /**
   * Extra speed, in m/s. It fades far above what the road was made for. Returns how much of it arrived, 0..1.
   * No hands get further than 120 above cruise. A mouse wheel on the boost would, without end, so at 160 nothing is left.
   */
  shove(v: number): number {
    const c = this.car;
    const over = c.speed - c.cruise;
    const power = clamp(1 - (over - 55) / 50, 0.15, 1) * clamp(4 - over / 40, 0, 1);
    c.speed += v * power;
    return power;
  }

  /** One press of the boost. */
  private kick(): void {
    const c = this.car;
    const power = this.shove(5);
    c.kicks++;
    c.kicked = 0;
    this.events.push({ type: 'kick', n: c.kicks, power });
  }

  private drive(input: Controls): void {
    const f = this.flip;
    const p = f.phys;
    const c = this.car;
    const road = f.def.road;

    // Steering in two stages: the hands turn the wheel, the car follows. Both are quick, neither is instant,
    // and that delay is what makes the car feel as if it weighed something.
    const hands = clamp(input.steer, -1, 1);
    const feel = clamp(input.feel ?? 1, 0.5, 2);
    c.wheel = damp(c.wheel, hands, (hands === 0 ? 26 : hands * c.wheel < 0 ? 26 : 14) * feel, DT);
    const top = p.steer * (0.94 + 0.16 * clamp(c.speed / 90, 0, 1.3));
    // A quick tap barely turns the wheel, so it is a small correction; holding on swings the car across.
    const aim = Math.sign(c.wheel) * Math.pow(Math.abs(c.wheel), 1.4) * top;
    const hold = c.grounded ? 1 : c.ride ? Math.max(p.air, 0.8) : p.air;
    // Steering against a slide bites harder than starting one; letting go runs out over a car's width or so.
    const bite = aim * c.vx < 0 ? 1.6 : hands === 0 ? 1.3 : 1.1;
    c.vx = damp(c.vx, aim, p.grip * hold * bite * (0.6 + 0.4 * feel), DT);
    const land = f.course.feel(c.s);
    // Corners pull the car outwards, more so the faster it goes.
    if (c.grounded && road.edge !== 'wrap') c.vx += clamp((land.turn * c.speed * c.speed * 0.15) / (1 + (road.shape.bank ?? 0) * 0.4), -10, 10) * DT;
    c.vx += f.force * DT;
    this.slide(input, hands);
    if (!c.slip) c.x += c.vx * DT;

    c.flow = Math.min(1, c.flow + DT * 0.03);
    const cruise = f.nominal * (0.95 + 0.2 * c.flow) * f.push * (this.delirium > 0 ? 1.2 : 1);

    c.cruise = cruise;

    // Boost: hold it for a steady push, or hammer it. There is no fuel. Every press is a kick of its own, and kicks add up
    // for as long as the hands last.
    const want = input.boost;
    if (want !== c.boosting) {
      c.boosting = want;
      this.events.push({ type: 'boost', on: want });
      if (want) this.kick();
    } else if (input.boostEdge) this.kick();
    c.kicked += DT;
    if (c.kicked > KICK_GAP) c.kicks = 0;

    const gap = cruise * (c.boosting ? p.boost : 1) - c.speed;
    c.speed += (gap > 0 ? Math.min(gap * 3, c.boosting ? 40 : 19) : Math.max(gap * 0.8, -26)) * DT;
    if (c.grounded) c.speed = Math.max(12 * Math.min(1, f.push), c.speed - land.climb * 24 * DT);
    c.s += c.speed * DT;
    this.stats.topSpeed = Math.max(this.stats.topSpeed, c.speed);

    // Edges
    const lim = road.halfWidth - 1.05;
    if (road.edge === 'rail' && Math.abs(c.x) > lim) {
      const side = Math.sign(c.x);
      c.x = side * lim;
      if (c.vx * side > 6) {
        this.events.push({ type: 'rail', side });
        c.flow = Math.max(0, c.flow - 0.04);
      }
      c.vx = -c.vx * 0.35;
    } else if (road.edge === 'soft' && Math.abs(c.x) > lim + 0.6) {
      const over = Math.abs(c.x) - lim - 0.6;
      c.vx -= Math.sign(c.x) * over * 34 * DT;
      if (c.grounded) c.speed -= c.speed * Math.min(over, 3) * 0.16 * DT;
      if (over > 5) c.x = Math.sign(c.x) * (lim + 5.6);
    }

    // Jumping
    c.invuln = Math.max(0, c.invuln - DT);
    c.buffer = input.jumpEdge ? BUFFER : Math.max(0, c.buffer - DT);
    const onRoad = (road.edge !== 'void' || Math.abs(c.x) < road.halfWidth + 0.35) && this.solidAt(c.x, c.s);
    const ground = this.heightAt(c.x, c.s);
    if (c.ride && this.fly(input, ground, hands, onRoad)) return;
    if (c.grounded) {
      c.ground += DT;
      const vg = (ground - c.y) / DT;
      if (!onRoad) {
        c.grounded = false;
        c.coyote = COYOTE;
        c.vy = Math.min(0, this.groundV);
        c.airTime = 0;
      } else if (this.groundV > 5 && vg < this.groundV - p.gravity * DT * 2.2) {
        // Crests throw the car when it is going fast enough.
        c.grounded = false;
        c.coyote = COYOTE;
        c.vy = Math.min(this.groundV, 20);
        c.airTime = 0;
        c.hop = false;
        this.groundV = 0;
      } else {
        this.groundV = clamp(vg, -60, 60);
        c.y = ground;
        c.vy = 0;
      }
    } else {
      c.coyote = Math.max(0, c.coyote - DT);
    }

    if (c.buffer > 0 && (c.grounded || c.coyote > 0)) {
      c.buffer = 0;
      c.coyote = 0;
      c.grounded = false;
      c.airTime = 0;
      // Off a hill it goes higher, also in the moment after the hill has let go.
      c.vy = Math.max(c.vy, p.jump + clamp(Math.max(this.groundV, c.vy), 0, 8) * 0.5);
      c.hop = true;
      this.groundV = 0;
      c.jumpsLeft = p.airJumps;
      this.events.push({ type: 'jump', air: false });
    } else if (input.jumpEdge && !c.grounded && c.jumpsLeft > 0 && c.coyote <= 0) {
      c.buffer = 0;
      c.jumpsLeft--;
      c.vy = p.jump * 0.86;
      this.events.push({ type: 'jump', air: true });
    }

    if (!c.grounded) {
      const float = input.jump && c.vy < 0 ? p.glide : 1;
      // Letting go early makes a short hop.
      const cut = c.hop && !input.jump && c.vy > 4 && c.airTime < 0.3 && c.jumpsLeft === p.airJumps ? 1.55 : 1;
      c.vy -= p.gravity * float * cut * DT;
      if (float < 1) c.vy = Math.max(c.vy, -26 * Math.max(float, 0.15));
      c.y += c.vy * DT;
      c.airTime += DT;
      this.stats.airTime += DT;
      if (c.y <= ground && c.vy <= 0 && onRoad && c.y > ground - 2.2) this.touchdown(ground);
      else if (c.y < ground - 16) this.fall();
    }
  }

  /** The slip: a sidestep that takes no time and no notice of anything in between. Without a direction it goes straight on. */
  private slide(input: Controls, hands: number): void {
    const c = this.car;
    c.ghost = Math.max(0, c.ghost - DT);
    if (!this.powers.slip) return;
    c.charge = Math.min(SLIPS, c.charge + DT / SLIP_BACK);
    if (input.slipEdge && c.charge >= 1 && !c.slip) {
      const road = this.flip.def.road;
      const lim = road.edge === 'wrap' ? Infinity : road.halfWidth - 1.1;
      let side = Math.abs(hands) > 0.2 ? Math.sign(hands) : 0;
      const to = clamp(c.x + side * SLIP_WIDE, -lim, lim);
      if (Math.abs(to - c.x) < 1) side = 0;
      c.slip = { t: 0, from: c.x, to: side ? to : c.x, side };
      c.charge -= 1;
      c.ghost = GHOST;
      if (!side) c.speed += 14;
      if (!c.grounded) c.vy = Math.max(c.vy, 3);
      this.events.push({ type: 'slip', side });
      this.note(`slip ${side}`);
    }
    const k = c.slip;
    if (!k) return;
    k.t += DT / SLIP_TIME;
    c.x = k.from + (k.to - k.from) * (1 - Math.pow(1 - Math.min(1, k.t), 3));
    if (k.t >= 1) {
      c.slip = null;
      c.vx = k.side * 5;
    }
  }

  /** One step of a ramp or trampoline flight. Returns false once the car is on its own again. */
  private fly(input: Controls, ground: number, hands: number, onRoad: boolean): boolean {
    const c = this.car;
    const p = this.flip.phys;
    const r = c.ride as Ride;
    const d = c.s - r.s0;
    if (!r.flying) {
      // Still climbing. Whoever slides off the side falls the rest.
      if (Math.abs(this.dx(r.aim)) > 4.2) {
        c.ride = null;
        c.grounded = c.y < ground + 0.2;
        c.airTime = 0;
        return false;
      }
      const up = clamp((d + 2 * RAMP_HALF) / (2 * RAMP_HALF), 0, 1);
      const slope = ground + RAMP_TOP * up;
      // Coming down onto a ramp from a jump: keep falling until the slope is there.
      if (c.y > slope + 0.05 && !c.grounded) c.vy = Math.max(c.vy - p.gravity * DT, -30);
      else c.vy = 0;
      c.y = Math.max(slope, c.y + c.vy * DT);
      if (c.vy === 0) c.grounded = true;
      if (d < 0) return true;
      r.from = Math.max(RAMP_TOP, c.y - ground);
      this.takeOff(r);
    }
    // A second jump or an opened umbrella leaves the line.
    const jumps = input.jumpEdge && c.jumpsLeft > 0 && d > 2;
    if (jumps || (input.jump && p.glide < 0.5 && d > r.len * 0.6)) {
      c.ride = null;
      return false;
    }
    const y = ground + flight(d, r.len, r.rise, r.from);
    c.vy = clamp((y - c.y) / DT, -40, 40);
    c.y = y;
    c.airTime += DT;
    this.stats.airTime += DT;
    // Hands off, the car settles towards the rings. Any steering wins.
    const pull = clamp(this.dx(r.aim) * 18 - c.vx * 3, -60, 60) - this.flip.force;
    c.vx += pull * (1 - Math.abs(hands)) * DT;
    // Up here nobody sees the edge coming, so it holds.
    const side = this.flip.def.road.halfWidth - 0.8;
    if (this.flip.def.road.edge === 'void' && Math.abs(c.x) > side) {
      c.x = clamp(c.x, -side, side);
      c.vx = 0;
    }
    if (d < r.len) return true;
    c.ride = null;
    if (r.kind === 'ramp' && r.ringsOf > 0) {
      this.events.push({ type: 'rings', count: r.rings, of: r.ringsOf });
      if (r.rings === r.ringsOf) {
        this.link(600);
        this.shove(12);
        c.flow = Math.min(1, c.flow + 0.15);
        this.heat(0.3);
      }
    }
    if (onRoad) this.touchdown(ground);
    return true;
  }

  private takeOff(r: Ride): void {
    const c = this.car;
    r.flying = true;
    c.grounded = false;
    c.coyote = 0;
    c.airTime = 0;
    c.hop = false;
    c.jumpsLeft = this.flip.phys.airJumps;
    this.groundV = 0;
    this.events.push({ type: 'pickup', kind: r.kind, s: c.s, x: c.x, y: c.y, tag: 0 });
  }

  /** Length and height of a ramp flight in this gravity. Weak gravity means a long, high one. */
  private leap(): { len: number; rise: number } {
    const k = Math.sqrt(BASE_PHYSICS.gravity / this.flip.phys.gravity);
    return { len: this.flip.nominal * clamp(1.15 * k, 1, 1.8), rise: 4.7 * clamp(k, 0.9, 1.45) };
  }

  /** A ramp with rings exactly on the line it throws the car along. */
  ramp(s: number, x: number, rings = 3): Entity[] {
    const e = this.spawn('ramp', s, x);
    const { len, rise } = this.leap();
    e.len = len;
    e.rise = rise;
    e.tag = rings;
    const out = [e];
    for (let i = 0; i < rings; i++) {
      const d = (len * (i + 1)) / (rings + 1);
      out.push(this.spawn('ring', s + RAMP_HALF + d, x, flight(d, len, rise, RAMP_TOP) - 0.6));
    }
    return out;
  }

  /** The lit window: one memory per dream, on a stretch where nothing else asks for attention. `side` is -1 to 1. */
  lightWindow(at: number, side: number): void {
    const f = this.flip;
    const s = f.def.windowAt?.(at) ?? at;
    const x = side * f.def.road.halfWidth;
    const e = this.spawn('memory', s, x, 0);
    f.quiet = { from: s - 24, to: s + f.nominal * 1.7, e };
    const q = f.quiet;
    this.entities = this.entities.filter((o) => {
      const go = isHazard(o.kind) && o.s > q.from && o.s < q.to;
      if (go) this.pool.push(o);
      return !go;
    });
    for (const h of this.holes) if (h.s0 < s && h.s1 > s) h.w > 0 ? (e.x = e.x0 = h.x) : (e.y = e.y0 = 2.2);
  }

  private touchdown(ground: number): void {
    const c = this.car;
    const p = this.flip.phys;
    const force = -c.vy;
    const air = c.airTime;
    c.y = ground;
    this.events.push({ type: 'land', force, air });
    if (air > 0.95) {
      this.stats.bestAir = Math.max(this.stats.bestAir, air);
      this.link(air * 120);
      this.heat(Math.min(air * 0.12, 0.5));
    }
    if (p.bounce > 0 && force > 7 && c.buffer <= 0) {
      c.vy = force * p.bounce;
      c.airTime = 0;
      c.coyote = COYOTE;
      return;
    }
    c.vy = 0;
    c.grounded = true;
    c.ground = 0;
    c.airTime = 0;
    this.groundV = 0;
  }

  /** Throws the car upwards: ramps, trampolines and flip-specific launchers. */
  launch(vy: number): void {
    const c = this.car;
    c.ride = null;
    c.hop = false;
    c.vy = Math.max(vy, c.vy);
    c.grounded = false;
    c.coyote = 0;
    c.airTime = 0;
    c.jumpsLeft = this.flip.phys.airJumps;
    this.groundV = 0;
  }

  private fall(): void {
    const c = this.car;
    c.ride = null;
    this.hurt();
    this.events.push({ type: 'fall', fatal: this.awake });
    // Set the car back down where the road still exists.
    let s = c.s;
    for (const h of this.holes) if (s > h.s0 - 4 && s < h.s1 + 12) s = h.s1 + 12;
    c.s = s;
    c.x = 0;
    c.vx = 0;
    c.y = this.heightAt(0, s) + 7;
    c.vy = 0;
    c.speed *= 0.7;
    c.invuln = 2.6;
    this.prev = { s: c.s, x: c.x, y: c.y };
  }

  /** An eye closes. Flips may call this for dangers that are not on the road. */
  hurt(): void {
    // Whoever has beaten a boss cannot go under any more before the dream lets go of him.
    if (this.bossMax > 0 && this.bossHp <= 0) return;
    this.stats.crashes++;
    this.clean = 0;
    if (this.chain > 0) {
      this.events.push({ type: 'broken', n: this.chain, pot: this.pot });
      this.chain = this.pot = this.chainT = 0;
    }
    this.car.flow *= 0.25;
    if (this.homeward || (this.lesson && this.flip.plan.index === 0)) return;
    this.fever = Math.max(FEVER_LOW, this.fever - 1.6);
    if (this.immortal) return;
    if (this.held > 0) {
      this.held--;
      this.note('caught');
      this.events.push({ type: 'caught', left: this.held });
      return;
    }
    // Nobody wakes from the very first dream of a night: the last eye stays open until the second.
    if (this.lucidity === 1 && this.flip.plan.level < 2) return;
    this.lucidity--;
    if (this.lucidity <= 0) {
      this.awake = true;
      this.note('wake');
      this.events.push({ type: 'wake' });
    } else if (this.powers.shout) this.shout();
  }

  /** Everything solid on the next stretch hears about it. */
  private shout(): void {
    let count = 0;
    for (const e of this.entities) {
      if (e.hit >= 0 || e.passed || !isHazard(e.kind) || e.s < this.car.s || e.s > this.car.s + 120) continue;
      e.hit = this.time;
      count++;
    }
    this.events.push({ type: 'shout', count });
    this.note(`shout ${count}`);
  }

  heat(amount: number): void {
    if (this.delirium > 0) return;
    this.fever = Math.min(FEVER_HIGH, this.fever + amount);
    this.feverHold = 2.2;
    this.stats.peakFever = Math.max(this.stats.peakFever, this.fever);
    if (this.fever >= FEVER_HIGH) {
      this.delirium = 8;
      this.note('delirium');
      this.events.push({ type: 'delirium', on: true });
    }
  }

  private scoring(): void {
    const c = this.car;
    const d = c.speed * DT;
    this.stats.distance += d;
    if (this.chain > 0) {
      this.chainT -= DT;
      if (this.chainT <= 0) this.bank();
    }
    this.clean = this.lucidity < this.maxLucidity ? this.clean + DT : 0;
    if (this.clean > CLEAN) {
      this.clean = 0;
      this.lucidity++;
      this.note('eye');
      this.events.push({ type: 'eye' });
    }
    this.score += d * this.multiplier * 0.5;
    if (!c.grounded && c.airTime > 0.5) this.score += DT * 60 * this.multiplier;
    if (this.delirium > 0) {
      this.delirium -= DT;
      if (this.delirium <= 0) {
        this.delirium = 0;
        this.fever = 38.6;
        c.invuln = Math.max(c.invuln, 1.2);
        this.events.push({ type: 'delirium', on: false });
      }
    } else if (this.feverHold > 0) this.feverHold -= DT;
    else this.fever = Math.max(FEVER_LOW, this.fever - 0.09 * DT);
  }

  // ---------------------------------------------------------------- things on the road

  private moveEntities(): void {
    const list = this.entities;
    const hook = this.flip.def.hazard;
    const t = this.flip.t;
    // Whoever has been asked not to eat the lights does not have them thrown at him.
    const magnet = this.powers.magnet && this.challenge?.def.id !== 'fasting';
    let n = 0;
    for (let i = 0; i < list.length; i++) {
      const e = list[i] as Entity;
      if (e.s < this.car.s - 30) {
        this.pool.push(e);
        continue;
      }
      list[n++] = e;
      if (e.hit >= 0) continue;
      if (e.vs !== 0 && e.s - this.car.s < 260) e.s += e.vs * DT;
      // With his ears free the lights come by themselves.
      if (magnet && (e.kind === 'mote' || e.kind === 'shard')) {
        const ds = e.s - this.car.s;
        if (ds > -3 && ds < 46) {
          const k = Math.min(1, DT * 7 * (1 - ds / 46));
          e.x += this.dx(e.x) * -k;
          e.y += (this.car.y - this.heightAt(e.x, e.s) + 0.4 - e.y) * k;
        }
      }
      if (e.kind === 'mover') e.x = e.x0 + Math.sin(t * e.freq + e.phase) * e.amp;
      else if (e.kind === 'slam') {
        // Hangs, trembles, drops, rests, rises.
        const u = mod(t * e.freq * 0.32 + e.phase * 0.159, 1);
        e.y = e.y0 + (u < 0.5 ? 7 : u < 0.58 ? 7 * (1 - Math.pow((u - 0.5) / 0.08, 2)) : u < 0.8 ? 0 : 7 * ((u - 0.8) / 0.2));
      }
      hook?.(e, this);
    }
    list.length = n;
    const holes = this.holes;
    while (holes.length > 0 && (holes[0] as Hole).s1 < this.car.s - 40) holes.shift();
  }

  private collide(): void {
    const c = this.car;
    const bottom = c.y;
    const top = c.y + CAR_H;
    for (const e of this.entities) {
      if (e.hit >= 0 || e.passed) continue;
      const ds = e.s - c.s;
      if (ds > 12) continue;
      const adx = Math.abs(this.dx(e.x));
      const base = e.y + this.heightAt(e.x, e.s);
      const reach = Math.abs(ds) < e.d + CAR_D;

      if (!isHazard(e.kind)) {
        if (reach && adx < e.w + CAR_W && bottom < base + e.h && top > base - 0.4) this.collect(e);
        else if (ds < -8) e.passed = true;
        continue;
      }
      const overlapY = bottom < base + e.h * 0.84 && top > base + 0.05;
      if (reach && adx < e.w * 0.88 + CAR_W && overlapY) {
        if (this.delirium > 0) {
          this.smash(e);
          // A sheep counts, however it was met.
          if (this.flip.def.bumpers) this.flip.def.bumped?.(e, this);
          continue;
        }
        if (c.ghost > 0) {
          e.passed = true;
          this.stats.phases++;
          this.link(250);
          this.heat(0.3);
          this.note(`phase ${e.kind} #${e.id}`);
          this.events.push({ type: 'phase', s: e.s, x: e.x, y: base });
          continue;
        }
        if (c.invuln > 0) continue;
        if (this.flip.def.bumpers) {
          this.bump(e, base);
          continue;
        }
        e.hit = this.time;
        c.invuln = 2.6;
        c.speed *= 0.5;
        c.vx = Math.sign(-this.dx(e.x) || 1) * 9;
        this.hurt();
        this.note(`crash ${e.kind} #${e.id}`);
        this.events.push({ type: 'crash', s: e.s, x: e.x, y: base, kind: e.kind, fatal: this.awake });
        if (this.awake) return;
        continue;
      }
      if (ds < -(e.d + CAR_D)) {
        e.passed = true;
        const side = adx - e.w - CAR_W;
        const over = bottom - (base + e.h);
        const beside = side > -0.5 && side < NEAR && bottom < base + e.h && top > base;
        const above = side <= 0 && over > -0.5 && over < 1.7;
        const under = side <= 0 && base > c.y + CAR_H - 0.1 && base < c.y + 3.4;
        if ((beside || above || under) && c.invuln <= 0) {
          this.stats.nears++;
          this.shove(2.4);
          c.flow = Math.min(1, c.flow + 0.05);
          c.charge = Math.min(SLIPS, c.charge + 0.2);
          this.link(100);
          this.heat(0.34);
          this.note(`near ${e.kind} #${e.id}`);
          this.events.push({ type: 'near', s: e.s, x: beside ? (e.x + c.x) / 2 : c.x, y: c.y + 0.6, side: Math.sign(this.dx(e.x)), over: !beside });
        }
      }
    }
  }

  /** Pinball rules: everything solid is also a spring. */
  private bump(e: Entity, y: number): void {
    const c = this.car;
    c.vx = (Math.sign(-this.dx(e.x)) || 1) * 24;
    c.vy = 9;
    c.grounded = false;
    c.hop = false;
    c.airTime = 0;
    c.invuln = 0.28;
    e.phase = this.flip.t;
    this.link(120);
    this.heat(0.22);
    this.shove(2);
    this.note(`bump #${e.id}`);
    this.flip.def.bumped?.(e, this);
    this.events.push({ type: 'cue', name: 'bump', x: e.x, s: e.s, y });
  }

  smash(e: Entity): void {
    e.hit = this.time;
    this.stats.smashes++;
    this.link(250);
    this.events.push({ type: 'smash', s: e.s, x: e.x, y: e.y, kind: e.kind });
  }

  private collect(e: Entity): void {
    const c = this.car;
    if (e.kind === 'ramp') {
      if (c.ride || (!c.grounded && c.hop && c.vy > 4)) return;
      e.passed = true;
      const { len, rise } = e.len > 0 ? e : this.leap();
      c.ride = { s0: e.s + RAMP_HALF, len, rise, from: RAMP_TOP, aim: e.x, kind: 'ramp', flying: false, rings: 0, ringsOf: e.tag };
      return;
    }
    if (e.kind === 'bounce') {
      if (c.vy > 1 && !c.ride) return;
      if (c.ride && c.ride.flying && c.s - c.ride.s0 < c.ride.len * 0.7) return;
      e.hit = this.time;
      if (e.len > 0) {
        // Straight to the next one, wherever this one was touched.
        c.ride = { s0: c.s, len: Math.max(20, e.s + e.len - c.s - 2), rise: e.rise, from: Math.max(0, c.y - this.heightAt(c.x, c.s)), aim: e.aim, kind: 'bounce', flying: true, rings: 0, ringsOf: 0 };
        this.takeOff(c.ride);
        this.flip.def.pickup?.(e, this);
        return;
      }
      this.launch(24 * Math.sqrt(this.flip.phys.gravity / BASE_PHYSICS.gravity));
    } else {
      e.hit = this.time;
      if (e.kind === 'mote') {
        this.stats.motes++;
        // Every light is a small hurry.
        this.shove(1.1);
        this.score += 10 * this.multiplier;
        // Lights keep a chain alive without adding to it.
        if (this.chain > 0) this.chainT = Math.min(this.chainMax, this.chainT + 0.3);
        this.heat(0.025);
      } else if (e.kind === 'shard') {
        this.stats.shards++;
        this.link(500);
        this.heat(0.3);
      } else if (e.kind === 'ring') {
        this.stats.rings++;
        if (c.ride) c.ride.rings++;
        this.link(150);
        this.shove(3);
        this.heat(0.16);
      } else if (e.kind === 'memory') {
        this.flip.remembered = true;
        // In a short dream the second one stands before the first is reached. It is one door, so that one goes.
        for (const o of this.entities) if (o.kind === 'memory' && o !== e) o.s = -1e6;
        if (!this.stats.memories.includes(this.flip.def.id)) this.stats.memories.push(this.flip.def.id);
        this.link(1000);
        if (this.lucidity < this.maxLucidity) this.lucidity++;
        c.invuln = Math.max(c.invuln, 1.2);
        this.note(`memory ${this.flip.def.id}`);
      } else if (e.kind === 'pad') {
        // Never a brake for whoever comes faster than that.
        c.speed = Math.max(c.speed, Math.min(c.speed + 26, this.flip.nominal * 1.9));
      } else if (e.kind === 'door') {
        this.score += 1000 * this.multiplier;
        this.events.push({ type: 'door' });
        // A door simply ends this dream, but not in this very step: a slow machine may still be building the next one, and time waits
        // for that only in the last tenth of a second.
        this.flip.plan = { ...this.flip.plan, duration: this.flip.t + 0.15 };
      }
    }
    this.flip.def.pickup?.(e, this);
    this.events.push({ type: 'pickup', kind: e.kind as never, s: e.s, x: e.x, y: e.y, tag: e.tag });
  }

  // ---------------------------------------------------------------- mini-challenges

  private runChallenge(): void {
    const f = this.flip;
    if (!this.challenge) {
      if (f.t < this.challengeAt) return;
      this.challengeAt = Infinity;
      const options = CHALLENGES.filter((d) => d.fits(this) && f.plan.duration - f.t > d.seconds + 2);
      if (options.length === 0) return;
      const def = f.dice.pick(options);
      this.challenge = { def, t: 0, mem: {}, reward: def.reward };
      def.start?.(this, this.challenge.mem);
      this.note(`challenge ${def.id}`);
      this.events.push({ type: 'challenge', phase: 'start', id: def.id });
      return;
    }
    const ch = this.challenge;
    ch.t += DT;
    const verdict = ch.def.check(this, ch.mem, ch.t);
    if (verdict === 'won') this.endChallenge(true);
    else if (verdict === 'lost' || ch.t >= ch.def.seconds) this.endChallenge(verdict !== 'lost' && ch.def.timeoutWins === true);
  }

  private endChallenge(won: boolean): void {
    const ch = this.challenge;
    if (!ch) return;
    this.challenge = null;
    if (won) {
      this.stats.challenges++;
      this.stats.shards += ch.reward;
      this.score += 1500 * this.multiplier;
      this.heat(0.6);
    }
    this.note(`challenge ${ch.def.id} ${won ? 'won' : 'lost'}`);
    this.events.push({ type: 'challenge', phase: won ? 'won' : 'lost', id: ch.def.id });
  }

  /** A boss flip calls this from `start`. */
  summon(hp: number): void {
    this.bossHp = this.bossMax = hp;
  }

  /** Bosses call this when the car lands a hit. */
  hurtBoss(): void {
    if (this.bossHp <= 0) return;
    this.bossHp--;
    this.link(2000);
    this.heat(0.8);
    this.note(`boss ${this.bossHp}`);
    if (this.bossHp === 0) {
      this.stats.bosses++;
      this.stats.shards += 5;
      this.events.push({ type: 'boss', phase: 'dead', hp: 0 });
      // Everything it had put in the way falls over with it, and nothing new comes. A few seconds to enjoy that.
      for (const e of this.entities) if (e.hit < 0 && isHazard(e.kind)) e.hit = this.time;
      this.flip.nextRow = Infinity;
      this.flip.plan = { ...this.flip.plan, duration: this.flip.t + 4.5 };
    } else this.events.push({ type: 'boss', phase: 'hurt', hp: this.bossHp });
  }
}
