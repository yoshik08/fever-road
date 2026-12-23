// Every transition, timed: node tests/jank.mjs [ids...] or [--part=1/4]. Reports frames over 24 ms with their cause.
import { pct, session, sleep } from './harness.mjs';

const args = process.argv.slice(2);
const want = args.filter((a) => !a.startsWith('--'));
// All dreams take minutes. A part takes about one, and parts must not run at the same time.
const [part, of] = (args.find((a) => a.startsWith('--part='))?.slice(7) ?? '1/1').split('/').map(Number);
const { errors } = await session(
  async (page) => {
    const ids = await page.evaluate(() => {
      const d = window.__FEVER_DEBUG__;
      d.immortal(true);
      d.autopilot(true);
      d.trace(true);
      d.start('JANK');
      return d.flips().filter((f) => f.kind !== 'home').map((f) => f.id);
    });
    await sleep(2500);
    // Restarts throw away a half-woven world.
    for (let i = 0; i < 3; i++) {
      await page.keyboard.press('r');
      await sleep(700 + i * 500);
    }
    for (const id of want.length ? want : ids.filter((_, i) => i % of === part - 1)) {
      await page.evaluate((id) => window.__FEVER_DEBUG__.flip(id, [], { settle: false }), id);
      await sleep(900);
    }
    const ms = await page.evaluate(() => window.__FEVER_DEBUG__.trace(false));
    const jank = await page.evaluate(() => window.__FEVER_DEBUG__.jank());
    console.log(`frames ${ms.length}  p95 ${pct(ms, 0.95).toFixed(1)}  p99 ${pct(ms, 0.99).toFixed(1)}  max ${Math.max(...ms).toFixed(1)} ms`);
    console.log(jank.length ? jank.join('\n') : 'no frame over 24 ms');
  },
  { limit: 150 },
);
if (errors.length) console.log(errors.slice(0, 3).join('\n'));
