// The museum: how close she comes for somebody who coasts, holds the boost or hammers it, and what that looks like.
import { session, shot, sleep } from './harness.mjs';
import { sheet } from './sheet.mjs';
const { errors } = await session(async (page) => {
  const run = (fn, a) => page.evaluate(fn, a);
  console.log((await run(() => {
    const d = window.__FEVER_DEBUG__;
    const none = { steer: 0, boost: false, jump: false, jumpEdge: false };
    return Object.entries({ coasting: () => none, holding: () => ({ ...none, boost: true }), 'hammering in the rushes': (i, g) => ({ ...none, boost: (g.flip.mem.rush ?? 0) > 0.3 ? i % 18 < 8 : true }) }).map(([n, how]) => {
      const g = d.lab('bones');
      let bites = 0;
      let low = 1;
      let was = -9;
      for (let i = 0; i < 120 * 24; i++) {
        g.step(how(i, g));
        if ((g.flip.mem.bite ?? -9) !== was) bites++, (was = g.flip.mem.bite);
        if (g.flip.t > 5) low = Math.min(low, g.flip.mem.gap);
      }
      return `${n}: ${bites} bites in 24 s, closest ${(low * 100).toFixed(0)}%`;
    });
  })).join('\n'));
  await run(() => { const d = window.__FEVER_DEBUG__; d.autopilot(true); d.immortal(true); d.start('CHASE'); });
  await run(() => window.__FEVER_DEBUG__.flip('bones', [], { cut: true }));
  const made = [];
  for (const gap of [0.14, 0.05, 0.4, 0.75]) {
    await run((gap) => { const d = window.__FEVER_DEBUG__; clearInterval(window.__g); window.__g = setInterval(() => (d.sim.flip.mem.gap = gap), 10); }, gap);
    await sleep(1500);
    await shot(page, `chase-${gap}`);
    made.push(`chase-${gap}`);
  }
  await sheet('chase', 2, made, 800);
}, { width: 1280, height: 720 });
console.log(errors.length ? errors.slice(0, 3).join('\n') : 'no errors');
