import type { Save } from './core/save';
import type { CarId } from './render/cars';
import type { SimEvent } from './sim/types';

/**
 * The shelf. While he sleeps, Wren finds small things about the house that have no business being there, and puts them where he
 * can see them. Each is one of the cars he drives in his sleep, and each stands for something he did there.
 */
export interface Keepsake {
  id: CarId;
  /** What it is, once it is there. */
  name: string;
  /** What to do for it. */
  hint: string;
  /** Wren, when she finds it. */
  said: string;
  /** In the bedroom: x, y, z, size, turn. */
  at: readonly [x: number, y: number, z: number, size: number, yaw: number];
  /** Asked after every event of a drive, and once more in the menus, where there is no event. */
  test: (s: Save, run: Tonight, e: SimEvent | null) => boolean;
}

/** What this drive has added and the save does not know yet. */
export interface Tonight {
  distance: number;
  smashes: number;
  sheep: number;
}

/** Nineteen miles, in metres. */
const NINETEEN = 30578;
const DOORS_A_NIGHT = 6;

/** The long shelf over the bed, nine places from the window to the wall. */
const place = (i: number, size: number, yaw: number): Keepsake['at'] => [0.52 + i * 0.227, 2.08, -1.25, size, yaw];

export const KEEPSAKES: readonly Keepsake[] = [
  { id: 'duck', name: 'A rubber duck', hint: 'Go through a door.', said: 'I found a rubber duck under your pillow. It is on the shelf now.', at: [-1.95, 1.52, -1.24, 0.075, 2.6], test: (s) => s.memories.length > 0 },
  { id: 'toaster', name: 'The toaster', hint: 'Get to the end of a night.', said: 'You asked for toast. I put the toaster where you can see it.', at: [-1.17, 1.52, -1.25, 0.05, 2.4], test: (s) => s.nights > 0 },
  { id: 'teapot', name: 'The good teapot', hint: 'Drive nineteen miles, all told.', said: 'Nineteen miles, you said, in your sleep. I made tea.', at: [-1.68, 1.52, -1.25, 0.06, 0.5], test: (s, run) => s.totals.distance + run.distance >= NINETEEN },
  { id: 'telly', name: 'A television with no plug', hint: 'Dream twenty-four different dreams.', said: 'You keep changing the channel. I have put the telly up there.', at: [-1.4, 1.52, -1.24, 0.07, 3.0], test: (s) => Object.keys(s.seen).length >= 24 },
  { id: 'gramophone', name: "Nan's gramophone", hint: 'Keep a chain going for twenty-five.', said: 'You were humming. All of it, without stopping once.', at: [-2.62, 0.81, -1.1, 0.11, 2.6], test: (_s, _run, e) => e?.type === 'chain' && e.n >= 25 },
  { id: 'dreamer', name: 'A small red car', hint: 'Go home.', said: 'That is your car, outside. I had the dent looked at.', at: [-0.63, 1.145, -1.31, 0.07, 0.9], test: (s) => s.home > 0 },
  { id: 'slipper', name: 'One slipper', hint: 'Say something to the title screen. It can hear you.', said: 'I have found a slipper. Only the one.', at: [-0.16, 1.145, -1.31, 0.07, 2.3], test: (s) => s.secrets.length > 0 },
  { id: 'paper', name: 'A paper plane', hint: 'Take every ring of a ramp.', said: 'I folded you a plane. It went once round the lamp and landed up there by itself.', at: place(0, 0.075, 2.5), test: (_s, _run, e) => e?.type === 'rings' && e.of > 1 && e.count >= e.of },
  { id: 'rocket', name: 'A tin rocket', hint: 'Hammer the boost twenty times without a pause.', said: 'Your thumb has been going all night. I gave you something to hold.', at: place(1, 0.068, 0.6), test: (_s, _run, e) => e?.type === 'kick' && e.n >= 20 },
  { id: 'moth', name: 'A moth, asleep', hint: 'Reach forty-two degrees.', said: 'Forty-two. A moth came in and sat with us until it went down.', at: place(2, 0.068, 2.6), test: (_s, _run, e) => e?.type === 'delirium' && e.on },
  { id: 'anvil', name: 'An anvil', hint: 'Break a hundred and fifty things.', said: 'Something keeps falling over in your sleep. This one will not.', at: place(3, 0.075, 0.4), test: (s, run) => s.totals.smashes + run.smashes >= 150 },
  { id: 'suitcase', name: 'A suitcase', hint: 'Open every door of one night.', said: 'This was by the front door this morning. It is not mine, and I am not going anywhere.', at: place(4, 0.075, 2.8), test: (s) => Object.values(s.results).some((r) => r.windows >= DOORS_A_NIGHT) },
  { id: 'umbrella', name: 'A dry umbrella', hint: 'A whole night without being pulled under.', said: 'You did not go under once. I have put the umbrella away.', at: place(5, 0.075, 0.5), test: (s) => Object.values(s.results).some((r) => r.unders === 0) },
  { id: 'piano', name: 'A very small piano', hint: 'A night with the highest mark.', said: 'You played the whole piece. I did not know you still could.', at: place(6, 0.068, 2.7), test: (s) => Object.values(s.results).some((r) => r.rank === 'S') },
  { id: 'sled', name: 'A sled', hint: "Drive tonight's dream.", said: 'It said on the radio that everybody had the same dream last night.', at: place(7, 0.068, 0.7), test: (s) => Object.keys(s.daily).length > 0 },
  { id: 'bed', name: 'A bed for a doll', hint: 'Count sixty sheep.', said: 'Sixty. You counted out loud. I nearly went off myself.', at: place(8, 0.068, 2.5), test: (s, run) => s.totals.sheep + run.sheep >= 60 },
];

/** Puts everything on the shelf that has been earned since the last look, and returns it. */
export function gather(s: Save, run: Tonight, e: SimEvent | null): Keepsake[] {
  const fresh = KEEPSAKES.filter((k) => !s.shelf.includes(k.id) && k.test(s, run, e));
  for (const k of fresh) s.shelf.push(k.id);
  return fresh;
}
