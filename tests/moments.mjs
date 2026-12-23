// Frame times around the new one-off moments: a window lights up, lesson panels, the finale. Needs the machine to itself.
import { session, sleep } from './harness.mjs';
let bad = 0;
const { errors } = await session(async (page) => {
  const run = (fn, a) => page.evaluate(fn, a);
  await page.keyboard.press('Shift');
  await sleep(1200);
  const timed = async (label, go) => {
    await run(() => { window.__FEVER_DEBUG__.jank(); window.__FEVER_DEBUG__.trace(true); });
    await go();
    const ms = await run(() => window.__FEVER_DEBUG__.trace(false));
    const jank = await run(() => window.__FEVER_DEBUG__.jank());
    const worst = Math.max(...ms.slice(3));
    if (worst > 33) bad++;
    console.log(`${worst > 33 ? 'SLOW' : 'ok  '} ${label}: worst frame ${worst.toFixed(1)} ms of ${ms.length}${worst > 33 ? `  ${jank.join(' | ').slice(0, 500)}` : ''}`);
  };
  await run(() => { const d = window.__FEVER_DEBUG__; d.immortal(true); d.autopilot(true); d.start('MOMENTS:9'); });
  for (const id of ['drowned', 'suburb', 'choir']) {
    await run((id) => window.__FEVER_DEBUG__.flip(id, [], { duration: 60, rest: 1500 }), id);
    await sleep(800);
    await run(() => { const d = window.__FEVER_DEBUG__; const s = d.sim; s.entities.filter((e) => e.kind === 'memory').forEach((e) => (e.hit = -2)); s.flip.remembered = false; s.spawn('memory', s.car.s + 70, 0); });
    await timed(`window in ${id}`, () => sleep(3200));
  }
  await run(() => window.__FEVER_DEBUG__.start('FIRST-NIGHT:9', 9, 'lesson'));
  await sleep(700);
  await timed('lesson panels', () => sleep(9000));
  await run(() => window.__FEVER_DEBUG__.start('HOME:9', 9, 'homeward'));
  await sleep(700);
  await timed('first light and the last road', () => sleep(20000));
}, { limit: 75 });
if (errors.length) console.log(errors.slice(0, 3).join('\n'));
process.exitCode = bad || errors.length ? 1 : 0;
