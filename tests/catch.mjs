// Records the browser into a loop and stops the moment the picture has been still for a while: node tests/catch.mjs [least ms] [seconds] [--two]
import { session, sleep } from './harness.mjs';

const args = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const least = Number(args[0] ?? 300);
const secs = Number(args[1] ?? 90);
await session(async (page, { browser, context }) => {
  if (process.argv.includes('--two')) {
    const small = await context.newPage();
    await small.setContent('<canvas width=64 height=64></canvas>');
    await small.evaluate(() => { const gl = document.querySelector('canvas').getContext('webgl2'); const f = () => { gl.clearColor(Math.random(), 0, 0, 1); gl.clear(16384); requestAnimationFrame(f); }; f(); });
  }
  await sleep(2000);
  await page.evaluate((least) => {
    const g = window.__FEVER_DEBUG__.game;
    let last = performance.now();
    window.__beats = 0;
    let beats = 0;
    // Does the page itself still run while no picture comes?
    const t = new MessageChannel();
    t.port1.onmessage = () => { beats++; setTimeout(() => t.port2.postMessage(0), 1); };
    t.port2.postMessage(0);
    const f = () => {
      const n = performance.now();
      if (n - last > least && !window.__hit && window.__armed) {
        performance.mark('HIT');
        window.__hit = `${new Date().toTimeString().slice(0, 8)}.${String(new Date().getMilliseconds()).padStart(3, '0')} ${Math.round(n - last)} ms without a picture at ${g.phase} ${g.sim.flip.def.id} t=${g.sim.flip.t.toFixed(2)} loom ${g.loom.label}; the page itself ran ${beats} timers meanwhile`;
      }
      last = n;
      beats = 0;
      requestAnimationFrame(f);
    };
    f();
  }, least);
  const cdp = await browser.newBrowserCDPSession();
  await cdp.send('Tracing.start', { transferMode: 'ReturnAsStream', traceConfig: { recordMode: 'recordContinuously', traceBufferSizeInKb: 260000, includedCategories: ['gpu', 'viz', 'blink.user_timing', 'cc', 'toplevel', 'v8', 'disabled-by-default-v8.gc', 'renderer.scheduler', 'sequence_manager', 'blink', 'mojom', 'base'] } });
  await page.evaluate(() => { const d = window.__FEVER_DEBUG__; d.immortal(true); d.autopilot(true); window.__armed = false; d.night(1, 0); setTimeout(() => (window.__armed = true), 1500); });
  let hit = '';
  const end = Date.now() + secs * 1000;
  let n = 1;
  let turn = Date.now() + 40000;
  while (Date.now() < end && !hit) {
    await sleep(150);
    hit = (await page.evaluate(() => window.__hit)) ?? '';
    if (!hit && Date.now() > turn) {
      n = (n % 5) + 1;
      turn = Date.now() + 40000;
      await page.evaluate((n) => { window.__armed = false; window.__FEVER_DEBUG__.night(n, 0); setTimeout(() => (window.__armed = true), 1500); }, n);
    }
  }
  if (!hit) return console.log(`nothing over ${least} ms in ${secs} s`);
  console.log(hit);
  const done = new Promise((r) => cdp.once('Tracing.tracingComplete', r));
  await cdp.send('Tracing.end');
  const { stream } = await done;
  let text = '';
  for (;;) {
    const { data, eof } = await cdp.send('IO.read', { handle: stream, size: 8 << 20 });
    text += data;
    if (eof) break;
  }
  const ev = JSON.parse(text).traceEvents;
  const procs = new Map(ev.filter((e) => e.name === 'process_name').map((e) => [e.pid, e.args.name]));
  const threads = new Map(ev.filter((e) => e.name === 'thread_name').map((e) => [`${e.pid}:${e.tid}`, e.args.name]));
  const mark = ev.find((e) => e.name === 'HIT');
  if (!mark) return console.log('no mark in the recording');
  const gap = Number(hit.match(/(\d+) ms without/)[1]) * 1000;
  const [a, b] = [mark.ts - gap, mark.ts];
  const name = (e) => `${procs.get(e.pid) ?? e.pid}/${threads.get(`${e.pid}:${e.tid}`) ?? e.tid}`;
  const long = ev.filter((e) => e.ph === 'X' && e.dur > 15000 && e.ts < b && e.ts + e.dur > a).sort((x, y) => x.ts - y.ts);
  console.log('long tasks in that time:');
  for (const e of long.slice(0, 40)) console.log(`  +${((e.ts - a) / 1000).toFixed(0)} ms, ${(e.dur / 1000).toFixed(0)} ms  ${name(e)}  ${e.name}  ${JSON.stringify(e.args?.src_func ?? e.args?.task ?? e.args ?? '').slice(0, 90)}`);
  // The renderer's main thread, step by step, and who else was awake
  const main = ev.filter((e) => /CrRendererMain/.test(name(e)) && e.ts > a - 30000 && e.ts < b + 3000 && ['X', 'I', 'B', 'E', 'b', 'e'].includes(e.ph)).sort((x, y) => x.ts - y.ts);
  let prev = a - 30000;
  const holes = [];
  for (const e of main) {
    if (e.ts - prev > 25000) holes.push([prev, e.ts]);
    prev = Math.max(prev, e.ts + (e.dur ?? 0));
  }
  console.log(`holes in the page's main thread: ${holes.map(([x, y]) => `+${((x - a) / 1000).toFixed(0)} to +${((y - a) / 1000).toFixed(0)} ms`).join(', ') || 'none'}`);
  if (holes[0]) {
    const [x, y] = holes.sort((p, q) => q[1] - q[0] - (p[1] - p[0]))[0];
    const show = (e) => console.log(`    ${((e.ts - a) / 1000).toFixed(1).padStart(7)} ms ${((e.dur ?? 0) / 1000).toFixed(1).padStart(6)}  ${name(e)}  ${e.name}  ${JSON.stringify(e.args ?? '').slice(0, 130)}`);
    console.log('  just before the hole:');
    main.filter((e) => e.ts > x - 12000 && e.ts <= x).slice(-22).forEach(show);
    console.log('  first after it:');
    main.filter((e) => e.ts >= y - 1).slice(0, 10).forEach(show);
    console.log('  everybody else around its end:');
    ev.filter((e) => e.ts > y - 4000 && e.ts < y + 500 && !/CrRendererMain|Gamepad|VSync/.test(name(e)) && e.ph !== 'M').sort((p, q) => p.ts - q.ts).slice(-26).forEach(show);
    console.log('  and in the quiet itself, tasks over 1 ms:');
    ev.filter((e) => e.ts > x && e.ts < y - 4000 && (e.dur ?? 0) > 1000 && !/VSync/.test(name(e))).sort((p, q) => q.dur - p.dur).slice(0, 14).forEach(show);
  }
  const count = new Map();
  for (const e of ev) if (e.ts >= a && e.ts <= b && !/^thread|^process/.test(e.name)) { const k = `${name(e)}  ${e.name}`; count.set(k, (count.get(k) ?? 0) + 1); }
  console.log('what did happen, most often:');
  for (const [k, v] of [...count].sort((x, y) => y[1] - x[1]).slice(0, 26)) console.log(`  ${v}x ${k}`);
}, { limit: secs + 60 });
