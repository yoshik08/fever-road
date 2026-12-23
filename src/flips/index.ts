import type { Flip } from './types';

// Every module in this folder that default-exports a flip is part of the dream.
const modules = import.meta.glob<{ default?: Flip }>(['./*.ts', '!./index.ts', '!./types.ts', '!./mods.ts'], { eager: true });

const all = Object.values(modules)
  .map((m) => m.default)
  .filter((f): f is Flip => f !== undefined)
  // File order depends on the bundler; unlock order does not.
  .sort((a, b) => a.order - b.order || (a.id < b.id ? -1 : 1));

export const HOME = all.find((f) => f.kind === 'home') as Flip;
export const FLIPS: readonly Flip[] = all.filter((f) => f.kind !== 'home');
/** Everything the codex counts. The last road is not a dream. */
export const DREAMS: readonly Flip[] = FLIPS.filter((f) => f.kind !== 'finale');
/** The dreams with a window in them. */
export const WINDOWS: readonly Flip[] = FLIPS.filter((f) => f.kind === 'normal');
export const flipById = (id: string): Flip | undefined => all.find((f) => f.id === id);
