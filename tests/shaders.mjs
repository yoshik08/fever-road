// How long the driver needs for every shader on a first launch, the slowest first: node tests/shaders.mjs [--salt] (nothing cached at all)
import { session } from './harness.mjs';

await session(async (page, { context }) => {
  const url = page.url().split('?')[0];
  await page.goto('about:blank');
  const p = await context.newPage();
  await p.addInitScript(() => {
    // What it is busy with, from moment to moment. A long stretch without any entry is one long task.
    window.__steps = [];
    let last = '';
    let at = 0;
    const look = () => {
      const g = window.__FEVER_DEBUG__?.game;
      const now = g ? `${g.loom ? g.loom.label.replace(/\d+$/, '') : 'nothing yet'}${g.post ? ', post there' : ''}${g.phase === 'boot' ? '' : ', running'}` : 'script';
      if (now !== last) window.__steps.push([Math.round(performance.now()), now]);
      last = now;
      if (performance.now() - at > 120 && at) window.__steps.push([Math.round(at), `(stood still for ${Math.round(performance.now() - at)} ms)`]);
      at = performance.now();
    };
    setInterval(look, 8);
  });
  const t0 = Date.now();
  await p.goto(`${url}?debug=1${process.argv.includes('--salt') ? `&salt=${Date.now() % 1e6}` : ''}`);
  await p.waitForFunction(() => window.__FEVER_DEBUG__?.game.phase !== 'boot', null, { timeout: 60000 }).catch(() => {});
  const room = ((Date.now() - t0) / 1000).toFixed(1);
  await p.waitForFunction(() => window.__FEVER_DEBUG__.ready, null, { timeout: 60000 }).catch(() => {});
  await p.waitForTimeout(1500);
  const cost = await p.evaluate(async () => { const g = window.__FEVER_DEBUG__.game; g.gauge.every = 2; g.gauge.clear(); const t = performance.now(); while (g.gauge.samples < 50 && performance.now() - t < 4000) await new Promise((r) => setTimeout(r, 50)); return g.gauge.ms; });
  await p.screenshot({ path: 'test-shots/shaders-room.png' });
  const total = await p.evaluate(() => window.__FEVER_DEBUG__.shaders.filter((x) => x[0] === 'film-room').reduce((a, x) => a + x[3], 0));
  console.log(`the bedroom costs the card ${cost.toFixed(2)} ms a frame; its shaders waited ${(total / 1000).toFixed(1)} s in all`);
  console.log(`bedroom after ${room} s, first road after ${((Date.now() - t0) / 1000).toFixed(1)} s`);
  for (const [at, what] of await p.evaluate(() => window.__steps)) console.log(`  ${String(at).padStart(6)}  ${what}`);
  for (const [w, i, name, ms] of await p.evaluate(() => window.__FEVER_DEBUG__.shaders.sort((a, b) => b[3] - a[3]).slice(0, 12))) console.log(`  ${String(ms).padStart(6)} ms  ${w} ${i} ${name}`);
}, { query: '', limit: 130 });
