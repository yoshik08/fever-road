export const DT = 1 / 120;

export type HazardKind = 'block' | 'bar' | 'tower' | 'wall' | 'mover' | 'roller' | 'slam';
export type PickupKind = 'mote' | 'shard' | 'ring' | 'pad' | 'ramp' | 'bounce' | 'door' | 'memory';
export type Kind = HazardKind | PickupKind;

export const HAZARDS: readonly HazardKind[] = ['block', 'bar', 'tower', 'wall', 'mover', 'roller', 'slam'];
export const PICKUPS: readonly PickupKind[] = ['mote', 'shard', 'ring', 'pad', 'ramp', 'bounce', 'door', 'memory'];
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
  /** Flight a ramp or trampoline sends the car on: length along the road, height of the arc, and where across it aims. */
  len: number;
  rise: number;
  aim: number;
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

/** Ramps are six metres long and this high at the lip. */
export const RAMP_HALF = 3;
export const RAMP_TOP = 1.5;

/** Height above the road, `d` metres after the lip of a ramp or the middle of a trampoline. */
export function flight(d: number, len: number, rise: number, from: number): number {
  const u = Math.min(1, Math.max(0, d / len));
  // Anything above the lip, from landing on the ramp out of a jump, is lost early so the rings still line up.
  const over = Math.max(0, from - RAMP_TOP);
  return (from - over) * (1 - u) + over * (1 - u) ** 5 + 4 * rise * u * (1 - u);
}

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
  /** One press of the boost: the how manieth in a row, and how much of a push was left in it, 0..1. */
  /** Would have cost an eye, but somebody was holding on to him. `left` more times. */
  | { type: 'caught'; left: number }
  | { type: 'kick'; n: number; power: number }
  | { type: 'boss'; phase: 'hurt' | 'dead'; hp: number }
  | { type: 'cue'; name: string; x?: number; s?: number; y?: number }
  | { type: 'rings'; count: number; of: number }
  | { type: 'lesson'; step: string; phase: 'start' | 'done' }
  | { type: 'arrived' }
  /** One more link in the chain; `pot` is what it is worth so far. */
  | { type: 'chain'; n: number; pot: number }
  /** The chain ended by itself and was paid out. */
  | { type: 'bank'; n: number; points: number }
  /** A crash took it. */
  | { type: 'broken'; n: number; pot: number }
  | { type: 'slip'; side: number }
  /** Went through something that is usually solid. */
  | { type: 'phase'; s: number; x: number; y: number }
  | { type: 'shout'; count: number }
  /** Pulled under and set back to the start of the same dream. */
  | { type: 'again'; index: number }
  /** The boss of a story night starts with fewer hits, thanks to the windows. */
  | { type: 'weak'; lit: number; off: number }
  /** A story night has been won. */
  | { type: 'dawn' }
  | { type: 'wake' }
  /** An eye opened again after a stretch of clean driving. */
  | { type: 'eye' };

export interface LogEntry {
  tick: number;
  what: string;
}
