// Every dream of a night twice: built as usual, and out of the store that phones use. node tests/shelves.mjs [night ...]
import { noHelp, session, shotDir } from './harness.mjs';
import { sheet } from './sheet.mjs';

const nights = process.argv.slice(2).length ? process.argv.slice(2).map(Number) : [2, 5];
for (const night of nights) {
  const ids = [];
  for (const way of ['usual', 'store']) await session(async (page) => {
    const run = (fn, a) => page.evaluate(fn, a);
    await run((n) => { document.head.append(Object.assign(document.createElement('style'), { textContent: '#ui{visibility:hidden}' })); const d = window.__FEVER_DEBUG__; d.immortal(true); d.autopilot(true); d.night(n, 0); }, night);
    await run(() => window.__FEVER_DEBUG__.until(() => window.__FEVER_DEBUG__.game.phase === 'drive', 90000));
    if (((await run(() => window.__FEVER_DEBUG__.game.pantry !== null)) ? 'store' : 'usual') !== way) throw new Error(`this is not the ${way} way`);
    for (let i = 0; i < 7; i++) {
      await run(() => window.__FEVER_DEBUG__.until(() => window.__FEVER_DEBUG__.game.next?.ready, 40000));
      const id = await run(() => { const d = window.__FEVER_DEBUG__; const id = d.game.next.def.id; d.sim.flip.plan = { ...d.sim.flip.plan, duration: d.sim.flip.t }; return id; });
      await run((id) => window.__FEVER_DEBUG__.until(() => window.__FEVER_DEBUG__.sim.flip.def.id === id && window.__FEVER_DEBUG__.sim.flip.t >= 3.5, 20000), id);
      await page.screenshot({ path: `${shotDir}shelf-${way}-${id}.jpg`, type: 'jpeg', quality: 86 });
      if (way === 'usual') ids.push(id);
    }
  }, { limit: 110, width: 1280, height: 720, ...(way === 'store' ? { init: noHelp } : {}) });
  await sheet(`shelves-${night}`, 4, ids.flatMap((id) => ['usual', 'store'].map((w) => ({ file: `shelf-${w}-${id}`, label: `${id} ${w}` }))), 480);
}
