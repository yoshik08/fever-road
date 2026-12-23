// The things a player meets: first launch and lesson, controls, windows, and the way home. `node tests/story.mjs lesson` runs one part.
import { session, shot, sleep } from './harness.mjs';
import { sheet } from './sheet.mjs';

const part = process.argv[2];
const fail = [];
const expect = (ok, t) => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${t}`);
  if (!ok) fail.push(t);
};
const tools = (page, prefix) => {
  const names = [];
  return {
    names,
    run: (fn, a) => page.evaluate(fn, a),
    snap: async (n) => {
      await shot(page, `${prefix}-${n}`);
      names.push({ file: `${prefix}-${n}`, label: n });
    },
    screen: () => page.evaluate(() => document.querySelector('.layer:not(.fake)').className.replace('layer ', '')),
    phase: () => page.evaluate(() => window.__FEVER_DEBUG__.game.phase),
  };
};

const parts = {
  async lesson() {
    const all = [];
    const { errors } = await session(async (page) => {
      const { names, run, snap, screen, phase } = tools(page, 'lesson');
      await sleep(500);
      await page.keyboard.press('Enter');
      await sleep(500);
      await snap('title-first-time');
      await page.keyboard.press('Enter');
      expect(await run(() => window.__FEVER_DEBUG__.until(() => (window.__FEVER_DEBUG__.game.cinema?.t ?? 0) > 2, 20000)), 'the first "Fall asleep" plays the opening');
      await snap('opening');
      await page.keyboard.press('Space');
      await sleep(250);
      expect((await phase()) === 'film' && (await screen()) === 'film', 'one key asks, it does not skip');
      await page.keyboard.press('Space');
      await sleep(500);
      expect((await phase()) === 'drive' && (await run(() => window.__FEVER_DEBUG__.game.mode)) === 'lesson', 'the second key skips it, and the lesson starts');
      expect(await run(() => JSON.parse(localStorage.getItem('fever-road')).opened), 'the opening is not shown twice');
      const seen = [];
      const end = Date.now() + 75000;
      await run(() => window.__FEVER_DEBUG__.autopilot(true));
      let held = false;
      while (Date.now() < end) {
        const s = await run(() => ({ step: window.__FEVER_DEBUG__.sim.lesson.step, over: window.__FEVER_DEBUG__.sim.lesson.over, i: window.__FEVER_DEBUG__.sim.flip.plan.index }));
        if (s.step && !seen.includes(s.step)) {
          seen.push(s.step);
          await sleep(s.step === 'ramp' || s.step === 'window' ? 1500 : 700);
          await snap(s.step);
        }
        if (s.step === 'boost' && !held) {
          // The sleepwalker never boosts by itself, so this one is done with the real key.
          held = true;
          await run(() => window.__FEVER_DEBUG__.autopilot(false));
          await page.mouse.move(600, 400);
          await page.mouse.down({ button: 'right' });
          await sleep(1500);
          await page.mouse.up({ button: 'right' });
          await run(() => window.__FEVER_DEBUG__.autopilot(true));
        }
        if (s.i > 0) break;
        await sleep(120);
      }
      expect(seen.join() === 'steer,jump,boost,near,ramp,eyes,fever,window', `every step comes up and can be finished (${seen.join(', ')})`);
      await sleep(1500);
      const after = await run(() => ({ i: window.__FEVER_DEBUG__.sim.flip.plan.index, taught: JSON.parse(localStorage.getItem('fever-road')).taught, panel: document.querySelector('.teach').className }));
      expect(after.i === 1 && after.taught && after.panel === 'teach', 'a real dream follows by itself, and the lesson is remembered');
      await snap('first-dream');
      all.push(...names);
    }, { width: 1440, height: 810, limit: 100, save: { noticed: false, taught: false, opened: false } });
    await sheet('story-lesson', 3, all, 640);
    return errors;
  },

  async controls() {
    const all = [];
    const { errors } = await session(async (page) => {
      const { names, run, snap, screen, phase } = tools(page, 'controls');
      const key = (a) => run((a) => JSON.parse(localStorage.getItem('fever-road')).settings.controls[a], a);
      const slot = (a, i) => page.locator(`.bind:has(> span:text-is("${a}")) .slot`).nth(i);
      const d = '__FEVER_DEBUG__';
      await run((d) => window[d].immortal(true), d);
      await sleep(300);
      // Title: arrow keys to Settings, then Controls.
      for (let i = 0; i < 4; i++) await page.keyboard.press('ArrowDown');
      await page.keyboard.press('Enter');
      await sleep(150);
      await snap('settings');
      await page.locator('button:has-text("every key, and a spare")').click();
      await sleep(150);
      expect((await screen()) === 'controls', 'Settings leads to Controls');
      await snap('controls');
      await slot('Boost', 2).click();
      await sleep(120);
      await snap('listening');
      await page.keyboard.press('KeyE');
      await sleep(80);
      expect((await key('boost'))[2] === 'KeyE', 'a key can be put in a spare slot');
      await slot('Jump', 1).click();
      await sleep(120);
      await page.mouse.click(700, 60, { button: 'middle' });
      await sleep(80);
      expect((await key('jump'))[1] === 'Mouse1', 'so can a mouse button');
      await slot('Steer left', 2).click();
      await sleep(120);
      // Left click is taken by Jump: it moves, and the click must not open another slot.
      await slot('Photograph', 0).click();
      await sleep(120);
      const said = await run(() => document.querySelector('.said').textContent);
      expect((await key('left'))[2] === 'Mouse0' && !(await key('jump')).includes('Mouse0') && /no longer does "jump"/.test(said), `a key in use moves over and says so (${said})`);
      expect((await run(() => document.querySelector('.listening'))) === null, 'and the same click does not open the slot under it');
      await slot('Pause', 0).click();
      await sleep(120);
      await page.keyboard.press('Enter');
      expect(/taken by the menus/.test(await run(() => document.querySelector('.said').textContent)), 'Enter cannot be given away');
      await page.keyboard.press('Escape');
      await sleep(80);
      expect((await screen()) === 'controls' && (await key('pause'))[0] === 'KeyP', 'Escape only cancels the slot');
      await slot('Pause', 0).click();
      await sleep(120);
      await page.keyboard.press('Delete');
      expect(/needs at least one key/.test(await run(() => document.querySelector('.said').textContent)), 'the last key cannot be removed');
      await page.keyboard.press('Escape');
      await snap('changed');
      await page.keyboard.press('Escape');
      await page.keyboard.press('Escape');
      await sleep(150);
      // Drive with the new keys, then with the defaults and the mouse.
      const drive = async () => {
        await run((d) => window[d].start('KEYS:3'), d);
        await sleep(350);
      };
      const car = () => run((d) => ({ x: window[d].sim.car.x, y: window[d].sim.car.y, boost: window[d].sim.car.boosting }), d);
      await drive();
      await page.keyboard.down('KeyE');
      await sleep(120);
      expect((await car()).boost, 'the new key boosts');
      await page.keyboard.up('KeyE');
      await page.keyboard.down('ShiftLeft');
      await sleep(120);
      expect((await car()).boost, 'and Shift still does as well');
      await page.keyboard.up('ShiftLeft');
      await run((d) => {
        window[d].game.save.settings.controls = {};
        window[d].game.applyControls();
      }, d);
      await drive();
      await page.mouse.move(700, 400);
      await page.mouse.down({ button: 'right' });
      await sleep(120);
      expect((await car()).boost, 'right click boosts out of the box');
      await page.keyboard.down('ShiftRight');
      await page.mouse.up({ button: 'right' });
      await sleep(80);
      expect((await car()).boost, 'letting one of two held buttons go keeps the boost');
      await page.keyboard.up('ShiftRight');
      await sleep(80);
      expect(!(await car()).boost, 'letting both go ends it');
      await page.mouse.down();
      await sleep(130);
      const up = await car();
      await page.mouse.up();
      expect(up.y > 0.4, `left click jumps (${up.y.toFixed(2)} m)`);
      expect((await phase()) === 'drive', 'and the mouse opens nothing by accident');
      await page.keyboard.press('KeyP');
      await sleep(150);
      await snap('pause');
      await run((d) => window[d].start('SKIP:3', 9, 'lesson'), d);
      await sleep(300);
      await page.keyboard.press('Space');
      await sleep(250);
      expect(!(await run((d) => window[d].sim.lesson.over, d)), 'Space jumps in the lesson, it does not skip it');
      await page.keyboard.press('Enter');
      expect(await run((d) => window[d].until(() => window[d].sim.flip.plan.index === 1, 15000), d), 'Enter does skip it, straight into a real dream');
      all.push(...names);
    }, { width: 1440, height: 810, limit: 45 });
    await sheet('story-controls', 2, all, 900);
    return errors;
  },

  async home() {
    const all = [];
    const { errors } = await session(async (page) => {
      const { names, run, snap, screen, phase } = tools(page, 'home');
      await sleep(600);
      await snap('title-23-lit');
      await run(async () => {
        const d = window.__FEVER_DEBUG__;
        d.immortal(true);
        d.start('WINDOW:9');
        d.autopilot(true);
        await d.flip(window.__last, [], { cut: true, duration: 40 });
        const e = () => d.sim.entities.find((e) => e.kind === 'memory');
        while (!e() || e().s - d.sim.car.s > 95) d.skip(d.sim.flip.t + 0.05);
      });
      await sleep(350);
      await snap('window-ahead');
      await run(() => window.__FEVER_DEBUG__.until(() => window.__FEVER_DEBUG__.sim.flip.remembered, 6000));
      await sleep(900);
      await snap('memory');
      const lit = await run(() => JSON.parse(localStorage.getItem('fever-road')).memories.length);
      expect(lit === 24, `a window is saved the moment it is reached (${lit})`);
      await run(async () => {
        const d = window.__FEVER_DEBUG__;
        d.immortal(false);
        d.sim.lucidity = 0;
        d.sim.hurt();
        await d.until(() => d.game.phase === 'over', 5000);
      });
      await sleep(1600);
      await snap('over');
      await page.locator('button:has-text("Drive home")').click();
      await sleep(600);
      expect((await run(() => window.__FEVER_DEBUG__.game.mode)) === 'homeward', 'with 24 windows lit there is a way home');
      await run(async () => {
        const d = window.__FEVER_DEBUG__;
        d.autopilot(true);
        await d.until(() => d.sim.flip.def.id === 'morning', 20000);
      });
      await sleep(3600);
      await snap('morning');
      for (const [t, n] of [[27.5, 'road'], [52, 'further'], [66.5, 'house-ahead']]) {
        await run((t) => window.__FEVER_DEBUG__.skip(t), t);
        await sleep(1100);
        await snap(n);
      }
      await run(() => window.__FEVER_DEBUG__.until(() => window.__FEVER_DEBUG__.game.parked >= 0, 25000));
      await sleep(700);
      await snap('parked');
      await run(() => window.__FEVER_DEBUG__.until(() => window.__FEVER_DEBUG__.game.phase === 'ending', 15000));
      await sleep(600);
      await page.keyboard.press('Space');
      await sleep(300);
      expect((await phase()) === 'ending' && (await screen()) === 'ending', 'the car parks and the story ends');
      await snap('ending');
      await page.keyboard.press('Enter');
      await sleep(400);
      await snap('credits');
      await page.keyboard.press('Enter');
      await sleep(1200);
      expect((await phase()) === 'title' && (await run(() => JSON.parse(localStorage.getItem('fever-road')).home)) === 1, 'and leads back to the title');
      await snap('title-after');
      await page.keyboard.press('ArrowDown');
      all.push(...names);
    }, {
      width: 1440, height: 810, limit: 100,
      init: `window.__last='origami';`,
      save: { memories: ['jelly', 'iris', 'canyon', 'piano', 'cereal', 'drowned', 'wax', 'clocks', 'storm', 'market', 'parlour', 'office', 'molar', 'pulse', 'knit', 'pinball', 'library', 'fungus', 'suburb', 'voxel', 'ink', 'balloons', 'gears'], heard: [1, 3, 6, 9, 12, 15, 18, 21], runs: 31, shards: 80, seen: Object.fromEntries(['jelly', 'iris', 'canyon', 'piano'].map((k) => [k, 3])) },
    });
    await sheet('story-home', 3, all, 640);
    return errors;
  },
};

const errors = [];
for (const [name, fn] of Object.entries(parts)) if (!part || part === name) errors.push(...(await fn()));
if (errors.length) console.log(`ERRORS\n${errors.slice(0, 5).join('\n').slice(0, 2500)}`);
process.exitCode = fail.length || errors.length ? 1 : 0;
