// What the processor does for one picture, on one five times slower: node tests/script.mjs [dist] [dream ...]. Parts are switched off in turns.
import { session } from './harness.mjs';

const [dir = 'dist', ...dreams] = process.argv.slice(2);
await session(async (page, { context }) => {
  const cdp = await context.newCDPSession(page);
  for (const id of dreams.length ? dreams : ['home', 'cereal', 'storm']) {
    await page.evaluate(async (id) => {
      const d = window.__FEVER_DEBUG__;
      const g = d.game;
      g.losing = false;
      d.immortal(true);
      d.autopilot(true);
      d.start('SCRIPT:9');
      if (id !== 'home') await d.flip(id, [], { cut: true });
      await d.until(() => !g.loom.busy, 20000);
      g.losing = true;
    }, id);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 5 });
    const got = await page.evaluate(async () => {
      const g = window.__FEVER_DEBUG__.game;
      const w = g.world;
      const nothing = () => {};
      const off = { all: [nothing, nothing] };
      const swap = (o, k) => { const own = Object.hasOwn(o, k); const old = o[k]; return [() => (o[k] = nothing), () => (own ? (o[k] = old) : delete o[k])]; };
      if (g.shade) off.shadows = swap(g.shade, 'draw');
      if (g.mirror) off.mirror = swap(g.mirror, 'draw');
      off.toys = swap(g.toys, 'draw');
      off.probe = swap(w, 'probe');
      off.picture = swap(g.post, 'render');
      off.interface = swap(g, 'onFrame');
      const sum = {};
      for (let r = 0; r < 14; r++) for (const [k, [stop, go]] of Object.entries(off)) {
        stop();
        const t = performance.now();
        for (let i = 0; i < 4; i++) g.tick(1 / 60);
        (sum[k] ??= []).push((performance.now() - t) / 4);
        go();
        await new Promise((ok) => setTimeout(ok, 25));
      }
      const mid = (l) => [...l].sort((a, b) => a - b)[l.length >> 1];
      return Object.entries(sum).map(([k, l]) => [k, mid(l)]);
    });
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
    const all = got[0][1];
    console.log(`${id.padEnd(8)} ${all.toFixed(1)} ms in all; ${got.slice(1).map(([k, ms]) => `${k} ${(all - ms).toFixed(1)}`).join(', ')}`);
  }
}, { dir, timed: true, limit: 100, width: 1280, height: 600 });
