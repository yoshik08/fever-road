import type { Game } from '../game';
import type { QualityId } from './quality';

export const avgTail = (list: number[], share: number): number => {
  const s = [...list].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.floor(s.length * share))] ?? 16;
};

const sample = async (game: Game, ms: number): Promise<number[]> => {
  game.trace = [];
  await new Promise((r) => setTimeout(r, ms));
  const t = game.trace ?? [];
  game.trace = null;
  // The first frames after a rebuild still pay for uploads.
  return t.slice(Math.floor(t.length * 0.2));
};

/** Drives for a second on High, then steps to whichever preset holds 60 fps with room to spare. */
export async function pickQuality(game: Game, rebuild: (q: QualityId) => Promise<void>): Promise<QualityId> {
  if (document.hidden) return 'high';
  await rebuild('high');
  // Somebody who is already driving does not want their road rebuilt.
  const busy = (): boolean => !game.attract;
  const high = await sample(game, 1100);
  if (busy()) return 'high';
  if (high.length < 12 || avgTail(high, 0.75) > 19.5) return 'low';
  if (avgTail(high, 0.9) > 12.5) return 'high';
  // Only a display faster than 60 Hz can show that there is headroom left.
  await rebuild('ultra');
  if (busy()) return 'ultra';
  const ultra = await sample(game, 1100);
  return ultra.length > 12 && avgTail(ultra, 0.9) < 12.5 ? 'ultra' : 'high';
}
