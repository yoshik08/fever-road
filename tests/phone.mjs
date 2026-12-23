// A phone in two hands: leaning, thumbs, the question of an iPhone, and what happens without a sensor. node tests/phone.mjs
import { alone, hurried, session, shotDir, sleep } from './harness.mjs';
import { sheet } from './sheet.mjs';

let bad = 0;
const names = [];
const say = (ok, text) => { if (!ok) bad++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${text}`); };
const ANDROID = 'Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36';
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 26_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1';

await session(async (page, { browser }) => {
  const url = page.url().split('?')[0];
  await page.close();
  const phone = async (userAgent, init, [width, height] = [844, 390]) => {
    const context = await browser.newContext({ viewport: { width, height }, isMobile: true, hasTouch: true, userAgent, deviceScaleFactor: 2 });
    if (alone) await context.addInitScript(hurried);
    const p = await context.newPage();
    p.wrong = [];
    p.on('pageerror', (e) => p.wrong.push(e.message));
    p.on('console', (m) => m.type() === 'error' && p.wrong.push(m.text()));
    const cdp = await context.newCDPSession(p);
    /** 90: the top of the phone points to the left. 270: to the right. */
    p.turned = 90;
    p.turn = async (angle) => {
      p.turned = angle;
      await cdp.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 2, mobile: true, screenOrientation: { type: angle === 90 ? 'landscapePrimary' : 'landscapeSecondary', angle } });
    };
    /** The angles a real sensor would send for a phone leaning `lean` degrees to the right and leaning back by `back`. */
    p.pose = (lean, back = 35) => {
      const [f, b, a] = [lean, back, p.turned].map((d) => (d * Math.PI) / 180);
      const [sx, sy, z] = [-Math.sin(f) * Math.cos(b), Math.cos(f) * Math.cos(b), Math.sin(b)];
      const [x, y] = [sx * Math.cos(a) + sy * Math.sin(a), -sx * Math.sin(a) + sy * Math.cos(a)];
      return cdp.send('DeviceOrientation.setDeviceOrientationOverride', { alpha: 0, beta: (Math.asin(y) * 180) / Math.PI, gamma: (Math.atan2(-x, z) * 180) / Math.PI });
    };
    /** Moves there the way a hand does, not in one jump. */
    p.leanTo = async (from, to, back) => { for (let i = 1; i <= 8; i++) { await p.pose(from + ((to - from) * i) / 8, back); await sleep(16); } for (let i = 0; i < 5; i++) { await p.pose(to + (i % 2) * 0.15, back); await sleep(16); } };
    p.finger = (type, points) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points.map(([x, y], id) => ({ x, y, id })) });
    await p.turn(90);
    if (init) await p.addInitScript(init);
    await p.goto(`${url}?debug=1`);
    return p;
  };
  const snap = async (p, name) => { await p.screenshot({ path: `${shotDir}phone-${name}.jpg`, type: 'jpeg', quality: 84 }); names.push({ file: `phone-${name}`, label: name }); };
  const state = (p) => p.evaluate(() => { const g = window.__FEVER_DEBUG__.game; const c = g.sim.car; return { x: c.x, y: c.y, boosting: c.boosting, kicks: c.kicks, phase: g.phase, on: g.input.tilt.on, steer: g.input.tilt.steer(), wanted: g.input.tilt.wanted, slips: window.__slips ?? 0, screen: document.body.dataset.screen, stop: document.querySelector('.stop').classList.contains('on') }; });
  const ready = (p) => p.waitForFunction(() => window.__FEVER_DEBUG__?.ready, null, { timeout: 60000 });
  /** A straight empty road, so that only the hands move the car. */
  const road = (p) => p.evaluate(() => { const d = window.__FEVER_DEBUG__; d.immortal(true); d.night(2, 1); d.sim.powers.slip = true; window.__slips = 0; const old = d.game.onEvent; d.game.onEvent = (e) => { if (e.type === 'slip') window.__slips++; old(e); }; setInterval(() => { for (const e of d.sim.entities) e.passed = true; d.sim.entities.length = 0; }, 30); });

  // ---- Android, from the first tap
  let p = await phone(ANDROID, () => { window.__lit = 0; const old = navigator.wakeLock?.request.bind(navigator.wakeLock); if (old) navigator.wakeLock.request = (t) => { window.__lit++; return old(t); }; });
  await p.pose(6);
  await p.tap('.notice-card .choice button:last-child');
  await sleep(350);
  say(await p.evaluate(() => document.fullscreenElement !== null), 'the very first tap takes the whole screen');
  await p.evaluate(() => document.exitFullscreen());
  await sleep(250);
  await p.tap('.layer.title .menu button');
  await sleep(300);
  say(await p.evaluate(() => document.fullscreenElement !== null), 'and after swiping out of it the next tap takes it back');
  say((await state(p)).screen === 'hold', 'before the first drive it says how to hold it');
  await snap(p, 'hold');
  await p.tap('.hold-card .choice button');
  await p.pose(6.2);
  await sleep(200);
  await p.pose(6);
  await ready(p);
  await road(p);
  await p.pose(6.3);
  await sleep(500);
  const a = await state(p);
  say(a.on && Math.abs(a.steer) < 0.08, `held six degrees askew, that is straight ahead (${a.steer.toFixed(2)})`);
  await snap(p, 'drive');
  await p.leanTo(6, 26);
  await sleep(450);
  const b = await state(p);
  await p.leanTo(26, -14);
  await sleep(900);
  const c = await state(p);
  say(b.x > a.x + 1.5 && b.steer > 0.6, `lean right, go right (${a.x.toFixed(1)} to ${b.x.toFixed(1)} m, wheel ${b.steer.toFixed(2)})`);
  say(c.x < b.x - 2 && c.steer < -0.6, `lean left, go left (to ${c.x.toFixed(1)} m, wheel ${c.steer.toFixed(2)})`);
  await p.leanTo(-14, 12);
  const fine = (await state(p)).steer;
  say(fine > 0.03 && fine < 0.35, `six degrees are a gentle bend (${fine.toFixed(2)})`);
  await p.leanTo(12, 6);

  say((await p.evaluate(() => window.__lit)) > 0, 'the screen is kept awake while he drives');
  // ---- the thumbs
  await p.finger('touchStart', [[120, 250]]);
  await sleep(180);
  const j = await state(p);
  await p.finger('touchEnd', []);
  say(j.y > 0.3 && !j.boosting, `left thumb jumps (${j.y.toFixed(2)} m)`);
  await sleep(900);
  await p.finger('touchStart', [[720, 250]]);
  await sleep(250);
  const k = await state(p);
  await p.finger('touchEnd', []);
  say(k.boosting && k.y < 0.2, 'right thumb boosts');
  for (let i = 0; i < 6; i++) { await p.finger('touchStart', [[720, 250]]); await sleep(35); await p.finger('touchEnd', []); await sleep(35); }
  const h = await state(p);
  say(h.kicks >= 6, `hammering it adds up (${h.kicks} kicks)`);
  const before = await state(p);
  await p.finger('touchStart', [[700, 250]]);
  await sleep(20);
  for (const x of [675, 645, 615]) { await p.finger('touchMove', [[x, 250]]); await sleep(12); }
  await p.finger('touchEnd', []);
  await sleep(500);
  const s = await state(p);
  say(s.slips === 1 && s.x < before.x - 1.5, `a flick to the left slips left (${before.x.toFixed(1)} to ${s.x.toFixed(1)} m)`);

  // ---- stopping, shifting about, going on
  say(s.stop, 'there is something to stop the car with');
  await p.tap('.stop');
  await sleep(250);
  say((await state(p)).phase === 'pause', 'it does');
  await p.leanTo(6, -11, 62);
  await p.evaluate(() => window.__FEVER_DEBUG__.game.pause(false));
  await p.pose(-11.2, 62);
  await sleep(450);
  const r = await state(p);
  say(Math.abs(r.steer) < 0.1, `however he lies after a pause is straight ahead again (${r.steer.toFixed(2)})`);
  await p.leanTo(-11, 9, 62);
  say((await state(p)).steer > 0.45, 'and it still steers, leaning far back');
  // The other way round
  await p.turn(270);
  await p.pose(0);
  await p.evaluate(() => { const g = window.__FEVER_DEBUG__.game; g.pause(true); g.pause(false); });
  await p.pose(0.3);
  await sleep(450);
  await p.leanTo(0, 18);
  const o = await p.evaluate(() => ({ window: window.orientation, screen: screen.orientation?.angle, type: screen.orientation?.type }));
  const u = await state(p);
  say(u.steer > 0.45, `with the phone the other way round, right is still right (wheel ${u.steer.toFixed(2)}, window says ${o.window}, screen ${o.screen} ${o.type})`);
  say(p.wrong.length === 0, `no errors${p.wrong.length ? `: ${p.wrong[0].slice(0, 200)}` : ''}`);
  await p.context().close();

  // ---- an iPhone that is told yes, and one that is told no
  for (const answer of ['granted', 'denied']) {
    p = await phone(IPHONE, `window.__asked = []; DeviceOrientationEvent.requestPermission = async () => { window.__asked.push(navigator.userActivation.isActive); return '${answer}'; };`);
    await p.tap('.notice-card .choice button:last-child');
    await p.tap('.layer.title .menu button');
    await p.tap('.hold-card .choice button');
    await p.pose(3);
    await ready(p);
    await road(p);
    await p.pose(3.4);
    await sleep(500);
    const asked = await p.evaluate(() => window.__asked);
    say(asked.length > 0 && asked[0] === true, `iPhone: asked as the answer to a tap (${asked.length} time${asked.length === 1 ? '' : 's'})`);
    if (answer === 'granted') {
      await p.leanTo(3, 22);
      say((await state(p)).steer > 0.45, 'iPhone: yes, and leaning steers');
    } else {
      const x0 = (await state(p)).x;
      await p.finger('touchStart', [[120, 250]]);
      await sleep(450);
      const t = await state(p);
      await p.finger('touchEnd', []);
      say(!t.on && t.x < x0 - 1.5, `iPhone: no, and the left thumb steers left (${x0.toFixed(1)} to ${t.x.toFixed(1)} m)`);
    }
    await p.context().close();
  }

  // ---- upright, and a tablet
  p = await phone(ANDROID, undefined, [390, 844]);
  await sleep(400);
  await snap(p, 'upright');
  say(await p.evaluate(() => getComputedStyle(document.querySelector('#turn')).display === 'grid'), 'held upright it asks to be laid on its side');
  await p.context().close();
  p = await phone(IPHONE, undefined, [1180, 820]);
  await p.tap('.notice-card .choice button:last-child');
  await p.tap('.layer.title .menu button');
  await sleep(300);
  await snap(p, 'tablet');
  await p.context().close();
}, { query: '', limit: 150 });
await sheet('phone', 2, names, 844);
process.exitCode ||= bad ? 1 : 0;
