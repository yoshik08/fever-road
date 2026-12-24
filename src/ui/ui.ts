import { titleCode, type Game, type Phase } from '../game';
import type { Command } from '../core/input';
import { dailyCode, parseCode, type DreamCode } from '../core/rng';
import { ACTIONS, ACTION_NAMES, defaultBindings, labelOf, PAD_SLOT, RESERVED, type Action } from '../core/bindings';
import { CHAPTERS, chapterOf, type Chapter } from '../doors';
import { DREAMS, HOME, WINDOWS } from '../flips';
import { MEMORY, SURFACE, TRUTH } from '../story';
import { next, nightOf, nightRun } from '../campaign';
import { awake, LAST, LENGTH, NIGHTS, rankOf, type Rank } from '../nights';
import { BEDSIDES, LAST_STRING } from '../scenes/bedside';
import { doorFilm, KNOCK } from '../scenes/doors';
import { FINALE } from '../scenes/finale';
import { asleep, type RoomState } from '../scenes/room';
import type { Film, Line } from '../scenes/film';
import { OPENING } from '../scenes/opening';
import { MODS } from '../flips/mods';
import { bank, depthOf, describe, unlockedSince, freshCode, hasCar, hasMood, loadPolaroids, MOODS, nextUnlock, snap, type Mood, type Result } from '../meta';
import { CARS, CAR_IDS, type CarId } from '../render/cars';
import type { QualityId } from '../render/quality';
import type { FlipPlan } from '../sim/director';
import type { SimEvent } from '../sim/types';
import { hear, SPELLS, type Spell } from '../secrets';
import { h } from './dom';
import { grouped, Hud, pane } from './hud';
import { journal } from './journal';
import { COMPANY } from '../company';
import { forgetAll } from '../core/save';
import { handheld } from '../core/tilt';
import { oneThread } from '../render/ready';
import { gather, KEEPSAKES, type Keepsake } from '../keepsakes';
import { shelf } from '../scenes/room';
import { clock, countUp, rankLine, sleeper, strip, wakeBar, type NightReport } from './result';
import { roadSign, strokeWord } from './type';

type Screen = 'none' | 'film' | 'photo' | 'controls' | 'ending' | 'notice' | 'title' | 'pause' | 'over' | 'night' | 'nights' | 'endless' | 'codex' | 'settings' | 'code' | 'about' | 'shelf' | 'hold';
/** Screens that lie on top of another one and close with Escape. */
const SHEETS: readonly Screen[] = ['controls', 'codex', 'settings', 'code', 'nights', 'endless', 'about', 'shelf'];

export interface Sounds {
  ui(kind: 'move' | 'ok' | 'back' | 'tick' | 'stamp'): void;
  volumes(): void;
}

const km = (m: number): string => (m >= 1000 ? `${(m / 1000).toFixed(m >= 10000 ? 0 : 1)} km` : `${Math.floor(m)} m`);
const num = (n: number): string => Math.floor(n).toLocaleString('en-US');

/** Phones and tablets play on the whole screen unless the player has said no in the settings. */
let whole = true;

/**
 * The whole screen, and lying down however far it is leaned. Has to be the answer to a tap, so every tap that finds the browser's
 * bars on the screen asks again. An iPhone has no such thing; there the page has to be put on the home screen.
 */
async function sideways(): Promise<void> {
  if (!whole || !handheld() || !document.fullscreenEnabled) return;
  try {
    if (!document.fullscreenElement) await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
    await (screen.orientation as ScreenOrientation & { lock?: (to: string) => Promise<void> }).lock?.('landscape');
  } catch {
    // Some browsers and some frames forbid it. It plays without.
  }
}

/** Only works as the direct answer to a key or a click, which is what a menu is. Esc stays with the game where the browser allows it. */
async function fullScreen(): Promise<void> {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else {
      await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
      await (navigator as Navigator & { keyboard?: { lock?: (keys: string[]) => Promise<void> } }).keyboard?.lock?.(['Escape']);
    }
  } catch {
    // A frame on somebody else's page may forbid it.
  }
}

/** Some pages do not let a frame take the keyboard by itself. It gets it with the first click then. */
function mayFocus(): boolean {
  const policy = (document as Document & { featurePolicy?: { allowsFeature(name: string): boolean; features(): string[] } }).featurePolicy;
  const name = 'focus-without-user-activation';
  return top === self || document.hasFocus() || !policy?.features().includes(name) || policy.allowsFeature(name);
}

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
  private report: NightReport | null = null;
  /** What has already been written into the save from the run in progress. */
  private paid = { shards: 0, distance: 0, nears: 0, smashes: 0, bosses: 0, sheep: 0 };
  private typed = '';
  private whisper = h('div', { class: 'whisper', role: 'status' });
  private idleAt = performance.now() + 25000;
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
    root.append(this.hud.el, this.layer, this.subs, this.logo, this.whisper, this.touchHint, this.stop);
    game.onFilm = (f) => this.curtain(f);
    root.addEventListener('pointerdown', () => this.screen === 'film' && this.skip());
    this.layer.addEventListener('focusin', (e) => (this.chosen = e.target as HTMLElement));
    // A click beside everything does not let go of what was chosen.
    this.layer.addEventListener('click', () => this.layer.contains(document.activeElement) || this.settle());
    game.input.onType = (ch) => this.type(ch);
    game.onFalseWake = (on) => this.falseAwakening(on);
    this.mood();
    // Paint every kind of lettering once, all but invisible. The browser compiles its own text shaders on
    // first use, and that hitch belongs in the boot, not on the first flip.
    const warm = h('div', { class: 'prepaint' },
      h('div', { class: 'flipname on' }, strokeWord('Sleep', 1.7), h('p', {}, 'sleep'), h('p', { class: 'mods' }, '+')),
      h('div', { class: 'pops' }, h('div', { class: 'pop huge go' }, '42')), h('div', { class: 'caption on' }, 'sleep'), h('div', { class: 'caption on memory' }, 'sleep'), h('div', { class: 'caption on plain' }, 'sleep'), h('div', { class: 'teach on' }, h('b', {}, 'sleep'), h('p', {}, 'sleep')),
      h('div', { class: 'caption on lull' }, 'sleep'), h('div', { class: 'under on' }, strokeWord('Sleep', 1.7), h('span', {}, 'sleep')),
      h('div', { class: 'layer over' }, h('div', { class: 'result' }, strokeWord('Woke', 1.7, 'head'), h('div', { class: 'big' }, '6', h('em', {}, 'six')))));
    root.append(warm);
    addEventListener('pointerup', (e) => e.pointerType === 'touch' && void sideways(), { capture: true });
    document.addEventListener('visibilitychange', () => (this.idleAt = performance.now() + 25000));
    document.addEventListener('fullscreenchange', () => {
      const o = this.layer.querySelector('.full output');
      if (o) o.textContent = document.fullscreenElement ? 'on' : 'off';
    });
    this.logo.classList.add('warming');
    this.hud.el.classList.add('warming');
    setTimeout(() => {
      warm.remove();
      this.logo.classList.remove('warming');
      this.hud.el.classList.remove('warming');
    }, 2500);
    game.roomState = () => this.bedroom();
    game.onUnder = (n) => this.hud.sunk(n);
    /** Unless something else has begun by then. */
    const later = (p: Phase, then: () => void): void => void setTimeout(() => game.phase === p && then());
    game.onPhase = (p) => {
      this.hud.show((p === 'drive' || p === 'pause') && game.falseWake <= 0);
      this.host.classList.toggle('driving', p === 'drive');
      if (p === 'film') this.open('film');
      else if (p === 'drive') this.open('none');
      else if (p === 'pause') this.open('pause');
      // These arrive in the middle of a frame, and what they lead to swaps the world. One breath later it is safe.
      else if (p === 'over') later(p, () => this.over());
      else if (p === 'ending') later(p, () => this.arrive());
      else if (p === 'rest' && !game.lounge) later(p, () => this.won());
      else if (p === 'title') {
        // The bedroom has arrived behind whatever is being read.
        const early = this.early && this.screen !== 'none';
        this.early = false;
        if (!early) this.open(game.save.noticed ? 'title' : 'notice');
      }
    };
    game.onFlip = (plan) => this.flipped(plan);
    game.onWait = () => this.open('none');
    game.filmsAfter = (night, mode) => (mode === 'homeward' ? [FINALE] : night ? [...(night.n < LAST ? [BEDSIDES[night.n - 1] as Film] : [LAST_STRING]), this.tale(night.n)] : []);
    shelf.put(game.save.shelf);
  }

  private early = false;
  /** The first screen. It needs no graphics, so it does not wait for any. */
  first(): void {
    this.early = true;
    this.open(this.game.save.noticed ? 'title' : 'notice');
  }

  // ---------------------------------------------------------------- films

  private words = h('p');
  private ask = h('small', {}, 'again to skip');
  private head = h('div', { class: 'chapter' });
  private subs = h('div', { class: 'subs', role: 'status' }, this.head, this.words, this.ask);
  private logo = h('div', { class: 'logo', 'aria-hidden': 'true' }, roadSign(['FEVER', 'ROAD'], { label: 'Fever Road' }));
  private lineOff = 0;
  private askedAt = -1e9;

  private curtain(f: Film | null): void {
    this.subs.className = f ? 'subs on' : 'subs';
    this.words.textContent = '';
    this.head.className = 'chapter';
    this.askedAt = -1e9;
    // A film in chapters says how to get on, and then leaves it at that.
    const parts = (f?.marks?.length ?? 0) > 0;
    const how = { keys: 'Enter: next door. Esc: enough', pad: 'A: next door. B: enough', touch: 'Tap for the next door', tilt: 'Tap for the next door' };
    this.ask.textContent = parts ? how[this.game.input.hands] : 'again to skip';
    if (parts) {
      this.askedAt = performance.now() + 3400;
      this.subs.classList.add('ask');
    }
    this.host.classList.toggle('driving', f !== null);
  }

  /** A line of a film. Real voices are warm, the other one is not. */
  subtitle(l: Line): void {
    this.words.textContent = l.text;
    this.words.className = `on ${l.who ?? ''}`;
    this.lineOff = performance.now() + l.hold * 1000;
  }

  /** The name of a door, `head:6:0:The Knock`. A lie has the same name in the wrong colour. */
  chapter(cue: string): void {
    const [, n, lie, ...title] = cue.split(':');
    this.words.className = '';
    this.head.className = 'chapter';
    void this.head.offsetWidth;
    this.head.replaceChildren(h('small', {}, `Door ${n}${lie === '1' ? ', still shut' : ''}`), strokeWord(title.join(':'), 1.7));
    this.head.className = `chapter on ${lie === '1' ? 'lie' : ''}`;
  }

  /** The first press asks, the second one skips. In a film with chapters every press is the next one. */
  private skip(all = false): void {
    const now = performance.now();
    if (this.game.cinema?.film.marks) {
      if (all || !this.game.cinema.hop()) this.game.cutFilm();
      this.words.className = '';
      return;
    }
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

  private touchHint = h('div', { class: 'touch' });
  /** Phones have no key for it. */
  private stop = h('button', { type: 'button', class: 'stop', 'aria-label': 'Pause', tabindex: -1, onpointerdown: (e: Event) => { e.stopPropagation(); this.game.pause(true); } }, h('i'), h('i'));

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
    // Nothing of the game may be on the screen, or nobody believes it.
    const drive = this.game.phase === 'drive' || this.game.phase === 'pause';
    this.hud.show(!on && drive);
    this.subs.classList.toggle('on', on);
    if (on) return;
    this.words.className = '';
    this.lineOff = 0;
  }

  /** Any input wakes the menus after the title has been left alone. */
  stir(): void {
    this.idleAt = performance.now() + 25000;
    if (!this.host.classList.contains('idle')) return;
    this.host.classList.remove('idle');
    if (this.screen === 'title') this.game.rest('title');
  }

  /** The room as the story has left it. */
  private bedroom(): RoomState {
    const s = this.game.save;
    if (s.home === 0) return asleep(s.nights);
    // Afterwards: a late morning, and two people with thirty-one years to catch up on.
    const t = this.game.time % 13;
    return { ...asleep(LAST), lull: 0, dawn: 0.85, lids: 0.14, fever: 0, smile: 1, turn: 0.75, care: 1, talk: t > 1 && t < 4.2 ? 1 : 0, mouth: t > 5.4 && t < 7.5 ? 0.3 + 0.3 * Math.abs(Math.sin(t * 8)) : 0.05 };
  }

  /** Accent colour everywhere, plus the grade of the home world. */
  mood(): void {
    const id = hasMood(this.game.save, this.game.save.settings.mood) ? this.game.save.settings.mood : 'fever';
    const m = MOODS[id] as Mood;
    document.documentElement.style.setProperty('--hot', m.accent);
    HOME.look = { shadows: m.shadows, highlights: m.highlights, tint: m.tint, saturation: m.saturation, rays: 0.75 };
  }

  private flipped(plan: FlipPlan): void {
    const g = this.game;
    if (g.attract) return;
    if (plan.index === 0) {
      this.hud.reset();
      this.news = [];
      this.found = [];
      this.before = g.save.shards;
      this.paid = { shards: 0, distance: 0, nears: 0, smashes: 0, bosses: 0, sheep: 0 };
    }
    this.hud.flip(plan);
    if (plan.index > 0 && g.mode === 'lesson') this.taught();
    if (g.night && plan.index > 0) this.arriveAt(g.night.n);
    const s = this.game.save;
    if (plan.flip.kind !== 'home' && plan.flip.kind !== 'finale') s.seen[plan.flip.id] = (s.seen[plan.flip.id] ?? 0) + 1;
    if (plan.flip.kind === 'finale') return;
    // The first two visits, and every boss, come with the rule in plain words.
    if (plan.index > 0 && (plan.flip.kind === 'boss' || (s.seen[plan.flip.id] ?? 0) <= 2)) this.hud.explain(plan.flip.twist, plan.flip.kind === 'boss' && g.night ? 4.4 : 1.9);
    for (const m of plan.mods) s.mods[m.id] = (s.mods[m.id] ?? 0) + 1;
    if (!this.album[plan.flip.id]) {
      this.snapId = plan.flip.id;
      this.snapAt = this.game.sim.time + 5;
    }
  }

  /** The next dream of a night: everything so far is safe, and the Lull has an opinion. */
  private arriveAt(n: number): void {
    const g = this.game;
    const s = g.save;
    this.tally();
    if (n === s.nights + 1) s.checkpoint = { night: n, stop: g.stop, score: Math.floor(g.sim.score), unders: g.sim.unders, seconds: g.sim.seconds };
    g.persist();
    if (g.sim.final) this.hud.taunt(nightOf(n).taunt, 1.1, 3);
    else if (g.stop > 0) this.hud.whisper(n, 9);
  }

  /** Adds what the run has earned since the last time to the save. */
  private tally(): void {
    const save = this.game.save;
    const st = this.game.sim.stats;
    const p = this.paid;
    save.shards += Math.max(0, st.shards - p.shards);
    p.shards = Math.max(p.shards, st.shards);
    for (const k of ['distance', 'nears', 'smashes', 'bosses', 'sheep'] as const) {
      save.totals[k] += Math.max(0, st[k] - p[k]);
      p[k] = Math.max(p[k], st[k]);
    }
  }

  event(e: SimEvent): void {
    if (this.game.attract) return;
    this.hud.event(e);
    if (e.type === 'pickup' && e.kind === 'memory') this.light(this.game.sim.flip.def.id);
    for (const k of this.collect(e)) this.hud.say(k.said, 5.4, 'plain');
  }

  /** Things Wren has put on the shelf during this drive. */
  private found: Keepsake[] = [];

  private collect(e: SimEvent | null = null): Keepsake[] {
    const [st, p] = [this.game.sim.stats, this.paid];
    const run = e ? { distance: st.distance - p.distance, smashes: st.smashes - p.smashes, sheep: st.sheep - p.sheep } : { distance: 0, smashes: 0, sheep: 0 };
    const fresh = gather(this.game.save, run, e);
    if (fresh.length === 0) return fresh;
    shelf.put(fresh.map((k) => k.id), true);
    this.found.push(...fresh);
    this.game.persist();
    return fresh;
  }

  /** Sixteen places, and what to do for the ones that are still empty. */
  private shelfScreen(): Node[] {
    const has = this.game.save.shelf;
    return [
      h('div', { class: 'card shelf-card' },
        strokeWord('The shelf', 1.7, 'head'),
        h('p', {}, has.length === KEEPSAKES.length ? 'It is full. She says you may stop now.' : 'Wren finds things about the house while you are asleep, and puts them where you can see them.'),
        h('ul', { class: 'keepsakes' }, ...KEEPSAKES.map((k) => h('li', { class: has.includes(k.id) ? 'here' : '' }, h('b', {}, has.includes(k.id) ? k.name : k.hint), h('span', {}, has.includes(k.id) ? k.said : 'nothing there yet')))),
        h('nav', { class: 'menu' }, this.btn('Back', () => this.back(), { first: true, key: 'Esc' }))),
    ];
  }

  /** On a result screen: the newest thing on the shelf. */
  private gifted(): HTMLElement | null {
    this.collect();
    const k = this.found.at(-1);
    const more = this.found.length - 1;
    return k ? h('div', { class: 'gift' }, h('small', {}, more > 0 ? `On the shelf, with ${more} more` : 'On the shelf'), h('b', {}, k.name), h('p', {}, k.said)) : null;
  }

  /** Written down at once. Waking up, giving up or closing the tab cannot shut a door again. */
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
    // An older browser cannot, and then that dream has no picture.
    snap(() => g.glimpse(wide, tall), this.snapId, this.album).catch(() => undefined);
  }

  update(now: number): void {
    const g = this.game;
    this.host.classList.toggle('pad', g.input.usingPad);
    this.stop.classList.toggle('on', g.phase === 'drive' && !g.attract && g.input.usingTouch);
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
    else if (this.screen === 'title' && now > this.idleAt && this.game.lounge && !this.game.pantry) {
      // Left alone, the camera goes to see what he is dreaming.
      this.host.classList.add('idle');
      this.game.start(titleCode(), true);
    }
    const guest = this.game.lounge ? null : this.game.world.guest;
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
    // One run is on its way. A key now would only ask for another.
    if (g.waiting && this.screen === 'none') return;
    if (this.screen === 'film') {
      if (c === 'confirm' || c === 'pause' || c === 'back') this.skip(c !== 'confirm');
      return;
    }
    if (c === 'photo') {
      if (g.phase !== 'boot') this.photo(g.rig.photo === null);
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
    if (c === 'restart' && (this.screen === 'none' || this.screen === 'pause' || this.screen === 'over') && g.mode !== 'homeward') {
      const teaching = g.mode === 'lesson' && g.sim.lesson && !g.sim.lesson.over;
      if (this.screen !== 'over' && teaching) g.night ? this.sleep(g.night.n, 0) : this.learn();
      else if (this.screen !== 'over' && g.night) this.again();
      else this.drive();
      return;
    }
    if (c === 'retry' && this.screen === 'over') {
      this.begin(g.sim.code.text);
      return;
    }
    // In the lesson, Enter skips ahead to the first real dream.
    if (c === 'confirm' && this.screen === 'none' && g.mode === 'lesson' && g.sim.lesson && !g.sim.lesson.over) {
      g.sim.lesson.finish(g.sim);
      return;
    }
    // Back leaves whatever Esc leaves, except the road.
    if (c === 'pause' || (c === 'back' && this.screen !== 'none')) {
      if (SHEETS.includes(this.screen)) this.back();
      else if (g.phase === 'drive') g.pause(true);
      else if (g.phase === 'pause') g.pause(false);
      else if (this.screen === 'over' || this.screen === 'night' || this.screen === 'ending') this.toTitle();
      return;
    }
    if (this.screen === 'none') return;
    // The controls are a table: up and down go by rows.
    const row = this.screen === 'controls' && document.activeElement?.classList.contains('slot') ? 4 : 1;
    if (c === 'up') this.move(-row);
    else if (c === 'down') this.move(row);
    else if (c === 'left' || c === 'right') this.nudge(c === 'left' ? -1 : 1);
    else if (c === 'confirm') this.press();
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
    else if (c === 'closer' || c === 'further') this.zoom(c === 'closer' ? 0.8 : 1.25);
    else if (c === 'confirm') this.press();
    else if (c === 'pause' || c === 'back' || c === 'photo') this.photo(false);
  }
  private develop = false;

  private zoom(d: number): void {
    const p = this.game.rig.photo;
    if (p) p.dist = Math.min(26, Math.max(2.4, p.dist * d));
  }

  private photoScreen(): Node[] {
    const g = this.game;
    const pad = h('div', { class: 'lens' });
    pad.addEventListener('pointermove', (e) => {
      if (e.buttons === 0 || !g.rig.photo) return;
      g.rig.photo.yaw -= e.movementX * 0.006;
      g.rig.photo.pitch = Math.min(12, Math.max(0.25, g.rig.photo.pitch + e.movementY * 0.02));
    });
    pad.addEventListener('wheel', (e) => this.zoom(e.deltaY > 0 ? 1.1 : 0.91), { passive: true });
    return [pad, h('div', { class: 'shutter' }, h('span', { class: 'on-keys' }, 'arrows or drag to move, wheel to zoom'), h('span', { class: 'on-pad' }, 'left stick to move'), this.btn('Closer', () => this.zoom(0.8), { key: '+', pad: 'RT' }), this.btn('Further', () => this.zoom(1.25), { key: '-', pad: 'LT' }), this.btn('Keep it', () => { this.develop = true; }, { first: true, key: 'Enter', pad: 'A' }), this.btn('Back', () => this.photo(false), { key: 'Esc' }))];
  }

  private items(): HTMLElement[] {
    return [...this.layer.querySelectorAll<HTMLElement>('button:not([disabled]),input,a[href]')];
  }

  private move(d: number): void {
    const list = this.items();
    if (list.length === 0) return;
    const i = list.indexOf(document.activeElement as HTMLElement);
    if (i < 0) return this.settle();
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
    // Nothing is chosen, as in a frame that has not been clicked yet: the first press shows where he is, the second one means it.
    if (!a || !this.layer.contains(a)) this.settle();
    else if (a.tagName === 'INPUT') a.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
    else a.click();
  }

  /** What was chosen last on this screen. */
  private chosen: HTMLElement | null = null;

  /** Something is always chosen: what it was before, or what the screen begins with. */
  private settle(): void {
    const e = this.chosen && this.layer.contains(this.chosen) ? this.chosen : (this.layer.querySelector<HTMLElement>('[data-first]') ?? this.items()[0]);
    if (!e || !mayFocus()) return;
    e.focus({ preventScroll: true });
    // By hand: `scrollIntoView` would also move the page around a frame.
    const box = e.closest('.card, .result, .rungs, .grid');
    if (!box) return;
    const [r, b] = [e.getBoundingClientRect(), box.getBoundingClientRect()];
    box.scrollTop += Math.max(0, r.bottom - b.bottom) - Math.max(0, b.top - r.top);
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
    this.chosen = this.items()[under.at] ?? null;
    this.settle();
  }

  private show(s: Screen): void {
    if (this.screen === 'controls') this.game.input.capture = null;
    this.screen = s;
    document.body.dataset['screen'] = s;
    // Whoever has just come here is not idle, however long the film before it was.
    this.idleAt = performance.now() + 25000;
    this.game.input.typing = false;
    this.layer.className = `layer ${s}`;
    this.layer.replaceChildren(...this.render(s));
    this.chosen = null;
    this.settle();
  }

  /** `key` and `pad` are written on the button, whichever of the two is being used. */
  private btn(label: string, run: () => void, opts: { first?: boolean; hint?: string; key?: string; pad?: string } = {}): HTMLElement {
    const pad = opts.pad ?? (opts.key === 'Esc' ? 'B' : '');
    return h('button', { type: 'button', 'data-first': opts.first, onclick: () => {
      // A left click also jumps, so one can still be on its way when a screen appears.
      if (this.overIsFresh) return;
      this.sounds.ui('ok');
      run();
    } }, h('span', {}, label), opts.hint ? h('small', {}, opts.hint) : null, opts.key ? h('kbd', { class: 'on-keys' }, opts.key) : null, pad ? h('kbd', { class: 'on-pad' }, pad) : null);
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
      case 'ending': return this.creditsScreen();
      case 'night': return this.nightScreen();
      case 'nights': return this.nightsScreen();
      case 'endless': return this.endlessScreen();
      case 'controls': return this.controlsScreen();
      case 'about': return this.aboutScreen();
      case 'shelf': return this.shelfScreen();
      case 'hold': return this.holdScreen();
      case 'none': return [];
    }
  }

  // ---------------------------------------------------------------- actions

  /** What was about to begin when the phone had to be explained first. */
  private onward: (() => void) | null = null;

  /**
   * A phone in the hand: before the very first drive, how to hold it. Afterwards only the sensor is switched on, which has to
   * happen in a tap. True if `run` has to wait for the answer.
   */
  private hands(run: () => void): boolean {
    if (!handheld()) return false;
    const s = this.game.save.settings;
    if (s.held) {
      if (s.tilt) void this.game.input.tilt.allow();
      return false;
    }
    this.onward = run;
    this.open('hold');
    return true;
  }

  private holdScreen(): Node[] {
    const g = this.game;
    const s = g.save.settings;
    const go = (tilt: boolean) => (): void => {
      s.tilt = tilt;
      s.held = true;
      const begin = (): void => {
        g.applyControls();
        g.persist();
        const run = this.onward;
        this.onward = null;
        run?.();
      };
      if (!tilt) return begin();
      // The question of an iPhone or iPad comes now. No is an answer too: then the thumbs steer.
      void g.input.tilt.allow().then((yes) => {
        s.tilt = yes;
        begin();
      });
    };
    return [
      h('div', { class: 'card hold-card' },
        h('div', { class: 'phone', 'aria-hidden': 'true' }, h('i')),
        h('h2', {}, 'Hold it like a steering wheel'),
        h('p', {}, 'Lean it to steer. The right thumb boosts: hold it, or hammer it. The left thumb jumps. However you lie when it begins is straight ahead.'),
        // An iPhone gives the whole screen only to pages that live among the apps.
        document.fullscreenEnabled || matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches ? null : h('p', { class: 'dim' }, 'For the whole screen: Share, then Add to Home Screen, and start it from there.'),
        h('div', { class: 'choice' },
          this.btn('I am holding it', go(true), { first: true, hint: 'it may ask to use motion' }),
          this.btn('Thumbs only', go(false), { hint: 'hold a side to steer' }))),
    ];
  }

  /** On with the story, wherever it stopped. The very first time it begins with how he got here. */
  private fallAsleep(): void {
    if (this.hands(() => this.fallAsleep())) return;
    const g = this.game;
    const s = g.save;
    // Somebody who said a word to the door wants to see what it does, not a chapter.
    if (g.spells.size > 0 || g.conjure) return this.drive();
    const at = next(s);
    if (s.opened) return this.sleep(at.night, at.stop);
    g.roll(OPENING, () => {
      s.opened = true;
      g.persist();
      this.sleep(at.night, at.stop);
      this.slam();
    });
  }

  /** Night `n` from dream `stop` on. The first one explains the car as it goes. */
  private sleep(n: number, stop: number): void {
    if (this.hands(() => this.sleep(n, stop))) return;
    const s = this.game.save;
    const { code, terms } = nightRun(s, n, stop);
    this.report = null;
    this.hintTouch();
    this.game.start(code, false, s.taught || n > 1 || stop > 0 ? 'story' : 'lesson', terms, nightOf(n));
    this.open('none');
  }

  /** The same dream from the top, because he wants to. */
  private again(): void {
    const g = this.game;
    if (g.phase === 'pause') g.pause(false);
    g.redo();
  }

  /** The boss of a night is down. */
  private won(): void {
    const g = this.game;
    const night = g.night;
    if (!night) return;
    const s = g.save;
    const st = g.sim.stats;
    this.tally();
    s.runs++;
    const windows = night.stops.filter((x) => s.memories.includes(x.id)).length;
    const rank = rankOf(g.sim.unders, windows, night.stops.length, st.chain);
    const fresh = night.n > s.nights;
    const from = awake(s.nights, fresh ? LENGTH - 1 : 0);
    if (fresh) {
      s.nights = night.n;
      s.checkpoint = null;
    }
    const score = Math.floor(g.sim.score);
    const old = s.results[night.n];
    const order = 'DCBAS';
    const better = !old || order.indexOf(rank) > order.indexOf(old.rank) || (rank === old.rank && score > old.score);
    // The best of everything: a night without going under stays one, even if another had the higher mark.
    const unders = Math.min(old?.unders ?? 1e9, g.sim.unders);
    const most = Math.max(old?.windows ?? 0, windows);
    if (better) s.results[night.n] = { score, rank, unders, seconds: Math.round(g.sim.seconds), windows: most };
    else Object.assign(old, { unders, windows: most });
    g.persist();
    this.report = {
      night, score, rank, unders: g.sim.unders, seconds: g.sim.seconds, windows, of: night.stops.length, chain: st.chain, nears: st.nears, record: better && old !== undefined, fresh,
      from: fresh ? from : awake(s.nights, 0), to: awake(s.nights, 0), unlocked: unlockedSince(s, this.before),
    };
    const show = (): void => {
      g.rest('rest', 'wide');
      this.overSince = performance.now();
      this.open('night');
    };
    if (!fresh) return show();
    if (night.n < LAST) g.roll(BEDSIDES[night.n - 1] as Film, show);
    // What is behind the doors of the last night has to be seen before he goes.
    else {
      const five = this.tale(night.n);
      g.roll(LAST_STRING, () => g.roll(five, () => this.goHome()));
      g.preload(five);
    }
  }

  private opened(id: string): boolean {
    return this.game.save.memories.includes(id);
  }

  /** The film behind the doors of one night, or of every night up to it. A door that is still shut gets the other version. */
  private tale(night: number, from = night): Film {
    return doorFilm(CHAPTERS.filter((c) => c.night >= from && c.night <= night), (id) => this.opened(id));
  }

  /** As far as the last door he has been through. */
  private soFar(): Chapter[] {
    const last = CHAPTERS.findLastIndex((c) => this.opened(c.id));
    return CHAPTERS.slice(0, last + 1);
  }

  /** Watches a film and comes back to this screen. */
  private watch(film: Film, back: Screen, view: 'title' | 'wide' = 'wide'): void {
    const g = this.game;
    g.roll(film, () => {
      g.rest(back === 'night' ? 'rest' : 'title', view);
      this.overSince = performance.now();
      // The list of doors lies on top of the title again, or there would be no way out of it.
      this.open(back, SHEETS.includes(back));
    });
  }

  /** The first drive, one thing at a time. */
  private learn(): void {
    if (this.hands(() => this.learn())) return;
    this.game.start(parseCode('FIRST-NIGHT', depthOf(this.game.save)), false, 'lesson');
    this.open('none');
  }

  private taught(): void {
    if (this.game.save.taught) return;
    this.game.save.taught = true;
    this.game.persist();
  }

  private goHome(): void {
    if (this.hands(() => this.goHome())) return;
    this.result = null;
    this.game.start(parseCode('THE-WAY-HOME', 99), false, 'homeward');
    // The last scene has a set of its own. There is more than a minute of road to weave it in.
    this.game.preload(FINALE);
    this.open('none');
  }

  private arrive(): void {
    const g = this.game;
    const end = (): void => {
      g.save.home++;
      g.persist();
      g.rest('rest', 'title');
      this.open('ending');
    };
    // Thirty doors, and then there is one more knock.
    const all = CHAPTERS.every((c) => this.opened(c.id));
    g.roll(FINALE, all ? () => g.roll(KNOCK, end) : end);
    if (all) g.preload(KNOCK);
  }

  /** The end, with everything it took. */
  private creditsScreen(): Node[] {
    const s = this.game.save;
    const open = CHAPTERS.filter((c) => this.opened(c.id)).length;
    const total = Object.values(s.results).reduce((a, r) => a + r.score, 0);
    const unders = Object.values(s.results).reduce((a, r) => a + r.unders, 0);
    const secs = Object.values(s.results).reduce((a, r) => a + r.seconds, 0);
    return [
      h('div', { class: 'result credits' },
        h('section', {},
          roadSign(['FEVER', 'ROAD'], { label: 'Fever Road' }),
          h('p', { class: 'say' }, open < CHAPTERS.length ? `${CHAPTERS.length - open} ${CHAPTERS.length - open === 1 ? 'door is' : 'doors are'} still shut, and he has told you what is behind ${CHAPTERS.length - open === 1 ? 'it' : 'them'}. Do not believe him.` : 'Three. And then two.'),
          this.house()),
        h('section', {},
          h('small', {}, 'Five nights'),
          h('div', { class: 'huge-score' }, countUp(total, 76, () => this.sounds.ui('tick'), () => this.sounds.ui('stamp'))),
          h('div', { class: 'ranks' }, ...NIGHTS.map((n) => h('b', { class: `rank small ${s.results[n.n]?.rank ?? ''}` }, s.results[n.n]?.rank ?? ''))),
          this.facts([['Driven', km(s.totals.distance)], ['Asleep for', clock(secs)], ['Pulled under', String(unders)], ['Near misses', num(s.totals.nears)], ['Doors', `${open} of ${CHAPTERS.length}`], ['Sheep', num(s.totals.sheep)]]),
          h('nav', { class: 'menu' }, this.btn('Get up', () => this.toTitle(), { first: true }), this.btn('Small print', () => this.open('about', true))))),
    ];
  }

  /** Everything a grown-up wants to know, on one page. */
  private aboutScreen(): Node[] {
    const link = (text: string, href: string): HTMLElement => h('a', { href, target: '_blank', rel: 'noopener noreferrer' }, text);
    let sure = false;
    const forget = this.btn('Forget everything', () => {
      if (sure) {
        forgetAll();
        location.reload();
        return;
      }
      sure = true;
      (forget.firstChild as HTMLElement).textContent = 'Really? Press once more';
    }, { hint: 'every night, door, picture and setting' });
    forget.addEventListener('blur', () => {
      sure = false;
      (forget.firstChild as HTMLElement).textContent = 'Forget everything';
    });
    const who = [COMPANY.name ? `\u00a9 ${COMPANY.year} ${COMPANY.name}` : '', COMPANY.contact].filter(Boolean).join(', ');
    const more = [COMPANY.site ? link('Website', COMPANY.site) : null, COMPANY.privacy ? link('Privacy', COMPANY.privacy) : null, link('Licences', './THIRD-PARTY-NOTICES.txt')].filter((l) => l !== null);
    return [
      h('div', { class: 'card about' },
        strokeWord('Small print', 1.7, 'head'),
        h('p', {}, h('b', {}, 'If it sits too close to home. '), 'Talk to somebody, tonight if you can. ', link('findahelpline.com', 'https://findahelpline.com'), ' knows who listens where you live. Robin got there in time. So can somebody else.'),
        h('p', {}, h('b', {}, 'What it knows about you. '), 'Nothing leaves this computer. Your nights, doors and settings are kept by this browser and nowhere else. No account, no counting, no adverts.'),
        h('p', {}, h('b', {}, 'What it is made of. '), 'Every road, face, note and noise is made while you play. three.js and postprocessing help with the drawing.'),
        h('p', { class: 'dim links' }, `Fever Road ${__VERSION__}`, who ? h('span', {}, who) : null, ...more),
        h('nav', { class: 'menu' }, forget, this.btn('Back', () => this.back(), { first: true, key: 'Esc' }))),
    ];
  }

  private facts(list: readonly (readonly [string, string])[]): HTMLElement {
    return h('dl', {}, ...list.map(([k, v], i) => h('div', { style: `--n:${i}` }, h('dt', {}, k), h('dd', {}, v))));
  }

  drive(): void {
    const code = this.upcoming ?? freshCode(this.game.save);
    this.upcoming = null;
    this.begin(code.text);
  }

  /** The next endless dream, rolled while the last one is still being counted, so that a phone can prepare it. */
  private upcoming: DreamCode | null = null;
  private roll(): void {
    if (!this.game.pantry) return;
    this.upcoming = freshCode(this.game.save);
    this.game.expect(this.upcoming, 'dream', {}, null);
  }

  private hintTouch(waited = false): void {
    const i = this.game.input;
    if (!i.usingTouch) return;
    // The sensor takes a moment to answer after it has been switched on.
    if (!waited) {
      setTimeout(() => this.hintTouch(true), 450);
      return;
    }
    const slip = this.game.save.nights > 0 ? ', flick to slip' : '';
    this.touchHint.replaceChildren(...(i.tilt.on ? ['tap to jump', `lean to steer${slip}`, 'hold or hammer to boost'] : ['hold a side to steer', `both to boost, swipe up to jump${slip}`]).map((t) => h('span', {}, t)));
    this.touchHint.classList.add('on');
    setTimeout(() => this.touchHint.classList.remove('on'), 5000);
  }

  begin(code: string): void {
    if (this.hands(() => this.begin(code))) return;
    this.result = null;
    this.hintTouch();
    this.game.start(parseCode(code, depthOf(this.game.save)));
    this.open('none');
  }

  toTitle(): void {
    if (this.game.night && !this.game.sim.won) this.tally();
    this.game.persist();
    this.game.rest('title');
    this.open('title');
  }

  /** An endless dream is over. Nothing lost, he only surfaced for a moment. */
  private over(): void {
    const g = this.game;
    const save = g.save;
    this.taught();
    this.result = g.counts || g.mode === 'lesson' ? bank(save, g.sim, this.before) : null;
    this.lastCar = g.world.carId;
    g.persist();
    g.rest('rest', 'wide');
    this.overSince = performance.now();
    this.roll();
    this.open('over');
  }

  // ---------------------------------------------------------------- screens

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
    // Somebody whose computer already asks for less motion should not have to find the right button.
    const gentle = matchMedia('(prefers-reduced-motion: reduce)').matches;
    return [
      h('div', { class: 'card notice-card' },
        h('h2', {}, 'Before you fall asleep'),
        h('p', {}, 'This dream contains flashing lights, strobing patterns, fast motion and a camera that misbehaves. A small number of people may have seizures from images like these, even without any history of them.'),
        h('p', {}, 'If you feel dizzy or unwell, stop at once. Calm mode takes out most of the flashing, the strobing and the camera shake. It lowers the risk, it does not remove it. You can switch it in Settings at any time.'),
        h('p', {}, 'The story behind the doors is a dark one: worn-out people who ask to be taken away, and one who changes their mind. It can be read as a story about suicide. Every scene of it can be skipped.'),
        !oneThread(this.game.renderer.getContext() as WebGL2RenderingContext) ? null : h('p', { class: 'dim' }, 'This browser builds every new dream while you drive, and you will feel it. Chrome and Edge drive more smoothly.'),
        h('div', { class: 'choice' },
          this.btn('Calm mode', choose(true), { hint: 'soft wipes, fewer flashes, steadier camera', first: gentle }),
          this.btn('Full fever', choose(false), { hint: 'everything, all at once', first: !gentle }))),
    ];
  }

  /** The house at the end of the road: one light for every door he has been through. */
  private house(): HTMLElement {
    const lit = new Set(this.game.save.memories);
    // Thirty lights happen to make a house with a pointed roof. They come on from the ground floor up.
    const all = [...CHAPTERS].reverse();
    let i = 0;
    const rows = [1, 3, 5, 7, 7, 7].map((n) => h('div', {}, ...all.slice(i, (i += n)).map((f) => {
      const w = h('span', { class: lit.has(f.id) ? 'pane on lit' : 'pane on' });
      w.innerHTML = pane();
      return w;
    })));
    const n = CHAPTERS.filter((c) => lit.has(c.id)).length;
    return h('div', { class: 'house', role: 'img', 'aria-label': `${n} of ${CHAPTERS.length} doors open` }, ...rows, h('p', {}, `${n} of ${CHAPTERS.length} open`));
  }

  private titleScreen(): Node[] {
    const s = this.game.save;
    this.collect();
    const seen = DREAMS.filter((f) => s.seen[f.id]).length;
    const open = CHAPTERS.filter((c) => this.opened(c.id)).length;
    const at = next(s);
    const night = nightOf(at.night);
    const done = s.nights >= LAST;
    const run = nightRun(s, at.night, at.stop);
    if (!done) this.game.expect(run.code, 'story', run.terms, night);
    const left = LAST - s.nights;
    const goal = s.home > 0 ? 'You are awake. You can still visit.'
      : done ? 'Nothing is holding you any more. The window is on.'
      : !s.opened ? 'You have been asleep for five nights. Something would like to keep it that way.'
      : left === 1 ? 'One string left.' : `It holds you by ${['', '', 'two', 'three', 'four', 'five'][left]} strings.`;
    const story = done
      ? this.btn(s.home > 0 ? 'Drive home again' : 'Drive home', () => this.goHome(), { first: s.home === 0, hint: 'the last road' })
      : this.btn('Fall asleep', () => this.fallAsleep(), { first: true, hint: !s.opened ? 'the first night' : at.stop > 0 ? `night ${at.night}, dream ${at.stop + 1} of ${LENGTH}` : `night ${at.night}, ${night.title.toLowerCase()}` });
    let doors: HTMLElement | null = null;
    if (open > 0) {
      const whole = doorFilm(this.soFar(), (id) => this.opened(id));
      doors = this.btn('Behind the doors', () => this.watch(whole, 'title', 'title'), { hint: `${open} of ${CHAPTERS.length} open. From the start` });
      // Four seconds of black, or the time it takes to press a key.
      const soon = (): void => this.game.preload(whole);
      for (const e of ['focus', 'pointerenter']) doors.addEventListener(e, soon);
    }
    const progress = awake(s.nights, s.checkpoint?.night === s.nights + 1 ? s.checkpoint.stop : 0);
    return [
      h('div', { class: 'brand' }, roadSign(['FEVER', 'ROAD'], { label: 'Fever Road' }), h('p', { class: 'goal' }, goal), s.opened ? wakeBar(progress, progress) : null),
      h('nav', { class: 'menu' },
        story,
        this.btn('Five nights', () => this.open('nights', true), { first: s.home > 0 }),
        doors,
        this.btn('Just dream', () => this.open('endless', true), { hint: 'no story, no end' }),
        this.btn('Doors and dreams', () => this.open('codex', true), { hint: `${seen} of ${DREAMS.length} dreams, ${s.shelf.length} of ${KEEPSAKES.length} things on the shelf` }),
        this.btn('Settings and controls', () => this.open('settings', true))),
    ];
  }

  /** Dreams without a story: as far as three eyes will go. */
  private endlessScreen(): Node[] {
    this.roll();
    const s = this.game.save;
    const today = dailyCode(new Date());
    const nightly = s.daily[today.words];
    return [
      h('div', { class: 'card' },
        strokeWord('Just dream', 1.7, 'head'),
        h('p', {}, 'One world after another, harder and harder, until all your eyes are shut.'),
        s.best ? h('div', { class: 'best' }, h('small', {}, 'Furthest'), h('b', {}, grouped(s.best.score)), h('span', {}, `${s.best.flips} dreams, ${km(s.best.distance)}`)) : null,
        h('nav', { class: 'menu' },
          this.btn('Drift off', () => this.drive(), { first: true }),
          this.btn("Tonight's dream", () => this.begin(today.text), { hint: nightly ? `your best ${num(nightly.score)}` : 'one road, the same for everyone' }),
          this.btn('Dream code', () => this.open('code', true)),
          this.btn('Back', () => this.back(), { key: 'Esc' }))),
    ];
  }

  /** The way up: five nights, the first at the bottom, morning at the top. */
  private nightsScreen(): Node[] {
    const s = this.game.save;
    const at = next(s);
    const seen = (id: string): boolean => (s.seen[id] ?? 0) > 0;
    const rows = [...NIGHTS].reverse().map((n) => {
      const open = n.n <= s.nights + 1;
      const best = s.results[n.n];
      const here = n.n === s.nights + 1;
      const text = h('span', { class: 'what' }, h('b', {}, open ? n.title : 'Too deep to see'), h('small', {}, !open ? '' : here && at.stop > 0 ? `dream ${at.stop + 1} of ${LENGTH}` : best ? `${grouped(best.score)}, ${clock(best.seconds)}, ${['never', 'once', 'twice'][best.unders] ?? `${best.unders} times`} under` : n.line));
      const body = [h('span', { class: 'no' }, String(n.n)), text, strip(n, this.album, s.memories, (id) => open && seen(id)), h('b', { class: `rank small ${best?.rank ?? ''}` }, best?.rank ?? '')];
      if (!open) return h('div', { class: 'rung locked' }, ...body);
      const b = h('button', { type: 'button', class: `rung ${here ? 'here' : ''}`, 'data-first': here || (s.nights >= LAST && n.n === 1), onclick: () => {
        this.sounds.ui('ok');
        if (here && !s.opened) this.fallAsleep();
        else this.sleep(n.n, here ? at.stop : 0);
      } }, ...body);
      return b;
    });
    const morning = s.nights >= LAST
      ? h('button', { type: 'button', class: 'rung morning', onclick: () => { this.sounds.ui('ok'); this.goHome(); } }, h('span', { class: 'no' }, ''), h('span', { class: 'what' }, h('b', {}, 'Morning'), h('small', {}, 'the way home')))
      : h('div', { class: 'rung morning locked' }, h('span', { class: 'no' }, ''), h('span', { class: 'what' }, h('b', {}, 'Morning')));
    const share = awake(s.nights, s.checkpoint?.night === s.nights + 1 ? s.checkpoint.stop : 0);
    return [
      h('div', { class: 'wide climb' },
        h('header', {}, strokeWord('Five nights', 1.7, 'head'), this.btn('Back', () => this.back(), { key: 'Esc' })),
        h('div', { class: 'climb-body' }, h('div', { class: 'rungs' }, morning, ...rows), h('aside', {}, sleeper(s.nights), wakeBar(share, share)))),
    ];
  }

  /** After a night: how it went, and what he can do now. */
  private nightScreen(): Node[] {
    const r = this.report;
    if (!r) return [];
    const s = this.game.save;
    const n = r.night;
    const stamp = h('b', { class: `rank ${r.rank}` }, r.rank);
    const score = countUp(r.score, 92, () => this.sounds.ui('tick'), () => {
      stamp.classList.add('on');
      this.sounds.ui('stamp');
    });
    const gift = n.gift && r.fresh ? h('div', { class: 'gift' }, h('small', {}, 'From now on'), h('b', {}, n.gift.name), h('p', {}, n.gift.text.replace('{slip}', this.keyFor('slip')))) : null;
    const kept = this.gifted();
    const more = s.nights < LAST && n.n === s.nights;
    // Woven while he reads the numbers, so that the first door opens at once.
    const tonight = this.tale(n.n);
    this.game.preload(tonight);
    const found = this.news.slice(-2).map((id) => {
      const w = h('span', { class: 'pane on lit' });
      w.innerHTML = pane();
      return h('li', {}, w, h('p', {}, MEMORY[id] as string));
    });
    return [
      h('div', { class: 'result' },
        h('section', {},
          h('div', { class: 'titled' }, h('div', {}, h('small', {}, `Night ${n.n}`), strokeWord(n.title, 1.7, 'head')), stamp),
          h('div', { class: 'huge-score' }, score),
          h('p', { class: 'say' }, rankLine(r.rank as Rank)),
          this.facts([['Doors', `${r.windows} of ${r.of}`], ['Longest chain', `×${r.chain}`], ['Pulled under', r.unders === 0 ? 'never' : String(r.unders)], ['Time', clock(r.seconds)], ['Near misses', String(r.nears)], ['Best', r.record ? 'new' : grouped(s.results[n.n]?.score ?? r.score)]]),
          found.length ? h('ul', { class: 'lit' }, ...found) : null),
        h('section', {},
          gift,
          kept,
          wakeBar(r.from, r.to),
          r.unlocked.length ? h('ul', { class: 'unlocks' }, ...r.unlocked.slice(0, 4).map((u) => h('li', {}, describe(u)))) : null,
          h('nav', { class: 'menu' },
            this.btn('Behind tonight\'s doors', () => this.watch(tonight, 'night'), { first: true, hint: r.windows === r.of ? 'all of them open' : `${r.windows} open, ${r.of - r.windows} still shut` }),
            n.n > 1 ? this.btn('From the first door', () => this.watch(this.tale(n.n, 1), 'night'), { hint: 'the whole story so far' }) : null,
            more ? this.btn(`Night ${s.nights + 1}`, () => this.sleep(s.nights + 1, 0), { hint: nightOf(s.nights + 1).title.toLowerCase() }) : s.nights >= LAST ? this.btn('Drive home', () => this.goHome()) : this.btn('Go on', () => this.fallAsleep()),
            this.btn('This night again', () => this.sleep(n.n, 0)),
            this.btn('Five nights', () => this.open('nights', true)),
            this.btn('Rest', () => this.toTitle(), { key: 'Esc' })))),
    ];
  }

  private pauseScreen(): Node[] {
    const game = this.game;
    const g = game.sim;
    const teaching = g.lesson !== null && !g.lesson.over;
    const night = game.night;
    return [
      h('div', { class: 'card' },
        strokeWord('Held breath', 1.7, 'head'),
        h('p', { class: 'dim' }, night ? `Night ${night.n}, dream ${game.stop + 1} of ${LENGTH}. ${g.flip.def.name}.` : `${g.flip.def.name}. ${game.save.memories.length} of ${WINDOWS.length} doors open.`),
        this.game.input.stuck() ? h('p', { class: 'say' }, 'That was Windows, not the dream: Shift five times in a row opens Sticky Keys. Say no to it there and switch the shortcut off, or boost with the right mouse button.') : null,
        h('nav', { class: 'menu' },
          this.btn('Exhale', () => game.pause(false), { first: true, key: 'Esc' }),
          teaching ? this.btn('Skip the lesson', () => {
            game.pause(false);
            game.sim.lesson?.finish(game.sim);
          }) : game.mode === 'homeward' ? null : night ? this.btn('This dream from the start', () => this.again(), this.caps('restart')) : this.btn('New dream', () => this.drive(), this.caps('restart')),
          this.btn('Take a photograph', () => this.photo(true), this.caps('photo')),
          this.btn('Settings', () => this.open('settings', true)),
          this.btn('Controls', () => this.open('controls', true)),
          this.btn(night ? 'Leave for now' : 'Wake up', () => this.toTitle(), { hint: night ? 'this dream will wait for you' : '' }))),
    ];
  }

  private overScreen(): Node[] {
    const g = this.game.sim;
    const r = this.result;
    const s = g.stats;
    const save = this.game.save;
    const upcoming = nextUnlock(save);
    const code = h('button', { type: 'button', class: 'copy', onclick: () => {
      void navigator.clipboard?.writeText(g.code.text).then(() => (code.dataset['done'] = 'copied'), () => undefined);
    } }, g.code.text);
    const found = this.news.slice(-2).map((id) => {
      const w = h('span', { class: 'pane on lit' });
      w.innerHTML = pane();
      return h('li', {}, w, h('p', {}, MEMORY[id] as string));
    });
    const kept = this.gifted();
    const note = !r ? 'off the record' : r.dailyRecord ? 'best of the night' : r.record ? 'further than ever' : `best ${grouped(r.best.score)}`;
    return [
      h('div', { class: 'result' },
        h('section', {},
          strokeWord('Almost awake', 1.7, 'head'),
          h('div', { class: 'huge-score' }, countUp(Math.floor(r?.score ?? g.score), 92, () => this.sounds.ui('tick'), () => this.sounds.ui('stamp')), h('em', { class: r?.record || r?.dailyRecord ? 'hot' : '' }, note)),
          h('p', { class: 'say' }, SURFACE[(save.runs * 7 + save.memories.length) % SURFACE.length] as string),
          this.facts([['Dreams', String(s.flips)], ['Distance', km(s.distance)], ['Longest chain', `×${s.chain}`], ['Peak fever', `${s.peakFever.toFixed(1)}°`], ['Near misses', String(s.nears)], ['Shards', `+${s.shards + this.news.length * 2}`]])),
        h('section', {},
          found.length ? h('ul', { class: 'lit' }, ...found) : h('p', { class: 'journal' }, journal(s, this.lastCar, Math.max(37, s.peakFever), g.code.seed)),
          kept,
          r?.unlocked.length ? h('ul', { class: 'unlocks' }, ...r.unlocked.slice(0, 4).map((u) => h('li', {}, describe(u)))) : upcoming ? h('p', { class: 'dim' }, `${Math.max(0, upcoming.at - save.shards)} shards until something new`) : null,
          h('nav', { class: 'menu' },
            this.btn('Drift off again', () => this.drive(), { first: true, ...this.caps('restart') }),
            this.btn('Same dream again', () => this.begin(g.code.text), { key: 'T' }),
            this.btn('Back to bed', () => this.toTitle(), { key: 'Esc' })),
          h('p', { class: 'dim' }, 'Dream code ', code))),
    ];
  }
  /** The car of the last endless dream; by the time it is told, the world it drove in is gone. */
  private lastCar: CarId = 'dreamer';

  /** For a sentence: always names something. */
  private keyFor(a: Action): string {
    const i = this.game.input;
    if (i.usingTouch) return a === 'slip' ? 'A flick to the side' : '';
    return labelOf((i.usingPad && i.map[a][PAD_SLOT]) || (i.map[a].find(Boolean) ?? ''));
  }

  /** For a button: only what really does it. */
  private caps(a: Action): { key: string; pad: string } {
    const i = this.game.input;
    return i.usingTouch ? { key: '', pad: '' } : { key: labelOf(i.map[a].slice(0, PAD_SLOT).find(Boolean) ?? ''), pad: labelOf(i.map[a][PAD_SLOT] ?? '') };
  }

  /** Keys mashed at the moment of the crash must not skip the result. */
  get overIsFresh(): boolean {
    return (this.screen === 'over' || this.screen === 'night') && performance.now() - this.overSince < 700;
  }

  /**
   * On a result nothing may be left by accident. Shortly after it has appeared nobody means it, and whoever hammers Back is still
   * hammering what he hammered on the road: only a press after a moment of quiet leaves.
   */
  deaf(c: Command): boolean {
    if (c !== 'confirm' && c !== 'back' && c !== 'pause') return false;
    const now = performance.now();
    const quiet = now - this.lastBack;
    if (c !== 'confirm') this.lastBack = now;
    return this.overIsFresh || (c !== 'confirm' && (this.screen === 'over' || this.screen === 'night') && quiet < 700);
  }
  private lastBack = -1e9;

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
      // The menus must not hear the same key once more.
      if (e.key === 'Enter' || e.key === 'Escape') e.stopPropagation();
      if (e.key === 'Enter') go();
      else if (e.key === 'Escape') this.back();
      else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.stopPropagation();
        e.preventDefault();
        this.move(e.key === 'ArrowDown' ? 1 : -1);
      }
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
        const truth = lit ? MEMORY[f.id] : f.kind !== 'normal' ? TRUTH[f.id] : 'There is a door in this one. You have not been through it yet.';
        const ch = lit ? chapterOf(f.id) : undefined;
        info.replaceChildren(h('b', {}, ch ? `${f.name}. Door ${ch.n}: ${ch.title}` : f.name), h('p', { class: lit || f.kind !== 'normal' ? 'true' : 'dim' }, truth ?? ''), h('small', {}, `${ch ? `${{ keys: 'Enter', pad: 'A', touch: 'A tap', tilt: 'A tap' }[this.game.input.hands]} goes through it again. ` : ''}${f.twist} Dreamt ${s.seen[f.id] === 1 ? 'once' : `${s.seen[f.id]} times`}.`));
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
      const ch = chapterOf(f.id);
      if (ch && this.opened(f.id)) b.addEventListener('click', () => this.watch(doorFilm([ch], () => true), 'codex', 'title'));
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
        h('header', {}, strokeWord('Doors', 1.7, 'head'), h('span', { class: 'dim' }, `${s.memories.length} of ${WINDOWS.length} open, ${seen} of ${DREAMS.length} dreams seen`), this.btn('The shelf', () => this.open('shelf', true), { hint: `${s.shelf.length} of ${KEEPSAKES.length}` }), this.btn('Back', () => this.back(), { key: 'Esc' })),
        h('div', { class: 'grid' }, ...cards),
        info,
        h('div', { class: 'mods' }, h('b', {}, 'Side effects'), ...mods, h('b', {}, words ? `Words the door knows you know: ${words}` : 'The title screen can hear you typing.'))),
    ];
  }

  private settingsScreen(): Node[] {
    const s = this.game.save.settings;
    const step = (label: string, value: () => string, change: (d: number) => void, name = ''): HTMLElement => {
      const v = h('output', {}, value());
      const b = h('button', { type: 'button', class: `step ${name}`, 'data-step': '1' }, h('span', {}, label), h('i', {}, '‹'), v, h('i', {}, '›'));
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
        h('nav', { class: 'menu steps two' },
          step('Calm mode', () => (s.calm ? 'on' : 'off'), () => { s.calm = !s.calm; this.game.setCalm(s.calm); }),
          step('Picture', () => names[s.quality] ?? 'High', (d) => { s.quality = cycle(['auto', 'low', 'high', 'ultra'] as const, s.quality, d); this.onQuality(s.quality); }),
          document.fullscreenEnabled ? step('Full screen', () => (document.fullscreenElement ? 'on' : 'off'), () => { whole = !document.fullscreenElement; void fullScreen(); }, 'full') : null,
          step('Frame rate', () => (s.fps ? `${s.fps} at most` : 'same as the screen'), (d) => { s.fps = cycle([0, 30, 60, 90, 120, 144], s.fps, d); }),
          this.btn('Controls', () => this.open('controls', true), { hint: 'every key, and a spare for each' }),
          step('Steering', () => ({ soft: 'soft', normal: 'normal', sharp: 'sharp' })[s.steering], (d) => { s.steering = cycle(['soft', 'normal', 'sharp'] as const, s.steering, d); this.game.applyControls(); }),
          handheld() ? step('Phone', () => (s.tilt ? 'lean to steer' : 'thumbs only'), () => { s.tilt = !s.tilt; s.held = true; this.game.applyControls(); if (s.tilt) void this.game.input.tilt.allow(); }) : null,
          step('Rumble', () => (s.rumble ? 'on' : 'off'), () => { s.rumble = !s.rumble; this.game.applyControls(); this.game.input.buzz(0.6, 0.6, 160); }),
          step('Music', () => pct(s.music), (d) => { s.music = vol(s.music, d); this.sounds.volumes(); }),
          step('Effects', () => pct(s.sfx), (d) => { s.sfx = vol(s.sfx, d); this.sounds.volumes(); }),
          step('Captions', () => (s.captions ? 'on' : 'off'), () => { s.captions = !s.captions; }),
          step('Car', () => (s.costume === 'dream' ? 'the dream decides' : CARS[s.costume].name), (d) => { s.costume = cycle(costumes, s.costume, d); this.game.recostume(); }),
          step('Colour mood', () => (MOODS[s.mood] as Mood).name, (d) => { s.mood = cycle(moods, s.mood, d); this.mood(); this.game.redress(); }),
          this.game.attract ? this.btn('Watch the opening', () => { this.stack.length = 0; this.game.roll(OPENING, () => this.toTitle()); }, { hint: 'how it started' }) : null,
          this.btn('Learn to drive', () => { this.stack.length = 0; this.learn(); }, { hint: 'the first lesson again' }),
          this.btn('Small print', () => this.open('about', true), { hint: 'who, what, and somebody to talk to' }),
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
          // Somebody with only a pad has no Esc to get out of here.
          if (code.startsWith('Pad') && !pad) return stop('That slot is for a key. Gamepad buttons go in the last column.');
          if (!code.startsWith('Pad') && pad) return void (said.textContent = 'That slot is for a gamepad button.');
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
        h('p', { class: 'dim' }, 'The left stick always steers. On a phone: lean it to steer, right thumb to boost, left thumb to jump, flick sideways to slip.'),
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
