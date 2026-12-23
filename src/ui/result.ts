import { flipById } from '../flips';
import { LAST, NIGHTS, RANK_LINE, type Night, type PowerId, type Rank } from '../nights';
import type { Unlock } from '../meta';
import { h } from './dom';
import { grouped, maskIcon, pane } from './hud';
import { FeverText } from './type';

/** What a night of the story came to. */
export interface NightReport {
  night: Night;
  score: number;
  rank: Rank;
  unders: number;
  seconds: number;
  windows: number;
  of: number;
  chain: number;
  nears: number;
  record: boolean;
  /** Won for the first time: something of him woke up. */
  fresh: boolean;
  /** Share of the story behind him, before and after. */
  from: number;
  to: number;
  unlocked: readonly Unlock[];
}

export const clock = (s: number): string => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

/** A score big enough to be proud of. It runs up from nothing and ends with a knock. */
export function countUp(to: number, size: number, tick: () => void, done: () => void): HTMLElement {
  const t = new FeverText(size, { mono: true, weight: 1.6 });
  t.set('0');
  const start = performance.now() + 350;
  const secs = 1.1 + Math.min(1, to / 200000);
  let last = 0;
  const run = (now: number): void => {
    // The screen may be gone before the count is.
    if (!t.el.isConnected && now > start + 200) return;
    const k = Math.min(1, Math.max(0, (now - start) / (secs * 1000)));
    const v = Math.floor(to * (1 - Math.pow(1 - k, 3)));
    t.set(grouped(v));
    if (k > 0 && k < 1 && now - last > 55) {
      last = now;
      tick();
    }
    if (k < 1) requestAnimationFrame(run);
    else done();
  };
  requestAnimationFrame(run);
  return t.el;
}

/** Waking, as a bar that fills. `from` is where it stood before. */
export function wakeBar(from: number, to: number): HTMLElement {
  const fill = h('i', { style: `transform:scaleX(${from})` });
  setTimeout(() => (fill.style.transform = `scaleX(${to})`), 900);
  return h('div', { class: 'wake' }, h('div', { class: 'wake-row' }, h('span', {}, 'Awake'), h('b', {}, `${Math.round(to * 100)}%`)), h('div', { class: 'bar' }, fill));
}

/** Where the strings are tied, in the space of the figure below. */
const KNOTS: Record<PowerId | 'heart', readonly (readonly [number, number])[]> = {
  hands: [[34, 104], [86, 104]], ears: [[42, 40], [78, 40]], voice: [[60, 52]], eyes: [[52, 37], [68, 37]], heart: [[60, 86]],
};
const NAMES: Record<PowerId | 'heart', string> = { hands: 'hands', ears: 'ears', voice: 'voice', eyes: 'eyes', heart: 'the last one' };

/** Him, from above, with whatever strings are still on him. */
export function sleeper(nights: number): HTMLElement {
  const strings = NIGHTS.map((n) => {
    const cut = nights >= n.n;
    return KNOTS[n.part].map(([x, y]) => (cut
      ? `<circle class="free" cx="${x}" cy="${y}" r="4.6"/>`
      : `<path class="string" d="M${x} ${y}L${60 + (x - 60) * 0.35} -14"/><circle class="tied" cx="${x}" cy="${y}" r="3.6"/>`)).join('');
  }).join('');
  const box = h('div', { class: 'sleeper', role: 'img', 'aria-label': `${nights} of ${LAST} strings cut` });
  box.innerHTML = `<svg viewBox="0 -14 120 210"><path class="body" d="M60 20Q78 20 78 41Q78 60 60 62Q42 60 42 41Q42 20 60 20ZM60 66Q84 66 90 82L98 104Q100 112 92 112L82 96V130L80 188Q80 194 74 194Q67 194 67 188L61 136H59L53 188Q53 194 46 194Q40 194 40 188L38 130V96L28 112Q20 112 22 104L30 82Q36 66 60 66Z"/>${strings}</svg>`;
  const left = NIGHTS.filter((n) => nights < n.n).map((n) => NAMES[n.part]);
  return h('div', { class: 'held' }, box, h('p', {}, left.length === 0 ? 'Nothing is holding you.' : `Still tied: ${left.join(', ')}.`));
}

/** One night as a row of pictures: the dreams, then whoever waits. */
export function strip(night: Night, album: Record<string, string>, lit: readonly string[], seen: (id: string) => boolean): HTMLElement {
  return h('span', { class: 'strip' },
    ...night.stops.map(({ id }) => {
      const pic = seen(id) ? album[id] : undefined;
      const f = flipById(id);
      const hex = (n: number): string => `#${n.toString(16).padStart(6, '0')}`;
      const art = h('span', { class: seen(id) ? 'art' : 'art unseen', style: pic ? `background-image:url(${pic})` : seen(id) && f ? `background-color:${hex(f.palette.fog)}` : undefined });
      const w = h('i', { class: lit.includes(id) ? 'pane on lit' : 'pane on' });
      w.innerHTML = pane();
      art.append(w);
      return art;
    }),
    (() => {
      const m = h('span', { class: 'mask' });
      m.innerHTML = maskIcon();
      return m;
    })());
}

export const rankLine = (r: Rank): string => RANK_LINE[r];
