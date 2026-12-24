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
import { CameraRig, REACH, SHOTS } from './render/camera';
import { CarRig } from './render/carrig';
import { Loom } from './render/loom';
import { Mirror } from './render/mirror';
import { Pantry, type Recipe } from './render/pantry';
import { Phantom } from './render/phantom';
import { canAsk } from './render/ready';
import { Gauge } from './render/gauge';
import { learnQuality } from './render/pick';
import { HIT, Post } from './render/post';
import { Shade } from './render/shade';
import { Toys } from './render/toys';
import { QUALITIES, type Quality, type QualityId } from './render/quality';
import { colorOf, VIEW, World, type Stock } from './render/world';
import { Cinema } from './scenes/cinema';
import type { Film, Frame, Line } from './scenes/film';
import { asleep, FRAMES, pose, ROOM, shelf, type RoomState } from './scenes/room';
import { NO_POWERS, powersAfter, type Night } from './nights';
import { sleepwalk } from './sim/bot';
import { FlipDirector, type FlipPlan, type TransitionId } from './sim/director';
import { Sim, type RunMode, type Terms } from './sim/sim';
import { DT, type SimEvent } from './sim/types';

/** A false awakening, in seconds: how long it lasts, and when the light goes. */
const SHAM = 4.5;
const TURN = 2.45;
/** Longest wait for shaders before a run, in milliseconds. */
const PATIENCE = 14000;
/** The same without a story: whoever has just crashed wants to go again. */
const PATIENCE_ENDLESS = 5000;
const DARK_CORNER: Frame = [[0.28, 1.5, 0.75], [-0.78, 1.8, -0.66], 34];
const SHAMS: readonly (readonly Line[])[] = [
  ['There you are.', 'It is over. You can get up now.', 'I do her voice rather well.'],
  ['Morning. You slept right through.', 'The fever broke in the night.', 'And then it did not.'],
  ['Shh. You are home.', 'Put your feet on the floor.', 'There is no floor. Drive.'],
].map(([a, b, c]) => [{ at: 0.55, hold: 0.85, text: a as string, who: 'wren' }, { at: 1.45, hold: 1, text: b as string, who: 'wren' }, { at: TURN + 0.45, hold: 1.5, text: c as string, who: 'lull' }] as const);

export type Phase = 'boot' | 'title' | 'drive' | 'pause' | 'over' | 'ending' | 'film' | 'rest';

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
  /** Seconds left of a morning that is not one. */
  falseWake = 0;
  onFalseWake: (on: boolean) => void = () => {};
  post!: Post;
  shade: Shade | null = null;
  mirror: Mirror | null = null;
  loom!: Loom;
  world!: World;
  home!: World;
  phantom: Phantom | null = null;
  /** The bedroom. Always there, like the bed in the dream. */
  room!: World;
  /** The bedroom is on screen instead of a road. */
  lounge = false;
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
  private queued: [DreamCode, boolean, RunMode, Terms, Night | null] | null = null;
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
  /** Score, eyes, gauges: the mobile over the bed. */
  readonly toys: Toys;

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
    this.toys = new Toys(4);
    this.gauge = new Gauge(this.renderer.getContext() as WebGL2RenderingContext);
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
    // Held upright, a page asking to be turned covers the road.
    matchMedia('(pointer: coarse) and (orientation: portrait)').addEventListener('change', (e) => e.matches && halt());
    addEventListener('resize', () => this.resize());
    canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      this.losing = true;
      // Usually it comes back within a second and the page begins again. If not, nobody should sit in front of a photograph.
      setTimeout(() => this.onBroken(new Error('graphics context lost')), 5000);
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
    this.input.rumble = this.save.settings.rumble;
    this.input.feel = { soft: 0.62, normal: 1, sharp: 1.6 }[this.save.settings.steering] ?? 1;
    this.input.tilt.wanted = this.save.settings.tilt;
    this.input.tilt.feel = { soft: 0.75, normal: 1, sharp: 1.45 }[this.save.settings.steering] ?? 1;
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
   * On the automatic preset only: after a dream that was too much for the card the resolution goes down, right after the
   * wipe where nobody can tell, and up again when there is room. What was learned decides the preset of the next launch.
   */
  private breathe(): void {
    const { sum, n } = this.load;
    this.load = { sum: 0, n: 0 };
    const gpu = this.gauge.samples >= 5 ? this.gauge.ms : 0;
    this.gauge.clear();
    if (this.save.settings.quality !== 'auto' || this.fixedSize || n < 90) return;
    const ms = sum / n;
    const next = learnQuality(this.quality.id, gpu, this.renderScale);
    if (gpu > 0 || next !== this.quality.id) {
      this.save.autoQuality = next;
      this.save.measured = true;
    }
    const now = this.renderScale;
    // Aim for 11.5 ms of work on the card. A slow frame with an idle card is the processor's fault, and fewer pixels do not help it.
    // Without the card's clock only the pace is left, and that has a floor: the screen, or the limit in the settings. So a size that was
    // too much once is not tried again before the next launch.
    const slow = Math.max(19, this.save.settings.fps ? 1300 / this.save.settings.fps : 0);
    if (gpu <= 0 && ms > slow) this.tooMuch = Math.min(this.tooMuch, now);
    let want = gpu > 0 ? clamp(now * Math.sqrt(11.5 / gpu), now * 0.72, now * 1.25) : ms > slow ? now * 0.82 : ms < slow * 0.92 ? Math.min(now * 1.2, this.tooMuch * 0.92) : now;
    if (gpu > 0 && gpu < 14.5 && want < now) want = now;
    want = clamp(want, 0.5, 1);
    if (want > 0.94) want = 1;
    if (Math.abs(want - now) < 0.04) return;
    this.renderScale = want;
    this.resize();
  }
  private load = { sum: 0, n: 0 };
  /** The frame before was also spent weaving. */
  private woven = false;
  readonly gauge: Gauge;
  private tooMuch = 2;
  renderScale = 1;

  /** Builds everything for one quality level. Without a code the current run carries on. */
  async setup(id: QualityId, code: DreamCode | null): Promise<void> {
    // Frames must not run on a half-built world.
    this.after = this.phase;
    this.building = true;
    this.phase = 'boot';
    // A film stands on sets that are about to go. It begins again on new ones.
    const film = this.cinema;
    if (film) {
      for (const w of film.worlds) if (w !== this.room) w.dispose();
      this.cinema = null;
      this.queuedFilm = [film.film, this.afterFilm];
    }
    // Phones and Firefox pay most for every single thing that is drawn.
    const helped = canAsk(this.renderer.getContext() as WebGL2RenderingContext);
    this.quality = helped ? QUALITIES[id] : { ...QUALITIES[id], sights: false };
    this.renderScale = 1;
    this.loom?.dispose();
    this.post?.dispose();
    this.shade?.dispose();
    this.shade = this.quality.shade > 0 ? new Shade(this.quality.shade) : null;
    this.mirror?.dispose();
    this.mirror = this.quality.glass > 0 ? new Mirror(this.quality.glass) : null;
    this.phantom?.dispose();
    for (const w of new Set([this.world, this.home, this.room, this.next, ...(this.reel?.worlds ?? [])])) w?.dispose();
    const reel = this.reel?.film;
    this.reel = null;
    for (const g of this.graveyard) g.world.dispose();
    this.graveyard.length = 0;
    this.next = null;
    if (code) this.sim.reset(code);
    this.loom = new Loom(this.renderer, this.rig.camera, this.quality);
    this.pantry?.dispose();
    this.pantry = helped ? null : new Pantry(this.renderer, this.rig.camera, this.quality);
    this.home = this.world = this.weave(this.sim.director.at(0));
    this.room = this.stage(ROOM, 0);
    // The menus need the bedroom and nothing else. The road is woven while somebody reads them.
    this.loom.start(this.lounge ? this.room : this.home, this.lounge ? [] : [this.room]);
    this.post = new Post(this.renderer, this.room.scene, this.rig.camera, this.quality);
    this.post.calm = this.calm;
    const picture = Promise.all([this.post.warm(), this.toys.warm(this.renderer)]);
    await this.loom.finish();
    if (this.lounge) this.world = this.room;
    else if (this.sim.flip.plan.index > 0) {
      this.world = this.weave(this.sim.flip.plan);
      this.loom.start(this.world);
      await this.loom.finish();
      this.world.def.enter(this.world);
    }
    await picture;
    this.phantom = this.post.phantom = new Phantom(this.quality);
    this.loom.start(this.lounge ? this.home : this.phantom.world, this.lounge ? [this.phantom.world] : []);
    if (!this.lounge) await this.loom.finish();
    this.resize();
    if (this.lounge) this.costume(this.room);
    else this.dress(true);
    if (!this.lounge) this.present(1 / 60);
    const t0 = performance.now();
    this.post.prime();
    const t1 = performance.now();
    this.toys.prime(this.renderer);
    Loom.times?.push(['first frames', 0, 'picture', Math.round(t1 - t0)], ['first frames', 0, 'toys', Math.round(performance.now() - t1)]);
    if (!this.lounge) this.prepareNext();
    if (reel) this.preload(reel);
    this.last = 0;
    this.phase = this.after === 'pause' || this.after === 'drive' ? 'pause' : this.after;
    this.building = false;
    this.setCalm(this.calm);
    if (this.dozing) {
      // The dream behind the bedroom has just been built as the world, so it simply begins.
      const plan = this.dozing;
      this.dozing = null;
      this.falseWake = 0;
      this.onFalseWake(false);
      this.restoreLens();
      this.dress(true);
      this.onFlip(plan);
    }
    const [q, f, r] = [this.queued, this.queuedFilm, this.queuedRest];
    this.queued = this.queuedFilm = this.queuedRest = null;
    if (r) this.rest(...r);
    else if (f) this.roll(...f);
    else if (q) this.start(...q);
    else if (this.after === 'drive') this.setPhase('drive');
  }

  /** Where a rebuild goes back to. A pause can end while it is running. */
  private after: Phase = 'boot';
  private queuedRest: [phase: 'title' | 'rest', view: keyof typeof FRAMES] | null = null;

  /** Shaders in store, on browsers that would otherwise stop for each of them in the middle of a drive. */
  pantry: Pantry | null = null;
  /** The films that end a night, or the last road. Their sets are wanted as well. */
  filmsAfter: (night: Night | null, mode: RunMode) => readonly Film[] = () => [];

  /** Everything a run is going to need, rolled with the same dice. */
  private recipe(code: DreamCode, mode: RunMode, terms: Terms, night: Night | null): Recipe[] {
    const d = new FlipDirector(code, FLIPS, MODS, HOME, terms.route ?? null);
    const morning = flipById('morning');
    const plans = mode === 'homeward' ? (morning ? [{ ...d.at(1), flip: morning, mods: [] }] : []) : Array.from({ length: terms.route?.stops.length ?? 3 }, (_, i) => d.at(i + 1));
    const sets = this.filmsAfter(night, mode).flatMap((f) => f.sets).filter((s) => s !== ROOM);
    // Behind the menu nobody drives yet, so this is worked out as `start` will.
    const ghost = mode === 'dream' && this.spells.size === 0 && this.conjure === null && this.haunting.of(code.text) !== null;
    return [
      ...plans.map((p) => ({ key: this.label(p, ghost), make: (shelf: Stock) => this.weave(p, shelf, ghost) })),
      ...sets.map((s) => ({ key: s.id, make: (shelf: Stock) => this.stage(s, 0, shelf) })),
    ];
  }

  /** What is probably going to be driven next. It is prepared in small bites behind the menu. */
  expect(code: DreamCode, mode: RunMode, terms: Terms, night: Night | null): void {
    if (!this.urge) this.pantry?.want(this.recipe(code, mode, terms, night));
  }

  /** Everything that decides which shapes and shaders a dream is made of. See `Recipe`. */
  private label = (p: FlipPlan, ghost: boolean): string => [p.flip.id, ...p.mods.map((m) => m.id), p.seed, this.save.settings.costume, ghost ? 'ghost' : '', this.spells.has('goose') ? 'goose' : ''].join(' ');

  /** Somebody has driven this road before and does so again. */
  private get haunted(): boolean {
    return this.haunting.current !== null && !this.attract;
  }

  /** Builds a dream, or with a `shelf` only its shell. */
  private weave(plan: FlipPlan, shelf?: Stock, ghost = this.haunted): World {
    const costume = this.save.settings.costume;
    return new World(
      plan.flip, plan, this.quality, this.calm, costume === 'dream' ? null : costume,
      plan.flip === HOME || ghost, this.spells.has('goose') ? 'goose' : undefined, shelf !== undefined, shelf ?? this.pantry?.take(this.label(plan, ghost)) ?? null,
    );
  }

  // ---------------------------------------------------------------- films

  /** Sets of a film that will be wanted soon, woven while nobody is looking. */
  private reel: { film: Film; worlds: World[] } | null = null;
  private queuedFilm: [Film, () => void] | null = null;

  preload(film: Film): void {
    if (this.reel?.film === film) return;
    this.reel?.worlds.forEach((w) => this.bury(w));
    this.reel = { film, worlds: film.sets.map((def, i) => this.stage(def, i)) };
    this.loom.later(this.reel.worlds);
  }

  /** Something was started before the game stands. It begins by itself as soon as it can. */
  onWait: () => void = () => {};

  /** A film has been asked for and its first set is still being built. */
  get curtained(): boolean {
    return this.phase === 'film' && this.cinema !== null && this.cinema.part < 0;
  }

  /** Plays an animated scene, then calls `then`, which has to start a run or another film. */
  roll(film: Film, then: () => void): void {
    if (this.building) {
      this.queuedFilm = [film, then];
      this.queued = this.queuedRest = null;
      this.onWait();
      return;
    }
    this.attract = false;
    this.urge = null;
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
    if (!this.home.ready) this.loom.later([this.home, (this.phantom as Phantom).world]);
    this.input.clear();
    this.setPhase('film');
    this.onFilm(film);
  }

  private stage(def: Flip, i: number, shelf?: Stock): World {
    if (def === ROOM && this.room && !this.building) return this.room;
    return new World(def, { index: 0, flip: def, mods: [], duration: 1e9, seed: 1009 + i * 77, transition: 'bleed', falseWake: false, level: 0 }, this.quality, this.calm, null, false, undefined, shelf !== undefined, shelf ?? this.pantry?.take(def.id) ?? null);
  }

  /** Leaves the film early or at its end. */
  cutFilm(): void {
    const c = this.cinema;
    if (!c) return;
    this.cinema = null;
    this.loom.cancel();
    // The set on screen is still needed for the way out; `start` buries it.
    for (const w of c.worlds) if (w !== this.world) this.bury(w);
    this.leaving = c.part >= 0 ? (c.film.out ?? null) : null;
    this.post.dark = 0;
    this.onFilm(null);
    this.afterFilm();
    this.leaving = null;
  }
  private leaving: { how: TransitionId; secs: number } | null = null;

  /** Films and the bedroom are shot from close up; roads need to be seen from far away. */
  private restoreLens(): void {
    const cam = this.rig.camera;
    [cam.near, cam.far] = REACH;
    cam.up.set(0, 1, 0);
  }

  // ---------------------------------------------------------------- the bedroom

  private view: Frame = FRAMES.title;
  private seat = new Cinema({ id: '', seconds: 1e9, sets: [], splices: [], lines: [], cues: [], play: () => {} }, { line: () => {}, cue: () => {} });
  /** What the room looks like at this point of the story. */
  roomState: () => RoomState = () => asleep(0);

  /** Back to the bedside, behind a menu. `view` picks the framing. */
  rest(phase: 'title' | 'rest', view: keyof typeof FRAMES = 'title'): void {
    if (this.building) {
      this.queuedRest = [phase, view];
      this.queued = this.queuedFilm = null;
      return;
    }
    this.urge = null;
    if (this.dozing) this.onFalseWake(false);
    this.dozing = null;
    this.falseWake = 0;
    this.loom.cancel();
    if (this.next) this.bury(this.next);
    this.next = null;
    this.weaveSoon = false;
    this.cinema = null;
    const boot = this.phase === 'boot';
    const near = this.lounge || this.world === this.room;
    this.view = FRAMES[view];
    if (!near) this.post.begin('bleed', 0.9, new THREE.Vector3(1.2, 0.7, 0.3), 5);
    if (!this.lounge || boot) {
      const s = this.seat.shot;
      s.hold(this.view);
      if (near && !boot) {
        // Coming out of a film: let the camera travel from where the film left it.
        s.pos.copy(this.rig.camera.position);
        s.look.copy(this.rig.camera.getWorldDirection(new THREE.Vector3()).multiplyScalar(2).add(this.rig.camera.position));
        s.fov = this.rig.camera.fov;
      }
    }
    this.bury(this.world);
    this.world = this.room;
    this.attract = true;
    this.lounge = true;
    this.spells.clear();
    this.conjure = null;
    this.canvas.style.transform = '';
    this.sinking = -1;
    this.costume(this.room);
    this.pave();
    this.input.clear();
    this.setPhase(phase);
  }

  private lie(dt: number): void {
    // Behind the eye nobody sees the bedroom, and everything it costs is missing elsewhere.
    if (!this.cooking || performance.now() - this.urgedAt < 1100) this.showRoom(dt, this.roomState(), 1.6);
    if (this.urge) {
      const more = this.pantry && !this.pantry.full && performance.now() - this.urgedAt < (this.patience ?? (this.urge[4] || this.urge[2] === 'homeward' ? PATIENCE : PATIENCE_ENDLESS));
      const he = this.phantom as Phantom;
      if (!this.home.ready || (this.pantry && !he.world.ready)) {
        if (!this.loom.busy) this.loom.start(this.home.ready ? he.world : this.home, this.home.ready ? [] : [he.world]);
        this.loom.work(24);
      }
      else if (more) this.pantry?.work(true);
      else {
        this.enough = true;
        this.start(...this.urge);
      }
    } else if (!this.post.tearing) {
      this.loom.work(2.5);
      if (!this.loom.busy) this.pantry?.work(false);
    }
  }
  private urgedAt = 0;
  /** Tests that are about something else do not wait. */
  patience: number | null = null;
  /** What is there has to do. The rest is translated in the drive, as before. */
  private enough = false;

  /** A run has been chosen and has not begun yet. */
  get waiting(): boolean {
    return this.urge !== null;
  }

  /** A run has been chosen and its shaders are being translated. */
  get cooking(): boolean {
    return this.urge !== null && this.pantry !== null && performance.now() - this.urgedAt > 300;
  }

  /** A run that begins as soon as the road is woven. */
  private urge: [DreamCode, boolean, RunMode, Terms, Night | null] | null = null;

  private hurry(): void {
    if (this.home.ready) return;
    if (this.loom.world !== this.home) this.pave();
    this.loom.hasty = true;
  }

  /** Anything that takes over the loom drops the first road, so everybody who does gives it back here. */
  private pave(): void {
    if (!this.home.ready) this.loom.start(this.home, [(this.phantom as Phantom).world]);
  }

  /** Resolves once the first road is there. */
  paved(): Promise<void> {
    return new Promise((ok) => {
      this.walkers.push(ok);
      this.open();
    });
  }
  private walkers: (() => void)[] = [];

  private open(): void {
    if (this.walkers.length > 0 && !this.building && this.home?.ready) for (const go of this.walkers.splice(0)) go();
  }

  /** One frame of the bedroom. `ease` is how fast the camera goes to where `view` wants it. */
  private showRoom(dt: number, state: RoomState, ease: number): void {
    const p = this.post;
    const s = this.seat.shot;
    this.time += dt;
    const v = this.view;
    const k = 1 - Math.exp(-dt * ease);
    s.pos.lerp(TMP.set(...v[0]), k);
    s.look.lerp(TMP.set(...v[1]), k);
    s.fov = lerp(s.fov, v[2] ?? 40, k);
    s.roll = damp(s.roll, 0, 1.6, dt);
    s.hand = 2.2;
    s.shake = 0;
    s.calm = this.calm;
    const w = this.room;
    shelf.live = this.lounge;
    pose(w, this.time, state, [], this.calm);
    shelf.live = false;
    w.follow({ s: 0, x: 0, y: 0, height: 0, speed: 0, boost: 0, steer: 0, fever: 0, flipTime: this.time, beat: [0, 0, 0, 0] }, this.time, dt);
    this.seat.aim(this.rig.camera, s, this.time);
    w.setCamera(this.rig.camera.position);
    this.projectSun(w);
    for (const key of ['lids', 'white', 'flash', 'cracks', 'delirium', 'speed', 'swim', 'fever', 'dark', 'drift', 'trip', 'heat'] as const) p[key] = damp(p[key], 0, 5, dt);
    // The frame of ink after a crash as well: whoever paused in it and went home had a bedroom of ink.
    p.punch = p.impact = 0;
    p.bars = damp(p.bars, 0, 5, dt);
    w.probe(this.renderer);
    p.render(Math.max(dt, 1e-4), this.time);
  }

  /** One frame of a film. */
  private screen(dt: number): void {
    const c = this.cinema as Cinema;
    const p = this.post;
    if (c.part < 0) {
      // Black until the first set stands. The driver works on it in the background.
      const first = c.worlds[c.film.splices[0]?.set ?? 0] as World;
      const there = this.pantry ? c.worlds.every((w) => w.ready) : first.ready;
      const bright = c.film.fromWhite === true && there;
      if (!bright) {
        p.dark = Math.min(1, p.dark + dt * 4);
        p.lids = p.white = p.flash = 0;
      }
      if (p.dark >= 1) {
        // Nothing is on the screen that could stutter.
        this.loom.hasty = !there;
        this.loom.work(there ? 0 : 30);
      }
      if (!bright && (!there || p.dark < 1)) {
        p.render(Math.max(dt, 1e-4), this.time);
        return;
      }
      c.part = 0;
      const from = this.world;
      this.world = first;
      this.lounge = false;
      this.bury(from);
      this.costume(first);
    } else if (!c.world.ready) return;
    const wait = c.land() ?? c.waitsFor(c.t + dt);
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
    p.cracks = p.delirium = p.trip = 0;
    p.drift = s.cold;
    p.heat = p.impact = this.warmth = 0;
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
    // After the last dream of a story night comes the bedroom, and that is always ready.
    if (this.sim.final) return;
    const plan = this.sim.director.at(this.sim.flip.plan.index + 1);
    if (this.next) this.bury(this.next);
    this.next = this.weave(plan);
    // Whoever started quickly left the Lull half made. Without him there are no hands in a rip and no face before a boss.
    const he = this.phantom?.world;
    this.loom.start(this.next, he && !he.ready ? [he] : []);
  }

  private bury(w: World): void {
    if (w === this.home || w === this.room) return;
    w.dropped = true;
    this.graveyard.push({ world: w, at: performance.now() + 1500 });
  }

  resize(): void {
    if (!this.post) return;
    const [w, h] = this.fixedSize ?? [innerWidth, innerHeight];
    const device = Math.min(this.fixedSize ? 1 : devicePixelRatio || 1, 2);
    // A phone packs three pixels into every one the page knows about, so what is plenty on a desk is a mosaic there.
    const most = this.fixedSize === null && Math.min(w, h) < 560 ? (this.quality.level === 0 ? 2 : 1.6) : 1.25;
    const ratio = (this.quality.pixelRatio <= 1 ? Math.min(device, most) * this.quality.pixelRatio : Math.max(this.quality.pixelRatio, Math.min(device, most))) * this.renderScale;
    // The last pass draws on every point the screen has, as far as that is cheap.
    const show = this.fixedSize ? 1 : Math.max(ratio, Math.min(devicePixelRatio || 1, Math.sqrt((this.quality.show * 1e6) / (w * h))));
    this.post.setSize(w, h, ratio, show);
    this.mirror?.setSize(this.post.inner.x, this.post.inner.y);
    // Points of the page are made to look the same size at a desk and in a hand. On a very wide or a very small screen the two looks of the
    // stereogram move apart or together a little, so that neither the pattern nor what is hidden in it falls through.
    const look = clamp(118, w / 22, w / 7);
    VIEW.value.set(this.post.inner.x, this.post.inner.y, ratio, look * ratio);
    this.toys.resize(w, h, this.renderer.getDrawingBufferSize(new THREE.Vector2()));
    this.rig.camera.aspect = w / h;
    this.rig.aspectPull = w / h < 1 ? lerp(4.5, 0, clamp(w / h, 0.45, 1)) : 0;
    this.rig.camera.updateProjectionMatrix();
  }

  // ---------------------------------------------------------------- run control

  /** One key, no loading: the home world never leaves memory. */
  start(code: DreamCode, attract = false, mode: RunMode = 'dream', terms: Terms = {}, night: Night | null = null): void {
    this.attract = attract;
    if (this.building) {
      this.queued = [code, attract, mode, terms, night];
      this.queuedFilm = this.queuedRest = null;
      this.onWait();
      return;
    }
    const store = attract || this.enough || this.patience === 0 ? null : this.pantry;
    this.enough = false;
    store?.want(this.recipe(code, mode, terms, night));
    if (!this.home.ready || (store && !store.full)) {
      // Somebody is quicker than the weaving. The bedroom stays until the road is there.
      if (!this.lounge || this.phase === 'boot') this.rest('rest', 'wide');
      // (`rest` forgets what was waiting, so this comes after it.)
      this.urge = [code, attract, mode, terms, night];
      this.urgedAt = performance.now();
      this.hurry();
      return;
    }
    this.urge = null;
    // Sets for a film that was skipped must not be woven under somebody's wheels.
    if (this.pantry) this.loom.forget();
    this.lounge = false;
    this.night = night;
    const from = this.world;
    const ink = colorOf(this.world.def.palette.accent, 1.5);
    const out = this.leaving;
    this.post.begin(out ? out.how : attract ? 'bleed' : 'blink', out ? out.secs : attract ? 1 : 0.45, ink, code.seed);
    this.loom.cancel();
    if (this.next) this.bury(this.next);
    this.next = null;
    this.mode = mode;
    this.parked = -1;
    this.sim.reset(code, mode, { powers: attract ? NO_POWERS : powersAfter(this.save.nights), known: this.save.memories, ...terms });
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
    this.sinking = -1;
    this.chosen = false;
    this.sim.immortal = this.spells.has('lucid') || this.testing;
    if (this.spells.has('feverish')) this.sim.fever = 41.5;
    if (this.conjure) this.sim.director.force(1, this.conjure, []);
    if (this.spells.has('insomnia')) this.sim.flip.plan = { ...this.sim.flip.plan, duration: 3 };
    this.canvas.style.transform = this.spells.has('mirror') ? 'scaleX(-1)' : '';
    this.haunting.begin(this.counts ? code.text : '');
    if (this.dozing) this.onFalseWake(false);
    this.dozing = null;
    this.falseWake = 0;
    this.home.rewind(this.sim.flip.plan.seed);
    this.world = this.home;
    this.bury(from);
    this.restoreLens();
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
  /** The night of the story being driven, or null in an endless dream. */
  night: Night | null = null;
  /** Which dream of the night, counted from 0. The bed belongs to the first. */
  get stop(): number {
    return (this.sim.director.route?.offset ?? 0) + Math.max(0, this.sim.flip.plan.index - 1);
  }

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
    // At every start and after every pause: people shift about in bed.
    if (p === 'drive') this.input.tilt.centre();
    this.onPhase(p);
  }

  pause(on: boolean): void {
    if (this.building) {
      if (this.after === 'pause' || this.after === 'drive') this.after = on ? 'pause' : 'drive';
      return;
    }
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

  /** The dream that waits behind the bedroom. */
  private dozing: FlipPlan | null = null;
  private sham: (typeof SHAMS)[number] = SHAMS[0];

  /** Out of a dream: into the next one, or into something that looks like the end of it. */
  private flipNow(plan: FlipPlan): void {
    if (!this.next) return;
    if (!plan.falseWake || this.attract) {
      this.enter(plan);
      return;
    }
    this.dozing = plan;
    // The third night is about a voice, and that is what he has taken.
    this.sham = SHAMS[this.night ? 0 : plan.seed % SHAMS.length] as (typeof SHAMS)[number];
    this.falseWake = SHAM;
    this.post.begin('blink', 1.1, new THREE.Vector3(1.2, 0.8, 0.4), plan.seed);
    this.seat.shot.hold(FRAMES.wide);
    this.costume(this.room);
    this.onFalseWake(true);
  }

  /** He opens his eyes, it is morning, she is there. Then the light goes, and it was the Lull all along. */
  private wakeUp(dt: number): void {
    const was = SHAM - this.falseWake;
    this.falseWake -= dt;
    const t = SHAM - this.falseWake;
    for (const l of this.sham) if (was < l.at && t >= l.at) this.onLine(l);
    const cues: readonly (readonly [number, string])[] = [[0.02, 'amb:dawn:0.7'], [0.35, 'breath'], [0.6, 'birds'], [TURN, 'hush'], [TURN + 0.01, 'sting:1'], [SHAM - 0.75, 'rush']];
    for (const [at, name] of cues) if (was < at && t >= at) this.onCue(name);
    const gone = clamp((t - TURN) / 0.14, 0, 1);
    const he = clamp((t - TURN - 0.1) / 0.5, 0, 1);
    this.view = gone > 0 ? DARK_CORNER : FRAMES.wide;
    const says = (who: string): number => (this.sham.some((l) => l.who === who && t > l.at && t < l.at + l.hold * 0.7) ? 1 : 0);
    this.showRoom(dt, {
      ...asleep(0), wheel: 0, tied: [gone > 0, gone > 0, gone > 0, gone > 0], dawn: 0.85 * (1 - gone), lull: he, fever: gone, smile: 1 - gone,
      lids: lerp(1.02, 0.16, clamp((t - 0.3) / 0.7, 0, 1)) + gone * 0.9 * clamp((t - TURN - 0.7) / 0.6, 0, 1), turn: 0.75, care: 1, lean: 0.25 * (1 - gone), talk: gone > 0 ? 0 : says('wren'), doze: 0,
    }, gone > 0 ? 7 : 0.9);
  }

  /** The old world is torn away over the one that was built during it. */
  private enter(plan: FlipPlan): void {
    const old = this.world;
    const next = this.next;
    if (!next) return;
    this.post.begin(plan.transition, this.calm ? 1.7 : FLIP_SECONDS, colorOf(plan.flip.palette.accent, 1.4), plan.seed);
    old.def.exit(old);
    this.world = next;
    this.next = null;
    this.bury(old);
    this.restoreLens();
    this.dress(true);
    this.world.def.enter(this.world);
    this.car.become();
    this.rig.reset(this.sim.car.x, this.sim.car.y);
    const r = this.world.rng;
    this.rig.play(r.pick(SHOTS), 1.5, r.sign(), Math.min(1, HIT[plan.transition]) * FLIP_SECONDS * 0.8);
    this.weaveSoon = true;
    if (!this.calm) this.slowMo(0.32, 0.75);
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
    this.input.buzz(0.9, 0.5, 190);
    this.post.punch = 1;
    fx.ring(c.x, c.y + 0.05, c.s, 13, 0x7a6cff, 0.6, 3);
    fx.ring(c.x, c.y + 0.05, c.s, 22, p.accent, 0.8, 1.6);
    fx.burst(34, c.x, c.y + 0.3, c.s, { color: 0x8f86ff, speed: 17, life: 0.55, size: 0.08, along: c.speed * 0.95, up: 2, power: 1.8 });
    fx.burst(18, c.x, c.y + 0.3, c.s, { color: p.accent, speed: 11, life: 0.7, size: 0.1, along: c.speed * 0.9, up: 5, power: 1.8 });
  }

  setCalm(on: boolean): void {
    this.save.settings.calm = on;
    // The question can be answered before the first world stands. Everything built later asks the save.
    if (this.building || !this.post) return;
    for (const w of [this.world, this.home, this.room, this.next, ...(this.reel?.worlds ?? [])]) if (w) w.u['uCalm']!.value = on ? 1 : 0;
    this.redress();
  }

  /** The home world outlives every run, so a new car has to be handed to it. */
  recostume(): void {
    const c = this.save.settings.costume;
    this.home.setCar(c === 'dream' ? this.home.def.car : c);
    // Behind a false awakening waits the next dream itself, not the one after it.
    if (this.next && !this.dozing) this.prepareNext();
  }

  /** Applies look changes made in the menus. */
  redress(): void {
    if (this.building || !this.post) return;
    // In a false morning the room is on screen as well, though the old dream is still there behind it.
    if (this.lounge || this.dozing) this.costume(this.room);
    else this.dress(false);
  }

  slowMo(scale: number, seconds: number): void {
    this.slow = Math.min(this.slow, scale);
    this.slowHold = seconds;
  }

  // ---------------------------------------------------------------- frame

  frame = (now: number): void => {
    requestAnimationFrame(this.frame);
    this.open();
    if (this.losing) return;
    if (this.phase === 'boot') {
      // Nothing to draw yet, but the menus are there, and a gamepad has to be asked.
      this.input.poll();
      return;
    }
    // Nobody needs a bedroom at 180 pictures a second, and a laptop fan is not part of the story.
    const still = this.phase === 'pause' || (this.lounge && !this.post.tearing);
    const cap = Math.min(this.save.settings.fps || 1000, this.trace ? 1000 : this.phase === 'pause' ? 30 : still ? 60 : 1000);
    if (cap < 1000) {
      // Due times instead of gaps, so 60 on a 144 Hz screen comes out as 60 and not as 48.
      if (now < this.due - 1.2) return;
      this.due = Math.max(this.due + 1000 / cap, now);
    } else this.due = now;
    const raw = this.last === 0 ? 1 / 60 : (now - this.last) / 1000;
    this.last = now;
    try {
      this.gauge.begin();
      this.tick(raw);
      this.stumbles = 0;
    } catch (e) {
      // One bad frame is forgiven. A dream that breaks sixty times a second is not.
      if (++this.stumbles === 1) console.error(e);
      if (this.stumbles === 21) this.onBroken(e);
    } finally {
      this.gauge.end();
    }
  };
  private due = 0;
  private stumbles = 0;
  onBroken: (e: unknown) => void = () => {};

  tick(raw: number): void {
    // The computer itself can stand still for a second (Windows holding its clock, a virus scan). The road must not
    // jump ahead when the picture comes back: it goes on from where it was, slowly enough to find it again.
    const stood = raw > 0.2 && this.phase === 'drive';
    if (stood) this.slowMo(0.3, 0.25);
    const dt = stood ? 1 / 60 : clamp(raw, 0.0005, 0.1);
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
    // A gamepad may just have asked for another picture quality, and then there is nothing to draw with.
    if (this.building) return;
    this.onFrame(dt);

    if (this.phase === 'film' && this.cinema) {
      this.screen(dt);
      this.onDrawn();
      this.toys.draw(this.renderer, dt);
      this.wasTearing = this.post.tearing;
      this.sweep();
      this.stats.calls = this.renderer.info.render.calls;
      this.stats.triangles = this.renderer.info.render.triangles;
      if (this.trace) this.doing = `film ${this.cinema?.film.id} t=${this.cinema?.t.toFixed(2)} ${this.loom.label}`;
      return;
    }
    if (this.lounge) {
      this.lie(dt);
      this.onDrawn();
      this.toys.draw(this.renderer, dt);
      this.sweep();
      this.wasTearing = this.post.tearing;
      this.stats.calls = this.renderer.info.render.calls;
      this.stats.triangles = this.renderer.info.render.triangles;
      if (this.trace) this.doing = `room ${this.loom.label}`;
      return;
    }
    const running = this.phase !== 'pause';
    const t0 = performance.now();
    if (running && !this.dozing) this.advance(dt);
    const t1 = performance.now();
    if (this.dozing && running && this.falseWake <= dt) {
      // The bedroom rips, and the road was behind it.
      const plan: FlipPlan = { ...this.dozing, transition: 'rip' };
      this.dozing = null;
      this.falseWake = 0;
      this.onFalseWake(false);
      this.enter(plan);
    }
    if (this.dozing) this.wakeUp(running ? dt : 0);
    else this.present(running ? dt : 0);
    const t2 = performance.now();

    this.onDrawn();
    // After the pictures have been taken: nobody wants a score in a polaroid.
    this.toys.draw(this.renderer, dt);
    const fresh = this.weaveSoon && !this.post.tearing;
    if (fresh) {
      this.breathe();
      this.prepareNext();
    }
    // A pause is slow on purpose. And while a dream is being woven it is the shaders that hold up the frames, not the pixels: a phone
    // that cannot be asked about them would lose its sharpness for nothing.
    if (running && !this.woven) {
      this.load.sum += raw * 1000;
      this.load.n++;
    }
    this.woven = this.loom.busy;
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
    if (this.hitstop > 0) {
      this.hitstop -= dt;
      scale = 0.02;
    }
    // Never flip into a dream that is still being woven: time waits instead.
    const due = g.flip.t + 0.1 >= g.flip.plan.duration && !g.final && !g.won;
    if (due && !this.next?.ready) {
      if (!this.next) this.prepareNext();
      this.loom.work(14);
      if (!(this.next as World | null)?.ready) scale = 0;
    }
    this.time += dt * lerp(scale, 1, 0.25);
    this.acc += dt * scale;
    let n = 0;
    while (this.acc >= DT && n < 16) {
      // Whatever ends a dream, a door too: nobody goes through before the next one stands.
      if (g.flip.t + DT * 2 >= g.flip.plan.duration && !g.final && !g.won && !this.next?.ready) {
        this.acc = 0;
        break;
      }
      this.acc -= DT;
      n++;
      const bot = this.attract || this.autopilot;
      g.step(bot ? sleepwalk(g) : this.steered());
      if (!this.attract) this.haunting.record(g);
      if (g.events.length > 0) this.drain();
      if (g.awake || g.won) break;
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
        // The longer the chain, the harder each one hits.
        this.rig.kick(-e.side * (10 + this.warmth * 12), e.over ? 8 : 2);
        this.car.kick(-e.side * (1.8 + this.warmth * 2), 0);
        this.rig.surge(18 + this.warmth * 34);
        this.post.punch = Math.max(this.post.punch, 0.35 + this.warmth * 0.35);
        this.slowMo(0.7 - this.warmth * 0.2, 0.05);
        this.input.buzz(0.15, 0.55 + this.warmth * 0.4, 70);
        break;
      case 'crash':
      case 'smash': {
        const big = e.type === 'crash';
        const soft = this.calm ? 0.2 : 1;
        fx.burst(big ? 80 : 50, e.x, e.y + 1, e.s, { color: p.hazard, speed: 17, life: 0.9, size: 0.2, along: c.speed * 0.6, up: 5, power: 4 * soft });
        fx.burst(30, e.x, e.y + 1, e.s, { color: 0xffffff, speed: 11, life: 0.5, size: 0.12, along: c.speed * 0.5, power: 5 * soft });
        fx.ring(e.x, 0, e.s, big ? 9 : 6, p.hazard, 0.6, 3 * soft);
        this.rig.shake(big ? 0.85 : 0.3);
        this.rig.kick(0, big ? 14 : 5);
        this.post.punch = Math.max(this.post.punch, big ? 1 : 0.4);
        if (big) {
          this.hitstop = this.calm ? 0.04 : 0.11;
          this.post.impact = 1;
          this.input.buzz(1, 1, 300);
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
        // Drawn after the pass that evens out the brightness, so calm mode has to be gentle here itself.
        this.post.lids = this.calm ? 0.45 : 0.9;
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
      case 'kick': {
        // The first press is a shove. After that the car waddles from foot to foot, faster and hotter.
        const k = Math.min(1, (e.n - 1) / 14);
        const side = e.n % 2 ? 1 : -1;
        this.rig.surge(e.n === 1 ? 90 : 34 + k * 30);
        fx.ring(c.x, c.y + 0.1, c.s - 1, 3.4 + k * 3, p.accent, 0.4, 2.4);
        this.post.punch = Math.max(this.post.punch, 0.3 + k * 0.25);
        if (e.n > 1) {
          this.car.kick(side * (2.2 + k * 2.4), -0.6 - k);
          fx.burst(6 + Math.round(k * 12), c.x + side * 0.5, c.y + 0.5, c.s - 2, { color: k > 0.6 ? 0xffffff : p.edge, speed: 5 + k * 5, life: 0.34, size: 0.13 + k * 0.06, along: c.speed * 0.3, up: 1.4, power: 2.5 + k * 3 });
          this.input.buzz(0.1 + k * 0.3, 0.35 + k * 0.4, 45);
        }
        break;
      }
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
      case 'slip': {
        this.car.kick(-e.side * 9, 0);
        this.rig.kick(-e.side * 16, 0);
        this.rig.surge(e.side ? 55 : 110);
        this.post.punch = Math.max(this.post.punch, 0.55);
        this.post.drift = 1;
        this.input.buzz(0.2, 0.9, 90);
        this.car.echo(e.side);
        fx.ring(c.x, c.y + 0.1, c.s, 4.5, 0x7a6cff, 0.35, 3);
        fx.burst(16, c.x, c.y + 0.6, c.s, { color: 0x8f86ff, speed: 6, life: 0.4, size: 0.1, along: c.speed * 0.6, power: 3 });
        break;
      }
      case 'phase':
        this.post.drift = 1;
        this.slowMo(0.45, 0.1);
        this.rig.shake(0.18);
        fx.burst(30, e.x, e.y + 1, e.s, { color: 0x9fd8ff, speed: 10, life: 0.5, size: 0.11, along: c.speed * 0.8, up: 2, power: 4 });
        fx.ring(e.x, 0.1, e.s, 7, 0x8f86ff, 0.45, 3);
        break;
      case 'shout':
        fx.ring(c.x, 0.2, c.s + 4, 60, 0xffe0a0, 0.9, 4);
        fx.ring(c.x, 0.2, c.s + 4, 38, 0xffffff, 0.7, 2);
        this.rig.surge(120);
        break;
      case 'bank':
        if (e.n >= 5) {
          fx.ring(c.x, c.y + 0.1, c.s, 5 + Math.min(e.n, 30) * 0.5, p.accent, 0.5, 3);
          fx.burst(10 + Math.min(e.n, 30), c.x, c.y + 0.8, c.s, { color: 0xffe08a, speed: 8, life: 0.7, size: 0.1, along: c.speed * 0.9, up: 5, power: 3 });
        }
        break;
      case 'again':
        this.world.rewind(g.flip.plan.seed);
        this.world.def.enter(this.world);
        this.car.reset();
        this.rig.reset(c.x, c.y);
        this.rig.play('dive', 0.9, 1);
        break;
      case 'dawn':
        this.setPhase('rest');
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
      // Straight through it, and then everything gets quiet for a moment.
      this.hitstop = this.calm ? 0.02 : 0.07;
      this.slowMo(0.42, 1.1);
      this.rig.shake(0.55);
      this.rig.kick(0, 9);
      this.rig.surge(70);
      this.post.punch = 1;
      this.input.buzz(0.9, 0.7, 180);
      this.post.flashColor = new THREE.Vector3(1, 0.62, 0.26);
      this.post.flash = 0.4;
      fx.burst(40, x, y + 1.8, s, { color: 0xc42a22, speed: 15, life: 0.9, size: 0.2, along: c.speed * 1.1, up: 4, power: 0.6 });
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
    // As many a second on every screen. At 240 pictures a second they were four times as bright and pushed the shock rings out of their places.
    const boost = c.boosting && !g.awake ? this.drip(0, 120 * dt) : 0;
    if (boost > 0) {
      w.fx.burst(boost, x, y + 0.5, s - 2, { color: w.def.palette.accent, speed: 2.4, life: 0.4, size: 0.15, along: c.speed * 0.4, power: 1.4 });
    }
    const mad = g.delirium > 0 ? this.drip(1, 180 * dt) : 0;
    if (mad > 0) {
      w.fx.burst(mad, x, y + 0.6, s, { color: [0xff3b6b, 0xffd23b, 0x3bffd2, 0x7a3bff][(this.time * 14) & 3] as number, speed: 6, life: 0.7, size: 0.24, along: c.speed * 0.5, power: 4 });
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
    // From about 38.7 degrees on, it is not only the dream that is odd.
    const odd = g.delirium > 0 ? 1.25 : clamp((g.fever - 38.7) / 2.8, 0, 1);
    p.trip = damp(p.trip, this.attract ? 0 : odd, 1.6, Math.max(dt, 0.001));
    p.speed = damp(p.speed, clamp((c.speed - 60) / 75, 0, 1) * 0.65 + (c.boosting ? 0.35 : 0), 5, Math.max(dt, 0.001));
    p.delirium = damp(p.delirium, g.delirium > 0 && !this.attract ? 1 : 0, 5, Math.max(dt, 0.001));
    // Reality gives notice: cracks in the colour of whatever is coming.
    const left = f.plan.duration - f.t;
    const due = left < 2.6 && this.next && this.phase === 'drive' && !this.post.tearing ? 1 - left / 2.6 : 0;
    if (p.landed && this.phase === 'drive' && !this.attract) this.slam();
    p.drift = damp(p.drift, 0, 5, Math.max(dt, 0.001));
    p.impact = Math.max(0, p.impact - dt * 11);
    this.warmth = damp(this.warmth, this.attract ? 0 : clamp(g.chain / 25, 0, 1), g.chain > 0 ? 4 : 7, Math.max(dt, 0.001));
    p.heat = this.warmth;
    p.weave = f.plan.seed % 97;
    if (due > 0 && this.next) p.nextColor = colorOf(this.next.def.palette.accent, 1);
    p.cracks = damp(p.cracks, due, due > 0 ? 9 : 14, Math.max(dt, 0.001));
    p.bars = damp(p.bars, this.rig.inShot && !this.attract ? 1 : 0, 6, Math.max(dt, 0.001));
    // One eye left: the lids start to hang.
    const heavy = g.lucidity === 1 && this.phase === 'drive' && !this.attract ? 0.13 + 0.05 * Math.sin(this.time * 2.2) : 0;
    if (this.phase !== 'over' && !g.awake) p.lids = damp(p.lids, heavy, 5, dt);

    w.probe(this.renderer);
    this.shade?.draw(this.renderer, w);
    this.mirror?.draw(this.renderer, w, this.rig.camera);
    p.render(Math.max(dt, 1e-4), this.time);
    this.beat = [0, 0, 0, 0];
  }

  /** Whole sparks out of fractions of one. */
  private drip(i: 0 | 1, more: number): number {
    const v = this.sparks[i] + more;
    this.sparks[i] = v % 1;
    return Math.floor(v);
  }
  private sparks: [number, number] = [0, 0];

  /** Waking up: the eyes open onto a bright bedroom. */
  private wake(dt: number): void {
    if (!this.sim.awake || this.hitstop > 0) return;
    if (this.night) {
      this.sink(dt);
      return;
    }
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

  /**
   * Story nights do not end with a crash. The strings go tight, the car is pulled through the road, and the same dream
   * begins again, a second and a half after the last eye closed.
   */
  private sink(dt: number): void {
    const p = this.post;
    if (this.sinking < 0) {
      this.sinking = 0;
      this.onUnder(this.sim.unders + 1);
      this.rig.shake(0.7);
    }
    this.sinking += dt;
    const t = this.sinking;
    p.cracks = clamp(t / 0.25, 0, 1);
    p.drift = 1;
    p.punch = Math.max(p.punch, clamp(t / 0.6, 0, 1) * 0.8);
    this.car.under = Math.pow(clamp((t - 0.12) / 0.5, 0, 1), 2) * 3.2;
    if (t < 0.62 || this.phase !== 'drive') return;
    this.sinking = -1;
    p.begin(this.calm ? 'bleed' : 'collapse', this.calm ? 1.1 : 0.95, new THREE.Vector3(0.3, 0.2, 1.2), this.sim.unders * 13 + 7);
    this.car.under = 0;
    this.sim.again(this.chosen);
    this.chosen = false;
    this.acc = 0;
    this.drain();
  }
  private sinking = -1;
  /** 0..1, how far the chain has come. Everything on screen leans into it. */
  warmth = 0;

  /** A dream of the story once more, because the player asked for it. */
  redo(): void {
    if (!this.night || this.phase !== 'drive' || this.sim.awake || this.sim.won || this.post.tearing) return;
    this.sim.awake = true;
    this.chosen = true;
    this.hitstop = 0;
    this.sinking = 0.5;
  }
  /** He goes under because the player asked for it, not because he had to. */
  private chosen = false;
  /** The Lull has him. Counted from 1. */
  onUnder: (times: number) => void = () => {};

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
