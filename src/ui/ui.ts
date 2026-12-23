import type { Game } from '../game';
import type { Command } from '../core/input';
import { dailyCode, parseCode } from '../core/rng';
import { ACTIONS, ACTION_NAMES, defaultBindings, labelOf, PAD_SLOT, RESERVED, type Action } from '../core/bindings';
import { DREAMS, HOME, WINDOWS } from '../flips';
import { BEDSIDE, ENDING, ENOUGH, MEMORY, SURFACE, TRUTH } from '../story';
import type { Film, Line } from '../scenes/film';
import { OPENING } from '../scenes/opening';
import { MODS } from '../flips/mods';
import { bank, depthOf, describe, freshCode, hasCar, hasMood, loadPolaroids, MOODS, nextUnlock, snap, type Mood, type Result } from '../meta';
import { CARS, CAR_IDS, type CarId } from '../render/cars';
import type { QualityId } from '../render/quality';
import type { FlipPlan } from '../sim/director';
import type { SimEvent } from '../sim/types';
import { hear, SPELLS, type Spell } from '../secrets';
import { h } from './dom';
import { Hud, pane } from './hud';
import { journal } from './journal';
import { roadSign, strokeWord } from './type';

type Screen = 'none' | 'film' | 'photo' | 'controls' | 'ending' | 'notice' | 'title' | 'pause' | 'over' | 'codex' | 'settings' | 'code';

export interface Sounds {
  ui(kind: 'move' | 'ok' | 'back'): void;
  volumes(): void;
}

const km = (m: number): string => (m >= 1000 ? `${(m / 1000).toFixed(m >= 10000 ? 0 : 1)} km` : `${Math.floor(m)} m`);
const num = (n: number): string => Math.floor(n).toLocaleString('en-US');

export class Ui {
  readonly hud: Hud;
  private layer = h('div', { class: 'layer' });
  private screen: Screen = 'none';
  /** Screens underneath, and which item was chosen there. */
  private stack: { screen: Screen; at: number }[] = [];
  private result: Result | null = null;
  private album = loadPolaroids();
  private snapAt = Infinity;
  private snapId = '';
  private overSince = 0;
  /** Windows lit for the first time tonight. */
  private news: string[] = [];
  /** Shards owned when the night began. */
  private before = 0;
  private bedside = '';
  private typed = '';
  private whisper = h('div', { class: 'whisper', role: 'status' });
  private idleAt = performance.now() + 25000;
  private fake = h('div', { class: 'layer over fake', 'aria-hidden': 'true' });
  onSecret: () => void = () => {};
  sounds: Sounds = { ui: () => {}, volumes: () => {} };
  onQuality: (q: QualityId | 'auto') => void = () => {};
  onNoticeDone: () => void = () => {};
  onGuest: (sound: string) => void = () => {};

  constructor(
    private root: HTMLElement,
    private game: Game,
  ) {
    this.hud = new Hud(game);
    this.fake.hidden = true;
    root.append(this.hud.el, this.fake, this.layer, this.subs, this.logo, this.whisper, this.touchHint);
    game.onFilm = (f) => this.curtain(f);
    root.addEventListener('pointerdown', () => this.screen === 'film' && this.skip());
    game.input.onType = (ch) => this.type(ch);
    game.onFalseWake = (on) => this.falseAwakening(on);
    this.mood();
    // Paint every kind of lettering once, all but invisible. The browser compiles its own text shaders on
    // first use, and that hitch belongs in the boot, not on the first flip.
    const warm = h('div', { class: 'prepaint' },
      h('div', { class: 'flipname on' }, strokeWord('Sleep', 1.7), h('p', {}, 'sleep'), h('p', { class: 'mods' }, '+')),
      h('div', { class: 'quest on' }, 'sleep'), h('div', { class: 'boss on' }, 'sleep', h('div', { class: 'bar' }, h('i'))), h('div', { class: 'pops' }, h('div', { class: 'pop huge go' }, '42')), h('div', { class: 'caption on' }, 'sleep'), h('div', { class: 'caption on memory' }, 'sleep'), h('div', { class: 'caption on plain' }, 'sleep'), h('div', { class: 'teach on' }, h('b', {}, 'sleep'), h('p', {}, 'sleep')),
      h('div', { class: 'layer over fake break' }, h('div', { class: 'card' }, strokeWord('Woke', 1.7, 'head'), h('div', { class: 'big' }, '6', h('em', {}, 'six')))));
    root.append(warm);
    this.logo.classList.add('warming');
    this.hud.el.classList.add('warming');
    setTimeout(() => {
      warm.remove();
      this.logo.classList.remove('warming');
      this.hud.el.classList.remove('warming');
    }, 2500);
    game.onPhase = (p) => {
      this.hud.show(p === 'drive' || p === 'pause');
      this.host.classList.toggle('driving', p === 'drive');
      if (p === 'film') this.open('film');
      else if (p === 'drive') this.open('none');
      else if (p === 'pause') this.open('pause');
      else if (p === 'over') this.over();
      else if (p === 'ending') this.arrive();
      else if (p === 'title') this.open(game.save.noticed ? 'title' : 'notice');
    };
    game.onFlip = (plan) => this.flipped(plan);
  }

  // ---------------------------------------------------------------- films

  private words = h('p');
  private subs = h('div', { class: 'subs', role: 'status' }, this.words, h('small', {}, 'again to skip'));
  private logo = h('div', { class: 'logo', 'aria-hidden': 'true' }, roadSign(['FEVER', 'ROAD'], { label: 'Fever Road' }));
  private lineOff = 0;
  private askedAt = -1e9;

  private curtain(f: Film | null): void {
    this.subs.className = f ? 'subs on' : 'subs';
    this.words.textContent = '';
    this.askedAt = -1e9;
    this.host.classList.toggle('driving', f !== null);
  }

  /** A line of a film. Real voices are warm, the other one is not. */
  subtitle(l: Line): void {
    this.words.textContent = l.text;
    this.words.className = `on ${l.who ?? ''}`;
    this.lineOff = performance.now() + l.hold * 1000;
  }

  /** The first press asks, the second one skips. */
  private skip(): void {
    const now = performance.now();
    if (now - this.askedAt < 2600) this.game.cutFilm();
    else {
      this.askedAt = now;
      this.subs.classList.add('ask');
    }
  }

  /** The title lands on the first road. */
  private slam(): void {
    this.logo.classList.add('on');
    setTimeout(() => this.logo.classList.remove('on'), 2900);
  }

  private touchHint = h('div', { class: 'touch' }, h('span', {}, 'hold a side to steer'), h('span', {}, 'both to boost, swipe up to jump'));

  /** The door listens. Say the right word to it. */
  private type(ch: string): void {
    if (this.screen !== 'title') return;
    this.typed = (this.typed + ch).slice(-16);
    const heard = hear(this.typed);
    if (!heard) return;
    this.typed = '';
    const s = this.game.save;
    const word = 'spell' in heard ? heard.spell : heard.flip.id;
    if ('spell' in heard) {
      if (this.game.spells.has(heard.spell)) this.game.spells.delete(heard.spell);
      else this.game.spells.add(heard.spell);
      this.murmur(this.game.spells.has(heard.spell) ? SPELLS[heard.spell as Spell] : 'Never mind.');
    } else {
      this.game.conjure = heard.flip;
      this.murmur(`${heard.flip.name} heard its name.`);
    }
    // Spelling a word also walked the menu, because W A S D steer it.
    setTimeout(() => this.items()[0]?.focus({ preventScroll: true }));
    if (!s.secrets.includes(word)) s.secrets.push(word);
    this.game.persist();
    this.onSecret();
  }

  private murmur(text: string): void {
    this.whisper.textContent = text;
    this.whisper.classList.remove('on');
    void this.whisper.offsetWidth;
    this.whisper.classList.add('on');
  }

  /** The bedroom again, almost right. */
  private falseAwakening(on: boolean): void {
    if (on) {
      const row = (k: string, v: string): HTMLElement => h('div', {}, h('dt', {}, k), h('dd', {}, v));
      this.fake.replaceChildren(
        h('div', { class: 'card over-card' }, strokeWord('Almost awake', 1.7, 'head'), h('div', { class: 'big' }, 'about six', h('em', {}, 'longest teeth yet')),
          h('dl', {}, row('Distance', 'yes'), row('Flips survived', 'some of them'), row('Peak fever', 'blue'), row('Near misses', 'your mother'), row('Longest air', 'still going'), row('Shards', 'in the kitchen')),
          h('nav', { class: 'menu' }, h('button', { type: 'button', tabindex: -1 }, 'Fall back asleep'), h('button', { type: 'button', tabindex: -1 }, 'Same bed again'), h('button', { type: 'button', tabindex: -1 }, 'Look behind you'))),
      );
      this.fake.classList.remove('break');
      this.fake.hidden = false;
      setTimeout(() => this.fake.classList.add('break'), 1650);
    } else {
      this.fake.hidden = true;
      this.fake.replaceChildren();
      this.hud.say('No you did not.');
    }
  }

  /** Any input wakes the menus after the title has been left alone. */
  stir(): void {
    this.idleAt = performance.now() + 25000;
    this.host.classList.remove('idle');
  }

  /** Accent colour everywhere, plus the grade of the home world. */
  mood(): void {
    const id = hasMood(this.game.save, this.game.save.settings.mood) ? this.game.save.settings.mood : 'fever';
    const m = MOODS[id] as Mood;
    document.documentElement.style.setProperty('--hot', m.accent);
    HOME.look = { shadows: m.shadows, highlights: m.highlights, tint: m.tint, saturation: m.saturation, rays: 0.75 };
  }

  private flipped(plan: FlipPlan): void {
    if (this.game.attract) return;
    if (plan.index === 0) {
      this.hud.reset();
      this.news = [];
      this.before = this.game.save.shards;
    }
    this.hud.flip(plan);
    if (plan.index > 0 && this.game.mode === 'lesson') this.taught();
    const s = this.game.save;
    if (plan.flip.kind !== 'home' && plan.flip.kind !== 'finale') s.seen[plan.flip.id] = (s.seen[plan.flip.id] ?? 0) + 1;
    if (plan.flip.kind === 'finale') return;
    // The first two visits, and every boss, come with the rule in plain words.
    if (plan.index > 0 && (plan.flip.kind === 'boss' || (s.seen[plan.flip.id] ?? 0) <= 2)) this.hud.explain(plan.flip.twist);
    for (const m of plan.mods) s.mods[m.id] = (s.mods[m.id] ?? 0) + 1;
    if (!this.album[plan.flip.id]) {
      this.snapId = plan.flip.id;
      this.snapAt = this.game.sim.time + 5;
    }
  }

  event(e: SimEvent): void {
    if (this.game.attract) return;
    this.hud.event(e);
    if (e.type === 'pickup' && e.kind === 'memory') this.light(this.game.sim.flip.def.id);
  }

  /** Written down at once. Waking up, giving up or closing the tab cannot put a window out again. */
  private light(id: string): void {
    const s = this.game.save;
    if (!MEMORY[id] || s.memories.includes(id)) return;
    s.memories.push(id);
    s.shards += 2;
    this.news.push(id);
    this.game.persist();
  }

  /** Called right after the frame is drawn, while the canvas still holds it. */
  afterFrame(): void {
    const g = this.game;
    if (this.develop) {
      this.develop = false;
      g.canvas.toBlob((b) => {
        if (!b) return;
        const a = h('a', { href: URL.createObjectURL(b), download: `fever-road-${g.sim.flip.def.id}-${g.sim.tick}.png` });
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      }, 'image/png');
    }
    if (g.attract || g.sim.time < this.snapAt || g.sim.flip.def.id !== this.snapId) return;
    this.snapAt = Infinity;
    const size = g.drawingSize;
    const wide = 512;
    const tall = Math.max(1, Math.round((wide * size.y) / size.x));
    void snap(() => g.glimpse(wide, tall), this.snapId, this.album);
  }

  update(now: number): void {
    if (this.lineOff > 0 && now > this.lineOff) {
      this.lineOff = 0;
      this.words.className = '';
    }
    if (this.askedAt > 0 && now - this.askedAt > 2600) {
      this.askedAt = -1e9;
      this.subs.classList.remove('ask');
    }
    if (this.game.phase === 'film') return;
    if (!this.game.attract) this.hud.update(now);
    else if (this.screen === 'title' && now > this.idleAt) this.host.classList.add('idle');
    const guest = this.game.world.guest;
    if (guest && !guest.announced && !this.game.attract && this.game.world.view.flipTime > guest.at + 1.4) {
      guest.announced = true;
      this.hud.say(guest.line);
      this.onGuest(guest.sound);
    }
  }

  // ---------------------------------------------------------------- navigation

  command(c: Command): void {
    const g = this.game;
    this.stir();
    if (this.screen === 'film') {
      if (c === 'confirm' || c === 'pause' || c === 'back') this.skip();
      return;
    }
    if (this.screen === 'ending') {
      if (performance.now() < this.toldAt) this.hurry();
      else if (c === 'confirm') this.press();
      return;
    }
    if (c === 'photo') {
      this.photo(g.rig.photo === null);
      return;
    }
    if (this.screen === 'photo') {
      this.frameUp(c);
      return;
    }
    if (this.screen === 'notice') {
      if (c === 'confirm') this.press();
      else if (c === 'left' || c === 'up') this.move(-1);
      else if (c === 'right' || c === 'down') this.move(1);
      return;
    }
    if (c === 'restart' && (this.screen === 'none' || this.screen === 'pause' || this.screen === 'over') && (g.phase === 'drive' || g.phase === 'pause' || g.phase === 'over') && g.mode !== 'homeward') {
      if (g.mode === 'lesson' && g.sim.lesson && !g.sim.lesson.over) this.learn();
      else this.drive();
      return;
    }
    if (c === 'retry' && g.phase === 'over') {
      this.begin(g.sim.code.text);
      return;
    }
    // In the lesson, Enter skips ahead to the first real dream.
    if (c === 'confirm' && this.screen === 'none' && g.mode === 'lesson' && g.sim.lesson && !g.sim.lesson.over) {
      g.sim.lesson.finish(g.sim);
      return;
    }
    if (c === 'pause') {
      if (this.screen === 'controls' || this.screen === 'codex' || this.screen === 'settings' || this.screen === 'code') this.back();
      else if (g.phase === 'drive') g.pause(true);
      else if (g.phase === 'pause') g.pause(false);
      else if (g.phase === 'over') this.toTitle();
      return;
    }
    if (this.screen === 'none') return;
    // The controls are a table: up and down go by rows.
    const row = this.screen === 'controls' && document.activeElement?.classList.contains('slot') ? 4 : 1;
    if (c === 'up') this.move(-row);
    else if (c === 'down') this.move(row);
    else if (c === 'left' || c === 'right') this.nudge(c === 'left' ? -1 : 1);
    else if (c === 'confirm') this.press();
    else if (c === 'back') this.back();
  }

  // ---------------------------------------------------------------- photographs

  private photo(on: boolean): void {
    const g = this.game;
    if (on) {
      if (g.phase === 'drive') g.pause(true);
      if (g.phase !== 'pause') return;
      g.rig.photo = { yaw: 0.6, pitch: 1.6, dist: 6 };
      this.show('photo');
      this.hud.show(false);
    } else {
      g.rig.photo = null;
      this.hud.show(true);
      this.show('pause');
    }
  }

  private frameUp(c: Command): void {
    const p = this.game.rig.photo;
    if (!p) return;
    if (c === 'left') p.yaw -= 0.14;
    else if (c === 'right') p.yaw += 0.14;
    else if (c === 'up') p.pitch = Math.min(9, p.pitch + 0.35);
    else if (c === 'down') p.pitch = Math.max(0.3, p.pitch - 0.35);
    else if (c === 'confirm') this.develop = true;
    else if (c === 'pause' || c === 'back' || c === 'photo') this.photo(false);
  }
  private develop = false;

  private photoScreen(): Node[] {
    const g = this.game;
    const zoom = (d: number): void => {
      if (g.rig.photo) g.rig.photo.dist = Math.min(26, Math.max(2.4, g.rig.photo.dist * d));
    };
    const pad = h('div', { class: 'lens' });
    pad.addEventListener('pointermove', (e) => {
      if (e.buttons === 0 || !g.rig.photo) return;
      g.rig.photo.yaw -= e.movementX * 0.006;
      g.rig.photo.pitch = Math.min(12, Math.max(0.25, g.rig.photo.pitch + e.movementY * 0.02));
    });
    pad.addEventListener('wheel', (e) => zoom(e.deltaY > 0 ? 1.1 : 0.91), { passive: true });
    return [pad, h('div', { class: 'shutter' }, h('span', {}, 'arrows or drag to move, wheel to zoom'), this.btn('Closer', () => zoom(0.8)), this.btn('Further', () => zoom(1.25)), this.btn('Keep it', () => { this.develop = true; }, { first: true, key: 'Enter' }), this.btn('Back', () => this.photo(false), { key: 'Esc' }))];
  }

  private items(): HTMLElement[] {
    return [...this.layer.querySelectorAll<HTMLElement>('button:not([disabled]),input')];
  }

  private move(d: number): void {
    const list = this.items();
    if (list.length === 0) return;
    const i = list.indexOf(document.activeElement as HTMLElement);
    const to = Math.abs(d) > 1 ? Math.min(Math.max(i + d, 0), ACTIONS.length * 4) : (i + d + list.length) % list.length;
    list[to]?.focus();
    this.sounds.ui('move');
  }

  private nudge(d: number): void {
    const a = document.activeElement as HTMLElement | null;
    if (a?.dataset['step']) a.dispatchEvent(new CustomEvent('step', { detail: d }));
    else if (this.screen === 'codex' || this.screen === 'controls') this.move(d);
  }

  private press(): void {
    const a = document.activeElement as HTMLElement | null;
    if (a && this.layer.contains(a) && a.tagName === 'BUTTON') a.click();
    else this.items()[0]?.click();
  }

  private open(s: Screen, push = false): void {
    if (push) this.stack.push({ screen: this.screen, at: this.items().indexOf(document.activeElement as HTMLElement) });
    else this.stack.length = 0;
    this.show(s);
  }

  private back(): void {
    const under = this.stack.pop();
    this.sounds.ui('back');
    if (!under) return;
    this.show(under.screen);
    this.items()[under.at]?.focus({ preventScroll: true });
  }

  private show(s: Screen): void {
    if (this.screen === 'controls') this.game.input.capture = null;
    this.screen = s;
    this.game.input.typing = false;
    this.layer.className = `layer ${s}`;
    this.layer.replaceChildren(...this.render(s));
    const first = this.layer.querySelector<HTMLElement>('[data-first]') ?? this.items()[0];
    first?.focus({ preventScroll: true });
  }

  private btn(label: string, run: () => void, opts: { first?: boolean; hint?: string; key?: string } = {}): HTMLElement {
    return h('button', { type: 'button', 'data-first': opts.first, onclick: () => {
      // A left click also jumps, so one can still be on its way when a screen appears.
      if (this.overIsFresh) return;
      this.sounds.ui('ok');
      run();
    } }, h('span', {}, label), opts.hint ? h('small', {}, opts.hint) : null, opts.key ? h('kbd', {}, opts.key) : null);
  }

  private render(s: Screen): Node[] {
    switch (s) {
      case 'notice': return this.noticeScreen();
      case 'title': return this.titleScreen();
      case 'pause': return this.pauseScreen();
      case 'over': return this.overScreen();
      case 'codex': return this.codexScreen();
      case 'settings': return this.settingsScreen();
      case 'code': return this.codeScreen();
      case 'photo': return this.photoScreen();
      case 'film': return [];
      case 'ending': return this.tellScreen(ENDING, 'Get up', () => this.credits());
      case 'controls': return this.controlsScreen();
      case 'none': return [];
    }
  }

  // ---------------------------------------------------------------- actions

  /** The first time, the reason comes before the road. */
  private fallAsleep(): void {
    const s = this.game.save;
    if (s.opened) {
      if (s.taught) this.drive();
      else this.learn();
      return;
    }
    this.game.roll(OPENING, () => {
      s.opened = true;
      this.game.persist();
      if (s.taught) this.drive();
      else this.learn();
      this.slam();
    });
  }

  /** The first drive, one thing at a time. */
  private learn(): void {
    this.game.start(parseCode('FIRST-NIGHT', depthOf(this.game.save)), false, 'lesson');
    this.open('none');
  }

  private taught(): void {
    if (this.game.save.taught) return;
    this.game.save.taught = true;
    this.game.persist();
  }

  private goHome(): void {
    this.result = null;
    this.game.start(parseCode('THE-WAY-HOME', 99), false, 'homeward');
    this.open('none');
  }

  private arrive(): void {
    this.game.save.home++;
    this.game.persist();
    this.hud.show(false);
    this.open('ending');
  }

  /** Text that arrives line by line. Any key hurries it. */
  private tellScreen(lines: readonly string[], button: string, then: () => void): Node[] {
    const go = this.btn(button, () => (performance.now() < this.toldAt ? this.hurry() : then()), { first: true });
    go.classList.add('late');
    const box = h('div', { class: 'tell', onclick: () => performance.now() < this.toldAt && this.hurry() }, ...lines.map((l, i) => h('p', { style: `--n:${i}` }, l)), go);
    go.style.setProperty('--n', String(lines.length));
    this.toldAt = performance.now() + (lines.length * 2.1 - 1) * 1000;
    this.hurry = () => {
      this.toldAt = 0;
      box.classList.add('all');
      go.focus({ preventScroll: true });
    };
    return [box];
  }
  private toldAt = 0;
  private hurry: () => void = () => {};

  private credits(): void {
    const s = this.game.save;
    const lit = s.memories.length;
    this.layer.className = 'layer ending';
    this.layer.replaceChildren(
      h('div', { class: 'tell all end' }, roadSign(['FEVER', 'ROAD'], { label: 'Fever Road' }),
        h('p', {}, `${s.runs} ${s.runs === 1 ? 'night' : 'nights'}, ${km(s.totals.distance)}, ${lit} of ${WINDOWS.length} windows lit.`),
        h('p', {}, lit < WINDOWS.length ? `She has ${WINDOWS.length - lit} more to tell you, if you would like to hear them.` : 'That is every single one she had.'),
        this.btn('Lie down again', () => this.toTitle(), { first: true })),
    );
    this.items()[0]?.focus({ preventScroll: true });
  }

  drive(): void {
    this.begin(freshCode(this.game.save).text);
  }

  begin(code: string): void {
    this.result = null;
    if (this.game.input.usingTouch) {
      this.touchHint.classList.add('on');
      setTimeout(() => this.touchHint.classList.remove('on'), 5000);
    }
    this.game.start(parseCode(code, depthOf(this.game.save)));
    this.open('none');
  }

  toTitle(): void {
    this.game.start(parseCode(`TITLE-${Math.floor(Math.random() * 1e6)}`, 99), true);
    this.open('title');
  }

  private over(): void {
    const save = this.game.save;
    const lit = save.memories.length;
    const beat = [...BEDSIDE].reverse().find(([n]) => n <= lit && !save.heard.includes(n));
    if (beat) save.heard.push(...BEDSIDE.map(([n]) => n).filter((n) => n <= beat[0] && !save.heard.includes(n)));
    this.bedside = beat ? beat[1] : (SURFACE[(save.runs * 7 + lit) % SURFACE.length] as string);
    this.taught();
    this.result = this.game.counts || this.game.mode === 'lesson' ? bank(save, this.game.sim, this.before) : null;
    this.game.persist();
    this.overSince = performance.now();
    this.open('over');
  }

  // ---------------------------------------------------------------- screens

  notice(): void {
    this.open('notice');
  }

  private noticeScreen(): Node[] {
    const choose = (calm: boolean) => (): void => {
      const s = this.game.save;
      s.noticed = true;
      s.settings.calm = calm;
      this.game.setCalm(calm);
      this.game.persist();
      this.onNoticeDone();
      this.open('title');
    };
    return [
      h('div', { class: 'card notice-card' },
        h('h2', {}, 'Before you fall asleep'),
        h('p', {}, 'This dream contains flashing lights, strobing patterns, fast motion and a camera that misbehaves. A small number of people may have seizures from images like these, even without any history of them.'),
        h('p', {}, 'If you feel dizzy or unwell, stop at once. Calm mode removes flashing, strobing and heavy camera shake. You can switch it in Settings at any time.'),
        h('div', { class: 'choice' },
          this.btn('Calm mode', choose(true), { hint: 'soft wipes, no flashes, steady camera' }),
          this.btn('Full fever', choose(false), { hint: 'everything, all at once', first: true }))),
    ];
  }

  /** The house at the end of the road: one window for every dream that hides one. */
  private house(): HTMLElement {
    const lit = new Set(this.game.save.memories);
    // Thirty-seven windows happen to make a house with a pointed roof. They light from the ground floor up.
    const all = [...WINDOWS].reverse();
    let i = 0;
    const rows = [1, 3, 5, 7, 7, 7, 7].map((n) => h('div', {}, ...all.slice(i, (i += n)).map((f) => {
      const w = h('span', { class: lit.has(f.id) ? 'pane on lit' : 'pane on' });
      w.innerHTML = pane();
      return w;
    })));
    return h('div', { class: 'house', role: 'img', 'aria-label': `${lit.size} of ${WINDOWS.length} windows lit` }, ...rows, h('p', {}, `${lit.size} of ${WINDOWS.length} lit`));
  }

  private titleScreen(): Node[] {
    const s = this.game.save;
    const today = dailyCode(new Date());
    const nightly = s.daily[today.words];
    const seen = DREAMS.filter((f) => s.seen[f.id]).length;
    const lit = s.memories.length;
    const open = lit >= ENOUGH;
    const goal = s.home > 0 ? 'You are home. She leaves the window on anyway.'
      : open ? 'You know the way now. The window is on.'
      : lit === 0 ? `Somebody has left a window on for you. Light ${ENOUGH} in your dreams to find the way home.`
      : `${ENOUGH - lit} more ${ENOUGH - lit === 1 ? 'window' : 'windows'} and you can find the way home.`;
    return [
      h('div', { class: 'brand' }, roadSign(['FEVER', 'ROAD'], { label: 'Fever Road' }), h('p', { class: 'goal' }, goal)),
      this.house(),
      h('nav', { class: 'menu' },
        open ? this.btn(s.home > 0 ? 'Drive home again' : 'Drive home', () => this.goHome(), { first: s.home === 0, hint: 'the last road' }) : null,
        this.btn('Fall asleep', () => this.fallAsleep(), { first: !open || s.home > 0, hint: s.taught ? '' : 'your first night' }),
        this.btn("Tonight's dream", () => this.begin(today.text), { hint: nightly ? `your best ${num(nightly.score)}` : 'one road, the same for everyone' }),
        this.btn('Dream code', () => this.open('code', true)),
        this.btn('Windows and dreams', () => this.open('codex', true), { hint: `${seen} of ${DREAMS.length} seen` }),
        this.btn('Settings and controls', () => this.open('settings', true))),
      s.best ? h('footer', {}, h('span', { class: 'dim' }, `Best night ${num(s.best.score)}, ${km(s.best.distance)}`)) : h('footer'),
    ];
  }

  private pauseScreen(): Node[] {
    const g = this.game.sim;
    const teaching = g.lesson !== null && !g.lesson.over;
    return [
      h('div', { class: 'card' },
        strokeWord('Held breath', 1.7, 'head'),
        h('p', { class: 'dim' }, `${g.flip.def.name}. ${this.game.save.memories.length} of ${WINDOWS.length} windows lit.`),
        h('nav', { class: 'menu' },
          this.btn('Exhale', () => this.game.pause(false), { first: true, key: 'Esc' }),
          teaching ? this.btn('Skip the lesson', () => {
            this.game.pause(false);
            this.game.sim.lesson?.finish(this.game.sim);
          }, { key: 'Enter' }) : this.btn('New dream', () => this.drive(), { key: this.keyFor('restart') }),
          this.btn('Take a photograph', () => this.photo(true), { key: this.keyFor('photo') }),
          this.btn('Settings', () => this.open('settings', true)),
          this.btn('Controls', () => this.open('controls', true)),
          this.btn('Wake up', () => this.toTitle()))),
    ];
  }

  private overScreen(): Node[] {
    const g = this.game.sim;
    const r = this.result;
    const s = g.stats;
    const save = this.game.save;
    const row = (k: string, v: string): HTMLElement => h('div', {}, h('dt', {}, k), h('dd', {}, v));
    const next = nextUnlock(save);
    const code = h('button', { type: 'button', class: 'copy', onclick: () => {
      void navigator.clipboard?.writeText(g.code.text).then(() => (code.dataset['done'] = 'copied'), () => undefined);
    } }, g.code.text);
    const lit = save.memories.length;
    const found = this.news.map((id) => {
      const w = h('span', { class: 'pane on lit' });
      w.innerHTML = pane();
      return h('li', {}, w, h('p', {}, MEMORY[id] as string));
    });
    const left = h('section', {},
      strokeWord('Almost awake', 1.7, 'head'),
      h('p', { class: 'bedside' }, this.bedside),
      found.length ? h('ul', { class: 'lit' }, ...found.slice(-3)) : h('p', { class: 'journal' }, journal(s, this.game.world.carId, Math.max(37, s.peakFever), g.code.seed)),
      h('p', {}, lit >= ENOUGH ? h('b', {}, 'You know the way home now.') : `${lit} of ${ENOUGH} windows lit.`, found.length ? '' : ' None tonight. Look for the tall golden light.'));
    const right = h('section', {},
      h('div', { class: 'big' }, num(r?.score ?? g.score), !r ? h('em', { class: 'dim' }, 'off the record') : r.dailyRecord ? h('em', {}, 'best of the night') : r.record ? h('em', {}, 'best night yet') : h('em', { class: 'dim' }, `best ${num(r.best.score)}`)),
      h('dl', {},
        row('Distance', km(s.distance)), row('Dreams', String(s.flips)), row('Peak fever', `${s.peakFever.toFixed(1)}°`), row('Near misses', String(s.nears)), row('Rings', String(s.rings)), row('Shards', `+${s.shards + this.news.length * 2}`)),
      r?.unlocked.length ? h('ul', { class: 'unlocks' }, ...r.unlocked.map((u) => h('li', {}, describe(u)))) : next ? h('p', { class: 'dim' }, `${Math.max(0, next.at - save.shards)} shards until something new`) : null,
      h('nav', { class: 'menu' },
        lit >= ENOUGH && save.home === 0 ? this.btn('Drive home', () => this.goHome(), { first: true, hint: 'she left the window on' }) : null,
        this.btn('Fall back asleep', () => this.drive(), { first: lit < ENOUGH || save.home > 0, key: this.keyFor('restart') }),
        this.btn('Same dream again', () => this.begin(g.code.text), { key: 'T' }),
        this.btn('Back to the title', () => this.toTitle(), { key: 'Esc' })),
      h('p', { class: 'dim' }, 'Dream code ', code));
    return [h('div', { class: 'night' }, left, right)];
  }

  private keyFor(a: Action): string {
    return labelOf(this.game.input.map[a].find(Boolean) ?? '');
  }

  /** Keys mashed at the moment of the crash must not skip the result. */
  get overIsFresh(): boolean {
    return this.screen === 'over' && performance.now() - this.overSince < 900;
  }

  private codeScreen(): Node[] {
    const input = h('input', { type: 'text', maxlength: 44, placeholder: 'VELVET-OTTER-42', spellcheck: 'false', autocomplete: 'off', 'aria-label': 'Dream code', 'data-first': true });
    const go = (): void => {
      this.game.input.typing = false;
      input.blur();
      this.begin(input.value || freshCode(this.game.save).text);
    };
    input.addEventListener('focus', () => (this.game.input.typing = true));
    input.addEventListener('blur', () => (this.game.input.typing = false));
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') go();
      else if (e.key === 'Escape') this.back();
    });
    return [
      h('div', { class: 'card' },
        strokeWord('Dream code', 1.7, 'head'),
        h('p', {}, 'The same words always lead down the same road. Any words will do.'),
        input,
        h('nav', { class: 'menu' }, this.btn('Drive it', go), this.btn('Back', () => this.back(), { key: 'Esc' }))),
    ];
  }

  private codexScreen(): Node[] {
    const s = this.game.save;
    const info = h('div', { class: 'info' });
    const tell = (id: string | null): void => {
      const f = DREAMS.find((x) => x.id === id);
      if (!f) info.replaceChildren(h('b', {}, '???'), h('p', {}, 'You have not dreamt this one yet.'));
      else {
        const lit = s.memories.includes(f.id);
        const truth = lit ? MEMORY[f.id] : f.kind !== 'normal' ? TRUTH[f.id] : 'There is a lit window in this one. You have not reached it yet.';
        info.replaceChildren(h('b', {}, f.name), h('p', { class: lit || f.kind !== 'normal' ? 'true' : 'dim' }, truth ?? ''), h('small', {}, `${f.twist} Dreamt ${s.seen[f.id]} times.`));
      }
    };
    const cards = [...DREAMS].sort((a, b) => a.order - b.order).map((f) => {
      const known = (s.seen[f.id] ?? 0) > 0;
      const pic = known ? this.album[f.id] : undefined;
      const p = f.palette;
      const hex = (n: number): string => `#${n.toString(16).padStart(6, '0')}`;
      const art = known
        ? h('span', { class: 'art', style: pic ? `background-image:url(${pic})` : `background:linear-gradient(${hex(p.fog)},${hex(p.accent)} 70%,${hex(p.road)} 71%)` })
        : h('span', { class: 'art noise' });
      if (f.kind === 'normal') {
        const w = h('i', { class: s.memories.includes(f.id) ? 'pane on lit' : 'pane on' });
        w.innerHTML = pane();
        art.append(w);
      }
      const b = h('button', { type: 'button', class: `flip ${known ? '' : 'locked'} ${f.kind}` }, art, h('span', {}, known ? f.name : '???'));
      b.addEventListener('focus', () => tell(known ? f.id : null));
      b.addEventListener('pointerenter', () => tell(known ? f.id : null));
      return b;
    });
    const seen = DREAMS.filter((f) => s.seen[f.id]).length;
    const words = s.secrets.length;
    const mods = MODS.map((m) => h('span', { class: s.mods[m.id] ? '' : 'locked' }, s.mods[m.id] ? m.name : '???'));
    tell(null);
    return [
      h('div', { class: 'wide' },
        h('header', {}, strokeWord('Windows', 1.7, 'head'), h('span', { class: 'dim' }, `${s.memories.length} of ${WINDOWS.length} lit, ${seen} of ${DREAMS.length} dreams seen`), this.btn('Back', () => this.back(), { key: 'Esc' })),
        h('div', { class: 'grid' }, ...cards),
        info,
        h('div', { class: 'mods' }, h('b', {}, 'Side effects'), ...mods, h('b', {}, words ? `Words the door knows you know: ${words}` : 'The title screen can hear you typing.'))),
    ];
  }

  private settingsScreen(): Node[] {
    const s = this.game.save.settings;
    const step = (label: string, value: () => string, change: (d: number) => void): HTMLElement => {
      const v = h('output', {}, value());
      const b = h('button', { type: 'button', class: 'step', 'data-step': '1' }, h('span', {}, label), h('i', {}, '‹'), v, h('i', {}, '›'));
      const go = (d: number): void => {
        change(d);
        v.textContent = value();
        this.game.persist();
        this.sounds.ui('move');
      };
      b.addEventListener('click', (e) => go((e as MouseEvent).detail > 0 && (e as MouseEvent).clientX < v.getBoundingClientRect().left ? -1 : 1));
      b.addEventListener('step', (e) => go((e as CustomEvent<number>).detail));
      return b;
    };
    const cycle = <T,>(list: readonly T[], cur: T, d: number): T => list[(list.indexOf(cur) + d + list.length) % list.length] as T;
    const pct = (v: number): string => (v <= 0.001 ? 'off' : `${Math.round(v * 100)}%`);
    const vol = (v: number, d: number): number => Math.round(Math.min(1, Math.max(0, v + d * 0.1)) * 10) / 10;
    const costumes: (CarId | 'dream')[] = ['dream', ...CAR_IDS.filter((id) => hasCar(this.game.save, id))];
    const moods = Object.keys(MOODS).filter((id) => hasMood(this.game.save, id));
    const names: Record<string, string> = { auto: 'Automatic', low: 'Low', high: 'High', ultra: 'Ultra' };
    return [
      h('div', { class: 'card' },
        strokeWord('Settings', 1.7, 'head'),
        h('nav', { class: 'menu steps' },
          step('Calm mode', () => (s.calm ? 'on' : 'off'), () => { s.calm = !s.calm; this.game.setCalm(s.calm); }),
          step('Picture', () => names[s.quality] ?? 'High', (d) => { s.quality = cycle(['auto', 'low', 'high', 'ultra'] as const, s.quality, d); this.onQuality(s.quality); }),
          this.btn('Controls', () => this.open('controls', true), { hint: 'every key, and a spare for each' }),
          step('Steering', () => ({ soft: 'soft', normal: 'normal', sharp: 'sharp' })[s.steering], (d) => { s.steering = cycle(['soft', 'normal', 'sharp'] as const, s.steering, d); this.game.applyControls(); }),
          step('Music', () => pct(s.music), (d) => { s.music = vol(s.music, d); this.sounds.volumes(); }),
          step('Effects', () => pct(s.sfx), (d) => { s.sfx = vol(s.sfx, d); this.sounds.volumes(); }),
          step('Captions', () => (s.captions ? 'on' : 'off'), () => { s.captions = !s.captions; }),
          step('Car', () => (s.costume === 'dream' ? 'the dream decides' : CARS[s.costume].name), (d) => { s.costume = cycle(costumes, s.costume, d); this.game.recostume(); }),
          step('Colour mood', () => (MOODS[s.mood] as Mood).name, (d) => { s.mood = cycle(moods, s.mood, d); this.mood(); this.game.redress(); }),
          this.btn('Learn to drive', () => { this.stack.length = 0; this.learn(); }, { hint: 'the first lesson again' }),
          this.btn('Back', () => this.back(), { key: 'Esc' }))),
    ];
  }

  /** Every verb with three slots for keys or mouse buttons and one for the gamepad. All of them work at once. */
  private controlsScreen(): Node[] {
    const s = this.game.save.settings;
    const said = h('p', { class: 'said', role: 'status' }, 'Pick a slot, then press a key, click a mouse button or press a gamepad button.');
    const cells = new Map<string, HTMLButtonElement>();
    const paint = (): void => {
      for (const a of ACTIONS) for (let i = 0; i < 4; i++) {
        const c = cells.get(`${a}${i}`);
        if (!c) continue;
        c.textContent = labelOf(s.controls[a][i] ?? '') || (i === 0 ? 'not set' : i === PAD_SLOT ? 'pad' : 'spare');
        c.classList.toggle('empty', !s.controls[a][i]);
      }
    };
    const store = (): void => {
      this.game.applyControls();
      this.game.persist();
      paint();
    };
    const listen = (a: Action, i: number): void => {
      const cell = cells.get(`${a}${i}`) as HTMLButtonElement;
      const pad = i === PAD_SLOT;
      cell.classList.add('listening');
      cell.textContent = '...';
      said.textContent = pad ? `${ACTION_NAMES[a]}: press a gamepad button. Esc cancels, Delete empties the slot.` : `${ACTION_NAMES[a]}: press a key or click a mouse button. Esc cancels, Delete empties the slot.`;
      const stop = (text: string): void => {
        this.game.input.capture = null;
        cell.classList.remove('listening');
        said.textContent = text;
        store();
        cell.focus({ preventScroll: true });
      };
      // The click or key that opened the slot must not be the answer to it.
      setTimeout(() => {
        this.game.input.capture = (code) => {
          if (code === 'Escape') return stop('Left as it was.');
          if (code === 'Delete' || code === 'Backspace') {
            const others = s.controls[a].filter((c, k) => k !== i && k !== PAD_SLOT && c);
            if (!pad && others.length === 0) return stop(`${ACTION_NAMES[a]} needs at least one key.`);
            s.controls[a][i] = '';
            return stop('Slot emptied.');
          }
          if (code.startsWith('Pad') !== pad) return void (said.textContent = pad ? 'That slot is for a gamepad button.' : 'Gamepad buttons go in the last column.');
          if (RESERVED.has(code)) return void (said.textContent = `${labelOf(code)} is taken by the menus or the browser. Try another.`);
          // A key can only mean one thing, so it moves.
          let from = '';
          for (const o of ACTIONS) s.controls[o].forEach((c, k) => {
            if (c !== code || (o === a && k === i)) return;
            s.controls[o][k] = '';
            if (o !== a) from = ` It no longer does "${ACTION_NAMES[o].toLowerCase()}"${s.controls[o].slice(0, PAD_SLOT).some(Boolean) ? '' : ', which now has no key'}.`;
          });
          s.controls[a][i] = code;
          this.sounds.ui('ok');
          return stop(`${labelOf(code)} is now "${ACTION_NAMES[a].toLowerCase()}".${from}`);
        };
      }, 60);
    };
    const rows = ACTIONS.map((a) => h('div', { class: 'bind' }, h('span', {}, ACTION_NAMES[a]), ...[0, 1, 2, 3].map((i) => {
      const c = h('button', { type: 'button', class: i === PAD_SLOT ? 'slot pad' : 'slot', 'aria-label': `${ACTION_NAMES[a]}, ${i === PAD_SLOT ? 'gamepad' : `key ${i + 1}`}`, onclick: () => listen(a, i) });
      cells.set(`${a}${i}`, c);
      return c;
    })));
    paint();
    return [
      h('div', { class: 'card controls-card' },
        strokeWord('Controls', 1.7, 'head'), said,
        h('div', { class: 'binds' }, h('div', { class: 'bind top' }, h('span', {}, ''), h('span', {}, 'Key'), h('span', {}, 'Spare'), h('span', {}, 'Spare'), h('span', {}, 'Gamepad')), ...rows),
        h('p', { class: 'dim' }, 'The left stick always steers. On a phone: hold a side to steer, both to boost, swipe up to jump.'),
        h('nav', { class: 'menu' },
          this.btn('Put everything back', () => { s.controls = defaultBindings(); store(); said.textContent = 'Back to how it was.'; }),
          this.btn('Back', () => this.back(), { key: 'Esc' }))),
    ];
  }

  get where(): Screen {
    return this.screen;
  }

  get host(): HTMLElement {
    return this.root;
  }
}
