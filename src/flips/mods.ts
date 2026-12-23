import type { Modifier } from './types';

/**
 * Things that can be laid over any dream. A modifier may touch physics, palette, camera or effects.
 * The base flip keeps road, sky and car, and no two modifiers of one kind are ever stacked.
 */
export const MODS: readonly Modifier[] = [
  // ---- physics
  { id: 'moon', name: 'Moon Rules', line: 'gravity took the night off', kind: 'physics', physics: (p) => { p.gravity *= 0.45; p.jump *= 0.92; } },
  { id: 'lead', name: 'Leaden', line: 'everything weighs more here', kind: 'physics', physics: (p) => { p.gravity *= 1.65; p.jump *= 1.3; p.speed *= 1.08; } },
  { id: 'butter', name: 'Buttered', line: 'steering is now a request', kind: 'physics', physics: (p) => { p.grip *= 0.36; p.steer *= 1.18; } },
  { id: 'rubber', name: 'Rubberised', line: 'what lands must leave', kind: 'physics', physics: (p) => { p.bounce = 0.66; } },
  { id: 'late', name: 'Running Late', line: 'you were expected yesterday', kind: 'physics', physics: (p) => { p.speed *= 1.2; p.grip *= 1.12; } },
  { id: 'wings', name: 'Extra Jumps', line: 'two more where that came from', kind: 'physics', physics: (p) => { p.airJumps += 2; } },
  { id: 'gale', name: 'Side Wind', line: 'someone left the window open', kind: 'physics', tick: (g) => { g.flip.force += Math.sin(g.flip.t * 0.8) * Math.abs(Math.sin(g.flip.t * 0.8)) * 26; } },
  // ---- palette
  { id: 'negative', name: 'Developed Wrong', line: 'the film was in backwards', kind: 'palette', look: { negative: 1, bloom: 0.35, vignette: 0.1 } },
  { id: 'thermal', name: 'Heat Vision', line: 'you can see who is lying', kind: 'palette', look: { thermal: 1, bloom: 0.35 } },
  { id: 'noir', name: 'Noir', line: 'it was that kind of night', kind: 'palette', look: { mono: 0.94, contrast: 1.32, grain: 2.4, vignette: 0.75 } },
  { id: 'riso', name: 'Cheap Print', line: 'three inks, no refunds', kind: 'palette', look: { poster: 1, halftone: 0.55, grain: 1.8, bloom: 0.25 } },
  // ---- camera
  { id: 'flipped', name: 'Upside Down', line: 'the blood goes to your head', kind: 'camera', camera: { roll: (t) => Math.PI * Math.min(1, Math.max(0, Math.sin(t * 0.35) * 2.2 + 0.5)) } },
  { id: 'roll', name: 'Seasick', line: 'the horizon has let go', kind: 'camera', camera: { roll: (t) => Math.sin(t * 0.8) * 0.42, sway: 0.16 } },
  { id: 'crow', name: 'Out of Body', line: 'you, from slightly above you', kind: 'camera', camera: { height: 8.5, distance: 1.5, pitch: -1.4, fov: 4 } },
  { id: 'bumper', name: 'Ant Lens', line: 'very close, very fast', kind: 'camera', camera: { height: -1.55, distance: -2.6, fov: 24, pitch: 0.2 } },
  // ---- effects
  { id: 'echo', name: 'Deja Vu', line: 'this has happened before', kind: 'effects', echo: 0.86 },
  { id: 'kaleido', name: 'Kaleidoscope', line: 'too much of everything', kind: 'effects', look: { kaleido: 1 } },
  { id: 'comic', name: 'Inked', line: 'someone is drawing you', kind: 'effects', look: { ink: 1, halftone: 0.45, bloom: 0.3, contrast: 1.2 } },
  { id: 'tape', name: 'Late Night Tape', line: 'recorded over a wedding', kind: 'effects', look: { scan: 0.8, glitch: 0.8, aberration: 3 } },
  { id: 'mirror', name: 'Mirrored Edges', line: 'the sides agree with each other', kind: 'effects', look: { mirror: 0.75, fisheye: 0.16 } },
  { id: 'rear', name: 'Rear View', line: 'objects in mirror are from an earlier dream', kind: 'effects', look: { rear: 1 } },
  { id: 'tiny', name: 'Shrunk', line: 'you feel smaller than usual', kind: 'effects', carScale: 0.55, look: { fisheye: 0.2 } },
  { id: 'vast', name: 'Overgrown', line: 'you had a big dinner', kind: 'effects', carScale: 1.45 },
];
export const modById = (id: string): Modifier | undefined => MODS.find((m) => m.id === id);
