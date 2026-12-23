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
      const saved = () => run(() => JSON.parse(localStorage.getItem('fever-road')));
      const until = (fn, ms = 20000) => run(([src, ms]) => window.__FEVER_DEBUG__.until(new Function(`const d = window.__FEVER_DEBUG__; return (${src})(d);`), ms), [String(fn), ms]);
      const skip = async () => {
        await page.keyboard.press('Space');
        await sleep(120);
        await page.keyboard.press('Space');
        await sleep(400);
      };
      await sleep(900);
      await snap('title');
      await page.keyboard.press('ArrowDown');
      await page.keyboard.press('Enter');
      await sleep(1700);
      expect((await screen()) === 'nights', 'the title leads to the five nights');
      await snap('nights');
      await page.keyboard.press('Escape');
      await sleep(150);
      await page.keyboard.press('ArrowUp');
      await page.keyboard.press('Enter');
      await sleep(500);
      const begun = await run(() => { const d = window.__FEVER_DEBUG__; return { p: d.game.phase, m: d.game.mode, n: d.game.night?.n, stop: d.game.stop }; });
      expect(begun.p === 'drive' && begun.m === 'story' && begun.n === 1 && begun.stop === 4, `"Fall asleep" goes on where the night was left (night ${begun.n}, dream ${begun.stop + 1})`);
      await run(() => window.__FEVER_DEBUG__.autopilot(true));
      expect(await until((d) => d.sim.flip.plan.index === 1), 'the dream begins');
      await sleep(2200);
      await snap('drive');
      expect((await saved()).checkpoint?.stop === 4, 'and is saved as the place to go on from');

      // Pulled under, twice: by crashing, and by asking for it
      await run(() => { const d = window.__FEVER_DEBUG__; d.immortal(false); d.sim.score += 5000; d.sim.car.invuln = 0; d.sim.lucidity = 1; d.sim.hurt(); });
      await sleep(330);
      await snap('under');
      const t0 = Date.now();
      expect(await until((d) => d.sim.unders === 4 && !d.sim.awake, 4000), 'three closed eyes pull him under, and the dream starts again');
      const back = await run(() => { const s = window.__FEVER_DEBUG__.sim; return { t: s.flip.t, i: s.flip.plan.index, eyes: s.lucidity, score: Math.round(s.score) }; });
      expect(back.t < 1 && back.i === 1 && back.eyes === 3 && back.score < 7000, `back at the start of the same dream after ${Date.now() - t0 + 330} ms, eyes open, unsaved points gone (${back.score})`);
      await sleep(1700);
      await page.keyboard.press('r');
      expect(await until((d) => d.sim.unders === 5, 3000), 'R starts the dream over');

      // The boss: open doors weaken it, beating it wakes a part of him
      await run(() => { const d = window.__FEVER_DEBUG__; d.immortal(true); d.night(1, 6); d.autopilot(true); });
      expect(await until((d) => d.sim.final), 'the seventh dream is the boss');
      const boss = await run(() => { const s = window.__FEVER_DEBUG__.sim; return { hp: s.bossHp, max: s.bossMax }; });
      expect(boss.max === 4 && boss.hp === 2, `four open doors take two hits off it (${boss.hp} of ${boss.max})`);
      await sleep(2500);
      await snap('boss');
      await run(() => { const s = window.__FEVER_DEBUG__.sim; while (s.bossHp > 0) s.hurtBoss(); });
      expect(await until((d) => (d.game.cinema?.t ?? 0) > 5.2, 25000), 'beating it leads to the bedside');
      await snap('bedside');
      await skip();
      await sleep(2600);
      const after = await saved();
      expect((await screen()) === 'night' && after.nights === 1 && after.checkpoint === null && 'SABCD'.includes(after.results['1'].rank), `then the result: rank ${after.results?.['1']?.rank}, one string less`);
      await snap('result');
      const slip = await run(async () => {
        const d = window.__FEVER_DEBUG__;
        d.start('SLIP:3');
        d.autopilot(false);
        await d.until(() => d.sim.tick > 40);
        return { x: d.sim.car.x, can: d.sim.powers.slip };
      });
      await page.keyboard.down('ArrowRight');
      await page.keyboard.press('KeyE');
      await sleep(230);
      await page.keyboard.up('ArrowRight');
      const moved = await run(() => ({ x: window.__FEVER_DEBUG__.sim.car.x, left: window.__FEVER_DEBUG__.sim.car.charge }));
      expect(slip.can && moved.x - slip.x > 4.5 && moved.left < 1.3, `his hands can slip now (${(moved.x - slip.x).toFixed(1)} m, ${moved.left.toFixed(1)} left)`);

      // The fifth night, the road home, the end
      await run(() => { const d = window.__FEVER_DEBUG__; d.game.save.nights = 4; d.immortal(true); d.night(5, 6); d.autopilot(true); });
      expect(await until((d) => d.sim.final && d.sim.flip.def.id === 'bosslull'), 'the Lull waits at the end of the fifth');
      await sleep(4200);
      await snap('lull');
      await run(() => { const s = window.__FEVER_DEBUG__.sim; while (s.bossHp > 1) s.hurtBoss(); });
      await sleep(1500);
      await snap('lull-beaten');
      await run(() => window.__FEVER_DEBUG__.sim.hurtBoss());
      expect(await until((d) => (d.game.cinema?.t ?? 0) > 2, 25000), 'the last string');
      await snap('last-string');
      await skip();
      expect(await until((d) => d.game.cinema?.film.id === 'doors' && d.game.cinema.t > 1.2, 30000), 'then what is behind the doors of the fifth night');
      await page.keyboard.press('Escape');
      await sleep(500);
      expect((await run(() => window.__FEVER_DEBUG__.game.mode)) === 'homeward', 'then the road home');
      await run(async () => { const d = window.__FEVER_DEBUG__; d.autopilot(true); await d.until(() => d.sim.flip.def.id === 'morning', 20000); });
      await sleep(1500);
      await run(() => window.__FEVER_DEBUG__.skip(66.5));
      await sleep(1100);
      await snap('house-ahead');
      expect(await until((d) => (d.game.cinema?.t ?? 0) > 5, 40000), 'the car parks and he wakes up');
      await snap('awake');
      await skip();
      await sleep(2400);
      expect((await screen()) === 'ending' && (await saved()).home === 1, 'the end is counted');
      await snap('credits');
      await page.keyboard.press('Enter');
      await sleep(1500);
      expect((await phase()) === 'title', 'and leads back to a morning');
      await snap('title-after');
      all.push(...names);
    }, {
      width: 1440, height: 810, limit: 200,
      save: { memories: ['cereal', 'fort', 'suburb', 'parlour'], checkpoint: { night: 1, stop: 4, score: 900, unders: 3, seconds: 100 }, runs: 3, shards: 20, seen: Object.fromEntries(['cereal', 'fort', 'suburb', 'parlour'].map((k) => [k, 3])) },
    });
    await sheet('story-home', 3, all, 640);
    return errors;
  },
  // What he has driven through comes back after the night, and whatever he missed is told by somebody else.
  doors: async () => {
    const all = [];
    const { errors } = await session(async (page) => {
      const { names, run, snap, screen, phase } = tools(page, 'doors');
      const until = (fn, ms = 20000) => run(([src, ms]) => window.__FEVER_DEBUG__.until(new Function(`const d = window.__FEVER_DEBUG__; return (${src})(d);`), ms), [String(fn), ms]);
      const film = () => run(() => { const c = window.__FEVER_DEBUG__.game.cinema; return c ? { id: c.film.id, t: c.t, marks: c.film.marks, who: c.film.lines.map((l) => l.who) } : null; });
      // Through a door, for real
      await run(async () => {
        const d = window.__FEVER_DEBUG__;
        d.immortal(true);
        d.autopilot(true);
        d.night(1, 5);
        await d.until(() => d.sim.flip.plan.index === 1);
        await d.until(() => d.sim.flip.t > 4.6);
        const g = d.sim;
        const e = g.spawn('memory', g.car.s + 90, g.car.x);
        window.__door = e;
      });
      await until((d) => window.__door.hit < 0 && window.__door.s - d.sim.car.s < 26, 6000);
      await snap('ahead');
      await until(() => window.__door.hit >= 0, 5000);
      for (const n of ['smash1', 'smash2', 'smash3']) {
        await snap(n);
        await sleep(30);
      }
      await sleep(600);
      expect(await run(() => window.__FEVER_DEBUG__.game.save.memories.includes('lava')), 'driving through a door opens it for good');
      await snap('smashed');
      await run(() => { const d = window.__FEVER_DEBUG__; d.night(1, 6); });
      await until((d) => d.sim.final);
      await run(() => { const s = window.__FEVER_DEBUG__.sim; while (s.bossHp > 0) s.hurtBoss(); });
      await until((d) => (d.game.cinema?.t ?? 0) > 0.6, 25000);
      await page.keyboard.press('Space');
      await sleep(120);
      await page.keyboard.press('Space');
      await sleep(2600);
      expect((await screen()) === 'night', 'the night is counted');
      await snap('result');
      await page.keyboard.press('Enter');
      expect(await until((d) => d.game.cinema?.film.id === 'doors' && d.game.cinema.t > 0.8, 30000), 'the first button goes behind the doors of the night');
      await snap('opening');
      const f = await film();
      const told = ['cereal', 'fort', 'suburb', 'parlour', 'knit', 'lava'].map((_, i) => f.who[f.marks.map((m, k) => k).indexOf(i)]);
      void told;
      expect(f.marks.length === 6 && f.who.includes('robin') && f.who.includes('lull'), `six chapters, some of them true and some of them not (${f.who.filter((w) => w === 'robin').length} lines of his, ${f.who.filter((w) => w === 'lull').length} of the other one)`);
      await sleep(1500);
      await snap('chapter');
      await page.keyboard.press('Enter');
      expect(await until((d) => d.game.cinema.t > d.game.cinema.film.marks[1], 9000), 'a key goes on to the next door');
      await sleep(2600);
      await snap('second');
      for (let i = 0; i < 4; i++) {
        await page.keyboard.press('Enter');
        await until((d) => d.game.cinema?.wants === null, 9000);
        await sleep(350);
      }
      await sleep(1800);
      await snap('sixth');
      await page.keyboard.press('Escape');
      await sleep(1500);
      expect((await screen()) === 'night' && (await phase()) === 'rest', 'and Escape leads back to the result');
      // All thirty, and a second night
      await run(() => { const d = window.__FEVER_DEBUG__; const s = d.game.save; for (const n of d.nights()) for (const id of n.stops) if (!s.memories.includes(id)) s.memories.push(id); });
      await page.keyboard.press('Escape');
      await sleep(900);
      expect((await phase()) === 'title', 'back to the title');
      await snap('title');
      await page.keyboard.press('ArrowDown');
      await page.keyboard.press('ArrowDown');
      await page.keyboard.press('Enter');
      expect(await until((d) => d.game.cinema?.film.id === 'doors' && d.game.cinema.t > 0.5, 30000), 'the title plays the whole story');
      const whole = await film();
      expect(whole.marks.length === 30 && !whole.who.includes('lull'), `thirty doors, and not one lie left (${whole.marks.length})`);
      await page.keyboard.press('Escape');
      await sleep(1200);
      all.push(...names);
    }, { width: 1440, height: 810, limit: 110, save: { memories: ['cereal', 'suburb'], checkpoint: { night: 1, stop: 5, score: 900, unders: 0, seconds: 100 }, runs: 3, shards: 20, seen: { cereal: 2, fort: 1, suburb: 2 } } });
    await sheet('story-doors', 3, all, 640);
    return errors;
  },
};

const errors = [];
for (const [name, fn] of Object.entries(parts)) if (!part || part === name) errors.push(...(await fn()));
if (errors.length) console.log(`ERRORS\n${errors.slice(0, 5).join('\n').slice(0, 2500)}`);
process.exitCode = fail.length || errors.length ? 1 : 0;
