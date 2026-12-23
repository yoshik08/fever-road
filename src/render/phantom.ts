import * as THREE from 'three';
import { defineFlip } from '../flips/types';
import { lull, type Lull } from './lull';
import type { Quality } from './quality';
import { World } from './world';

const clamp = (v: number): number => Math.min(1, Math.max(0, v));
const ease = (a: number, b: number, v: number): number => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};

const actors = new WeakMap<World, Lull>();

const NOWHERE = defineFlip({
  id: 'phantom', name: '', tagline: '', twist: '', kind: 'scene', order: 999, car: 'dreamer',
  palette: { sunDir: [0.3, 0.8, 0.6], sun: 0xc4ccff, sunPower: 0.35, ambient: 0.9, fog: 0x000000, fogTint: 1, fogFar: 4000, hazard: 0xffffff, edge: 0xffffff, accent: 0x6a5cff, road: 0 },
  sky: 'return mix(vec3(.004,.003,.02),vec3(.10,.09,.42),smoothstep(-.4,1.,d.y))+vec3(.5,.55,1.)*pow(max(dot(d,normalize(vec3(-.8,.25,.5))),0.),14.)*1.2+vec3(.35,.2,1.)*pow(max(dot(d,normalize(vec3(.9,-.2,.2))),0.),9.)*.7;',
  road: { halfWidth: 2, edge: 'soft', none: true, shape: { yaw: 0, yawLen: 600, pitch: 0, pitchLen: 400, bank: 0 }, surface: '' },
  music: { bpm: 60, root: 36, scale: 'phrygian', pad: 'choir', bass: 'sub', lead: 'glass', drums: 'none' },
  build(w) {
    actors.set(w, lull(w));
  },
});

/** Metres of stage per half picture height, six metres from the lens. */
const D = 6;
const FOV = 40;
const HALF = D * Math.tan((FOV * Math.PI) / 360);

/**
 * The Lull in person, for the moments between two dreams. It has a stage of its own that is drawn into a small picture
 * only while a transition needs it; the tear pass then lays that picture over the old world.
 */
export class Phantom {
  readonly world: World;
  readonly target: THREE.WebGLRenderTarget;
  /** Mouth on screen: centre and radii, in units of the picture height. */
  readonly mouth = new THREE.Vector4(0, 0, 0, 0);
  private cam = new THREE.PerspectiveCamera(FOV, 16 / 9, 0.05, 200);
  private actor: Lull;
  private w = 4;
  private h = 4;

  constructor(quality: Quality) {
    this.world = new World(NOWHERE, { index: 0, flip: NOWHERE, mods: [], duration: 1e9, seed: 5, transition: 'bleed', falseWake: false, level: 0 }, quality, false, null);
    this.actor = actors.get(this.world) as Lull;
    this.target = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: quality.msaa, depthBuffer: true, resolveDepthBuffer: false });
  }

  setSize(w: number, h: number): void {
    this.w = Math.max(4, Math.round(w * 0.6));
    this.h = Math.max(4, Math.round(h * 0.6));
    this.cam.aspect = w / h;
    this.cam.updateProjectionMatrix();
  }

  /** Poses the Lull for one moment of a transition and draws it. `kind` as in TRANSITIONS. */
  draw(r: THREE.WebGLRenderer, kind: string, p: number, time: number, seed: number): boolean {
    if (kind === 'shatter' || kind === 'bleed' || kind === 'blink' || kind === 'drift') return false;
    if (kind === 'slice' && (p < 0.24 || p > 0.66)) return false;
    if (kind === 'mask' && p > 0.7) return false;
    if (kind === 'rip' && p > 0.86) return false;
    if (kind === 'collapse' && p > 0.46) return false;
    const w = this.world;
    const L = this.actor;
    if (this.target.width !== this.w || this.target.height !== this.h) this.target.setSize(this.w, this.h);
    L.show(true);
    L.solid = 1;
    L.hurt = 0;
    L.mouth = 0;
    L.look.set(0, 0);
    const tilt = Math.sin(seed * 3.1) * 0.22;
    if (kind === 'mask') {
      const k = clamp(p / 0.5);
      const near = k * k * k;
      const z = -15 + near * 15.6 + Math.max(0, p - 0.42) * 16;
      const s = 1.55;
      const y = -0.1 + near * 0.62;
      L.open = ease(0.1, 0.24, p);
      L.glow = 0.7 + 0.5 * L.open;
      L.mouth = ease(0.24, 0.5, p);
      L.flow.set(Math.sin(time * 3) * 0.4, 0.9 - near, 1.2 + near * 2);
      L.place(0, y, z, s, tilt * (1 - near), 0.02, tilt * (1 - near) * 0.8);
      for (const side of [0, 1] as const) {
        const o = side ? 1 : -1;
        L.hand(side, o * (2.5 + near * 1.6), y - 1.5 + near * 0.4, z + 1.6 + near * 0.6, 1.5, [-0.5 - near * 0.5, o * -0.3, o * (-0.35 - near * 0.3)], 0.5 - near * 0.35, 1);
      }
      const front = z + 0.42 * s;
      const d = Math.max(0.08, D - front);
      const u = D / d / (2 * HALF);
      const grow = Math.max(0, p - 0.42) * 7;
      this.mouth.set(0, (y - 0.385 * s) * u, (0.105 + 0.235 * L.mouth) * s * u * (1 + grow), 0.4 * L.mouth * s * u * (1 + grow));
      w.lamp(0, [2.4, 3, z + 5], 0xb8c0ff, 9 + near * 8, 24);
      w.lamp(1, [-3, -1.6, z + 2.4], 0x4a2cff, 14, 14);
      w.lamp(2, [0, 0.4, z + 3.4], 0x7a8cff, 5 * L.open, 9);
    } else if (kind === 'rip') {
      // Two hands from behind the picture, then the picture gives way
      // Somebody is behind it. Only for a moment.
      L.place(0, 0.3, -40 + ease(0.14, 0.32, p) * 34 - ease(0.42, 0.56, p) * 60, 1.6, 0, 0, tilt);
      L.open = ease(0.2, 0.34, p);
      L.glow = 0.9;
      L.flow.set(0, 0.7, 0.4);
      const k = clamp((p - 0.16) / 0.52);
      const op = 0.03 * ease(0.02, 0.14, p) + Math.pow(k, 2.4) * 1.25;
      const reach = ease(0.03, 0.15, p);
      for (const side of [0, 1] as const) {
        const o = side ? 1 : -1;
        const strain = Math.sin(time * 46 + side * 2) * 0.02 * (1 - k);
        L.hand(side, o * (op * 2 * HALF - 0.34 + reach * 0.3) + strain, (side ? -0.25 : 0.35) + strain, -0.35, 1.75, [0.1, Math.PI - o * 0.95, o * (Math.PI / 2 + 0.16)], 0.62 - 0.18 * k, 0.6);
      }
      w.lamp(0, [0, 2.6, 4.4], 0xc0c8ff, 12, 20);
      w.lamp(1, [0, -0.4, -0.6], 0x4a2cff, 9, 8);
      w.lamp(2, [0, 0.6, -3.4 + p * 4], 0x7a8cff, 5, 8);
    } else if (kind === 'slice') {
      const k = ease(0.24, 0.6, p);
      L.open = 1;
      L.glow = 1.1;
      L.flow.set(0, 0.8, 0.8);
      L.place(0, 0.15, -5.2 + k * 3.2, 2.2, tilt * 0.5, 0, tilt);
      for (const side of [0, 1] as const) L.hand(side, (side ? 1 : -1) * 3.2, 1.4, -3, 1.5, [0.9, 0, side ? -0.4 : 0.4], 0.5, 0.8);
      w.lamp(0, [2, 3, 1], 0xb8c0ff, 11, 20);
      w.lamp(1, [-3, -1.6, -1], 0x4a2cff, 16, 14);
      w.lamp(2, [0, 0.4, -0.5], 0x7a8cff, 5, 9);
    } else {
      // One hand above the picture, pinching the string
      const pull = ease(0.0, 0.08, p) - ease(0.05, 0.4, p) * 0.25;
      L.place(0, 60, 0, 1);
      L.open = 0;
      L.hand(0, 0.16, 2.95 - pull * 0.4, 0.5, 1.6, [Math.PI - 0.25, 0.3, 0.12], 0.55, 0.3);
      L.hand(1, 60, 0, 0, 1, [0, 0, 0], 0);
      w.lamp(0, [2.4, 2, 4], 0xc0c8ff, 10, 20);
      w.lamp(1, [-2.6, 1, 1], 0x4a2cff, 10, 10);
      w.lamp(2, [0, 0, 0], 0, 0, 0);
    }
    w.follow({ s: 0, x: 0, y: 0, height: 0, speed: 0, boost: 0, steer: 0, fever: 0, flipTime: time, beat: [0, 0, 0, 0] }, time, 0.016);
    this.cam.position.set(0, 0, D);
    this.cam.lookAt(0, 0, 0);
    this.cam.updateMatrixWorld();
    w.setCamera(this.cam.position);
    w.sky.visible = false;
    const old = r.getRenderTarget();
    const alpha = r.getClearAlpha();
    r.setRenderTarget(this.target);
    r.setClearAlpha(0);
    r.clear(true, true, false);
    r.render(w.scene, this.cam);
    r.setClearAlpha(alpha);
    r.setRenderTarget(old);
    return true;
  }

  dispose(): void {
    this.world.dispose();
    this.target.dispose();
  }
}
