import type { Controls } from '../core/input';
import { clamp, damp, mod, sat } from '../core/math';
import { Rng, type DreamCode } from '../core/rng';
import type { Flip, Modifier } from '../flips/types';
import { CHALLENGES, type Challenge } from './challenges';
import { FlipDirector, type FlipPlan } from './director';
import { spawnAhead } from './spawner';
import { BASE_PHYSICS, DT, isHazard, type Entity, type Hole, type Kind, type LogEntry, type Physics, type SimEvent } from './types';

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
  ramp: [2.9, 0.9, 3],
  bounce: [2.2, 0.9, 2.2],
  door: [2, 4.6, 0.8],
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
  boost: number;
  boosting: boolean;
  boostLock: boolean;
  airTime: number;
  /** Seconds since the last touchdown. */
  ground: number;
  invuln: number;
  fell: boolean;
}

export interface ActiveFlip {
  plan: FlipPlan;
  def: Flip;
  mods: Modifier[];
  phys: Physics;
  rng: Rng;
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
  seen: string[];
  mods: string[];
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
  /** Boss health, or 0 when no boss is around. */
  bossHp = 0;
  bossMax = 0;
  lastInput: Controls = { steer: 0, boost: false, jump: false, jumpEdge: false };
  private ids = 0;
  private pool: Entity[] = [];
  private feverHold = 0;
  private groundV = 0;
  private challengeAt = 0;
  private doorAt = 0;

  constructor(
    private flips: readonly Flip[],
    private mods: readonly Modifier[],
    private home: Flip,
  ) {}

  /** Starts a run. Everything the simulation owns is rebuilt here, so a restart cannot leak state. */
  reset(code: DreamCode): void {
    this.code = code;
    const root = new Rng(code.seed);
    this.play = root.fork('gameplay');
    this.visual = root.fork('visual');
    this.director = new FlipDirector(code, this.flips, this.mods, this.home);
    this.tick = 0;
    this.time = 0;
    this.ids = 0;
    this.score = 0;
    this.fever = FEVER_LOW;
    this.delirium = 0;
    this.lucidity = MAX_LUCIDITY;
    this.awake = false;
    this.challenge = null;
    this.events.length = 0;
    this.log.length = 0;
    this.feverHold = 0;
    this.groundV = 0;
    this.lastInput = { steer: 0, boost: false, jump: false, jumpEdge: false };
    this.stats = {
      distance: 0, nears: 0, airTime: 0, bestAir: 0, flips: 0, smashes: 0, motes: 0, shards: 0, peakFever: FEVER_LOW, topSpeed: 0,
      challenges: 0, crashes: 0, bosses: 0, sheep: 0, seen: [], mods: [],
    };
    this.car = {
      s: 0, x: 0, y: 0, vx: 0, vy: 0, speed: 34, grounded: true, coyote: 0, buffer: 0, jumpsLeft: 0, boost: 0.6, boosting: false,
      boostLock: false, airTime: 0, ground: 1, invuln: 2, fell: false,
    };
    this.prev = { s: 0, x: 0, y: 0 };
    this.enterFlip(0);
  }

  get multiplier(): number {
    return (1 + (this.fever - FEVER_LOW)) * (this.delirium > 0 ? 2 : 1);
  }

  note(what: string): void {
    if (this.logging) this.log.push({ tick: this.tick, what });
  }

  // ---------------------------------------------------------------- flips

  enterFlip(index: number): void {
    const plan = this.director.at(index);
    const def = plan.flip;
    for (const e of this.entities) this.pool.push(e);
    this.entities.length = 0;
    this.holes.length = 0;
    const phys: Physics = { ...BASE_PHYSICS, ...def.physics };
    for (const m of plan.mods) m.physics?.(phys);
    const nominal = (48 + Math.min(index, 14) * 2.4) * phys.speed;
    const old = this.flip as ActiveFlip | undefined;
    const c = this.car;
    // Keep the car where it was across the road, scaled to the new width.
    if (old && index > 0) {
      const from = old.def.road.halfWidth;
      const wrapped = old.def.road.edge === 'wrap' ? mod(c.x + from, 2 * from) - from : c.x;
      c.x = clamp(wrapped / from, -0.6, 0.6) * def.road.halfWidth;
    }
    this.flip = {
      plan, def, mods: plan.mods, phys, rng: this.play.fork(plan.seed), t: 0, nominal, difficulty: sat((index - 1) / 14),
      nextRow: index === 0 ? 190 : nominal * 3.4, lastPattern: '', mem: {}, timeScale: 1, force: 0, push: 1,
    };
    c.s = 0;
    c.y = Math.max(c.y, 0) + this.heightAt(c.x, 0);
    c.vx *= 0.3;
    c.fell = false;
    c.invuln = Math.max(c.invuln, 2.4);
    this.prev = { s: c.s, x: c.x, y: c.y };
    this.bossHp = this.bossMax = 0;
    const r = this.flip.rng;
    this.challengeAt = def.kind === 'normal' && index > 1 && r.chance(0.62) ? r.range(5, 8) : Infinity;
    this.doorAt = def.kind === 'normal' && index > 1 && r.chance(0.14) ? r.range(11, 16) : Infinity;
    if (this.challenge) this.endChallenge(false);
    if (index > 0) {
      this.stats.flips = index;
      this.score += 500 * this.multiplier;
      if (this.lucidity < MAX_LUCIDITY) this.lucidity++;
    }
    if (!this.stats.seen.includes(def.id)) this.stats.seen.push(def.id);
    for (const m of plan.mods) if (!this.stats.mods.includes(m.id)) this.stats.mods.push(m.id);
    def.start?.(this);
    this.events.push({ type: 'flip', index });
    this.note(`flip ${index} ${def.id} [${plan.mods.map((m) => m.id).join('+')}] ${plan.duration.toFixed(3)}s ${plan.transition}`);
    spawnAhead(this);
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
    e.born = this.time;
    e.hit = -1;
    e.passed = false;
    this.entities.push(e);
    this.note(`spawn ${kind} #${e.id} s=${s.toFixed(3)} x=${x.toFixed(3)} y=${y.toFixed(3)}`);
    return e;
  }

  hole(s0: number, s1: number, x: number, w: number): void {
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
    if (this.awake) return;
    this.tick++;
    this.time = this.tick * DT;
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
    spawnAhead(this);
    this.runChallenge();
    if (this.awake) return;
    if (f.t >= this.doorAt) {
      this.doorAt = Infinity;
      this.spawn('door', c.s + f.nominal * 2.6, f.rng.range(-0.5, 0.5) * f.def.road.halfWidth);
    }
    if (f.t >= f.plan.duration) this.enterFlip(f.plan.index + 1);
  }

  private drive(input: Controls): void {
    const f = this.flip;
    const p = f.phys;
    const c = this.car;
    const road = f.def.road;

    // Steering
    const grip = p.grip * (c.grounded ? 1 : p.air);
    c.vx = damp(c.vx, clamp(input.steer, -1, 1) * p.steer, grip, DT);
    c.vx += f.force * DT;
    c.x += c.vx * DT;

    // Boost: hold to burn, refills slowly and from near misses, motes and air.
    if (!input.boost) c.boostLock = false;
    const want = input.boost && !c.boostLock && c.boost > 0;
    if (want !== c.boosting) {
      c.boosting = want;
      this.events.push({ type: 'boost', on: want });
    }
    if (c.boosting) {
      c.boost -= DT * 0.26;
      if (c.boost <= 0) {
        c.boost = 0;
        c.boostLock = true;
      }
    } else c.boost = Math.min(1, c.boost + DT * 0.055);

    const cruise = f.nominal * (1 + Math.min(f.t, 30) * 0.004) * f.push * (this.delirium > 0 ? 1.2 : 1);
    const target = cruise * (c.boosting ? p.boost : 1);
    c.speed = damp(c.speed, target, target > c.speed ? (c.boosting ? 3.2 : 1.5) : 1.1, DT);
    c.s += c.speed * DT;
    this.stats.topSpeed = Math.max(this.stats.topSpeed, c.speed);

    // Edges
    const lim = road.halfWidth - 1.05;
    if (road.edge === 'rail' && Math.abs(c.x) > lim) {
      const side = Math.sign(c.x);
      c.x = side * lim;
      if (c.vx * side > 6) this.events.push({ type: 'rail', side });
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
      c.vy = p.jump + clamp(this.groundV, 0, 8) * 0.5;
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
      const cut = !input.jump && c.vy > 4 && c.airTime < 0.3 && c.jumpsLeft === p.airJumps ? 1.55 : 1;
      c.vy -= p.gravity * float * cut * DT;
      if (float < 1) c.vy = Math.max(c.vy, -26 * Math.max(float, 0.15));
      c.y += c.vy * DT;
      c.airTime += DT;
      this.stats.airTime += DT;
      if (c.y <= ground && c.vy <= 0 && onRoad && c.y > ground - 2.2) this.touchdown(ground);
      else if (c.y < ground - 16) this.fall();
    }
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
      this.score += air * 120 * this.multiplier;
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
    c.vy = Math.max(vy, c.vy);
    c.grounded = false;
    c.coyote = 0;
    c.airTime = 0;
    c.jumpsLeft = this.flip.phys.airJumps;
    this.groundV = 0;
  }

  private fall(): void {
    const c = this.car;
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

  private hurt(): void {
    this.stats.crashes++;
    this.fever = Math.max(FEVER_LOW, this.fever - 1.6);
    if (this.immortal) return;
    this.lucidity--;
    if (this.lucidity <= 0) {
      this.awake = true;
      this.note('wake');
      this.events.push({ type: 'wake' });
    }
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
      const base = e.y + (isHazard(e.kind) || e.y < 1.4 ? this.heightAt(e.x, e.s) : 0);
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
          continue;
        }
        if (c.invuln > 0) continue;
        if (this.flip.def.bumpers) {
          this.bump(e, base);
          continue;
        }
        e.hit = this.time;
        c.invuln = 1.9;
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
          c.boost = Math.min(1, c.boost + 0.13);
          this.score += 100 * this.multiplier;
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
    c.airTime = 0;
    c.invuln = 0.28;
    e.phase = this.flip.t;
    this.score += 200 * this.multiplier;
    this.heat(0.22);
    c.boost = Math.min(1, c.boost + 0.08);
    this.note(`bump #${e.id}`);
    this.flip.def.bumped?.(e, this);
    this.events.push({ type: 'cue', name: 'bump', x: e.x, s: e.s, y });
  }

  smash(e: Entity): void {
    e.hit = this.time;
    this.stats.smashes++;
    this.score += 250 * this.multiplier;
    this.events.push({ type: 'smash', s: e.s, x: e.x, y: e.y, kind: e.kind });
  }

  private collect(e: Entity): void {
    const c = this.car;
    if (e.kind === 'ramp') {
      if (!c.grounded) return;
      e.passed = true;
      this.launch(19 * Math.sqrt(this.flip.phys.gravity / BASE_PHYSICS.gravity) * (this.flip.phys.gravity > 60 ? 1.1 : 1));
    } else if (e.kind === 'bounce') {
      if (c.vy > 1) return;
      e.hit = this.time;
      this.launch(24 * Math.sqrt(this.flip.phys.gravity / BASE_PHYSICS.gravity));
    } else {
      e.hit = this.time;
      if (e.kind === 'mote') {
        this.stats.motes++;
        c.boost = Math.min(1, c.boost + 0.035);
        this.score += 10 * this.multiplier;
        this.heat(0.025);
      } else if (e.kind === 'shard') {
        this.stats.shards++;
        this.score += 500 * this.multiplier;
        this.heat(0.3);
      } else if (e.kind === 'ring') {
        this.score += 150 * this.multiplier;
        c.boost = Math.min(1, c.boost + 0.1);
        this.heat(0.16);
      } else if (e.kind === 'pad') {
        c.speed = Math.min(c.speed + 26, this.flip.nominal * 1.9);
        c.boost = Math.min(1, c.boost + 0.06);
      } else if (e.kind === 'door') {
        this.score += 1000 * this.multiplier;
        this.events.push({ type: 'door' });
        // The next dream is already warm, so a door simply ends this one.
        this.flip.plan = { ...this.flip.plan, duration: this.flip.t };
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
      const def = f.rng.pick(options);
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
    this.score += 2000 * this.multiplier;
    this.heat(0.8);
    this.note(`boss ${this.bossHp}`);
    if (this.bossHp === 0) {
      this.stats.bosses++;
      this.stats.shards += 5;
      this.events.push({ type: 'boss', phase: 'dead', hp: 0 });
      // Leave a few seconds to enjoy it.
      this.flip.plan = { ...this.flip.plan, duration: this.flip.t + 4.5 };
    } else this.events.push({ type: 'boss', phase: 'hurt', hp: this.bossHp });
  }
}
