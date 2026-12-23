// First launch as a player sees it, in real time.
import { session, shot, sleep, pct } from './harness.mjs';
import { sheet } from './sheet.mjs';
const names = [];
const { errors } = await session(async (page) => {
  const run = (fn, a) => page.evaluate(fn, a);
  await sleep(700);
  await page.keyboard.press('Enter');
  await sleep(900);
  await shot(page, 'first-title'); names.push({ file: 'first-title', label: 'title' });
  await run(() => { const d = window.__FEVER_DEBUG__; d.trace(true); window.__t0 = performance.now(); });
  await page.keyboard.press('Enter');
  const ready = await run(async () => { const d = window.__FEVER_DEBUG__; await d.until(() => (d.game.cinema?.part ?? -1) >= 0, 20000); return performance.now() - window.__t0; });
  console.log('film starts after', ready.toFixed(0), 'ms');
  await run(() => { window.__FEVER_DEBUG__.jank(); window.__FEVER_DEBUG__.trace(true); });
  let n = 0;
  const end = Date.now() + 56000;
  while (Date.now() < end) {
    const s = await run(() => ({ t: window.__FEVER_DEBUG__.game.cinema?.t ?? -1, phase: window.__FEVER_DEBUG__.game.phase }));
    if (process.argv.includes('--shots')) { const f = `first-${String(n++).padStart(2, '0')}`; await shot(page, f, 70); names.push({ file: f, label: `${s.phase} ${s.t.toFixed(1)}` }); await sleep(900); }
    else await sleep(500);
    if (s.phase === 'drive') break;
  }
  await sleep(700);
  if (process.argv.includes('--shots')) for (let i = 0; i < 4; i++) { await shot(page, `first-end-${i}`); names.push({ file: `first-end-${i}`, label: `after ${i}` }); await sleep(600); }
  const ms = await run(() => window.__FEVER_DEBUG__.trace(false));
  const jank = await run(() => window.__FEVER_DEBUG__.jank());
  console.log(`frames ${ms.length} p50 ${pct(ms, 0.5).toFixed(1)} p95 ${pct(ms, 0.95).toFixed(1)} p99 ${pct(ms, 0.99).toFixed(1)} max ${Math.max(...ms).toFixed(1)}`);
  console.log(jank.slice(0, 14).join('\n'));
  console.log(await run(() => ({ ...window.__FEVER_DEBUG__.info(), step: window.__FEVER_DEBUG__.sim.lesson?.step, i: window.__FEVER_DEBUG__.sim.flip.def.id })));
}, { width: 1600, height: 900, limit: 100, save: { noticed: false, taught: false, version: 4 } });
if (errors.length) console.log(errors.slice(0, 4).join('\n'));
if (names.length > 1) await sheet('first', 5, names, 480);
