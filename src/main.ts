import './style.css';
import { Game, titleCode } from './game';
import { loadSave } from './core/save';
import { DebugOverlay, installDebug } from './debug';

const canvas = document.querySelector<HTMLCanvasElement>('#view')!;
const ui = document.querySelector<HTMLElement>('#ui')!;
const params = new URLSearchParams(location.search);
const save = loadSave();
const game = new Game(canvas, ui, save);
const overlay = new DebugOverlay(game);
game.onCommand = (c) => {
  if (c === 'debug') overlay.toggle();
  else if (c === 'restart' || c === 'confirm') game.startFresh(99);
  else if (c === 'pause') game.pause(game.phase !== 'pause');
};
game.onFrame = () => overlay.update(performance.now());

await game.setup('high', titleCode());
game.setPhase('title');
requestAnimationFrame(game.frame);
if (params.get('debug') === '1') installDebug(game, () => null);
