// Abuse: random flips, stacks, restarts, preset changes, resizes, pauses. Looks for crashes, errors and growing memory.
import { session, sleep } from './harness.mjs';

const seconds = Number(process.argv[2] ?? 45);
let seed = Number(process.argv[3] ?? Date.now() % 100000);
console.log(`soak seed ${seed}`);
const rnd = () => ((seed = (seed * 48271) % 2147483647) / 2147483647);
const pick = (l) => l[Math.floor(rnd() * l.length)];
const heaps = [];
const { errors } = await session(
  async (page, { errors }) => {
    const run = (fn, a) => page.evaluate(fn, a);
    const { flips, mods } = await run(() => {
      const d = window.__FEVER_DEBUG__;
      d.immortal(true);
      d.autopilot(true);
      d.start('SOAK');
      return { flips: d.flips().map((f) => f.id).filter((f) => f !== 'home'), mods: d.mods().map((m) => m.id) };
    });
    await page.keyboard.press('Shift');
    const end = Date.now() + seconds * 1000;
    const did = {};
    while (Date.now() < end) {
      const act = pick(['flip', 'flip', 'flip', 'flip', 'stack', 'stack', 'restart', 'restarts', 'pause', 'size', 'delirium', 'calm', 'preset', 'interrupt']);
      did[act] = (did[act] ?? 0) + 1;
      const before = Date.now();
      if (act === 'flip') await run((id) => window.__FEVER_DEBUG__.flip(id, [], { cut: true }), pick(flips));
      else if (act === 'stack') await run(([id, a, b]) => window.__FEVER_DEBUG__.flip(id, [a, b], { settle: false }), [pick(flips), pick(mods), pick(mods)]);
      else if (act === 'restart') await page.keyboard.press('r');
      else if (act === 'restarts') for (let i = 0; i < 5; i++) await page.keyboard.press('r'), await sleep(rnd() * 160);
      else if (act === 'pause') await page.keyboard.press('Escape'), await sleep(120), await page.keyboard.press('Escape');
      else if (act === 'size') await page.setViewportSize(pick([{ width: 900, height: 500 }, { width: 480, height: 800 }, { width: 1280, height: 720 }]));
      else if (act === 'delirium') await run(() => window.__FEVER_DEBUG__.sim.heat(9));
      else if (act === 'calm') await run(() => window.__FEVER_DEBUG__.game.setCalm(!window.__FEVER_DEBUG__.game.calm));
      else if (act === 'preset') await run((q) => window.__FEVER_DEBUG__.setQuality(q), pick(['low', 'high']));
      else await run((id) => void window.__FEVER_DEBUG__.flip(id, [], { settle: false }).catch(() => 0), pick(flips)), await sleep(rnd() * 500), await page.keyboard.press('r');
      await sleep(rnd() * 500);
      if (Date.now() - before > 6000) {
        // Nothing here should take that long: say what the game was doing.
        errors.push(`stuck on ${act}: ${await run(() => { const g = window.__FEVER_DEBUG__.game; return JSON.stringify({ phase: g.phase, attract: g.attract, flip: g.sim.flip.def.id, t: g.sim.flip.t, of: g.sim.flip.plan.duration, next: g.next?.def.id, ready: g.next?.ready, loom: g.loom.label, pending: g.loom.pending, slow: g.slow, awake: g.sim.awake, quality: g.quality.id, building: g.building }); })}`);
        break;
      }
      heaps.push(await run(() => performance.memory.usedJSHeapSize / 1048576));
    }
    const m = await run(() => ({ ...window.__FEVER_DEBUG__.info(), nan: !Number.isFinite(window.__FEVER_DEBUG__.sim.car.x), a: window.__FEVER_DEBUG__.audio() }));
    console.log(`did ${JSON.stringify(did)}`);
    console.log(`geometries ${m.memory.geometries}, textures ${m.memory.textures}, programs ${m.programs}, heap ${Math.min(...heaps.slice(-5)).toFixed(0)} MB, audio peak ${m.a.peak.toFixed(2)}, ${m.nan ? 'NaN!' : 'numbers finite'}`);
  },
  { width: 1280, height: 720, limit: seconds + 14 },
);
console.log(errors.length ? `ERRORS\n${[...new Set(errors)].slice(0, 5).join('\n').slice(0, 2500)}` : 'no errors, no crash');
process.exitCode = errors.length ? 1 : 0;
