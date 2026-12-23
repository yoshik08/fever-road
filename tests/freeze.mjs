// How often does the picture stand still for a third of a second or more? node tests/freeze.mjs [seconds] [--flush] [--notimers] [--idle]
// A page busy with tiny timers brings the freeze out far more often than quiet driving does, so two versions can be compared in minutes.
import { session, sleep } from './harness.mjs';

const secs = Number(process.argv.slice(2).find((a) => !a.startsWith('--')) ?? 100);
const has = (o) => process.argv.includes(`--${o}`);
await session(async (page) => {
  await sleep(2000);
  await page.evaluate(({ flush, timers }) => {
    const g = window.__FEVER_DEBUG__.game;
    const gl = g.renderer.getContext();
    if (flush) {
      const draw = g.toys.draw.bind(g.toys);
      g.toys.draw = (r, dt) => { draw(r, dt); gl.flush(); };
    }
    if (timers) {
      const t = new MessageChannel();
      t.port1.onmessage = () => setTimeout(() => t.port2.postMessage(0), 1);
      t.port2.postMessage(0);
    }
    window.__stops = [];
    let last = performance.now();
    const f = () => {
      const n = performance.now();
      if (n - last > 300) window.__stops.push(`${Math.round(n - last)} ms at ${g.sim.flip.def.id} t=${g.sim.flip.t.toFixed(1)}`);
      last = n;
      requestAnimationFrame(f);
    };
    f();
    const d = window.__FEVER_DEBUG__;
    d.immortal(true);
    d.autopilot(true);
    d.night(1, 0);
  }, { flush: has('flush'), timers: !has('notimers') });
  await sleep(secs * 1000);
  const s = await page.evaluate(() => window.__stops);
  console.log(`${process.argv.slice(2).join(' ')}: ${s.length} freezes in ${secs} s${s.length ? `: ${s.join('; ')}` : ''}`);
}, { limit: secs + 40 });
