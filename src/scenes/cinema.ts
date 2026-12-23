import * as THREE from 'three';
import type { World } from '../render/world';
import { Shot, wob, type Film, type Line } from './film';

/** Runs one film: which set, which line, which sound, and where the camera is. The game draws. */
export class Cinema {
  t = 0;
  readonly shot = new Shot();
  worlds: World[] = [];
  /** Index into `film.splices` of the set on screen. */
  part = -1;
  private said = 0;
  private cued = 0;
  over = false;
  /** Tests freeze the film to look at one moment. */
  frozen = false;

  constructor(
    readonly film: Film,
    private on: { line: (l: Line) => void; cue: (name: string) => void },
  ) {}

  get splice(): number {
    let n = 0;
    this.film.splices.forEach((s, i) => {
      if (this.t >= s.at) n = i;
    });
    return n;
  }

  get world(): World {
    return this.worlds[this.film.splices[Math.max(0, this.part)]?.set ?? 0] as World;
  }

  /** The set that has to be ready next. */
  waitsFor(t: number): World | undefined {
    const next = this.film.splices.find((s, i) => i > this.part && s.at <= t);
    return next ? this.worlds[next.set] : undefined;
  }

  advance(dt: number, quiet = false): void {
    if (this.frozen) return;
    this.t += dt;
    const f = this.film;
    for (; this.said < f.lines.length && (f.lines[this.said] as Line).at <= this.t; this.said++) if (!quiet) this.on.line(f.lines[this.said] as Line);
    for (; this.cued < f.cues.length && (f.cues[this.cued] as readonly [number, string])[0] <= this.t; this.cued++) if (!quiet) this.on.cue((f.cues[this.cued] as readonly [number, string])[1]);
    if (this.t >= f.seconds) this.over = true;
  }

  /** A press of a key goes to the next mark. False if there is none left. */
  hop(): boolean {
    const to = this.film.marks?.find((m) => m > this.t + 0.05);
    if (to === undefined) return false;
    this.wants = to;
    return true;
  }
  /** Where a hop leads, once the set there is ready. */
  wants: number | null = null;
  /** Returns the set that still has to be woven before the hop can happen. */
  land(): World | null {
    if (this.wants === null) return null;
    let set = 0;
    for (const s of this.film.splices) if (s.at <= this.wants + 0.001) set = s.set;
    const w = this.worlds[set] as World;
    if (!w.ready) return w;
    this.seek(this.wants);
    this.wants = null;
    return null;
  }

  seek(t: number): void {
    this.t = t;
    this.said = this.film.lines.filter((l) => l.at < t - 0.01).length;
    this.cued = this.film.cues.filter(([at]) => at < t).length;
    const last = [...this.film.lines].reverse().find((l) => l.at <= t && l.at + l.hold > t);
    if (last) this.on.line(last);
  }

  frame(dt: number, calm: boolean): Shot {
    const s = this.shot;
    s.clear();
    s.w = this.world;
    s.dt = dt;
    s.calm = calm;
    s.local = this.t - (this.film.splices[Math.max(0, this.part)]?.at ?? 0);
    this.film.play(s, this.t);
    return s;
  }

  aim(cam: THREE.PerspectiveCamera, s: Shot, time: number): void {
    const near = s.pos.distanceTo(s.look);
    const h = s.hand * (s.calm ? 0.4 : 1);
    cam.position.copy(s.pos);
    cam.position.x += wob(time * 0.6, 1) * 0.0035 * h * Math.min(near, 6);
    cam.position.y += wob(time * 0.6, 2) * 0.003 * h * Math.min(near, 6);
    cam.up.set(0, 1, 0);
    cam.lookAt(s.look);
    const k = s.shake * s.shake * (s.calm ? 0.15 : 1);
    const n = (o: number): number => Math.sin(time * 41 + o) * 0.6 + Math.sin(time * 67.3 + o * 2.3) * 0.4;
    cam.rotateZ(s.roll + wob(time * 0.5, 3) * 0.004 * h + n(1) * k * 0.05);
    cam.rotateX(n(2) * k * 0.03);
    cam.rotateY(n(3) * k * 0.03);
    cam.fov = Math.min(140, Math.max(8, s.fov));
    cam.near = 0.03;
    cam.far = 600;
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();
  }
}
