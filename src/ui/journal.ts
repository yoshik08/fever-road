import { CARS, type CarId } from '../render/cars';
import type { RunStats } from '../sim/sim';

/** What each flip becomes by the time you are at breakfast. */
const DID: Record<string, string> = {
  jelly: 'bounced on jellyfish in space', iris: 'was looked at, thoroughly', canyon: 'drove on the ceiling and it was fine', piano: 'ran over a piano, musically',
  cereal: 'was very small in some milk', drowned: 'commuted through a city full of sea', wax: 'melted, politely', origami: 'got folded into a landscape',
  clocks: 'was early for the past', storm: 'watched the sea rain upwards', market: 'could not find the eggs in a shop with no end', parlour: 'shocked a living room',
  office: 'was stamped REJECTED by the ceiling', molar: 'drove along a tongue', pulse: 'was inside somebody who had swallowed a fork', knit: 'drove on a scarf my grandmother was still making',
  pinball: 'was a ball, professionally', library: 'was read aloud', fungus: 'jumped on mushrooms the size of guilt', suburb: 'waved at neighbours who were overhead',
  voxel: 'ran out of memory', ink: 'overtook the artist', balloons: 'borrowed some height', gears: 'was late inside a watch', ice: 'skated over something with eyes',
  theatre: 'got a standing ovation from gloves', lava: 'surfed a carpet from 1974', powercut: 'was watched in the dark by everyone', fall: 'drove down a building',
  train: 'lost my train of thought, and was on it', circuit: 'migrated with the capacitors', choir: 'interrupted a very old song', tide: 'surfed four in the afternoon with a dog',
  hen: 'was involved in an egg situation', channel: 'was on every channel', globe: 'lived in a souvenir and got shaken', horizon: 'parked too close to a black hole',
  fort: 'defended a blanket fort from the floor', fair: 'rode a roller coaster nobody had switched off', bones: 'was chased through a museum by the exhibit', stars: 'drove along my own bedroom ceiling',
  lantern: 'followed a dragon into next year', kites: 'was flown, briefly, by a kite',
  opart: 'leaned on some wallpaper and it leaned back', eyelids: 'drove along the inside of my own eyelids', loading: 'waited for the sea to load, from the top down', magiceye: 'saw a door in the sky where everybody else saw a boat',
  bossalarm: 'fought my alarm clock', bossmoon: 'headbutted the moon', bossexam: 'sat an exam in no trousers', bosssheep: 'counted sheep by hitting them',
  bosslull: 'had a disagreement with the quiet',
  commute: 'drove to work, which was the frightening part', backstage: 'saw the bit where they keep the sky',
};

const LINK = ['Then I', 'After that I', 'Somehow I', 'Next I', 'And then I'];
const END = ['I would like to go back.', 'My knees hurt.', 'I have told nobody.', 'There was a smell of toast.', 'You were there, but you were a lamp.', 'I still have the receipt.', 'It felt like a Tuesday.'];

/** Two or three sentences, the same ones for the same night. */
export function journal(s: RunStats, car: CarId, fever: number, seed: number): string {
  const seen = s.seen.filter((id) => DID[id]);
  const pick = <T,>(list: readonly T[], k: number): T => list[(seed + k * 7919) % list.length] as T;
  const was = CARS[car].name.replace(/^The /, '').toLowerCase();
  const an = /^[aeiou]/.test(was) ? 'an' : 'a';
  if (seen.length === 0) return `I lay down on a very large bed and drove off the edge of it as ${an} ${was}. ${pick(END, 1)}`;
  const chosen = seen.length <= 3 ? seen : [seen[0], seen[1 + (seed % (seen.length - 2))], seen[seen.length - 1]];
  const lines = chosen.map((id, i) => (i === 0 ? `I ${DID[id as string]}.` : `${pick(LINK, i)} ${DID[id as string]}.`));
  const rest = seen.length - chosen.length;
  if (rest > 0) lines.splice(2, 0, `(${rest} more ${rest === 1 ? 'thing' : 'things'} happened here.)`);
  const wild = s.sheep > 0 ? ` I counted ${s.sheep} sheep.` : s.nears > 25 ? ` I nearly hit ${s.nears} things and they all waved.` : '';
  return `${lines.join(' ')}${wild} I woke at ${fever.toFixed(1)} degrees, as ${an} ${was}. ${pick(END, 2)}`;
}
