import type { QualityId } from '../render/quality';
import type { CarId } from '../render/cars';

const KEY = 'fever-road';
export const SAVE_VERSION = 2;

export interface Settings {
  quality: QualityId | 'auto';
  calm: boolean;
  music: number;
  sfx: number;
  shake: number;
  captions: boolean;
  costume: CarId | 'dream';
  mood: string;
}

export interface Best {
  score: number;
  distance: number;
  flips: number;
  code: string;
}

export interface Save {
  version: number;
  noticed: boolean;
  autoQuality: QualityId | null;
  settings: Settings;
  shards: number;
  runs: number;
  best: Best | null;
  daily: Record<string, Best>;
  /** Flip id to times seen. */
  seen: Record<string, number>;
  mods: Record<string, number>;
  secrets: string[];
  totals: { distance: number; nears: number; smashes: number; bosses: number; sheep: number };
}

export function freshSave(): Save {
  return {
    version: SAVE_VERSION,
    noticed: false,
    autoQuality: null,
    settings: { quality: 'auto', calm: false, music: 0.8, sfx: 0.9, shake: 1, captions: true, costume: 'dream', mood: 'fever' },
    shards: 0,
    runs: 0,
    best: null,
    daily: {},
    seen: {},
    mods: {},
    secrets: [],
    totals: { distance: 0, nears: 0, smashes: 0, bosses: 0, sheep: 0 },
  };
}

type Loose = Record<string, unknown>;
const isObject = (v: unknown): v is Loose => typeof v === 'object' && v !== null && !Array.isArray(v);

/** Step-by-step upgrades. Entry n turns version n into n + 1. */
const MIGRATIONS: Record<number, (s: Loose) => Loose> = {
  1: (s) => ({ ...s, mods: {}, secrets: [], version: 2 }),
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

export function storeSave(s: Save): void {
  try {
    // Only the last 14 nights are worth remembering.
    const nights = Object.keys(s.daily).sort();
    while (nights.length > 14) delete s.daily[nights.shift() as string];
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    // Private windows may refuse; the dream simply stays forgotten.
  }
}
