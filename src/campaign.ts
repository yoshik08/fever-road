import { makeCode, type DreamCode } from './core/rng';
import type { Save } from './core/save';
import { flipById } from './flips';
import { modById } from './flips/mods';
import type { Flip, Modifier } from './flips/types';
import { LAST, levelOf, NIGHTS, powersAfter, type Night } from './nights';
import type { Route } from './sim/director';
import type { Terms } from './sim/sim';

export const nightOf = (n: number): Night => NIGHTS[Math.min(LAST, Math.max(1, n)) - 1] as Night;

/** All dreams of a night in order, the boss last. */
export const dreamsOf = (n: Night): Flip[] => [...n.stops.map((s) => s.id), n.boss].map((id) => flipById(id)).filter((f): f is Flip => f !== undefined);

const WORDS = ['FIRST', 'SECOND', 'THIRD', 'FOURTH', 'FIFTH'];

/** Everything a run of the story needs, from any dream of any night. The road of a dream is the same every time. */
export function nightRun(save: Save, n: number, stop: number): { code: DreamCode; terms: Terms } {
  const night = nightOf(n);
  const all = [...night.stops, { id: night.boss }];
  const stops = all.slice(stop).map((s, i) => ({
    flip: flipById(s.id) as Flip, mods: ('mods' in s ? (s.mods ?? []) : []).map((id) => modById(id)).filter((m): m is Modifier => m !== undefined), level: levelOf(n, stop + i),
    wake: 'wake' in s && s.wake === true,
  }));
  const route: Route = { stops, lead: stop === 0 ? 11 : 5, offset: stop, dreams: night.stops.map((s) => s.id) };
  const at = save.checkpoint?.night === n && save.checkpoint.stop === stop ? save.checkpoint : null;
  return {
    code: makeCode(`${WORDS[n - 1]}-NIGHT`, 99),
    // A night that is driven again is driven with everything he has by now.
    terms: { route, powers: powersAfter(Math.max(n - 1, save.nights)), known: save.memories, score: at?.score ?? 0, unders: at?.unders ?? 0, seconds: at?.seconds ?? 0 },
  };
}

/** Where "Fall asleep" goes on. */
export const next = (save: Save): { night: number; stop: number } => {
  const n = Math.min(LAST, save.nights + 1);
  return save.checkpoint && save.checkpoint.night === n ? { night: n, stop: save.checkpoint.stop } : { night: n, stop: 0 };
};
