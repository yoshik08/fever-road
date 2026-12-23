// The first second of a run, timed: node tests/start.mjs. From the title, from a restart, and from the menu again; with a CPU profile of every gap.
import { session, sleep } from './harness.mjs';

const { errors } = await session(async (page, { context }) => {
  const run = (fn, a) => page.evaluate(fn, a);
  const cdp = await context.newCDPSession(page);
  await cdp.send('Profiler.enable');
  await cdp.send('Profiler.setSamplingInterval', { interval: 500 });
  await sleep(2500);
  await run(() => {
    const d = window.__FEVER_DEBUG__;
    d.immortal(true);
    d.autopilot(true);
    window.__gaps = [];
    let last = performance.now();
    const g = d.game;
    const old = g.onDrawn;
    g.onDrawn = () => {
      old();
      window.__after = performance.now();
    };
    const loop = (now) => {
      const gap = now - last;
      if (gap > 24) window.__gaps.push({ at: Math.round(now - window.__t0), gap: Math.round(gap), what: `${g.phase} ${g.sim.flip.def.id} t=${g.sim.flip.t.toFixed(2)} loom ${g.loom.label}` });
      last = now;
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  });
  const probe = async (name, fn) => {
    await run(() => ((window.__gaps.length = 0), (window.__t0 = performance.now())));
    await cdp.send('Profiler.start');
    await run(fn);
    await sleep(1600);
    const { profile } = await cdp.send('Profiler.stop');
    const gaps = await run(() => window.__gaps.slice());
    const self = new Map();
    const byId = new Map(profile.nodes.map((n) => [n.id, n]));
    profile.samples.forEach((id, i) => {
      const n = byId.get(id);
      const k = `${n.callFrame.functionName || '(anon)'}:${n.callFrame.lineNumber + 1}:${n.callFrame.columnNumber}`;
      self.set(k, (self.get(k) ?? 0) + (profile.timeDeltas[i] ?? 0) / 1000);
    });
    const top = [...self].filter(([k]) => !/^\(idle|^\(root/.test(k)).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([k, v]) => `${k} ${v.toFixed(0)}`).join(', ');
    console.log(`${name}: ${gaps.length ? gaps.map((g) => `${g.gap} ms at ${g.at} (${g.what})`).join('; ') : 'smooth'}\n    busiest: ${top}`);
  };
  await probe('from the title', () => window.__FEVER_DEBUG__.night(1, 0));
  await probe('again', () => window.__FEVER_DEBUG__.night(1, 0));
  await probe('another code', () => window.__FEVER_DEBUG__.start('OTHER:9'));
  await run(() => window.__FEVER_DEBUG__.rest());
  await sleep(2500);
  await probe('from the title, second time', () => window.__FEVER_DEBUG__.start('THIRD:9'));
  await run(() => (window.__FEVER_DEBUG__.game.toys.draw = () => {}));
  await probe('without the toys', () => window.__FEVER_DEBUG__.start('FOURTH:9'));
}, { limit: 55 });
console.log(errors.length ? errors.slice(0, 3).join('\n') : 'no errors');
