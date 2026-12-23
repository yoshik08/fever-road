import * as THREE from 'three';
import type { PathShape } from '../flips/types';
import { Course } from '../sim/course';

const DS = 3;
const COUNT = 256;
const BEHIND = 90;
/** Samples exist from here so the camera can sit behind the start line. */
const START = -150;

const E = new THREE.Euler(0, 0, 0, 'YXZ');
const Q = new THREE.Quaternion();
const V = new THREE.Vector3();
const TA = new THREE.Vector3();
const TB = new THREE.Vector3();
const HERE = new THREE.Quaternion();
const ALONG = new THREE.Vector3(0, 0, 1);

/** Centre line of a road: angles are a pure function of distance, positions are their running integral. */
export class Path {
  readonly texture: THREE.DataTexture;
  readonly info = new THREE.Vector2();
  /** Path position at the car, i.e. where the world origin currently is. */
  readonly origin = new THREE.Vector3();
  private data = new Float32Array(COUNT * 2 * 4);
  private pos: number[] = [];
  private quat: number[] = [];
  private course!: Course;
  /** Where the window was last filled for. */
  private at = NaN;

  constructor(shape: PathShape, seed: number) {
    this.texture = new THREE.DataTexture(this.data, COUNT, 2, THREE.RGBAFormat, THREE.FloatType);
    this.texture.minFilter = this.texture.magFilter = THREE.NearestFilter;
    this.reset(shape, seed);
  }

  reset(shape: PathShape, seed: number): void {
    this.course = new Course(shape, seed);
    this.pos.length = 0;
    this.quat.length = 0;
    this.at = NaN;
    this.update(0);
  }

  private ensure(index: number): void {
    while (this.pos.length / 3 <= index) {
      const i = this.pos.length / 3;
      const s = START + i * DS;
      const [yaw, pitch, roll] = this.course.angles(s);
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
    const ta = TA.set(0, 0, -DS).applyQuaternion(outQ);
    Q.set(q[b] as number, q[b + 1] as number, q[b + 2] as number, q[b + 3] as number);
    const tb = TB.set(0, 0, -DS).applyQuaternion(Q);
    const t2 = t * t;
    const t3 = t2 * t;
    const h0 = 2 * t3 - 3 * t2 + 1;
    const h1 = t3 - 2 * t2 + t;
    const h2 = 3 * t2 - 2 * t3;
    const h3 = t3 - t2;
    const c = i * 3;
    outP.set(
      h0 * (p[c] as number) + h1 * ta.x + h2 * (p[c + 3] as number) + h3 * tb.x,
      h0 * (p[c + 1] as number) + h1 * ta.y + h2 * (p[c + 4] as number) + h3 * tb.y,
      h0 * (p[c + 2] as number) + h1 * ta.z + h2 * (p[c + 5] as number) + h3 * tb.z,
    );
    outQ.set(outQ.x + (Q.x - outQ.x) * t, outQ.y + (Q.y - outQ.y) * t, outQ.z + (Q.z - outQ.z) * t, outQ.w + (Q.w - outQ.w) * t).normalize();
  }

  /** Re-centres the world on the car and refills the GPU window. */
  update(carS: number): void {
    // The bedroom, a film and a pause stand still.
    if (carS === this.at) return;
    this.at = carS;
    const first = Math.max(0, Math.floor((carS - BEHIND - START) / DS));
    this.ensure(first + COUNT + 1);
    this.frame(carS, this.origin, HERE);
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
    outP.add(TA.set(px, py, 0).applyQuaternion(outQ));
    if (a !== 0) outQ.multiply(Q.setFromAxisAngle(ALONG, a));
  }

  dispose(): void {
    this.texture.dispose();
  }
}
