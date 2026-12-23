// What one frame costs the graphics card itself, by its own clock: node tests/cost.mjs [--w=1920] [--h=1080] [--q=low,high,ultra] [dream ...]
// --all=1/4 takes a quarter of all dreams, dearest first. It and --free=1 run without a limit on frames, so that the card has no reason to slow
// its clock down. --dir=dist-before measures another build.
import { session, sleep } from './harness.mjs';

const args = process.argv.slice(2);
const opt = Object.fromEntries(args.filter((a) => a.startsWith('--')).map((a) => a.slice(2).split('=')));
const only = args.filter((a) => !a.startsWith('--'));
let dreams = only.length ? only : ['home', 'cereal', 'iris', 'theatre', 'market', 'fall'];
await session(async (page, { errors }) => {
  const run = (fn, a) => page.evaluate(fn, a);
  const table = {};
  if (opt.all) {
    const [part, of] = opt.all.split('/').map(Number);
    dreams = (await run(() => window.__FEVER_DEBUG__.flips().map((f) => f.id))).filter((_, i) => i % of === part - 1);
  }
  for (const q of (opt.q ?? 'low,high,ultra').split(',')) {
    await run(async (q) => { const d = window.__FEVER_DEBUG__; await d.setQuality(q); d.start('COST:9'); d.immortal(true); d.autopilot(true); }, q);
    await sleep(900);
    const began = Date.now();
    for (const id of dreams) {
      if (id !== 'home') await run((id) => window.__FEVER_DEBUG__.flip(id, [], { cut: true }), id);
      await sleep(900);
      const ms = await run(async () => {
        const g = window.__FEVER_DEBUG__.game;
        g.gauge.every = 2;
        g.gauge.clear();
        const t0 = performance.now();
        while (g.gauge.samples < 40 && performance.now() - t0 < 2500) await new Promise((r) => setTimeout(r, 40));
        return g.gauge.ms;
      });
      (table[id] ??= {})[q] = ms.toFixed(2);
    }
    console.log(`${q}: ${Object.values(table).map((r) => r[q]).join(' ')} (${((Date.now() - began) / 1000).toFixed(0)} s)`);
  }
  const qs = Object.keys(Object.values(table)[0]);
  console.log(`ms on the card      ${qs.map((q) => q.padStart(7)).join('')}`);
  const rows = Object.entries(table);
  if (opt.all) rows.sort((a, b) => b[1][qs.at(-1)] - a[1][qs.at(-1)]);
  for (const [id, r] of rows) console.log(`  ${id.padEnd(16)}${qs.map((q) => String(r[q]).padStart(7)).join('')}`);
  console.log(`  ${'mean'.padEnd(16)}${qs.map((q) => (Object.values(table).reduce((s, r) => s + Number(r[q]), 0) / dreams.length).toFixed(2).padStart(7)).join('')}`);
  if (errors.length) console.log(`ERRORS\n${errors.slice(0, 4).join('\n---\n').slice(0, 2500)}`);
}, { limit: 116, width: Number(opt.w ?? 1920), height: Number(opt.h ?? 1080), dir: opt.dir ?? 'dist', args: opt.all || opt.free ? ['--disable-gpu-vsync', '--disable-frame-rate-limit'] : [] });
