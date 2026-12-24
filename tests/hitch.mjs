// Hitches on something like a phone: no shaders beside the game, and a processor five times slower. node tests/hitch.mjs [night] [seconds]
import { session, sleep } from './harness.mjs';

const [night = 1, secs = 60] = process.argv.slice(2).map(Number);
await session(async (page, { context }) => {
  const run = (fn, a) => page.evaluate(fn, a);
  await run((n) => { const d = window.__FEVER_DEBUG__; d.immortal(true); d.autopilot(true); d.night(n, 0); }, night);
  await run(() => window.__FEVER_DEBUG__.until(() => window.__FEVER_DEBUG__.game.phase === 'drive', 90000));
  const cdp = await context.newCDPSession(page);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 5 });
  await run(() => {
    const g = window.__FEVER_DEBUG__.game;
    window.__late = [];
    window.__all = 0;
    const loom = g.loom;
    const step = loom.step.bind(loom);
    // Which piece of work took how long
    window.__jobs = {};
    loom.step = (w) => {
      const what = loom.stage === 'jobs' ? `${w.def.id} ${w.jobs[0]?.name}` : `${w.def.id} ${loom.stage}`;
      const t = performance.now();
      step(w);
      const ms = performance.now() - t;
      if (ms > 6) (window.__jobs[what] ??= []).push(Math.round(ms));
    };
    let last = performance.now();
    const f = () => {
      const n = performance.now();
      window.__all++;
      if (n - last > 34) window.__late.push([Math.round(n - last), g.sim.flip.def.id, g.sim.flip.t.toFixed(1), g.loom.label, g.post.tearing ? 'change' : '']);
      last = n;
      requestAnimationFrame(f);
    };
    requestAnimationFrame(f);
  });
  await sleep(secs * 1000);
  const r = await run(() => ({ late: window.__late, all: window.__all, jobs: Object.entries(window.__jobs).map(([k, v]) => [k, Math.max(...v), v.length]).sort((a, b) => b[1] - a[1]).slice(0, 24) }));
  console.log(`night ${night}, ${secs} s: ${r.all} pictures, ${r.late.length} later than 34 ms, ${r.late.filter((l) => l[0] > 60).length} later than 60, worst ${Math.max(0, ...r.late.map((l) => l[0]))} ms`);
  for (const l of [...r.late].sort((a, b) => b[0] - a[0]).slice(0, 14)) console.log(`   ${l.join(' ')}`);
  console.log(`the longest pieces of work: ${r.jobs.map(([k, ms, n]) => `${k} ${ms}${n > 1 ? ` (${n}x)` : ''}`).join(', ')}`);
}, { dir: process.argv[4] ?? 'dist', limit: 130, width: 1280, height: 600, init: () => {
  const p = WebGL2RenderingContext.prototype;
  const ext = p.getExtension;
  p.getExtension = function (n) { return /parallel_shader_compile/.test(n) ? null : ext.call(this, n); };
} });
