import * as THREE from 'three';
import { CHAPTERS, type Chapter } from '../doors';
import type { Flip } from '../flips/types';
import type { World } from '../render/world';
import { drive, expression, knock, sit, stand, walk, type Actor } from './cast';
import { chairAt, CHAIRS, CROWD, DARK, DARK_PROPS, LAKE, LAKE_PROPS, ROAD_PROPS, troupes, VAN_ROAD, type Troupe } from './doorsets';
import { ease, easeIn, easeOut, keys, soft, span, wob, type Film, type Frame, type Line, type Shot } from './film';
import { HOUSE, STOP, street } from './opening';

/**
 * Behind the doors. Every chapter is a few seconds long, starts with a door swinging open in the dark, and ends on something
 * that should have been left alone. A chapter whose door is still shut plays as well, but then it is the Lull who tells it:
 * the same scene, cold, with everybody on strings, and none of it is true.
 */
interface Stage {
  f: Shot;
  w: World;
  c: Troupe;
  /** Seconds since the door began to open, and all of the chapter. */
  t: number;
  end: number;
  lie: boolean;
  /** Time for the dolls. In a lie they move in jerks. */
  p: number;
}
type Scene = (s: Stage) => void;
type Cue = readonly [at: number, name: string];

/** How long the door takes, and until its scene can be seen. */
const DOOR = 1.5;

const AMBER = 0xffb870;
const COLD = 0x8a80ff;

const push = (s: Stage, a: Frame, b: Frame, t0 = 0, t1 = s.end): void => s.f.move(a, b, ease(span(s.t, t0, t1)));
const show = (s: Stage, ...names: string[]): void => {
  for (const n of names) s.w.show(n, true);
};
const lamp = (s: Stage, i: number, at: readonly [number, number, number], power: number, range: number, color = AMBER, spot?: { dir: readonly [number, number, number]; angle: number }): void =>
  s.w.lamp(i, at, s.lie && color !== 0xff2a22 ? COLD : color, power * (s.lie ? 0.8 : 1), range, spot);
/** The hanging lamp over the table, with a circle of light under it. */
const pendant = (s: Stage, x: number, z: number, power = 3.2, sway = 0): void => {
  show(s, 'pendant', 'cone');
  s.w.place('pendant', x, 0, z, 0, 0, sway);
  s.w.place('cone', x, 0, z, 0, 0, sway);
  lamp(s, 0, [x + sway * 1.4, 1.74, z], power, 6, AMBER, { dir: [sway, -1, 0], angle: 1.32 });
};
const shadowed = (s: Stage, a: Actor, i: number): void => {
  const q = V;
  a.puppet.at('chest', 0, 0, 0, q);
  s.w.shadow(i, q.x, q.y, q.z, 0.22);
  a.puppet.at('head', 0, 0.18, 0, q);
  s.w.shadow(i + 1, q.x, q.y, q.z, 0.18);
};
const V = new THREE.Vector3();
const A = new THREE.Vector3();
const B = new THREE.Vector3();

/** Finishes a doll: its face, its pose, and in a lie the strings it hangs on. */
function put(s: Stage, name: 'robin' | 'wren' | 'dad' | 'man', slot: number, lids = 0.25, mouth = 0.05, brows = 0): Actor {
  const a = s.c[name];
  if (name !== 'man') expression(a, lids, mouth, brows);
  a.puppet.pose();
  s.w.show(name === 'wren' ? s.c.sister : name, true);
  shadowed(s, a, slot * 2);
  if (s.lie && name !== 'man' && slot < 2) {
    const tie = (i: number, joint: string, dx: number, dy: number): void => {
      a.puppet.at(joint, 0, dy, 0, B);
      A.set(B.x + dx, B.y + 3.2, B.z + 0.1);
      s.c.strings.set(slot * 4 + i, A, B, 0.02, 0.006, 0.8);
    };
    tie(0, 'handL', 0.15, -0.03);
    tie(1, 'handR', -0.15, -0.03);
    tie(2, 'head', 0.05, 0.36);
  }
  return a;
}
const fresh = (a: Actor): Actor => {
  a.puppet.rest();
  a.face.set(0, 0, 0.1, 0);
  a.wet.value = 0;
  return a;
};
/** 0..1 at every knuckle that lands: three, and then two. */
const beats = (t: number, at: number): number => {
  let k = 0;
  for (const b of [0, 0.27, 0.54, 1.3, 1.57]) k = Math.max(k, 1 - Math.abs(t - at - b) * 9);
  return Math.max(0, k);
};
const KNOCKS = (at: number, on: string): Cue[] => [[at, `knock:3:${on}`], [at + 1.3, `knock:2:${on}`]];

// ------------------------------------------------------------------ on the road

const X = -1.9;
/** The van or the car on an empty road, `v` metres a second. */
function rolling(s: Stage, v: number, what: 'van' | 'car', x = X, z = 0): void {
  const { w, f, t } = s;
  f.s = 60 + s.t * v;
  f.speed = v;
  f.x = x;
  const bump = v > 0 ? Math.sin(t * 23) * 0.004 + Math.sin(t * 41) * 0.003 : 0;
  s.c.u.spin.value = f.s / 0.38;
  if (what === 'van') {
    show(s, 'van', 'vanwheels', 'vanglow');
    for (const n of ['van', 'vanwheels', 'vanglow']) w.place(n, x, bump, z);
  } else {
    show(s, 'car', 'wheels', 'beams');
    for (const n of ['car', 'wheels', 'beams']) w.place(n, x, bump, z);
  }
  w.mem.w = 1;
}

/** Behind the wheel, seen from the dashboard. */
function cab(s: Stage, tired: number, look: number, v = 17): { x: number; X: number } {
  const { w, f, c, t, p } = s;
  const x = X;
  const sx = x + 0.36;
  f.s = 60 + t * v;
  f.speed = 0;
  f.x = x;
  const bump = Math.sin(t * 23) * 0.004 + Math.sin(t * 41) * 0.003;
  show(s, 'cockpit', 'wheel', 'glass', 'wipers', 'bulkhead');
  for (const n of ['cockpit', 'glass', 'wipers', 'bulkhead']) w.place(n, x, bump, 0);
  const turn = Math.sin(t * 0.9) * 0.05;
  w.place('wheel', sx, 0.9 + bump, -0.33, 0, -0.42, -turn * 1.5);
  const r = fresh(c.robin);
  drive(r, turn, tired);
  r.puppet.turn('head', tired * 0.3, look, tired * 0.1);
  r.puppet.stand(sx, -0.485 + bump, 0.2, Math.PI);
  void p;
  w.mem.w = 1;
  const pass = ((t * 0.27) % 1) * 2 - 1;
  lamp(s, 0, [sx, 0.98, -0.5], 0.07, 1.6, 0x66ffcc);
  lamp(s, 1, [x - 0.02, 0.86, -0.36], 0.16, 1.5, 0xffa040);
  lamp(s, 2, [x - 1.5, 2.2, -pass * 6], 2.8 * Math.exp(-pass * pass * 7), 7, 0xffa860);
  lamp(s, 3, [x + 0.4, 1.5, -3.2], 1.7, 8, 0x86a8ff);
  return { x, X: sx };
}

/** Her house, with the car or van standing where the car will stand one day. */
function atHouse(s: Stage, open = 0): number {
  s.f.s = STOP;
  s.f.speed = 0;
  show(s, 'house', 'door', 'window', 'glow', 'path', 'gate');
  street(s.w, STOP, open);
  lamp(s, 0, [HOUSE[0] + 0.7, 1.9, HOUSE[1] + 1.8], 2.4, 13, 0xffa85a);
  return HOUSE[1] - 1.6;
}
const STEP = HOUSE[0] + 0.62;

/** Somebody with no face, waiting under a lamp. */
function waiting(s: Stage, x: number, z: number, yaw: number): void {
  const m = fresh(s.c.man);
  stand(m, x, z, yaw, 0, 0, Math.sin(s.p));
  put(s, 'man', 2);
}

const POSTER = (s: Stage, on: number): void => void (s.c.u.b.value = on);

// ------------------------------------------------------------------ the scenes, in the order of the story

const SCENES: Record<string, { set: Flip; cues?: (t: number, end: number) => Cue[]; play: Scene }> = {
  cereal: { set: DARK, cues: () => [[1.2, 'clock:9'], [3.4, 'rustle'], [6.6, 'sting:0']], play: (s) => {
    show(s, 'table', 'chairN', 'chairS');
    pendant(s, 0, 0, 3.4);
    const slide = soft(s.p, 2.6, 4.2);
    const m = fresh(s.c.man);
    sit(m, 0, -0.8, 0, 0.1, 0.3 + slide * 0.7);
    m.puppet.turn('armR', -0.5 - slide * 0.72, 0, -0.06).turn('foreR', -0.72 + slide * 0.42, 0.2);
    put(s, 'man', 1);
    const r = fresh(s.c.robin);
    sit(r, 0, 0.82, Math.PI, 0.5 - 0.3 * soft(s.p, 5.4, 6.4), 0.2);
    put(s, 'robin', 0, 0.3);
    show(s, 'envelope');
    s.w.place('envelope', -0.02, 0.779, -0.28 + slide * 0.46, 0.1 - slide * 0.25);
    lamp(s, 1, [-1.6, 1.4, -2.2], 1.6, 6, 0x6a80ff);
    push(s, [[1.72, 1.34, 0.16], [-0.1, 1.02, 0.0], 42], [[0.86, 1.06, 0.36], [-0.02, 0.85, -0.06], 28], 1.4, s.end - 0.8);
  } },
  fort: { set: VAN_ROAD, cues: () => [[0.6, 'amb:rain:0.7'], [4.8, 'sting:1']], play: (s) => {
    show(s, 'van', 'vanwheels', 'lamppost');
    s.f.s = STOP + 90;
    s.w.place('van', 0.6, 0, 0, 0);
    s.w.place('vanwheels', 0.6, 0, 0, 0);
    s.w.place('lamppost', -2.6, 0, 2.6, 0.5);
    const flick = s.t > 5.2 && s.t < 5.9 ? (Math.sin(s.t * 70) > 0 && !s.f.calm ? 0.2 : 0.7) : 1;
    lamp(s, 0, [-1.7, 4.6, 2.2], 26 * flick, 12, 0xffb060, { dir: [0.35, -1, -0.25], angle: 0.95 });
    lamp(s, 1, [3, 3, -6], 7, 14, 0x7a9aff);
    s.w.mem.w = 0;
    const r = fresh(s.c.robin);
    stand(r, -1.85, 0.15, Math.PI / 2 - 0.1, -0.25);
    r.wet.value = 0.6;
    put(s, 'robin', 0, 0.2);
    push(s, [[-5.0, 1.35, 3.4], [0, 1.55, 0.6], 34], [[-3.5, 1.5, 0.1], [0.4, 1.62, 0.75], 38]);
  } },
  suburb: { set: DARK, cues: () => [[1.6, 'clock:9'], [2.8, 'string:0'], [4.2, 'string:1'], [5.6, 'string:2']], play: (s) => {
    const m = fresh(s.c.man);
    stand(m, 0, -0.6, 0, 0.1, 0, Math.sin(s.p));
    m.puppet.turn('head', 0.05, 0, 0.16 * Math.floor(span(s.p, 2.6, 6.8) * 3) / 3);
    put(s, 'man', 0);
    lamp(s, 0, [0.75, 2.5, 0.5], 4.2, 6, AMBER, { dir: [-0.32, -0.8, -0.5], angle: 0.8 });
    lamp(s, 1, [-1.3, 1.9, -1.9], 7, 6, 0x5a6cff);
    lamp(s, 2, [1.4, 1.2, -2.0], 4, 5, 0x5a6cff);
    // One step closer with every rule
    const k = Math.floor(span(s.t, 2.4, 6.9) * 3) / 3;
    push(s, [[0, 1.5 - k * 0.02, 2.3 - k * 1.2], [0, 1.52 + k * 0.1, -0.6], 34 - k * 6], [[0.02, 1.52, 2.16 - k * 1.25], [0, 1.54 + k * 0.1, -0.6], 33 - k * 6], 0, s.end);
    s.f.punch = Math.max(...[2.4 + 1.5, 2.4 + 3, 2.4 + 4.5].map((a) => Math.max(0, 1 - Math.abs(s.t - a) * 5))) * 0.4;
  } },
  parlour: { set: VAN_ROAD, cues: () => [[0.4, 'amb:rain:0.5'], [3.4, 'dooropen'], [6.6, 'cardoor']], play: (s) => {
    const dz = atHouse(s, soft(s.t, 3.2, 4.2));
    show(s, 'van', 'vanwheels', 'vanglow');
    for (const n of ['van', 'vanwheels', 'vanglow']) s.w.place(n, -1.6, 0, -0.6);
    s.w.mem.w = 0.4;
    lamp(s, 1, [HOUSE[0] - 0.4, 1.75, dz], 5 * soft(s.t, 3.2, 4.2), 12, 0xffb468, { dir: [1, -0.34, 0], angle: 0.75 });
    lamp(s, 2, [3, 8, 6], 16, 40, 0x8fb0d8);
    // A stranger, by herself, with nothing in her hands
    const a = fresh(s.c.wren);
    const k = span(s.p, 4.0, s.end + 1.5);
    walk(a, k * 9, 0.06, 0.25);
    a.puppet.turn('head', 0.3);
    a.puppet.stand(HOUSE[0] + 0.3 + k * 8, 0, dz, Math.PI / 2);
    if (s.t > 3.9) put(s, 'wren', 0, 0.6);
    push(s, [[1.9, 1.5, 7.8], [-5.6, 1.4, -2.6], 38], [[1.5, 1.55, 6.6], [-4.4, 1.35, -2.8], 34]);
  } },
  knit: { set: LAKE, cues: () => [[0.4, 'amb:drone:0.5'], [3.4, 'cardoor'], [6.8, 'sting:0']], play: (s) => {
    show(s, 'facade', ...CROWD);
    s.w.place('facade', 0, 0, 24, 0);
    // One after the other the windows go out
    s.c.u.a.value = 0.15 + 0.8 * span(s.t, 3.6, s.end);
    lamp(s, 0, [0, 3, 21], 6, 14, 0xffc890);
    lamp(s, 1, [-8, 6, -4], 20, 40, 0x9ab4ff);
    push(s, [[5.5, 1.5, -1.4], [0.5, 3.0, 22], 40], [[3.4, 1.7, 0.8], [0, 3.4, 22], 34]);
  } },
  lava: { set: VAN_ROAD, cues: (_t, end) => [[0.4, 'amb:rain:0.35'], [0.4, 'car:0.4'], ...KNOCKS(4.0, 'tin'), [end - 2.0, 'radio']], play: (s) => {
    const hit = beats(s.t, 4.0);
    const heard = soft(s.p, 4.3, 4.6);
    const reach = soft(s.p, s.end - 2.6, s.end - 1.9);
    const { x, X: sx } = cab(s, 0.12, 0.42 * heard * (1 - reach));
    const r = s.c.robin;
    r.puppet.turn('armL', -0.98 + 0.1 * reach, 0, 0.12 + 0.5 * reach).turn('foreL', -0.62 + 0.2 * reach, -0.2 + 0.2 * reach);
    put(s, 'robin', 0, 0.25 - 0.25 * heard, 0.05 + 0.2 * heard, heard);
    s.c.u.b.value = 0.25 + hit;
    lamp(s, 1, [x - 0.02, 0.9, -0.34], 0.16 + reach * 0.9, 2.2, 0xffa040);
    s.f.shake = hit * 0.22;
    push(s, [[sx - 0.32, 1.24, -1.0], [sx - 0.16, 1.12, 0.3], 32], [[sx - 0.26, 1.2, -0.72], [sx - 0.14, 1.15, 0.4], 28]);
    s.f.hand = 1.6;
  } },

  piano: { set: VAN_ROAD, cues: (_t, end) => [[0.3, 'amb:rain:0.3'], [0.3, 'car:0.4'], ...KNOCKS(1.9, 'tin'), ...KNOCKS(4.5, 'tin'), ...(end > 9 ? KNOCKS(7.1, 'tin') : []), [0.8, 'radio']], play: (s) => {
    const hit = Math.max(beats(s.t, 1.9), beats(s.t, 4.5), beats(s.t, 7.1));
    const { x, X: sx } = cab(s, 0.3, 0);
    put(s, 'robin', 0, 0.3, 0.05, -0.6);
    s.c.robin.face.y = -0.1;
    s.c.u.b.value = 0.3 + hit * 1.4;
    s.f.shake = hit * 0.3;
    // Past him, to the little grille
    s.f.move([[sx - 0.42, 1.18, -0.5], [sx - 0.1, 1.14, 0.5], 40], [[x + 0.02, 1.18, 0.1], [x, 1.18, 0.86], 34], easeIn(span(s.t, 0.8, s.end)));
    s.f.hand = 1.2;
  } },
  train: { set: VAN_ROAD, cues: (_t, end) => [[0.3, 'amb:rain:0.4'], [0.9, 'bell:14'], [1.6, 'train'], [end - 2.6, 'hush']], play: (s) => {
    s.f.s = 180;
    show(s, 'van', 'vanwheels', 'crossing', 'train');
    s.w.place('van', X, 0, 0);
    s.w.place('vanwheels', X, 0, 0);
    s.w.place('crossing', 0, 0, -6.2);
    s.w.place('train', 34 - s.t * 13, 0.1, -10.4);
    s.w.mem.w = 0.35;
    s.c.u.a.value = 0.15;
    const red = 0.5 + 0.5 * Math.sin(s.t * 7.5 * (s.f.calm ? 0.4 : 1));
    lamp(s, 0, [-4.7, 2.7, -5.6], 5 * red, 14, 0xff2a22);
    lamp(s, 1, [4.7, 2.7, -5.6], 5 * (1 - red), 14, 0xff2a22);
    lamp(s, 2, [0, 2.4, -8.6], 9 * soft(s.t, 1.6, 2.6), 16, 0xffd090);
    lamp(s, 3, [X, 1.2, 4.4], 1.6, 5, 0xff2a22);
    push(s, [[3.4, 0.75, 7.6], [-1.4, 1.5, -2], 36], [[-1.5, 1.42, 5.2], [X, 1.45, 0], 30]);
  } },
  fair: { set: DARK, cues: () => [[0.6, 'clock:10'], [1.0, 'pulse:7'], [6.8, 'sting:0']], play: (s) => {
    show(s, 'clock', 'second');
    s.w.place('clock', 0, 1.75, -2.6);
    const tick = Math.floor(s.t) + easeOut(Math.min(1, (s.t % 1) * 7)) - 1;
    s.w.place('second', 0, 1.75, -2.6, 0, 0, -(s.lie ? 0 : tick) * (Math.PI / 30) - 0.6);
    const r = fresh(s.c.robin);
    stand(r, 0.62, -0.5, Math.PI - 0.2, -0.2, 0, Math.sin(s.p * 1.4));
    put(s, 'robin', 0, 0.2);
    lamp(s, 0, [-0.4, 3.6, -1.2], 6, 7, AMBER, { dir: [0, -0.6, -0.8], angle: 1.0 });
    lamp(s, 1, [1.9, 1.2, -2.0], 2.4, 5, 0x6a80ff);
    push(s, [[1.3, 1.5, 2.6], [0.1, 1.7, -2.6], 38], [[0.8, 1.6, 1.3], [-0.05, 1.75, -2.6], 34]);
  } },
  choir: { set: DARK, cues: () => [[0.8, 'phone:1'], [3.0, 'phone:2'], [4.1, 'phone:2'], [6.6, 'sting:1']], play: (s) => {
    show(s, 'phones');
    s.w.place('phones', 0, 0, -2.4);
    s.c.u.a.value = 0.04 + 0.6 * soft(s.t, 2.0, s.end - 0.5);
    const m = fresh(s.c.man);
    stand(m, 0.25, -1.1, Math.PI + 0.25, 0, 0, Math.sin(s.p));
    m.puppet.turn('armL', 0.35, 0, 0.16).turn('armR', 0.35, 0, -0.16).turn('foreL', -0.4, 0, -0.7).turn('foreR', -0.4, 0, 0.7);
    put(s, 'man', 0);
    lamp(s, 0, [0, 1.6, -1.9], 1.1 * s.c.u.a.value * 3, 5, 0xff5a30);
    lamp(s, 1, [-2.2, 2.4, 0.6], 2.6, 6, 0x6a80ff);
    push(s, [[0.9, 1.3, 2.7], [0.05, 1.6, -2.4], 40], [[0.45, 1.5, 1.2], [0.05, 1.7, -2.4], 36]);
  } },
  theatre: { set: DARK, cues: (_t, end) => [[0.5, 'clock:9'], [2.6, 'rustle'], [3.5, 'keysdrop'], [end - 2.6, 'sting:1']], play: (s) => {
    show(s, 'table', 'envelope', 'watch');
    pendant(s, 0, 0, 3.4);
    s.w.place('envelope', -0.17, 0.85, 0.0, 0.5, 0, 0.5);
    const fall = span(s.t, 3.0, 3.42);
    s.w.place('watch', 0.02 + 0.03 * fall, 0.86 - 0.09 * fall * fall, 0.03, 0.35, 0, 0.5 * (1 - fall));
    const r = fresh(s.c.robin);
    sit(r, -0.05, 0.86, Math.PI, 0.6, 0.45);
    r.puppet.turn('armL', -1.0, 0, 0.2).turn('foreL', -0.6, -0.3);
    put(s, 'robin', 0, 0.3);
    s.f.move([[0.42, 1.12, 0.36], [-0.03, 0.8, 0.0], 32], [[0.12, 0.95, 0.15], [0.05, 0.775, 0.03], 27], ease(span(s.t, 2.2, 5.4)));
    s.f.hand = 0.6;
  } },
  channel: { set: DARK, cues: (_t, end) => [[0.4, 'theme:0'], ...KNOCKS(3.6, 'cloth'), [end - 2.7, 'hush'], ...KNOCKS(end - 2.3, 'tin')], play: (s) => {
    const cut = s.end - 2.7;
    if (s.t < cut) {
      show(s, 'fort');
      s.w.place('fort', 0, 0, 0);
      const hit = beats(s.t, 3.6);
      const d = fresh(s.c.dad);
      stand(d, 1.55, 0.55, -Math.PI / 2 - 0.5, 0.35);
      knock(d, hit, soft(s.p, 2.6, 3.3));
      put(s, 'dad', 0, 0.35, 0.05, 0.6);
      d.face.set(-0.2, -0.2, 0.2, 0);
      lamp(s, 0, [-0.05, 0.5, 0.75], 1.7, 5, 0xffa050);
      lamp(s, 1, [2.4, 2.3, -0.8], 3, 6, 0x6a80ff);
      push(s, [[0.7, 1.05, 4.4], [0.45, 0.86, 0], 36], [[0.75, 1.05, 3.6], [0.72, 0.95, 0], 34], 0, cut);
      return;
    }
    // The same hand
    show(s, 'box');
    s.w.place('box', 0, 0, 0);
    const u = s.t - cut;
    const hit = beats(u, 0.4);
    s.c.u.b.value = 0.5 + 0.5 * Math.sin(s.t * 1.7);
    const d = fresh(s.c.dad);
    stand(d, 0.1, -1.45, Math.PI, 0.25);
    knock(d, hit, 1);
    put(s, 'dad', 0, 0.2);
    lamp(s, 0, [-0.35, 1.62, -1.98], 1.5, 4, 0xffc890);
    lamp(s, 1, [-0.9, 1.9, 0.2], 1.7, 4, 0x6a80ff);
    lamp(s, 2, [0.9, 1.7, -0.6], 0.8, 3, 0xffa860);
    s.f.shake = hit * 0.25;
    s.f.dark = 1 - soft(u, 0, 0.25);
    s.f.move([[-0.5, 1.5, 0.5], [0.08, 1.35, -1.5], 38], [[-0.42, 1.5, 0.1], [0.08, 1.4, -1.5], 34], span(u, 0, 2.7));
  } },

  iris: { set: DARK, cues: (_t, end) => [[0.6, 'phone:1'], [2.6, 'rustle'], [end - 2.2, 'sting:0']], play: (s) => {
    show(s, 'phone', 'pane');
    s.w.place('phone', 0, 0, -0.7);
    s.w.place('pane', -1.5, 1.6, -0.76);
    const r = fresh(s.c.robin);
    stand(r, 0.1, -0.12, Math.PI + 0.5, 0.15, -0.2);
    r.puppet.turn('armR', -0.75, 0, -0.5).turn('foreR', -2.1, 0.2, 0.2).turn('fingR', 0, 0, -1.3);
    put(s, 'robin', 0, 0.3);
    lamp(s, 0, [0.7, 2.3, 0.2], 3.4, 5, AMBER, { dir: [-0.3, -0.9, -0.3], angle: 0.95 });
    lamp(s, 1, [-1.5, 1.6, -0.5], 1.4, 4, 0x6a80ff);
    // Somebody is in the room behind him who was not there before
    const near = s.t > s.end - 2.4;
    if (near) {
      const m = fresh(s.c.man);
      stand(m, -0.85, 0.75, Math.PI + 0.7, 0.05);
      put(s, 'man', 1);
      lamp(s, 2, [-1.7, 2.1, 0.0], 2.6, 4, 0x6a80ff);
    }
    push(s, [[1.5, 1.45, 2.1], [-0.2, 1.42, -0.5], 36], [[1.25, 1.48, 2.4], [-0.35, 1.42, -0.4], 38], 0, s.end);
  } },
  loading: { set: DARK, cues: (_t, end) => [[1.0, 'rustle'], [end - 2.4, 'theme:5']], play: (s) => {
    show(s, 'photo', 'table');
    s.w.place('photo', 0, 0.98, 0, 0, -0.16);
    // A torch goes over it, from the hat to the smile
    const x = keys(s.t, [[0, -0.5], [2.4, 0.14], [4.6, -0.05], [s.end, 0]]);
    const y = keys(s.t, [[0, 1.4], [2.4, 1.13], [4.6, 0.98], [s.end, 0.94]]);
    lamp(s, 0, [x * 0.3, 1.15, 1.0], 0.62, 3, 0xfff0d0, { dir: [x * 0.8, (y - 1.15) * 1.0, -1], angle: 0.2 });
    lamp(s, 1, [-1.2, 1.6, 0.4], 0.35, 3, 0x6a80ff);
    push(s, [[0.24, 1.08, 1.05], [0.0, 1.0, 0], 32], [[0.03, 1.0, 0.52], [0, 0.97, 0], 30]);
    s.f.hand = 1.5;
  } },
  library: { set: DARK, cues: () => [[0.8, 'clock:10'], [5.2, 'pulse:4']], play: (s) => {
    show(s, 'table', 'chairN', 'recorder');
    pendant(s, 0, 0, 3.6, Math.sin(s.t * 1.1) * 0.05);
    s.w.place('recorder', 0.34, 0, 0.18, 0.5);
    const r = fresh(s.c.robin);
    const lift = soft(s.p, 5.2, 5.9);
    sit(r, 0, -0.8, 0, 0.75 - lift * 0.7, 0.75);
    r.face.set(0, -0.2 * (1 - lift), 0.25, 0.3);
    put(s, 'robin', 0, 0.45 - lift * 0.35, 0.05 + 0.35 * Math.max(0, 1 - Math.abs(s.p - 6.3) * 2));
    lamp(s, 1, [1.7, 1.9, -1.9], 2.2, 5, 0x6a80ff);
    push(s, [[0.62, 1.02, 1.5], [0.02, 1.0, -0.6], 36], [[0.16, 1.1, 0.72], [0, 1.1, -0.8], 30]);
  } },
  office: { set: DARK, cues: () => [[1.0, 'clock:4'], [3.1, 'dooropen'], [3.8, 'watches'], [6.4, 'watches'], [6.7, 'sting:2']], play: (s) => {
    show(s, 'desk', 'drawer');
    s.w.place('desk', 0, 0, -0.5);
    const out = soft(s.p, 3.0, 4.3);
    s.w.place('drawer', 0, 0.66, -0.35 + out * 0.42);
    const m = fresh(s.c.man);
    sit(m, 0, -1.15, 0, 0.1, 0.35);
    m.puppet.turn('head', 0.1 + 0.18 * out, 0, 0.12);
    put(s, 'man', 0);
    lamp(s, 0, [0.55, 1.75, -0.1], 2.2, 4, AMBER, { dir: [-0.35, -1, -0.3], angle: 0.9 });
    lamp(s, 1, [0, 1.0, 0.12], 0.3 * out, 2.2, 0xffd070);
    lamp(s, 2, [-1.4, 1.8, -2.4], 3.4, 5, 0x5a6cff);
    s.f.move([[0.9, 1.5, 1.7], [0, 1.05, -0.6], 38], [[0.18, 1.32, 0.62], [0, 0.66, 0.08], 34], ease(span(s.t, 2.2, 6.0)));
  } },
  opart: { set: DARK, cues: (_t, end) => [[1.0, 'breath'], [end - 3.4, 'phone:1'], [end - 2.0, 'theme:5']], play: (s) => {
    show(s, 'xray', 'chairS');
    s.w.place('xray', 0, 1.62, -1.4);
    s.w.place('chairS', 0.15, 0, -0.85, Math.PI);
    const d = fresh(s.c.dad);
    const rise = soft(s.p, s.end - 3.2, s.end - 1.8);
    sit(d, 0.15, 0.0, Math.PI + 0.25, 0.8 - rise * 0.6, 0.15);
    d.puppet.turn('head', 0.3 - rise * 0.3, 0.2 + rise * 1.0);
    d.face.set(0.2 * rise, 0, 0.1, 0);
    put(s, 'dad', 0, 0.5 - rise * 0.3, 0.05, rise);
    lamp(s, 0, [0, 1.62, -1.1], 3.2, 5, 0x9fc4ff);
    lamp(s, 1, [1.8, 1.7, 1.2], 0.35 + rise * 0.9, 4.5, 0xffb060);
    push(s, [[1.55, 1.35, 1.5], [0.05, 1.3, -0.8], 38], [[1.05, 1.22, 0.95], [0.1, 1.08, -0.2], 32]);
  } },
  bones: { set: DARK, cues: (_t, end) => [[0.6, 'clock:8'], [3.4, 'rustle'], [end - 3.4, 'keysdrop'], [end - 1.4, 'thud']], play: (s) => {
    show(s, 'table', 'chairN', 'chairS', 'chairW', 'plates');
    pendant(s, 0, 0, 3.2);
    const wr = fresh(s.c.wren);
    sit(wr, -1.14, 0, Math.PI / 2, 0.2, 0.45);
    wr.face.set(0.3, 0.05, 0.1, 0);
    put(s, 'wren', 1, 0.12, s.t > 4.6 && s.t < 6.2 ? 0.25 : 0.05, 0.4);
    const go = span(s.p, s.end - 3.0, s.end - 0.4);
    const r = fresh(s.c.robin);
    if (go > 0) {
      walk(r, go * 5, 0.06, 0.1);
      r.puppet.stand(0.6 + go * 1.9, 0, 0.75 + go * 0.9, Math.PI / 2 - 0.4);
    } else stand(r, 0.6, 0.75, -Math.PI / 2 - 0.5, 0.3 * soft(s.p, 5, 6));
    put(s, 'robin', 0, 0.35);
    show(s, 'slab');
    s.w.place('slab', 3.3, 0, 2.4, -Math.PI / 2 - 0.35);
    s.c.u.b.value = soft(s.t, s.end - 1.9, s.end - 1.3) * (1 - soft(s.t, s.end - 0.7, s.end - 0.5));
    lamp(s, 1, [2.0, 1.8, -1.8], 1.4, 5, 0x6a80ff);
    push(s, [[1.5, 1.42, 2.4], [-0.3, 0.95, 0], 38], [[1.1, 1.25, 1.55], [-0.75, 0.98, 0], 32]);
  } },

  jelly: { set: LAKE, cues: () => [[0.4, 'amb:drone:0.5'], [5.0, 'sting:0']], play: (s) => {
    show(s, ...CROWD, 'empty', 'torch');
    const [ex, ez] = chairAt(CHAIRS.free[0], CHAIRS.free[1]);
    s.w.place('empty', ex, 0, ez);
    const k = span(s.p, 0.5, s.end + 2);
    const r = fresh(s.c.robin);
    walk(r, k * 9, 0.05, 0.2);
    r.puppet.turn('armR', -0.9, 0, -0.1).turn('foreR', -0.5);
    const z = 21 - k * 6.5;
    r.puppet.stand(-2.4, 0, z, Math.PI);
    put(s, 'robin', 0, 0.2);
    s.w.place('torch', -2.65, 1.05, z - 0.55, Math.PI, 0.06);
    lamp(s, 0, [-2.65, 1.2, z - 0.6], 9, 13, 0xffe8b8, { dir: [0, -0.1, -1], angle: 0.42 });
    lamp(s, 1, [6, 9, -14], 60, 60, 0x9ab4ff);
    push(s, [[-4.6, 1.75, 23.6], [-1.6, 1.15, 8], 36], [[-3.6, 2.3, 21.2], [0, 0.95, 4], 40]);
  } },
  kites: { set: LAKE, cues: () => [[0.4, 'amb:drone:0.5'], [2.0, 'breath'], [4.6, 'breath'], [6.8, 'shh']], play: (s) => {
    show(s, ...CROWD);
    const k = span(s.p, 0, s.end + 1);
    const r = fresh(s.c.robin);
    walk(r, k * 6, 0.05, 0.3);
    r.puppet.turn('head', 0, 0.8);
    r.puppet.stand(-6.2 + k * 5.2, 0, 0.3, Math.PI / 2);
    put(s, 'robin', 0, 0.1, 0.2, 0.8);
    lamp(s, 0, [-4 + k * 4, 1.5, -1.2], 3.4, 7, 0xffe0b0);
    lamp(s, 1, [6, 9, -14], 60, 60, 0x9ab4ff);
    // From the row behind them. Nobody turns round.
    push(s, [[-5.9, 1.42, 6.0], [-3.6, 1.05, -6], 34], [[-0.6, 1.42, 5.6], [0.4, 1.05, -6], 34], 0.6, s.end + 0.6);
  } },
  eyelids: { set: LAKE, cues: (_t, end) => [[0.4, 'amb:drone:0.4'], [3.0, 'breath'], [end - 3.2, 'theme:5'], ...KNOCKS(end - 2.5, 'wood')], play: (s) => {
    show(s, ...CROWD, 'empty', 'torch');
    const [ex, ez] = chairAt(CHAIRS.free[0], CHAIRS.free[1]);
    s.w.place('empty', ex, 0, ez);
    const near = soft(s.t, 2.0, s.end - 2.0);
    lamp(s, 0, [ex + 0.9 - near * 0.25, 1.7 - near * 0.35, ez + 0.7 - near * 0.3], 0.75, 4, 0xffe2ac, { dir: [-0.5, -1, -0.5], angle: 0.75 });
    lamp(s, 1, [6, 9, -14], 60, 60, 0x9ab4ff);
    s.w.show('torch', false);
    s.f.move([[ex + 1.5, 1.5, ez + 1.9], [ex, 0.6, ez], 36], [[ex + 0.62, 0.98, ez + 0.2], [ex + 0.28, 0.67, ez + 0.02], 26], near);
  } },
  stars: { set: DARK, cues: (_t, end) => [[0.8, 'page'], [2.4, 'watches'], [end - 3.0, 'pulse:3'], [end - 2.4, 'sting:1']], play: (s) => {
    show(s, 'desk', 'ledger1');
    s.w.place('desk', 0, 0, -0.1);
    s.w.place('ledger1', -0.14, 0.83, 0);
    const down = keys(s.t, [[0, -0.1], [2.0, -0.09], [s.end - 3, 0.13], [s.end, 0.135]]);
    const over = keys(s.t, [[0, 0.05], [s.end - 3.4, 0.08], [s.end - 2.2, 0.24], [s.end, 0.28]]);
    lamp(s, 0, [over + 0.05, 1.35, down + 0.25], 0.42, 2.4, 0xffd8a0, { dir: [0, -1, -0.45], angle: 0.42 });
    lamp(s, 1, [-1.2, 1.5, -0.8], 0.6, 3, 0x6a80ff);
    s.f.move([[0.24, 1.5, 0.44], [0.1, 0.83, 0.02], 32], [[0.25, 1.1, 0.33], [0.235, 0.83, 0.115], 27], ease(span(s.t, 1.0, s.end - 1.6)));
  } },
  lantern: { set: VAN_ROAD, cues: () => [[0.3, 'amb:rain:0.6'], [0.3, 'car:0.5'], [3.4, 'pass'], [6.6, 'pass'], [5.0, 'theme:0']], play: (s) => {
    POSTER(s, 1);
    rolling(s, 13, 'car');
    s.w.mem.w = 1;
    lamp(s, 0, [X, 0.7, 2.4], 0.8, 5, 0xff2a22);
    lamp(s, 1, [3, 8, 6], 10, 40, 0x8fb0d8);
    push(s, [[X + 0.7, 1.5, 6.2], [X + 0.2, 1.2, -16], 40], [[X - 0.3, 1.9, 7.4], [X + 0.4, 1.0, -20], 44]);
    s.f.blur = 0.2;
  } },
  magiceye: { set: DARK, cues: (_t, end) => [[1.4, 'page'], [3.0, 'pulse:6'], [end - 2.0, 'sting:2']], play: (s) => {
    show(s, 'desk', 'ledger2');
    s.w.place('desk', 0, 0, -0.1);
    s.w.place('ledger2', -0.14, 0.83, 0);
    const k = soft(s.t, 2.2, s.end - 1.4) * (s.lie ? 0.35 : 1);
    const out = s.lie ? 1 - soft(s.t, s.end - 4, s.end - 3.2) : 1;
    lamp(s, 0, [0.1 - k * 0.12, 1.32, 0.2], 0.42 * (s.lie ? 0.6 : 1) * out, 2.2, 0xffd8a0, { dir: [0, -1, -0.42], angle: 0.5 - k * 0.24 });
    lamp(s, 1, [-1.2, 1.5, -0.8], 0.6, 3, 0x6a80ff);
    if (s.lie) {
      // A hand over the page
      const m = fresh(s.c.man);
      sit(m, 0.05, -0.95, 0, 0.3, 1);
      m.puppet.turn('armR', -1.25, 0, 0.1).turn('foreR', -0.25, 0.15);
      put(s, 'man', 1);
    }
    s.f.move([[0.26, 1.46, 0.42], [0.1, 0.83, -0.02], 32], [[0.02, 1.02, 0.17], [-0.015, 0.83, -0.02], 24], k);
    s.f.shake = 0.12 * soft(s.t, s.end - 2.2, s.end - 1.4);
  } },

  clocks: { set: DARK, cues: (_t, end) => [[0.6, 'clock:10'], [2.4, 'phone:1'], [end - 2.0, 'rustle']], play: (s) => {
    show(s, 'table', 'chairN', 'chairS', 'chairW', 'plates', 'pane');
    pendant(s, 0, 0, 2.6);
    s.w.place('pane', -0.4, 1.6, -2.1);
    const a = fresh(s.c.wren);
    sit(a, -1.14, 0, Math.PI / 2, 0.55 - 0.4 * soft(s.p, s.end - 2.4, s.end - 1.4), 0.5);
    a.puppet.turn('head', 0.2, 0.3 * soft(s.p, s.end - 2.2, s.end - 1.4));
    put(s, 'wren', 0, 0.4);
    lamp(s, 1, [-0.4, 1.7, -1.8], 1.6, 5, 0x6a80ff);
    push(s, [[1.9, 1.5, 1.7], [-0.4, 0.95, -0.2], 36], [[0.75, 1.2, 0.95], [-0.95, 1.0, 0], 30]);
  } },
  ice: { set: VAN_ROAD, cues: () => [[0.3, 'amb:rain:0.5'], [0.3, 'car:0.6'], [2.4, 'buzz'], [1.0, 'pulse:7']], play: (s) => {
    const { X: sx } = cab(s, 0.45 + 0.2 * Math.sin(s.p * 0.7), 0);
    s.w.show('bulkhead', false);
    put(s, 'robin', 0, 0.45 + 0.2 * Math.sin(s.p * 1.3), 0.2, -0.5);
    s.c.robin.face.set(0, -0.25, 0.95, 1);
    s.f.fever = 0.7;
    s.f.warp = 0.5;
    s.f.move([[sx - 0.02, 1.32, 0.16], [sx, 0.93, -0.34], 46], [[sx - 0.32, 1.12, -0.98], [sx, 1.12, 0.1], 30], ease(span(s.t, 4.2, 5.6)));
    s.f.hand = 2;
  } },
  powercut: { set: VAN_ROAD, cues: (_t, end) => [[0.3, 'amb:rain:0.6'], [0.3, 'car:0.6'], [end - 2.6, 'sting:1']], play: (s) => {
    rolling(s, 19, 'car');
    const back = 34 - 20 * ease(span(s.t, 2.0, s.end));
    if (!s.lie) {
      show(s, 'van', 'vanwheels', 'vanglow');
      for (const n of ['van', 'vanwheels', 'vanglow']) s.w.place(n, X - 0.1, 0, back);
      lamp(s, 0, [X, 0.9, back - 2.9], 16, 40, 0xffe6bc, { dir: [0, 0, -1], angle: 0.6 });
    }
    lamp(s, 1, [X, 0.7, 2.4], 0.8, 5, 0xff2a22);
    lamp(s, 2, [3, 8, 6], 10, 40, 0x8fb0d8);
    push(s, [[X + 2.0, 0.85, -5.2], [X - 0.2, 0.95, 12], 34], [[X + 1.5, 0.95, -4.2], [X, 0.95, 14], 30]);
  } },
  gears: { set: VAN_ROAD, cues: (_t, end) => [[0.3, 'amb:rain:0.6'], [0.3, 'car:0.9'], [2.2, 'thunder'], [3.6, 'pass'], [5.4, 'pass'], [end - 1.8, 'rush']], play: (s) => {
    rolling(s, 38, 'car', X + 0.5 * wob(s.t * 1.2, 2));
    const hop = Math.max(0, Math.sin((s.t - 3.4) * 1.9)) * (s.t > 3.4 && s.t < 5.05 ? 0.9 : 0);
    for (const n of ['car', 'wheels', 'beams']) s.w.place(n, s.f.x, hop, 0, wob(s.t * 1.2, 2) * -0.04, hop * 0.08);
    show(s, 'van', 'vanwheels', 'vanglow');
    for (const n of ['van', 'vanwheels', 'vanglow']) s.w.place(n, X, 0, 15 + s.t * 1.6);
    s.w.mem.x = (s.t > 2.1 && s.t < 2.8 ? Math.exp(-(s.t - 2.1) * 6) : 0) * (s.f.calm ? 0.2 : 1);
    lamp(s, 0, [X, 0.9, 12 + s.t * 1.6], 14, 40, 0xffe6bc, { dir: [0, 0, -1], angle: 0.6 });
    lamp(s, 1, [s.f.x, 0.7, 2.4], 1, 5, 0xff2a22);
    lamp(s, 2, [3, 8, 6], 10 + s.w.mem.x * 60, 40, 0x8fb0d8);
    // From here on it might as well be a dream
    const dream = soft(s.t, s.end - 3, s.end);
    s.f.fever = dream;
    s.f.warp = dream * 2;
    s.f.blur = 0.5 + dream * 0.5;
    s.f.shake = 0.14;
    push(s, [[X + 2.6, 0.45, -6.4], [X, 0.8, 0], 40], [[X - 2.4, 0.6, -5.2], [X, 0.9, 1], 48]);
  } },
  fall: { set: VAN_ROAD, cues: (_t, end) => [[0.3, 'amb:rain:0.8'], [1.2, 'pulse:8'], ...KNOCKS(end - 2.6, 'wood')], play: (s) => {
    const dz = atHouse(s);
    show(s, 'car', 'wheels');
    for (const n of ['car', 'wheels']) s.w.place(n, -2.5, 0, 0, 0.69);
    const hit = beats(s.t, s.end - 2.6);
    const r = fresh(s.c.robin);
    stand(r, STEP + 0.06, dz, -Math.PI / 2, 0.45 - 0.2 * hit);
    knock(r, hit, soft(s.p, s.end - 3.6, s.end - 2.9));
    r.wet.value = 0.9;
    r.face.set(0, 0, 0.95, 1);
    put(s, 'robin', 0, 0.5, 0.2, -0.4);
    // Headlights come round the corner, and along the wall, and stop
    const sweep = soft(s.t, 2.2, 4.8);
    lamp(s, 1, [6, 1.2, 16 - sweep * 6], 60 * soft(s.t, 1.8, 2.8), 50, 0xffe6bc, { dir: [-0.92 + sweep * 0.1, 0, -0.75 + sweep * 0.2], angle: 0.72 });
    lamp(s, 2, [3, 8, 6], 14, 40, 0x8fb0d8);
    s.w.mem.w = 0;
    push(s, [[STEP + 2.2, 1.3, dz + 2.7], [STEP + 0.3, 1.25, dz], 36], [[STEP + 1.0, 1.42, dz + 1.75], [STEP + 0.26, 1.4, dz], 32]);
  } },
  horizon: { set: VAN_ROAD, cues: (_t, end) => [[0.3, 'amb:rain:0.7'], [1.8, 'dooropen'], [end - 4.4, 'engineoff'], [end - 1.6, 'sting:2']], play: (s) => {
    const cut = s.end - 4.6;
    const open = soft(s.t, 1.7, 2.7);
    const dz = atHouse(s, open);
    show(s, 'car', 'wheels');
    for (const n of ['car', 'wheels']) s.w.place(n, -2.5, 0, 0, 0.69);
    lamp(s, 1, [HOUSE[0] - 0.5, 1.75, dz], 5.5 * open, 12, 0xffb468, { dir: [1, -0.34, 0], angle: 0.75 });
    lamp(s, 2, [3, 8, 6], 14, 40, 0x8fb0d8);
    s.w.mem.w = 0;
    if (s.t < cut) {
      const a = fresh(s.c.wren);
      stand(a, HOUSE[0] - 0.35, dz, Math.PI / 2, 0.05);
      if (!s.lie) put(s, 'wren', 1, 0, 0.3 * soft(s.p, 2.8, 3.2), 1);
      const r = fresh(s.c.robin);
      stand(r, STEP + 0.75, dz + 0.05, -Math.PI / 2, 0.3);
      r.wet.value = 0.9;
      put(s, 'robin', 0, 0.5);
      push(s, [[STEP + 1.9, 1.46, dz + 0.62], [HOUSE[0] - 0.2, 1.38, dz - 0.05], 34], [[STEP + 1.45, 1.46, dz + 0.5], [HOUSE[0] - 0.2, 1.42, dz - 0.05], 30], 0, cut);
      return;
    }
    // What stands at the kerb
    const u = s.t - cut;
    show(s, 'van', 'vanwheels', 'vanglow', 'lamppost');
    for (const n of ['car', 'wheels', 'gate']) s.w.show(n, false);
    for (const n of ['van', 'vanwheels', 'vanglow']) s.w.place(n, 1.7, 0, -1.4);
    s.w.place('lamppost', 3.6, 0, 1.4, Math.PI);
    s.c.u.a.value = 1 - soft(u, 0.2, 0.7);
    waiting(s, 0.35, 0.5, -Math.PI / 2 + 0.15);
    lamp(s, 0, [2.2, 4.6, 1.2], 26, 12, 0xffb060, { dir: [-0.6, -1, -0.15], angle: 0.8 });
    lamp(s, 1, [-3.5, 1.4, 1.4], 2.4, 7, 0xffa85a);
    s.f.move([[-6.2, 1.3, 1.9], [0.7, 1.45, 0], 34], [[-3.2, 1.45, 1.0], [0.4, 1.55, 0.45], 26], ease(span(u, 0, 4.6)));
    s.f.dark = 1 - soft(u, 0, 0.25) + soft(s.t, s.end - 0.6, s.end - 0.1);
  } },
};

// ------------------------------------------------------------------ putting them together

const SIDES = new THREE.Vector3();
const UP = new THREE.Vector3();
const FWD = new THREE.Vector3();
/** The door every chapter begins with stands right in front of the camera, wherever that is. */
function doorway(f: Shot, t: number, c: Troupe, lie: boolean): void {
  const w = f.w;
  const on = t < DOOR;
  w.show('gateframe', on);
  w.show('gateleaf', on);
  if (!on) return;
  c.u.lie.value = lie ? 1 : 0;
  FWD.copy(f.look).sub(f.pos).normalize();
  SIDES.set(-FWD.z, 0, FWD.x).normalize();
  UP.crossVectors(SIDES, FWD);
  const half = Math.tan((f.fov * Math.PI) / 360);
  // So close to the lens that nothing on the set can stand in it
  const near = 0.3;
  const size = (0.74 * 2 * near * half) / 2.1;
  const d = near * (1 - 0.88 * easeIn(span(t, 0.5, DOOR)));
  const yaw = Math.atan2(-FWD.x, -FWD.z);
  const pitch = Math.asin(FWD.y);
  const o = V.copy(f.pos).addScaledVector(FWD, d).addScaledVector(UP, -1.05 * size);
  w.place('gateframe', o.x, o.y, o.z, yaw, pitch, 0, size);
  o.addScaledVector(SIDES, -0.49 * size);
  w.place('gateleaf', o.x, o.y, o.z, yaw + ease(span(t, 0.18, 1.05)) * 1.95, pitch, 0, size);
  f.dark = Math.max(f.dark, 1 - soft(t, 0, 0.18));
}

function clear(w: World, c: Troupe): void {
  for (const n of [...DARK_PROPS, ...LAKE_PROPS, ...ROAD_PROPS, 'gateframe', 'gateleaf', 'robin', 'wren', 'wrenout', 'dad', 'man', 'lull.mask', 'lull.veil', 'lull.hand0', 'lull.hand1']) w.show(n, false);
  for (let i = 0; i < 5; i++) w.lamp(i, [0, 0, 0], 0, 0, 0);
  for (let i = 0; i < 12; i++) w.shadow(i, 0, 0, 0, 0);
  for (let i = 0; i < 8; i++) c.strings.off(i);
  c.u.a.value = 1;
  c.u.b.value = 0;
  w.mem.set(0, 0, 0, 0);
  for (const n of ['table', 'chairN', 'chairS', 'chairW', 'plates']) w.place(n, 0, 0, 0);
}

const reading = (text: string): number => 1.0 + text.length * 0.052;

interface Part {
  chapter: Chapter;
  lie: boolean;
  from: number;
  long: number;
}

/** The chapters one after another. `open` are the doors he has been through. */
export function doorFilm(list: readonly Chapter[], open: (id: string) => boolean, id = 'doors'): Film {
  const parts: Part[] = [];
  const lines: Line[] = [];
  const cues: Cue[] = [];
  const sets: Flip[] = [];
  const splices: { at: number; set: number; how?: 'blink'; secs?: number }[] = [];
  let at = 0;
  for (const chapter of list) {
    const scene = SCENES[chapter.id];
    if (!scene) continue;
    const lie = !open(chapter.id);
    let t = DOOR + 0.2;
    for (const text of lie ? chapter.lie : chapter.truth) {
      const hold = reading(text);
      lines.push({ at: at + t, hold, text, who: lie ? 'lull' : 'robin' });
      t += hold + 0.45;
    }
    const long = Math.max(7.4, t + 0.9);
    let set = sets.indexOf(scene.set);
    if (set < 0) set = sets.push(scene.set) - 1;
    const last = splices[splices.length - 1];
    if (!last || last.set !== set) splices.push({ at, set, how: 'blink', secs: 0.5 });
    cues.push([at, `head:${chapter.n}:${lie ? 1 : 0}:${chapter.title}`], [at + 0.02, 'amb:rain:0'], [at + 0.02, 'amb:drone:0'], [at + 0.02, 'car:0'], [at + 0.05, lie ? 'string:1' : 'dooropen']);
    for (const [k, name] of scene.cues?.(0, long) ?? []) if (k < long - 0.2) cues.push([at + k + 0.03, name]);
    parts.push({ chapter, lie, from: at, long });
    at += long;
  }
  cues.sort((a, b) => a[0] - b[0]);
  return {
    id, seconds: at, sets, splices, lines, cues, marks: parts.map((q) => q.from), out: { how: 'blink', secs: 0.8 },
    play(f, t) {
      const part = parts.findLast((q) => t >= q.from) ?? parts[0];
      if (!part) return;
      const scene = SCENES[part.chapter.id];
      const c = troupes.get(f.w);
      if (!scene || !c) return;
      const u = t - part.from;
      clear(f.w, c);
      const s: Stage = { f, w: f.w, c, t: u, end: part.long, lie: part.lie, p: part.lie ? Math.floor(u * 7) / 7 : u };
      c.u.lie.value = part.lie ? 1 : 0;
      scene.play(s);
      f.cold = part.lie ? 0.55 + 0.1 * Math.sin(u * 3) : 0;
      f.dark = Math.max(f.dark, soft(u, part.long - 0.35, part.long - 0.02));
      doorway(f, u, c, part.lie);
    },
  };
}

/**
 * Only for somebody who has been through all thirty. Breakfast, two days later. Nobody else knocks like that.
 */
export const KNOCK: Film = {
  id: 'knock', seconds: 25.5, sets: [DARK], splices: [{ at: 0, set: 0 }],
  lines: [
    { at: 2.0, hold: 2.6, text: 'You slept for five days. Eat something.', who: 'wren' },
    { at: 5.4, hold: 2.2, text: 'You had your coat on.', who: 'robin' },
    { at: 9.2, hold: 1.6, text: 'Yes. Well.', who: 'wren' },
    { at: 11.6, hold: 2.4, text: 'Somebody knocked.', who: 'wren' },
    { at: 14.6, hold: 2.6, text: 'I did not know anybody else knocked like that.', who: 'wren' },
  ],
  cues: [[0, 'amb:room:0.8'], [0.4, 'birds'], [1.0, 'clock:16'], [3.2, 'rustle'], [7.2, 'theme:0'], [18.6, 'hush'], [19.4, 'knock:3:wood'], [20.7, 'knock:2:wood'], [22.6, 'breath']],
  play(f, t) {
    const c = troupes.get(f.w);
    if (!c) return;
    const w = f.w;
    clear(w, c);
    const s: Stage = { f, w, c, t, end: 25.5, lie: false, p: t };
    c.u.lie.value = 0;
    show(s, 'table', 'chairN', 'chairS', 'chairW', 'plates', 'pane');
    w.place('pane', -0.2, 1.62, -2.0);
    // Morning, from the window and from everywhere
    c.u.b.value = 1;
    lamp(s, 0, [-0.2, 2.1, -1.5], 5.5, 9, 0xffdcae);
    lamp(s, 1, [2.6, 2.4, 2.4], 2.0, 9, 0xffc890);
    lamp(s, 2, [-2.4, 1.8, 1.6], 2.0, 8, 0xaec8ff);
    const hear = soft(t, 19.9, 20.3);
    const a = fresh(c.wren);
    sit(a, -1.14, 0, Math.PI / 2, 0.12 * (1 - hear), 0.5, 0.5 * soft(t, 5.0, 5.6) * (1 - hear) - 0.95 * hear);
    a.face.set(0.2 * (1 - hear), 0, 0.1, 0);
    const says = (x: number, y: number): boolean => t > x && t < y;
    put(s, 'wren', 0, 0.12 - 0.12 * hear, says(2, 4.2) || says(9.2, 10.2) || says(11.6, 13) || says(14.6, 17) ? 0.12 + 0.25 * Math.abs(Math.sin(t * 9)) : 0.05, 0.3 + hear);
    const r = fresh(c.robin);
    sit(r, 0, 0.82, Math.PI, 0.4 * (1 - soft(t, 4.6, 5.4)), 0.4, 0.55 * soft(t, 4.8, 5.4) * (1 - hear) - 0.2 * hear);
    put(s, 'robin', 1, 0.2 - 0.2 * hear, says(5.4, 7) ? 0.12 + 0.25 * Math.abs(Math.sin(t * 8)) : 0.05, 0.2 + hear);
    // The third plate has been there all year
    if (t < 4.8) f.move([[1.9, 1.5, 2.0], [-0.4, 0.95, 0], 38], [[1.6, 1.42, 1.7], [-0.45, 0.95, 0], 36], ease(span(t, 0, 4.8)));
    else if (t < 8.8) f.move([[-0.75, 1.25, -0.35], [0.02, 1.12, 0.75], 34], [[-0.68, 1.22, -0.25], [0.02, 1.12, 0.75], 31], span(t, 4.8, 8.8));
    else if (t < 18.4) f.move([[0.35, 1.22, 0.45], [-1.05, 1.12, 0.0], 32], [[0.1, 1.2, 0.34], [-1.05, 1.13, 0.0], 27], ease(span(t, 8.8, 18.4)));
    else f.move([[0.5, 1.05, 1.35], [0.0, 0.8, -0.24], 40], [[0.32, 0.98, 0.95], [0.0, 0.8, -0.24], 34], ease(span(t, 18.4, 24)));
    if (t > 20.9) f.move([[1.35, 1.32, -0.9], [-0.7, 1.12, 0.3], 38], [[1.2, 1.32, -0.8], [-0.7, 1.13, 0.3], 34], ease(span(t, 20.9, 24.4)));
    f.dark = 1 - soft(t, 0, 1.2) + (t > 24.3 ? 1 : 0);
  },
};

/** For tests and for the poster on the wall: every door open, every door shut. */
export const ALL_TRUE = doorFilm(CHAPTERS, () => true, 'doors-true');
export const ALL_LIES = doorFilm(CHAPTERS, () => false, 'doors-lies');
