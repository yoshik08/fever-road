import * as THREE from 'three';
import { clamp, damp, easeInOut, lerp, Spring } from '../core/math';
import type { CameraTweak } from '../flips/types';
import type { World } from './world';

export type Shot = 'orbit' | 'front' | 'crane' | 'side' | 'dive' | 'slam' | 'whip' | 'none';
export const SHOTS: readonly Shot[] = ['orbit', 'front', 'slam', 'side', 'whip', 'slam', 'crane'];

export interface Subject {
  x: number;
  y: number;
  s: number;
  vx: number;
  speed: number;
  boost: number;
  grounded: boolean;
  /** Road surface height under the car. */
  ground: number;
}

const UP = new THREE.Vector3(0, 1, 0);
const Q = new THREE.Quaternion();
const V = new THREE.Vector3();
/** Hands that are not quite still. */
const tremble = (time: number, o: number): number => Math.sin(time * 37 + o) * 0.6 + Math.sin(time * 61.7 + o * 2.3) * 0.4;
/** Nearest and farthest thing the lens for roads can see. Films and the bedroom have one of their own. */
export const REACH = [0.25, 3000] as const;

/** Lives in road space, so loops, tubes and vertical drops need no special cases. */
export class CameraRig {
  readonly camera = new THREE.PerspectiveCamera(64, 16 / 9, ...REACH);
  private x = 0;
  private y = 0;
  private up = new THREE.Vector3(0, 1, 0);
  private fov = new Spring(64, 60, 11);
  private kickX = new Spring(0, 220, 14);
  private kickY = new Spring(0, 200, 13);
  private pull = new Spring(0, 70, 11);
  private rollS = new Spring(0, 60, 12);
  private trauma = 0;
  private shot: Shot = 'none';
  private shotT = 1;
  private shotLen = 1;
  private shotSide = 1;
  calm = false;
  tweaks: CameraTweak[] = [];
  /** Portrait phones need more room. */
  aspectPull = 0;
  photo: { yaw: number; pitch: number; dist: number } | null = null;

  shake(amount: number): void {
    this.trauma = Math.min(1, this.trauma + amount * (this.calm ? 0.12 : 1));
  }

  kick(x: number, y: number): void {
    const k = this.calm ? 0.25 : 1;
    this.kickX.v += x * k;
    this.kickY.v += y * k;
  }

  /** `wait` seconds are spent on the first frame of the shot, for changes that hide the start. */
  play(shot: Shot, seconds: number, side: number, wait = 0): void {
    this.shot = this.calm ? 'none' : shot;
    this.shotT = -wait / seconds;
    this.shotLen = seconds;
    this.shotSide = side;
  }

  get inShot(): boolean {
    return this.shot !== 'none' && this.shotT < 1;
  }

  cut(): void {
    this.shot = 'none';
    this.shotT = 1;
  }

  reset(x = 0, y = 0): void {
    this.x = x;
    this.y = y;
    this.trauma = 0;
    this.kickX.reset();
    this.kickY.reset();
    this.pull.reset();
    this.rollS.reset();
    this.up.set(0, 1, 0);
  }

  update(w: World, c: Subject, dt: number, time: number): void {
    const wrap = w.def.road.edge === 'wrap';
    const tight = Math.abs(w.curl) > 0.03;
    let dist = 7.4 + this.aspectPull;
    let height = 2.75 + this.aspectPull * 0.25;
    let fov = 62;
    let roll = 0;
    let pitch = 0;
    let sway = 0;
    for (const t of this.tweaks) {
      if (t.distance !== undefined) dist += t.distance;
      if (t.height !== undefined) height += t.height;
      if (t.fov !== undefined) fov += t.fov;
      if (t.roll) roll += t.roll(time) * (this.calm ? 0.25 : 1);
      if (t.pitch !== undefined) pitch += t.pitch;
      if (t.sway !== undefined) sway += t.sway * (this.calm ? 0.3 : 1);
    }
    const fast = clamp((c.speed - 45) / 80, 0, 1);
    this.x = damp(this.x, c.x * (wrap || tight ? 1 : 0.86), wrap ? 11 : 8, dt);
    if (Math.abs(this.x - c.x) > 30) this.x = c.x;
    const lift = c.y - c.ground;
    this.y = damp(this.y, c.ground + lift * 0.62, lift > 0.1 ? 7 : 10, dt);
    if (Math.abs(this.y - c.y) > 14) this.y = damp(this.y, c.y, 12, dt);
    fov += fast * 12 + c.boost * 13;
    dist += c.boost * 1.1 - fast * 0.7 + this.pull.step(0, dt);
    height -= fast * 0.35;

    let theta = Math.sin(time * 0.7) * sway;
    let targetLift = 1.35;
    let look = 11;
    if (this.shot !== 'none' && this.shotT < 1) {
      this.shotT = Math.min(1, this.shotT + dt / this.shotLen);
      const t = Math.max(0, this.shotT);
      const e = easeInOut(t);
      const snap = 1 - Math.pow(1 - t, 4);
      const back = 1 - e;
      look = lerp(0, 11, e);
      targetLift = lerp(0.7, 1.35, e);
      if (this.shot === 'orbit') {
        theta += this.shotSide * back * Math.PI * 1.75;
        dist = lerp(5.2, dist, e);
        height = lerp(1.1, height, e) + Math.sin(t * Math.PI) * 1.4;
      } else if (this.shot === 'front') {
        theta += this.shotSide * back * Math.PI * 0.94;
        dist = lerp(6.5, dist, e) + Math.sin(t * Math.PI) * 2;
        height = lerp(0.75, height, e);
        fov -= back * 14;
      } else if (this.shot === 'crane') {
        height = lerp(17, height, e);
        dist = lerp(4, dist, e);
        theta += this.shotSide * back * 1.1;
      } else if (this.shot === 'side') {
        theta += this.shotSide * back * Math.PI * 0.5;
        dist = lerp(6.8, dist, e);
        height = lerp(0.9, height, e);
        fov -= back * 10;
      } else if (this.shot === 'slam') {
        // Straight down out of the sky, and stopped by the road
        height = lerp(27, height, snap);
        dist = lerp(2.2, dist, snap);
        look = lerp(1.5, 11, snap);
        theta += this.shotSide * (1 - snap) * 0.9;
        fov += (1 - snap) * 24;
      } else if (this.shot === 'whip') {
        theta += this.shotSide * (1 - snap) * Math.PI * 2;
        dist = lerp(10, dist, snap);
        height = lerp(1.2, height, e);
        fov += (1 - snap) * 16;
      } else {
        height = lerp(0.55, height, e);
        dist = lerp(3.4, dist, e);
        fov += back * 38;
      }
    }
    if (this.photo) {
      theta = this.photo.yaw;
      height = this.photo.pitch;
      dist = this.photo.dist;
      look = 0;
      targetLift = 0.8;
    }

    const kx = this.kickX.step(0, dt);
    const ky = this.kickY.step(0, dt);
    const cs = Math.cos(theta);
    const sn = Math.sin(theta);
    const free = Math.abs(theta) > 0.02;
    const cx = (free ? lerp(this.x, c.x, Math.min(1, Math.abs(sn) + (1 - cs))) : this.x) + sn * dist;
    const cam = this.camera;
    let camY = this.y + height;
    const road = w.def.road;
    if (road.height) camY = Math.max(camY, road.height.js(cx, c.s - cs * dist, w.view.flipTime) + 0.9);
    w.at(cx + kx * 0.04, camY + ky * 0.04, c.s - cs * dist, cam.position, Q);
    const up = V.copy(UP).applyQuaternion(Q);
    this.up.lerp(up, 1 - Math.exp(-14 * dt)).normalize();
    if (this.up.dot(up) < 0.2) this.up.copy(up);
    const target = w.at(lerp(this.x, c.x, 0.6) + c.vx * 0.07 * cs, this.y + targetLift + pitch, c.s + look, V);
    cam.up.copy(this.up);
    cam.lookAt(target);

    this.rollS.step(-c.vx * 0.0035, dt);
    this.trauma = Math.max(0, this.trauma - dt * 1.7);
    const k = this.trauma * this.trauma;
    cam.rotateZ(roll + this.rollS.x + tremble(time, 3) * k * 0.07);
    cam.rotateX(tremble(time, 1) * k * 0.035 + (this.calm ? 0 : fast * fast * 0.0016 * tremble(time, 7)));
    cam.rotateY(tremble(time, 5) * k * 0.035 + (this.calm ? 0 : fast * fast * 0.0016 * tremble(time, 9)));

    cam.fov = clamp(this.fov.step(fov, dt), 24, 128);
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();
    w.setCamera(cam.position);
  }

  /** Lens snap for boosts and pads. */
  surge(v: number): void {
    this.fov.v += v * (this.calm ? 0.3 : 1);
    this.pull.v += v * 0.12;
  }
}
