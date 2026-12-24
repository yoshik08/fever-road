import { dailyCode, randomCode, type DreamCode } from './core/rng';
import type { Best, Save } from './core/save';
import { DREAMS, FLIPS, HOME } from './flips';
import { MODS } from './flips/mods';
import { CARS, CAR_IDS, type CarId } from './render/cars';
import { FlipDirector, poolSize } from './sim/director';
import type { Sim } from './sim/sim';

export interface Mood {
  name: string;
  /** UI accent and the grade of the home world. */
  accent: string;
  shadows: number;
  highlights: number;
  tint: number;
  saturation: number;
}

export const MOODS: Record<string, Mood> = {
  fever: { name: 'Fever', accent: '#ff5a2a', shadows: 0x5a4cff, highlights: 0xffb083, tint: 0.32, saturation: 1.16 },
  mint: { name: 'Toothpaste', accent: '#4dffc3', shadows: 0x0a6a8a, highlights: 0xb8ffe0, tint: 0.62, saturation: 1.0 },
  bruise: { name: 'Bruise', accent: '#b07bff', shadows: 0x2a1aff, highlights: 0xff9ae6, tint: 0.6, saturation: 1.2 },
  sodium: { name: 'Sodium Lamp', accent: '#ffb31f', shadows: 0x5a2a00, highlights: 0xffc04a, tint: 0.85, saturation: 0.72 },
  bone: { name: 'Bone', accent: '#f2ead8', shadows: 0x8a94a8, highlights: 0xfff6e4, tint: 0.5, saturation: 0.28 },
  acid: { name: 'Battery Acid', accent: '#d7ff1f', shadows: 0x6a00c8, highlights: 0xd8ff4a, tint: 0.7, saturation: 1.35 },
};

export type Unlock = { kind: 'depth'; depth: number; at: number } | { kind: 'car'; id: CarId; at: number } | { kind: 'mood'; id: string; at: number };

const normals = DREAMS.filter((f) => f.kind === 'normal').length;
export const MAX_DEPTH = Math.max(0, Math.ceil((normals - poolSize(0)) / 3));

/** One ladder for everything. Shards never have to be spent; the dream simply gets larger. */
export const UNLOCKS: readonly Unlock[] = (() => {
  const depths = Array.from({ length: MAX_DEPTH }, (_, i) => ({ kind: 'depth' as const, depth: i + 1 }));
  const cars = CAR_IDS.filter((id) => id !== 'dreamer' && id !== 'goose').map((id) => ({ kind: 'car' as const, id }));
  const moods = Object.keys(MOODS).slice(1).map((id) => ({ kind: 'mood' as const, id }));
  const out: Unlock[] = [];
  let at = 0;
  for (let i = 0; depths.length || cars.length || moods.length; i++) {
    const next = i % 3 === 0 && depths.length ? depths.shift() : i % 5 === 4 && moods.length ? moods.shift() : (cars.shift() ?? depths.shift() ?? moods.shift());
    if (!next) break;
    at += Math.round(3 + i * 0.7);
    out.push({ ...next, at });
  }
  return out;
})();

type Progress = Pick<Save, 'shards' | 'memories'>;
/** There are always at least eight dreams left with a dark window, so the way home is never waiting for shards. */
const byWindows = (s: Progress): number => Math.min(MAX_DEPTH, Math.max(0, Math.ceil((s.memories.length + 8 - poolSize(0)) / 3)));
export const depthOf = (s: Progress): number => UNLOCKS.reduce((d, u) => (u.kind === 'depth' && u.at <= s.shards ? Math.max(d, u.depth) : d), byWindows(s));

/** A new dream, and out of a handful the one that soonest leads past windows that are still dark. */
export function freshCode(s: Save): DreamCode {
  const depth = depthOf(s);
  let best = randomCode(depth);
  let most = -1;
  for (let i = 0; i < 14; i++) {
    const code = i === 0 ? best : randomCode(depth);
    const d = new FlipDirector(code, FLIPS, MODS, HOME);
    let worth = 0;
    for (let k = 1; k < 7; k++) {
      const f = d.at(k).flip;
      if (f.kind === 'normal' && !s.memories.includes(f.id)) worth += 1 / k + 0.4;
    }
    if (worth > most) [best, most] = [code, worth];
  }
  return best;
}
/** The goose is never handed out. Ask for it by name, or dream every dream there is. */
export const hasCar = (s: Save, id: CarId): boolean =>
  id === 'dreamer' || (id === 'goose' && (s.secrets.includes('goose') || DREAMS.every((f) => (s.seen[f.id] ?? 0) > 0))) || UNLOCKS.some((u) => u.kind === 'car' && u.id === id && u.at <= s.shards);
export const hasMood = (s: Save, id: string): boolean => id === 'fever' || UNLOCKS.some((u) => u.kind === 'mood' && u.id === id && u.at <= s.shards);
const news = (s: Progress, u: Unlock): boolean => u.kind !== 'depth' || u.depth > byWindows(s);
export const nextUnlock = (s: Progress): Unlock | undefined => UNLOCKS.find((u) => u.at > s.shards && news(s, u));

/** Everything the shards earned since `before` have opened. */
export const unlockedSince = (s: Progress, before: number): Unlock[] => UNLOCKS.filter((u) => u.at > before && u.at <= s.shards && news(s, u));

export function describe(u: Unlock): string {
  if (u.kind === 'depth') return `Dream depth ${u.depth}: three new dreams`;
  if (u.kind === 'car') return `Car: ${CARS[u.id].name}`;
  return `Colour mood: ${(MOODS[u.id] as Mood).name}`;
}

export interface Result {
  score: number;
  record: boolean;
  daily: boolean;
  dailyRecord: boolean;
  unlocked: Unlock[];
  best: Best;
}

/** Folds a finished run into the save. */
export function bank(save: Save, g: Sim, before = save.shards): Result {
  const st = g.stats;
  const run: Best = { score: Math.floor(g.score), distance: Math.floor(st.distance), flips: st.flips, code: g.code.text };
  save.shards += st.shards;
  save.runs++;
  save.totals.distance += run.distance;
  save.totals.nears += st.nears;
  save.totals.smashes += st.smashes;
  save.totals.bosses += st.bosses;
  save.totals.sheep += st.sheep;
  const record = !save.best || run.score > save.best.score;
  if (record) save.best = run;
  // A drive that began before midnight belongs to the night it began in. The whole code has to be right: at another depth it is another dream.
  const now = new Date();
  const nights = [now, new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1)].map((d) => dailyCode(d).text);
  const daily = g.code.words.startsWith('NIGHT-OF-');
  let dailyRecord = false;
  if (nights.includes(g.code.text)) {
    const old = save.daily[g.code.words];
    dailyRecord = !old || run.score > old.score;
    if (dailyRecord) save.daily[g.code.words] = run;
  }
  return { score: run.score, record, daily, dailyRecord, unlocked: unlockedSince(save, before), best: save.best as Best };
}

// ------------------------------------------------------------------ polaroids

const SHOTS_KEY = 'fever-road-polaroids';

export function loadPolaroids(): Record<string, string> {
  try {
    const v = JSON.parse(localStorage.getItem(SHOTS_KEY) ?? '{}') as unknown;
    return typeof v === 'object' && v !== null ? (v as Record<string, string>) : {};
  } catch {
    return {};
  }
}

/** Small photo of the first time you saw a flip. Encoding happens off the main path. */
export async function snap(look: () => Promise<ImageData>, id: string, album: Record<string, string>): Promise<void> {
  const source = await createImageBitmap(await look());
  const c = new OffscreenCanvas(256, 144);
  const ctx = c.getContext('2d', { willReadFrequently: true });
  if (!ctx) return;
  const a = Math.max(256 / source.width, 144 / source.height);
  const w = source.width * a;
  const h = source.height * a;
  ctx.drawImage(source, (256 - w) / 2, (144 - h) / 2, w, h);
  source.close();
  const blob = await c.convertToBlob({ type: 'image/jpeg', quality: 0.72 });
  const data = await new Promise<string>((ok) => {
    const r = new FileReader();
    r.onload = () => ok(String(r.result));
    r.readAsDataURL(blob);
  });
  album[id] = data;
  try {
    localStorage.setItem(SHOTS_KEY, JSON.stringify(album));
  } catch {
    // Album full. The memory fades, the game goes on.
  }
}
