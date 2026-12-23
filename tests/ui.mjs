// Walks every screen with the keyboard and photographs it.
import { session, shot, sleep } from './harness.mjs';
import { sheet } from './sheet.mjs';

const seen = {};
const names = [];
const snap = async (page, n) => {
  await shot(page, `ui-${n}`);
  names.push(`ui-${n}`);
};
const { errors } = await session(
  async (page) => {
    const dbg = (fn, a) => page.evaluate(fn, a);
    const where = () => dbg(() => window.__FEVER_DEBUG__.game.phase);
    await sleep(500);
    await snap(page, 'notice');
    await page.keyboard.press('Enter');
    await sleep(1500);
    await snap(page, 'title');
    await dbg((n) => {
      const s = window.__FEVER_DEBUG__.game.save;
      window.__FEVER_DEBUG__.flips().slice(1, 1 + n).forEach((f) => (s.seen[f.id] = 2));
      s.memories.push('jelly', 'iris', 'piano');
      s.shards = 60;
    }, 5);
    // Back returns to the item it came from, so these are steps from the last one.
    for (const [i, n] of [[1, 'nights'], [3, 'codex'], [1, 'settings'], [-2, 'endless']]) {
      for (let k = 0; k < Math.abs(i); k++) await page.keyboard.press(i > 0 ? 'ArrowDown' : 'ArrowUp');
      await page.keyboard.press('Enter');
      await sleep(n === 'nights' ? 1600 : 300);
      if (n === 'codex') await page.keyboard.press('Tab'), await page.keyboard.press('Tab');
      await snap(page, n);
      if (n === 'endless') {
        for (let k = 0; k < 2; k++) await page.keyboard.press('ArrowDown');
        await page.keyboard.press('Enter');
        await sleep(250);
        await snap(page, 'code');
        await page.keyboard.press('Escape');
        await sleep(150);
        for (let k = 0; k < 2; k++) await page.keyboard.press('ArrowUp');
        await page.keyboard.press('Enter');
        break;
      }
      await page.keyboard.press('Escape');
      await sleep(150);
    }
    await sleep(400);
    console.log('after "Drift off":', await where());
    await dbg(() => window.__FEVER_DEBUG__.autopilot(true));
    await dbg(() => window.__FEVER_DEBUG__.flip('piano', ['moon', 'tape'], { settle: false }));
    await sleep(1500);
    await snap(page, 'flipname');
    await dbg(() => {
      const g = window.__FEVER_DEBUG__.sim;
      g.fever = 40.6;
      g.lucidity = 2;
      g.score = 48213;
      g.challengeAt = 0;
    });
    await sleep(1900);
    await dbg(() => { const g = window.__FEVER_DEBUG__.sim; for (let i = 0; i < 12; i++) g.link(100); });
    await sleep(260);
    await snap(page, 'hud');
    await page.keyboard.press('Escape');
    await sleep(300);
    await snap(page, 'pause');
    await page.keyboard.press('Escape');
    await dbg(() => {
      const d = window.__FEVER_DEBUG__;
      d.immortal(false);
      d.sim.stats.shards = 9;
      d.sim.lucidity = 0;
      d.sim.hurt();
    });
    await sleep(2300);
    console.log('after last eye closes:', await where());
    await snap(page, 'over');
    const t = Date.now();
    await page.keyboard.press('r');
    await dbg(() => window.__FEVER_DEBUG__.until(() => window.__FEVER_DEBUG__.sim.tick > 1 && window.__FEVER_DEBUG__.sim.tick < 200, 2000));
    console.log(`R to moving: ${Date.now() - t} ms, phase ${await where()}`);
    await sleep(250);
    await snap(page, 'restart');
  },
  { width: 1600, height: 900, save: { noticed: false, ...seen } },
);
// First launch, nothing saved, and somebody hammering Enter while the speed test rebuilds the renderer.
const first = await session(
  async (page) => {
    await sleep(700);
    await page.keyboard.press('Enter');
    await sleep(250);
    await page.keyboard.press('Enter');
    await page.evaluate(() => window.__FEVER_DEBUG__.until(() => window.__FEVER_DEBUG__.sim.tick > 200 && !window.__FEVER_DEBUG__.game.attract, 9000));
    console.log('hammered first launch:', await page.evaluate(() => { const g = window.__FEVER_DEBUG__.game; return `phase ${g.phase}, tick ${g.sim.tick > 200 ? 'running' : 'stuck'}, picked ${g.save.autoQuality}, on ${g.quality.id}`; }));
  },
  { width: 1280, height: 720, limit: 25, save: { noticed: false, autoQuality: null, settings: { quality: 'auto' } } },
);
errors.push(...first.errors);
await sheet('ui-sheet', 2, names, 900);
console.log(errors.length ? `ERRORS\n${errors.slice(0, 5).join('\n---\n').slice(0, 3000)}` : 'no errors');
