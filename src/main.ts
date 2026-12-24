import './style.css';
import { Sound } from './audio/audio';
import { loadSave } from './core/save';
import { DebugOverlay, installDebug } from './debug';
import { Game, titleCode } from './game';
import type { QualityId } from './render/quality';
import { avgTail, guessQuality } from './render/pick';
import { OPENING } from './scenes/opening';
import { shelf } from './scenes/room';
import { Ui } from './ui/ui';

const canvas = document.querySelector<HTMLCanvasElement>('#view')!;
const surface = document.querySelector<HTMLElement>('#ui')!;
const params = new URLSearchParams(location.search);
const save = loadSave();
const game = ((): Game => {
  try {
    return new Game(canvas, surface, save);
  } catch (e) {
    document.querySelector('#boot')?.remove();
    surface.innerHTML = '<p class="sorry">This dream needs WebGL 2, and this browser would not give it one. Check that hardware acceleration is switched on.</p>';
    throw e;
  }
})();
const ui = new Ui(surface, game);
const sound = new Sound(game, save);
const overlay = __WORKSHOP__ ? new DebugOverlay(game) : null;
ui.sounds = { ui: (k) => sound.ui(k), volumes: () => sound.volumes() };
game.input.onAnyKey = () => {
  sound.wake();
  ui.stir();
};
ui.onSecret = () => sound.say('secret');
ui.onGuest = (s) => sound.say(s);

game.input.onCommand = (c) => {
  if (c === 'debug') overlay?.toggle();
  else if (!ui.deaf(c)) ui.command(c);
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
shelf.onLand = () => sound.film('thud');
/** Whoever steers by leaning hardly touches the screen, and a phone takes that for sleep. */
let lamp: WakeLockSentinel | null = null;
const keepLit = async (): Promise<void> => {
  const on = !document.hidden && ((game.phase === 'drive' && !game.attract) || game.phase === 'film');
  try {
    if (on && (!lamp || lamp.released)) lamp = (await navigator.wakeLock?.request('screen')) ?? null;
    else if (!on && lamp) {
      const old = lamp;
      lamp = null;
      await old.release();
    }
  } catch {
    // An empty battery or somebody else's page may forbid it.
  }
};
const phased = game.onPhase;
game.onPhase = (p) => {
  phased(p);
  void keepLit();
};
document.addEventListener('visibilitychange', () => void keepLit());
addEventListener('pagehide', (e) => !e.persisted && sound.dispose());
game.onDrawn = () => {
  ui.afterFrame();
  overlay?.update(performance.now());
};
/** The sleeping eye: there before the first script, and again whenever the dark would last longer than a blink. */
const eye = document.querySelector<HTMLElement>('#boot');
let awakeAt = 0;
const doze = (now: number): void => {
  if (!eye) return;
  const dark = game.curtained || game.cooking;
  if (!dark) awakeAt = now;
  const shut = eye.classList.contains('gone');
  if (dark ? shut && now - awakeAt > 350 : !shut) eye.classList.toggle('gone', !shut);
  const words = eye.querySelector('span');
  const text = game.cooking ? `Falling asleep, ${Math.round((game.pantry?.progress ?? 0) * 100)}%` : 'Falling asleep';
  if (words && !shut && words.textContent !== text) words.textContent = text;
};
game.onFrame = () => {
  const now = performance.now();
  ui.update(now);
  sound.update();
  doze(now);
};

const wanted = (): QualityId => (save.settings.quality === 'auto' ? ((save.measured && save.autoQuality) || (save.autoQuality = guessQuality(game.rendererName))) : save.settings.quality);
let target: QualityId = 'high';
let building: Promise<void> | null = null;
/** Presets can be flicked through faster than they can be built; only the last one counts. */
const rebuild = (q: QualityId): Promise<void> => {
  target = q;
  building ??= (async () => {
    try {
      while (game.quality.id !== target) await game.setup(target, null);
    } catch (e) {
      // What has just failed must not be tried again by itself on the next visit.
      save.settings.quality = 'auto';
      save.autoQuality = 'low';
      save.measured = true;
      game.persist();
      console.error(e);
      sorry('The picture would not change, and now there is none. It is set back to automatic. Closing other tabs with games or videos often helps.');
    } finally {
      building = null;
    }
  })();
  return building;
};
let standing = false;
ui.onQuality = () => void (standing && rebuild(wanted()));
if (__WORKSHOP__) Object.assign(window, { __change: () => void rebuild(wanted()) });

game.lounge = true;
const sorry = (text: string): void => {
  eye?.remove();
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
if (__WORKSHOP__ && params.get('debug') === '1') installDebug(game, (reset) => sound.measure(reset), avgTail);
try {
  const first = game.setup(wanted(), titleCode());
  // Question and menu need no graphics, and whoever reads them does not notice that a bedroom is being built behind them.
  ui.first();
  requestAnimationFrame(game.frame);
  await first;
} catch (e) {
  sorry('The bedroom would not stand up. Closing other tabs with games or videos often helps.');
  throw e;
}
standing = true;
// Unless something has been chosen already: that has begun by itself.
if (game.phase === 'boot') game.rest('title');
if (game.quality.id !== wanted()) void rebuild(wanted());
if (!save.opened && game.phase !== 'film') game.preload(OPENING);
