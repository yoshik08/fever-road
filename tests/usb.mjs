// A tab in the Chrome of a real Android phone on the cable, for tests: `await onPhone(async (page) => { ... })`.
// Only with the owner's word for it. The phone is somebody's own: it gets one tab at a time, its media volume goes to 0 and comes back, the tab is closed
// again, and nothing else is touched. No settings, no other app, no look at other tabs, no screenshots of the screen (only of our own page), and above all
// nothing about the network, because the PC may be online through this very phone. As soon as the owner does something with it, we are gone.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { root, shotDir, sleep } from './harness.mjs';

const PORT = 4817;
const EYE = 9347;
const place = join(tmpdir(), 'fever-road-slots');
const lock = join(place, 'phone');
const kept = join(place, 'phone-volume');
export const adb = (...a) => String(execFileSync('adb', a, { windowsHide: true, timeout: 20000 })).trim();
export const sh = (c) => adb('shell', c);
export const heat = () => Number(/temperature: (\d+)/.exec(sh('dumpsys battery'))?.[1] ?? 0) / 10;
const loud = () => /volume is (\d+)/.exec(sh('cmd media_session volume --stream 3 --get'))?.[1];
const front = () => /mCurrentFocus=.*?(\S+)\/\S+\}/.exec(sh('dumpsys window | grep mCurrentFocus'))?.[1] ?? '';

async function reserve() {
  mkdirSync(place, { recursive: true });
  for (let told = false; ; told = true) {
    try {
      writeFileSync(lock, String(process.pid), { flag: 'wx' });
      return;
    } catch { /* somebody else has it */ }
    try {
      process.kill(Number(readFileSync(lock, 'utf8')), 0);
    } catch {
      rmSync(lock, { force: true });
      continue;
    }
    if (!told) console.log('(waiting for the phone)');
    await sleep(2000);
  }
}

/** `fn` gets { run, cdp, until, picture, heat, on }. `run(fn, arg)` runs a function in the page as if somebody had just touched it. */
export async function onPhone(fn, { dir = 'dist', query = 'debug=1', save = {}, limit = 240, hot = 42 } = {}) {
  const { preview } = await import('vite');
  await reserve();
  let ws;
  let target;
  let server;
  let volume;
  let tidied = false;
  let taken = false;
  let watch;
  /** Where the owner was when we came. */
  let came = '';
  const http = async (path) => (await fetch(`http://127.0.0.1:${EYE}${path}`)).text();
  /** Whatever happens, the phone is left as it was found. */
  const tidy = async () => {
    if (tidied) return;
    tidied = true;
    clearInterval(watch);
    try {
      if (volume !== undefined) {
        // Somebody may have turned it up meanwhile, and then it is theirs.
        if (loud() === '0') sh(`cmd media_session volume --stream 3 --set ${volume}`);
        rmSync(kept, { force: true });
      }
      if (target) await http(`/json/close/${target.id}`).catch(() => {});
      ws?.close();
      // Back to the home screen only if we came from there and nobody has touched the phone since.
      if (!taken && target && /launcher/.test(came) && front() === 'com.android.chrome') sh('input keyevent 3');
    } catch (e) {
      console.log(`The phone may not be as it was: ${e.message}`);
    } finally {
      for (const a of [['forward', '--remove', `tcp:${EYE}`], ['reverse', '--remove', `tcp:${PORT}`]]) try { adb(...a); } catch { /* gone already */ }
      await server?.close();
      rmSync(lock, { force: true });
    }
  };
  // The last resort, when even tidying up is cut short: nobody may be left listening in on the owner's Chrome.
  process.on('exit', () => { if (!tidied) try { adb('forward', '--remove', `tcp:${EYE}`); } catch { /* gone already */ } });
  for (const s of ['SIGINT', 'SIGTERM', 'SIGHUP', 'SIGBREAK']) process.on(s, () => void tidy().then(() => process.exit(1)));
  const guard = setTimeout(() => { console.log(`TIMEOUT after ${limit} s`); void tidy().then(() => process.exit(1)); }, limit * 1000);
  const errors = [];
  try {
    if (!/\tdevice\b/.test(adb('devices'))) throw new Error('no phone on the cable');
    if (!/mWakefulness=Awake/.test(sh('dumpsys power | grep mWakefulness='))) throw new Error('The phone is asleep. Do not wake it; go on with something else.');
    if (/isKeyguardShowing=true/.test(sh('dumpsys window | grep isKeyguardShowing'))) throw new Error('The phone is locked. Go on with something else.');
    came = front();
    if (!/launcher|chrome/.test(came)) throw new Error('The owner is using the phone. Go on with something else.');
    if (heat() > hot - 1) throw new Error(`The phone has ${heat()} °C. Let it cool down.`);
    // Nobody's music is silenced, and nobody is hung up on.
    if (/state=PlaybackState \{state=(PLAYING|3)\b/.test(sh('dumpsys media_session')) || /mCallState=[12]/.test(sh('dumpsys telephony.registry'))) throw new Error('The phone is playing something or in a call. Go on with something else.');
    // Somebody may have died before the volume was back.
    volume = existsSync(kept) ? readFileSync(kept, 'utf8') : loud();
    if (volume !== undefined) writeFileSync(kept, volume);
    sh('cmd media_session volume --stream 3 --set 0');
    server = await preview({ root, logLevel: 'error', build: { outDir: dir }, preview: { open: false, port: PORT, strictPort: true, host: '127.0.0.1' } });
    adb('reverse', `tcp:${PORT}`, `tcp:${PORT}`);
    adb('forward', `tcp:${EYE}`, 'localabstract:chrome_devtools_remote');
    // Chrome on a phone opens no tab for a stranger, but it does for a link. Only our own tab is ever looked at.
    const mark = `icon.svg#${Date.now()}`;
    sh(`am start -a android.intent.action.VIEW -d 'http://localhost:${PORT}/${mark}' com.android.chrome`);
    for (let k = 0; k < 40 && !target; k++) {
      await sleep(300);
      target = JSON.parse(await http('/json/list').catch(() => '[]')).find((t) => t.url.endsWith(mark));
    }
    if (!target) throw new Error('Chrome did not open the tab');
    ws = new WebSocket(`ws://127.0.0.1:${EYE}/devtools/page/${target.id}`);
    await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = () => no(new Error('no line to the tab')); });
    let id = 0;
    const open = new Map();
    const ears = new Map();
    ws.onmessage = (m) => {
      const d = JSON.parse(m.data);
      if (d.id) { open.get(d.id)?.(d); open.delete(d.id); return; }
      if (d.method === 'Runtime.exceptionThrown') errors.push(d.params.exceptionDetails.exception?.description ?? d.params.exceptionDetails.text);
      else if (d.method === 'Runtime.consoleAPICalled' && d.params.type === 'error') errors.push(d.params.args.map((a) => a.value ?? a.description).join(' '));
      ears.get(d.method)?.(d.params);
    };
    ws.onclose = () => { for (const f of open.values()) f({ error: { message: 'the tab is gone' } }); open.clear(); };
    const cdp = (method, params = {}) => new Promise((ok, no) => {
      const n = ++id;
      open.set(n, (d) => (d.error ? no(new Error(`${method}: ${d.error.message}`)) : ok(d.result)));
      ws.send(JSON.stringify({ id: n, method, params }));
    });
    const run = async (f, a) => {
      const r = await cdp('Runtime.evaluate', { expression: `(${f})(${JSON.stringify(a ?? null)})`, awaitPromise: true, returnByValue: true, userGesture: true });
      if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
      return r.result.value;
    };
    const until = async (f, a, ms = 60000) => {
      for (const t = Date.now(); Date.now() - t < ms; await sleep(200)) {
        try { const v = await run(f, a); if (v) return v; } catch (e) { if (/tab is gone/.test(e.message)) throw e; }
      }
      throw new Error(`waited too long for ${f}`);
    };
    const picture = async (name) => writeFileSync(`${shotDir}${name}.jpg`, Buffer.from((await cdp('Page.captureScreenshot', { format: 'jpeg', quality: 90 })).data, 'base64'));
    let beat = 0;
    watch = setInterval(() => {
      try {
        if (front() !== 'com.android.chrome') { taken = true; console.log('THE OWNER HAS TAKEN THE PHONE. Leaving it alone.'); void tidy().then(() => process.exit(1)); }
        else if (++beat % 5 === 0 && heat() >= hot) { console.log(`The phone has ${heat()} °C. Stopping.`); void tidy().then(() => process.exit(1)); }
      } catch { /* the cable */ }
    }, 3000);
    await cdp('Page.enable');
    await cdp('Runtime.enable');
    const full = { version: 4, opened: true, noticed: true, taught: true, ...save, settings: { quality: 'auto', ...(save.settings ?? {}) } };
    await cdp('Page.addScriptToEvaluateOnNewDocument', { source: `if (location.port === '${PORT}' && !sessionStorage.kept) { sessionStorage.kept = 1; localStorage.setItem('fever-road', ${JSON.stringify(JSON.stringify(full))}); }` });
    await cdp('Page.navigate', { url: `http://localhost:${PORT}/?${query}` });
    if (query.includes('debug=1')) await until(() => window.__FEVER_DEBUG__?.ready === true, null, 90000);
    // Full screen and sideways, as after the first touch.
    await run(async () => { await document.documentElement.requestFullscreen({ navigationUI: 'hide' }).catch(() => {}); await screen.orientation.lock('landscape').catch(() => {}); });
    await sleep(1200);
    await fn({ run, cdp, until, picture, heat, on: (method, f) => ears.set(method, f) });
  } finally {
    clearTimeout(guard);
    await tidy();
  }
  if (errors.length) console.log(`ERRORS\n${errors.slice(0, 5).join('\n---\n').slice(0, 2500)}`);
  return { errors };
}
