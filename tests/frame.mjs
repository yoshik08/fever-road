// The game in a frame on somebody else's page, the way itch.io does it: node tests/frame.mjs, after `npm run build` and `npm run build:web`
import { createServer } from 'node:http';
import { session, shotDir, sleep } from './harness.mjs';
import { sheet } from './sheet.mjs';

let bad = 0;
const names = [];
const say = (ok, text) => { if (!ok) bad++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${text}`); };
const ITCH = 'autoplay; fullscreen *; gamepad; gyroscope; accelerometer';

/** The other site. `localhost` and `127.0.0.1` are two sites to a browser, so the frame is a real third party in a process of its own. */
const outer = createServer((q, r) => {
  const u = new URL(q.url, 'http://localhost');
  const [src, allow, sandbox] = ['src', 'allow', 'sandbox'].map((k) => u.searchParams.get(k));
  r.writeHead(200, { 'content-type': 'text/html' });
  r.end(src ? `<!doctype html><title>Somebody else's page</title><body style="margin:0;height:3000px;background:#ddd"><p style="margin:0;height:200px"><input id="mine" placeholder="a comment"></p>
    <iframe id="game" src="${src}" width="1280" height="720" frameborder="0" scrolling="no" ${allow === null ? '' : `allow="${allow}"`} ${allow?.includes('fullscreen') ? 'allowfullscreen' : ''} ${sandbox === null ? '' : `sandbox="${sandbox}"`}></iframe></body>` : '');
});
await new Promise((ok) => outer.listen(0, 'localhost', ok));
const site = `http://localhost:${outer.address().port}/`;

const part = (dir, limit, fn) => session(async (page, { browser }) => {
  const url = page.url().split('?')[0];
  await page.close();
  /** Somebody else's page with the game in it. */
  const visit = async ({ query = '', allow = ITCH, sandbox, init, save, route } = {}) => {
    const context = await browser.newContext({ viewport: { width: 1360, height: 800 } });
    const p = await context.newPage();
    p.wrong = [];
    p.on('pageerror', (e) => p.wrong.push(`pageerror: ${e.message}`));
    p.on('console', (m) => m.type() === 'error' && p.wrong.push(m.text()));
    if (save) await p.addInitScript((s) => { if (top !== self && !localStorage.getItem('fever-road')) localStorage.setItem('fever-road', JSON.stringify(s)); }, { version: 4, noticed: true, opened: true, taught: true, ...save });
    if (init) await p.addInitScript(init);
    if (route) await p.route(`${url}**`, route);
    const q = new URLSearchParams({ src: `${url}${query}` });
    if (allow !== undefined && allow !== null) q.set('allow', allow);
    if (sandbox !== undefined) q.set('sandbox', sandbox);
    await p.goto(`${site}?${q}`);
    p.game = await (await p.waitForSelector('#game')).contentFrame();
    p.screen = () => p.game.evaluate(() => document.body.dataset.screen);
    p.until = (fn, ms = 20000, a) => p.game.waitForFunction(fn, a, { timeout: ms, polling: 40 }).then(() => true, () => false);
    p.scroll = () => p.evaluate(() => scrollY);
    p.snap = async (name) => { await p.screenshot({ path: `${shotDir}frame-${name}.jpg`, type: 'jpeg', quality: 84 }); names.push({ file: `frame-${name}`, label: name }); };
    /** Presses the button that says so. */
    p.choose = (text) => p.game.locator('.layer button', { hasText: text }).first().click({ timeout: 8000 });
    p.fine = (label, but = () => false) => { const l = p.wrong.filter((e) => !but(e)); say(l.length === 0, `${label}: nothing in the console${l.length ? `: ${l[0].slice(0, 260)}` : ''}`); };
    return p;
  };
  await fn(visit);
}, { query: '', limit, width: 1360, height: 800, dir });

// ---- what players get
await part('dist-web', 150, async (visit) => {
  console.log('-- the build for players');
  let p = await visit();
  say(await p.until(() => document.querySelector('.notice-card'), 15000), 'the question is there');
  await p.evaluate(() => scrollTo(0, 100));
  const box = await p.game.locator('.choice button').last().boundingBox();
  await p.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await sleep(200);
  say((await p.screen()) === 'title', 'one click into it answers the question');
  await p.snap('title');
  await p.until(() => document.querySelector('#boot').classList.contains('gone'), 45000);
  await p.keyboard.press('Enter');
  say(await p.until(() => document.querySelector('.subs.on') && document.querySelector('#boot').classList.contains('gone'), 45000), 'and from there on the keys work');
  await sleep(900);
  await p.keyboard.press('Space');
  await sleep(300);
  await p.keyboard.press('Space');
  say(await p.until(() => document.querySelector('.hud.on') && document.body.dataset.screen === 'none', 45000), 'the road');
  await sleep(800);
  await p.snap('road');
  say((await p.scroll()) === 100, `the page around it has not moved (${await p.scroll()})`);
  await p.keyboard.press('Escape');
  await sleep(200);
  say((await p.screen()) === 'pause', 'Esc pauses');
  p.fine('all the way to the road');
  await p.context().close();

  // The licences, where windows may not be opened
  p = await visit({ sandbox: 'allow-scripts allow-same-origin', save: {} });
  await p.until(() => document.querySelector('.layer.title .menu button'), 15000);
  await p.choose('Settings');
  await p.choose('Small print');
  let opened = 0;
  p.context().on('page', () => opened++);
  await p.game.locator('a', { hasText: 'Licences' }).click();
  await sleep(500);
  say(opened === 0 && (await p.screen()) === 'about', 'without leave to open windows the licences stay shut, and the page stays');
  await p.keyboard.press('Escape');
  await sleep(100);
  say((await p.screen()) === 'settings', 'and the keys still work');
  // The browser says this one itself, and nobody can stop it.
  p.fine('shut in', (e) => /allow-popups/.test(e));
  await p.context().close();

  // A sandbox without an address of its own: the browser itself refuses storage there.
  p = await visit({ sandbox: 'allow-scripts', route: async (r) => { const a = await r.fetch(); await r.fulfill({ response: a, headers: { ...a.headers(), 'access-control-allow-origin': '*' } }); } });
  const up = await p.until(() => document.querySelector('.notice-card'), 15000);
  say(up && (await p.game.evaluate(() => { try { return localStorage.length < 0; } catch { return true; } })), 'a frame that is nobody at all: it starts, and storage is refused for real');
  if (up) {
    await p.choose('Calm mode');
    await p.until(() => document.querySelector('#boot').classList.contains('gone'), 45000);
    await p.choose('Just dream');
    await p.choose('Drift off');
    say(await p.until(() => document.querySelector('.hud.on'), 45000), 'and can be driven');
  }
  p.fine('nobody at all');
  await p.context().close();
});

// ---- the same with a window into it
await part('dist', 200, async (visit) => {
  console.log('-- a closer look');
  const DRIVE = () => { const d = window.__FEVER_DEBUG__; d.immortal(true); d.night(2, 1); setInterval(() => { d.sim.entities.length = 0; d.sim.holes.length = 0; }, 20); };
  const state = (p) => p.game.evaluate(() => { const g = window.__FEVER_DEBUG__.game; return { phase: g.phase, x: g.sim.car.x, y: g.sim.car.y, boosting: g.sim.car.boosting, tick: g.sim.tick, down: [...g.input.down], focus: document.hasFocus() }; });
  const ready = (p) => p.until(() => window.__FEVER_DEBUG__?.ready, 45000);
  let p = await visit({ query: '?debug=1', save: {} });
  await ready(p);
  const box = await (await p.waitForSelector('#game')).boundingBox();
  // Somebody is writing a comment while it loads.
  await p.mouse.click(box.x + 900, box.y + 100);
  await p.evaluate(() => scrollTo(0, 100));
  await p.game.evaluate(DRIVE);
  await p.until(() => window.__FEVER_DEBUG__.sim.tick > 20);
  await p.keyboard.down('ArrowRight');
  await sleep(500);
  await p.keyboard.up('ArrowRight');
  say((await state(p)).x > 1, `it is driven by the keys (${(await state(p)).x.toFixed(1)} m)`);
  const moved = [];
  for (const k of ['Space', 'ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', 'End', 'Home']) {
    await p.evaluate(() => scrollTo(0, 100));
    await p.keyboard.press(k);
    await sleep(260);
    if ((await p.scroll()) !== 100) moved.push(k);
  }
  await p.evaluate(() => scrollTo(0, 100));
  await p.mouse.move(box.x + 600, 400);
  await p.mouse.wheel(0, 300);
  await sleep(300);
  if ((await p.scroll()) !== 100) moved.push('the wheel');
  say(moved.length === 0, `while he drives the page around it stays where it is${moved.length ? `, but not for ${moved.join(', ')}` : ''}`);
  await p.keyboard.press('Escape');
  await sleep(150);
  const still = [];
  for (const k of ['Space', 'ArrowDown', 'ArrowUp', 'Space']) {
    await p.evaluate(() => scrollTo(0, 100));
    await p.keyboard.press(k);
    await sleep(200);
    if ((await p.scroll()) !== 100) still.push(k);
  }
  say(still.length === 0, `nor in a menu${still.length ? `, but not for ${still.join(', ')}` : ''}`);
  if ((await state(p)).phase !== 'drive') await p.game.evaluate(() => window.__FEVER_DEBUG__.game.pause(false));

  // The page wants the keyboard back, in the middle of a boost.
  await p.keyboard.down('ShiftLeft');
  await sleep(150);
  await p.evaluate(() => scrollTo(0, 0));
  await p.mouse.click(60, 12);
  await sleep(250);
  const lost = await state(p);
  say(lost.phase === 'pause' && lost.down.length === 0, `a click beside it pauses, and nothing stays pressed (${lost.phase}, ${lost.down.join() || 'nothing'})`);
  await p.keyboard.up('ShiftLeft');
  await p.keyboard.type('nice game');
  await sleep(100);
  const wrote = await p.evaluate(() => document.querySelector('#mine').value);
  say(wrote === 'nice game', `and what he types there arrives there ("${wrote}")`);
  await p.snap('outside');
  // Back in, beside every button, and on with the keys alone.
  await p.evaluate(() => scrollTo(0, 100));
  await p.mouse.click(box.x + 40, box.y + 300);
  await sleep(150);
  say((await p.game.evaluate(() => document.hasFocus() && document.activeElement?.textContent?.startsWith('Exhale'))) === true, `a click into it chooses something again (${await p.game.evaluate(() => document.activeElement?.textContent?.slice(0, 20))})`);
  await p.keyboard.press('Enter');
  await sleep(200);
  say((await state(p)).phase === 'drive', 'and Enter goes on');

  // The whole window goes to the back.
  const cdp = await p.context().newCDPSession(p);
  await cdp.send('Emulation.setFocusEmulationEnabled', { enabled: false });
  const other = await p.context().newPage();
  await other.bringToFront();
  await sleep(400);
  const away = await state(p);
  say(away.phase === 'pause', `another tab pauses it (${away.phase})`);
  await other.close();
  await p.bringToFront();
  await cdp.send('Emulation.setFocusEmulationEnabled', { enabled: true });
  await sleep(200);

  // Never clicked at all, only the pad, and then the mouse
  p.fine('driving and leaving');
  await p.context().close();
  p = await visit({ query: '?debug=1', save: {} });
  await ready(p);
  await p.mouse.click(60, 12);
  await p.game.evaluate(DRIVE);
  await p.until(() => window.__FEVER_DEBUG__.sim.tick > 20);
  await p.mouse.click(box.x + 600, box.y + 300);
  await sleep(700);
  await p.keyboard.down('ArrowLeft');
  await sleep(500);
  await p.keyboard.up('ArrowLeft');
  say((await state(p)).x < -1, `a click on the road gives him the keys as well (${(await state(p)).x.toFixed(1)} m)`);
  await p.context().close();

  // ---- the whole screen
  p = await visit({ query: '?debug=1', save: {} });
  await ready(p);
  await p.mouse.click(box.x + 900, box.y + 100);
  await p.choose('Settings');
  const full = () => p.game.evaluate(() => `${document.fullscreenElement !== null} ${[...document.querySelectorAll('.step.full output')].map((o) => o.textContent)}`);
  await p.game.evaluate(() => document.querySelector('.step.full')?.focus());
  await p.keyboard.press('Enter');
  await sleep(600);
  const on = await full();
  await p.snap('full');
  await p.keyboard.press('Enter');
  await sleep(600);
  say(on === 'true on' && (await full()) === 'false off', `the whole screen and back (${on}, ${await full()})`);
  p.fine('the whole screen');
  await p.context().close();

  // ---- a page that allows nothing
  for (const [allow, what] of [[null, 'no leave for anything'], ["autoplay 'none'; fullscreen 'none'; gamepad 'none'; gyroscope 'none'; accelerometer 'none'; clipboard-write 'none'", 'everything forbidden']]) {
    p = await visit({ query: '?debug=1', save: {}, allow });
    await ready(p);
    await p.mouse.click(box.x + 900, box.y + 100);
    await p.choose('Settings');
    say((await p.game.evaluate(() => document.querySelector('.step.full') === null && !document.fullscreenEnabled)) === true, `${what}: no button for a whole screen that cannot be had`);
    await p.keyboard.press('Escape');
    await p.game.evaluate(DRIVE);
    await sleep(1500);
    const s = await state(p).catch(() => null);
    say(s !== null && s.phase === 'drive' && s.tick > 60 && !(await p.game.evaluate(() => document.querySelector('.sorry'))), `${what}: it can be driven${s ? '' : ', but it came apart'}`);
    p.fine(what);
    await p.context().close();
  }

  // ---- storage that is refused
  p = await visit({ query: '?debug=1', init: () => { if (top !== self) Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('The operation is insecure.', 'SecurityError'); } }); } });
  await p.until(() => document.querySelector('.notice-card'), 15000);
  await p.choose('Full fever');
  await ready(p);
  await p.choose('Settings');
  await p.choose('Music');
  await p.choose('Small print');
  await p.keyboard.press('Escape');
  await p.keyboard.press('Escape');
  await p.game.evaluate(DRIVE);
  await p.until(() => window.__FEVER_DEBUG__.sim.tick > 60);
  // Everything that writes: a door, a picture, the end of a dream.
  await p.game.evaluate(() => { const d = window.__FEVER_DEBUG__; d.start('NOWHERE'); });
  await p.until(() => window.__FEVER_DEBUG__.sim.tick > 60);
  await p.game.evaluate(() => { const d = window.__FEVER_DEBUG__; d.immortal(false); d.sim.lucidity = 0; d.sim.hurt(); });
  say(await p.until(() => document.body.dataset.screen === 'over', 15000), 'with storage refused a dream can be driven to its end');
  p.fine('storage refused');
  await p.context().close();
});
outer.closeAllConnections();
outer.close();
await sheet('frame', 2, names, 800);
console.log(bad ? `${bad} FAILED` : 'all well');
process.exitCode ||= bad ? 1 : 0;
