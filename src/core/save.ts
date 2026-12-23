import { defaultBindings, type Bindings } from './bindings';
import type { QualityId } from '../render/quality';
import type { CarId } from '../render/cars';

const KEY = 'fever-road';
export const SAVE_VERSION = 4;

export interface Settings {
  quality: QualityId | 'auto';
  calm: boolean;
  music: number;
  sfx: number;
  captions: boolean;
  costume: CarId | 'dream';
  mood: string;
  steering: 'soft' | 'normal' | 'sharp';
  rumble: boolean;
  /** Phones: lean to steer. Otherwise the thumbs do it. */
  tilt: boolean;
  /** Has been told how to hold it. */
  held: boolean;
  /** Pictures a second at most, 0 for as many as the screen shows. */
  fps: number;
  controls: Bindings;
}

export interface Best {
  score: number;
  distance: number;
  flips: number;
  code: string;
}

/** A night that has been driven to its end. */
export interface NightResult {
  score: number;
  rank: string;
  /** Times pulled under. */
  unders: number;
  seconds: number;
  windows: number;
}

/** Where the story will go on: the dream it stopped in, and what had been earned before it. */
export interface Checkpoint {
  night: number;
  stop: number;
  score: number;
  unders: number;
  seconds: number;
}

export interface Save {
  version: number;
  /** The opening film has been seen or skipped. */
  opened: boolean;
  /** Nights finished, 0 to 5. */
  nights: number;
  checkpoint: Checkpoint | null;
  /** Best result per night, by number from 1. */
  results: Record<string, NightResult>;
  noticed: boolean;
  /** What the automatic preset has settled on, and whether that was measured. A guess is made anew at every launch. */
  autoQuality: QualityId | null;
  measured: boolean;
  settings: Settings;
  shards: number;
  runs: number;
  best: Best | null;
  daily: Record<string, Best>;
  /** Flip id to times seen. */
  seen: Record<string, number>;
  mods: Record<string, number>;
  secrets: string[];
  /** Flips whose lit window has been reached. The point of it all. */
  memories: string[];
  /** What stands on the shelf in the bedroom, by car, in the order it came. */
  shelf: string[];
  /** Things said at the bedside that have been heard, by number of memories. */
  heard: number[];
  /** The first drive has been taken or skipped. */
  taught: boolean;
  /** Times the car has been parked. */
  home: number;
  totals: { distance: number; nears: number; smashes: number; bosses: number; sheep: number };
}

export function freshSave(): Save {
  return {
    version: SAVE_VERSION,
    opened: false,
    nights: 0,
    checkpoint: null,
    results: {},
    noticed: false,
    autoQuality: null,
    measured: false,
    settings: { quality: 'auto', calm: false, music: 0.8, sfx: 0.9, captions: true, costume: 'dream', mood: 'fever', steering: 'normal', rumble: true, tilt: true, held: false, fps: 0, controls: defaultBindings() },
    shards: 0,
    runs: 0,
    best: null,
    daily: {},
    seen: {},
    mods: {},
    secrets: [],
    memories: [],
    shelf: [],
    heard: [],
    taught: false,
    home: 0,
    totals: { distance: 0, nears: 0, smashes: 0, bosses: 0, sheep: 0 },
  };
}

type Loose = Record<string, unknown>;
const isObject = (v: unknown): v is Loose => typeof v === 'object' && v !== null && !Array.isArray(v);

/** Step-by-step upgrades. Entry n turns version n into n + 1. */
const MIGRATIONS: Record<number, (s: Loose) => Loose> = {
  1: (s) => ({ ...s, mods: {}, secrets: [], version: 2 }),
  2: (s) => ({ ...s, memories: [], heard: [], taught: false, home: 0, version: 3 }),
  // The story became five nights with an opening. Windows, shards and records stay; the nights begin at the first.
  3: (s) => ({ ...s, opened: false, nights: 0, checkpoint: null, results: {}, version: 4 }),
};

/** Keeps the shape of `base`, taking over only values of the right type. */
function merge<T>(base: T, raw: unknown): T {
  if (!isObject(base) || !isObject(raw)) return base;
  const out: Loose = { ...base };
  const open = Object.keys(base).length === 0;
  for (const k of Object.keys(open ? raw : base)) {
    const b = (base as Loose)[k];
    const v = raw[k];
    if (v === undefined) continue;
    if (open || b === null) out[k] = v;
    else if (isObject(b)) out[k] = merge(b, v);
    else if (Array.isArray(b)) out[k] = Array.isArray(v) ? v : b;
    else if (typeof v === typeof b && (typeof v !== 'number' || Number.isFinite(v))) out[k] = v;
  }
  return out as T;
}

export function loadSave(): Save {
  try {
    const text = localStorage.getItem(KEY);
    if (!text) return freshSave();
    let raw = JSON.parse(text) as unknown;
    if (!isObject(raw)) return freshSave();
    let version = typeof raw['version'] === 'number' ? raw['version'] : 1;
    while (version < SAVE_VERSION) {
      const up = MIGRATIONS[version];
      if (!up) return freshSave();
      raw = up(raw as Loose);
      version++;
    }
    const s = merge(freshSave(), raw);
    s.version = SAVE_VERSION;
    return s;
  } catch {
    return freshSave();
  }
}

let forgotten = false;

/** Save, ghost and pictures: everything the game has ever kept. Nothing is written again until the page is loaded anew. */
export function forgetAll(): void {
  forgotten = true;
  try {
    for (const k of Object.keys(localStorage)) if (k === KEY || k.startsWith(`${KEY}-`)) localStorage.removeItem(k);
  } catch {
    // There was nothing to forget.
  }
}

export function storeSave(s: Save): void {
  if (forgotten) return;
  try {
    // Only the last 14 nights are worth remembering.
    const nights = Object.keys(s.daily).sort();
    while (nights.length > 14) delete s.daily[nights.shift() as string];
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    // Private windows may refuse; the dream simply stays forgotten.
  }
}
