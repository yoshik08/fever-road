import './style.css';
import { Sound } from './audio/audio';
import { makeCode } from './core/rng';
import { loadSave } from './core/save';
import { DebugOverlay, installDebug } from './debug';
import { Game, titleCode } from './game';
import type { QualityId } from './render/quality';
import { avgTail, pickQuality } from './render/pick';
import { Ui } from './ui/ui';

const canvas = document.querySelector<HTMLCanvasElement>('#view')!;
const surface = document.querySelector<HTMLElement>('#ui')!;
const params = new URLSearchParams(location.search);
const save = loadSave();
const game = new Game(canvas, surface, save);
const ui = new Ui(surface, game);
const sound = new Sound(game, save);
const overlay = new DebugOverlay(game);
ui.sounds = { ui: (k) => sound.ui(k), volumes: () => sound.volumes() };
game.input.onAnyKey = () => sound.wake();

game.input.onCommand = (c) => {
  if (c === 'debug') overlay.toggle();
  else if (c !== 'confirm' || !ui.overIsFresh) ui.command(c);
};
game.onEvent = (e) => {
  ui.event(e);
  sound.event(e);
};
const titled = game.onFlip;
game.onFlip = (plan) => {
  titled(plan);
  sound.flip(plan);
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
const rebuild = async (q: QualityId): Promise<void> => {
  if (game.quality.id === q) return;
  const phase = game.phase;
  game.phase = 'boot';
  await game.setup(q, null);
  game.phase = phase;
};
ui.onQuality = () => void rebuild(wanted());

await game.setup(wanted(), titleCode());
requestAnimationFrame(game.frame);
game.start(makeCode('TITLE-0', 99), true);

if (!save.noticed) {
  ui.notice();
  // The first launch reads a page of text anyway: the right moment to time some frames.
  if (save.autoQuality === null) {
    const q = await pickQuality(game, rebuild);
    save.autoQuality = q;
    game.persist();
    if (save.settings.quality === 'auto') await rebuild(q);
  }
}
if (params.get('debug') === '1') installDebug(game, (reset) => sound.measure(reset), avgTail);
