// The whole game with one thing in the hands: first only a gamepad, then only the keys. node tests/pad.mjs [pad | keys | plug | odd]
import { session, shotDir, sleep } from './harness.mjs';
import { sheet } from './sheet.mjs';

const only = process.argv.slice(2);
let bad = 0;
const names = [];
const say = (ok, text) => { if (!ok) bad++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${text}`); };
const wants = (part) => only.length === 0 || only.includes(part);

/** A gamepad made of numbers. It counts how often it is asked, so a press lasts exactly as long as it takes to be seen. */
const fake = () => {
  window.__pads = [null, null, null, null];
  window.__asked = 0;
  window.__pad = (index = 0, mapping = 'standard') => ({ id: 'Test pad', index, mapping, connected: true, timestamp: 0, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 })), vibrationActuator: { playEffect: async () => 'complete' } });
  navigator.getGamepads = () => { window.__asked++; return window.__pads; };
};
const A = 0, B = 1, X = 2, RT = 7, START = 9, UP = 12, DOWN = 13, LEFT = 14, RIGHT = 15;

await session(async (page, { browser }) => {
  const url = page.url().split('?')[0];
  await page.close();
  const visit = async (save, { size = [1280, 720], plugged = true } = {}) => {
    const context = await browser.newContext({ viewport: { width: size[0], height: size[1] } });
    const p = await context.newPage();
    p.wrong = [];
    p.on('pageerror', (e) => p.wrong.push(e.message));
    p.on('console', (m) => m.type() === 'error' && p.wrong.push(m.text()));
    await p.addInitScript(fake);
    if (plugged) await p.addInitScript(() => { window.__pads[0] = window.__pad(); });
    if (save) await p.addInitScript((s) => { if (!localStorage.getItem('fever-road')) localStorage.setItem('fever-road', JSON.stringify(s)); }, { version: 4, noticed: true, opened: true, taught: true, ...save });
    await p.goto(`${url}?debug=1`);
    p.run = (fn, a) => p.evaluate(fn, a);
    p.until = (fn, ms = 20000, a) => p.waitForFunction(fn, a, { timeout: ms, polling: 30 }).then(() => true, () => false);
    p.screen = () => p.run(() => document.body.dataset.screen);
    p.ready = () => p.until(() => window.__FEVER_DEBUG__?.ready, 45000);
    /** True once the game has looked at the pad again. */
    p.seen = async (ms = 4000) => { const n = await p.run(() => window.__asked); return p.until((n) => window.__asked > n + 1, ms, n); };
    p.button = (i, on, pad = 0) => p.run(([i, on, pad]) => { const b = window.__pads[pad].buttons[i]; b.pressed = b.touched = on; b.value = on ? 1 : 0; }, [i, on, pad]);
    p.tap = async (i, pad = 0) => { await p.button(i, true, pad); const ok = await p.seen(); await p.button(i, false, pad); return (await p.seen()) && ok; };
    p.stick = (x, y = 0, pad = 0) => p.run(([x, y, pad]) => { window.__pads[pad].axes[0] = x; window.__pads[pad].axes[1] = y; }, [x, y, pad]);
    p.snap = async (name) => { await p.screenshot({ path: `${shotDir}pad-${name}.jpg`, type: 'jpeg', quality: 84 }); names.push({ file: `pad-${name}`, label: name }); };
    p.state = () => p.run(() => { const g = window.__FEVER_DEBUG__.game; const c = g.sim.car; return { phase: g.phase, screen: document.body.dataset.screen, x: c.x, y: c.y, boosting: c.boosting, kicks: c.kicks, down: [...g.input.down], pad: g.input.usingPad, mode: g.mode, tick: g.sim.tick }; });
    /** A clear road, so that only the hands move the car. */
    p.empty = () => p.run(() => { const d = window.__FEVER_DEBUG__; d.immortal(true); clearInterval(window.__sweep); window.__sweep = setInterval(() => { d.sim.entities.length = 0; d.sim.holes.length = 0; }, 20); });
    return p;
  };

  const HANDS = {
    pad: (p) => ({
      up: () => p.tap(UP), down: () => p.tap(DOWN), left: () => p.tap(LEFT), right: () => p.tap(RIGHT), yes: () => p.tap(A), no: () => p.tap(B), pause: () => p.tap(START), near: () => p.tap(RT),
      steer: (d) => p.stick(d * 0.9), jump: (on) => p.button(A, on), boost: (on) => p.button(RT, on), hold: (on) => p.button(A, on), beat: () => p.seen(),
    }),
    keys: (p) => ({
      up: () => p.keyboard.press('ArrowUp'), down: () => p.keyboard.press('ArrowDown'), left: () => p.keyboard.press('ArrowLeft'), right: () => p.keyboard.press('ArrowRight'), yes: () => p.keyboard.press('Enter'), no: () => p.keyboard.press('Escape'), pause: () => p.keyboard.press('KeyP'), near: () => p.keyboard.press('Equal'),
      steer: async (d) => { await p.keyboard.up('ArrowLeft'); await p.keyboard.up('ArrowRight'); if (d) await p.keyboard.down(d < 0 ? 'ArrowLeft' : 'ArrowRight'); },
      jump: (on) => p.keyboard[on ? 'down' : 'up']('Space'), boost: (on) => p.keyboard[on ? 'down' : 'up']('ShiftLeft'), hold: (on) => p.keyboard[on ? 'down' : 'up']('Space'), beat: () => sleep(30),
    }),
  };

  /** What is chosen, whether anybody can see it, and what else there is to choose. */
  const look = (p) => p.run(() => {
    const layer = document.querySelector('.layer');
    const items = [...layer.querySelectorAll('button:not([disabled]),input,a[href]')];
    const a = document.activeElement;
    const i = items.indexOf(a);
    const name = (e) => (e.getAttribute('aria-label') ?? e.textContent).trim().slice(0, 34);
    if (i < 0) return { i, n: items.length, at: '', why: `nothing is chosen (${a?.tagName})`, names: items.map(name) };
    const r = a.getBoundingClientRect();
    const probe = document.createElement('i');
    probe.style.color = 'var(--hot)';
    layer.append(probe);
    const hot = getComputedStyle(probe).color;
    probe.remove();
    const lit = (e) => { const s = getComputedStyle(e); return s.backgroundColor === hot || (s.outlineStyle !== 'none' && s.outlineWidth !== '0px') || (e.tagName === 'INPUT' && e === a); };
    const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    const why = r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1 ? 'it is outside the window'
      : !(top && (a.contains(top) || top.contains(a))) ? 'something lies over it, or it is scrolled away' : !lit(a) ? 'it looks like all the others' : items.filter(lit).length > 1 ? 'more than one looks chosen' : '';
    return { i, n: items.length, at: name(a), why, names: items.map(name) };
  });

  /** Goes through a whole screen in both directions: everything can be reached, and everything reached can be seen. */
  const walk = async (p, hands, name, ways = ['down', 'up']) => {
    await sleep(60);
    const first = await look(p);
    const wrong = first.why ? [`${first.at || name}: ${first.why}`] : [];
    for (const way of ways) {
      const met = new Set([first.i]);
      for (let k = 0; k < first.n + 6 && met.size < first.n; k++) {
        if ((await hands[way]()) === false) { wrong.push('nobody listens'); break; }
        const l = await look(p);
        if (l.why) wrong.push(`${l.at}: ${l.why}`);
        met.add(l.i);
      }
      if (met.size < first.n) wrong.push(`${way} never reaches ${first.names.filter((_, i) => !met.has(i)).slice(0, 3).join(', ')}`);
    }
    say(wrong.length === 0, `${name}: ${first.n} to choose from, all within reach${wrong.length ? `; ${[...new Set(wrong)].slice(0, 3).join('; ')}` : ''}`);
  };
  /** Down to the one that says so, and yes. */
  const go = async (p, hands, text) => {
    for (let k = 0; k < 50; k++) {
      if ((await look(p)).at.includes(text)) { await hands.yes(); await hands.beat(); await sleep(70); return true; }
      await hands.down();
    }
    say(false, `"${text}" cannot be reached on ${await p.screen()}`);
    return false;
  };
  const leave = async (p, hands, to, from) => {
    await hands.no();
    await hands.beat();
    await sleep(70);
    const s = await p.screen();
    const l = await look(p);
    if (s !== to || (from && !l.at.includes(from))) say(false, `back from "${from ?? to}" leads to ${s} and "${l.at}"`);
    return s === to;
  };
  const value = (p) => p.run(() => document.activeElement?.querySelector('output')?.textContent ?? '');

  // ---- somebody who has never been here, twice
  for (const kind of ['pad', 'keys']) {
    if (!wants(kind)) continue;
    console.log(kind === 'pad' ? '-- only a gamepad' : '-- only the keys');
    const p = await visit(null, { plugged: kind === 'pad' });
    const hands = HANDS[kind](p);
    await p.until(() => document.querySelector('.notice-card'), 8000);
    const early = kind === 'keys' || (await p.seen(1200));
    say(early, 'it listens while the bedroom is still being built');
    if (!early) await p.ready();
    await walk(p, hands, 'the question about lights');
    await p.snap(`${kind}-notice`);
    await go(p, hands, 'Full fever');
    say((await p.screen()) === 'title', 'the question can be answered');
    await p.ready();
    await sleep(300);
    await walk(p, hands, 'title');
    await p.snap(`${kind}-title`);
    if (await go(p, hands, 'Five nights')) { await walk(p, hands, 'five nights'); await leave(p, hands, 'title', 'Five nights'); }
    if (await go(p, hands, 'Just dream')) {
      await walk(p, hands, 'endless');
      if (await go(p, hands, 'Dream code')) { await walk(p, hands, 'dream code'); await leave(p, hands, 'endless', 'Dream code'); }
      await leave(p, hands, 'title', 'Just dream');
    }
    if (await go(p, hands, 'Doors and dreams')) {
      await walk(p, hands, 'doors and dreams');
      await walk(p, hands, 'doors and dreams, sideways', ['right', 'left']);
      if (await go(p, hands, 'The shelf')) { await walk(p, hands, 'the shelf'); await leave(p, hands, 'codex', 'The shelf'); }
      await leave(p, hands, 'title', 'Doors and dreams');
    }
    if (await go(p, hands, 'Settings')) {
      await walk(p, hands, 'settings');
      await p.snap(`${kind}-settings`);
      const change = async (text, way, back) => {
        for (let k = 0; k < 30 && !(await look(p)).at.startsWith(text); k++) await hands.down();
        const was = await value(p);
        await hands[way](); await hands.beat();
        const now = await value(p);
        await hands[back](); await hands.beat();
        const again = await value(p);
        say(now !== was && again === was, `${text}: ${was}, ${way}: ${now}, ${back}: ${again}`);
      };
      await change('Music', 'left', 'right');
      await change('Steering', 'right', 'left');
      await change('Rumble', 'right', 'left');
      // Held for a while, one press is one step.
      if (kind === 'pad') {
        for (let k = 0; k < 30 && !(await look(p)).at.startsWith('Steering'); k++) await p.tap(DOWN);
        await p.run(() => { window.__steps = 0; new MutationObserver((l) => (window.__steps += l.length)).observe(document.activeElement.querySelector('output'), { childList: true }); });
        await p.button(RIGHT, true);
        for (let k = 0; k < 5; k++) await p.seen();
        await p.button(RIGHT, false);
        await p.seen();
        const steps = await p.run(() => window.__steps);
        say(steps === 1, `a held button changes the steering once (${steps} times)`);
        for (let k = 0; k < 3 && (await value(p)) !== 'normal'; k++) await p.tap(RIGHT);
      }
      if (await go(p, hands, 'Controls')) {
        await walk(p, hands, 'controls', ['right', 'left']);
        for (let k = 0; k < 40 && (await look(p)).at !== 'Steer left, key 1'; k++) await hands.right();
        await hands.down();
        await hands.beat();
        const row = (await look(p)).at;
        await hands.up();
        await hands.beat();
        say(row === 'Steer right, key 1' && (await look(p)).at === 'Steer left, key 1', `up and down go by rows (${row})`);
        await p.snap(`${kind}-controls`);
        await leave(p, hands, 'settings', 'Controls');
      }
      if (await go(p, hands, 'Small print')) { await walk(p, hands, 'small print'); await p.snap(`${kind}-about`); await leave(p, hands, 'settings', 'Small print'); }
      await leave(p, hands, 'title', 'Settings');
    }

    // ---- the first night
    await go(p, hands, 'Fall asleep');
    say(await p.until(() => (window.__FEVER_DEBUG__.game.cinema?.t ?? 0) > 0.8, 45000), 'the opening begins');
    await hands.yes();
    await hands.beat();
    await sleep(200);
    say((await p.state()).phase === 'film', 'one press asks');
    // The second one stays down while the road appears.
    await p.empty();
    await hands.hold(true);
    say(await p.until(() => window.__FEVER_DEBUG__.game.phase === 'drive', 30000), 'the second skips, and there is the road');
    await p.run(() => { window.__high = 0; window.__up = setInterval(() => (window.__high = Math.max(window.__high, window.__FEVER_DEBUG__.sim.car.y)), 8); });
    await sleep(500);
    say((await p.run(() => window.__high)) < 0.05, `the button that skipped it does not jump (${(await p.run(() => window.__high)).toFixed(2)} m)`);
    await hands.hold(false);
    await p.until(() => document.querySelector('.teach.on'), 6000);
    const hint = await p.run(() => document.querySelector('.teach')?.textContent ?? '');
    say(kind === 'pad' ? /Pad ←/.test(hint) && !/Enter/.test(hint) : /←/.test(hint) && /Enter skips/.test(hint) && !/Pad/.test(hint), `the lesson names what he is holding (${hint})`);
    await p.snap(`${kind}-lesson`);

    // ---- driving
    const s0 = await p.state();
    await hands.steer(1);
    await sleep(550);
    const s1 = await p.state();
    await hands.steer(-1);
    await sleep(900);
    const s2 = await p.state();
    await hands.steer(0);
    say(s1.x > s0.x + 0.8 && s2.x < s1.x - 0.8, `right and left (${s0.x.toFixed(1)}, ${s1.x.toFixed(1)}, ${s2.x.toFixed(1)} m)`);
    await sleep(200);
    await p.run(() => (window.__high = 0));
    await hands.jump(true);
    await sleep(220);
    await hands.jump(false);
    say((await p.run(() => window.__high)) > 0.3, `jump (${(await p.run(() => window.__high)).toFixed(2)} m)`);
    await sleep(900);
    await hands.boost(true);
    await sleep(250);
    const s3 = await p.state();
    await hands.boost(false);
    await sleep(150);
    say(s3.boosting && !(await p.state()).boosting, 'boost, and it ends with the button');
    for (let i = 0; i < 6; i++) { await hands.boost(true); await hands.beat(); await hands.boost(false); await hands.beat(); }
    const s4 = await p.state();
    say(s4.kicks >= 5, `hammering it adds up (${s4.kicks} kicks)`);

    // ---- holding his breath
    await hands.pause();
    await hands.beat();
    await sleep(100);
    say((await p.state()).phase === 'pause', 'pause');
    await walk(p, hands, 'pause');
    await p.snap(`${kind}-pause`);
    if (await go(p, hands, 'Settings')) {
      for (let k = 0; k < 30 && !(await look(p)).at.startsWith('Effects'); k++) await hands.down();
      await hands.left();
      await hands.beat();
      say((await p.run(() => window.__FEVER_DEBUG__.game.save.settings.sfx)) === 0.8, 'something can be changed there');
      await leave(p, hands, 'pause', 'Settings');
    }
    if (await go(p, hands, 'Take a photograph')) {
      const yaw = () => p.run(() => window.__FEVER_DEBUG__.game.rig.photo?.yaw ?? null);
      const was = await yaw();
      await hands.right();
      await hands.beat();
      const dist = () => p.run(() => window.__FEVER_DEBUG__.game.rig.photo?.dist ?? null);
      const far = await dist();
      await hands.near();
      await hands.beat();
      say(was !== null && (await yaw()) !== was && (await dist()) < far, `the camera goes round him, and closer (${far} to ${await dist()} m)`);
      await leave(p, hands, 'pause');
    }
    for (let k = 0; k < 12 && !(await look(p)).at.startsWith('Exhale'); k++) await hands.up();
    await p.run(() => (window.__high = 0));
    await hands.hold(true);
    say(await p.until(() => window.__FEVER_DEBUG__.game.phase === 'drive', 3000), 'and on');
    await sleep(400);
    const s5 = await p.state();
    say((await p.run(() => window.__high)) < 0.05 && !s5.boosting, `the button that pressed "Exhale" does not jump (${(await p.run(() => window.__high)).toFixed(2)} m)`);
    await hands.hold(false);
    await hands.beat();
    await hands.pause();
    await hands.beat();
    await sleep(100);
    await hands.no();
    await hands.beat();
    await sleep(100);
    say((await p.state()).phase === 'drive', 'back leaves the pause');
    if ((await p.state()).phase === 'drive') await hands.pause();
    await hands.beat();
    await sleep(100);
    await go(p, hands, 'Leave for now');
    await sleep(200);
    say((await p.screen()) === 'title', 'and home');
    say(p.wrong.length === 0, `no errors${p.wrong.length ? `: ${p.wrong[0].slice(0, 300)}` : ''}`);
    await p.context().close();
  }

  // ---- coming and going
  if (wants('plug')) {
    console.log('-- a pad that comes late, and one that dies');
    const p = await visit({}, { plugged: false });
    await p.ready();
    await p.run(() => window.__FEVER_DEBUG__.night(2, 1));
    await p.empty();
    await p.until(() => window.__FEVER_DEBUG__.sim.tick > 20);
    await p.run(() => (window.__pads[1] = window.__pad(1)));
    const x0 = (await p.state()).x;
    await p.stick(0.9, 0, 1);
    await sleep(600);
    const late = await p.state();
    say(late.x > x0 + 0.8 && late.pad, `plugged in on the road, it steers at once (${x0.toFixed(1)} to ${late.x.toFixed(1)} m)`);
    await p.button(RT, true, 1);
    await p.button(LEFT, true, 1);
    await sleep(200);
    await p.run(() => (window.__pads[1] = null));
    await p.seen();
    await sleep(120);
    const gone = await p.state();
    say(gone.down.length === 0, `gone in the middle of it, nothing stays pressed (${gone.down.join(', ') || 'nothing'})`);
    say(gone.phase === 'pause' && !gone.pad, `the dream waits for him, and speaks of keys (${gone.phase})`);
    if (gone.phase === 'pause') await p.keyboard.press('Enter');
    await sleep(700);
    const [y0, wheel] = [await p.state(), await p.run(() => window.__FEVER_DEBUG__.game.input.take())];
    await sleep(500);
    const y1 = await p.state();
    say(y1.phase === 'drive' && !y1.boosting && wheel.steer === 0 && !wheel.boost && Math.abs(y1.x - y0.x) < 0.6, `the car goes straight on without it (${y0.x.toFixed(1)} to ${y1.x.toFixed(1)} m, wheel ${wheel.steer})`);
    // The same pad again, on another place.
    await p.run(() => (window.__pads[0] = window.__pad(0)));
    await p.button(RT, true);
    await sleep(200);
    say((await p.state()).boosting, 'plugged in again, it works again');
    await p.button(RT, false);
    await p.seen();
    // Something that calls itself a gamepad and is none, and a second pad that lies on the table.
    await p.run(() => { window.__pads[0] = Object.assign(window.__pad(0, ''), { axes: [-1, -1, 0, 0] }); window.__pads[1] = window.__pad(1); window.__pads[2] = window.__pad(2); });
    await sleep(700);
    const z = await p.state();
    say(z.phase === 'drive' && Math.abs((await p.run(() => window.__FEVER_DEBUG__.game.input.take())).steer) < 0.01, 'a dongle that claims to be a gamepad does not steer');
    await p.button(RT, true, 2);
    await sleep(200);
    say((await p.state()).boosting, 'of two pads the one that is used counts');
    await p.button(RT, false, 2);
    await p.seen();
    // A stick that does not quite come back to the middle.
    await p.stick(0.21, 0, 2);
    await p.seen();
    await p.keyboard.press('KeyD');
    await sleep(150);
    say(!(await p.state()).pad, 'a worn stick does not talk over the keyboard');
    // From one hand into the other, in the middle of a sentence
    await p.stick(0, 0, 2);
    await p.run(() => window.__FEVER_DEBUG__.start('HANDS:3', 9, 'lesson'));
    await p.until(() => document.querySelector('.teach.on'), 6000);
    const told = () => p.run(() => document.querySelector('.teach').textContent);
    const t0 = await told();
    await p.stick(0.6, 0, 2);
    await sleep(150);
    await p.stick(0, 0, 2);
    const t1 = await told();
    await p.keyboard.press('KeyA');
    await sleep(150);
    const t2 = await told();
    say(/ or A/.test(t0) && /Pad ←/.test(t1) && !/Enter/.test(t1) && t2 === t0, `the lesson changes its words with the hands (${t0.slice(0, 32)}, ${t1.slice(0, 32)}, ${t2.slice(0, 32)})`);
    await p.run(() => document.querySelector('#ui').dispatchEvent(new PointerEvent('pointerdown', { pointerType: 'touch', pointerId: 7, clientX: 100, clientY: 400, bubbles: true })));
    await p.run(() => document.querySelector('#ui').dispatchEvent(new PointerEvent('pointerup', { pointerType: 'touch', pointerId: 7, bubbles: true })));
    const h0 = await p.run(() => window.__FEVER_DEBUG__.game.input.hands);
    await p.tap(X, 2);
    say(h0 === 'touch' && (await p.run(() => window.__FEVER_DEBUG__.game.input.hands)) === 'pad', 'a pad next to a touch screen is believed as well');
    say(p.wrong.length === 0, `no errors${p.wrong.length ? `: ${p.wrong[0].slice(0, 300)}` : ''}`);
    await p.context().close();
  }

  // ---- corners
  if (wants('odd')) {
    console.log('-- corners');
    const p = await visit({ nights: 1, memories: ['cereal', 'fort'], seen: { cereal: 2, fort: 1, jelly: 1 } });
    const hands = HANDS.pad(p);
    const keys = HANDS.keys(p);
    await p.ready();
    await sleep(300);
    await p.tap(DOWN);
    await p.tap(UP);
    say((await p.run(() => window.__FEVER_DEBUG__.audio().state)) !== 'none', 'a pad wakes the sound as well');
    // Words on buttons
    const caps = () => p.run(() => [...document.querySelectorAll('.layer kbd')].filter((k) => k.offsetParent).map((k) => k.textContent).join(' '));
    await go(p, hands, 'Settings');
    const [c0] = [await caps()];
    await p.keyboard.press('ArrowDown');
    await sleep(80);
    const c1 = await caps();
    await p.tap(UP);
    await sleep(80);
    say(c0 === 'B' && c1 === 'Esc' && (await caps()) === 'B', `the caps on the buttons follow the hands (${c0}, ${c1}, ${await caps()})`);

    // Slots
    await go(p, hands, 'Controls');
    const said = () => p.run(() => document.querySelector('.said').textContent);
    const jump = () => p.run(() => window.__FEVER_DEBUG__.game.save.settings.controls.jump.join());
    const focus = (label) => p.run((label) => document.querySelector(`[aria-label="${label}"]`).focus(), label);
    const listening = () => p.run(() => document.querySelectorAll('.listening').length);
    await focus('Jump, key 3');
    await p.tap(A);
    await sleep(120);
    await p.tap(A);
    await sleep(120);
    say((await listening()) === 0 && (await p.screen()) === 'controls', `a slot for keys lets go of somebody who only has a pad (${await said()})`);
    await p.keyboard.press('Escape');
    await sleep(60);
    if ((await p.screen()) !== 'controls') await go(p, keys, 'Controls');
    await focus('Jump, gamepad');
    await p.tap(A);
    await sleep(120);
    await p.button(B, true);
    for (let k = 0; k < 6; k++) await p.seen();
    await p.button(B, false);
    await p.seen();
    say((await jump()).endsWith('Pad1') && (await listening()) === 0 && (await p.screen()) === 'controls', `a button given to jump does nothing else on the way (${await jump()}, ${await p.screen()})`);
    if ((await p.screen()) !== 'controls') await go(p, keys, 'Controls');
    await focus('Jump, gamepad');
    await p.tap(A);
    await sleep(120);
    await p.button(A, true);
    for (let k = 0; k < 12; k++) await p.seen();
    await p.button(A, false);
    await sleep(120);
    say((await jump()).endsWith('Pad0') && (await listening()) === 0, `nor does it open the slot again (${await said()})`);
    await p.keyboard.press('Escape');
    while ((await p.screen()) !== 'title') { await p.keyboard.press('Escape'); await sleep(60); }

    // A door, and out again
    await go(p, hands, 'Doors and dreams');
    const door = await p.run(() => window.__FEVER_DEBUG__.flips().find((f) => f.id === 'cereal').name);
    await go(p, hands, door);
    say(await p.until(() => (window.__FEVER_DEBUG__.game.cinema?.t ?? 0) > 0.5, 45000), 'a door can be opened from the list');
    const ask = await p.run(() => document.querySelector('.subs > small').textContent);
    say(/^A\b.*\bB\b/.test(ask), `it says how to go on (${ask})`);
    await p.tap(B);
    await sleep(400);
    say((await p.screen()) === 'codex', 'B is enough of it');
    await p.tap(B);
    await sleep(200);
    say((await p.screen()) === 'title', `and the list can still be left (${await p.screen()})`);
    if ((await p.screen()) !== 'title') await p.run(() => window.__FEVER_DEBUG__.game.rest('rest')), await p.run(() => window.__FEVER_DEBUG__.game.rest('title'));

    // Links
    await go(p, keys, 'Settings');
    await go(p, keys, 'Small print');
    for (let k = 0; k < 8 && (await look(p)).at !== 'Licences'; k++) await p.keyboard.press('ArrowDown');
    const opened = p.context().waitForEvent('page', { timeout: 3000 }).then(async (q) => { await q.waitForLoadState().catch(() => {}); const u = q.url(); await q.close(); return u; }, () => 'nothing');
    await p.keyboard.press('Enter');
    const where = await opened;
    say(/THIRD-PARTY/.test(where), `Enter on "Licences" opens the licences (${where})`);

    // A click beside everything
    await p.keyboard.press('Escape');
    const kept = (await look(p)).at;
    await p.mouse.click(8, 300);
    await sleep(80);
    const l = await look(p);
    say(l.why === '' && l.at === kept, `a click beside everything does not let go of what was chosen (${l.at || l.why})`);
    await p.run(() => document.activeElement.blur());
    const calm = await p.run(() => window.__FEVER_DEBUG__.game.save.settings.calm);
    await p.keyboard.press('Enter');
    await sleep(80);
    say((await p.run(() => window.__FEVER_DEBUG__.game.save.settings.calm)) === calm && (await look(p)).at === kept, `with nothing chosen, Enter first shows where he is (${(await look(p)).at || (await look(p)).why})`);
    while ((await p.screen()) !== 'title') { await p.keyboard.press('Escape'); await sleep(60); }
    await p.mouse.move(640, 700);

    // Presets change while the pad is in use
    await go(p, hands, 'Settings');
    for (let k = 0; k < 30 && !(await look(p)).at.startsWith('Picture'); k++) await p.tap(DOWN);
    await p.button(RIGHT, true);
    const alive = (await p.until(() => window.__FEVER_DEBUG__.game.phase === 'boot', 4000)) && (await p.seen(300)) && (await p.run(() => window.__FEVER_DEBUG__.game.phase)) === 'boot';
    await p.button(RIGHT, false);
    say(alive, 'it still listens while another picture quality is being built');
    await p.until(() => window.__FEVER_DEBUG__.game.phase === 'title', 45000);
    while ((await p.screen()) !== 'title') { await p.keyboard.press('Escape'); await sleep(60); }

    // A small frame, as on a page with things beside it: whatever a screen begins with can be seen.
    await p.setViewportSize({ width: 800, height: 450 });
    const hidden = [];
    for (const way of [['Five nights'], ['Just dream'], ['Just dream', 'Dream code'], ['Doors and dreams'], ['Doors and dreams', 'The shelf'], ['Settings'], ['Settings', 'Controls'], ['Settings', 'Small print']]) {
      for (const b of way) await go(p, keys, b);
      await sleep(80);
      const f = await look(p);
      if (f.why) hidden.push(`${way.at(-1)}, ${f.at}: ${f.why}`);
      for (let k = 0; k < 5 && (await p.screen()) !== 'title'; k++) { await p.keyboard.press('Escape'); await sleep(60); const b = await look(p); if (b.why) hidden.push(`back from ${way.at(-1)}, ${b.at}: ${b.why}`); }
    }
    say(hidden.length === 0, `in a small frame it is seen what is chosen${hidden.length ? `: ${hidden.join('; ')}` : ''}`);
    await p.setViewportSize({ width: 1280, height: 720 });

    // The end of an endless dream
    await p.run(() => { const d = window.__FEVER_DEBUG__; d.start('PAD-OVER'); });
    await p.until(() => window.__FEVER_DEBUG__.sim.tick > 30 && window.__FEVER_DEBUG__.game.phase === 'drive');
    await p.run(() => { const s = window.__FEVER_DEBUG__.sim; s.immortal = false; s.lucidity = 0; s.hurt(); });
    await p.until(() => document.body.dataset.screen === 'over', 15000);
    await sleep(900);
    await walk(p, hands, 'almost awake');
    await p.snap('over');
    await leave(p, hands, 'title');
    say((await p.screen()) === 'title', 'B goes back to bed');

    // The end of a night
    await p.run(() => { const d = window.__FEVER_DEBUG__; d.immortal(true); d.night(1, 6); d.autopilot(true); });
    await p.until(() => window.__FEVER_DEBUG__.sim.final, 30000);
    await sleep(1200);
    await p.run(() => { const s = window.__FEVER_DEBUG__.sim; while (s.bossHp > 0) s.hurtBoss(); });
    await p.until(() => document.body.dataset.screen === 'night' || (window.__FEVER_DEBUG__.game.cinema?.t ?? 0) > 1, 30000);
    for (let k = 0; k < 6 && (await p.screen()) !== 'night'; k++) { await p.tap(A); await sleep(250); }
    await sleep(1000);
    await walk(p, hands, 'after a night');
    await p.snap('night');
    await leave(p, hands, 'title');
    say((await p.screen()) === 'title', 'B rests');

    // The very end
    await p.run(() => window.__FEVER_DEBUG__.game.setPhase('ending'));
    await p.until(() => (window.__FEVER_DEBUG__.game.cinema?.t ?? 0) > 0.5, 45000);
    for (let k = 0; k < 6 && (await p.screen()) !== 'ending'; k++) { await p.tap(A); await sleep(250); }
    await sleep(500);
    await walk(p, hands, 'the credits');
    await leave(p, hands, 'title');
    say((await p.screen()) === 'title', 'B gets up');
    say(p.wrong.length === 0, `no errors${p.wrong.length ? `: ${p.wrong[0].slice(0, 300)}` : ''}`);
    await p.context().close();
  }
}, { query: '', limit: 290, width: 1280, height: 720 });
if (names.length) await sheet('pad', 3, names, 640);
console.log(bad ? `${bad} FAILED` : 'all well');
process.exitCode ||= bad ? 1 : 0;
