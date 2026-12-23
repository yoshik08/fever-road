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

    if (want('drive')) {
      // Real keys first, so the real input path is covered, then the sleepwalker for the long haul.
      await page.evaluate(() => {
        const d = window.__FEVER_DEBUG__;
        d.immortal(true);
        d.start('CHECK-DRIVE:99');
        d.trace(true);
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
        await sleep(6000);
        await page.evaluate((id) => window.__FEVER_DEBUG__.flip(id, [], { settle: false }), id);
      }
      await sleep(Math.max(0, 57500 - (Date.now() - t0)));
      const ms = (await page.evaluate(() => window.__FEVER_DEBUG__.trace(false))).slice(30);
      const info = await page.evaluate(() => ({ ...window.__FEVER_DEBUG__.info(), size: window.__FEVER_DEBUG__.game.drawingSize.toArray(), q: window.__FEVER_DEBUG__.game.quality.id }));
      const jank = await page.evaluate(() => window.__FEVER_DEBUG__.jank());
      for (const j of jank.slice(0, 8)) console.log(`     slow frame: ${j}`);
      const p95 = pct(ms, 0.95);
      console.log(`frames ${ms.length}  avg ${(1000 / avg(ms)).toFixed(1)} fps  p50 ${pct(ms, 0.5).toFixed(2)}  p95 ${p95.toFixed(2)}  p99 ${pct(ms, 0.99).toFixed(2)}  max ${Math.max(...ms).toFixed(1)} ms  @ ${info.size.join('x')} ${info.q}`);
      console.log(`flips forced: ${forced.join(', ') || 'none'}  draw calls ${info.calls}  geometries ${info.memory.geometries}  textures ${info.memory.textures}  programs ${info.programs}`);
      expect(p95 < 18, `p95 frame time under 18 ms (${p95.toFixed(2)})`);
      const worst = Math.max(...ms);
      expect(worst < 33, `no frame over 33 ms, transitions included (${worst.toFixed(1)})`);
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
      expect(v1.version === 2 && v1.shards === 17 && v1.settings.calm === true && v1.settings.music === 0.8 && Array.isArray(v1.secrets), 'version 1 save migrates, wrong types fall back');
      const bad = await load('{"version":2,"shards":');
      expect(bad.version === 2 && bad.shards === 0, 'a damaged save starts fresh');
      const banked = await page.evaluate(async () => {
        const d = window.__FEVER_DEBUG__;
        d.game.save.noticed = true;
        d.game.save.autoQuality = 'high';
        d.start('BANK:0');
        await d.until(() => d.sim.tick > 60);
        d.sim.stats.shards = 4;
        d.sim.lucidity = 1;
        d.sim.hurt();
        await d.until(() => d.game.phase === 'over', 5000);
        return JSON.parse(localStorage.getItem('fever-road'));
      });
      expect(banked.shards === 4 && banked.best.code === 'BANK:0' && banked.runs === 1, 'a finished run is banked in localStorage');
    }

    if (want('audio')) {
      const quiet = await page.evaluate(() => window.__FEVER_DEBUG__.audio());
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
