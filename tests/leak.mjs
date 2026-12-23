// Leak check: settle in one flip, force 20 others, come back, compare renderer.info.memory.
import { session, sleep } from './harness.mjs';

const HOME_FLIP = 'jelly';
let code = 1;
const { errors } = await session(
  async (page) => {
    const settle = async () => {
      // Same state both times: next flip woven, old worlds buried, no transition running.
      await page.evaluate(async () => {
        const d = window.__FEVER_DEBUG__;
        const g = d.game;
        // Pin the flip that is being woven, so both readings hold the same two worlds.
        d.sim.director.force(d.sim.flip.plan.index + 1, d.flipDef('iris'), [], 600);
        g.prepareNext();
        await d.until(() => g.next?.ready && !g.post.tearing && !g.loom.busy, 20000);
        await d.until(() => g.burying === 0, 8000);
      });
      await sleep(300);
      return page.evaluate(() => ({ ...window.__FEVER_DEBUG__.info(), heap: Math.round((performance.memory?.usedJSHeapSize ?? 0) / 1048576) }));
    };
    const ids = await page.evaluate((id) => {
      const d = window.__FEVER_DEBUG__;
      d.immortal(true);
      d.autopilot(true);
      d.start('LEAK');
      return d.flips().map((f) => f.id).filter((f) => f !== 'home' && f !== id);
    }, HOME_FLIP);
    await page.evaluate((id) => window.__FEVER_DEBUG__.flip(id, [], { cut: true }), HOME_FLIP);
    const a = await settle();
    const step = Math.max(1, Math.floor(ids.length / 20));
    const tour = ids.filter((_, i) => i % step === 0).slice(0, 20);
    for (const id of tour) await page.evaluate((id) => window.__FEVER_DEBUG__.flip(id, [], { cut: true }), id);
    // One restart in the middle must not leak either.
    await page.keyboard.press('r');
    await page.evaluate((id) => window.__FEVER_DEBUG__.flip(id, [], { cut: true }), HOME_FLIP);
    const b = await settle();
    console.log(`before: geometries ${a.memory.geometries}, textures ${a.memory.textures}, programs ${a.programs}, heap ${a.heap} MB`);
    console.log(`after ${tour.length} other flips and a restart: geometries ${b.memory.geometries}, textures ${b.memory.textures}, programs ${b.programs}, heap ${b.heap} MB`);
    const ok = Math.abs(a.memory.geometries - b.memory.geometries) <= 2 && Math.abs(a.memory.textures - b.memory.textures) <= 2;
    console.log(ok ? 'ok   within 2' : 'FAIL leak');
    code = ok ? 0 : 1;
  },
  { limit: 58, width: 1280, height: 720 },
);
if (errors.length) console.log(`ERRORS\n${errors.slice(0, 4).join('\n').slice(0, 2000)}`);
process.exitCode = errors.length ? 1 : code;
