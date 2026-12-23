import { Loom } from './render/loom';
import type { Game } from './game';
import { makeCode, parseCode } from './core/rng';
import { FLIPS, flipById, HOME } from './flips';
import { MODS, modById } from './flips/mods';
import type { Modifier } from './flips/types';
import type { QualityId } from './render/quality';
import { CARS, CAR_IDS, type CarId } from './render/cars';
import { sleepwalk } from './sim/bot';
import { nightOf, nightRun } from './campaign';
import { freshCode } from './meta';
import { NIGHTS } from './nights';
import { TRANSITIONS, type TransitionId } from './sim/director';
import { FILMS } from './scenes';
import type { RunMode } from './sim/sim';
import { DT } from './sim/types';

/** F3 overlay. */
export class DebugOverlay {
  private el = document.createElement('pre');
  private on = false;
  private next = 0;
  private lows: number[] = [];

  constructor(private game: Game) {
    this.el.className = 'debug';
    this.el.hidden = true;
    document.body.append(this.el);
  }

  toggle(): void {
    this.on = !this.on;
    this.el.hidden = !this.on;
  }

  update(now: number): void {
    if (!this.on) return;
    this.lows.push(this.game.stats.ms);
    if (now < this.next) return;
    this.next = now + 200;
    const g = this.game;
    const s = g.sim;
    const m = g.renderer.info.memory;
    const size = g.drawingSize;
    this.lows.length = 0;
    this.el.textContent = [
      `fps ${g.stats.fps.toFixed(0)}  ${g.stats.ms.toFixed(1)} ms`,
      `draws ${g.stats.calls}  tris ${(g.stats.triangles / 1000).toFixed(0)}k`,
      `geo ${m.geometries}  tex ${m.textures}  ${g.quality.id} ${size.x}x${size.y}`,
      `flip #${s.flip.plan.index} ${s.flip.def.id}${s.flip.mods.map((x) => ` + ${x.id}`).join('')}`,
      `t ${s.flip.t.toFixed(1)}/${s.flip.plan.duration.toFixed(1)}  tick ${s.tick}`,
      `next ${s.director.at(s.flip.plan.index + 1).flip.id} ${g.next?.ready ? 'warm' : 'weaving'}  slice ${g.loom.worst.toFixed(1)} ms`,
      `seed ${s.code.text}`,
      `s ${s.car.s.toFixed(0)}  x ${s.car.x.toFixed(1)}  y ${s.car.y.toFixed(1)}  v ${s.car.speed.toFixed(0)}`,
    ].join('\n');
  }
}

export interface FeverDebug {
  ready: boolean;
  shaders: typeof Loom.times;
  [key: string]: unknown;
}

declare global {
  interface Window {
    __FEVER_DEBUG__?: FeverDebug;
  }
}

/** Exists only with `?debug=1`. Works in the production build. */
export function installDebug(game: Game, audio: (reset?: boolean) => unknown, tail: (l: number[], p: number) => number): void {
  Loom.times = [];
  game.patience = (globalThis as { __patience?: number }).__patience ?? null;
  const sim = game.sim;
  const modsOf = (ids: string[] = []): Modifier[] => ids.map((id) => modById(id)).filter((m): m is Modifier => m !== undefined);
  const wait = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));
  const until = async (test: () => boolean, ms = 20000): Promise<boolean> => {
    const end = performance.now() + ms;
    while (!test()) {
      if (performance.now() > end) return false;
      await wait(16);
    }
    return true;
  };

  /** Forces the next flip and waits until it is on screen and the wipe is over. */
  const flip = async (id: string, mods: string[] = [], opts: { duration?: number; transition?: TransitionId; settle?: boolean; cut?: boolean; rest?: number; before?: number } = {}): Promise<boolean> => {
    const def = flipById(id);
    if (!def) throw new Error(`no flip ${id}`);
    const i = sim.flip.plan.index + 1;
    const plan = sim.director.at(i);
    plan.falseWake = false;
    sim.director.force(i, def, modsOf(mods), opts.duration ?? 600);
    if (opts.transition) plan.transition = opts.transition;
    game.prepareNext();
    if (opts.cut) await game.loom.finish();
    if (!(await until(() => game.next?.ready === true))) return false;
    // In play a finished world waits 10 to 30 s for its turn, and the graphics driver uses that time to
    // replace its quick first version of each shader with the fast one.
    if (opts.rest) await wait(opts.rest);
    if (opts.before !== undefined) game.post.holdAt = opts.before;
    sim.flip.plan = { ...sim.flip.plan, duration: sim.flip.t };
    const ok = await until(() => sim.flip.plan.index === i);
    if (ok && opts.cut) {
      game.post.finishTear();
      game.rig.cut();
      game.car.settle();
    } else if (ok && opts.settle !== false) await until(() => !game.post.tearing && !game.rig.inShot);
    return ok;
  };

  window.__FEVER_DEBUG__ = {
    get shaders() { return Loom.times; },
    get ready() { return game.phase !== 'boot' && game.home?.ready === true; },
    game,
    sim,
    flips: () => [HOME, ...FLIPS].map((f) => ({ id: f.id, name: f.name, kind: f.kind, car: f.car, twist: f.twist })),
    mods: () => MODS.map((m) => ({ id: m.id, name: m.name, kind: m.kind })),
    cars: () => CAR_IDS.map((id) => ({ id, name: CARS[id].name })),
    transitions: TRANSITIONS,
    renderer: () => game.rendererName,
    info: () => ({ memory: { ...game.renderer.info.memory }, programs: game.renderer.info.programs?.length ?? 0, calls: game.stats.calls, triangles: game.stats.triangles }),
    audio,
    tail,
    setQuality: (id: QualityId) => game.setup(id, null),
    start: (seed: string, depth = 99, mode: RunMode = 'dream') => game.start(seed.includes(':') ? parseCode(seed, depth) : makeCode(seed, depth), false, mode),
    /** A night of the story, from any of its dreams. */
    night: (n: number, stop = 0) => {
      const { code, terms } = nightRun(game.save, n, stop);
      game.start(code, false, 'story', terms, nightOf(n));
    },
    rest: () => game.rest('title'),
    /** What a night would start with, for simulations without a screen. */
    terms: (n: number, stop: number, save: typeof game.save) => nightRun(save, n, stop),
    nights: () => NIGHTS.map((x) => ({ n: x.n, stops: x.stops.map((s) => s.id), boss: x.boss })),
    autopilot: (on: boolean) => {
      game.autopilot = on;
    },
    immortal: (on: boolean) => {
      game.testing = on;
      sim.immortal = on;
    },
    costume: (id: CarId | 'dream') => {
      game.save.settings.costume = id;
    },
    flip,
    until,
    films: () => FILMS.map((f) => ({ id: f.id, seconds: f.seconds, splices: f.splices.map((s) => s.at), marks: f.marks ?? [] })),
    /** Opens a film, waits until all its sets stand, and freezes it. `at` moves it to one moment. */
    film: async (id: string) => {
      const f = FILMS.find((x) => x.id === id);
      if (!f) throw new Error(`no film ${id}`);
      game.roll(f, () => game.start(makeCode('AFTER', 3)));
      if (game.cinema) game.cinema.frozen = true;
      await game.loom.finish();
      return until(() => (game.cinema?.part ?? -1) >= 0);
    },
    at: async (t: number) => {
      const c = game.cinema;
      if (!c) return false;
      c.frozen = true;
      c.seek(t);
      await wait(120);
      game.post.finishTear();
      await wait(180);
      return true;
    },
    play: () => {
      if (game.cinema) game.cinema.frozen = false;
    },
    /** Fast-forwards inside the current flip without waiting for it. */
    skip: (t: number) => {
      while (sim.flip.t < Math.min(t, sim.flip.plan.duration - 0.2)) {
        sim.step(sleepwalk(sim));
        sim.events.length = 0;
      }
    },
    logging: (on: boolean) => {
      sim.logging = on;
    },
    log: () => sim.log.map((l) => `${l.tick} ${l.what}`),
    plan: (n: number) => Array.from({ length: n }, (_, i) => {
      const p = sim.director.at(i);
      return `${i} ${p.flip.id} [${p.mods.map((m) => m.id).join('+')}] ${p.duration.toFixed(2)} ${p.transition}`;
    }),
    /** Runs the simulation alone, as fast as possible, with the autopilot. */
    headless: (seed: string, seconds: number, depth = 99) => {
      const S = sim.constructor as new (...a: unknown[]) => typeof sim;
      const g = new S(FLIPS, MODS, HOME);
      g.logging = true;
      g.immortal = true;
      g.reset(seed.includes(':') ? parseCode(seed, depth) : makeCode(seed, depth));
      g.note(`seed ${g.code.text}`);
      const n = Math.round(seconds / DT);
      for (let i = 0; i < n && !g.awake; i++) {
        g.step(sleepwalk(g));
        g.events.length = 0;
      }
      return { log: g.log.map((l) => `${l.tick} ${l.what}`), stats: g.stats, score: g.score, flips: g.flip.plan.index, time: g.time };
    },
    jank: () => game.jank.splice(0),
    tears: () => game.tearTrace.splice(0),
    flipDef: (id: string) => flipById(id),
    /** A private simulation parked in one flip, for unit checks on driving feel. */
    lab: (id: string) => {
      const S = sim.constructor as new (...a: unknown[]) => typeof sim;
      const g = new S(FLIPS, MODS, HOME);
      g.immortal = true;
      g.reset(makeCode('LAB', 99));
      g.director.force(1, flipById(id) as (typeof FLIPS)[number], [], 60);
      while (g.flip.plan.index === 0) g.step(sleepwalk(g));
      g.entities.length = 0;
      g.holes.length = 0;
      g.car.x = g.car.vx = 0;
      g.flip.nextRow = 1e9;
      return g;
    },
    /** What "Fall asleep" would pick for this save. */
    fresh: (save: typeof game.save) => freshCode(save),
    /** The sleepwalker's opinion, for test drivers that are worse than it. */
    bot: (g: typeof sim) => sleepwalk(g),
    /** Drives one flip on several seeds without drawing it. Averages for the fairness table. */
    fair: (id: string, runs: number) => {
      const def = flipById(id);
      if (!def) throw new Error(`no flip ${id}`);
      const S = sim.constructor as new (...a: unknown[]) => typeof sim;
      const sum = { crashes: 0, falls: 0, nears: 0, air: 0, time: 0, dist: 0, shards: 0, most: 0 };
      let nan = false;
      const t0 = performance.now();
      for (let k = 0; k < runs; k++) {
        const g = new S(FLIPS, MODS, HOME);
        g.immortal = true;
        g.reset(makeCode(`FAIR-${k}`, 99));
        g.director.force(1, def, [], 30);
        while (g.flip.plan.index === 0) g.step(sleepwalk(g));
        const base = { ...g.stats };
        g.events.length = 0;
        while (g.flip.plan.index === 1) {
          g.step(sleepwalk(g));
          for (const e of g.events) if (e.type === 'fall') sum.falls++;
          g.events.length = 0;
          sum.most = Math.max(sum.most, g.entities.length);
          sum.time += DT;
          if (!Number.isFinite(g.car.x + g.car.y + g.car.s + g.car.speed + g.score)) nan = true;
        }
        sum.crashes += g.stats.crashes - base.crashes;
        sum.nears += g.stats.nears - base.nears;
        sum.air += g.stats.airTime - base.airTime;
        sum.dist += g.stats.distance - base.distance;
        sum.shards += g.stats.shards - base.shards;
      }
      const min = sum.time / 60;
      return { id, crashes: (sum.crashes - sum.falls) / min, falls: sum.falls / min, nears: sum.nears / min, air: sum.air / sum.time, speed: sum.dist / sum.time, shards: sum.shards / min, most: sum.most, cost: (performance.now() - t0) / sum.time, nan };
    },
    trace: (on: boolean) => {
      const t = game.trace;
      game.trace = on ? [] : null;
      return t;
    },
  };
}
