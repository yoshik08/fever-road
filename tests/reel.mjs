// The films behind the doors in real time, from a cold title: how long until the first door, and does anything stall?
import { pct, session, sleep } from './harness.mjs';

const { errors } = await session(async (page) => {
  const run = (fn, a) => page.evaluate(fn, a);
  await sleep(2200);
  await run(() => {
    const g = window.__FEVER_DEBUG__.game;
    window.__f = [];
    let last = performance.now();
    const loop = (now) => {
      const c = g.cinema;
      if (c) window.__f.push([now - last, c.part < 0 ? -1 : c.t, g.post.tearing ? 1 : 0, g.loom.label]);
      last = now;
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  });
  const t0 = Date.now();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await run(() => window.__FEVER_DEBUG__.until(() => (window.__FEVER_DEBUG__.game.cinema?.t ?? 0) > 0.1, 30000));
  console.log(`first door after ${Date.now() - t0} ms`);
  await sleep(Number(process.argv[2] ?? 40) * 1000);
  const f = await run(() => ({ f: window.__f, marks: window.__FEVER_DEBUG__.game.cinema?.film.marks, splices: window.__FEVER_DEBUG__.game.cinema?.film.splices }));
  const play = f.f.filter((x) => x[1] > 0.3);
  const ms = play.map((x) => x[0]);
  console.log(`${ms.length} frames, ${(ms.length / (ms.reduce((a, b) => a + b, 0) / 1000)).toFixed(0)} fps, p99 ${pct(ms, 0.99).toFixed(1)} ms, worst ${Math.max(...ms).toFixed(0)} ms`);
  // Film time standing still while a set is not ready yet
  let still = 0;
  let worst = 0;
  for (let i = 1; i < play.length; i++) {
    if (Math.abs(play[i][1] - play[i - 1][1]) < 1e-6) still += play[i][0];
    else (worst = Math.max(worst, still)), (still = 0);
  }
  console.log(`longest wait inside the film ${worst.toFixed(0)} ms; sets change at ${f.splices?.slice(0, 6).map((s) => s.at.toFixed(0)).join(', ')} s`);
  for (const x of play.filter((x) => x[0] > 30).slice(0, 12)) console.log(`  ${x[0].toFixed(0)} ms at ${x[1].toFixed(2)} s${x[2] ? ', in a wipe' : ''}, loom ${x[3]}`);
}, { limit: 80, save: { memories: ['cereal', 'fort', 'suburb', 'parlour', 'knit', 'lava'], nights: 1, seen: {} } });
console.log(errors.length ? errors.slice(0, 3).join('\n') : 'no errors');
