// Which part of a frame costs the card how much: node tests/parts.mjs [quality] [dream] . Parts are switched off in turns, many times over,
// so that another program on the same card falls on all of them alike.
import { session, sleep } from './harness.mjs';

const [q = 'low', dream = 'cereal'] = process.argv.slice(2);
await session(async (page) => {
  const run = (fn, a) => page.evaluate(fn, a);
  await run(async ([q, dream]) => {
    const d = window.__FEVER_DEBUG__;
    if (d.game.quality.id !== q) await d.setQuality(q);
    d.start('PARTS:4');
    d.immortal(true);
    d.autopilot(true);
    await d.flip(dream, [], { cut: true, duration: 600 });
  }, [q, dream]);
  await sleep(3000);
  const out = await run(async () => {
    const g = window.__FEVER_DEBUG__.game;
    const p = g.post;
    const off = {
      nothing: [() => {}, () => {}],
      toys: [() => { g.toys.__draw = g.toys.draw; g.toys.draw = () => {}; }, () => { g.toys.draw = g.toys.__draw; }],
      'picture effects': [() => { p.pass.enabled = false; p.tear.enabled = true; p.__r = p.render; p.render = (dt) => { p.tear.enabled = true; p.tear.renderToScreen = true; p.composer.render(dt); }; }, () => { p.render = p.__r; p.tear.renderToScreen = false; p.pass.enabled = true; }],
      world: [() => { g.world.scene.visible = false; }, () => { g.world.scene.visible = true; }],
      'mirror light': [() => { g.world.probe = () => {}; }, () => { delete g.world.probe; }],
    };
    const got = Object.fromEntries(Object.keys(off).map((k) => [k, []]));
    g.gauge.every = 1;
    for (let round = 0; round < 7; round++) for (const [k, [stop, go]] of Object.entries(off)) {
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
}, { limit: 60, width: 1920, height: 1080 });
