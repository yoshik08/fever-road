import * as THREE from 'three';
import { Input, type Command, type Controls } from './core/input';
import { clamp, damp, lerp, mod } from './core/math';
import { makeCode, randomCode, type DreamCode } from './core/rng';
import { storeSave, type Save } from './core/save';
import { flipById, FLIPS, HOME } from './flips';
import { Haunting } from './ghost';
import type { Spell } from './secrets';
import type { Flip } from './flips/types';
import { MODS } from './flips/mods';
import type { Modifier } from './flips/types';
import { CameraRig, SHOTS } from './render/camera';
import { CarRig } from './render/carrig';
import { Loom } from './render/loom';
import { Phantom } from './render/phantom';
import { Post } from './render/post';
import { QUALITIES, type Quality, type QualityId } from './render/quality';
import { colorOf, World } from './render/world';
import { Cinema } from './scenes/cinema';
import type { Film, Line } from './scenes/film';
import { sleepwalk } from './sim/bot';
import type { FlipPlan, TransitionId } from './sim/director';
import { Sim, type RunMode } from './sim/sim';
import { DT, type SimEvent } from './sim/types';

export type Phase = 'boot' | 'title' | 'drive' | 'pause' | 'over' | 'ending' | 'film';

/** Length of the change between two dreams. */
export const FLIP_SECONDS = 1.3;

export interface FrameStats {
  fps: number;
  ms: number;
  calls: number;
  triangles: number;
}

/** Glues simulation, worlds, camera, sound and screen together. Knows nothing about any single flip. */
export class Game {
  readonly renderer: THREE.WebGLRenderer;
  readonly input: Input;
  readonly sim = new Sim(FLIPS, MODS, HOME);
  readonly rig = new CameraRig();
  readonly car = new CarRig();
  readonly haunting = new Haunting();
  /** Words spoken on the title screen, for this run only. */
  spells = new Set<Spell>();
  conjure: Flip | null = null;
  /** Seconds left of a false awakening. */
  falseWake = 0;
  onFalseWake: (on: boolean) => void = () => {};
  post!: Post;
  loom!: Loom;
  world!: World;
  home!: World;
  phantom: Phantom | null = null;
  next: World | null = null;
  phase: Phase = 'boot';
  quality: Quality = QUALITIES.high;
  /** Visual clock. Runs with slow motion, never drives the simulation. */
  time = 0;
  stats: FrameStats = { fps: 60, ms: 16.7, calls: 0, triangles: 0 };
  autopilot = false;
  /** Title-screen driving. */
  attract = true;
  slow = 1;
  hitstop = 0;
  beat: readonly [number, number, number, number] = [0, 0, 0, 0];
  onEvent: (e: SimEvent) => void = () => {};
  onFlip: (plan: FlipPlan) => void = () => {};
  onPhase: (p: Phase) => void = () => {};
  onCommand: (c: Command) => void = () => {};
  onFrame: (dt: number) => void = () => {};
  /** The canvas still holds this frame's picture. */
  onDrawn: () => void = () => {};
  /** Frame times in ms, kept for tests and the first-launch check. */
  trace: number[] | null = null;
  /** The same, but only frames that belonged to a transition. */
  tearTrace: number[] = [];
  private wasTearing = false;
  /** What the game was doing during slow frames. Filled only while tracing. */
  jank: string[] = [];
  private spent: number[] = [0, 0, 0];
  private doing = '';
  /** Fixed render step for tests that need exact motion. */
  private acc = 0;
  private last = 0;
  private graveyard: { world: World; at: number }[] = [];
  private slowHold = 0;
  private fever = 0;
  private wakeT = 0;
  private size = new THREE.Vector2();
  /** The next world is begun only after the wipe, so the flip frame carries nothing extra. */
  private weaveSoon = false;
  private losing = false;
  /** A start asked for while the renderer was being rebuilt. */
  private queued: [DreamCode, boolean, RunMode] | null = null;
  mode: RunMode = 'dream';
  /** Seconds since the car stopped at the house, or -1. */
  private parked = -1;
  private building = false;
  cinema: Cinema | null = null;
  private afterFilm: () => void = () => {};
  onLine: (l: Line) => void = () => {};
  onCue: (name: string) => void = () => {};
  /** The curtain goes up or down. */
  onFilm: (film: Film | null) => void = () => {};
  fixedSize: [number, number] | null = null;

  constructor(
    readonly canvas: HTMLCanvasElement,
    surface: HTMLElement,
    readonly save: Save,
  ) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, stencil: false, depth: false, powerPreference: 'high-performance' });
    this.renderer.info.autoReset = false;
    this.renderer.toneMapping = THREE.NoToneMapping;
    this.renderer.debug.onShaderError = (gl, program, vs, fs) => {
      const log = [gl.getProgramInfoLog(program), gl.getShaderInfoLog(vs), gl.getShaderInfoLog(fs)].filter(Boolean).join('\n');
      const lines = (gl.getShaderSource(gl.getShaderInfoLog(vs) ? vs : fs) ?? '').split('\n');
      const at = /ERROR: \d+:(\d+)/.exec(log);
      const n = at ? Number(at[1]) : 0;
      console.error(`shader: ${log}\n${lines.slice(Math.max(0, n - 3), n + 2).join('\n')}`);
    };
    this.input = new Input(surface);
    this.input.onCommand = (c) => this.onCommand(c);
    this.input.driving = () => this.phase === 'drive' && !this.attract;
    this.applyControls();
    const halt = (): void => {
      if (this.phase === 'drive' && !this.attract) this.pause(true);
      this.input.clear();
    };
    document.addEventListener('visibilitychange', () => {
      this.last = 0;
      if (document.hidden) halt();
    });
    addEventListener('blur', halt);
    addEventListener('resize', () => this.resize());
    canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      this.losing = true;
    });
    canvas.addEventListener('webglcontextrestored', () => location.reload());
  }

  /** Worlds waiting to be disposed. */
  get burying(): number {
    return this.graveyard.length;
  }

  /** Takes over the key map and steering feel from the settings. */
  applyControls(): void {
    this.input.rebind(this.save.settings.controls);
    this.input.feel = { soft: 0.62, normal: 1, sharp: 1.6 }[this.save.settings.steering] ?? 1;
  }

  get calm(): boolean {
    return this.save.settings.calm;
  }

  get rendererName(): string {
    const gl = this.renderer.getContext();
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    return String(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
  }

  // ---------------------------------------------------------------- setup

  /**
   * On the automatic preset only: a whole flip below about 52 fps lowers the resolution one step, right after the
   * wipe where nobody can tell. A new run tries full resolution again if there is room.
   */
  private breathe(): void {
    const { sum, n } = this.load;
    this.load = { sum: 0, n: 0 };
    if (this.save.settings.quality !== 'auto' || this.fixedSize || n < 90) return;
    const ms = sum / n;
    const want = ms > 19 ? Math.max(0.5, this.renderScale * 0.82) : ms < 9 && this.sim.flip.plan.index === 0 ? 1 : this.renderScale;
    if (Math.abs(want - this.renderScale) < 0.01) return;
    this.renderScale = want;
    this.resize();
  }
  private load = { sum: 0, n: 0 };
  renderScale = 1;

  /** Builds everything for one quality level. Without a code the current run carries on. */
  async setup(id: QualityId, code: DreamCode | null): Promise<void> {
    // Frames must not run on a half-built world.
    const was = this.phase;
    this.building = true;
    this.phase = 'boot';
    this.quality = QUALITIES[id];
    this.renderScale = 1;
    this.loom?.dispose();
    this.post?.dispose();
    this.phantom?.dispose();
    for (const w of new Set([this.world, this.home, this.next, ...(this.reel?.worlds ?? [])])) w?.dispose();
    const reel = this.reel?.film;
    this.reel = null;
    for (const g of this.graveyard) g.world.dispose();
    this.graveyard.length = 0;
    this.next = null;
    if (code) this.sim.reset(code);
    this.loom = new Loom(this.renderer, this.rig.camera, this.quality);
    this.home = this.world = this.weave(this.sim.director.at(0));
    this.loom.start(this.home);
    await this.loom.finish();
    if (this.sim.flip.plan.index > 0) {
      this.world = this.weave(this.sim.flip.plan);
      this.loom.start(this.world);
      await this.loom.finish();
      this.world.def.enter(this.world);
    }
    this.post = new Post(this.renderer, this.world.scene, this.rig.camera, this.quality);
    this.post.calm = this.calm;
    this.phantom = this.post.phantom = new Phantom(this.quality);
    this.loom.start(this.phantom.world);
    await this.loom.finish();
    this.resize();
    this.dress(true);
    this.present(1 / 60);
    this.post.prime();
    this.prepareNext();
    if (reel) this.preload(reel);
    this.last = 0;
    this.phase = was;
    this.building = false;
    const q = this.queued;
    this.queued = null;
    if (q) this.start(...q);
  }

  private weave(plan: FlipPlan): World {
    const costume = this.save.settings.costume;
    return new World(
      plan.flip, plan, this.quality, this.calm, costume === 'dream' ? null : costume,
      plan.flip === HOME || (this.haunting.current !== null && !this.attract), this.spells.has('goose') ? 'goose' : undefined,
    );
  }

  // ---------------------------------------------------------------- films

  /** Sets of a film that will be wanted soon, woven while nobody is looking. */
  private reel: { film: Film; worlds: World[] } | null = null;

  preload(film: Film): void {
    if (this.reel?.film === film) return;
    this.reel?.worlds.forEach((w) => this.bury(w));
    this.reel = { film, worlds: film.sets.map((def, i) => this.stage(def, i)) };
    this.loom.later(this.reel.worlds);
  }

  /** Plays an animated scene, then calls `then`, which has to start a run or another film. */
  roll(film: Film, then: () => void): void {
    this.preload(film);
    const worlds = this.reel!.worlds;
    this.reel = null;
    this.loom.cancel();
    if (this.next) this.bury(this.next);
    this.next = null;
    this.weaveSoon = false;
    const c = (this.cinema = new Cinema(film, { line: (l) => this.onLine(l), cue: (n) => this.onCue(n) }));
    c.worlds = worlds;
    this.afterFilm = then;
    const todo = worlds.filter((w) => !w.ready);
    if (todo[0]) this.loom.start(todo[0], todo.slice(1));
    this.input.clear();
    this.setPhase('film');
    this.onFilm(film);
  }

  private stage(def: Flip, i: number): World {
    return new World(def, { index: 0, flip: def, mods: [], duration: 1e9, seed: 1009 + i * 77, transition: 'bleed', falseWake: false }, this.quality, this.calm, null);
  }

  /** Leaves the film early or at its end. */
  cutFilm(): void {
    const c = this.cinema;
    if (!c) return;
    this.cinema = null;
    this.loom.cancel();
    // The set on screen is still needed for the way out; `start` buries it.
    for (const w of c.worlds) if (w !== this.world) this.bury(w);
    const cam = this.rig.camera;
    cam.near = 0.25;
    cam.far = 3000;
    cam.up.set(0, 1, 0);
    this.leaving = c.part >= 0 ? (c.film.out ?? null) : null;
    this.post.dark = 0;
    this.onFilm(null);
    this.afterFilm();
    this.leaving = null;
  }
  private leaving: { how: TransitionId; secs: number } | null = null;

  /** One frame of a film. */
  private screen(dt: number): void {
    const c = this.cinema as Cinema;
    const p = this.post;
    if (c.part < 0) {
      // Black until the first set stands. The driver works on it in the background.
      const first = c.worlds[c.film.splices[0]?.set ?? 0] as World;
      p.dark = Math.min(1, p.dark + dt * 4);
      p.lids = p.white = p.flash = 0;
      if (p.dark >= 1) this.loom.work(first.ready ? 0 : 30);
      if (!first.ready || p.dark < 1) {
        p.render(Math.max(dt, 1e-4), this.time);
        return;
      }
      c.part = 0;
      const from = this.world;
      this.world = first;
      if (from !== this.home) this.bury(from);
      this.costume(first);
    } else if (!c.world.ready) return;
    const wait = c.waitsFor(c.t + dt);
    if (wait && !wait.ready) this.loom.work(14);
    else {
      c.advance(dt);
      if (!p.tearing) this.loom.work(2.5);
    }
    if (c.over) {
      this.cutFilm();
      return;
    }
    const at = c.splice;
    if (at !== c.part) {
      const cut = c.film.splices[at]!;
      p.begin(cut.how ?? 'bleed', cut.secs ?? 1.2, new THREE.Vector3(0.3, 0.2, 1.2), 11 + at * 37);
      c.part = at;
      this.world = c.world;
      this.costume(this.world);
    }
    const s = c.frame(dt, this.calm);
    const w = this.world;
    this.time = c.t;
    w.follow({ s: s.s, x: s.x, y: 0, height: 0, speed: s.speed, boost: 0, steer: 0, fever: s.fever, flipTime: c.t, beat: [0, 0, 0, 0] }, c.t, dt);
    w.fx.update(0, -50, s.s, 0);
    c.aim(this.rig.camera, s, c.t);
    w.setCamera(this.rig.camera.position);
    this.projectSun(w);
    p.lids = s.lids;
    p.white = s.white;
    p.dark = s.dark;
    p.punch = Math.max(s.punch, damp(p.punch, 0, 6, dt));
    p.speed = s.blur;
    p.fever = s.fever;
    p.flash = 0;
    p.swim = s.warp;
    p.cracks = p.delirium = 0;
    p.bars = damp(p.bars, 1, 6, Math.max(dt, 0.001));
    w.probe(this.renderer);
    p.render(Math.max(dt, 1e-4), c.t);
  }

  private costume(w: World): void {
    this.post.setScene(w.scene);
    this.post.calm = this.calm;
    this.post.setLook([w.def.look], true);
    this.post.setEcho(0);
    this.post.sunColor = colorOf(w.def.palette.sun, 0.8);
  }

  /** Starts building the flip after the current one. */
  prepareNext(): void {
    this.weaveSoon = false;
    const plan = this.sim.director.at(this.sim.flip.plan.index + 1);
    if (this.next) this.bury(this.next);
    this.next = this.weave(plan);
    this.loom.start(this.next);
  }

  private bury(w: World): void {
    if (w === this.home) return;
    this.graveyard.push({ world: w, at: performance.now() + 1500 });
  }

  resize(): void {
    if (!this.post) return;
    const [w, h] = this.fixedSize ?? [innerWidth, innerHeight];
    const device = Math.min(this.fixedSize ? 1 : devicePixelRatio || 1, 2);
    const ratio = this.quality.pixelRatio <= 1 ? Math.min(device, 1.25) * this.quality.pixelRatio : Math.min(device, this.quality.pixelRatio);
    this.renderer.setPixelRatio(ratio * this.renderScale);
    this.post.setSize(w, h);
    this.rig.camera.aspect = w / h;
    this.rig.aspectPull = w / h < 1 ? lerp(4.5, 0, clamp(w / h, 0.45, 1)) : 0;
    this.rig.camera.updateProjectionMatrix();
  }

  // ---------------------------------------------------------------- run control

  /** One key, no loading: the home world never leaves memory. */
  start(code: DreamCode, attract = false, mode: RunMode = 'dream'): void {
    this.attract = attract;
    if (this.building) {
      this.queued = [code, attract, mode];
      return;
    }
    const from = this.world;
    const ink = colorOf(this.world.def.palette.accent, 1.5);
    const out = this.leaving;
    this.post.begin(out ? out.how : attract ? 'bleed' : 'blink', out ? out.secs : attract ? 1 : 0.45, ink, code.seed);
    this.loom.cancel();
    if (this.next) this.bury(this.next);
    this.next = null;
    this.mode = mode;
    this.parked = -1;
    this.sim.reset(code, mode);
    if (mode !== 'dream') {
      this.spells.clear();
      this.conjure = null;
    }
    if (mode === 'homeward') {
      // A few seconds of night, then first light.
      const first = this.sim.director.at(1);
      first.transition = 'bleed';
      this.sim.director.force(1, flipById('morning') as Flip, [], 400);
      this.sim.flip.plan = { ...this.sim.flip.plan, duration: 7 };
    }
    if (attract) {
      this.spells.clear();
      this.conjure = null;
    }
    this.sim.immortal = this.spells.has('lucid') || this.testing;
    if (this.spells.has('feverish')) this.sim.fever = 41.5;
    if (this.conjure) this.sim.director.force(1, this.conjure, []);
    if (this.spells.has('insomnia')) this.sim.flip.plan = { ...this.sim.flip.plan, duration: 3 };
    this.canvas.style.transform = this.spells.has('mirror') ? 'scaleX(-1)' : '';
    this.haunting.begin(this.counts ? code.text : '');
    if (this.falseWake > 0) this.onFalseWake(false);
    this.falseWake = 0;
    this.home.rewind(this.sim.flip.plan.seed);
    this.world = this.home;
    if (from !== this.home) this.bury(from);
    this.acc = 0;
    this.slow = 1;
    this.slowHold = 0;
    this.hitstop = 0;
    this.fever = 0;
    this.wakeT = 0;
    this.post.flash = this.post.white = this.post.dark = this.post.swim = this.post.lids = this.post.bars = this.post.punch = 0;
    this.car.reset();
    this.rig.reset();
    this.input.clear();
    this.dress(true);
    if (!attract) this.rig.play('dive', 1.1, 1);
    this.weaveSoon = true;
    this.onFlip(this.sim.flip.plan);
    this.setPhase(attract ? 'title' : 'drive');
  }

  testing = false;

  /** Runs bent by a spell are fun, not records. */
  get counts(): boolean {
    return this.spells.size === 0 && this.conjure === null && this.mode === 'dream';
  }

  startFresh(depth: number): void {
    this.start(randomCode(depth));
  }

  setPhase(p: Phase): void {
    if (this.phase === p) return;
    this.phase = p;
    this.onPhase(p);
  }

  pause(on: boolean): void {
    if (on && this.phase === 'drive') this.setPhase('pause');
    else if (!on && this.phase === 'pause') {
      this.input.clear();
      this.last = 0;
      this.setPhase('drive');
    }
  }

  // ---------------------------------------------------------------- flips

  private dress(instant: boolean): void {
    const { def, mods } = this.sim.flip;
    this.post.setScene(this.world.scene);
    this.post.calm = this.calm;
    this.rig.calm = this.calm;
    this.post.setLook([def.look, ...mods.map((m: Modifier) => m.look ?? {})], instant);
    this.post.setEcho(Math.max(0, ...mods.map((m) => m.echo ?? 0)));
    this.post.sunColor = colorOf(def.palette.sun, 0.8);
    this.rig.tweaks = mods.flatMap((m) => (m.camera ? [m.camera] : []));
    this.car.scale = mods.reduce((k, m) => k * (m.carScale ?? 1), this.spells.has('tiny') ? 0.5 : this.spells.has('giant') ? 1.6 : 1);
  }

  /** The old world is torn away over the one that was built during it. */
  private flipNow(plan: FlipPlan): void {
    const old = this.world;
    const next = this.next;
    if (!next) return;
    this.post.begin(plan.transition, this.calm ? 1.7 : FLIP_SECONDS, colorOf(plan.flip.palette.accent, 1.4), plan.seed);
    old.def.exit(old);
    this.world = next;
    this.next = null;
    this.bury(old);
    this.dress(true);
    this.world.def.enter(this.world);
    this.car.become();
    this.rig.reset(this.sim.car.x, this.sim.car.y);
    const r = this.world.rng;
    this.rig.play(r.pick(SHOTS), 2.1, r.sign());
    this.weaveSoon = true;
    if (!this.calm) this.slowMo(0.32, 0.75);
    if (plan.falseWake && !this.attract) {
      this.falseWake = 2.1;
      this.onFalseWake(true);
    }
    this.onFlip(plan);
  }

  /** The new world lands under the wheels. */
  private slam(): void {
    const c = this.sim.car;
    const p = this.world.def.palette;
    const fx = this.world.fx;
    this.rig.shake(0.75);
    this.rig.surge(130);
    this.rig.kick(0, -9);
    this.car.land(26);
    this.post.punch = 1;
    fx.ring(c.x, c.y + 0.05, c.s, 13, 0x7a6cff, 0.6, 3);
    fx.ring(c.x, c.y + 0.05, c.s, 22, p.accent, 0.8, 1.6);
    fx.burst(34, c.x, c.y + 0.3, c.s, { color: 0x8f86ff, speed: 17, life: 0.55, size: 0.08, along: c.speed * 0.95, up: 2, power: 1.8 });
    fx.burst(18, c.x, c.y + 0.3, c.s, { color: p.accent, speed: 11, life: 0.7, size: 0.1, along: c.speed * 0.9, up: 5, power: 1.8 });
  }

  setCalm(on: boolean): void {
    this.save.settings.calm = on;
    for (const w of [this.world, this.home, this.next]) if (w) w.u['uCalm']!.value = on ? 1 : 0;
    this.dress(false);
  }

  /** The home world outlives every run, so a new car has to be handed to it. */
  recostume(): void {
    const c = this.save.settings.costume;
    this.home.setCar(c === 'dream' ? this.home.def.car : c);
    if (this.next) this.prepareNext();
  }

  /** Applies look changes made in the menus. */
  redress(): void {
    this.dress(false);
  }

  slowMo(scale: number, seconds: number): void {
    this.slow = Math.min(this.slow, scale);
    this.slowHold = seconds;
  }

  // ---------------------------------------------------------------- frame

  frame = (now: number): void => {
    requestAnimationFrame(this.frame);
    if (this.losing || this.phase === 'boot') return;
    const raw = this.last === 0 ? 1 / 60 : (now - this.last) / 1000;
    this.last = now;
    this.tick(raw);
  };

  tick(raw: number): void {
    const dt = clamp(raw, 0.0005, 0.1);
    if (this.trace && raw < 30) {
      this.trace.push(raw * 1000);
      if (this.wasTearing) this.tearTrace.push(raw * 1000);
      // The gap measured now was caused by the frame before it.
      if (raw > 0.024) this.jank.push(`${(raw * 1000).toFixed(0)} ms after [sim ${this.spent.map((v) => v.toFixed(1)).join(', draw ')}] ${this.doing}`);
    }
    this.stats.ms = lerp(this.stats.ms, raw * 1000, 0.08);
    this.stats.fps = 1000 / Math.max(this.stats.ms, 0.1);
    this.renderer.info.reset();
    this.input.poll();
    this.onFrame(dt);

    if (this.phase === 'film' && this.cinema) {
      this.screen(dt);
      this.onDrawn();
      this.wasTearing = this.post.tearing;
      this.sweep();
      this.stats.calls = this.renderer.info.render.calls;
      this.stats.triangles = this.renderer.info.render.triangles;
      if (this.trace) this.doing = `film ${this.cinema?.film.id} t=${this.cinema?.t.toFixed(2)} ${this.loom.label}`;
      return;
    }
    const running = this.phase !== 'pause';
    const t0 = performance.now();
    if (running) this.advance(dt);
    const t1 = performance.now();
    this.present(running ? dt : 0);
    const t2 = performance.now();

    this.onDrawn();
    const fresh = this.weaveSoon && !this.post.tearing;
    if (fresh) {
      this.breathe();
      this.prepareNext();
    }
    this.load.sum += raw * 1000;
    this.load.n++;
    const was = this.loom.label;
    // Let a transition breathe before the next dream starts competing for the GPU.
    if (!fresh && (!this.post.tearing || this.sim.flip.t + 6 > this.sim.flip.plan.duration)) this.loom.work(2.5);
    this.spent = [t1 - t0, t2 - t1, performance.now() - t2];
    if (this.trace) this.doing = `${this.sim.flip.def.id} t=${this.sim.flip.t.toFixed(2)} loom ${was} -> ${this.loom.label}`;
    this.wasTearing = this.post.tearing;
    this.sweep();
    this.stats.calls = this.renderer.info.render.calls;
    this.stats.triangles = this.renderer.info.render.triangles;
  }

  /** Disposes one old world at a time, when nobody is looking. */
  private sweep(): void {
    const dead = this.graveyard[0];
    if (dead && performance.now() > dead.at && dead.world.compiling === 0 && !this.post.tearing) {
      this.graveyard.shift();
      dead.world.dispose();
    }
  }

  private advance(dt: number): void {
    const g = this.sim;
    this.slowHold -= dt;
    if (this.slowHold <= 0) this.slow = damp(this.slow, 1, 3.4, dt);
    let scale = this.slow * g.flip.timeScale;
    if (this.falseWake > 0) {
      // The new dream waits behind the bedroom.
      this.falseWake -= dt;
      scale = 0;
      if (this.falseWake <= 0) {
        this.onFalseWake(false);
        this.rig.play('orbit', 1.9, 1);
        this.rig.shake(0.8);
        this.post.punch = 1;
      }
    }
    if (this.hitstop > 0) {
      this.hitstop -= dt;
      scale = 0.02;
    }
    // Never flip into a dream that is still being woven: time waits instead.
    const due = g.flip.t + 0.1 >= g.flip.plan.duration;
    if (due && !this.next?.ready) {
      if (!this.next) this.prepareNext();
      this.loom.work(14);
      if (!(this.next as World | null)?.ready) scale = 0;
    }
    this.time += dt * lerp(scale, 1, 0.25);
    this.acc += dt * scale;
    let n = 0;
    while (this.acc >= DT && n < 16) {
      this.acc -= DT;
      n++;
      const bot = this.attract || this.autopilot;
      g.step(bot ? sleepwalk(g) : this.steered());
      if (!this.attract) this.haunting.record(g);
      if (g.events.length > 0) this.drain();
      if (g.awake) break;
    }
    if (n === 16) this.acc = 0;
  }

  private steered(): Controls {
    const c = this.input.take();
    return this.spells.has('mirror') ? { ...c, steer: -c.steer } : c;
  }

  private drain(): void {
    const g = this.sim;
    const list = g.events.splice(0);
    for (const e of list) {
      this.react(e);
      this.onEvent(e);
    }
  }

  /** Physical feedback. Sound and words live elsewhere. */
  private react(e: SimEvent): void {
    const g = this.sim;
    const c = g.car;
    const w = this.world;
    const p = w.def.palette;
    const fx = w.fx;
    switch (e.type) {
      case 'flip':
        if (e.index > 0) this.flipNow(g.flip.plan);
        break;
      case 'jump':
        this.car.jump();
        fx.burst(12, c.x, c.y + 0.1, c.s, { color: p.accent, speed: 5, life: 0.35, size: 0.1, along: c.speed * 0.8 });
        if (e.air) fx.ring(c.x, c.y, c.s, 2.4, p.accent, 0.35);
        break;
      case 'land':
        this.car.land(e.force);
        if (e.force > 9) {
          fx.ring(c.x, 0, c.s + 1, 1.6 + e.force * 0.13, p.accent, 0.45, 1.4);
          fx.burst(Math.min(26, e.force | 0), c.x, c.y, c.s, { color: p.accent, speed: 7, life: 0.4, size: 0.1, along: c.speed * 0.85, up: 2 });
          this.rig.shake(e.force * 0.007);
          this.rig.kick(0, -e.force * 0.25);
        }
        break;
      case 'near':
        fx.burst(26, e.x, e.y, e.s, { color: 0xffe0a0, speed: 9, life: 0.45, size: 0.11, along: c.speed * 0.72, up: 2, power: 5 });
        this.rig.kick(-e.side * 9, e.over ? 7 : 2);
        this.car.kick(-e.side * 1.6, 0);
        this.post.punch = Math.max(this.post.punch, 0.25);
        break;
      case 'crash':
      case 'smash': {
        const big = e.type === 'crash';
        fx.burst(big ? 80 : 50, e.x, e.y + 1, e.s, { color: p.hazard, speed: 17, life: 0.9, size: 0.2, along: c.speed * 0.6, up: 5, power: 4 });
        fx.burst(30, e.x, e.y + 1, e.s, { color: 0xffffff, speed: 11, life: 0.5, size: 0.12, along: c.speed * 0.5, power: 5 });
        fx.ring(e.x, 0, e.s, big ? 9 : 6, p.hazard, 0.6, 3);
        this.rig.shake(big ? 0.85 : 0.3);
        this.rig.kick(0, big ? 14 : 5);
        this.post.punch = Math.max(this.post.punch, big ? 1 : 0.4);
        if (big) {
          this.hitstop = this.calm ? 0.04 : 0.095;
          this.car.kick(Math.sign(c.vx) * 7, 3.5);
          this.post.flashColor = colorOf(p.hazard, 1);
          this.post.flash = 0.5;
        }
        break;
      }
      case 'cue':
        if (e.name === 'bump') {
          fx.burst(40, e.x ?? c.x, (e.y ?? 0) + 1.2, e.s ?? c.s, { color: p.hazard, speed: 14, life: 0.5, size: 0.16, along: c.speed * 0.8, up: 3, power: 4 });
          fx.ring(e.x ?? c.x, 0.1, e.s ?? c.s, 7, p.accent, 0.45, 3);
          this.rig.shake(0.3);
          this.rig.kick(Math.sign(c.vx) * 14, 6);
          this.car.spin('y', Math.sign(c.vx), 0.6);
          this.post.punch = 0.5;
        } else if (e.name === 'zap') {
          fx.ring(c.x, 0.2, c.s + 6, 34, p.accent, 0.7, 4);
          for (let i = 0; i < 5; i++) fx.burst(16, c.x + (i - 2) * 2, 1, c.s + 8 + i * 6, { color: p.accent, speed: 16, life: 0.6, size: 0.13, along: c.speed, power: 6 });
          this.post.punch = 0.8;
          this.rig.shake(0.35);
        } else if (e.name === 'thud') {
          this.rig.shake(0.3);
          fx.ring(e.x ?? c.x, 0.1, e.s ?? c.s, 6, p.hazard, 0.5, 2);
        } else if (e.name === 'surge') this.rig.surge(50);
        break;
      case 'fall':
        this.post.punch = 1;
        this.post.lids = 0.9;
        this.rig.shake(0.5);
        break;
      case 'rail':
        fx.burst(22, c.x + e.side * 0.9, c.y + 0.4, c.s, { color: p.edge, speed: 7, life: 0.4, size: 0.1, along: c.speed * 0.8, power: 5 });
        this.rig.kick(-e.side * 7, 0);
        this.car.kick(e.side * 2.4, 0);
        break;
      case 'pickup':
        this.pickup(e.kind, e.x, e.y, e.s);
        break;
      case 'boost':
        if (e.on) {
          this.rig.surge(90);
          fx.ring(c.x, c.y + 0.1, c.s - 1, 3.4, p.accent, 0.4, 2.4);
          this.post.punch = Math.max(this.post.punch, 0.3);
        }
        break;
      case 'delirium':
        if (e.on) {
          this.slowMo(0.3, 0.5);
          this.rig.surge(160);
          fx.ring(c.x, 0.1, c.s, 26, 0xffffff, 1, 3);
        }
        break;
      case 'boss':
        this.rig.shake(0.7);
        this.post.punch = 1;
        this.hitstop = 0.08;
        if (e.phase === 'dead') this.slowMo(0.22, 1.1);
        break;
      case 'rings':
        if (e.count === e.of) {
          for (const color of [p.accent, 0xffffff]) fx.burst(26, c.x, c.y + 0.8, c.s, { color, speed: 11, life: 0.7, size: 0.13, along: c.speed * 0.9, up: 3, power: 4 });
          this.rig.surge(60);
        }
        break;
      case 'arrived':
        this.parked = 0;
        break;
      case 'wake':
        this.hitstop = 0.16;
        this.wakeT = 0;
        break;
      default:
        break;
    }
  }

  private pickup(kind: string, x: number, y: number, s: number): void {
    const g = this.sim;
    const c = g.car;
    const p = this.world.def.palette;
    const fx = this.world.fx;
    if (kind === 'mote') fx.burst(5, x, y + 0.6, s, { color: p.accent, speed: 4, life: 0.35, size: 0.09, along: c.speed * 0.9 });
    else if (kind === 'memory') {
      // Everything gets quiet for a moment.
      this.slowMo(0.5, 1.3);
      this.post.flashColor = new THREE.Vector3(1, 0.62, 0.26);
      this.post.flash = 0.35;
      fx.ring(x, 0.1, s, 16, 0xffc46a, 1.1, 2.5);
      fx.burst(46, x, y + 1.6, s, { color: 0xffc46a, speed: 9, life: 1.3, size: 0.14, along: c.speed * 0.85, up: 3, power: 3 });
    } else if (kind === 'shard') {
      for (const color of [0xff4fd8, 0x4fd8ff, 0xfff04f]) fx.burst(18, x, y + 1, s, { color, speed: 10, life: 0.9, size: 0.14, along: c.speed * 0.85, up: 4, power: 4 });
      this.slowMo(0.55, 0.12);
      this.post.punch = 0.6;
    } else if (kind === 'ring') {
      fx.burst(24, x, y + 1.2, s, { color: p.accent, speed: 8, life: 0.5, size: 0.12, along: c.speed * 0.9 });
      this.rig.surge(35);
    } else if (kind === 'ramp' || kind === 'bounce') {
      const air = 0.7 + this.world.rng.next() * 0.25;
      const steer = g.lastInput.steer;
      if (Math.abs(steer) > 0.3) this.car.spin('z', -Math.sign(steer), air);
      else this.car.spin(this.world.rng.pick(['x', 'x', 'y', 'z'] as const), this.world.rng.sign(), air);
      this.car.jump();
      this.rig.surge(60);
      fx.ring(c.x, c.y + 0.1, c.s, 5, p.accent, 0.5, 2.4);
    } else if (kind === 'pad') this.rig.surge(75);
  }

  /** Interpolates between the last two steps and draws. */
  private present(dt: number): void {
    const g = this.sim;
    const c = g.car;
    const k = clamp(this.acc / DT, 0, 1);
    const s = lerp(g.prev.s, c.s, k);
    const x = lerp(g.prev.x, c.x, k);
    const y = lerp(g.prev.y, c.y, k);
    const w = this.world;
    const f = g.flip;
    const ft = Math.max(0, f.t - DT + this.acc);
    const heat = g.delirium > 0 ? 1 : clamp((g.fever - 37) / 5, 0, 1);
    this.fever = damp(this.fever, heat, 3, Math.max(dt, 0.001));
    const ground = g.heightAt(x, s);
    if (this.beat[2] === 0) {
      const bp = mod(this.time * (w.def.music.bpm / 60), 4);
      this.beat = [Math.exp(-mod(bp, 1) * 5), Math.exp(-mod(bp + 1, 2) * 5), mod(bp, 1), bp / 4];
    }

    w.syncEntities(g);
    w.follow(
      { s, x, y, height: y - ground, speed: c.speed, boost: c.boosting ? 1 : 0, steer: g.lastInput.steer, fever: this.fever, flipTime: ft, beat: this.beat },
      this.time, dt,
    );
    this.car.update(
      w,
      { x, y, s, vx: c.vx, vy: c.vy, speed: c.speed, steer: c.wheel, climb: c.ride && !c.ride.flying && c.y > ground + 0.01 ? 0.25 : 0, boost: c.boosting ? 1 : 0, grounded: c.grounded, invuln: c.invuln, delirium: g.delirium },
      dt, this.calm,
    );
    if (dt > 0 && c.boosting && !g.awake) {
      w.fx.burst(2, x, y + 0.5, s - 2, { color: w.def.palette.accent, speed: 2.4, life: 0.4, size: 0.15, along: c.speed * 0.4, power: 1.4 });
    }
    if (dt > 0 && g.delirium > 0) {
      w.fx.burst(3, x, y + 0.6, s, { color: [0xff3b6b, 0xffd23b, 0x3bffd2, 0x7a3bff][(this.time * 14) & 3] as number, speed: 6, life: 0.7, size: 0.24, along: c.speed * 0.5, power: 4 });
    }
    w.fx.update(x, y, s, c.boosting ? 1 : 0.55);
    if (w.ghost) {
      const o = this.haunting.at(g, k);
      // Overlapping cars would only hide each other.
      w.ghost.visible = o !== null && Math.abs(o.s - s) < 260 && Math.abs(o.s - s) + Math.abs(o.x - x) > 1.2;
      if (o) w.pin(w.ghost, o.x, o.y, o.s);
    }
    this.rig.update(w, { x, y, s, vx: c.vx, speed: c.speed, boost: c.boosting ? 1 : 0, grounded: c.grounded, ground }, Math.max(dt, 1e-4), this.time);

    this.projectSun(w);
    this.wake(dt);
    if (this.parked >= 0 && this.phase === 'drive') {
      this.parked += dt;
      this.post.white = clamp((this.parked - 1.4) / 1.6, 0, 1);
      if (this.parked > 3.1) this.setPhase('ending');
    }
    const p = this.post;
    p.flash = Math.max(0, p.flash - dt * 3.2);
    p.punch = damp(p.punch, 0, 6, dt);
    p.fever = this.fever;
    p.speed = damp(p.speed, clamp((c.speed - 60) / 75, 0, 1) * 0.65 + (c.boosting ? 0.35 : 0), 5, Math.max(dt, 0.001));
    p.delirium = damp(p.delirium, g.delirium > 0 && !this.attract ? 1 : 0, 5, Math.max(dt, 0.001));
    // Reality gives notice: cracks in the colour of whatever is coming.
    const left = f.plan.duration - f.t;
    const due = left < 2.6 && this.next && this.phase === 'drive' && !this.post.tearing ? 1 - left / 2.6 : 0;
    if (p.landed && this.phase === 'drive' && !this.attract) this.slam();
    p.weave = f.plan.seed % 97;
    if (due > 0 && this.next) p.nextColor = colorOf(this.next.def.palette.accent, 1);
    p.cracks = damp(p.cracks, due, due > 0 ? 9 : 14, Math.max(dt, 0.001));
    p.bars = damp(p.bars, this.rig.inShot && !this.attract ? 1 : 0, 6, Math.max(dt, 0.001));
    // One eye left: the lids start to hang.
    const heavy = g.lucidity === 1 && this.phase === 'drive' && !this.attract ? 0.13 + 0.05 * Math.sin(this.time * 2.2) : 0;
    if (this.phase !== 'over' && !g.awake) p.lids = damp(p.lids, heavy, 5, dt);

    w.probe(this.renderer);
    p.render(Math.max(dt, 1e-4), this.time);
    this.beat = [0, 0, 0, 0];
  }

  /** Waking up: the eyes open onto a bright bedroom. */
  private wake(dt: number): void {
    if (!this.sim.awake || this.hitstop > 0) return;
    this.wakeT += dt;
    const t = this.wakeT;
    const p = this.post;
    p.lids = t < 0.7 ? clamp(t / 0.6, 0, 1) : clamp(1 - (t - 0.8) / 0.9, 0, 1);
    p.white = this.calm ? clamp((t - 0.7) * 0.5, 0, 0.35) : t > 0.7 ? 0.35 + 0.65 * Math.exp(-(t - 0.7) * 2) : 0;
    if (t > 0.72 && this.phase === 'drive') {
      if (this.counts) this.haunting.finish(this.sim.code.text, this.sim.score, this.sim.code.words.startsWith('NIGHT-OF-'));
      this.setPhase('over');
    }
  }

  private projectSun(w: World): void {
    const cam = this.rig.camera;
    const d = w.u['uSunDir']!.value as THREE.Vector3;
    const v = TMP.copy(cam.position).addScaledVector(d, 1000).project(cam);
    const fwd = TMP2.set(0, 0, -1).applyQuaternion(cam.quaternion).dot(d);
    const out = Math.max(Math.abs(v.x), Math.abs(v.y));
    const vis = fwd > 0 ? clamp(1.9 - out, 0, 1) * clamp(fwd * 3, 0, 1) : 0;
    this.post.sunUv.set(v.x * 0.5 + 0.5, v.y * 0.5 + 0.5, vis);
  }

  /**
   * Small copy of the frame on screen. The pixels come back through a fence a few frames later, because
   * reading a canvas directly stalls the GPU for 30 ms and more. Call while the frame is still there.
   */
  async glimpse(w: number, h: number): Promise<ImageData> {
    const r = this.renderer;
    const gl = r.getContext() as WebGL2RenderingContext;
    const rt = new THREE.WebGLRenderTarget(w, h, { depthBuffer: false });
    r.initRenderTarget(rt);
    const size = this.drawingSize;
    const fb = (r.properties.get(rt) as { __webglFramebuffer: WebGLFramebuffer }).__webglFramebuffer;
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, null);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, fb);
    gl.blitFramebuffer(0, 0, size.x, size.y, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.LINEAR);
    r.resetState();
    const px = new Uint8Array(w * h * 4);
    try {
      await r.readRenderTargetPixelsAsync(rt, 0, 0, w, h, px);
    } finally {
      rt.dispose();
    }
    const out = new ImageData(w, h);
    for (let y = 0; y < h; y++) out.data.set(px.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4);
    for (let i = 3; i < out.data.length; i += 4) out.data[i] = 255;
    return out;
  }

  get drawingSize(): THREE.Vector2 {
    return this.renderer.getDrawingBufferSize(this.size);
  }

  persist(): void {
    storeSave(this.save);
  }
}

const TMP = new THREE.Vector3();
const TMP2 = new THREE.Vector3();
export const titleCode = (): DreamCode => makeCode(`TITLE-${(Date.now() / 1000) | 0}`, 99);
