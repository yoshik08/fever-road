// Two builds taking turns in one browser each, frozen on the same moment, without a limit on frames: what does a picture cost the card?
// node tests/duel.mjs dist-a dist-b [--q=high] [--w=2560] [--h=1440] [--rounds=6] dream dream ...   Steadier than cost.mjs, because whatever else the card does falls on both.
import { session, sleep } from './harness.mjs';

const args = process.argv.slice(2);
const opt = Object.fromEntries(args.filter((a) => a.startsWith('--')).map((a) => a.slice(2).split('=')));
const [a, b, ...dreams] = args.filter((x) => !x.startsWith('--'));
const free = ['--disable-gpu-vsync', '--disable-frame-rate-limit'];
const size = { width: Number(opt.w ?? 2560), height: Number(opt.h ?? 1440) };
const q = opt.q ?? 'high';
const pose = (page, id) => page.evaluate(async ({ id, q }) => {
  const d = window.__FEVER_DEBUG__;
  const g = d.game;
  g.losing = false;
  if (g.quality.id !== q) { await d.setQuality(q); await g.paved(); }
  g.losing = true;
  d.immortal(true);
  d.autopilot(true);
  d.start('DUEL:9');
  if (id !== 'home') {
    const i = g.sim.flip.plan.index + 1;
    g.sim.director.force(i, d.flipDef(id), [], 600);
    g.prepareNext();
    await g.loom.finish();
    g.sim.flip.plan = { ...g.sim.flip.plan, duration: g.sim.flip.t };
    for (let k = 0; k < 90 && g.sim.flip.plan.index !== i; k++) g.tick(1 / 60);
    g.post.finishTear();
    g.rig.cut();
    g.car.settle();
  }
  d.skip(6);
  for (let k = 0; k < 40; k++) g.tick(1 / 60);
}, { id, q });
/** Many pictures in a row, the last one waited for: whatever is slower, card or processor, sets the pace. At 1440p that is the card. */
const burst = (page) => page.evaluate(async () => {
  const g = window.__FEVER_DEBUG__.game;
  const gl = g.renderer.getContext();
  const px = new Uint8Array(4);
  const wait = () => { gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); };
  g.tick(0.0005);
  wait();
  const t = performance.now();
  let n = 0;
  while (performance.now() - t < 220) { for (let i = 0; i < 6; i++) g.tick(0.0005); n += 6; wait(); }
  return [(performance.now() - t) / n, g.stats.calls];
});
/** Whatever disturbs only ever adds time. */
const least = (l) => [...l].sort((x, y) => x - y)[Math.floor(l.length / 4)];
await session(async (one) => {
  await session(async (two) => {
    let sum = [0, 0];
    for (const id of dreams.length ? dreams : ['home', 'iris', 'storm', 'suburb']) {
      await Promise.all([pose(one, id), pose(two, id)]);
      const got = [[], []];
      let calls = [0, 0];
      for (let r = 0; r < Number(opt.rounds ?? 6); r++) for (const [i, page] of [[0, one], [1, two]]) {
        const [ms, n] = await burst(page);
        got[i].push(ms);
        calls[i] = n;
      }
      const [x, y] = got.map(least);
      sum = [sum[0] + x, sum[1] + y];
      console.log(`${id.padEnd(12)} ${q}: ${x.toFixed(2)} -> ${y.toFixed(2)} ms (${(((y - x) / x) * 100).toFixed(0)}%), draws ${calls.join(' -> ')}`);
    }
    if (dreams.length > 1) console.log(`${'all'.padEnd(12)} ${q}: ${(sum[0] / dreams.length).toFixed(2)} -> ${(sum[1] / dreams.length).toFixed(2)} ms (${(((sum[1] - sum[0]) / sum[0]) * 100).toFixed(0)}%)`);
    await sleep(50);
  }, { dir: b, args: free, limit: 100, timed: null, ...size });
}, { dir: a, args: free, limit: 110, timed: true, ...size });
