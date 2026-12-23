// What a new player waits for: node tests/boot.mjs [--back] (somebody who has been here before) [--slow] (four times slower processor) [--warm] (shaders already known to the driver)
import { session, sleep, shotDir } from './harness.mjs';
import { sheet } from './sheet.mjs';

const slow = process.argv.includes('--slow');
const warm = process.argv.includes('--warm');
const tag = `boot${slow ? '-slow' : ''}${warm ? '-warm' : ''}${process.argv.includes('--back') ? '-back' : ''}`;
const back = process.argv.includes('--back');
const names = [];
await session(async (page, { context }) => {
  // The page the harness opened has already done everything once. A fresh one, with shaders the driver has never seen.
  const url = page.url().split('?')[0];
  await page.close();
  const p = await context.newPage();
  const cdp = await context.newCDPSession(p);
  if (slow) await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  await p.addInitScript((back) => {
    if (!back) localStorage.removeItem('fever-road');
    window.__t = { gaps: [] };
    let last = performance.now();
    const f = () => {
      const n = performance.now();
      if (n - last > 100) window.__t.gaps.push([Math.round(last), Math.round(n - last)]);
      last = n;
      const g = window.__FEVER_DEBUG__?.game;
      if (g && !window.__t.ready && g.phase !== 'boot') window.__t.ready = Math.round(n);
      if (document.querySelector('.layer.notice p') && !window.__t.text) window.__t.text = Math.round(n);
      if (g?.home?.ready && !window.__t.road) window.__t.road = Math.round(n);
      requestAnimationFrame(f);
    };
    requestAnimationFrame(f);
  }, back);
  const t0 = Date.now();
  void p.goto(`${url}?debug=1${warm ? '' : `&salt=${Date.now() % 1e6}`}`).catch(() => {});
  for (const at of [250, 700, 1400, 2500, 4500, 7000]) {
    const wait = at - (Date.now() - t0);
    if (wait > 0) await sleep(wait);
    const n = `${tag}-${at}`;
    try {
      await p.screenshot({ path: `${shotDir}${n}.jpg`, type: 'jpeg', quality: 80, timeout: 9000 });
      names.push({ file: n, label: `${((Date.now() - t0) / 1000).toFixed(1)} s` });
    } catch {
      names.push({ file: n, label: `${at} ms: page too busy` });
    }
  }
  await p.waitForFunction(() => window.__t.road, null, { timeout: 60000 });
  const t = await p.evaluate(() => ({ ...window.__t, script: performance.getEntriesByType('resource').filter((r) => r.name.endsWith('.js')).map((r) => Math.round(r.responseEnd))[0], fcp: Math.round(performance.getEntriesByName('first-contentful-paint')[0]?.startTime ?? -1) }));
  console.log(`${tag}: script there ${t.script} ms, first thing painted ${t.fcp} ms, the question readable ${t.text} ms, bedroom ${t.ready} ms, first road ${t.road} ms`);
  console.log(`  standstills over 100 ms: ${t.gaps.map(([a, b]) => `${b} at ${a}`).join(', ') || 'none'}`);
}, { limit: 110, width: 1600, height: 900 });
await sheet(tag, 3, names, 560);
