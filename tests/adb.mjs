// The game on a real Android phone over USB, in one tab of its Chrome: node tests/adb.mjs [night] [seconds] [--burst=1] [--dir=...]
// Only with the owner's word for it. It opens a tab, sets the media volume to 0 and puts it back, closes the tab again, and touches nothing else:
// no settings, and above all nothing about the network, because the PC may be online through this very phone.
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { root, shotDir, sleep } from './harness.mjs';

const args = process.argv.slice(2);
const opt = Object.fromEntries(args.filter((a) => a.startsWith('--')).map((a) => a.slice(2).split('=')));
const [night = 1, secs = 60] = args.filter((a) => !a.startsWith('--')).map(Number);
const adb = (...a) => String(execFileSync('adb', a, { windowsHide: true, timeout: 20000 })).trim();
const sh = (c) => adb('shell', c);
const heat = () => Number(/temperature: (\d+)/.exec(sh('dumpsys battery'))?.[1] ?? 0) / 10;

const { preview } = await import('vite');
const server = await preview({ root, logLevel: 'error', build: { outDir: opt.dir ?? 'dist' }, preview: { open: false, port: 4817, strictPort: true, host: '127.0.0.1' } });
const volume = /volume is (\d+)/.exec(sh('cmd media_session volume --stream 3 --get'))?.[1];
let ws;
let target;
/** Whatever happens, the phone is left as it was found. */
let tidied = false;
const tidy = async () => {
  if (tidied) return;
  tidied = true;
  if (volume) sh(`cmd media_session volume --stream 3 --set ${volume}`);
  if (target) await http(`/json/close/${target.id}`).catch(() => {});
  ws?.close();
  for (const a of [['forward', '--remove', 'tcp:9347'], ['reverse', '--remove', 'tcp:4817']]) try { adb(...a); } catch { /* gone already */ }
  await server.close();
  console.log(`tab closed, volume back to ${/volume is (\d+)/.exec(sh('cmd media_session volume --stream 3 --get'))?.[1]}`);
};
for (const s of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(s, () => void tidy().then(() => process.exit(1)));
setTimeout(() => { console.log('TIME IS UP'); void tidy().then(() => process.exit(1)); }, Number(opt.limit ?? 200) * 1000).unref();
const http = async (path, method = 'GET') => (await fetch(`http://127.0.0.1:9347${path}`, { method })).text();
try {
  sh('cmd media_session volume --stream 3 --set 0');
  adb('reverse', 'tcp:4817', 'tcp:4817');
  adb('forward', 'tcp:9347', 'localabstract:chrome_devtools_remote');
  // Chrome on a phone opens no tab for a stranger, but it does for a link.
  const mark = `icon.svg#${Date.now()}`;
  sh(`am start -a android.intent.action.VIEW -d 'http://localhost:4817/${mark}' com.android.chrome`);
  for (let k = 0; k < 40 && !target; k++) {
    await sleep(300);
    target = JSON.parse(await http('/json/list').catch(() => '[]')).find((t) => t.url.endsWith(mark));
  }
  if (!target) throw new Error('Chrome did not open the tab');
  ws = new WebSocket(target.webSocketDebuggerUrl.replace(/localhost|127\.0\.0\.1:\d+/, '127.0.0.1:9347'));
  await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = no; });
  let id = 0;
  const open = new Map();
  const said = [];
  ws.onmessage = (m) => {
    const d = JSON.parse(m.data);
    if (d.id) { open.get(d.id)?.(d); open.delete(d.id); }
    else if (d.method === 'Runtime.exceptionThrown') said.push(d.params.exceptionDetails.exception?.description ?? d.params.exceptionDetails.text);
    else if (d.method === 'Runtime.consoleAPICalled' && d.params.type === 'error') said.push(d.params.args.map((a) => a.value ?? a.description).join(' '));
  };
  const cdp = (method, params = {}) => new Promise((ok, no) => {
    const n = ++id;
    open.set(n, (d) => (d.error ? no(new Error(`${method}: ${d.error.message}`)) : ok(d.result)));
    ws.send(JSON.stringify({ id: n, method, params }));
  });
  const run = async (fn, a) => {
    const r = await cdp('Runtime.evaluate', { expression: `(${fn})(${JSON.stringify(a ?? null)})`, awaitPromise: true, returnByValue: true, userGesture: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
    return r.result.value;
  };
  const picture = async (name) => writeFileSync(`${shotDir}${name}.jpg`, Buffer.from((await cdp('Page.captureScreenshot', { format: 'jpeg', quality: 90 })).data, 'base64'));
  await cdp('Page.enable');
  await cdp('Runtime.enable');
  await cdp('Page.addScriptToEvaluateOnNewDocument', { source: `localStorage.setItem('fever-road', JSON.stringify({version:4,opened:true,noticed:true,taught:true,settings:${opt.settings ?? "{quality:'auto'}"}}));` });
  await cdp('Page.navigate', { url: `http://localhost:4817/?debug=1&salt=${opt.salt ?? (Date.now() % 900000) + 1000}` });
  const until = async (fn, a, ms = 60000) => { const t = Date.now(); while (Date.now() - t < ms) { try { const v = await run(fn, a); if (v) return v; } catch { /* the page is still loading */ } await sleep(200); } throw new Error(`waited too long for ${fn}`); };
  console.log(`phone ${sh('getprop ro.product.model')}, ${heat()} °C`);
  const ready = await until(() => window.__FEVER_DEBUG__?.ready === true && Math.round(performance.now()));
  console.log(`first road and bedroom stand after ${ready} ms`);
  await run(async () => { await document.documentElement.requestFullscreen({ navigationUI: 'hide' }).catch(() => {}); await screen.orientation.lock('landscape').catch(() => {}); });
  await sleep(1500);
  console.log(await run(() => { const g = window.__FEVER_DEBUG__.game; const s = g.drawingSize; return `${g.rendererName}\n${innerWidth}x${innerHeight} at ${devicePixelRatio}, drawn at ${s.x}x${s.y}, ${g.quality.id}, scale ${g.renderScale}`; }));
  await run((n) => {
    const d = window.__FEVER_DEBUG__;
    d.immortal(true);
    d.autopilot(true);
    window.__t0 = performance.now();
    window.__gaps = [];
    let last = 0;
    const f = (t) => { if (last) window.__gaps.push([t - window.__t0, t - last]); last = t; requestAnimationFrame(f); };
    requestAnimationFrame(f);
    d.night(n);
  }, night);
  const wait = await until(() => window.__FEVER_DEBUG__.game.phase === 'drive' && !window.__FEVER_DEBUG__.game.waiting && Math.round(performance.now() - window.__t0));
  console.log(`night ${night} begins ${wait} ms after it was chosen`);
  await sleep(secs * 1000);
  const r = await run((wait) => {
    const l = window.__gaps.filter(([t]) => t > wait + 1200).map(([, d]) => d);
    const over = (ms) => l.filter((d) => d > ms).length;
    const s = [...l].sort((a, b) => a - b);
    const d = window.__FEVER_DEBUG__;
    return `${l.length} frames, middle ${s[s.length >> 1].toFixed(1)} ms, 99% ${s[Math.floor(s.length * 0.99)].toFixed(1)} ms, worst ${s.at(-1).toFixed(0)} ms; over 20: ${over(20)}, over 34: ${over(34)}, over 60: ${over(60)}, over 100: ${over(100)}; dream ${d.sim.flip.plan.index}, heap ${Math.round((performance.memory?.usedJSHeapSize ?? 0) / 1048576)} MB, ${d.info().memory.textures} textures, scale ${d.game.renderScale.toFixed(2)}`;
  }, wait);
  console.log(r);
  await picture(`adb-night${night}`);
  console.log(sh('dumpsys meminfo com.android.chrome').split('\n').filter((l) => /TOTAL PSS|Graphics:|GL mtrack|EGL mtrack|Native Heap:/.test(l)).slice(0, 5).map((l) => l.trim()).join('\n'));
  console.log(`${heat()} °C`);
  if (opt.burst) {
    // Frames back to back, the last one waited for: what a picture really costs, whatever the screen's own pace is.
    const cost = (a) => run(async ({ id, scale, ratio }) => {
      const d = window.__FEVER_DEBUG__;
      const g = d.game;
      const gl = g.renderer.getContext();
      if (id && g.sim.flip.def.id !== id) { g.losing = false; d.start('BURST:9'); await d.flip(id, [], { cut: true }); d.skip(4); await new Promise((r) => setTimeout(r, 1500)); }
      g.losing = true;
      g.renderScale = scale ?? 1;
      g.quality = { ...g.quality, pixelRatio: ratio ?? 0.72 };
      g.resize();
      const px = new Uint8Array(4);
      const seen = [];
      for (let k = 0; k < 4; k++) {
        const t = performance.now();
        for (let i = 0; i < 16; i++) g.tick(1 / 60);
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
        seen.push((performance.now() - t) / 16);
        await new Promise((r) => setTimeout(r, 60));
      }
      const s = g.drawingSize;
      return `${(id ?? '').padEnd(9)} ${s.x}x${s.y} ${seen.map((v) => v.toFixed(1)).join(' ')} ms`;
    }, a);
    for (const id of (opt.dreams ?? 'home,iris,storm,theatre,drowned').split(',')) for (const ratio of [0.36, 0.72, 1]) console.log(await cost({ id: id === 'home' ? null : id, ratio }));
    console.log(`${heat()} °C`);
  }
  if (said.length) console.log(`ERRORS\n${said.slice(0, 5).join('\n---\n').slice(0, 2500)}`);
} finally {
  await tidy();
}
process.exit();
