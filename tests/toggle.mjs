// Does the driver stop to think when an effect of the last pass goes from nothing to something? node tests/toggle.mjs [rounds]
import { session, sleep } from './harness.mjs';

const rounds = Number(process.argv[2] ?? 2);
await session(async (page) => {
  await sleep(2000);
  await page.evaluate(async () => {
    const d = window.__FEVER_DEBUG__;
    d.immortal(true);
    d.autopilot(true);
    d.start('TOGGLE:9');
    await d.flip('piano', [], { cut: true });
    // Pull out everything that changes by itself, then add one thing at a time.
    const p = d.game.post;
    window.__set = {};
    const render = p.render.bind(p);
    p.render = (dt, t) => {
      for (const k of ['trip', 'cracks', 'delirium', 'drift', 'heat', 'impact', 'flash', 'lids', 'white', 'dark', 'bars', 'swim', 'punch', 'fever']) p[k] = window.__set[k] ?? 0;
      render(dt, t);
    };
    window.__max = 0;
    let last = performance.now();
    const f = () => { const n = performance.now(); window.__max = Math.max(window.__max, n - last); last = n; requestAnimationFrame(f); };
    f();
    d.sim.challengeAt = Infinity;
  });
  await sleep(4000);
  for (let r = 1; r <= rounds; r++) {
    const out = [];
    for (const k of ['nothing', 'trip', 'cracks', 'delirium', 'drift', 'heat', 'impact', 'flash', 'lids', 'white', 'dark', 'bars', 'swim', 'punch', 'fever']) {
      await page.evaluate((k) => { window.__max = 0; window.__set = k === 'nothing' ? {} : { [k]: 0.5 }; }, k);
      await sleep(1300);
      const on = await page.evaluate(() => window.__max);
      await page.evaluate(() => { window.__max = 0; window.__set = {}; });
      await sleep(500);
      const off = await page.evaluate(() => window.__max);
      out.push(`${k} ${on.toFixed(0)}/${off.toFixed(0)}`);
    }
    console.log(`round ${r}, longest frame in ms after switching on/off:\n  ${out.join(', ')}`);
  }
}, { limit: 40 + rounds * 32 });
