// Things done at the wrong moment, each of which once broke the game: node tests/tangle.mjs
import { alone, hurried, session, sleep } from './harness.mjs';

let bad = 0;
const say = (ok, text) => { if (!ok) bad++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${text}`); };
await session(async (page, { browser }) => {
  const url = page.url().split('?')[0];
  await page.close();
  const visit = async (save, init) => {
    const context = await browser.newContext({ viewport: { width: 960, height: 540 } });
    if (alone) await context.addInitScript(hurried);
    const p = await context.newPage();
    p.wrong = [];
    p.on('pageerror', (e) => p.wrong.push(e.message));
    p.on('console', (m) => m.type() === 'error' && p.wrong.push(m.text()));
    await p.addInitScript((save) => { if (save && !localStorage.getItem('fever-road')) localStorage.setItem('fever-road', JSON.stringify({ version: 4, autoQuality: 'high', ...save, settings: { quality: 'high', ...(save.settings ?? {}) } })); }, save);
    if (init) await p.addInitScript(init);
    await p.goto(`${url}?debug=1`);
    p.press = (text) => p.evaluate((text) => { const b = [...document.querySelectorAll('.layer button')].find((b) => b.textContent.includes(text)); if (!b) throw new Error(`no "${text}"`); b.focus(); b.click(); }, text);
    p.until = (fn, ms = 40000) => p.waitForFunction(fn, null, { timeout: ms }).then(() => true, () => false);
    return p;
  };
  const been = { noticed: true, opened: true, taught: true };
  const done = async (p, what) => { say(p.wrong.length === 0, `  no errors${p.wrong.length ? ` in "${what}": ${p.wrong[0].slice(0, 180)}` : ''}`); await p.context().close(); };

  // 1. Another picture quality before anything stands, then straight into the opening
  let p = await visit(null);
  await p.click('.notice-card .choice button:last-child');
  await p.press('Settings and controls');
  await p.press('Picture');
  await p.keyboard.press('Escape');
  await p.press('Fall asleep');
  say(await p.until(() => window.__FEVER_DEBUG__?.game.cinema?.t > 0.8), 'quality changed before the bedroom stood, and the opening still begins');
  await done(p, 'quality');

  // 2. The same from the pause menu, leaving while it is being built
  p = await visit(been);
  await p.until(() => window.__FEVER_DEBUG__?.ready);
  await p.evaluate(() => window.__FEVER_DEBUG__.night(1, 0));
  await sleep(800);
  await p.evaluate(() => window.__FEVER_DEBUG__.game.pause(true));
  await p.press('Settings');
  await p.press('Picture');
  await p.keyboard.press('Escape');
  await p.press('Leave for now');
  await p.until(() => window.__FEVER_DEBUG__.game.phase !== 'boot');
  await sleep(300);
  const room = await p.evaluate(() => { const g = window.__FEVER_DEBUG__.game; return { phase: g.phase, ready: g.room.ready, there: g.world === g.room, screen: document.body.dataset.screen, q: g.quality.id }; });
  say(room.phase === 'title' && room.ready && room.there && room.screen === 'title', `leaving in the middle of a rebuild ends in a finished bedroom (${room.phase}, ${room.q})`);
  // and once more, but going on
  await p.evaluate(() => window.__FEVER_DEBUG__.night(1, 0));
  await p.until(() => window.__FEVER_DEBUG__.game.phase === 'drive');
  await sleep(500);
  await p.evaluate(() => window.__FEVER_DEBUG__.game.pause(true));
  await p.press('Settings');
  await p.press('Picture');
  await p.keyboard.press('Escape');
  await p.press('Exhale');
  await p.until(() => window.__FEVER_DEBUG__.game.phase !== 'boot');
  const t0 = await p.evaluate(() => window.__FEVER_DEBUG__.sim.tick);
  await sleep(500);
  say(await p.evaluate((t0) => window.__FEVER_DEBUG__.game.phase === 'drive' && window.__FEVER_DEBUG__.sim.tick > t0 && document.body.dataset.screen === 'none', t0), 'going on in the middle of a rebuild goes on when it is done');
  await done(p, 'pause');

  // 3. Off before the road is woven
  p = await visit(been);
  await p.waitForSelector('.layer.title .menu button');
  await p.press('Fall asleep');
  say(await p.until(() => window.__FEVER_DEBUG__?.game.phase === 'drive'), 'the fastest hands get their road');
  say(await p.until(() => window.__FEVER_DEBUG__.game.phantom.world.ready, 60000), 'and the Lull is there for his entrance');
  await done(p, 'quick');

  // 4. and 11. A false awakening: the lens, and another quality in the middle of it
  p = await visit(been);
  await p.until(() => window.__FEVER_DEBUG__?.ready);
  const fall = (code) => p.evaluate(async (code) => {
    const d = window.__FEVER_DEBUG__;
    d.start(code);
    d.immortal(true);
    d.autopilot(true);
    const i = d.sim.flip.plan.index + 1;
    d.sim.director.at(i).falseWake = true;
    d.sim.director.force(i, d.flipDef('globe'), [], 60);
    d.game.prepareNext();
    await d.until(() => d.game.next?.ready, 20000);
    d.sim.flip.plan = { ...d.sim.flip.plan, duration: d.sim.flip.t };
    await d.until(() => d.game.falseWake > 0, 5000);
  }, code);
  await fall('TANGLE:1');
  await p.until(() => window.__FEVER_DEBUG__.game.falseWake <= 0, 9000);
  await sleep(400);
  const lens = await p.evaluate(() => [window.__FEVER_DEBUG__.game.rig.camera.near, window.__FEVER_DEBUG__.game.rig.camera.far]);
  say(lens[1] === 3000, `after it one sees as far as before (${lens.join(' to ')} m)`);
  await fall('TANGLE:2');
  await sleep(900);
  await p.evaluate(() => window.__FEVER_DEBUG__.game.pause(true));
  await p.press('Settings');
  await p.press('Picture');
  await p.until(() => window.__FEVER_DEBUG__.game.phase === 'pause');
  await p.evaluate(() => window.__FEVER_DEBUG__.game.pause(false));
  await sleep(600);
  const world = await p.evaluate(() => { const d = window.__FEVER_DEBUG__; return { phase: d.game.phase, shown: d.game.world.def.id, driven: d.sim.flip.def.id, wake: d.game.falseWake, hud: document.querySelector('.hud').classList.contains('on') }; });
  say(world.phase === 'drive' && world.shown === world.driven && world.hud, `another quality in the middle of it ends in the right dream (${world.shown})`);

  // 9. A dream that breaks in every frame
  await p.evaluate(() => { window.__FEVER_DEBUG__.game.toys.draw = () => { throw new Error('broken on purpose'); }; });
  await p.waitForSelector('.sorry button', { timeout: 8000 });
  const same = await p.evaluate(async () => { const b = document.querySelector('.sorry button'); await new Promise((r) => setTimeout(r, 400)); return b.isConnected; });
  say(same, 'the way out of a broken dream is a button that stays where it is');
  p.wrong = p.wrong.filter((l) => !/broken on purpose/.test(l));
  await done(p, 'wake');

  // 5. No clock on the card, as in Safari: a long pause must not cost any sharpness
  p = await visit({ ...been, settings: { quality: 'auto' } }, () => { const old = WebGL2RenderingContext.prototype.getExtension; WebGL2RenderingContext.prototype.getExtension = function (n) { return /timer_query/.test(n) ? null : old.call(this, n); }; });
  await p.until(() => window.__FEVER_DEBUG__?.ready);
  const sharp = await p.evaluate(async () => {
    const d = window.__FEVER_DEBUG__;
    const g = d.game;
    d.immortal(true);
    d.autopilot(true);
    d.night(1, 0);
    await new Promise((r) => setTimeout(r, 1500));
    g.load = { sum: 0, n: 0 };
    g.pause(true);
    await new Promise((r) => setTimeout(r, 4500));
    const counted = g.load.n;
    g.pause(false);
    return { counted, timer: g.gauge.ms, scale: g.renderScale };
  });
  say(sharp.counted <= 2 && sharp.timer === 0 && sharp.scale === 1, `a pause is not taken for a slow computer (${sharp.counted} frames counted)`);
  await done(p, 'timer');
}, { query: '', limit: 170 });
process.exitCode ||= bad ? 1 : 0;
