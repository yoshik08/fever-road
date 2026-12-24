// Shared headless setup: production build, Vite preview, full Chromium in headless mode on the real GPU.
process.env.PLAYWRIGHT_BROWSERS_PATH ??= '0';
import { execFileSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { slot } from './slots.mjs';

export const root = fileURLToPath(new URL('..', import.meta.url));
export const shotDir = fileURLToPath(new URL('../test-shots/', import.meta.url));
mkdirSync(shotDir, { recursive: true });

/**
 * No graphics card, as in a cloud container: the processor draws. Everything works, only slowly, so pictures are smaller,
 * patience is longer, and no timing means anything. On by itself on Linux; `FEVER_SOFT=1` or `=0` decides by hand.
 */
export const soft = process.env.FEVER_SOFT ? process.env.FEVER_SOFT === '1' : process.platform === 'linux';
const PATIENCE = soft ? 6 : 1;
const ANGLE = soft ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'] : [`--use-angle=${process.platform === 'win32' ? 'd3d11' : process.platform === 'darwin' ? 'metal' : 'gl'}`];
const FLAGS = [
  '--enable-gpu', '--ignore-gpu-blocklist', '--use-gl=angle', ...ANGLE, '--mute-audio', '--disable-backgrounding-occluded-windows',
  '--disable-renderer-backgrounding', '--disable-background-timer-throttling',
];

/** `FEVER_ALONE=1`: like a phone, a browser that cannot translate shaders beside the game. Takes another way through the code: a night is prepared beforehand. */
export const alone = process.env.FEVER_ALONE === '1';
/** For tests that are about something else: nobody waits for the night to be prepared. */
export const hurried = `window.__patience = 0; (${noHelpText()})()`;
function noHelpText() { return String(noHelp); }
export function noHelp() {
  const p = WebGL2RenderingContext.prototype;
  const ext = p.getExtension;
  p.getExtension = function (n) { return /parallel_shader_compile/.test(n) ? null : ext.call(this, n); };
}

/** How busy the GPU is before the test starts. Another program on it makes every timing worthless. */
export function gpuLoad() {
  try {
    const out = execFileSync('nvidia-smi', ['--query-gpu=utilization.gpu', '--format=csv,noheader,nounits'], { windowsHide: true, timeout: 4000 });
    return Number(String(out).trim().split('\n')[0]);
  } catch {
    return null;
  }
}

/** Tests whose numbers are times. They get the machine to themselves, see `slots.mjs`. */
const TIMED = /(ab|boot|check|cost|freeze|hitch|jank|lead|moments|pace|parts|quality|shaders|soak|stall|start)\.mjs$/.test(process.argv[1] ?? '') || process.argv.some((a) => /^--(time|alone)=1$/.test(a));

/** Runs `fn(page, ctx)` and always closes browser and server. Resolves to the collected problems. */
export async function session(fn, { width = 1920, height = 1080, query = 'debug=1', save = {}, args = [], init, limit = 50, dir = 'dist', timed = TIMED } = {}) {
  // `timed: null`: a second browser of somebody who already has the place.
  const leave = timed === null ? () => {} : await slot(timed);
  if (soft) {
    const k = Math.min(1, 640 / Math.max(width, height));
    [width, height] = [Math.round(width * k), Math.round(height * k)];
    save = { ...save, settings: { ...(save.settings ?? {}), quality: 'low' }, autoQuality: 'low' };
  }
  const { chromium } = await import('playwright');
  const { preview } = await import('vite');
  const errors = [];
  const warnings = [];
  const load = gpuLoad();
  if (load !== null && load > 25) console.log(`NOTE: the GPU is already ${load}% busy with other programs, so timings are not comparable`);
  let server;
  let browser;
  // Watchdog: a stuck page must not hold a browser or a port.
  const guard = setTimeout(() => {
    console.log(`TIMEOUT after ${limit * PATIENCE} s\n${errors.slice(0, 4).join('\n---\n').slice(0, 3000)}`);
    process.exitCode = 1;
    void browser?.close();
  }, limit * PATIENCE * 1000);
  try {
    server = await preview({ root, logLevel: 'error', build: { outDir: dir }, preview: { open: false, port: 0, host: '127.0.0.1' } });
    const url = server.resolvedUrls.local[0];
    browser = await chromium.launch({ headless: true, channel: 'chromium', args: [...FLAGS, ...args] });
    const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1 });
    const page = await context.newPage();
    page.on('crash', () => errors.push('PAGE CRASHED'));
    page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
    page.on('console', (m) => {
      const text = m.text();
      if (m.type() === 'error') errors.push(text);
      else if (m.type() === 'warning') warnings.push(text);
    });
    await page.addInitScript(
      ({ save }) => {
        if (!localStorage.getItem('fever-road')) {
          localStorage.setItem('fever-road', JSON.stringify({ version: 4, opened: true, noticed: true, taught: true, autoQuality: 'high', ...save, settings: { quality: 'high', ...(save.settings ?? {}) } }));
        }
      },
      { save },
    );
    if (alone) await context.addInitScript(hurried);
    if (init) await page.addInitScript(init);
    await page.goto(`${url}?${query}`);
    if (query.includes('debug=1')) {
      let settled = false;
      // Fail fast: a boot error never recovers, so do not sit out the whole timeout.
      const ready = page.waitForFunction(() => window.__FEVER_DEBUG__?.ready === true, null, { timeout: 45000 * PATIENCE }).then(() => true, () => false);
      const broken = (async () => {
        while (errors.length === 0 && !settled) await sleep(100);
        if (settled) return true;
        await sleep(400);
        return false;
      })();
      const ok = await Promise.race([ready, broken]);
      settled = true;
      if (!ok) throw new Error(`game did not boot\n${errors.slice(0, 5).join('\n---\n').slice(0, 5000)}`);
    }
    const name = await page.evaluate(() => window.__FEVER_DEBUG__?.renderer());
    if (name) {
      console.log(`renderer: ${name}`);
      if (/swiftshader|software|basic render|llvmpipe/i.test(name)) console.log('WARNING: software renderer, FPS numbers mean nothing');
    }
    await fn(page, { url, errors, warnings, browser, context, renderer: name });
  } finally {
    clearTimeout(guard);
    const t0 = Date.now();
    await browser?.close();
    const t1 = Date.now();
    // Keep-alive sockets would otherwise hold the port open.
    server?.httpServer.closeAllConnections?.();
    await server?.close();
    leave();
    if (Date.now() - t0 > 3000) console.log(`slow shutdown: browser ${t1 - t0} ms, server ${Date.now() - t1} ms`);
  }
  return { errors, warnings };
}

export const pct = (list, p) => {
  const s = [...list].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.floor(s.length * p))] ?? 0;
};
export const avg = (list) => list.reduce((a, b) => a + b, 0) / Math.max(1, list.length);
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
/** Sharp enough to judge, small enough to open. */
export const shot = (page, name, quality = 88) => page.screenshot({ path: `${shotDir}${name}.jpg`, type: 'jpeg', quality });
