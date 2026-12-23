// How long the driver needs for every shader on a first launch, the slowest first: node tests/shaders.mjs [--salt] (nothing cached at all)
import { session } from './harness.mjs';

await session(async (page, { context }) => {
  const url = page.url().split('?')[0];
  await page.goto('about:blank');
  const p = await context.newPage();
  const t0 = Date.now();
  await p.goto(`${url}?debug=1${process.argv.includes('--salt') ? `&salt=${Date.now() % 1e6}` : ''}`);
  await p.waitForFunction(() => window.__FEVER_DEBUG__?.game.phase !== 'boot', null, { timeout: 60000 }).catch(() => {});
  const room = ((Date.now() - t0) / 1000).toFixed(1);
  await p.waitForFunction(() => window.__FEVER_DEBUG__.ready, null, { timeout: 60000 }).catch(() => {});
  console.log(`bedroom after ${room} s, first road after ${((Date.now() - t0) / 1000).toFixed(1)} s`);
  for (const [w, i, name, ms] of await p.evaluate(() => window.__FEVER_DEBUG__.shaders.sort((a, b) => b[3] - a[3]).slice(0, 12))) console.log(`  ${String(ms).padStart(6)} ms  ${w} ${i} ${name}`);
}, { query: '', limit: 130 });
