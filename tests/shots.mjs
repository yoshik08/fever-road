// Pictures only, never timed. node tests/shots.mjs [flip ids...] : one shot per flip, a contact sheet,
// and a burst of 6 frames through two transitions.
import { session, shot, sleep } from './harness.mjs';
import { sheet } from './sheet.mjs';

const want = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const part = /--part=(\d)\/(\d)/.exec(process.argv.join(' '));
const burst = !process.argv.includes('--no-burst');
const made = [];
const cost = [];
const { errors } = await session(
  async (page) => {
    await page.evaluate(() => {
      const d = window.__FEVER_DEBUG__;
      d.immortal(true);
      d.autopilot(true);
      d.start('SHOTS');
    });
    let ids = await page.evaluate(() => window.__FEVER_DEBUG__.flips().map((f) => f.id));
    if (want.length) ids = ids.filter((i) => want.includes(i));
    if (part) ids = ids.filter((_, i) => i % Number(part[2]) === Number(part[1]) - 1);
    for (const id of ids) {
      if (id !== 'home') await page.evaluate((id) => window.__FEVER_DEBUG__.flip(id, [], { cut: true }), id);
      await page.evaluate(() => window.__FEVER_DEBUG__.skip(6));
      // The first road opens from behind closed eyelids.
      await sleep(id === 'home' ? 1300 : 900);
      const i = await page.evaluate(() => window.__FEVER_DEBUG__.info());
      cost.push([id, i.triangles, i.calls]);
      await shot(page, `flip-${id}`);
      made.push({ file: `flip-${id}`, label: id });
    }
    if (burst) {
      for (const [id, transition] of [['jelly', 'shatter'], ['piano', 'liquid']]) {
        await page.evaluate(([id, transition]) => window.__FEVER_DEBUG__.flip(id, [], { settle: false, transition }), [id, transition]);
        const list = [];
        for (let i = 0; i < 6; i++) {
          await shot(page, `burst-${transition}-${i}`);
          list.push({ file: `burst-${transition}-${i}`, label: `${transition} ${i}` });
          await sleep(110);
        }
        await sleep(1500);
        await sheet(`burst-${transition}`, 3, list, 640);
      }
    }
  },
  { width: 1600, height: 900 },
);
if (!part) await sheet('contact', 4, made, 480);
cost.sort((a, b) => b[1] - a[1]);
console.log(`heaviest: ${cost.slice(0, 7).map(([id, t, c]) => `${id} ${(t / 1000).toFixed(0)}k triangles in ${c} draws`).join(', ')}`);
console.log(`${made.length} flips shot; ${errors.length ? `ERRORS\n${errors.slice(0, 5).join('\n---\n').slice(0, 3000)}` : 'no errors'}`);
process.exitCode = errors.length ? 1 : 0;
