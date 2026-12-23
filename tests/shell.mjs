// Everything around the game that a stranger meets first: node tests/shell.mjs [--web] (the build for players, after `npm run build:web`)
import { alone, noHelp, session, shotDir, sleep } from './harness.mjs';
import { sheet } from './sheet.mjs';

const web = process.argv.includes('--web');
let bad = 0;
const names = [];
const say = (ok, text) => { if (!ok) bad++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${text}`); };
const snap = async (p, name, label) => { await p.screenshot({ path: `${shotDir}shell-${name}.jpg`, type: 'jpeg', quality: 86 }); names.push({ file: `shell-${name}`, label }); };

await session(async (page, { browser }) => {
  const url = page.url().split('?')[0];
  await page.close();
  /** A browser that has never been here. */
  const visit = async (init, options = {}) => {
    const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, ...options });
    if (alone) await context.addInitScript(noHelp);
    const p = await context.newPage();
    p.said = [];
    p.asked = [];
    p.on('console', (m) => p.said.push(`${m.type()}: ${m.text().slice(0, 200)}`));
    p.on('pageerror', (e) => p.said.push(`pageerror: ${e.message.slice(0, 200)}`));
    p.on('request', (r) => p.asked.push(r.url()));
    if (init) await p.addInitScript(init);
    await p.goto(`${url}?debug=1`);
    return p;
  };
  const wrong = (p) => p.said.filter((l) => /^(error|pageerror)/.test(l));

  // ---- as fast as a mouse can go
  let p = await visit();
  await p.click('.notice-card .choice button:last-child', { timeout: 8000 });
  const t0 = Date.now();
  await p.click('.layer.title .menu button', { timeout: 8000 });
  say(true, `the menu answers ${Date.now() - t0} ms after the question`);
  await sleep(300);
  await snap(p, 'quick', 'quick hands');
  const black = await p.evaluate(() => !document.querySelector('#boot').classList.contains('gone') || document.querySelector('.subs.on') !== null);
  say(black, 'while the opening is being built the eye is there, not a black page');
  const film = await p.waitForFunction(() => document.querySelector('.subs.on') && document.querySelector('#boot').classList.contains('gone'), null, { timeout: 45000 }).then(() => true, () => false);
  say(film, `the opening begins by itself, ${((Date.now() - t0) / 1000).toFixed(1)} s after the click`);
  await sleep(700);
  await snap(p, 'opening', 'the opening');
  await p.keyboard.press('Space');
  await sleep(350);
  await p.keyboard.press('Space');
  const drive = await p.waitForFunction(() => document.querySelector('.hud.on'), null, { timeout: 45000 }).then(() => true, () => false);
  say(drive, 'skipping it leads to the road');
  await sleep(1500);
  await snap(p, 'road', 'the road');
  say(wrong(p).length === 0, `no errors${wrong(p).length ? `: ${wrong(p)[0]}` : ''}`);
  const away = p.asked.filter((u) => !u.startsWith(url) && !u.startsWith('data:') && !u.startsWith('blob:'));
  say(away.length === 0, `nothing was asked of anybody else (${p.asked.length} requests, all here)${away.length ? `: ${away[0]}` : ''}`);
  await p.context().close();

  // ---- a browser that keeps nothing
  p = await visit(() => Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('no', 'SecurityError'); } }));
  await p.click('.notice-card .choice button:first-child', { timeout: 8000 });
  await p.waitForFunction(() => document.querySelector('#boot').classList.contains('gone'), null, { timeout: 45000 }).catch(() => {});
  say((await p.evaluate(() => document.body.dataset.screen)) === 'title' && wrong(p).length === 0, `blocked storage: the game runs, it only forgets${wrong(p).length ? `: ${wrong(p)[0]}` : ''}`);
  await snap(p, 'title', 'title');

  // ---- the small print, by keyboard
  await p.evaluate(() => [...document.querySelectorAll('.menu button')].at(-1).click());
  await sleep(200);
  await p.evaluate(() => [...document.querySelectorAll('.menu button')].find((b) => /Small print/.test(b.textContent)).click());
  await sleep(300);
  await snap(p, 'small-print', 'small print');
  say((await p.evaluate(() => document.querySelector('.about')?.textContent.includes('Nothing leaves this computer'))) === true, 'the small print opens');
  await p.keyboard.press('Escape');
  await sleep(150);
  say((await p.evaluate(() => document.body.dataset.screen)) === 'settings', 'Esc goes back one step');
  await snap(p, 'settings', 'settings');
  await p.context().close();

  // ---- forgetting
  p = await visit(() => { if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); localStorage.setItem('fever-road', JSON.stringify({ version: 4, noticed: true, opened: true, nights: 2 })); localStorage.setItem('fever-road-ghost', '1'); localStorage.setItem('other', 'mine'); } });
  await p.waitForSelector('.layer.title .menu button', { timeout: 8000 });
  const press = (text) => p.evaluate((text) => [...document.querySelectorAll('.menu button')].find((b) => b.textContent.includes(text)).click(), text);
  await press('Settings');
  await press('Small print');
  await press('Forget everything');
  say((await p.evaluate(() => JSON.parse(localStorage.getItem('fever-road')).nights)) === 2, 'one press forgets nothing');
  await Promise.all([p.waitForNavigation(), press('Really?')]);
  await p.waitForSelector('.notice-card', { timeout: 15000 });
  say((await p.evaluate(() => `${localStorage.getItem('fever-road-ghost')} ${localStorage.getItem('other')}`)) === 'null mine', 'the second forgets all of the game and nothing else');
  await p.context().close();

  // ---- no graphics at all
  p = await visit(() => { HTMLCanvasElement.prototype.getContext = () => null; });
  await sleep(700);
  say((await p.evaluate(() => /WebGL 2/.test(document.querySelector('.sorry')?.textContent ?? '') && !document.querySelector('#boot'))) === true, 'without WebGL 2 there is a sentence, not a blank page');
  await snap(p, 'no-webgl', 'no WebGL 2');
  await p.context().close();

  // ---- a computer set to less motion
  p = await visit(undefined, { reducedMotion: 'reduce' });
  await p.waitForSelector('.notice-card');
  say((await p.evaluate(() => document.activeElement?.textContent ?? '')).startsWith('Calm mode'), 'a system set to less motion has calm mode picked');
  await snap(p, 'notice', 'the question');

  if (web) {
    say((await p.evaluate(() => typeof window.__FEVER_DEBUG__)) === 'undefined', 'the players\' build has no debug door');
    await p.keyboard.press('F3');
    say((await p.evaluate(() => document.querySelector('.debug:not([hidden])'))) === null, 'and no overlay');
    say((await p.evaluate(() => fetch('https://example.com').then(() => 'sent', () => 'refused'))) === 'refused', 'the browser refuses any connection to the outside');
    const text = await p.evaluate(() => new Promise((r) => { const f = document.createElement('iframe'); f.src = './THIRD-PARTY-NOTICES.txt'; f.onload = () => r(f.contentDocument?.body?.textContent ?? ''); document.body.append(f); }));
    say(/three/.test(text) && /MIT/i.test(text) && /postprocessing/.test(text), 'the licences are there');
  }
  await p.context().close();
}, { query: '', limit: 170, width: 1280, height: 720, dir: web ? 'dist-web' : 'dist' });
await sheet(web ? 'shell-web' : 'shell', 3, names, 640);
process.exitCode ||= bad ? 1 : 0;
