import type { Entity, Kind, ModKind, Physics } from '../sim/types';
import type { Sim } from '../sim/sim';
import type { World } from '../render/world';
import type { CarId } from '../render/cars';

export type Hex = number;
export type Vec3 = [number, number, number];

/** Angles in radians, lengths in metres. */
export interface PathShape {
  yaw: number;
  yawLen: number;
  pitch: number;
  pitchLen: number;
  /** How strongly turns lean. */
  bank: number;
  /** Constant slope, for falling flips. */
  slope?: number;
  /** Constant bend, for ring worlds. */
  curve?: number;
  /** Set pieces per kilometre. */
  features?: Partial<Record<'loop' | 'corkscrew' | 'drop', number>>;
}

export interface RoadSpec {
  halfWidth: number;
  /** rail: bounce off. void: fall off. soft: slow shoulder. wrap: no edge at all. */
  edge: 'rail' | 'void' | 'soft' | 'wrap';
  /** 1 / radius of the cross-section. Positive bends the edges up around the car. */
  curl?: number;
  thickness?: number;
  shape: PathShape;
  /** Ground height, once for the simulation and once for the GPU. Both must agree. */
  height?: { js: (x: number, s: number, t: number) => number; glsl: string };
  /** Extra rule for where the road exists. The surface must discard the same places. */
  solid?: (x: number, s: number, t: number) => boolean;
  /** GLSL body with `inout Surf o`. */
  surface: string;
  /** Extra GLSL functions for the surface. */
  lib?: string;
  /** Film sets without a road. */
  none?: boolean;
  /** How much of what stands on the road is seen in it, 0 to 1. `rough` in the surface decides how sharp it is and how much light comes back. */
  mirror?: number;
}

export interface Palette {
  /** Direction towards the key light. */
  sunDir: Vec3;
  sun: Hex;
  sunPower?: number;
  ambient?: number;
  /** How dark the sun's shadows are, 0 to 1. 0 switches them off, for places without a sun. */
  shade?: number;
  fog: Hex;
  /** 0 = fog takes the colour of the sky behind it, 1 = pure fog colour. */
  fogTint?: number;
  /** Distance in metres at which things are about two thirds fog. */
  fogFar: number;
  /** Signal colour of everything that hurts. Must stand out from the road. */
  hazard: Hex;
  edge: Hex;
  accent: Hex;
  road: Hex;
}

/** Everything the merged post shader can do. All multipliers default to a neutral value. */
export interface Look {
  exposure: number;
  contrast: number;
  saturation: number;
  shadows: Hex;
  highlights: Hex;
  tint: number;
  bloom: number;
  aberration: number;
  vignette: number;
  grain: number;
  rays: number;
  /** Screen warps. */
  wave: number;
  melt: number;
  fisheye: number;
  kaleido: number;
  pixel: number;
  mirror: number;
  glitch: number;
  /** Stylisation. */
  ink: number;
  halftone: number;
  thermal: number;
  negative: number;
  poster: number;
  mono: number;
  scan: number;
  /** Rear-view mirror that still shows the previous dream. */
  rear: number;
}

export type InstrumentId = 'pad' | 'choir' | 'glass' | 'pluck' | 'keys' | 'bell' | 'saw' | 'square' | 'organ' | 'brass' | 'acid' | 'sub' | 'fm' | 'reed' | 'music-box';
export type ScaleId =
  | 'minor' | 'major' | 'dorian' | 'phrygian' | 'lydian' | 'mixolydian' | 'locrian' | 'harmonic' | 'whole' | 'pentatonic' | 'blues' | 'hirajoshi' | 'octatonic';

export interface MusicSpec {
  bpm: number;
  /** MIDI note of the root. */
  root: number;
  scale: ScaleId;
  pad: InstrumentId;
  bass: InstrumentId;
  lead: InstrumentId;
  arp?: InstrumentId;
  drums: 'none' | 'four' | 'break' | 'half' | 'waltz' | 'march' | 'trap' | 'heart' | 'clock' | 'shuffle' | 'taiko' | 'industrial';
  /** 0..1 how busy the melody is. */
  density?: number;
  swing?: number;
  /** Low-pass on the whole mix in Hz. */
  tone?: number;
  reverb?: number;
  /** Progression as scale degrees, one per bar. */
  chords?: number[];
}

export type PatternId =
  | 'single' | 'pair' | 'gate' | 'hurdle' | 'slalom' | 'movers' | 'rollers' | 'ramp' | 'motes' | 'pads' | 'gap' | 'bridge' | 'slams' | 'wall' | 'trampolines';

export interface SpawnSpec {
  weights?: Partial<Record<PatternId, number>>;
  /** Multiplies the time between rows. */
  spacing?: number;
  /** Runs instead of the pattern table. Returns metres until the next row. */
  custom?: (g: Sim, s: number) => number;
}

export type FlipKind = 'home' | 'normal' | 'boss' | 'secret' | 'finale' | 'scene';

/** One dream. `build` queues GPU work, `enter/update/exit` animate it, `start/tick/hazard` are gameplay. */
export interface Flip {
  id: string;
  name: string;
  tagline: string;
  /** One-line rule shown in the codex. */
  twist: string;
  kind: FlipKind;
  /** Belongs to the story and never turns up in an endless dream. */
  story?: boolean;
  /** Unlock order. Lower appears earlier. */
  order: number;
  duration: [number, number];
  car: CarId;
  palette: Palette;
  /** GLSL body of `vec3 sky(vec3 d)`; must return linear HDR colour. */
  sky: string;
  skyLib?: string;
  road: RoadSpec;
  physics: Partial<Physics>;
  music: MusicSpec;
  spawn: SpawnSpec;
  look: Partial<Look>;
  /** Modifier ids this flip must never be stacked with. */
  bans?: string[];
  captions?: string[];
  /** Obstacles fling the car instead of hurting it. */
  bumpers?: boolean;

  build(w: World): void;
  enter(w: World): void;
  update(w: World, dt: number): void;
  exit(w: World): void;

  start?(g: Sim): void;
  tick?(g: Sim, dt: number): void;
  hazard?(e: Entity, g: Sim): void;
  /** Something was picked up. */
  pickup?(e: Entity, g: Sim): void;
  /** Something was bounced off, in flips with `bumpers`. */
  bumped?(e: Entity, g: Sim): void;
  /** Moves the lit window to a place that exists, on roads with gaps of their own. */
  windowAt?(s: number): number;
}

type FlipInput = Omit<Flip, 'kind' | 'duration' | 'physics' | 'spawn' | 'look' | 'enter' | 'update' | 'exit'> &
  Partial<Pick<Flip, 'kind' | 'duration' | 'physics' | 'spawn' | 'look' | 'enter' | 'update' | 'exit'>>;

const nothing = (): void => {};

export function defineFlip(def: FlipInput): Flip {
  return {
    kind: 'normal',
    duration: [22, 36],
    physics: {},
    spawn: {},
    look: {},
    enter: nothing,
    update: nothing,
    exit: nothing,
    ...def,
  };
}

export interface CameraTweak {
  roll?: (t: number) => number;
  height?: number;
  distance?: number;
  fov?: number;
  pitch?: number;
  sway?: number;
}

export interface Modifier {
  id: string;
  name: string;
  line: string;
  kind: ModKind;
  physics?: (p: Physics) => void;
  look?: Partial<Look>;
  camera?: CameraTweak;
  /** Visual scale of the car mesh. */
  carScale?: number;
  /** Uses previous frames for trails, 0..1. */
  echo?: number;
  tick?: (g: Sim, dt: number) => void;
}

export type SkinKind = Kind;
