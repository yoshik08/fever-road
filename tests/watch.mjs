// Who stops when everything stops? Plays the story for minutes next to two witnesses: a page that only clears a tiny canvas, and a clock in Node
// that never touches the graphics card. node tests/watch.mjs [minutes] [--alone] [--from=1]
import { gpuLoad, session, sleep } from './harness.mjs';

const minutes = Number(process.argv[2] ?? 6);
const alone = process.argv.includes('--alone');
const clock = [];
let last = performance.now();
const beat = setInterval(() => {
  const now = performance.now();
  if (now - last > 90) clock.push([Date.now(), Math.round(now - last)]);
  last = now;
}, 5);
const { errors } = await session(async (page, { context, url }) => {
  void url;
  const small = alone ? page : await context.newPage();
  if (!alone) await small.setContent('<canvas width=64 height=64></canvas>');
  const loop = `(() => { window.__g = []; let last = performance.now(); const f = () => { const n = performance.now(); if (n - last > 60) window.__g.push([Date.now(), Math.round(n - last), window.__what ? window.__what() : '']); last = n; window.__tick && window.__tick(); requestAnimationFrame(f); }; requestAnimationFrame(f); })()`;
  if (!alone) await small.evaluate(`window.__gl = document.querySelector('canvas').getContext('webgl2'); window.__tick = () => { window.__gl.clearColor(Math.random(), 0, 0, 1); window.__gl.clear(16384); };${loop}`);
  await page.evaluate(`window.__what = () => { const g = window.__FEVER_DEBUG__.game; return g.phase + ' ' + g.sim.flip.def.id + ' t=' + g.sim.flip.t.toFixed(1) + (g.post.tearing ? ' changing' : '') + ' loom ' + g.loom.label + ' heap ' + Math.round((performance.memory?.usedJSHeapSize ?? 0) / 1048576) + ' MB' + (window.__log ?? []).filter((e) => performance.now() - e[0] < 3200).map((e) => ' | ' + e[1] + ' ' + Math.round(performance.now() - e[0]) + ' ms ago').slice(-9).join(''); };${loop}`);
  await page.evaluate(() => {
    const g = window.__FEVER_DEBUG__.game;
    window.__log = [];
    const note = (what) => { window.__log.push([performance.now(), what]); if (window.__log.length > 60) window.__log.shift(); };
    const on = g.onEvent;
    g.onEvent = (e) => { on(e); note(e.type + (e.kind ?? e.name ?? e.id ?? '')); };
    const wrap = (o, k, n) => { const f = o[k].bind(o); o[k] = (...a) => { note(n); return f(...a); }; };
    wrap(g, 'glimpse', 'GLIMPSE');
    wrap(g, 'prepareNext', 'PREPARE');
    wrap(g, 'persist', 'SAVE');
    wrap(g, 'resize', 'RESIZE');
    const spawn = g.sim.spawn.bind(g.sim);
    g.sim.spawn = (k, ...a) => { if (k === 'memory' || k === 'door' || k === 'ramp') note('spawn ' + k); return spawn(k, ...a); };
  });
  await page.evaluate(() => { const d = window.__FEVER_DEBUG__; d.immortal(true); d.autopilot(true); });
  const end = Date.now() + minutes * 60000;
  let n = Number(process.argv.find((a) => a.startsWith('--from='))?.slice(7) ?? 1);
  const load = [];
  while (Date.now() < end) {
    await page.evaluate((n) => window.__FEVER_DEBUG__.night(n, 0), n);
    n = (n % 5) + 1;
    for (let i = 0; i < 12 && Date.now() < end; i++) {
      await sleep(5000);
      if (!alone) load.push(gpuLoad() ?? 0);
    }
  }
  clearInterval(beat);
  const game = await page.evaluate(() => window.__g);
  const tiny = alone ? [] : await small.evaluate(() => window.__g);
  const near = (list, at) => list.filter(([t]) => Math.abs(t - at) < 700).map(([, ms]) => `${ms} ms`).join(', ') || 'kept going';
  console.log(`${minutes} minutes, ${game.length} stops over 60 ms in the game, ${tiny.length} in the empty page, ${clock.length} over 90 ms in the clock`);
  for (const [t, ms, what] of game) console.log(`${new Date(t).toTimeString().slice(0, 8)}  ${ms} ms  ${what}\n     empty page: ${near(tiny, t)};  clock: ${near(clock, t)}`);
  for (const [t, ms] of tiny) if (!game.some(([u]) => Math.abs(u - t) < 700)) console.log(`${new Date(t).toTimeString().slice(0, 8)}  only the empty page stopped, ${ms} ms;  clock: ${near(clock, t)}`);
}, { limit: minutes * 60 + 60 });
if (errors.length) console.log(errors.slice(0, 3).join('\n'));
