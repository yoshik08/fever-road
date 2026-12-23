// Is every flip survivable and lively? Simulation only, no rendering: the sleepwalker drives each flip on several seeds.
import { session } from './harness.mjs';

const { errors } = await session(
  async (page) => {
    const rows = await page.evaluate(() => {
      const d = window.__FEVER_DEBUG__;
      return d.flips().map((f) => d.fair(f.id, 5));
    });
    console.log('flip          crashes/min  falls  nears/min  air%  avg m/s  shards  max entities  ms/sim-s');
    for (const r of rows) console.log(`${r.id.padEnd(13)} ${r.crashes.toFixed(1).padStart(8)} ${r.falls.toFixed(1).padStart(8)} ${r.nears.toFixed(1).padStart(8)} ${(r.air * 100).toFixed(0).padStart(6)} ${r.speed.toFixed(0).padStart(7)} ${r.shards.toFixed(1).padStart(7)} ${String(r.most).padStart(9)} ${r.cost.toFixed(2).padStart(10)}${r.nan ? '  NaN!' : ''}`);
  },
  { limit: 58, width: 640, height: 360 },
);
if (errors.length) console.log(errors.slice(0, 3).join('\n'));
