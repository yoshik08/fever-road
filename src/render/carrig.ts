import * as THREE from 'three';
import { clamp, damp, easeOutBack, Spring } from '../core/math';
import type { World } from './world';

export interface CarMotion {
  x: number;
  y: number;
  s: number;
  vx: number;
  vy: number;
  speed: number;
  steer: number;
  /** Climb of the ramp under the car, in radians. */
  climb: number;
  boost: number;
  grounded: boolean;
  invuln: number;
  delirium: number;
}

const X = new THREE.Vector3(1, 0, 0);
const Y = new THREE.Vector3(0, 1, 0);
const Z = new THREE.Vector3(0, 0, 1);
const q = new THREE.Quaternion();
const frame = new THREE.Quaternion();
const lift = new THREE.Vector3();
const off = new THREE.Vector3();
const size = new THREE.Vector3();

/** Everything about the car that is pose and not physics: lean, squat, squash, tricks. */
export class CarRig {
  private sink = new Spring(0, 260, 15);
  private roll = new Spring(0, 130, 13);
  private pitch = new Spring(0, 120, 12);
  private yaw = new Spring(0, 160, 18);
  private squash = new Spring(0, 300, 14);
  private wheel = 0;
  private boost = 0;
  private lastVx = 0;
  private lean = 0;
  private trick: { axis: 'x' | 'y' | 'z'; dir: number; t: number; len: number } | null = null;
  private morph = 1;
  scale = 1;
  /** Metres the car has been pulled into the road. */
  under = 0;
  /** Seconds since the last slip, for the echoes it leaves. */
  private echoT = 9;
  readonly pos = new THREE.Vector3();

  reset(): void {
    for (const s of [this.sink, this.roll, this.pitch, this.yaw, this.squash]) s.reset();
    this.trick = null;
    this.morph = 1;
    this.under = 0;
    this.echoT = 9;
  }

  land(force: number): void {
    this.sink.v -= Math.min(force, 34) * 0.26;
    this.squash.v -= Math.min(force, 34) * 0.42;
    this.pitch.v -= Math.min(force, 30) * 0.035;
  }

  jump(): void {
    this.squash.v += 5.5;
    this.pitch.v += 2.1;
  }

  kick(roll: number, pitch: number): void {
    this.roll.v += roll;
    this.pitch.v += pitch;
  }

  spin(axis: 'x' | 'y' | 'z', dir: number, len: number): void {
    this.trick = { axis, dir, t: 0, len };
  }

  /** A slip leaves copies of the car behind. */
  echo(side: number): void {
    this.echoT = 0;
    this.squash.v -= 3;
    this.yaw.v -= side * 7;
  }

  /** The new form springs out of the old one. */
  become(): void {
    this.morph = 0;
    this.squash.v += 3;
  }

  /** Skips the change of form, for cuts. */
  settle(): void {
    this.morph = 1;
    this.squash.reset();
  }

  update(w: World, m: CarMotion, dt: number, calm: boolean): void {
    this.boost = damp(this.boost, m.boost, 7, dt);
    // The body leans on the change of direction first and on the direction itself after.
    const push = (m.vx - this.lastVx) / Math.max(dt, 1e-3);
    this.lastVx = m.vx;
    this.lean = damp(this.lean, clamp(push * 0.0011, -0.2, 0.2), 9, dt);
    const roll = this.roll.step(m.grounded ? m.vx * 0.0062 + this.lean : m.vx * -0.019, dt);
    const pitch = this.pitch.step((m.grounded ? m.climb : clamp(m.vy * 0.016, -0.32, 0.36)) + this.boost * 0.055, dt);
    // The nose points where the wheels are going, a little before the car does.
    const yaw = this.yaw.step(-Math.atan2(m.vx, Math.max(m.speed, 25)) * 0.85 - m.steer * 0.13 * (m.grounded ? 1 : 0.3), dt);
    const sink = clamp(this.sink.step(0, dt), -0.32, 0.4);
    const sq = clamp(this.squash.step(0, dt), -0.42, 0.42);
    this.wheel += m.speed * dt * 2.4;
    if (this.morph < 1) this.morph = Math.min(1, this.morph + dt * 1.9);

    const car = w.car;
    w.path.toWorld(m.x, m.y + sink * 0.5 - this.under, m.s, w.curl, this.pos, frame);
    lift.copy(Y).applyQuaternion(frame);
    // Sit on slopes when the road has a height of its own.
    const h = w.def.road.height;
    if (h && m.grounded) {
      const t = w.view.flipTime;
      const f = h.js(m.x, m.s + 1.3, t) - h.js(m.x, m.s - 1.3, t);
      const r = h.js(m.x + 0.8, m.s, t) - h.js(m.x - 0.8, m.s, t);
      frame.multiply(q.setFromAxisAngle(X, Math.atan2(f, 2.6))).multiply(q.setFromAxisAngle(Z, Math.atan2(r, 1.6)));
    }
    frame.multiply(q.setFromAxisAngle(Y, yaw)).multiply(q.setFromAxisAngle(X, pitch)).multiply(q.setFromAxisAngle(Z, roll));
    if (this.trick) {
      const k = this.trick;
      k.t += dt / k.len;
      if (k.t >= 1) this.trick = null;
      else {
        const e = 1 - Math.pow(1 - k.t, 2.2);
        const axis = k.axis === 'x' ? X : k.axis === 'y' ? Y : Z;
        frame.multiply(q.setFromAxisAngle(axis, k.dir * e * Math.PI * 2));
      }
    }
    const pop = this.morph < 1 ? easeOutBack(this.morph) : 1;
    const s = this.scale * Math.max(0.05, pop);
    const sy = s * (1 + sq);
    const sx = s * (1 - sq * 0.45);
    // Tricks turn around the middle of the body, not the ground.
    const mid = this.trick ? 0.75 * s : 0;
    off.set(0, -mid, 0).applyQuaternion(frame);
    car.matrix.compose(lift.multiplyScalar(mid).add(this.pos).add(off), frame, size.set(sx, sy, sx));
    car.matrixWorldNeedsUpdate = true;
    this.echoT += dt;
    w.echoes(this.echoT, m);
    w.carUniforms.parts.value.set(this.wheel % 6283.185, clamp(-m.steer * 0.45, -0.5, 0.5), m.grounded ? 0 : 1, this.boost);
    w.carUniforms.morph.value = calm ? 1 : this.morph;
    w.carUniforms.ghost.value = m.delirium > 0 ? 0 : m.invuln > 0 ? Math.min(1, m.invuln) : 0;
  }
}
