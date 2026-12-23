// The same second of one dream, cool and hot, side by side: node tests/fever.mjs [dream ...]
import { session, shot, sleep } from './harness.mjs';
import { sheet } from './sheet.mjs';
const ids = process.argv.slice(2).length ? process.argv.slice(2) : ['piano', 'suburb'];
const made = [];
const { errors } = await session(async (page) => {
  await page.evaluate(() => { const d = window.__FEVER_DEBUG__; d.autopilot(true); d.immortal(true); d.start('HOT'); });
  for (const id of ids) {
    await page.evaluate((id) => window.__FEVER_DEBUG__.flip(id, [], { cut: true }), id);
    await page.evaluate(() => window.__FEVER_DEBUG__.skip(5));
    for (const f of [37, 41.6]) {
      await page.evaluate((f) => { const d = window.__FEVER_DEBUG__; clearInterval(window.__hold); window.__hold = setInterval(() => (d.sim.fever = f), 20); d.sim.delirium = 0; }, f);
      await sleep(1900);
      const n = `fever-${id}-${f}`;
      await shot(page, n);
      made.push(n);
    }
  }
}, { width: 1600, height: 900 });
await sheet('fever-sheet', 2, made, 900);
console.log(errors.length ? errors.slice(0, 3).join('\n') : 'no errors');
