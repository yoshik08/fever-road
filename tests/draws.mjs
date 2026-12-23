// Which mesh of a dream costs the card how much: node tests/draws.mjs [quality] dream ... Each is hidden in turns, three times over.
import { session, sleep } from './harness.mjs';

const [q = 'high', ...dreams] = process.argv.slice(2);
await session(async (page) => {
  const run = (fn, a) => page.evaluate(fn, a);
  await run(async (q) => { const d = window.__FEVER_DEBUG__; if (d.game.quality.id !== q) await d.setQuality(q); d.start('COST:9'); d.immortal(true); d.autopilot(true); }, q);
  await sleep(600);
  for (const id of dreams) {
    await run((id) => window.__FEVER_DEBUG__.flip(id, [], { cut: true }), id);
    await sleep(900);
    const { all, rows } = await run(async () => {
      const g = window.__FEVER_DEBUG__.game;
      g.gauge.every = 2;
      const mid = (l) => [...l].sort((a, b) => a - b)[l.length >> 1];
      const take = async () => {
        await new Promise((r) => setTimeout(r, 40));
        g.gauge.clear();
        const t = performance.now();
        while (g.gauge.samples < 14 && performance.now() - t < 500) await new Promise((r) => setTimeout(r, 8));
        return g.gauge.ms;
      };
      const kind = (m) => {
        const v = m.material.vertexShader;
        const n = m.geometry.instanceCount;
        const what = v.includes('aGrid') ? 'terrain' : v.includes('aProf') ? 'road' : v.includes('propV') ? 'props' : v.includes('attribute vec4 iP') ? 'weather' : v.includes('skinV') ? 'thing' : v.includes('vD=position') ? 'sky' : 'object';
        return `${what}${Number.isFinite(n) ? ` x${n}` : ''} (${Math.round((m.geometry.index?.count ?? 0) / 3)} triangles, order ${m.renderOrder})`;
      };
      const parts = [['nothing', () => {}, () => {}], ['the whole world', () => { g.world.scene.visible = false; }, () => { g.world.scene.visible = true; }], ...g.world.drawables.filter((m) => m.visible).map((m) => [kind(m), () => { m.layers.disable(0); }, () => m.layers.enable(0)])];
      const got = parts.map(() => []);
      for (let round = 0; round < 3; round++) for (let i = 0; i < parts.length; i++) {
        parts[i][1]();
        got[i].push(await take());
        parts[i][2]();
      }
      const all = mid(got[0]);
      return { all, rows: parts.slice(1).map((p, i) => [p[0], all - mid(got[i + 1])]) };
    });
    console.log(`${id} ${q}: ${all.toFixed(2)} ms`);
    for (const [k, ms] of rows.sort((a, b) => b[1] - a[1]).slice(0, 7)) console.log(`  ${ms.toFixed(2).padStart(6)}  ${k}`);
  }
}, { limit: 115, args: ['--disable-gpu-vsync', '--disable-frame-rate-limit'] });
