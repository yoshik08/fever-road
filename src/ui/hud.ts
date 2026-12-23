import type { Game } from '../game';
import type { FlipPlan } from '../sim/director';
import { labelOf, PAD_SLOT } from '../core/bindings';
import type { StepId } from '../sim/lesson';
import type { SimEvent } from '../sim/types';
import { clamp } from '../core/math';
import { CALLS, CAUGHT, DRIVE_HOME, HURT, LEAKS, lesson, LULL, MEMORY, MORE, REACT, SURFACE, TRUTH, VOICE } from '../story';
import { LESSON_STEPS } from '../sim/lesson';
import { chapterOf, SLAMMED } from '../doors';
import { h } from './dom';
import { FeverText, strokeWord } from './type';

/** A door, as a sign: dark until he has been through it. */
export const pane = (): string => '<svg viewBox="0 0 22 26"><rect class="g" x="3.5" y="1.5" width="15" height="23"/><path class="f" d="M3 1H19V25H3ZM7 5H15V12H7ZM15.4 15.6V16.6"/></svg>';

/** Whoever waits at the end of the night. */
export const maskIcon = (): string => '<svg viewBox="0 0 24 30"><path class="f" d="M12 1Q22 1 22 12Q22 21 12 29Q2 21 2 12Q2 1 12 1Z"/><path class="e" d="M5.5 12.5Q8 15 10.4 12.5M13.6 12.5Q16 15 18.5 12.5M10 21.5Q12 20.4 14 21.5"/></svg>';

/** 12 480 */
export const grouped = (n: number): string => Math.floor(n).toString().replace(/\B(?=(\d{3})+$)/g, ' ');

/** Names for chains worth talking about, and the colour they burn in. */
const HEAT: readonly (readonly [from: number, name: string, color: number])[] = [
  [40, 'unwakeable', 0xffffff], [25, 'incandescent', 0xfff36b], [15, 'delirious', 0xff7ae0], [9, 'feverish', 0xff7a4a], [5, 'restless', 0xffb35c], [0, '', 0xfff3df],
];
const heatOf = (n: number): (typeof HEAT)[number] => HEAT.find(([from]) => n >= from) as (typeof HEAT)[number];

/** What hammering the boost sounds like from the back seat. */
const HURRY: Record<number, string> = { 6: 'faster', 12: 'faster faster', 20: 'late late late', 32: 'the wheels are talking', 48: 'who are you running from' };
const STITCHES = 16;
/** Size and colour of the words that fly off the car. */
const POPS: Record<string, [size: number, color: string]> = { '': [18, '#fff3df'], cool: [18, '#b8efff'], hot: [18, '#ffb08a'], shard: [24, '#ffd6fb'], door: [46, '#ffcf8a'], huge: [92, '#fff36b'] };

/** In-run display. What hangs and stands about are toys (`render/toys.ts`); this feeds them, and does the talking. */
export class Hud {
  readonly el = h('div', { class: 'hud', 'aria-hidden': 'true' });
  private chainOff = 0;
  private under = h('div', { class: 'under' });
  private underOff = 0;
  private called = '';
  private title = h('div', { class: 'flipname' });
  private quest = h('div', { class: 'quest' });
  private stitches: HTMLElement[] = [];
  private sewn = -1;
  private questText = new FeverText(21, { weight: 1.75, color: '#fff3df' });
  private caption = h('div', { class: 'caption', role: 'status' });
  private pops: { el: HTMLElement; text: FeverText }[] = [];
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
  private teach = h('div', { class: 'teach' });
  private teaching: StepId | '' = '';
  /** Whose buttons the lesson is naming. */
  private taughtFor = '';
  private recent: string[] = [];
  /** Captions that must not be talked over until this moment. */
  private hush = 0;
  private told = 0;
  private quietUntil: Record<string, number> = {};
  constructor(private game: Game) {
    this.questText.set('sleep');
    this.quest.append(this.questText.el, h('div', { class: 'seam' }, ...Array.from({ length: STITCHES }, () => {
      const e = h('i');
      this.stitches.push(e);
      return e;
    })));
    const pops = h('div', { class: 'pops' });
    for (let i = 0; i < 8; i++) {
      const text = new FeverText(18, { weight: 1.8 });
      // The first drawing on a canvas starts the browser's 2D machinery, so do it while booting.
      text.set('close');
      const el = h('div', { class: 'pop' }, text.el);
      this.pops.push({ el, text });
      pops.append(el);
    }
    this.el.append(this.teach, this.quest, this.title, pops, this.under, this.caption);
  }

  show(on: boolean): void {
    this.el.classList.toggle('on', on);
    this.game.toys.state.on = on;
  }

  reset(): void {
    this.shown = this.game.sim.score;
    this.game.toys.reset();
    this.game.toys.state.chainMode = 'off';
    this.chainOff = this.underOff = 0;
    this.soon = null;
    this.under.className = 'under';
    this.rule = '';
    this.hush = 0;
    this.told = 0;
    this.teaching = '';
    this.teach.className = 'teach';
    this.captionAt = this.game.time + 5;
    this.captionOff = 0;
    this.caption.classList.remove('on');
    this.quest.className = 'quest';
    for (const p of this.pops) p.el.classList.remove('go');
  }

  /** The strings have him. */
  sunk(times: number): void {
    this.under.replaceChildren(strokeWord('Pulled under', 1.7), h('span', {}, SURFACE[(times * 7 + this.told) % SURFACE.length] as string));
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

  /** `plain` is her real voice, `memory` what she says at a door. Both outrank jokes. */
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
    const { el, text: ink } = this.pops[this.popAt++ % this.pops.length] as Hud['pops'][number];
    const [size, color] = POPS[kind] ?? (POPS[''] as [number, string]);
    ink.fit(text, kind === 'huge' ? Math.min(92, innerWidth * 0.066) : size, innerWidth * 0.8);
    ink.set(text, color);
    el.className = `pop ${kind}`;
    void el.offsetWidth;
    el.style.setProperty('--dx', `${(Math.random() - 0.5) * 120}px`);
    el.style.setProperty('--turn', `${(Math.random() - 0.5) * 11}deg`);
    el.classList.add('go');
  }

  event(e: SimEvent): void {
    const g = this.game.sim;
    const pts = (n: number): string => `+${Math.round(n * g.multiplier)}`;
    switch (e.type) {
      case 'chain':
        this.linked(e.n, e.pot);
        break;
      case 'bank':
        this.toyChain('paid', `+${grouped(e.points)}`, e.n >= 5 ? 'kept' : '', 1700);
        this.game.toys.state.chain = e.n;
        this.game.toys.bank(e.points);
        break;
      case 'broken':
        this.toyChain('lost', grouped(e.pot), 'gone', 1500);
        this.game.toys.state.chain = e.n;
        this.game.toys.broken();
        break;
      case 'slip':
        this.game.toys.slip(e.side);
        this.game.toys.knock(-e.side * 6);
        break;
      case 'kick':
        this.game.toys.kick(e.n);
        if (HURRY[e.n]) this.pop(HURRY[e.n] as string, e.n >= 20 ? 'shard' : 'hot');
        break;
      case 'phase':
        this.pop(`straight through ${pts(250)}`, 'cool');
        break;
      case 'shout':
        this.pop('OUT OF THE WAY', 'huge');
        break;
      case 'weak':
        this.say(`${e.lit} doors open behind you. It starts ${e.off} ${e.off === 1 ? 'hit' : 'hits'} weaker.`, 5, 'plain');
        break;
      case 'near':
        this.pop(`${e.over ? 'over it' : 'close'} ${pts(100)}`);
        this.react('close', 0.16, 26);
        break;
      case 'crash':
        this.game.toys.crash();
        if (!e.fatal) this.react(g.lucidity === 1 ? 'lastEye' : 'crash', g.lucidity === 1 ? 1 : 0.6, 6);
        break;
      case 'caught':
        this.pop('caught', 'cool');
        this.say(CAUGHT[(this.game.sim.unders + e.left) % CAUGHT.length] as string, 2.6, 'plain');
        break;
      case 'eye':
        this.pop('an eye opens', 'cool');
        break;
      case 'rail':
        this.game.toys.knock(-e.side * 3);
        this.react('rail', 0.12, 50);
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
        if (e.force > 6) this.game.toys.knock((Math.random() - 0.5) * 2, Math.min(1.6, e.force * 0.05));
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
          this.questText.fit(def.title, 21, Math.min(innerWidth * 0.5, 520));
          this.questText.set(def.title);
          this.sewn = -1;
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
    this.toyChain('on', grouped(pot), heatOf(n)[1], 0);
    this.game.toys.state.chain = n;
    this.game.toys.link(n);
  }

  private toyChain(mode: 'on' | 'paid' | 'lost', pot: string, mood: string, ms: number): void {
    const s = this.game.toys.state;
    s.chainMode = mode;
    s.pot = pot;
    s.mood = mood;
    s.chainColor = heatOf(mode === 'on' ? this.game.sim.chain : 0)[2];
    this.chainOff = ms > 0 ? performance.now() + ms : 0;
  }

  /** Through a door: the world goes quiet and she says it as it was. The other one minds. */
  private remember(): void {
    const id = this.game.sim.flip.def.id;
    const text = MEMORY[id];
    if (!text) {
      this.say('Good. That was only a practice one. The real ones have something behind them.', 5.5, 'memory');
      return;
    }
    const known = this.game.save.memories.includes(id);
    const ch = chapterOf(id);
    this.pop(ch ? ch.title : known ? 'you know this one' : 'a door gives way', 'door');
    const hold = Math.min(9, 4 + text.length * 0.035);
    this.say(text, hold, 'memory');
    if (ch && !known) this.taunt(this.fresh(SLAMMED), hold + 0.3, 3.2);
    this.captionAt = this.game.time + 15;
  }

  private lesson(step: StepId, phase: 'start' | 'done'): void {
    if (phase === 'done') {
      this.teach.classList.add('done');
      return;
    }
    const i = this.game.input;
    this.taughtFor = i.hands;
    const { do: what, why } = lesson(step, i.map, i.hands);
    const menu = labelOf(i.map.pause[PAD_SLOT] ?? '');
    const skip = i.hands === 'keys' ? 'Enter skips this' : i.hands === 'pad' && menu ? `${menu}: pause, or skip this` : '';
    const at = LESSON_STEPS.indexOf(step);
    this.teaching = step;
    this.teach.replaceChildren(h('b', {}, what), h('p', {}, why), h('div', { class: 'dots' }, ...LESSON_STEPS.map((_, k) => h('i', { class: k < at ? 'past' : k === at ? 'now' : '' }))), h('small', {}, skip));
    this.teach.className = `teach on ${step === 'eyes' ? 'to-eyes' : step === 'fever' ? 'to-fever' : ''}`;
    this.game.toys.state.point = step === 'eyes' || step === 'fever' || step === 'boost' ? step : '';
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
      this.game.toys.state.point = '';
    }
    // He has put the pad down, or picked it up.
    if (this.teaching && this.taughtFor !== this.game.input.hands && !this.teach.classList.contains('done')) this.lesson(this.teaching, 'start');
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
      if (g.chain === 0) this.game.toys.state.chainMode = 'off';
    }
    const toy = this.game.toys.state;
    if (g.chain > 0) toy.fuse = clamp(g.chainT / g.chainMax, 0, 1);
    toy.steer = g.lastInput.steer;
    toy.vx = g.car.vx;
    toy.speed = g.car.speed;
    // The rocket fills with speed: a third at the car's own pace, half full while boosting, to the brim with quick hands.
    toy.boost = clamp(0.22 + (g.car.speed - g.car.cruise) / 72, 0.04, 1);
    toy.boosting = g.car.boosting || g.car.kicked < 0.22;
    toy.charge = g.car.charge;
    if (now < this.next) return;
    this.next = now + 50;
    this.follow();
    const id = g.flip.def.id;
    const has = g.flip.def.kind === 'normal';
    const lit = has && (g.flip.remembered || this.game.save.memories.includes(id));
    const ahead = has && !g.flip.remembered && g.entities.some((e) => e.kind === 'memory' && e.hit < 0 && e.s > g.car.s);
    toy.pane = has || (g.lesson !== null && !g.lesson.over);
    toy.lit = lit;
    toy.near = ahead;
    if (has && !g.flip.remembered && g.entities.some((e) => e.kind === 'memory' && e.passed)) this.react('missed', 1, 30);
    this.shown += (g.score - this.shown) * 0.4;
    if (g.score - this.shown < 2) this.shown = g.score;
    toy.score = grouped(this.shown);
    const wild = g.delirium > 0;
    toy.temp = `${wild ? '42.0' : g.fever.toFixed(1)}°`;
    toy.mult = `×${g.multiplier.toFixed(1)}`;
    toy.wild = wild;
    toy.calm = this.game.calm;
    toy.fever = clamp((g.fever - 37) / 5, 0, 1);
    toy.flat = toy.boost > 0.86;
    toy.lucidity = g.lucidity;
    toy.eyes = g.maxLucidity;
    const pal = this.game.world.def.palette;
    toy.colors = [pal.accent, pal.edge, pal.hazard];
    const c = g.challenge;
    if (c) {
      const n = Math.round(clamp(c.def.progress(g, c.mem, c.t), 0, 1) * STITCHES);
      if (n !== this.sewn) this.stitches.forEach((e, i) => (e.className = i < n ? 'on' : ''));
      this.sewn = n;
    }
    const boss = g.bossMax > 0 && g.bossHp > 0;
    toy.boss = boss ? g.flip.def.name : '';
    toy.hp = boss ? g.bossHp : 0;
    toy.hpMax = boss ? g.bossMax : 0;
  }

  /** Track, slips and Wren's directions. Twenty times a second is plenty. */
  private follow(): void {
    const g = this.game.sim;
    const toy = this.game.toys.state;
    toy.slip = g.powers.slip && !g.homeward;
    if (g.powers.slip) {
      const i = this.game.input;
      toy.slipKey = i.usingTouch ? '' : labelOf(i.usingPad ? (i.map.slip[3] ?? '') : (i.map.slip.find(Boolean) ?? ''));
    }
    const night = this.game.night;
    if (!night) toy.stops = [];
    else {
      const at = this.game.stop;
      const f = g.flip;
      const inside = f.plan.index === 0 || g.final ? 0 : clamp(f.t / f.plan.duration, 0, 1);
      const n = night.stops.length;
      toy.night = `Night ${night.n}`;
      toy.at = clamp((at + inside) / n, 0, 1);
      if (toy.stops.length !== n + 1) toy.stops = Array.from({ length: n + 1 }, () => ({ lit: false, state: 'next' as const }));
      toy.stops.forEach((e, i) => {
        const id = night.stops[i]?.id;
        e.lit = id !== undefined && (this.game.save.memories.includes(id) || g.stats.memories.includes(id));
        e.state = i < at ? 'past' : i === at && f.plan.index > 0 ? 'now' : 'next';
      });
    }
    // With his ears free he is told which way the door is.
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
