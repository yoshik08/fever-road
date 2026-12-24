import type { Sim } from './sim';

type Mem = Record<string, number>;

export interface Challenge {
  id: string;
  title: string;
  seconds: number;
  /** Shards on success. */
  reward: number;
  timeoutWins?: boolean;
  fits(g: Sim): boolean;
  start?(g: Sim, m: Mem): void;
  check(g: Sim, m: Mem, t: number): 'won' | 'lost' | 'going';
  /** 0..1 for the HUD ring. */
  progress(g: Sim, m: Mem, t: number): number;
}

const grew = (g: Sim, key: 'nears' | 'motes' | 'airTime', m: Mem): number => g.stats[key] - (m['base'] ?? 0);

export const CHALLENGES: readonly Challenge[] = [
  {
    id: 'float', title: 'Stay off the ground: 3 s in total', seconds: 12, reward: 2,
    fits: (g) => g.flip.phys.gravity < 60,
    start: (g, m) => { m['base'] = g.stats.airTime; },
    check: (g, m) => (grew(g, 'airTime', m) >= 3 ? 'won' : 'going'),
    progress: (g, m) => grew(g, 'airTime', m) / 3,
  },
  {
    id: 'lava', title: 'The ground is a rumour. 2 s without it', seconds: 14, reward: 2,
    // Where one held jump, with every extra one taken at the last moment, comes close to that. A ramp or a trampoline does the rest.
    fits: ({ flip: { phys: p } }) => (p.jump / p.gravity) * (1 + 1 / Math.sqrt(p.glide)) * (1 + 0.86 * p.airJumps) > 1.55,
    check: (g, m, t) => {
      if (g.car.grounded) m['since'] = t;
      return t - (m['since'] ?? 0) >= 2 ? 'won' : 'going';
    },
    progress: (_g, m, t) => (t - (m['since'] ?? 0)) / 2,
  },
  {
    id: 'close', title: 'Scare yourself 3 times', seconds: 14, reward: 2,
    fits: () => true,
    start: (g, m) => { m['base'] = g.stats.nears; },
    check: (g, m) => (grew(g, 'nears', m) >= 3 ? 'won' : 'going'),
    progress: (g, m) => grew(g, 'nears', m) / 3,
  },
  {
    id: 'glutton', title: 'Swallow 15 lights', seconds: 14, reward: 1,
    fits: (g) => g.flip.def.spawn.custom === undefined && (g.flip.def.spawn.weights?.motes ?? 1) > 0,
    start: (g, m) => { m['base'] = g.stats.motes; },
    check: (g, m) => (grew(g, 'motes', m) >= 15 ? 'won' : 'going'),
    progress: (g, m) => grew(g, 'motes', m) / 15,
  },
  {
    id: 'fasting', title: 'Do not eat the lights', seconds: 9, reward: 2, timeoutWins: true,
    fits: (g) => (g.flip.def.spawn.weights?.motes ?? 1) > 0,
    start: (g, m) => { m['base'] = g.stats.motes; },
    check: (g, m) => (grew(g, 'motes', m) > 0 ? 'lost' : 'going'),
    progress: (_g, _m, t) => t / 9,
  },
  {
    id: 'hurry', title: 'You are late. Boost for 3 s', seconds: 11, reward: 1,
    fits: () => true,
    check: (g, m) => {
      if (g.car.boosting) m['b'] = (m['b'] ?? 0) + 1 / 120;
      return (m['b'] ?? 0) >= 3 ? 'won' : 'going';
    },
    progress: (_g, m) => (m['b'] ?? 0) / 3,
  },
  {
    id: 'polite', title: 'Hit nothing. Be polite. 10 s', seconds: 10, reward: 1, timeoutWins: true,
    // Not in a pinball machine, where hitting things is the whole point and costs nothing.
    fits: (g) => !g.flip.def.bumpers,
    start: (g, m) => { m['base'] = g.stats.crashes; },
    check: (g, m) => (g.stats.crashes > (m['base'] ?? 0) ? 'lost' : 'going'),
    progress: (_g, _m, t) => t / 10,
  },
  {
    id: 'leftist', title: 'Someone is on your right. Keep left', seconds: 7, reward: 2, timeoutWins: true,
    fits: (g) => g.flip.def.road.edge !== 'wrap',
    check: (g, _m, t) => (t > 1.8 && g.car.x > 0.6 ? 'lost' : 'going'),
    progress: (_g, _m, t) => t / 7,
  },
  {
    id: 'righteous', title: 'Do not look left. Keep right', seconds: 7, reward: 2, timeoutWins: true,
    fits: (g) => g.flip.def.road.edge !== 'wrap',
    check: (g, _m, t) => (t > 1.8 && g.car.x < -0.6 ? 'lost' : 'going'),
    progress: (_g, _m, t) => t / 7,
  },
  {
    id: 'hiccup', title: 'Hiccups. Jump 6 times', seconds: 11, reward: 1,
    fits: (g) => g.flip.phys.gravity > 24,
    check: (g, m) => {
      if (!g.car.grounded && (m['g'] ?? 1) === 1) m['n'] = (m['n'] ?? 0) + 1;
      m['g'] = g.car.grounded ? 1 : 0;
      return (m['n'] ?? 0) >= 6 ? 'won' : 'going';
    },
    progress: (_g, m) => (m['n'] ?? 0) / 6,
  },
  {
    id: 'swerve', title: 'Shake it off. Change sides 5 times', seconds: 11, reward: 2,
    fits: (g) => g.flip.def.road.edge !== 'wrap',
    check: (g, m) => {
      const side = g.car.x > 2 ? 1 : g.car.x < -2 ? -1 : 0;
      if (side !== 0 && side !== (m['side'] ?? 0)) {
        if (m['side'] !== undefined) m['n'] = (m['n'] ?? 0) + 1;
        m['side'] = side;
      }
      return (m['n'] ?? 0) >= 5 ? 'won' : 'going';
    },
    progress: (_g, m) => (m['n'] ?? 0) / 5,
  },
];
