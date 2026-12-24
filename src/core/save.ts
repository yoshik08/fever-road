import { cleanBindings, defaultBindings, type Bindings } from './bindings';
import { clamp } from './math';
import { MOODS } from '../meta';
import { LAST, LENGTH } from '../nights';
import { CARS, type CarId } from '../render/cars';
import { QUALITIES, type QualityId } from '../render/quality';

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

const num = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) ? Math.max(0, v) : 0);
const whole = (v: unknown, most: number): boolean => Number.isInteger(v) && (v as number) >= 0 && (v as number) <= most;
const words = (list: unknown[]): string[] => [...new Set(list.filter((v) => typeof v === 'string'))];
const counts = (o: Loose): Record<string, number> => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, num(v)]));
const best = (v: unknown): Best | null => (isObject(v) && num(v['score']) > 0 ? { score: num(v['score']), distance: num(v['distance']), flips: num(v['flips']), code: String(v['code']) } : null);
/** Every entry of a record that `make` can make something of. */
function each<T>(o: Loose, make: (v: unknown) => T | null): Record<string, T> {
  const out: Record<string, T> = {};
  for (const [k, v] of Object.entries(o)) {
    const made = make(v);
    if (made !== null) out[k] = made;
  }
  return out;
}

/**
 * The places that are empty in a fresh save, and everything that is a choice out of a list. A save that was edited, cut off or
 * written by another version may lose what makes no sense in it, but it must never keep anybody out of the game.
 */
function tidy(s: Save): Save {
  const o = s.settings;
  if (!Object.hasOwn(QUALITIES, o.quality)) o.quality = 'auto';
  if (!Object.hasOwn(CARS, o.costume)) o.costume = 'dream';
  if (!Object.hasOwn(MOODS, o.mood)) o.mood = 'fever';
  if (!['soft', 'normal', 'sharp'].includes(o.steering)) o.steering = 'normal';
  o.music = clamp(o.music, 0, 1);
  o.sfx = clamp(o.sfx, 0, 1);
  if (!whole(o.fps, 999)) o.fps = 0;
  o.controls = cleanBindings(o.controls);
  if (typeof s.autoQuality !== 'string' || !Object.hasOwn(QUALITIES, s.autoQuality)) s.autoQuality = null;
  // Until 2026-12-24 the game moved strong cards up to Ultra by itself.
  if (s.autoQuality === 'ultra') s.autoQuality = 'high';
  if (!whole(s.nights, LAST)) s.nights = 0;
  const c = s.checkpoint;
  s.checkpoint = isObject(c) && whole(c.night, LAST) && whole(c.stop, LENGTH - 1) ? { night: c.night, stop: c.stop, score: num(c.score), unders: num(c.unders), seconds: num(c.seconds) } : null;
  s.results = each(s.results, (r) => (isObject(r) && typeof r['rank'] === 'string' ? { rank: r['rank'], score: num(r['score']), unders: num(r['unders']), seconds: num(r['seconds']), windows: num(r['windows']) } : null));
  s.best = best(s.best);
  s.daily = each(s.daily, best);
  for (const k of ['seen', 'mods', 'totals'] as const) Object.assign(s, { [k]: counts(s[k]) });
  for (const k of ['secrets', 'memories', 'shelf'] as const) s[k] = words(s[k]);
  for (const k of ['shards', 'runs', 'home'] as const) s[k] = num(s[k]);
  return s;
}

function read(): Save {
  try {
    let raw = JSON.parse(localStorage.getItem(KEY) ?? 'null') as unknown;
    if (!isObject(raw)) return freshSave();
    // Without a number that makes sense it is taken for one of today. The steps up only clear what an old save cannot have.
    const v = raw['version'];
    for (let n = whole(v, SAVE_VERSION) && v !== 0 ? (v as number) : SAVE_VERSION; n < SAVE_VERSION; n++) raw = MIGRATIONS[n]!(raw as Loose);
    return tidy({ ...merge(freshSave(), raw), version: SAVE_VERSION });
  } catch {
    return freshSave();
  }
}

export function loadSave(): Save {
  const s = read();
  // Two tabs, one sleeper. What the other one writes down holds here too, or the older of the two would write over it some day.
  addEventListener('storage', (e) => {
    if (e.key !== KEY && e.key !== null) return;
    const { settings, ...rest } = read();
    // An open settings screen holds on to this very object.
    Object.assign(s, rest);
    Object.assign(s.settings, settings);
  });
  return s;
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
  // Only the last 14 nights are worth remembering.
  const nights = Object.keys(s.daily).sort();
  while (nights.length > 14) delete s.daily[nights.shift() as string];
  const text = JSON.stringify(s);
  try {
    // Some sites give all their games one storage between them. When it is full, first the ghost goes and then the pictures, but never a night.
    for (const spare of ['ghost', 'polaroids']) {
      try {
        localStorage.setItem(KEY, text);
        return;
      } catch {
        localStorage.removeItem(`${KEY}-${spare}`);
      }
    }
    localStorage.setItem(KEY, text);
  } catch {
    // Private windows may refuse; the dream simply stays forgotten.
  }
}
