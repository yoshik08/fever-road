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

/** Longest suffix of what was typed that means something: a spell, or the name of a dream. */
export function hear(typed: string): { spell: Spell } | { flip: Flip } | null {
  for (const s of Object.keys(SPELLS) as Spell[]) if (typed.endsWith(s)) return { spell: s };
  for (const f of DREAMS) if (f.id.length > 2 && typed.endsWith(f.id)) return { flip: f };
  if (typed.endsWith('monday')) return { flip: flipById('commute') as Flip };
  return null;
}
