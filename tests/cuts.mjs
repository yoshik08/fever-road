// Every way from one dream to the next, held still at a few moments. node tests/cuts.mjs [mode ...]
import { session, shot, sleep } from './harness.mjs';
import { sheet } from './sheet.mjs';

const want = process.argv.slice(2);
const AT = [0.08, 0.2, 0.32, 0.44, 0.56, 0.72];
const pairs = [['piano', 'jelly'], ['ice', 'lava'], ['drowned', 'canyon'], ['library', 'storm'], ['cereal', 'horizon'], ['clocks', 'fungus'], ['suburb', 'pinball']];
const { errors } = await session(async (page) => {
  const modes = (await page.evaluate(() => [...window.__FEVER_DEBUG__.transitions])).filter((m) => (want.length ? want.includes(m) : m !== 'blink'));
  await page.evaluate(() => { const d = window.__FEVER_DEBUG__; d.immortal(true); d.autopilot(true); d.start('CUTS'); });
  for (const [i, m] of modes.entries()) {
    const [from, to] = pairs[i % pairs.length];
    await page.evaluate((id) => window.__FEVER_DEBUG__.flip(id, [], { cut: true }), from);
    await page.evaluate(() => window.__FEVER_DEBUG__.skip(3));
    await sleep(500);
    const names = [];
    await page.evaluate(async ([id, transition]) => { const d = window.__FEVER_DEBUG__; await d.flip(id, [], { settle: false, transition, before: 0.02 }); }, [to, m]);
    for (const p of AT) {
      await page.evaluate((p) => (window.__FEVER_DEBUG__.game.post.holdAt = p), p);
      await sleep(90);
      await shot(page, `cut-${m}-${p}`);
      names.push({ file: `cut-${m}-${p}`, label: `${m} ${p}` });
    }
    await page.evaluate(() => (window.__FEVER_DEBUG__.game.post.holdAt = null));
    await sheet(`cut-${m}`, 3, names, 640);
    await sleep(300);
  }
}, { width: 1280, height: 720, limit: 110 });
if (errors.length) console.log(`ERRORS\n${errors.slice(0, 4).join('\n---\n').slice(0, 4000)}`);
