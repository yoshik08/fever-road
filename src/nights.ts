/**
 * The story as a route. Five nights, each a string the Lull holds him by. A night is six dreams, one after the other,
 * and somebody waiting at the end. Win, and the string is cut: a part of him wakes, and it is his to use from then on.
 */
export interface Stop {
  id: string;
  /** Side effects laid over the dream. */
  mods?: readonly string[];
  /** The one morning of the story that is not one comes before this dream. */
  wake?: boolean;
}

export type PowerId = 'hands' | 'ears' | 'voice' | 'eyes';

export interface Night {
  n: number;
  /** What the Lull holds. */
  part: PowerId | 'heart';
  title: string;
  /** One line under the title. */
  line: string;
  stops: readonly Stop[];
  boss: string;
  /** What the boss says first. */
  taunt: string;
  /** What waking this part gives him. `{slip}` becomes the player's own key. */
  gift: { name: string; text: string } | null;
}

export const NIGHTS: readonly Night[] = [
  {
    n: 1, part: 'hands', title: 'The Hands', line: 'They have been at ten to two since Tuesday.',
    stops: [{ id: 'cereal' }, { id: 'fort' }, { id: 'suburb' }, { id: 'parlour' }, { id: 'knit' }, { id: 'lava' }],
    boss: 'bosssheep', taunt: 'Count them. Go on. Nobody ever gets to the end.',
    gift: { name: 'Slip', text: 'Your hands are yours again. {slip} slips you sideways, straight through whatever is in the way.' },
  },
  {
    n: 2, part: 'ears', title: 'The Ears', line: 'Somebody is talking. You only get the music of it.',
    stops: [{ id: 'piano' }, { id: 'train' }, { id: 'fair' }, { id: 'choir' }, { id: 'theatre' }, { id: 'channel' }],
    boss: 'bossalarm', taunt: 'That noise is not for you. Stay where it is quiet.',
    gift: { name: 'Listening', text: 'You can hear her now. Lights come to you by themselves, and she calls you to the window.' },
  },
  {
    n: 3, part: 'voice', title: 'The Voice', line: 'You know the word. It will not come out.',
    stops: [{ id: 'iris' }, { id: 'loading' }, { id: 'library', mods: ['wings'] }, { id: 'office' }, { id: 'opart', wake: true }, { id: 'bones' }],
    boss: 'bossexam', taunt: 'Say something. No? I did not think so.',
    gift: { name: 'Shout', text: 'You have your voice back. When you crash, you shout, and the road ahead clears.' },
  },
  {
    n: 4, part: 'eyes', title: 'The Eyes', line: 'It is very bright behind the lids.',
    stops: [{ id: 'jelly' }, { id: 'kites' }, { id: 'eyelids' }, { id: 'stars' }, { id: 'lantern' }, { id: 'magiceye' }],
    boss: 'bossmoon', taunt: 'It is night. Look up. It is always going to be night.',
    gift: { name: 'Fourth eye', text: 'Your eyes can open. There is a fourth one now: one more mistake before you go under.' },
  },
  {
    n: 5, part: 'heart', title: 'The Year', line: 'The last string is the one you tied yourself.',
    stops: [{ id: 'clocks', mods: ['late'] }, { id: 'ice' }, { id: 'powercut' }, { id: 'gears', mods: ['wings'] }, { id: 'fall' }, { id: 'horizon' }],
    boss: 'bosslull', taunt: 'She has stopped waiting. I would know. I am the one who waited.',
    gift: null,
  },
];
export const LAST = NIGHTS.length;

/** Dreams in one night, boss included. */
export const LENGTH = (NIGHTS[0] as Night).stops.length + 1;

/** How hard a stop is, on the scale the endless dream counts its flips in. */
export const levelOf = (night: number, stop: number): number => (night - 1) * 3 + stop + 1;

export interface Powers {
  slip: boolean;
  magnet: boolean;
  shout: boolean;
  eye: boolean;
}
export const NO_POWERS: Powers = { slip: false, magnet: false, shout: false, eye: false };
/** What he has after this many nights. */
export const powersAfter = (nights: number): Powers => ({ slip: nights >= 1, magnet: nights >= 2, shout: nights >= 3, eye: nights >= 4 });

/** Share of the whole story that lies behind him, 0..1. */
export const awake = (nights: number, stop: number): number => Math.min(1, (nights * LENGTH + stop) / (LAST * LENGTH));

export type Rank = 'S' | 'A' | 'B' | 'C' | 'D';
/** Judged by what a good drive looks like: staying up, chains, windows. */
export function rankOf(unders: number, windows: number, of: number, chain: number): Rank {
  const points = Math.max(0, 5 - unders * 1.5) + (windows / Math.max(1, of)) * 3 + Math.min(1, chain / 25) * 2;
  return points >= 9 ? 'S' : points >= 7 ? 'A' : points >= 5 ? 'B' : points >= 3 ? 'C' : 'D';
}
export const RANK_LINE: Record<Rank, string> = {
  S: 'You were hardly asleep at all.', A: 'It could not keep a grip on you.', B: 'You are getting lighter.', C: 'It held on. So did you.', D: 'You got there. That is the whole trick.',
};
