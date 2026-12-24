import type { QualityId } from './quality';

export const avgTail = (list: number[], share: number): number => {
  const s = [...list].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.floor(s.length * share))] ?? 16;
};

/** Graphics inside the processor, phones, old laptops, and no graphics card at all. */
const WEAK = /\b(u?hd graphics|iris|intel(?!.*\barc\b)|mali(?!-g(7[1-9]\d|[89]\d\d))|adreno(?! ?(\(tm\))? ?[78]\d\d)|powervr|videocore|swiftshader|llvmpipe|basic render|radeon(\(tm\))? graphics|vega \d+\b|radeon(\(tm\))? r[2-7]\b|geforce (mx|gt )|geforce [789]\d\dm)/i;

/** The first guess, before a single frame has been drawn. Everything after that is measured. */
export const guessQuality = (card: string): QualityId => (WEAK.test(card) ? 'low' : 'high');

/**
 * What the next launch should start with, after a dream on `now` that cost the card `gpu` milliseconds a frame at `scale`
 * of the resolution. Presets are only ever changed between launches: building one takes seconds, and nobody waits for that. Ultra has to be
 * chosen: it would fit into sixty pictures a second on many cards, but not into the 144 or 165 their screens can show.
 */
export function learnQuality(now: QualityId, gpu: number, scale: number): QualityId {
  if (gpu <= 0) return scale < 0.62 && now !== 'low' ? 'low' : now;
  const full = gpu / (scale * scale);
  if (now === 'ultra') return 'high';
  if (now === 'high') return full > 17 ? 'low' : 'high';
  return full < 3.2 ? 'high' : 'low';
}
