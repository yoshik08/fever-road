// How many shaders are translated while somebody drives, on a browser that cannot do it beside the game (phones, Firefox): node tests/links.mjs [night]
// Each of them stops the picture there for 50 to 166 ms. On this PC they are only counted.
import { session, sleep } from './harness.mjs';

const night = Number(process.argv[2] ?? 1);
let bad = 0;
const say = (ok, text) => { if (!ok) bad++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${text}`); };
await session(async (page) => {
  const run = (fn, a) => page.evaluate(fn, a);
  await sleep(500);
  const t0 = Date.now();
  await run((n) => { const d = window.__FEVER_DEBUG__; d.immortal(true); d.autopilot(true); d.night(n, 0); }, night);
  await run(() => window.__FEVER_DEBUG__.until(() => window.__FEVER_DEBUG__.game.phase === 'drive', 90000));
  console.log(`the night begins ${((Date.now() - t0) / 1000).toFixed(1)} s after the choice, ${await run(() => window.__links.length)} shaders so far`);
  const begin = await run(() => window.__links.length);
  for (let i = 0; i < 7; i++) {
    const from = await run(() => window.__links.length);
    await run(() => window.__FEVER_DEBUG__.until(() => window.__FEVER_DEBUG__.game.next?.ready, 40000));
    await sleep(600);
    const got = await run((from) => window.__links.slice(from), from);
    const next = await run(() => window.__FEVER_DEBUG__.game.next?.def.id);
    const fresh = new Set(got.filter((l) => l.first).map((l) => l.key)).size;
    if (got.length) console.log(`  for ${String(next).padEnd(10)} ${String(got.length).padStart(3)} translated in the drive, ${fresh} of them never seen before`);
    await run(() => { const s = window.__FEVER_DEBUG__.sim; s.flip.plan = { ...s.flip.plan, duration: s.flip.t }; });
    await run((id) => window.__FEVER_DEBUG__.until(() => window.__FEVER_DEBUG__.sim.flip.def.id === id, 8000), next);
    await sleep(1400);
  }
  const total = (await run(() => window.__links.length)) - begin;
  say(total === 0, `${total} shaders translated while driving through the night`);
  // Then the films that end the night
  const films = await run(() => window.__links.length);
  await run((n) => { const g = window.__FEVER_DEBUG__.game; for (const f of g.filmsAfter({ n }, 'story')) for (const s of f.sets) g.loom.later([g.stage(s, 0)]); }, night);
  await run(() => window.__FEVER_DEBUG__.until(() => !window.__FEVER_DEBUG__.game.loom.busy, 40000));
  say((await run(() => window.__links.length)) - films <= 2, `${(await run(() => window.__links.length)) - films} more for the films that end it`);
}, {
  limit: 170,
  init: () => {
    const p = WebGL2RenderingContext.prototype;
    const ext = p.getExtension;
    p.getExtension = function (n) { return /parallel_shader_compile/.test(n) ? null : ext.call(this, n); };
    window.__links = [];
    const seen = new Set();
    const src = new WeakMap();
    const parts = new WeakMap();
    const ss = p.shaderSource;
    p.shaderSource = function (s, t) { src.set(s, t); return ss.call(this, s, t); };
    const at = p.attachShader;
    p.attachShader = function (g, s) { parts.set(g, [...(parts.get(g) ?? []), s]); return at.call(this, g, s); };
    const lp = p.linkProgram;
    p.linkProgram = function (g) {
      const key = (parts.get(g) ?? []).map((s) => src.get(s)).join('//').replace(/^/, '');
      let h = 0;
      for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) | 0;
      window.__links.push({ t: performance.now(), key: h, first: !seen.has(h), size: key.length });
      seen.add(h);
      return lp.call(this, g);
    };
  },
});
process.exitCode ||= bad ? 1 : 0;
