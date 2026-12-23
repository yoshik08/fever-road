// The road before a dream, while that dream is being woven, frame by frame: node tests/lead.mjs [night] [times]
import { session, sleep } from './harness.mjs';
const night = Number(process.argv[2] ?? 1);
const times = Number(process.argv[3] ?? 3);
for (let i = 0; i < times; i++) {
  await session(async (page) => {
    await sleep(3000);
    await page.evaluate((night) => {
      const d = window.__FEVER_DEBUG__;
      d.immortal(true);
      d.autopilot(true);
      d.trace(true);
      d.night(night, 0);
    }, night);
    await sleep(7500);
    const ms = await page.evaluate(() => window.__FEVER_DEBUG__.trace(false));
    const jank = await page.evaluate(() => window.__FEVER_DEBUG__.jank());
    console.log(`run ${i + 1}: worst ${Math.max(...ms.slice(20)).toFixed(0)} ms after the start, ${jank.length ? jank.map((j) => j.slice(0, 110)).join(' | ') : 'nothing over 24 ms'}`);
  });
}
