export const DT = 1 / 120;

export type HazardKind = 'block' | 'bar' | 'tower' | 'wall' | 'mover' | 'roller' | 'slam';
export type PickupKind = 'mote' | 'shard' | 'ring' | 'pad' | 'ramp' | 'bounce' | 'door';
export type Kind = HazardKind | PickupKind;

export const HAZARDS: readonly HazardKind[] = ['block', 'bar', 'tower', 'wall', 'mover', 'roller', 'slam'];
export const PICKUPS: readonly PickupKind[] = ['mote', 'shard', 'ring', 'pad', 'ramp', 'bounce', 'door'];
export const KINDS: readonly Kind[] = [...HAZARDS, ...PICKUPS];
const HAZARD_SET = new Set<Kind>(HAZARDS);
export const isHazard = (k: Kind): k is HazardKind => HAZARD_SET.has(k);

/** Anything on the road. `w` and `d` are half extents, `h` is full height above `y`. */
export interface Entity {
  id: number;
  kind: Kind;
  s: number;
  x: number;
  y: number;
  w: number;
  h: number;
  d: number;
  /** Rest position, for things that move around it. */
  x0: number;
  y0: number;
  amp: number;
  freq: number;
  phase: number;
  /** Metres per second along the road, for things that roll towards the car. */
  vs: number;
  /** 0..1 constant for shape variation. */
  seed: number;
  /** Lane, note or other per-flip tag. */
  tag: number;
  born: number;
  /** Simulation time of the hit or pickup, or -1. */
  hit: number;
  passed: boolean;
}

/** A missing piece of road. Only |x - x0| < w stays solid between s0 and s1. */
export interface Hole {
  s0: number;
  s1: number;
  x: number;
  w: number;
}

export interface Physics {
  gravity: number;
  jump: number;
  /** Peak sideways speed. */
  steer: number;
  /** How quickly the sideways speed answers the wheel. */
  grip: number;
  /** Grip multiplier while airborne. */
  air: number;
  speed: number;
  boost: number;
  /** 0..1 of vertical speed kept when landing. */
  bounce: number;
  /** Gravity multiplier while jump is held and the car is falling. */
  glide: number;
  /** Extra jumps in the air. */
  airJumps: number;
}

export const BASE_PHYSICS: Physics = {
  gravity: 44,
  jump: 16.5,
  steer: 23,
  grip: 9,
  air: 0.55,
  speed: 1,
  boost: 1.5,
  bounce: 0,
  glide: 1,
  airJumps: 0,
};

export type ModKind = 'physics' | 'palette' | 'camera' | 'effects';

export type SimEvent =
  | { type: 'jump'; air: boolean }
  | { type: 'land'; force: number; air: number }
  | { type: 'near'; s: number; x: number; y: number; side: number; over: boolean }
  | { type: 'crash'; s: number; x: number; y: number; kind: Kind; fatal: boolean }
  | { type: 'smash'; s: number; x: number; y: number; kind: Kind }
  | { type: 'fall'; fatal: boolean }
  | { type: 'pickup'; kind: PickupKind; s: number; x: number; y: number; tag: number }
  | { type: 'flip'; index: number }
  | { type: 'door' }
  | { type: 'rail'; side: number }
  | { type: 'delirium'; on: boolean }
  | { type: 'challenge'; phase: 'start' | 'won' | 'lost'; id: string }
  | { type: 'note'; lane: number }
  | { type: 'boost'; on: boolean }
  | { type: 'boss'; phase: 'hurt' | 'dead'; hp: number }
  | { type: 'cue'; name: string; x?: number; s?: number; y?: number }
  | { type: 'wake' };

export interface LogEntry {
  tick: number;
  what: string;
}
