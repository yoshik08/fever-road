// Secrets, ghosts, visitors, photo mode and false awakenings: does each one actually happen, and how does it look?
import { session, shot, sleep } from './harness.mjs';
import { sheet } from './sheet.mjs';

const names = [];
const fail = [];
const expect = (ok, t) => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${t}`);
  if (!ok) fail.push(t);
};
const { errors } = await session(
  async (page) => {
    const run = (fn, a) => page.evaluate(fn, a);
    const snap = async (n) => {
      await shot(page, `extra-${n}`);
      names.push({ file: `extra-${n}`, label: n });
    };
    await run(() => {
      const d = window.__FEVER_DEBUG__;
      d.game.start({ words: 'T', depth: 9, seed: 3, text: 'T:9' }, true);
    });
    await page.keyboard.type('goose', { delay: 25 });
    await page.keyboard.type('clocks', { delay: 25 });
    await sleep(500);
    await snap('spell');
    expect(await run(() => window.__FEVER_DEBUG__.game.spells.has('goose') && window.__FEVER_DEBUG__.game.conjure?.id === 'clocks'), 'typed words are heard on the title screen');
    await page.keyboard.press('Enter');
    await sleep(300);
    await run(async () => {
      const d = window.__FEVER_DEBUG__;
      d.immortal(true);
      d.autopilot(true);
      d.skip(13.9);
      await d.until(() => d.sim.flip.plan.index === 1, 15000);
    });
    expect(await run(() => window.__FEVER_DEBUG__.sim.flip.def.id === 'clocks'), 'a conjured dream comes first');
    await sleep(2300);
    await run(() => window.__FEVER_DEBUG__.skip(window.__FEVER_DEBUG__.game.world.guest.at + 4.2));
    await sleep(500);
    await snap('goose');
    // Photo mode
    await page.keyboard.press('F9');
    await sleep(200);
    for (let i = 0; i < 9; i++) await page.keyboard.press('ArrowRight');
    await sleep(400);
    await snap('photo');
    const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 5000 }).catch(() => null), page.keyboard.press('Enter')]);
    expect(dl !== null && /fever-road-clocks-\d+\.png/.test(dl.suggestedFilename()), 'a photograph is offered as a download');
    await dl?.cancel();
    await page.keyboard.press('Escape');
    await page.keyboard.press('Escape');
    // Ghost: drive once, wake, drive the same dream again
    await run(async () => {
      const d = window.__FEVER_DEBUG__;
      d.game.spells.clear();
      d.game.conjure = null;
      d.immortal(false);
      d.start('GHOST-RUN:5');
      d.autopilot(true);
      await d.until(() => d.sim.time > 6, 12000);
      d.sim.lucidity = 0;
      d.sim.hurt();
      await d.until(() => d.game.phase === 'rest', 5000);
    });
    await sleep(1300);
    await snap('journal');
    await page.keyboard.press('t');
    await run(() => {
      const d = window.__FEVER_DEBUG__;
      d.autopilot(false);
      d.immortal(true);
    });
    await page.keyboard.down('ArrowLeft');
    await sleep(260);
    await page.keyboard.up('ArrowLeft');
    await sleep(2300);
    expect(await run(() => window.__FEVER_DEBUG__.game.haunting.current !== null), 'the same dream comes with a ghost');
    await snap('ghost');
    // Cracks before a flip, delirium, the rear-view mirror, and a goose to drive
    await run(async () => {
      const d = window.__FEVER_DEBUG__;
      d.autopilot(true);
      d.costume('goose');
      await d.flip('market', ['rear'], { cut: true, duration: 30 });
      d.skip(8);
    });
    await sleep(500);
    await snap('goose-mirror');
    await run(() => window.__FEVER_DEBUG__.sim.heat(9));
    await sleep(1100);
    await snap('delirium');
    await run(async () => {
      const d = window.__FEVER_DEBUG__;
      d.costume('dream');
      await d.until(() => d.game.next?.ready, 12000);
      d.skip(28.2);
    });
    await sleep(900);
    await snap('cracks');
    await sleep(1500);
    // False awakening
    await run(async () => {
      const d = window.__FEVER_DEBUG__;
      d.autopilot(true);
      const i = d.sim.flip.plan.index + 1;
      d.sim.director.at(i).falseWake = true;
      d.sim.director.force(i, d.flipDef('globe'), [], 60);
      d.game.prepareNext();
      await d.until(() => d.game.next?.ready, 15000);
      d.sim.flip.plan = { ...d.sim.flip.plan, duration: d.sim.flip.t };
      await d.until(() => d.game.falseWake > 0, 5000);
    });
    await sleep(1700);
    await snap('false-wake');
    await sleep(1700);
    await snap('false-wake-breaks');
    await sleep(1900);
    expect(await run(() => window.__FEVER_DEBUG__.game.phase === 'drive' && window.__FEVER_DEBUG__.game.falseWake <= 0), 'and the dream goes on');
  },
  { width: 1440, height: 810, limit: 55 },
);
await sheet('extras', 3, names, 640);
if (errors.length) console.log(`ERRORS\n${errors.slice(0, 5).join('\n').slice(0, 2500)}`);
process.exitCode = fail.length || errors.length ? 1 : 0;
