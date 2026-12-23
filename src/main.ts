import './style.css';
import { Sound } from './audio/audio';
import { loadSave } from './core/save';
import { DebugOverlay, installDebug } from './debug';
import { Game, titleCode } from './game';
import type { QualityId } from './render/quality';
import { avgTail, guessQuality } from './render/pick';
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

const wanted = (): QualityId => (save.settings.quality === 'auto' ? (save.autoQuality ??= guessQuality(game.rendererName)) : save.settings.quality);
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

// The question about flashing lights needs no graphics. Whoever reads it does not notice that a bedroom is being built.
game.lounge = true;
if (!save.noticed) ui.notice();
const boot = document.querySelector<HTMLElement>('#boot');
const sorry = (text: string): void => {
  boot?.remove();
  const p = document.createElement('div');
  p.className = 'sorry';
  p.textContent = text;
  const b = document.createElement('button');
  b.textContent = 'Lie down again';
  b.onclick = () => location.reload();
  p.append(b);
  surface.replaceChildren(p);
};
game.onBroken = () => sorry('The dream has come apart, and it is not your fault. Everything up to your last dream is saved.');
if (params.get('debug') === '1') installDebug(game, (reset) => sound.measure(reset), avgTail);
try {
  await game.setup(wanted(), titleCode());
} catch (e) {
  sorry('The bedroom would not stand up. Closing other tabs with games or videos often helps.');
  throw e;
}
requestAnimationFrame(game.frame);
game.rest('title');
if (boot) {
  boot.classList.add('gone');
  setTimeout(() => boot.remove(), 600);
}
if (!save.opened) game.preload(OPENING);
