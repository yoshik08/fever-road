import './style.css';
import { Sound } from './audio/audio';
import { makeCode } from './core/rng';
import { loadSave } from './core/save';
import { DebugOverlay, installDebug } from './debug';
import { Game, titleCode } from './game';
import type { QualityId } from './render/quality';
import { avgTail, pickQuality } from './render/pick';
import { OPENING } from './scenes/opening';
import { Ui } from './ui/ui';

const canvas = document.querySelector<HTMLCanvasElement>('#view')!;
const surface = document.querySelector<HTMLElement>('#ui')!;
const params = new URLSearchParams(location.search);
const save = loadSave();
const game = ((): Game => {
  try {
    return new Game(canvas, surface, save);
  } catch (e) {
    surface.innerHTML = '<p class="sorry">This dream needs WebGL 2, and this browser would not give it one. Check that hardware acceleration is switched on.</p>';
    throw e;
  }
})();
const ui = new Ui(surface, game);
const sound = new Sound(game, save);
const overlay = new DebugOverlay(game);
ui.sounds = { ui: (k) => sound.ui(k), volumes: () => sound.volumes() };
game.input.onAnyKey = () => {
  sound.wake();
  ui.stir();
};
ui.onSecret = () => sound.say('secret');
ui.onGuest = (s) => sound.say(s);

game.input.onCommand = (c) => {
  if (c === 'debug') overlay.toggle();
  else if (c !== 'confirm' || !ui.overIsFresh) ui.command(c);
};
game.onEvent = (e) => {
  ui.event(e);
  sound.event(e);
};
game.onLine = (l) => {
  ui.subtitle(l);
  sound.speak(l.text, l.who ?? '');
};
game.onCue = (name) => {
  if (name.startsWith('head:')) ui.chapter(name);
  else sound.film(name);
};
const curtain = game.onFilm;
game.onFilm = (f) => {
  curtain(f);
  sound.curtain(f !== null);
};
const titled = game.onFlip;
game.onFlip = (plan) => {
  titled(plan);
  sound.flip(plan);
};
const woken = game.onFalseWake;
game.onFalseWake = (on) => {
  woken(on);
  sound.curtain(on);
};
game.onDrawn = () => {
  ui.afterFrame();
  overlay.update(performance.now());
};
game.onFrame = () => {
  ui.update(performance.now());
  sound.update();
};

const wanted = (): QualityId => (save.settings.quality === 'auto' ? (save.autoQuality ?? 'high') : save.settings.quality);
let target: QualityId = 'high';
let building: Promise<void> | null = null;
/** Presets can be flicked through faster than they can be built; only the last one counts. */
const rebuild = (q: QualityId): Promise<void> => {
  target = q;
  building ??= (async () => {
    while (game.quality.id !== target) await game.setup(target, null);
    building = null;
  })();
  return building;
};
ui.onQuality = () => void rebuild(wanted());

// The game opens at the bedside. Roads are woven when somebody falls asleep.
game.lounge = true;
await game.setup(wanted(), titleCode());
requestAnimationFrame(game.frame);
game.rest('title');

if (params.get('debug') === '1') installDebug(game, (reset) => sound.measure(reset), avgTail);

if (!save.noticed) {
  ui.notice();
  // The first launch reads a page of text anyway: the right moment to time some frames, and on a road, not in a room.
  if (save.autoQuality === null) {
    game.start(makeCode('TITLE-0', 99), true);
    ui.notice();
    const q = await pickQuality(game, rebuild);
    save.autoQuality = q;
    game.persist();
    if (save.settings.quality === 'auto' && game.attract) await rebuild(q);
    if (game.attract) game.rest('title');
  }
}
if (!save.opened) game.preload(OPENING);
