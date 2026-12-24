// Which part of a frame costs the card how much: node tests/parts.mjs [quality] [dream ...] . Parts are switched off in turns, many times over,
// so that another program on the same card falls on all of them alike.
import { session, sleep } from './harness.mjs';

const [q = 'low', ...dreams] = process.argv.slice(2);
if (!dreams.length) dreams.push('cereal');
await session(async (page) => {
  const run = (fn, a) => page.evaluate(fn, a);
  for (const dream of dreams) {
  await run(async ([q, dream]) => {
    const d = window.__FEVER_DEBUG__;
    if (d.game.quality.id !== q) { await d.setQuality(q); await d.game.paved(); }
    d.start('PARTS:4');
    d.immortal(true);
    d.autopilot(true);
    await d.flip(dream, [], { cut: true, duration: 600 });
  }, [q, dream]);
  await sleep(1500);
  const out = await run(async () => {
    const g = window.__FEVER_DEBUG__.game;
    const p = g.post;
    const off = {
      nothing: [() => {}, () => {}],
      toys: [() => { g.toys.__draw = g.toys.draw; g.toys.draw = () => {}; }, () => { g.toys.draw = g.toys.__draw; }],
      glow: [() => { p.bloom.__u = p.bloom.update; p.bloom.update = () => {}; }, () => { p.bloom.update = p.bloom.__u; }],
      'half the pixels': [() => { g.renderScale = Math.SQRT1_2; g.resize(); }, () => { g.renderScale = 1; g.resize(); }],
      world: [() => { g.world.scene.visible = false; }, () => { g.world.scene.visible = true; }],
      'mirror light': [() => { g.world.probe = () => {}; }, () => { delete g.world.probe; }],
      'mirror light at every frame': [() => { const w = g.world; w.__m = w.quality; w.quality = { ...w.quality, mirror: 0 }; }, () => { g.world.quality = g.world.__m; }],
    };
    const got = Object.fromEntries(Object.keys(off).map((k) => [k, []]));
    g.gauge.every = 1;
    for (let round = 0; round < 4; round++) for (const [k, [stop, go]] of Object.entries(off)) {
      stop();
      await new Promise((r) => setTimeout(r, 90));
      g.gauge.clear();
      const t = performance.now();
      while (g.gauge.samples < 14 && performance.now() - t < 900) await new Promise((r) => setTimeout(r, 15));
      got[k].push(g.gauge.ms);
      go();
    }
    const mid = (l) => [...l].sort((a, b) => a - b)[l.length >> 1];
    return { size: g.drawingSize.toArray().join('x'), list: Object.entries(got).map(([k, l]) => [k, mid(l)]) };
  });
  const all = out.list[0][1];
  console.log(`${q} ${dream} ${out.size}: ${all.toFixed(2)} ms in all`);
  for (const [k, ms] of out.list.slice(1)) console.log(`  ${k.padEnd(16)} ${(all - ms).toFixed(2)} ms  (${(((all - ms) / all) * 100).toFixed(0)}%)`);
  }
}, { limit: 60 + dreams.length * 22, width: 1920, height: 1080 });
