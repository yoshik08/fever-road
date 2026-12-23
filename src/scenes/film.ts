import * as THREE from 'three';
import { clamp, lerp } from '../core/math';
import type { Flip } from '../flips/types';
import type { World } from '../render/world';
import type { TransitionId } from '../sim/director';

export type Who = 'wren' | 'robin' | 'dad' | 'lull' | 'you' | '';

export interface Line {
  at: number;
  /** Seconds on screen. */
  hold: number;
  text: string;
  who?: Who;
}

/** From this moment the film is on another set, or on the same one after a wipe. */
export interface Splice {
  at: number;
  set: number;
  how?: TransitionId;
  secs?: number;
}

/**
 * A short animated scene, played by the game's own engine. `play` must place everything from `t` alone: any moment can
 * then be shown by itself, skipped to, or photographed by a test.
 */
export interface Film {
  id: string;
  seconds: number;
  sets: readonly Flip[];
  splices: readonly Splice[];
  lines: readonly Line[];
  /** Sounds, by name. */
  cues: readonly (readonly [at: number, name: string])[];
  /** Places a press of a key jumps to. Without them the film is skipped as a whole. */
  marks?: readonly number[];
  /** Continues out of a white picture instead of fading in from black. */
  fromWhite?: boolean;
  /** How it hands over to whatever comes next. */
  out?: { how: TransitionId; secs: number };
  play(s: Shot, t: number): void;
}

type P3 = readonly [number, number, number];
/** Camera position, target, field of view, roll. */
export type Frame = readonly [pos: P3, look: P3, fov?: number, roll?: number];

export const ease = (t: number): number => {
  const x = clamp(t, 0, 1);
  return x * x * (3 - 2 * x);
};
export const easeOut = (t: number): number => 1 - Math.pow(1 - clamp(t, 0, 1), 3);
export const easeIn = (t: number): number => Math.pow(clamp(t, 0, 1), 3);
/** 0 before `a`, 1 after `b`. */
export const span = (t: number, a: number, b: number): number => clamp((t - a) / (b - a), 0, 1);
export const soft = (t: number, a: number, b: number): number => ease(span(t, a, b));
/** Values at moments, with smooth travel between them. */
export function keys(t: number, list: readonly (readonly [number, number])[]): number {
  const first = list[0] as readonly [number, number];
  if (t <= first[0]) return first[1];
  for (let i = 1; i < list.length; i++) {
    const [t1, v1] = list[i] as readonly [number, number];
    const [t0, v0] = list[i - 1] as readonly [number, number];
    if (t < t1) return lerp(v0, v1, ease((t - t0) / (t1 - t0)));
  }
  return (list[list.length - 1] as readonly [number, number])[1];
}
/** Smooth noise in -1..1. */
export const wob = (t: number, seed = 0): number => Math.sin(t * 1.13 + seed * 7.1) * 0.5 + Math.sin(t * 2.31 + seed * 3.7) * 0.3 + Math.sin(t * 4.7 + seed * 1.9) * 0.2;

/** Everything one frame of a film can ask of camera and picture. Reset before every frame. */
export class Shot {
  w!: World;
  /** Seconds since this set came on screen. */
  local = 0;
  dt = 0;
  calm = false;
  readonly pos = new THREE.Vector3();
  readonly look = new THREE.Vector3();
  fov = 40;
  roll = 0;
  /** Handheld sway, 1 is a steady pair of hands. */
  hand = 1;
  /** Hard shaking, 0..1. */
  shake = 0;
  /** Picture. */
  lids = 0;
  white = 0;
  dark = 0;
  punch = 0;
  blur = 0;
  fever = 0;
  warp = 0;
  /** 0..1, the world as the Lull tells it: cold and violet. */
  cold = 0;
  /** Road position and speed of the car the set scrolls with. */
  s = 0;
  x = 0;
  speed = 0;

  clear(): void {
    this.fov = 40;
    this.roll = 0;
    this.hand = 1;
    this.shake = this.lids = this.white = this.dark = this.punch = this.blur = this.fever = this.warp = this.cold = 0;
    this.speed = this.x = 0;
  }

  /** Moves the camera from one framing to another. `k` runs from 0 to 1, already eased by the caller if wanted. */
  move(a: Frame, b: Frame, k: number): void {
    const f = (i: 0 | 1, j: 0 | 1 | 2): number => lerp(a[i][j], b[i][j], k);
    this.pos.set(f(0, 0), f(0, 1), f(0, 2));
    this.look.set(f(1, 0), f(1, 1), f(1, 2));
    this.fov = lerp(a[2] ?? 40, b[2] ?? a[2] ?? 40, k);
    this.roll = lerp(a[3] ?? 0, b[3] ?? a[3] ?? 0, k);
  }

  hold(a: Frame): void {
    this.move(a, a, 0);
  }
}
