import { DREAMS, flipById } from './flips';
import type { Flip } from './flips/types';

/** Words that do something when typed on the title screen. */
export type Spell = 'lucid' | 'goose' | 'mirror' | 'tiny' | 'giant' | 'feverish' | 'insomnia';

export const SPELLS: Record<Spell, string> = {
  lucid: 'You know you are dreaming. Nothing can wake you. Nothing counts, either.',
  goose: 'There will be geese.',
  mirror: 'Everything is the other way round, including you.',
  tiny: 'You feel smaller than usual.',
  giant: 'You had a big dinner.',
  feverish: 'You go to bed at 41.5 degrees.',
  insomnia: 'No home, no warm-up. Straight in.',
};

const WORDS: readonly string[] = [...Object.keys(SPELLS), ...DREAMS.map((f) => f.id), 'monday'];

/** The word at the end of what was typed: a spell, or the name of a dream. */
export function hear(typed: string): { spell: Spell } | { flip: Flip } | null {
  const word = WORDS.find((w) => typed.endsWith(w));
  if (!word) return null;
  // "magice" ends in ice, but may be on its way to the magic eye.
  for (const w of WORDS) for (let n = word.length + 1; n < w.length; n++) if (typed.endsWith(w.slice(0, n))) return null;
  return word in SPELLS ? { spell: word as Spell } : { flip: flipById(word === 'monday' ? 'commute' : word) as Flip };
}
