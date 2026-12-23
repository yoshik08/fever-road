import type * as THREE from 'three';
import { ease, easeIn, easeOut, keys, soft, span, wob, type Film, type Frame, type Line, type Shot } from './film';
import { asleep, FRAMES, pose, ROOM, type RoomState } from './room';

/**
 * Between the nights: a string snaps, something of him wakes up, and the two of them get a little closer. The Lull
 * watches, and has less and less to hold.
 */
type Beat = readonly [at: number, name: string];

const SNAP = 4.6;

const WIDE_IN: Frame = [[0.35, 1.34, 2.5], [0.62, 0.98, -0.6], 38];
const LULL: Frame = [[0.28, 1.5, 0.55], [-0.78, 1.84, -0.66], 30];

function bedside(n: 1 | 2 | 3 | 4, seconds: number, lines: readonly Line[], cues: readonly Beat[], act: (f: Shot, t: number, s: RoomState) => void): Film {
  return {
    id: `night-${n}`, seconds, sets: [ROOM], splices: [{ at: 0, set: 0 }], lines,
    cues: [[0, 'amb:room:0.8'], [0.1, 'clock:12'], ...cues],
    play(f, t) {
      const before = asleep(n - 1);
      const after = asleep(n);
      const k = soft(t, SNAP + 0.3, SNAP + 2.4);
      const s: RoomState = {
        ...before, lull: before.lull + (after.lull - before.lull) * soft(t, SNAP + 5, SNAP + 8), hurt: before.hurt + (after.hurt - before.hurt) * soft(t, SNAP, SNAP + 0.5),
        wheel: before.wheel + (after.wheel - before.wheel) * k, turn: before.turn + (after.turn - before.turn) * k, fever: before.fever + (after.fever - before.fever) * k,
        tied: before.tied,
      };
      const cut = [0, 0, 0, 0];
      const c = span(t, SNAP, SNAP + 1.1);
      cut[n - 1] = c;
      if (t >= SNAP + 1.1) s.tied = after.tied;
      act(f, t, s);
      const room = pose(f.w, t, s, cut, f.calm);
      // Before it goes, the string is stretched
      const strain = soft(t, 2.6, SNAP) * (t < SNAP ? 1 : 0);
      f.shake = Math.max(f.shake, strain * 0.25, Math.max(0, 1 - Math.abs(t - SNAP) * 3) * 0.7);
      f.punch = Math.max(0, 1 - Math.abs(t - SNAP) * 6) * 0.7;
      // The Lull takes it personally
      const ouch = Math.max(0, 1 - Math.abs(t - SNAP - 0.25) * 1.6);
      room.lull.open = 0.24 + 0.76 * soft(t, SNAP, SNAP + 0.12) * (1 - 0.35 * soft(t, SNAP + 1.5, SNAP + 3));
      room.lull.glow = 0.55 + ouch * 1.6;
      f.dark = 1 - soft(t, 0, 0.7) + soft(t, seconds - 0.7, seconds);
    },
  };
}

const push = (a: Frame, b: Frame, t: number, t0: number, t1: number, f: Shot): void => f.move(a, b, ease(span(t, t0, t1)));

const HANDS: Film = bedside(1, 16, [
  { at: 6.6, hold: 1.6, text: 'Robin?', who: 'wren' },
  { at: 8.5, hold: 2.4, text: 'You have let go of the wheel.', who: 'wren' },
  { at: 12.1, hold: 3.0, text: 'One string. I have others.', who: 'lull' },
], [[0.8, 'theme:0'], [2.7, 'string:0'], [SNAP, 'snap'], [6.4, 'rustle'], [11.6, 'sting:0']], (f, t, s) => {
  s.care = soft(t, 5.6, 6.5);
  s.talk = (t > 6.6 && t < 7.2) || (t > 8.5 && t < 10.4) ? 1 : 0;
  s.lean = soft(t, 9.2, 10.6);
  if (t < 2.7) push([[-0.1, 1.42, 3.1], [0.2, 1.0, -0.6], 40], WIDE_IN, t, 0, 2.9, f);
  else if (t < 6.4) push([[0.2, 1.46, 0.2], [0.68, 1.12, -0.72], 30], [[0.24, 1.3, 0.12], [0.55, 0.98, -0.72], 27], t, 2.7, 6.4, f);
  else if (t < 8.4) push([[0.74, 1.14, -0.32], [1.52, 1.06, 0.24], 32], [[0.82, 1.13, -0.28], [1.52, 1.07, 0.24], 30], t, 6.4, 8.4, f);
  else if (t < 11.6) push([[0.2, 1.24, 0.42], [0.74, 0.98, -0.5], 36], [[0.3, 1.18, 0.3], [0.8, 0.96, -0.5], 32], t, 8.4, 11.6, f);
  else push(LULL, [[0.12, 1.55, 0.4], [-0.82, 1.84, -0.66], 25], t, 11.6, 16, f);
});

const EARS: Film = bedside(2, 17, [
  { at: 6.9, hold: 2.0, text: 'You are listening. You always turn your head.', who: 'wren' },
  { at: 9.4, hold: 2.4, text: 'Then I will start again from the jellyfish.', who: 'wren' },
  { at: 13.2, hold: 3.0, text: 'Let her talk. It is only noise.', who: 'lull' },
], [[0.6, 'theme:0'], [2.7, 'string:1'], [SNAP, 'snap'], [SNAP + 0.5, 'theme:5'], [12.7, 'sting:0'], [11.5, 'page']], (f, t, s) => {
  s.care = soft(t, 6.0, 6.8) * (1 - soft(t, 11.2, 12));
  s.talk = (t > 6.9 && t < 8.8) || (t > 9.4 && t < 11.4) ? 1 : 0;
  s.smile = soft(t, 9, 10);
  if (t < 2.7) push([[1.0, 1.36, 2.6], [1.0, 1.0, -0.5], 36], [[0.9, 1.3, 2.0], [1.1, 1.0, -0.5], 34], t, 0, 2.9, f);
  else if (t < 6.6) push([[0.82, 1.28, 0.02], [1.08, 0.94, -0.72], 27], [[0.92, 1.2, 0.04], [1.08, 0.93, -0.72], 25], t, 2.7, 6.6, f);
  else if (t < 12.7) push([[0.68, 1.1, -0.2], [1.52, 1.06, 0.24], 34], [[0.8, 1.12, -0.24], [1.52, 1.07, 0.24], 30], t, 6.6, 12.7, f);
  else push(LULL, [[0.12, 1.55, 0.4], [-0.82, 1.84, -0.66], 25], t, 12.7, 17, f);
});

const VOICE: Film = bedside(3, 17.5, [
  { at: 6.5, hold: 1.6, text: 'Keith.', who: 'robin' },
  { at: 9.0, hold: 1.5, text: '...What?', who: 'wren' },
  { at: 11.0, hold: 2.2, text: 'Five days, and that is what I get.', who: 'wren' },
  { at: 14.0, hold: 2.8, text: 'That is not even a word.', who: 'lull' },
], [[2.7, 'string:2'], [SNAP, 'snap'], [SNAP + 1.0, 'breath'], [8.6, 'rustle'], [12.2, 'chime'], [13.6, 'sting:0']], (f, t, s) => {
  s.mouth = 0.05 + 0.75 * Math.max(0, 1 - Math.abs(t - 6.7) * 4) + 0.45 * Math.max(0, 1 - Math.abs(t - 6.98) * 6) + 0.25 * soft(t, SNAP + 0.4, SNAP + 1.2) * (1 - soft(t, 7.2, 7.8));
  s.care = soft(t, 7.0, 7.4);
  s.talk = (t > 9 && t < 9.5) || (t > 11 && t < 12.8) ? 1 : 0;
  s.smile = soft(t, 10.2, 11.2);
  if (t < 2.7) push([[1.5, 1.6, 2.3], [1.2, 1.0, -0.4], 38], [[1.3, 1.45, 1.8], [1.15, 0.98, -0.5], 36], t, 0, 2.9, f);
  else if (t < 8.4) push([[0.62, 1.2, -0.12], [1.03, 0.92, -0.72], 27], [[0.68, 1.12, -0.18], [1.03, 0.91, -0.72], 25], t, 2.7, 7.4, f);
  else if (t < 13.6) push([[0.78, 1.12, -0.3], [1.52, 1.07, 0.24], 31], [[0.86, 1.13, -0.28], [1.52, 1.08, 0.24], 28], t, 8.4, 13.6, f);
  else push(LULL, [[0.12, 1.55, 0.4], [-0.82, 1.84, -0.66], 25], t, 13.6, 17.5, f);
});

const EYES: Film = bedside(4, 17, [
  { at: 8.0, hold: 2.0, text: 'Oh. There you are.', who: 'wren' },
  { at: 10.4, hold: 1.9, text: 'Stay. Stay with me. Look at me.', who: 'wren' },
  { at: 13.0, hold: 2.6, text: 'No.', who: 'lull' },
], [[2.7, 'string:3'], [SNAP, 'snap'], [SNAP + 0.9, 'breath'], [7.4, 'theme:0'], [12.5, 'shh'], [12.75, 'sting:2'], [14.6, 'rush']], (f, t, s) => {
  s.lids = 1.02 - 0.8 * Math.max(0, Math.min(1, soft(t, 5.6, 6.3) - 0.8 * Math.max(0, 1 - Math.abs(t - 6.6) * 5)));
  s.care = soft(t, 6.4, 7.0);
  s.lean = soft(t, 6.8, 8.0);
  s.talk = (t > 8 && t < 9.2) || (t > 10.4 && t < 12.1) ? 1 : 0;
  s.smile = soft(t, 7.6, 8.6) * (1 - soft(t, 10.2, 10.6));
  if (t < 2.7) push([[1.1, 2.1, 0.9], [1.05, 0.9, -0.7], 38], [[1.1, 1.9, 0.6], [1.05, 0.9, -0.7], 34], t, 0, 2.9, f);
  else if (t < 7.2) push([[0.86, 1.5, -0.36], [1.04, 0.92, -0.72], 26], [[0.92, 1.42, -0.42], [1.05, 0.93, -0.72], 23], t, 2.7, 7.2, f);
  else {
    // Through his own eyes: her face, then the other one
    const blur = 1 - soft(t, 7.2, 8.6);
    f.move([[1.02, 1.0, -0.62], [1.42, 1.16, 0.16], 44, -0.42], [[1.02, 1.02, -0.6], [1.42, 1.18, 0.14], 40, -0.3], ease(span(t, 7.2, 12.4)));
    f.warp = blur * 1.6;
    f.lids = Math.max(blur * 0.55, Math.max(0, 1 - Math.abs(t - 9.7) * 6) * 0.9, keys(t, [[12.9, 0], [14.6, 0.1], [15.6, 1]]));
    f.fever = 0.5;
    const grab = easeIn(span(t, 12.6, 14.9));
    if (t > 12.5) {
      f.look.lerp(V.set(0.2, 1.6, -0.62), soft(t, 12.5, 12.95));
      f.roll = -0.3 * (1 - soft(t, 12.5, 12.95));
      s.hurt = 0.8;
      f.shake = 0.3 + grab * 0.6;
      s.lull = 1;
    }
  }
});

import { Vector3 } from 'three';
const V: THREE.Vector3 = new Vector3();

/** After the scene of the eyes the mask itself has to come close; its own pose is overruled here. */
const eyesPlay = EYES.play;
EYES.play = (f, t) => {
  eyesPlay(f, t);
  if (t < 12.4) return;
  const k = easeIn(span(t, 12.5, 15.4));
  const w = f.w;
  const x = -0.75 + k * 1.52;
  const y = 1.86 - k * 0.72;
  for (const n of ['lull.mask', 'lull.veil']) w.place(n, x, y, -0.62 + wob(t, 2) * 0.02, 1.35 + k * 0.2, 0.3 - k * 0.5, -0.12, 0.36);
};

export const BEDSIDES: readonly Film[] = [HANDS, EARS, VOICE, EYES];

// ------------------------------------------------------------------ the last string

/** The Lull is beaten. What holds him now is his own hand. */
export const LAST_STRING: Film = {
  id: 'last-string', seconds: 19, sets: [ROOM], splices: [{ at: 0, set: 0 }],
  lines: [
    { at: 1.0, hold: 2.6, text: 'Who will look after you?', who: 'lull' },
    { at: 4.2, hold: 2.4, text: 'It was only supposed to be quiet.', who: 'lull' },
    { at: 9.4, hold: 2.6, text: 'It is nearly morning. The window is on.', who: 'wren' },
    { at: 13.4, hold: 2.4, text: 'You know the way from here.', who: 'wren' },
  ],
  cues: [[0, 'amb:room:0.8'], [0.4, 'sting:0'], [6.9, 'snap'], [7.0, 'chime'], [8.8, 'theme:0'], [12.6, 'birds'], [13, 'amb:dawn:0.5']],
  out: { how: 'bleed', secs: 1.6 },
  play(f, t) {
    const go = soft(t, 6.9, 9.4);
    const s: RoomState = { ...asleep(4), lull: 0.44 * (1 - go), hurt: 0.8 + 0.2 * go, fever: 0.25, dawn: 0.32 * soft(t, 11, 19), turn: 0.6, care: soft(t, 8.6, 9.3), lean: soft(t, 12.5, 14), talk: (t > 9.4 && t < 11.6) || (t > 13.4 && t < 15.2) ? 1 : 0, smile: soft(t, 13, 14.5) * 0.5 };
    const room = pose(f.w, t, s, [], f.calm);
    room.lull.open = 0.5 * (1 - soft(t, 4, 6.8));
    room.lull.glow = 0.5 + 2 * Math.max(0, 1 - Math.abs(t - 6.95) * 3);
    room.lull.look.set(0.4, -0.9);
    if (t < 7.4) push([[0.0, 1.62, 0.5], [-0.95, 1.86, -0.62], 30], [[-0.12, 1.7, 0.2], [-0.98, 1.88, -0.62], 24], t, 0, 7.4, f);
    else if (t < 12.4) push([[0.74, 1.14, -0.32], [1.52, 1.06, 0.24], 32], [[0.84, 1.13, -0.28], [1.52, 1.07, 0.24], 29], t, 7.4, 12.4, f);
    else push(FRAMES.wide as unknown as Frame, [[-0.4, 1.5, 0.9], [-0.4, 1.68, -1.4], 30], t, 12.4, 19, f);
    f.dark = 1 - soft(t, 0, 0.8);
    f.white = 0.5 * easeIn(span(t, 17.2, 19));
    void easeOut;
  },
};
