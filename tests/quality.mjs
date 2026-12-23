// Presets side by side at 1080p: speed first, pictures afterwards. Also the first-launch pick.
import { avg, pct, session, shot, sleep } from './harness.mjs';
import { sheet } from './sheet.mjs';

const FLIPS = ['drowned', 'horizon', 'theatre'];
const shots = [];
let bad = 0;
const { errors } = await session(
  async (page) => {
    const run = (fn, a) => page.evaluate(fn, a);
    await run(() => {
      const d = window.__FEVER_DEBUG__;
      d.immortal(true);
      d.autopilot(true);
      d.start('QUALITY:9');
    });
    for (const q of ['low', 'high', 'ultra']) {
      const before = await run(() => window.__FEVER_DEBUG__.sim.tick);
      await run((q) => window.__FEVER_DEBUG__.setQuality(q), q);
      const kept = await run((b) => window.__FEVER_DEBUG__.sim.tick >= b, before);
      if (!kept) bad++;
      for (const id of FLIPS) {
        await run((id) => window.__FEVER_DEBUG__.flip(id, [], { cut: true }), id);
        await run(() => window.__FEVER_DEBUG__.until(() => window.__FEVER_DEBUG__.game.next?.ready, 9000));
        await run(() => window.__FEVER_DEBUG__.trace(true));
        await sleep(2000);
        const ms = await run(() => window.__FEVER_DEBUG__.trace(false));
        const size = await run(() => window.__FEVER_DEBUG__.game.drawingSize.toArray().join('x'));
        console.log(`${q.padEnd(6)} ${id.padEnd(9)} ${size}  avg ${(1000 / avg(ms)).toFixed(0)} fps  p95 ${pct(ms, 0.95).toFixed(1)} ms  max ${Math.max(...ms).toFixed(1)}`);
        if (id === 'drowned' || id === 'theatre') {
          await shot(page, `quality-${q}-${id}`);
          shots.push({ file: `quality-${q}-${id}`, label: `${q} ${id}` });
        }
      }
    }
    console.log(bad ? 'FAIL changing the preset restarted the run' : 'ok   changing the preset keeps the run');
  },
  { limit: 58 },
);
await sheet('quality', 2, shots, 900);
if (errors.length) console.log(`ERRORS\n${errors.slice(0, 4).join('\n').slice(0, 2500)}`);
process.exitCode = errors.length || bad ? 1 : 0;
