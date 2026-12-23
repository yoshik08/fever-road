// Cover and pictures for the page, all from the game: node tests/press.mjs [cover] [shots]
import { mkdirSync } from 'node:fs';
import { root, session, shotDir, sleep } from './harness.mjs';
import { sheet } from './sheet.mjs';

const want = process.argv.slice(2);
const all = want.length === 0;
mkdirSync(`${root}press`, { recursive: true });
const bare = '#ui>*{visibility:hidden!important}#sign{visibility:visible!important;position:fixed;z-index:9}#sign svg{width:100%;height:auto;display:block;overflow:visible}#boot{display:none}';

if (all || want.includes('cover')) await session(async (page) => {
  const run = (fn, a) => page.evaluate(fn, a);
  await run((css) => {
    document.head.append(Object.assign(document.createElement('style'), { textContent: css }));
    const sign = document.querySelector('.layer.title .sign, .brand svg')?.closest('svg') ?? document.querySelector('.brand svg');
    const box = Object.assign(document.createElement('div'), { id: 'sign' });
    box.append(sign.cloneNode(true));
    document.querySelector('#ui').append(box);
  }, bare);
  const g = 'window.__FEVER_DEBUG__.game';
  await run(() => {
    const game = window.__FEVER_DEBUG__.game;
    // He has him by every string, and leans in.
    game.roomState = () => ({ tied: [true, true, true, true], lull: 1, hurt: 0.12, dawn: 0, wheel: 1, lids: 1.02, turn: 0, mouth: 0.05, care: 0, lean: 0.1, talk: 0, doze: 0, fever: 1, smile: 0 });
    game.toys.state.on = false;
  });
  void g;
  /** Name, size, camera, and where the name goes: left, top, width in % of the picture. */
  const covers = [
    ['cover', [1200, 630], [[0.42, 1.36, 2.05], [-0.02, 1.4, -0.66], 45], [3.5, 57, 43]],
    ['cover-itch', [630, 500], [[0.5, 1.36, 1.62], [-0.46, 1.32, -0.66], 47], [6, 60, 61]],
    ['cover-wide', [1920, 1080], [[0.42, 1.36, 2.05], [-0.02, 1.38, -0.66], 47], [3.5, 60, 41]],
  ];
  for (const [name, [width, height], view, [left, top, w]] of covers) {
    await page.setViewportSize({ width, height });
    await run(([view, left, top, w]) => {
      const game = window.__FEVER_DEBUG__.game;
      game.view = view;
      const s = game.seat.shot;
      s.pos.set(...view[0]);
      s.look.set(...view[1]);
      s.fov = view[2];
      Object.assign(document.querySelector('#sign').style, { left: `${left}%`, top: `${top}%`, width: `${w}%` });
    }, [view, left, top, w]);
    await sleep(1100);
    await page.screenshot({ path: `${root}press/${name}.jpg`, type: 'jpeg', quality: 92 });
  }
}, { width: 1200, height: 630, limit: 50, save: { settings: { quality: 'ultra' } } });

// ---- the game as it is played, HUD and all: several of each, to choose from
if (all || want.includes('shots')) {
  const names = [];
  await session(async (page) => {
    const run = (fn, a) => page.evaluate(fn, a);
    await run(() => {
      const d = window.__FEVER_DEBUG__;
      const s = d.game.save;
      s.nights = 2;
      s.memories.push('cereal', 'fort', 'suburb', 'piano', 'train');
      s.settings.captions = false;
      d.immortal(true);
      d.autopilot(true);
      d.night(3, 1);
    });
    await sleep(1500);
    const picks = (process.env.DREAMS ?? 'cereal,iris,jelly,bones,lava,opart,theatre,ice,stars,horizon').split(',');
    for (const id of picks) {
      await run((id) => window.__FEVER_DEBUG__.flip(id, [], { cut: true, duration: 90 }), id);
      await run(() => { const g = window.__FEVER_DEBUG__.sim; g.score = 48213; g.fever = 39.2; });
      await sleep(3700);
      for (let i = 0; i < 2; i++) {
        await run(() => { const g = window.__FEVER_DEBUG__.sim; for (let k = 0; k < 3; k++) g.kick(); g.chain = Math.max(g.chain, 6); g.chainT = 2; });
        await sleep(900);
        await page.screenshot({ path: `${shotDir}press-${id}-${i}.jpg`, type: 'jpeg', quality: 93 });
        names.push({ file: `press-${id}-${i}`, label: `${id} ${i}` });
      }
    }
  }, { width: 1920, height: 1080, limit: 200, save: { settings: { quality: 'high' } } });
  await sheet('press-choice', 4, names, 560);
}
