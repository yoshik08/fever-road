import * as THREE from 'three';
import { clamp, smooth, TAU } from '../core/math';
import { Rng } from '../core/rng';
import type { PathShape } from '../flips/types';

const DS = 3;
const COUNT = 256;
const BEHIND = 90;
/** Samples exist from here so the camera can sit behind the start line. */
const START = -150;

interface Feature {
  s0: number;
  len: number;
  kind: 'loop' | 'corkscrew' | 'drop';
  sign: number;
}

const E = new THREE.Euler(0, 0, 0, 'YXZ');
const Q = new THREE.Quaternion();
const V = new THREE.Vector3();

/** Centre line of a road: angles are a pure function of distance, positions are their running integral. */
export class Path {
  readonly texture: THREE.DataTexture;
  readonly info = new THREE.Vector2();
  /** Path position at the car, i.e. where the world origin currently is. */
  readonly origin = new THREE.Vector3();
  private data = new Float32Array(COUNT * 2 * 4);
  private pos: number[] = [];
  private quat: number[] = [];
  private features: Feature[] = [];
  private waves: { a: number; k: number; p: number }[][] = [];
  private shape!: PathShape;

  constructor(shape: PathShape, seed: number) {
    this.texture = new THREE.DataTexture(this.data, COUNT, 2, THREE.RGBAFormat, THREE.FloatType);
    this.texture.minFilter = this.texture.magFilter = THREE.NearestFilter;
    this.reset(shape, seed);
  }

  reset(shape: PathShape, seed: number): void {
    this.shape = shape;
    this.pos.length = 0;
    this.quat.length = 0;
    this.features.length = 0;
    const r = new Rng(seed).fork('path');
    const waves = (len: number): { a: number; k: number; p: number }[] =>
      [1, 0.61, 0.37].map((m, i) => ({ a: [0.62, 0.3, 0.14][i] as number, k: TAU / (len * m * r.range(0.85, 1.2)), p: r.range(0, TAU) }));
    this.waves = [waves(shape.yawLen), waves(shape.pitchLen)];
    const f = shape.features;
    if (f) {
      const total = (f.loop ?? 0) + (f.corkscrew ?? 0) + (f.drop ?? 0);
      let s = 260;
      while (s < 5200 && total > 0) {
        const kind = r.weighted(f) as Feature['kind'];
        const len = kind === 'loop' ? r.range(260, 330) : kind === 'corkscrew' ? r.range(220, 320) : 240;
        this.features.push({ s0: s, len, kind, sign: r.sign() });
        s += len + (1000 / total) * r.range(0.7, 1.3);
      }
    }
    this.update(0);
  }

  private wave(set: number, s: number): number {
    let v = 0;
    for (const w of this.waves[set] ?? []) v += w.a * Math.sin(s * w.k + w.p);
    return v;
  }

  private angles(s: number): [number, number, number] {
    const sh = this.shape;
    const ease = smooth(20, 170, s);
    let yaw = this.wave(0, s) * sh.yaw * ease;
    let pitch = this.wave(1, s) * sh.pitch * ease + (sh.slope ?? 0) + (sh.curve ?? 0) * s;
    const turn = (this.wave(0, s + 6) - this.wave(0, s - 6)) * sh.yaw * ease;
    let roll = clamp(turn * sh.bank * 4, -1.1, 1.1);
    for (const f of this.features) {
      const t = (s - f.s0) / f.len;
      if (t <= 0) continue;
      const u = clamp(t, 0, 1);
      if (f.kind === 'loop') {
        const e = u - Math.sin(u * TAU) / TAU * 0.35;
        pitch = pitch * (1 - Math.sin(Math.PI * u) * (t < 1 ? 1 : 0)) + e * TAU;
        if (t < 1) yaw += f.sign * 0.24 * (1 - Math.cos(u * TAU)) * 0.5;
      } else if (f.kind === 'corkscrew') {
        const e = u * u * (3 - 2 * u);
        roll = roll + f.sign * e * TAU;
      } else if (t < 1) pitch += -Math.sin(u * TAU) * 0.55;
    }
    return [yaw, pitch, roll];
  }

  private ensure(index: number): void {
    while (this.pos.length / 3 <= index) {
      const i = this.pos.length / 3;
      const s = START + i * DS;
      const [yaw, pitch, roll] = this.angles(s);
      Q.setFromEuler(E.set(pitch, yaw, roll));
      if (i === 0) this.pos.push(0, 0, START * -1);
      else {
        // Trapezoid over the two tangents keeps the curve and its frames consistent.
        const j = (i - 1) * 3;
        const k = (i - 1) * 4;
        V.set(0, 0, -DS / 2).applyQuaternion(Q);
        let x = V.x;
        let y = V.y;
        let z = V.z;
        const P = new THREE.Quaternion(this.quat[k], this.quat[k + 1], this.quat[k + 2], this.quat[k + 3]);
        V.set(0, 0, -DS / 2).applyQuaternion(P);
        x += V.x;
        y += V.y;
        z += V.z;
        this.pos.push((this.pos[j] as number) + x, (this.pos[j + 1] as number) + y, (this.pos[j + 2] as number) + z);
        if (P.dot(Q) < 0) Q.set(-Q.x, -Q.y, -Q.z, -Q.w);
      }
      this.quat.push(Q.x, Q.y, Q.z, Q.w);
    }
  }

  /** Absolute position and orientation of the centre line. */
  frame(s: number, outP: THREE.Vector3, outQ: THREE.Quaternion): void {
    const f = Math.max(0, (s - START) / DS);
    const i = Math.floor(f);
    const t = f - i;
    this.ensure(i + 1);
    const p = this.pos;
    const q = this.quat;
    const a = i * 4;
    const b = a + 4;
    outQ.set(q[a] as number, q[a + 1] as number, q[a + 2] as number, q[a + 3] as number);
    const ta = V.set(0, 0, -DS).applyQuaternion(outQ).toArray();
    Q.set(q[b] as number, q[b + 1] as number, q[b + 2] as number, q[b + 3] as number);
    const tb = V.set(0, 0, -DS).applyQuaternion(Q).toArray();
    const t2 = t * t;
    const t3 = t2 * t;
    const h = [2 * t3 - 3 * t2 + 1, t3 - 2 * t2 + t, 3 * t2 - 2 * t3, t3 - t2] as const;
    const c = i * 3;
    const val = (k: number): number =>
      h[0] * (p[c + k] as number) + h[1] * (ta[k] as number) + h[2] * (p[c + 3 + k] as number) + h[3] * (tb[k] as number);
    outP.set(val(0), val(1), val(2));
    outQ.set(outQ.x + (Q.x - outQ.x) * t, outQ.y + (Q.y - outQ.y) * t, outQ.z + (Q.z - outQ.z) * t, outQ.w + (Q.w - outQ.w) * t).normalize();
  }

  /** Re-centres the world on the car and refills the GPU window. */
  update(carS: number): void {
    const first = Math.max(0, Math.floor((carS - BEHIND - START) / DS));
    this.ensure(first + COUNT + 1);
    this.frame(carS, this.origin, new THREE.Quaternion());
    const o = this.origin;
    const d = this.data;
    for (let i = 0; i < COUNT; i++) {
      const a = (first + i) * 3;
      const b = (first + i) * 4;
      const w = i * 4;
      const q = COUNT * 4 + w;
      d[w] = (this.pos[a] as number) - o.x;
      d[w + 1] = (this.pos[a + 1] as number) - o.y;
      d[w + 2] = (this.pos[a + 2] as number) - o.z;
      d[w + 3] = 1;
      d[q] = this.quat[b] as number;
      d[q + 1] = this.quat[b + 1] as number;
      d[q + 2] = this.quat[b + 2] as number;
      d[q + 3] = this.quat[b + 3] as number;
    }
    this.info.set(START + first * DS, 1 / DS);
    this.texture.needsUpdate = true;
  }

  /**
   * Road space to world space, matching `bend` in GLSL. `outQ` receives the local frame including the
   * roll of a curled cross-section.
   */
  toWorld(x: number, y: number, s: number, curl: number, outP: THREE.Vector3, outQ: THREE.Quaternion): void {
    this.frame(s, outP, outQ);
    outP.sub(this.origin);
    let px = x;
    let py = y;
    let a = 0;
    if (Math.abs(curl) > 1e-4) {
      const R = 1 / curl;
      a = x * curl;
      px = (R - y) * Math.sin(a);
      py = R - (R - y) * Math.cos(a);
    }
    outP.add(new THREE.Vector3(px, py, 0).applyQuaternion(outQ));
    if (a !== 0) outQ.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), a));
  }

  dispose(): void {
    this.texture.dispose();
  }
}
