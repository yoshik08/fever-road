import type { Game } from '../game';
import type { FlipPlan } from '../sim/director';
import { MAX_LUCIDITY, SLIPS } from '../sim/sim';
import { labelOf } from '../core/bindings';
import type { StepId } from '../sim/lesson';
import type { SimEvent } from '../sim/types';
import { clamp } from '../core/math';
import { CALLS, DRIVE_HOME, HURT, LEAKS, lesson, LULL, MEMORY, MORE, REACT, SURFACE, TRUTH, VOICE } from '../story';
import { LESSON_STEPS } from '../sim/lesson';
import { h } from './dom';
import { FeverText } from './type';

const eye = (): string =>
  '<svg viewBox="0 0 40 24"><path class="lid" d="M2 12Q20 -6 38 12Q20 30 2 12Z"/><circle class="iris" cx="20" cy="12" r="6.4"/><circle class="pupil" cx="20" cy="12" r="2.8"/><path class="shut" d="M2 12Q20 22 38 12M8 16.4L5.6 20M15 18.6L14 22.6M25 18.6L26 22.6M32 16.4L34.4 20"/></svg>';

/** The lit window, as a sign: dark until this dream's memory is found. */
export const pane = (): string => '<svg viewBox="0 0 22 26"><rect class="g" x="2.5" y="2.5" width="17" height="21"/><path class="f" d="M2 2H20V24H2ZM11 2V24M2 13H20"/></svg>';

/** Whoever waits at the end of the night. */
export const maskIcon = (): string => '<svg viewBox="0 0 24 30"><path class="f" d="M12 1Q22 1 22 12Q22 21 12 29Q2 21 2 12Q2 1 12 1Z"/><path class="e" d="M5.5 12.5Q8 15 10.4 12.5M13.6 12.5Q16 15 18.5 12.5M10 21.5Q12 20.4 14 21.5"/></svg>';

/** 12 480 */
export const grouped = (n: number): string => Math.floor(n).toString().replace(/\B(?=(\d{3})+$)/g, ' ');

/** Names for chains worth talking about, and the colour they burn in. */
const HEAT: readonly (readonly [from: number, name: string, color: string])[] = [
  [40, 'unwakeable', '#ffffff'], [25, 'incandescent', '#fff36b'], [15, 'delirious', '#ff5ad8'], [9, 'feverish', '#ff5a2a'], [5, 'restless', '#ffb35c'], [0, '', '#f6efe4'],
];
const heatOf = (n: number): (typeof HEAT)[number] => HEAT.find(([from]) => n >= from) as (typeof HEAT)[number];

/** In-run display. Both screen edges are gauges: fever on the left, boost on the right. */
export class Hud {
  readonly el = h('div', { class: 'hud', 'aria-hidden': 'true' });
  private score = new FeverText(54, { mono: true, weight: 1.75 });
  private links = new FeverText(46, { mono: true, weight: 1.9 });
  private pot = h('b');
  private heatName = h('span');
  private fuse = h('i');
  private chainBox = h('div', { class: 'chain' }, this.links.el, h('div', {}, this.pot, this.heatName), h('div', { class: 'bar' }, this.fuse));
  private chainOff = 0;
  /** The night as a line: one window per dream, somebody at the end. */
  private track = h('div', { class: 'track' });
  private rail = h('i');
  private stops: HTMLElement[] = [];
  private slips: HTMLElement[] = [];
  private slipBox = h('div', { class: 'slips' });
  private under = h('div', { class: 'under' });
  private underOff = 0;
  private called = '';
  private temp = new FeverText(19, { mono: true, weight: 1.9, className: 'temp' });
  private mult = h('span', { class: 'mult' });
  private eyes: HTMLElement[] = [];
  private mercury = h('i');
  private juice = h('i');
  private edgeL = h('div', { class: 'edge left' }, this.mercury);
  private edgeR = h('div', { class: 'edge right' }, this.juice);
  private title = h('div', { class: 'flipname' });
  private quest = h('div', { class: 'quest' });
  private questFill = h('i');
  private questText = h('span');
  private caption = h('div', { class: 'caption', role: 'status' });
  private pops: HTMLElement[] = [];
  private popAt = 0;
  private next = 0;
  private shown = 0;
  private captionAt = 9;
  private captionOff = 0;
  private titleOff = 0;
  private titleAt = 0;
  private showTitle: (() => void) | null = null;
  private word = new FeverText(56, { weight: 1.7, color: '#f6efe4' });
  private growing = '';
  private grownAt = 0;
  private window = h('span', { class: 'pane' });
  private teach = h('div', { class: 'teach' });
  private teaching = '';
  private recent: string[] = [];
  /** Captions that must not be talked over until this moment. */
  private hush = 0;
  private told = 0;
  private quietUntil: Record<string, number> = {};
  private bossBar = h('div', { class: 'boss' });
  private bossFill = h('i');
  private bossName = h('span');

  constructor(private game: Game) {
    // The first drawing on a canvas starts the browser's 2D machinery, so do it while booting.
    this.score.set('0');
    this.temp.set('37.0°');
    for (let i = 5; i > 0; i--) this.edgeL.append(h('b', { style: `bottom:${i * 20 - 20}%` }, String(36 + i)));
    const lids = h('div', { class: 'lids' });
    this.links.set('×1');
    for (let i = 0; i < SLIPS; i++) {
      const d = h('i');
      this.slips.push(d);
      this.slipBox.append(h('span', {}, d));
    }
    this.slipBox.append(h('small'));
    for (let i = 0; i < MAX_LUCIDITY + 1; i++) {
      const e = h('span', { class: 'eye' });
      e.innerHTML = eye();
      this.eyes.push(e);
      lids.append(e);
    }
    this.window.innerHTML = pane();
    lids.append(this.window);
    this.quest.append(this.questText, h('div', { class: 'bar' }, this.questFill));
    this.bossBar.append(this.bossName, h('div', { class: 'bar' }, this.bossFill));
    const pops = h('div', { class: 'pops' });
    for (let i = 0; i < 8; i++) {
      const p = h('div', { class: 'pop' });
      this.pops.push(p);
      pops.append(p);
    }
    this.el.append(
      this.edgeL, this.edgeR, this.teach, h('div', { class: 'tl' }, this.score.el, h('div', { class: 'row' }, this.temp.el, this.mult), this.chainBox), this.track, this.slipBox, lids, this.quest, this.bossBar, this.title, pops, this.under, this.caption,
    );
  }

  show(on: boolean): void {
    this.el.classList.toggle('on', on);
  }

  reset(): void {
    this.shown = this.game.sim.score;
    this.chainOff = this.underOff = 0;
    this.soon = null;
    this.chainBox.className = 'chain';
    this.under.className = 'under';
    this.lay();
    this.rule = '';
    this.hush = 0;
    this.told = 0;
    this.teaching = '';
    this.teach.className = 'teach';
    this.captionAt = this.game.time + 5;
    this.captionOff = 0;
    this.caption.classList.remove('on');
    this.quest.className = 'quest';
    this.bossBar.classList.remove('on');
    for (const p of this.pops) p.classList.remove('go');
  }

  /** Draws the track of tonight's route, or none in an endless dream. */
  private lay(): void {
    const g = this.game.sim;
    const night = this.game.night;
    this.el.classList.toggle('story', night !== null);
    this.stops = [];
    if (!night) {
      this.track.replaceChildren();
      return;
    }
    const all = [...night.stops.map((s) => s.id), night.boss];
    this.stops = all.map((id, i) => {
      const e = h('span', { class: i === all.length - 1 ? 'stop mask' : 'stop pane on', style: `left:${(i / (all.length - 1)) * 100}%` });
      e.innerHTML = i === all.length - 1 ? maskIcon() : pane();
      return e;
    });
    void g;
    this.track.replaceChildren(h('small', {}, `Night ${night.n}`), h('div', { class: 'line' }, this.rail), h('div', { class: 'stops' }, ...this.stops));
  }

  /** The strings have him. */
  sunk(times: number): void {
    this.under.replaceChildren(h('b', {}, 'Pulled under'), h('span', {}, SURFACE[(times * 7 + this.told) % SURFACE.length] as string));
    this.under.className = 'under on';
    this.underOff = performance.now() + 1500;
    this.title.classList.remove('on');
    this.caption.classList.remove('on');
    this.captionOff = 0;
    this.showTitle = null;
  }

  flip(plan: FlipPlan): void {
    this.called = '';
    if (plan.index === 0) {
      this.showTitle = null;
      this.title.className = 'flipname';
      return;
    }
    const mods = plan.mods.map((m) => m.name).join(' + ');
    const name = plan.flip.name;
    this.title.className = 'flipname';
    // Only once the new world has landed: the change itself is worth watching, and laying out text costs a frame.
    this.titleAt = performance.now() + 760;
    this.showTitle = () => {
      this.word.fit(name, Math.min(62, Math.max(30, innerWidth * 0.046)), Math.min(innerWidth * 0.78, 940));
      this.word.grow(name, 0.02);
      this.growing = name;
      this.grownAt = performance.now();
      this.title.replaceChildren(this.word.el, h('p', {}, plan.flip.tagline), ...(mods ? [h('p', { class: 'mods' }, `+ ${mods}`)] : []));
      this.title.classList.add('on');
      this.titleOff = this.game.time + 3.1;
    };
    this.captionAt = this.game.time + 7 + Math.random() * 9;
  }

  private questOff = 0;
  private rule = '';
  private ruleAt = 0;

  /** Shows a flip's rule once its title has had a moment. */
  explain(text: string, wait = 1.9): void {
    this.rule = text;
    this.ruleAt = this.game.time + wait;
  }

  /** `plain` is her real voice, `memory` a lit window. Both outrank jokes. */
  say(text: string, seconds = 4.2, kind: '' | 'plain' | 'memory' | 'lull' = ''): void {
    const now = this.game.time;
    if (!this.game.save.settings.captions && kind !== 'memory') return;
    if (now < this.hush && kind !== 'memory') return;
    this.caption.textContent = text;
    this.caption.className = `caption on ${kind}`;
    this.captionOff = now + seconds;
    if (kind) this.hush = now + seconds;
  }

  /** Something nobody has heard for a while. */
  private fresh(list: readonly string[]): string {
    const left = list.filter((l) => !this.recent.includes(l));
    const from = left.length > 0 ? left : list;
    const line = from[Math.floor(Math.random() * from.length)] as string;
    this.recent.push(line);
    if (this.recent.length > 70) this.recent.shift();
    return line;
  }

  /** A remark about something that just happened, if it is not the tenth one this minute. */
  private react(kind: keyof typeof REACT, chance: number, rest = 14): void {
    const now = this.game.time;
    if (now < (this.quietUntil[kind] ?? 0) || Math.random() > chance) return;
    this.quietUntil[kind] = now + rest;
    this.say(this.fresh(REACT[kind]), 3.4);
    this.captionAt = Math.max(this.captionAt, now + 7);
  }

  /** What the voice says when nothing in particular is going on. */
  private mutter(): string | null {
    const lit = this.game.save.memories.length;
    const id = this.game.sim.flip.def.id;
    // The further along, the more often she gets through as herself.
    const leaks = LEAKS.filter(([n]) => n <= lit).map(([, l]) => l);
    if (leaks.length > 0 && Math.random() < 0.12 + lit * 0.008) {
      this.say(this.fresh(leaks), 4.6, 'plain');
      return null;
    }
    const own = [...(MORE[id] ?? []), ...(this.game.sim.flip.def.captions ?? [])];
    return this.fresh(own.length > 0 && Math.random() < 0.68 ? own : VOICE);
  }

  pop(text: string, kind = ''): void {
    const p = this.pops[this.popAt++ % this.pops.length] as HTMLElement;
    p.textContent = text;
    p.className = `pop ${kind}`;
    void p.offsetWidth;
    p.style.setProperty('--dx', `${(Math.random() - 0.5) * 120}px`);
    p.classList.add('go');
  }

  event(e: SimEvent): void {
    const g = this.game.sim;
    const pts = (n: number): string => `+${Math.round(n * g.multiplier)}`;
    switch (e.type) {
      case 'chain':
        this.linked(e.n, e.pot);
        break;
      case 'bank':
        this.chainBox.className = 'chain on paid';
        this.pot.textContent = `+${grouped(e.points)}`;
        this.heatName.textContent = e.n >= 5 ? 'kept' : '';
        this.chainOff = performance.now() + 900;
        this.score.color(heatOf(e.n)[2]);
        this.scoreHot = performance.now() + 700;
        break;
      case 'broken':
        this.chainBox.className = 'chain on lost';
        this.heatName.textContent = 'gone';
        this.chainOff = performance.now() + 800;
        break;
      case 'phase':
        this.pop(`straight through ${pts(250)}`, 'cool');
        break;
      case 'shout':
        this.pop('OUT OF THE WAY', 'huge');
        break;
      case 'weak':
        this.say(`${e.lit} windows lit on the way here. It starts ${e.off} ${e.off === 1 ? 'hit' : 'hits'} weaker.`, 5, 'plain');
        break;
      case 'near':
        this.pop(`${e.over ? 'over it' : 'close'} ${pts(100)}`);
        this.react('close', 0.16, 26);
        break;
      case 'crash':
        if (!e.fatal) this.react(g.lucidity === 1 ? 'lastEye' : 'crash', g.lucidity === 1 ? 1 : 0.6, 6);
        break;
      case 'eye':
        this.pop('an eye opens', 'cool');
        break;
      case 'rail':
        this.react('rail', 0.12, 50);
        break;
      case 'boost':
        if (!e.on && g.car.boost < 0.02) this.react('empty', 0.4, 45);
        break;
      case 'rings':
        if (e.count === e.of) {
          this.pop(`all ${e.of} rings ${pts(600)}`, 'shard');
          this.react('rings', 0.5, 20);
        } else if (e.count === 0) this.react('noRings', 0.6, 30);
        break;
      case 'lesson':
        this.lesson(e.step as StepId, e.phase);
        break;
      case 'land':
        if (e.air > 0.95) {
          this.pop(`${e.air.toFixed(1)} s of air ${pts(e.air * 120)}`, 'cool');
          if (e.air > 1.9) this.react('air', 0.4, 40);
        }
        break;
      case 'smash':
        this.pop(`crumbs ${pts(250)}`, 'hot');
        break;
      case 'pickup':
        if (e.kind === 'memory') this.remember();
        else if (e.kind === 'shard') this.pop('dream shard', 'shard');
        else if (e.kind === 'ring') this.pop(pts(150), 'cool');
        break;
      case 'door':
        this.pop('a door. of course', 'shard');
        break;
      case 'delirium':
        if (e.on) {
          this.pop('delirium', 'huge');
          this.react('delirium', 0.8, 5);
        }
        break;
      case 'fall':
        if (!e.fatal) this.react('fall', 0.9, 4);
        break;
      case 'challenge': {
        const def = g.challenge?.def;
        if (e.phase === 'start' && def) {
          this.questText.textContent = def.title;
          this.quest.className = 'quest on';
        } else {
          this.quest.className = `quest ${e.phase}`;
          this.questOff = this.game.time + 1.1;
          if (e.phase === 'won') this.pop('granted', 'shard');
        }
        break;
      }
      case 'boss':
        if (e.phase === 'dead') {
          this.pop('it was only a dream', 'huge');
          const truth = TRUTH[g.flip.def.id];
          if (truth) this.say(truth, 6.5, 'plain');
        }
        else {
          this.pop('hit', 'hot');
          if (g.flip.def.id === 'bosslull') this.taunt(HURT[Math.min(HURT.length - 1, g.bossMax - e.hp - 1)] as string, 0.3, 2.6);
        }
        break;
      default:
        break;
    }
  }

  private linked(n: number, pot: number): void {
    const [, name, color] = heatOf(n);
    this.links.set(`×${n}`, color);
    this.pot.textContent = grouped(pot);
    this.heatName.textContent = name;
    this.chainOff = 0;
    // Two identical animations, so that every link starts one afresh without asking for the layout.
    this.chainBox.className = `chain on ${n % 2 ? 'kick' : 'kick2'}${n >= 9 ? ' hot' : ''}`;
  }
  private scoreHot = 0;

  /** A window has been reached: the world goes quiet and she says it as it was. */
  private remember(): void {
    const id = this.game.sim.flip.def.id;
    const text = MEMORY[id];
    if (!text) {
      this.say('Good. That was only a practice one. The real ones have something in them.', 5.5, 'memory');
      return;
    }
    const known = this.game.save.memories.includes(id);
    this.pop(known ? 'you know this one' : 'a window lights up', 'shard');
    this.say(text, Math.min(9, 4 + text.length * 0.035), 'memory');
    this.captionAt = this.game.time + 15;
  }

  private lesson(step: StepId, phase: 'start' | 'done'): void {
    if (phase === 'done') {
      this.teach.classList.add('done');
      return;
    }
    const i = this.game.input;
    const { do: what, why } = lesson(step, i.map, i.usingTouch ? 'touch' : i.usingPad ? 'pad' : 'keys');
    const at = LESSON_STEPS.indexOf(step);
    this.teaching = step;
    this.teach.replaceChildren(h('b', {}, what), h('p', {}, why), h('div', { class: 'dots' }, ...LESSON_STEPS.map((_, k) => h('i', { class: k < at ? 'past' : k === at ? 'now' : '' }))), h('small', {}, i.usingTouch ? '' : 'Enter skips this'));
    this.teach.className = `teach on ${step === 'eyes' ? 'to-eyes' : step === 'fever' ? 'to-fever' : ''}`;
    this.el.classList.toggle('show-eyes', step === 'eyes');
    this.el.classList.toggle('show-fever', step === 'fever');
  }

  update(now: number): void {
    const g = this.game.sim;
    if (this.showTitle && now > this.titleAt) {
      this.showTitle();
      this.showTitle = null;
    }
    if (this.growing) {
      const t = (now - this.grownAt) / 750;
      this.word.grow(this.growing, 1 - Math.pow(1 - Math.min(t, 1), 3));
      if (t >= 1) this.growing = '';
    }
    if (this.titleOff > 0 && this.game.time > this.titleOff) {
      this.titleOff = 0;
      this.title.classList.remove('on');
    }
    if (this.questOff > 0 && this.game.time > this.questOff) {
      this.questOff = 0;
      if (!this.game.sim.challenge) this.quest.className = 'quest';
    }
    if (this.soon && this.game.time > this.soon.at) {
      this.say(this.soon.text, this.soon.hold, 'lull');
      this.captionAt = Math.max(this.captionAt, this.game.time + this.soon.hold + 5);
      this.soon = null;
    }
    if (this.rule && this.game.time > this.ruleAt) {
      this.say(this.rule, 5.6);
      this.rule = '';
    }
    if (this.captionOff > 0 && this.game.time > this.captionOff) {
      this.captionOff = 0;
      this.caption.classList.remove('on');
    }
    if (this.game.phase === 'drive' && this.game.time > this.captionAt && this.captionOff === 0) {
      const line = this.game.mode === 'dream' || g.lesson?.over ? this.mutter() : null;
      if (line) this.say(line);
      this.captionAt = this.game.time + 9 + Math.random() * 9;
    }
    if (this.teaching && (g.lesson?.over ?? true)) {
      this.teaching = '';
      this.teach.className = 'teach';
      this.el.classList.remove('show-eyes', 'show-fever');
    }
    // The last road has a script, and nobody to interrupt it.
    if (g.homeward && g.flip.def.kind === 'finale') {
      const next = DRIVE_HOME[this.told];
      if (next && g.flip.t > next[0]) {
        this.told++;
        this.hush = 0;
        this.say(next[1], 6.6, 'plain');
      }
    }
    if (this.underOff > 0 && now > this.underOff) {
      this.underOff = 0;
      this.under.className = 'under';
    }
    if (this.chainOff > 0 && now > this.chainOff) {
      this.chainOff = 0;
      if (g.chain === 0) this.chainBox.className = 'chain';
    }
    if (this.scoreHot > 0 && now > this.scoreHot) {
      this.scoreHot = 0;
      this.score.color('#ffffff');
    }
    if (g.chain > 0) this.fuse.style.transform = `scaleX(${clamp(g.chainT / g.chainMax, 0, 1)})`;
    if (now < this.next) return;
    this.next = now + 50;
    this.follow();
    const id = g.flip.def.id;
    const has = g.flip.def.kind === 'normal';
    const lit = has && (g.flip.remembered || this.game.save.memories.includes(id));
    const ahead = has && !g.flip.remembered && g.entities.some((e) => e.kind === 'memory' && e.hit < 0 && e.s > g.car.s);
    this.window.className = `pane ${has || (g.lesson && !g.lesson.over) ? 'on' : ''} ${lit ? 'lit' : ''} ${ahead ? 'near' : ''}`;
    if (has && !g.flip.remembered && g.entities.some((e) => e.kind === 'memory' && e.passed)) this.react('missed', 1, 30);
    this.shown += (g.score - this.shown) * 0.4;
    if (g.score - this.shown < 2) this.shown = g.score;
    this.score.set(grouped(this.shown));
    const wild = g.delirium > 0;
    this.temp.set(`${wild ? '42.0' : g.fever.toFixed(1)}°`, wild ? '#fff36b' : g.fever > 40 ? '#ff5a2a' : g.fever > 38.5 ? '#ffb35c' : '#ffffff');
    const m = `×${g.multiplier.toFixed(1)}`;
    if (this.mult.textContent !== m) this.mult.textContent = m;
    this.el.classList.toggle('wild', wild);
    this.mercury.style.transform = `scaleY(${wild ? g.delirium / 8 : clamp((g.fever - 36.9) / 5.1, 0.01, 1)})`;
    this.edgeL.classList.toggle('warm', g.fever > 38.5 && g.fever <= 40);
    this.edgeL.classList.toggle('hot', g.fever > 40);
    this.juice.style.transform = `scaleY(${clamp(g.car.boost, 0.004, 1)})`;
    this.edgeR.classList.toggle('empty', g.car.boostLock || g.car.boost < 0.06);
    this.eyes.forEach((e, i) => {
      e.classList.toggle('closed', i >= g.lucidity);
      e.hidden = i >= g.maxLucidity;
    });
    if (g.powers.slip) this.slips.forEach((d, i) => (d.style.transform = `scaleY(${clamp(g.car.charge - i, 0, 1)})`));
    const c = g.challenge;
    if (c) this.questFill.style.transform = `scaleX(${clamp(c.def.progress(g, c.mem, c.t), 0, 1)})`;
    const boss = g.bossMax > 0 && g.bossHp > 0;
    this.bossBar.classList.toggle('on', boss);
    if (boss) {
      this.bossName.textContent = g.flip.def.name;
      this.bossFill.style.transform = `scaleX(${g.bossHp / g.bossMax})`;
    }
  }

  /** Track, slips and Wren's directions. Twenty times a second is plenty. */
  private follow(): void {
    const g = this.game.sim;
    this.slipBox.classList.toggle('on', g.powers.slip && !g.homeward);
    if (g.powers.slip) {
      const i = this.game.input;
      const key = labelOf(i.usingPad ? (i.map.slip[3] ?? '') : (i.map.slip.find(Boolean) ?? ''));
      const small = this.slipBox.lastElementChild as HTMLElement;
      if (small.textContent !== key) small.textContent = key;
    }
    const night = this.game.night;
    if (night && this.stops.length > 0) {
      const at = this.game.stop;
      const f = g.flip;
      const inside = f.plan.index === 0 || g.final ? 0 : clamp(f.t / f.plan.duration, 0, 1);
      this.rail.style.transform = `scaleX(${clamp((at + inside) / (this.stops.length - 1), 0, 1)})`;
      this.stops.forEach((e, i) => {
        const id = night.stops[i]?.id;
        const lit = id !== undefined && (this.game.save.memories.includes(id) || g.stats.memories.includes(id));
        const cls = `stop ${id === undefined ? 'mask' : 'pane on'} ${i < at ? 'past' : i === at && f.plan.index > 0 ? 'now' : ''} ${lit ? 'lit' : ''}`;
        if (e.className !== cls) e.className = cls;
      });
    }
    // With his ears free he is told which way the window is.
    if (g.powers.magnet && !g.flip.remembered) {
      const e = g.entities.find((x) => x.kind === 'memory' && x.hit < 0 && x.s > g.car.s);
      if (e && e.s - g.car.s < g.car.speed * 3.6 && this.called !== String(e.id)) {
        this.called = String(e.id);
        const dx = g.dx(e.x);
        this.say(this.fresh(CALLS[Math.abs(dx) < 2 ? 'ahead' : dx < 0 ? 'left' : 'right']), 2.6, 'plain');
      }
    }
  }

  private soon: { at: number; text: string; hold: number } | null = null;

  /** The Lull has something to say, `wait` seconds from now. */
  taunt(text: string, wait = 0, hold = 4.4): void {
    this.soon = { at: this.game.time + wait, text, hold };
  }

  /** One of its lines for this night. */
  whisper(night: number, wait: number): void {
    const lines = LULL[night - 1];
    if (lines) this.taunt(this.fresh(lines), wait);
  }
}
