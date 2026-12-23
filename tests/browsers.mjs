// The same first five minutes in a real Firefox and in Safari's engine: node tests/browsers.mjs [firefox] [webkit]
// Firefox is the one installed on this PC, driven by Puppeteer (FEVER_PUPPETEER may name the folder it is in). Both run without a window.
import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { root, shotDir, sleep } from './harness.mjs';
import { sheet } from './sheet.mjs';

const names_ = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const want = names_.length ? names_ : ['firefox', 'webkit'];
/** `--steps`: what the start is busy with, and which calls to the graphics card it waits for. */
const steps = process.argv.includes('--steps');
const spy = () => {
  window.__steps = [];
  let last = '';
  let at = 0;
  const gl = WebGL2RenderingContext.prototype;
  for (const n of ['linkProgram', 'compileShader', 'shaderSource', 'getProgramParameter', 'getShaderParameter', 'getProgramInfoLog', 'getActiveUniform', 'getUniformLocation', 'getActiveAttrib', 'drawElements', 'drawArrays', 'drawElementsInstanced', 'texImage2D', 'texSubImage2D', 'texStorage2D', 'renderbufferStorageMultisample', 'bufferData', 'checkFramebufferStatus', 'getParameter', 'getError', 'clear', 'getExtension', 'getContextAttributes', 'getShaderPrecisionFormat', 'getInternalformatParameter']) {
    const old = gl[n];
    if (old) gl[n] = function (...a) { const t = performance.now(); const r = old.apply(this, a); const d = performance.now() - t; if (d > 60) window.__steps.push([Math.round(t), `${n}(${typeof a[1] === 'number' ? a[1] : ''}) waited ${Math.round(d)} ms`]); return r; };
  }
  setInterval(() => {
    const g = window.__FEVER_DEBUG__?.game;
    const now = performance.now();
    const what = g ? `${g.loom ? g.loom.label.replace(/\d+$/, '') : '-'}, ${window.__FEVER_DEBUG__.shaders.length} shaders, screen ${document.body.dataset.screen}` : 'script';
    if (what !== last) window.__steps.push([Math.round(now), what]);
    last = what;
    if (at && now - at > 250) window.__steps.push([Math.round(at), `(stood still ${Math.round(now - at)} ms)`]);
    at = now;
  }, 10);
};
let bad = 0;
const names = [];
const say = (ok, text) => { if (!ok) bad++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${text}`); };
const { preview } = await import('vite');
const server = await preview({ root, logLevel: 'error', preview: { open: false, port: 0, host: '127.0.0.1' } });
const url = `${server.resolvedUrls.local[0]}?debug=1`;

const openers = {
  async firefox() {
    const exe = 'C:/Program Files/Mozilla Firefox/firefox.exe';
    const lib = process.env.FEVER_PUPPETEER ?? 'C:/vibecoded/mcq-lens/node_modules';
    const from = createRequire(`${lib}/any.js`);
    const entry = ['puppeteer-core', 'puppeteer'].map((n) => { try { return from.resolve(n); } catch { return null; } }).find(Boolean);
    if (!existsSync(exe) || !entry) throw new Error('no Firefox or no Puppeteer here');
    const lib2 = await import(pathToFileURL(entry).href);
    const puppeteer = lib2.default?.launch ? lib2.default : (lib2.default?.default ?? lib2);
    const b = await puppeteer.launch({ browser: 'firefox', executablePath: exe, headless: true, extraPrefsFirefox: { 'media.volume_scale': '0.0' } });
    const page = await b.newPage();
    if (steps) await page.evaluateOnNewDocument(spy);
    await page.setViewport({ width: 1280, height: 720 });
    return { page, close: () => b.close(), go: () => page.goto(url), wait: (fn, ms) => page.waitForFunction(fn, { timeout: ms }) };
  },
  async webkit() {
    const { webkit } = await import('playwright');
    const { readdirSync } = await import('node:fs');
    const store = `${process.env.LOCALAPPDATA}/ms-playwright`;
    const dir = readdirSync(store).find((n) => n.startsWith('webkit-'));
    if (!dir) throw new Error('no WebKit here');
    const b = await webkit.launch({ headless: true, executablePath: `${store}/${dir}/Playwright.exe` });
    const page = await (await b.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
    return { page, close: () => b.close(), go: () => page.goto(url), wait: (fn, ms) => page.waitForFunction(fn, null, { timeout: ms }) };
  },
};

try {
  for (const name of want) {
    let w;
    const said = [];
    const guard = setTimeout(() => { console.log(`${name}: over 100 s, closing`); void w?.close(); }, 100000);
    try {
      w = await openers[name]();
      const { page, wait } = w;
      page.on('console', (m) => said.push(`${m.type()}: ${m.text().slice(0, 260)}`));
      page.on('pageerror', (e) => said.push(`pageerror: ${String(e.message).slice(0, 260)}`));
      const snap = async (n) => { const f = `browser-${name}-${n}`; await page.screenshot({ path: `${shotDir}${f}.jpg`, type: 'jpeg', quality: 86 }); names.push({ file: f, label: `${name}: ${n}` }); };
      const click = (sel) => page.evaluate((sel) => document.querySelector(sel).click(), sel);
      const t0 = Date.now();
      const s = () => ((Date.now() - t0) / 1000).toFixed(1);
      await w.go();
      await wait(() => document.querySelector('.notice-card'), 15000);
      say(true, `${name}: the question after ${s()} s`);
      await click('.notice-card .choice button:last-child');
      await sleep(400);
      await snap('menu-early');
      await wait(() => window.__FEVER_DEBUG__?.game.phase !== 'boot', 60000);
      say(true, `${name}: the bedroom after ${s()} s, drawn by ${await page.evaluate(() => window.__FEVER_DEBUG__.renderer())}`);
      if (steps) for (const [at, what] of (await page.evaluate(() => window.__steps)).slice(0, 60)) console.log(`  ${String(at).padStart(6)}  ${what}`);
      const slow = await page.evaluate(() => window.__FEVER_DEBUG__.shaders.filter((x) => /first/.test(x[0])).sort((a, b) => b[3] - a[3]));
      console.log(`     ${name}: first draws ${(slow.reduce((a, x) => a + x[3], 0) / 1000).toFixed(1)} s: ${slow.slice(0, 16).map((x) => `${x[2] || x[0] + x[1]} ${x[3]}`).join(', ')}`);
      await sleep(1200);
      await snap('menu');
      await click('.layer.title .menu button');
      await wait(() => window.__FEVER_DEBUG__.game.cinema && window.__FEVER_DEBUG__.game.cinema.t > 5, 60000);
      await snap('opening');
      await page.evaluate(() => { const d = window.__FEVER_DEBUG__; d.immortal(true); d.autopilot(true); d.night(1, 0); });
      await wait(() => window.__FEVER_DEBUG__.ready && window.__FEVER_DEBUG__.game.phase === 'drive', 60000);
      for (const id of ['cereal', 'magiceye', 'theatre']) {
        await page.evaluate((id) => window.__FEVER_DEBUG__.flip(id, [], { cut: true }), id);
        await sleep(2300);
        await snap(id);
      }
      const fps = await page.evaluate(() => window.__FEVER_DEBUG__.game.stats.fps);
      const timer = await page.evaluate(() => window.__FEVER_DEBUG__.game.gauge.samples);
      console.log(`     ${name}: ${fps.toFixed(0)} pictures a second in the last dream, card timer ${timer ? 'works' : 'missing, falls back to frame times'}`);
      const sound = await page.evaluate(() => { try { return JSON.stringify(window.__FEVER_DEBUG__.audio()); } catch (e) { return String(e); } });
      console.log(`     ${name}: sound ${sound.slice(0, 140)}`);
      const wrong = said.filter((l) => /^(error|pageerror)/.test(l));
      say(wrong.length === 0, `${name}: no errors${wrong.length ? `\n       ${[...new Set(wrong)].slice(0, 4).join('\n       ')}` : ''}`);
      const warned = [...new Set(said.filter((l) => /^warn/.test(l)))];
      if (warned.length) console.log(`     ${name} warns: ${warned.slice(0, 3).join(' | ')}`);
    } catch (e) {
      say(false, `${name}: ${String(e.message ?? e).split('\n')[0].slice(0, 300)}\n       ${[...new Set(said)].slice(0, 5).join('\n       ')}`);
    } finally {
      clearTimeout(guard);
      await w?.close().catch(() => {});
    }
  }
} finally {
  server.httpServer.closeAllConnections?.();
  await server.close();
}
if (names.length) await sheet('browsers', 3, names, 640);
process.exitCode ||= bad ? 1 : 0;
