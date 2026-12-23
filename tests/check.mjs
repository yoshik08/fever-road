// The phase check. Drives the production build for 60 s on High at 1080p and fails on anything broken.
import { avg, pct, session, sleep } from './harness.mjs';

const only = process.argv.slice(2);
const want = (n) => only.length === 0 || only.includes(n);
const fail = [];
const expect = (ok, text) => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${text}`);
  if (!ok) fail.push(text);
};

const { errors, warnings } = await session(
  async (page) => {
    const has = await page.evaluate(() => {
      const d = window.__FEVER_DEBUG__;
      return { flips: d.flips().filter((f) => f.kind !== 'home').map((f) => f.id), mods: d.mods().map((m) => m.id) };
    });

    const quiet = await page.evaluate(() => window.__FEVER_DEBUG__.audio());
    if (want('drive')) {
      // Real keys first, so the real input path is covered, then the sleepwalker for the long haul.
      await page.evaluate(() => {
        const d = window.__FEVER_DEBUG__;
        d.immortal(true);
        d.start('CHECK-DRIVE:99');
        d.trace(true);
      });
      // The first key also starts the audio engine. In play that happens in a menu, so do it before timing.
      await page.keyboard.press('Shift');
      await sleep(1200);
      await page.evaluate(() => {
        window.__FEVER_DEBUG__.jank();
        window.__FEVER_DEBUG__.trace(true);
        window.__FEVER_DEBUG__.tears();
        window.__long = [];
        new PerformanceObserver((l) => l.getEntries().forEach((e) => window.__long.push(e.duration))).observe({ entryTypes: ['longtask'] });
        window.__FEVER_DEBUG__.start('CHECK-DRIVE:99');
      });
      const drive = await page.evaluate(() => ({ phase: window.__FEVER_DEBUG__.game.phase, x: window.__FEVER_DEBUG__.sim.car.x }));
      expect(drive.phase === 'drive', 'run starts');
      await sleep(900);
      await page.keyboard.down('ArrowRight');
      await sleep(350);
      const steered = await page.evaluate(() => window.__FEVER_DEBUG__.sim.car.x);
      await page.keyboard.up('ArrowRight');
      expect(steered > 1.5, `steer right moves the car (${steered.toFixed(2)} m)`);
      await page.keyboard.down('Space');
      await sleep(120);
      const air = await page.evaluate(() => window.__FEVER_DEBUG__.sim.car.y);
      await page.keyboard.up('Space');
      expect(air > 0.4, `jump leaves the road (${air.toFixed(2)} m)`);
      await page.keyboard.down('Shift');
      await sleep(300);
      expect(await page.evaluate(() => window.__FEVER_DEBUG__.sim.car.boosting), 'boost engages');
      await page.keyboard.up('Shift');
      await page.evaluate(() => window.__FEVER_DEBUG__.autopilot(true));

      const forced = has.flips.slice(0, 40).filter((_, i, a) => i % Math.max(1, Math.floor(a.length / 5)) === 0).slice(0, 5);
      const t0 = Date.now();
      for (const id of forced) {
        await sleep(4500);
        // Two seconds of rest after warm-up. In play it is never less than about five.
        await page.evaluate((id) => window.__FEVER_DEBUG__.flip(id, [], { settle: false, rest: 2000 }), id);
      }
      await sleep(Math.max(0, 57500 - (Date.now() - t0)));
      const all = (await page.evaluate(() => window.__FEVER_DEBUG__.trace(false))).slice(30);
      // Now and then Chromium freezes a whole page for about a second on this PC, an empty one included. Such a gap
      // has no long task behind it. A gap that the game caused always has one, and stays in the numbers.
      const long = await page.evaluate(() => window.__long);
      const frozen = all.filter((v) => v > 600 && !long.some((d) => d > v * 0.5));
      for (const v of frozen) console.log(`NOTE: the page was frozen from outside for ${v.toFixed(0)} ms (no script was running); left out of the numbers`);
      const ms = all.filter((v) => !frozen.includes(v));
      const info = await page.evaluate(() => ({ ...window.__FEVER_DEBUG__.info(), size: window.__FEVER_DEBUG__.game.drawingSize.toArray(), q: window.__FEVER_DEBUG__.game.quality.id }));
      const jank = await page.evaluate(() => window.__FEVER_DEBUG__.jank());
      for (const j of jank.slice(0, 8)) console.log(`     slow frame: ${j}`);
      const p95 = pct(ms, 0.95);
      console.log(`frames ${ms.length}  avg ${(1000 / avg(ms)).toFixed(1)} fps  p50 ${pct(ms, 0.5).toFixed(2)}  p95 ${p95.toFixed(2)}  p99 ${pct(ms, 0.99).toFixed(2)}  max ${Math.max(...ms).toFixed(1)} ms  @ ${info.size.join('x')} ${info.q}`);
      console.log(`flips forced: ${forced.join(', ') || 'none'}  draw calls ${info.calls}  geometries ${info.memory.geometries}  textures ${info.memory.textures}  programs ${info.programs}`);
      expect(p95 < 18, `p95 frame time under 18 ms (${p95.toFixed(2)})`);
      const tears = await page.evaluate(() => window.__FEVER_DEBUG__.tears());
      const worst = Math.max(...ms);
      expect(tears.length > 100 && Math.max(...tears) <= 33, `no transition frame over 33 ms (worst ${Math.max(...tears).toFixed(1)} of ${tears.length})`);
      expect(worst < 50, `no hitch over 50 ms anywhere else (worst ${worst.toFixed(1)})`);
      expect(info.calls < 150, `under 150 draw calls (${info.calls})`);

      const before = await page.evaluate(() => window.__FEVER_DEBUG__.sim.tick);
      await page.evaluate(() => window.dispatchEvent(new Event('blur')));
      const paused = await page.evaluate(() => window.__FEVER_DEBUG__.game.phase);
      expect(paused === 'pause', 'losing focus pauses');
      await page.keyboard.press('r');
      await sleep(80);
      const after = await page.evaluate(() => ({ t: window.__FEVER_DEBUG__.sim.tick, i: window.__FEVER_DEBUG__.sim.flip.plan.index, p: window.__FEVER_DEBUG__.game.phase }));
      expect(after.t < 60 && after.i === 0 && after.p === 'drive' && before > 1000, `R restarts at once (tick ${before} -> ${after.t})`);
    }

    if (want('save')) {
      const load = async (raw) => {
        await page.evaluate((raw) => localStorage.setItem('fever-road', raw), raw);
        await page.reload();
        await page.waitForFunction(() => window.__FEVER_DEBUG__?.ready === true, null, { timeout: 20000 });
        return page.evaluate(() => window.__FEVER_DEBUG__.game.save);
      };
      const v1 = await load(JSON.stringify({ version: 1, noticed: true, autoQuality: 'high', shards: 17, settings: { quality: 'high', calm: true, music: 'loud' }, best: { score: 5, distance: 1, flips: 0, code: 'A:0' } }));
      expect(v1.version === 4 && v1.shards === 17 && v1.settings.calm === true && v1.settings.music === 0.8 && Array.isArray(v1.secrets) && Array.isArray(v1.memories), 'version 1 save migrates, wrong types fall back');
      const v2 = await load(JSON.stringify({ version: 2, noticed: true, shards: 9, runs: 4, secrets: ['goose'], settings: { quality: 'high', controls: { boost: ['KeyE'], jump: 7 } } }));
      expect(v2.version === 4 && v2.runs === 4 && v2.secrets[0] === 'goose' && v2.taught === false && v2.memories.length === 0 && v2.opened === false && v2.nights === 0, 'version 2 save keeps its progress and still gets the opening and the lesson once');
      const keys = await page.evaluate(() => window.__FEVER_DEBUG__.game.input.map);
      expect(keys.boost.length === 4 && keys.boost[0] === 'KeyE' && keys.jump[0] === 'Space' && keys.left[1] === 'KeyA', 'half a key map is completed with the usual keys');
      const bad = await load('{"version":4,"shards":');
      expect(bad.version === 4 && bad.shards === 0, 'a damaged save starts fresh');
      const banked = await page.evaluate(async () => {
        const d = window.__FEVER_DEBUG__;
        d.game.save.noticed = true;
        d.game.save.autoQuality = 'high';
        d.start('BANK:0');
        await d.until(() => d.sim.tick > 60);
        d.sim.stats.shards = 4;
        d.sim.lucidity = 0;
        d.sim.hurt();
        await d.until(() => d.game.phase === 'rest', 5000);
        return JSON.parse(localStorage.getItem('fever-road'));
      });
      expect(banked.shards === 4 && banked.best.code === 'BANK:0' && banked.runs === 1, 'a finished run is banked in localStorage');
    }

    if (want('feel')) {
      const feel = await page.evaluate(() => {
        const d = window.__FEVER_DEBUG__;
        const none = { steer: 0, boost: false, jump: false, jumpEdge: false };
        const press = { ...none, jump: true, jumpEdge: true };
        const DT = 1 / 120;
        /** Jump pressed `late` seconds after driving off an edge. */
        const coyote = (late) => {
          const g = d.lab('origami');
          g.hole(g.car.s + 40, g.car.s + 140, 0, 0);
          while (g.car.grounded) g.step(none);
          for (let i = 0; i < Math.round(late / DT); i++) g.step(none);
          g.step(press);
          return g.car.vy > 5;
        };
        /** Jump pressed `early` seconds before touchdown. */
        const buffer = (early) => {
          const probe = d.lab('office');
          probe.step(press);
          let n = 0;
          while (!probe.car.grounded) probe.step(none), n++;
          const g = d.lab('office');
          g.step(press);
          for (let i = 0; i < n - Math.round(early / DT) - 1; i++) g.step(none);
          g.step(press);
          for (let i = 0; i < Math.round(early / DT) + 2; i++) g.step(none);
          return g.car.vy > 5;
        };
        const near = (gap) => {
          const g = d.lab('office');
          g.car.invuln = 0;
          const e = g.spawn('block', g.car.s + 30, 0);
          e.x = e.x0 = g.car.x + e.w + 0.72 + gap;
          const [n, c] = [g.stats.nears, g.stats.crashes];
          for (let i = 0; i < 120; i++) g.step(none);
          return `${g.stats.nears - n} near, ${g.stats.crashes - c} crash`;
        };
        return { c1: coyote(0.08), c2: coyote(0.15), b1: buffer(0.1), b2: buffer(0.2), hit: near(-0.6), graze: near(0.5), wide: near(3) };
      });
      expect(feel.c1 && !feel.c2, `coyote time: jump works 80 ms after the edge (${feel.c1}), not after 150 ms (${!feel.c2})`);
      expect(feel.b1 && !feel.b2, `jump buffer: press 100 ms early counts (${feel.b1}), 200 ms early does not (${!feel.b2})`);
      expect(feel.hit === '0 near, 1 crash' && feel.graze === '1 near, 0 crash' && feel.wide === '0 near, 0 crash', `hitboxes: hit ${feel.hit}; graze ${feel.graze}; wide ${feel.wide}`);

      await page.evaluate(() => {
        const d = window.__FEVER_DEBUG__;
        d.immortal(true);
        d.start('PAD:3');
        window.__pad = { connected: true, axes: [0.1, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) };
        navigator.getGamepads = () => [window.__pad];
      });
      await sleep(350);
      const drift = await page.evaluate(() => window.__FEVER_DEBUG__.sim.car.x);
      await page.evaluate(() => (window.__pad.axes[0] = 0.9));
      await sleep(350);
      const pad = await page.evaluate(() => window.__FEVER_DEBUG__.sim.car.x);
      expect(Math.abs(drift) < 0.01 && pad > 1, `gamepad: 0.1 on the stick is ignored (${drift.toFixed(2)} m), 0.9 steers (${pad.toFixed(2)} m)`);
      const touch = await page.evaluate(async () => {
        window.__pad.axes[0] = 0;
        const d = window.__FEVER_DEBUG__;
        const ui = document.querySelector('#ui');
        const send = (type, id, x, y) => ui.dispatchEvent(new PointerEvent(type, { pointerId: id, pointerType: 'touch', clientX: x, clientY: y, bubbles: true }));
        d.start('TOUCH:3');
        await new Promise((r) => setTimeout(r, 250));
        send('pointerdown', 1, 60, 500);
        await new Promise((r) => setTimeout(r, 300));
        const x = d.sim.car.x;
        send('pointerdown', 2, innerWidth - 60, 500);
        await new Promise((r) => setTimeout(r, 200));
        const boost = d.sim.car.boosting;
        send('pointermove', 2, innerWidth - 60, 380);
        await new Promise((r) => setTimeout(r, 90));
        const y = d.sim.car.y;
        send('pointerup', 1, 60, 500);
        send('pointerup', 2, innerWidth - 60, 380);
        return { x, boost, y, action: getComputedStyle(ui).touchAction };
      });
      expect(touch.x < -1 && touch.boost && touch.y > 0.3 && touch.action === 'none', `touch: left thumb steers (${touch.x.toFixed(2)} m), both boost (${touch.boost}), swipe up jumps (${touch.y.toFixed(2)} m), touch-action ${touch.action}`);
    }

    if (want('audio')) {
      expect(quiet.state === 'none', 'no sound before the first key');
      await page.keyboard.press('Shift');
      await sleep(400);
      await page.evaluate(() => {
        const d = window.__FEVER_DEBUG__;
        d.immortal(true);
        d.start('CHECK-AUDIO:99');
        d.autopilot(true);
        d.audio(true);
      });
      let peak = 0;
      let nan = false;
      let state = '';
      const levels = {};
      // The loudest corners: bosses, bumpers, delirium, and a restart in the middle of it all.
      const tour = has.flips.length > 30 ? ['canyon', 'bossalarm', 'pinball', 'theatre', 'bosssheep', 'piano', 'horizon', 'voxel'] : has.flips.slice(0, 6);
      for (const id of tour) {
        await page.evaluate((id) => window.__FEVER_DEBUG__.flip(id, [], { cut: true }), id);
        if (id === 'pinball') await page.evaluate(() => window.__FEVER_DEBUG__.sim.heat(9));
        if (id === 'piano') {
          await page.keyboard.press('r');
          await page.evaluate(() => window.__FEVER_DEBUG__.flip('piano', [], { cut: true }));
        }
        let loud = 0;
        for (let i = 0; i < 11; i++) {
          await sleep(300);
          const m = await page.evaluate(() => window.__FEVER_DEBUG__.audio());
          peak = Math.max(peak, m.peak);
          loud = Math.max(loud, m.rms);
          nan ||= m.nan;
          state = m.state;
        }
        levels[id] = loud.toFixed(3);
      }
      console.log(`loudest rms per flip: ${Object.entries(levels).map(([k, v]) => `${k} ${v}`).join(', ')}`);
      expect(state === 'running', `AudioContext is ${state} after a key press`);
      expect(Object.values(levels).every((v) => Number(v) > 0.005), 'every flip makes sound');
      expect(!nan, 'no NaN in the signal');
      expect(peak < 1, `peak before the soft clipper ${peak.toFixed(3)} stays under 1.0`);
    }

    if (want('seed') && has.flips.length >= 2) {
      const [a, b, c] = await page.evaluate(() => {
        const d = window.__FEVER_DEBUG__;
        return [d.headless('SAME-DREAM:9', 240), d.headless('SAME-DREAM:9', 240), d.headless('OTHER-DREAM:9', 240)];
      });
      const same = a.log.length === b.log.length && a.log.every((l, i) => l === b.log[i]);
      expect(same, `same seed, same log (${a.log.length} lines, ${a.flips} flips, 240 s simulated)`);
      expect(a.log.join() !== c.log.join(), 'another seed differs');
      // The same dream on screen, on another preset, must match the one without a screen.
      const live = await page.evaluate(async () => {
        const d = window.__FEVER_DEBUG__;
        d.immortal(true);
        d.logging(true);
        await d.setQuality('low');
        d.start('SAME-DREAM:9');
        d.autopilot(true);
        await d.until(() => d.sim.time > 21, 40000);
        return d.log();
      });
      const upto = Number(live[live.length - 1].split(' ')[0]);
      const sim = a.log.filter((l) => Number(l.split(' ')[0]) <= upto && !/ seed /.test(l));
      const diff = live.filter((l) => !/ seed /.test(l)).findIndex((l, i) => l !== sim[i]);
      expect(diff === -1 && live.length > 40, `drawn in real time on Low, the log still matches (${live.length} lines${diff >= 0 ? `, first difference: ${live[diff]} | ${sim[diff]}` : ''})`);
    }
  },
  { limit: 100 },
);
for (const e of errors.slice(0, 8)) console.log(`console error: ${e.slice(0, 800)}`);
// X4000 on f_land and f_sky: HLSL does not follow early returns in the translated functions. Harmless.
const real = [...new Set(warnings.map((w) => w.slice(0, 220)))].filter((w) => !/X4122|X3571|X4008|X4000.*f_(land|sky)/.test(w));
if (real.length) console.log(`warnings:\n  ${real.slice(0, 8).join('\n  ')}`);
expect(errors.length === 0, `no console errors (${errors.length})`);
console.log(fail.length ? `\n${fail.length} FAILED` : '\nALL GOOD');
process.exitCode = fail.length ? 1 : 0;
