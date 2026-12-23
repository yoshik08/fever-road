// Catches stalls in real play and says who did it: node tests/stall.mjs [night] [stop] [seconds] [--trace] [--rough] [--new]. Plays a night in real time and lists the slow frames.
// With --trace the browser's own recorder runs along (keep it under 30 s); it then lists for every slow frame what the page, the browser and the graphics process were doing at that moment.
import { readFileSync } from 'node:fs';
import { gpuLoad, session, sleep } from './harness.mjs';

const args = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const trace = process.argv.includes('--trace');
const [night, stop, secs] = [Number(args[0] ?? 1), Number(args[1] ?? 0), Number(args[2] ?? 48)];
const { errors } = await session(async (page, { browser }) => {
  const run = (fn, a) => page.evaluate(fn, a);
  await sleep(2500);
  await run(() => {
    const d = window.__FEVER_DEBUG__;
    d.immortal(true);
    d.autopilot(true);
    window.__gaps = [];
    const g = d.game;
    let last = performance.now();
    // Time standing still inside a dream, and how long each world took to be ready
    let still = 0;
    let t = -1;
    let id = '';
    let born = 0;
    window.__waits = [];
    window.__woven = [];
    const loop = () => {
      const now = performance.now();
      if (g.phase === 'drive' && g.falseWake <= 0 && g.hitstop <= 0 && !g.sim.awake) {
        if (g.sim.flip.t === t) still += now - last;
        else {
          if (still > 60) window.__waits.push(`${Math.round(still)} ms at the end of ${g.sim.flip.def.id} (t=${t.toFixed(1)}), waiting for ${g.next?.def.id ?? g.world.def.id}`);
          still = 0;
        }
        t = g.sim.flip.t;
      }
      if (g.next && g.next.def.id !== id) (id = g.next.def.id), (born = now);
      if (g.next?.ready && born) window.__woven.push(`${id} ${((now - born) / 1000).toFixed(1)} s`), (born = 0);
      const gap = now - last;
      if (gap > 24) {
        performance.mark(`GAP ${gap.toFixed(0)}`);
        window.__gaps.push({ gap: Math.round(gap), what: `${g.phase} ${g.sim.flip.def.id} t=${g.sim.flip.t.toFixed(2)}${g.post.tearing ? ' changing' : ''} loom ${g.loom.label}${window.__did ? `, ${Math.round(performance.now() - window.__didAt - gap)} ms after ${window.__did}` : ''}` });
      }
      last = now;
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  });
  if (trace) await browser.startTracing(page, { categories: ['-*', 'gpu', 'blink.user_timing', 'devtools.timeline', 'v8', 'disabled-by-default-v8.gc', 'storage'], path: 'test-shots/stall.json' });
  await run(([n, s]) => window.__FEVER_DEBUG__.night(n, s), [night, stop]);
  // Somebody real presses keys, hears things, crashes, falls, slips and hammers. Every thing that happens is noted, so a stall can be matched to it.
  if (process.argv.includes('--rough')) {
    await page.keyboard.press('ArrowLeft');
    await run(() => {
      const d = window.__FEVER_DEBUG__;
      const list = ['hurt', 'kicks', 'chain', 'bank', 'door', 'slip', 'heat', 'eye', 'fall', 'near', 'quest', 'shard', 'under'];
      let i = 0;
      window.__did = 'nothing yet';
      const at = () => performance.now();
      setInterval(() => {
        const g = d.sim;
        if (g.flip.plan.index < 1 || g.awake || d.game.phase !== 'drive') return;
        const what = list[i++ % list.length];
        const c = g.car;
        window.__did = what;
        window.__didAt = at();
        if (what === 'hurt') { d.immortal(false); g.lucidity = 3; c.invuln = 0; g.hurt(); g.events.push({ type: 'crash', kind: 'block', s: c.s, x: c.x, y: c.y, fatal: false }); d.immortal(true); }
        else if (what === 'kicks') for (let k = 0; k < 8; k++) setTimeout(() => g.kick(), k * 110);
        else if (what === 'chain') for (let k = 0; k < 14; k++) g.link(100);
        else if (what === 'bank') g.chainT = 0.01;
        else if (what === 'door') g.spawn('memory', c.s + 40, c.x);
        else if (what === 'slip') { g.powers.slip = true; c.charge = 2; g.events.push({ type: 'slip', side: 1 }); }
        else if (what === 'heat') g.heat(9);
        else if (what === 'eye') { g.lucidity = 1; }
        else if (what === 'fall') { g.lucidity = 3; g.fall(); }
        else if (what === 'near') g.events.push({ type: 'near', s: c.s, x: c.x, y: 1, side: 1, over: false });
        else if (what === 'quest') g.challengeAt = 0;
        else if (what === 'shard') g.spawn('shard', c.s + 40, c.x);
        else if (what === 'under') { d.immortal(false); g.mercy = 0; g.held = 0; g.lucidity = 1; c.invuln = 0; g.hurt(); setTimeout(() => d.immortal(true), 400); }
      }, 1300);
    });
  }
  let busy = 0;
  for (let i = 0; i < secs / 4; i++) {
    await sleep(4000);
    busy = Math.max(busy, gpuLoad() ?? 0);
  }
  const gaps = await run(() => window.__gaps);
  console.log(`worlds ready after: ${(await run(() => window.__woven)).join(', ')}`);
  const waits = await run(() => window.__waits);
  console.log(waits.length ? `TIME STOOD STILL: ${waits.join('; ')}` : 'time never stood still');
  if (!trace) {
    console.log(`night ${night} from dream ${stop + 1}, ${secs} s: ${gaps.length} frames over 24 ms (graphics card up to ${busy}% busy)`);
    for (const g of gaps) console.log(`  ${g.gap} ms: ${g.what}`);
    return;
  }
  await browser.stopTracing();
  const { traceEvents: ev } = JSON.parse(readFileSync('test-shots/stall.json', 'utf8'));
  const procs = new Map(ev.filter((e) => e.name === 'process_name').map((e) => [e.pid, e.args.name]));
  const threads = new Map(ev.filter((e) => e.name === 'thread_name').map((e) => [`${e.pid}:${e.tid}`, e.args.name]));
  const marks = ev.filter((e) => e.name.startsWith('GAP ') && e.cat.includes('blink.user_timing'));
  console.log(`night ${night} from dream ${stop + 1}, ${secs} s: ${marks.length} frames over 24 ms, worst ${Math.max(0, ...gaps.map((g) => g.gap))} ms (graphics card up to ${busy}% busy)`);
  const long = ev.filter((e) => e.ph === 'X' && e.dur > 6000);
  marks.forEach((m, i) => {
    const gap = Number(m.name.slice(4)) * 1000;
    if (gap < 30000) return;
    const [a, b] = [m.ts - gap, m.ts];
    const over = long.map((e) => ({ e, o: Math.min(b, e.ts + e.dur) - Math.max(a, e.ts) })).filter((x) => x.o > Math.min(gap * 0.25, 20000));
    const seen = new Set();
    const lines = over.sort((x, y) => y.o - x.o || y.e.dur - x.e.dur).map(({ e, o }) => `${(o / 1000).toFixed(0)} ms ${procs.get(e.pid) ?? '?'} / ${threads.get(`${e.pid}:${e.tid}`) ?? '?'}: ${e.name} ${JSON.stringify(e.args?.data?.functionName ?? e.args?.src_func ?? e.args?.data?.type ?? e.args?.task?.posted_from?.function_name ?? '').slice(0, 60)}`).filter((l) => !seen.has(l) && seen.add(l));
    console.log(`\n${gaps[i]?.gap} ms: ${gaps[i]?.what}\n   ${lines.slice(0, 12).join('\n   ') || 'nobody was busy for long: the machine itself was elsewhere'}`);
  });
}, { limit: secs + 60, query: process.argv.includes('--new') ? `debug=1&salt=${1 + (Date.now() % 900000)}` : 'debug=1', save: { memories: ['jelly'], seen: {} } });
if (errors.length) console.log(errors.slice(0, 3).join('\n'));
