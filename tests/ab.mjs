// Two builds side by side, picture and cost: node tests/ab.mjs dist-before dist [--q=high] dream dream ...
import { session, shotDir, sleep } from './harness.mjs';
import { sheet } from './sheet.mjs';

const args = process.argv.slice(2);
const q = args.find((a) => a.startsWith('--q='))?.slice(4) ?? 'high';
const [a, b, ...dreams] = args.filter((x) => !x.startsWith('--'));
const cost = {};
for (const dir of [a, b]) await session(async (page) => {
  const run = (fn, x) => page.evaluate(fn, x);
  await run((q) => { const g = window.__FEVER_DEBUG__.game; return g.quality.id === q ? null : window.__FEVER_DEBUG__.setQuality(q); }, q);
  await run(() => { document.head.append(Object.assign(document.createElement('style'), { textContent: '#ui{visibility:hidden}' })); });
  for (const id of dreams) {
    // The same road, the same moment.
    await run(async (id) => {
      const d = window.__FEVER_DEBUG__;
      d.start('AB:7');
      d.immortal(true);
      d.autopilot(true);
      if (id === 'home') return;
      await d.flip(id, [], { cut: true, duration: 600 });
    }, id);
    await run(() => window.__FEVER_DEBUG__.until(() => window.__FEVER_DEBUG__.sim.flip.t >= 4, 9000));
    await page.screenshot({ path: `${shotDir}ab-${id}-${dir}.jpg`, type: 'jpeg', quality: 90 });
    (cost[id] ??= {})[dir] = await run(async () => { const g = window.__FEVER_DEBUG__.game; g.gauge.every = 2; g.gauge.clear(); const t = performance.now(); while (g.gauge.samples < 30 && performance.now() - t < 1500) await new Promise((r) => setTimeout(r, 30)); return g.gauge.ms; });
  }
}, { dir, width: 1600, height: 900, limit: 100, save: { settings: { quality: q } } });
for (const [id, c] of Object.entries(cost)) console.log(`${id.padEnd(12)} ${c[a].toFixed(2)} -> ${c[b].toFixed(2)} ms  ${(((c[b] - c[a]) / c[a]) * 100).toFixed(0)}%`);
await sheet(`ab-${q}`, 4, dreams.flatMap((id) => [{ file: `ab-${id}-${a}`, label: `${id} before` }, { file: `ab-${id}-${b}`, label: `${id} after` }]), 560);
