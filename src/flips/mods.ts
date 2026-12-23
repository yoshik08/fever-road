import type { Modifier } from './types';

export const MODS: readonly Modifier[] = [];
export const modById = (id: string): Modifier | undefined => MODS.find((m) => m.id === id);
