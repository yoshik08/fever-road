import type { Game } from '../game';
import type { Command } from '../core/input';
import { dailyCode, parseCode, randomCode } from '../core/rng';
import { FLIPS, HOME } from '../flips';
import { MODS } from '../flips/mods';
import { bank, depthOf, describe, hasCar, hasMood, loadPolaroids, MOODS, nextUnlock, snap, type Mood, type Result } from '../meta';
import { CARS, CAR_IDS, type CarId } from '../render/cars';
import type { QualityId } from '../render/quality';
import type { FlipPlan } from '../sim/director';
import type { SimEvent } from '../sim/types';
import { hear, SPELLS, type Spell } from '../secrets';
import { h } from './dom';
import { Hud } from './hud';
import { journal } from './journal';
import { roadSign, strokeWord } from './type';

type Screen = 'none' | 'photo' | 'notice' | 'title' | 'pause' | 'over' | 'codex' | 'settings' | 'code';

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
  private stack: Screen[] = [];
  private result: Result | null = null;
  private album = loadPolaroids();
  private snapAt = Infinity;
  private snapId = '';
  private overSince = 0;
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
    root.append(this.hud.el, this.fake, this.layer, this.whisper, this.touchHint);
    game.input.onType = (ch) => this.type(ch);
    game.onFalseWake = (on) => this.falseAwakening(on);
    this.mood();
    // Paint every kind of lettering once, all but invisible. The browser compiles its own text shaders on
    // first use, and that hitch belongs in the boot, not on the first flip.
    const warm = h('div', { class: 'prepaint' },
      h('div', { class: 'flipname on' }, strokeWord('Sleep', 1.7), h('p', {}, 'sleep'), h('p', { class: 'mods' }, '+')),
      h('div', { class: 'quest on' }, 'sleep'), h('div', { class: 'boss on' }, 'sleep', h('div', { class: 'bar' }, h('i'))), h('div', { class: 'pops' }, h('div', { class: 'pop huge go' }, '42')), h('div', { class: 'caption on' }, 'sleep'),
      h('div', { class: 'layer over fake break' }, h('div', { class: 'card' }, strokeWord('Woke', 1.7, 'head'), h('div', { class: 'big' }, '6', h('em', {}, 'six')))));
    root.append(warm);
    this.hud.el.classList.add('warming');
    setTimeout(() => {
      warm.remove();
      this.hud.el.classList.remove('warming');
    }, 2500);
    game.onPhase = (p) => {
      this.hud.show(p === 'drive' || p === 'pause');
      if (p === 'drive') this.open('none');
      else if (p === 'pause') this.open('pause');
      else if (p === 'over') this.over();
      else if (p === 'title') this.open(game.save.noticed ? 'title' : 'notice');
    };
    game.onFlip = (plan) => this.flipped(plan);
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
        h('div', { class: 'card over-card' }, strokeWord('You woke up', 1.7, 'head'), h('div', { class: 'big' }, 'about six', h('em', {}, 'longest teeth yet')),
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
    if (plan.index === 0) this.hud.reset();
    this.hud.flip(plan);
    const s = this.game.save;
    if (plan.flip.kind !== 'home') s.seen[plan.flip.id] = (s.seen[plan.flip.id] ?? 0) + 1;
    // The first two visits, and every boss, come with the rule in plain words.
    if (plan.index > 0 && (plan.flip.kind === 'boss' || (s.seen[plan.flip.id] ?? 0) <= 2)) this.hud.explain(plan.flip.twist);
    for (const m of plan.mods) s.mods[m.id] = (s.mods[m.id] ?? 0) + 1;
    if (!this.album[plan.flip.id]) {
      this.snapId = plan.flip.id;
      this.snapAt = this.game.sim.time + 5;
    }
  }

  event(e: SimEvent): void {
    if (!this.game.attract) this.hud.event(e);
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
    if (c === 'restart' && (g.phase === 'drive' || g.phase === 'pause' || g.phase === 'over')) {
      this.drive();
      return;
    }
    if (c === 'retry' && g.phase === 'over') {
      this.begin(g.sim.code.text);
      return;
    }
    if (c === 'pause') {
      if (this.screen === 'codex' || this.screen === 'settings' || this.screen === 'code') this.back();
      else if (g.phase === 'drive') g.pause(true);
      else if (g.phase === 'pause') g.pause(false);
      else if (g.phase === 'over') this.toTitle();
      return;
    }
    if (this.screen === 'none') return;
    if (c === 'up') this.move(-1);
    else if (c === 'down') this.move(1);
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
    list[(i + d + list.length) % list.length]?.focus();
    this.sounds.ui('move');
  }

  private nudge(d: number): void {
    const a = document.activeElement as HTMLElement | null;
    if (a?.dataset['step']) a.dispatchEvent(new CustomEvent('step', { detail: d }));
    else if (this.screen === 'codex') this.move(d);
  }

  private press(): void {
    const a = document.activeElement as HTMLElement | null;
    if (a && this.layer.contains(a) && a.tagName === 'BUTTON') a.click();
    else this.items()[0]?.click();
  }

  private open(s: Screen, push = false): void {
    if (push) this.stack.push(this.screen);
    else this.stack.length = 0;
    this.show(s);
  }

  private back(): void {
    const s = this.stack.pop();
    this.sounds.ui('back');
    if (s) this.show(s);
  }

  private show(s: Screen): void {
    this.screen = s;
    this.game.input.typing = false;
    this.layer.className = `layer ${s}`;
    this.layer.replaceChildren(...this.render(s));
    const first = this.layer.querySelector<HTMLElement>('[data-first]') ?? this.items()[0];
    first?.focus({ preventScroll: true });
  }

  private btn(label: string, run: () => void, opts: { first?: boolean; hint?: string; key?: string } = {}): HTMLElement {
    return h('button', { type: 'button', 'data-first': opts.first, onclick: () => { this.sounds.ui('ok'); run(); } }, h('span', {}, label), opts.hint ? h('small', {}, opts.hint) : null, opts.key ? h('kbd', {}, opts.key) : null);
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
      case 'none': return [];
    }
  }

  // ---------------------------------------------------------------- actions

  drive(): void {
    this.begin(randomCode(depthOf(this.game.save.shards)).text);
  }

  begin(code: string): void {
    this.result = null;
    if (this.game.input.usingTouch) {
      this.touchHint.classList.add('on');
      setTimeout(() => this.touchHint.classList.remove('on'), 5000);
    }
    this.game.start(parseCode(code, depthOf(this.game.save.shards)));
    this.open('none');
  }

  toTitle(): void {
    this.game.start(parseCode(`TITLE-${Math.floor(Math.random() * 1e6)}`, 99), true);
    this.open('title');
  }

  private over(): void {
    this.result = this.game.counts ? bank(this.game.save, this.game.sim) : null;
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

  private titleScreen(): Node[] {
    const s = this.game.save;
    const today = dailyCode(new Date());
    const nightly = s.daily[today.words];
    const next = nextUnlock(s.shards);
    const seen = FLIPS.filter((f) => s.seen[f.id]).length;
    return [
      h('div', { class: 'brand' }, roadSign(['FEVER', 'ROAD'], { label: 'Fever Road' })),
      h('nav', { class: 'menu' },
        this.btn('Fall asleep', () => this.drive(), { first: true }),
        this.btn("Tonight's dream", () => this.begin(today.text), { hint: nightly ? `your best ${num(nightly.score)}` : 'one road, the same for everyone' }),
        this.btn('Dream code', () => this.open('code', true)),
        this.btn('Codex', () => this.open('codex', true), { hint: `${seen} of ${FLIPS.length} seen` }),
        this.btn('Settings', () => this.open('settings', true))),
      h('footer', {},
        s.best ? h('span', {}, `Best ${num(s.best.score)}, ${km(s.best.distance)}, ${s.best.flips} flips`) : h('span', {}, 'Steer with arrows or A D. Shift boosts. Space jumps.'),
        next ? h('span', {}, `${next.at - s.shards} shards until ${s.runs === 0 ? '???' : describe(next).split(':')[0]?.toLowerCase()}`) : h('span', {}, 'Everything is unlocked. Go outside.')),
    ];
  }

  private pauseScreen(): Node[] {
    const g = this.game.sim;
    return [
      h('div', { class: 'card' },
        strokeWord('Held breath', 1.7, 'head'),
        h('p', { class: 'dim' }, `${g.code.text}  /  ${g.flip.def.name}`),
        h('nav', { class: 'menu' },
          this.btn('Exhale', () => this.game.pause(false), { first: true, key: 'Esc' }),
          this.btn('New dream', () => this.drive(), { key: 'R' }),
          this.btn('Take a photograph', () => this.photo(true), { key: 'F9' }),
          this.btn('Settings', () => this.open('settings', true)),
          this.btn('Wake up', () => this.toTitle()))),
    ];
  }

  private overScreen(): Node[] {
    const g = this.game.sim;
    const r = this.result;
    const s = g.stats;
    const story = h('p', { class: 'journal' }, journal(s, this.game.world.carId, Math.max(37, s.peakFever), g.code.seed));
    const row = (k: string, v: string): HTMLElement => h('div', {}, h('dt', {}, k), h('dd', {}, v));
    const next = nextUnlock(this.game.save.shards);
    const code = h('button', { type: 'button', class: 'copy', onclick: () => {
      void navigator.clipboard?.writeText(g.code.text).then(() => (code.dataset['done'] = 'copied'), () => undefined);
    } }, g.code.text);
    return [
      h('div', { class: 'card over-card' },
        strokeWord('You woke up', 1.7, 'head'),
        h('div', { class: 'big' }, num(g.score), !r ? h('em', { class: 'dim' }, 'off the record, you cheated beautifully') : r.dailyRecord ? h('em', {}, 'best of the night') : r.record ? h('em', {}, 'longest dream yet') : h('em', { class: 'dim' }, `best ${num(r.best.score)}`)),
        h('dl', {},
          row('Distance', km(s.distance)), row('Flips survived', String(s.flips)), row('Peak fever', `${s.peakFever.toFixed(1)}°`), row('Near misses', String(s.nears)),
          row('Longest air', `${s.bestAir.toFixed(1)} s`), row('Shards', `+${s.shards}`)),
        story,
        r?.unlocked.length ? h('ul', { class: 'unlocks' }, ...r.unlocked.map((u) => h('li', {}, describe(u)))) : next ? h('p', { class: 'dim' }, `${next.at - this.game.save.shards} shards until something new`) : null,
        h('nav', { class: 'menu' },
          this.btn('Fall back asleep', () => this.drive(), { first: true, key: 'R' }),
          this.btn('Same dream again', () => this.begin(g.code.text), { key: 'T' }),
          this.btn('Get out of bed', () => this.toTitle(), { key: 'Esc' })),
        h('p', { class: 'dim' }, 'Dream code ', code)),
    ];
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
      this.begin(input.value || randomCode(depthOf(this.game.save.shards)).text);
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
      const f = FLIPS.find((x) => x.id === id);
      if (!f) info.replaceChildren(h('b', {}, '???'), h('p', {}, 'You have not dreamt this one yet.'));
      else info.replaceChildren(h('b', {}, f.name), h('p', {}, f.twist), h('small', {}, `Car: ${CARS[f.car].name}. Dreamt ${s.seen[f.id]} times.`));
    };
    const cards = [...FLIPS].sort((a, b) => a.order - b.order).map((f) => {
      const known = (s.seen[f.id] ?? 0) > 0;
      const pic = known ? this.album[f.id] : undefined;
      const p = f.palette;
      const hex = (n: number): string => `#${n.toString(16).padStart(6, '0')}`;
      const art = known
        ? h('span', { class: 'art', style: pic ? `background-image:url(${pic})` : `background:linear-gradient(${hex(p.fog)},${hex(p.accent)} 70%,${hex(p.road)} 71%)` })
        : h('span', { class: 'art noise' });
      const b = h('button', { type: 'button', class: `flip ${known ? '' : 'locked'} ${f.kind}` }, art, h('span', {}, known ? f.name : '???'));
      b.addEventListener('focus', () => tell(known ? f.id : null));
      b.addEventListener('pointerenter', () => tell(known ? f.id : null));
      return b;
    });
    const seen = FLIPS.filter((f) => s.seen[f.id]).length;
    const words = s.secrets.length;
    const mods = MODS.map((m) => h('span', { class: s.mods[m.id] ? '' : 'locked' }, s.mods[m.id] ? m.name : '???'));
    tell(null);
    return [
      h('div', { class: 'wide' },
        h('header', {}, strokeWord('Codex', 1.7, 'head'), h('span', { class: 'dim' }, `${seen} of ${FLIPS.length} dreams`), this.btn('Back', () => this.back(), { key: 'Esc' })),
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
          step('Music', () => pct(s.music), (d) => { s.music = vol(s.music, d); this.sounds.volumes(); }),
          step('Effects', () => pct(s.sfx), (d) => { s.sfx = vol(s.sfx, d); this.sounds.volumes(); }),
          step('Captions', () => (s.captions ? 'on' : 'off'), () => { s.captions = !s.captions; }),
          step('Car', () => (s.costume === 'dream' ? 'the dream decides' : CARS[s.costume].name), (d) => { s.costume = cycle(costumes, s.costume, d); this.game.recostume(); }),
          step('Colour mood', () => (MOODS[s.mood] as Mood).name, (d) => { s.mood = cycle(moods, s.mood, d); this.mood(); this.game.redress(); }),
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
