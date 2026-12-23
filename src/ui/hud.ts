import type { Game } from '../game';
import type { FlipPlan } from '../sim/director';
import { MAX_LUCIDITY } from '../sim/sim';
import type { SimEvent } from '../sim/types';
import { clamp } from '../core/math';
import { h } from './dom';
import { FeverText } from './type';

const NARRATOR = [
  'You have been driving for either four minutes or since birth.',
  'The passenger seat is humming.',
  'If you can read this, you are not lucid.',
  'Your mother called. The road answered.',
  'Next exit: also this road.',
  'Someone is dreaming you back.',
  'Please keep your hands inside the metaphor.',
  'You left the oven on in a house you have never lived in.',
  'The speed limit is a feeling.',
  'That one looked like your old teacher.',
  'You know the way. You have never been here.',
  'A door closes somewhere behind your eyes.',
  'There will be a test. You are not wearing trousers.',
  'The horizon has asked for some space.',
  'Everything is fine. Everything is teeth.',
];

const eye = (): string =>
  '<svg viewBox="0 0 40 24"><path class="lid" d="M2 12Q20 -6 38 12Q20 30 2 12Z"/><circle class="iris" cx="20" cy="12" r="6.4"/><circle class="pupil" cx="20" cy="12" r="2.8"/><path class="shut" d="M2 12Q20 22 38 12M8 16.4L5.6 20M15 18.6L14 22.6M25 18.6L26 22.6M32 16.4L34.4 20"/></svg>';

/** In-run display. Both screen edges are gauges: fever on the left, boost on the right. */
export class Hud {
  readonly el = h('div', { class: 'hud', 'aria-hidden': 'true' });
  private score = new FeverText(30, { mono: true, weight: 1.9 });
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
  private bossBar = h('div', { class: 'boss' });
  private bossFill = h('i');
  private bossName = h('span');

  constructor(private game: Game) {
    // The first drawing on a canvas starts the browser's 2D machinery, so do it while booting.
    this.score.set('0');
    this.temp.set('37.0°');
    for (let i = 5; i > 0; i--) this.edgeL.append(h('b', { style: `bottom:${i * 20 - 20}%` }, String(36 + i)));
    const lids = h('div', { class: 'lids' });
    for (let i = 0; i < MAX_LUCIDITY; i++) {
      const e = h('span', { class: 'eye' });
      e.innerHTML = eye();
      this.eyes.push(e);
      lids.append(e);
    }
    this.quest.append(this.questText, h('div', { class: 'bar' }, this.questFill));
    this.bossBar.append(this.bossName, h('div', { class: 'bar' }, this.bossFill));
    const pops = h('div', { class: 'pops' });
    for (let i = 0; i < 8; i++) {
      const p = h('div', { class: 'pop' });
      this.pops.push(p);
      pops.append(p);
    }
    this.el.append(
      this.edgeL, this.edgeR, h('div', { class: 'tl' }, this.score.el, h('div', { class: 'row' }, this.temp.el, this.mult)), lids, this.quest, this.bossBar, this.title, pops, this.caption,
    );
  }

  show(on: boolean): void {
    this.el.classList.toggle('on', on);
  }

  reset(): void {
    this.shown = 0;
    this.rule = '';
    this.captionAt = 9;
    this.captionOff = 0;
    this.caption.classList.remove('on');
    this.quest.className = 'quest';
    this.bossBar.classList.remove('on');
    for (const p of this.pops) p.classList.remove('go');
  }

  flip(plan: FlipPlan): void {
    if (plan.index === 0) {
      this.showTitle = null;
      this.title.className = 'flipname';
      return;
    }
    const mods = plan.mods.map((m) => m.name).join(' + ');
    const name = plan.flip.name;
    this.title.className = 'flipname';
    // A breath later, so that laying out text never shares a frame with the first look at a new world.
    this.titleAt = performance.now() + 170;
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
  explain(text: string): void {
    this.rule = text;
    this.ruleAt = this.game.time + 1.9;
  }

  say(text: string, seconds = 4.2): void {
    if (!this.game.save.settings.captions) return;
    this.caption.textContent = text;
    this.caption.classList.add('on');
    this.captionOff = this.game.time + seconds;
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
      case 'near':
        this.pop(`${e.over ? 'over it' : 'close'} ${pts(100)}`);
        break;
      case 'land':
        if (e.air > 0.95) this.pop(`${e.air.toFixed(1)} s of air ${pts(e.air * 120)}`, 'cool');
        break;
      case 'smash':
        this.pop(`crumbs ${pts(250)}`, 'hot');
        break;
      case 'pickup':
        if (e.kind === 'shard') this.pop('dream shard', 'shard');
        else if (e.kind === 'ring') this.pop(pts(150), 'cool');
        break;
      case 'door':
        this.pop('a door. of course', 'shard');
        break;
      case 'delirium':
        if (e.on) this.pop('delirium', 'huge');
        break;
      case 'fall':
        if (!e.fatal) this.say('You fell. You always land in the same place.');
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
        if (e.phase === 'dead') this.pop('it was only a dream', 'huge');
        else this.pop('hit', 'hot');
        break;
      default:
        break;
    }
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
    if (this.rule && this.game.time > this.ruleAt) {
      this.say(this.rule, 5.6);
      this.rule = '';
    }
    if (this.captionOff > 0 && this.game.time > this.captionOff) {
      this.captionOff = 0;
      this.caption.classList.remove('on');
    }
    if (this.game.phase === 'drive' && this.game.time > this.captionAt && this.captionOff === 0) {
      const own = g.flip.def.captions ?? [];
      const list = own.length > 0 && Math.random() < 0.72 ? own : NARRATOR;
      this.say(list[Math.floor(Math.random() * list.length)] as string);
      this.captionAt = this.game.time + 12 + Math.random() * 12;
    }
    if (now < this.next) return;
    this.next = now + 50;
    this.shown += (g.score - this.shown) * 0.4;
    if (g.score - this.shown < 2) this.shown = g.score;
    this.score.set(String(Math.floor(this.shown)));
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
    this.eyes.forEach((e, i) => e.classList.toggle('closed', i >= g.lucidity));
    const c = g.challenge;
    if (c) this.questFill.style.transform = `scaleX(${clamp(c.def.progress(g, c.mem, c.t), 0, 1)})`;
    const boss = g.bossMax > 0 && g.bossHp > 0;
    this.bossBar.classList.toggle('on', boss);
    if (boss) {
      this.bossName.textContent = g.flip.def.name;
      this.bossFill.style.transform = `scaleX(${g.bossHp / g.bossMax})`;
    }
  }
}
