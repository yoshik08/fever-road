// The things Wren finds: a full shelf from both sides, one falling into place, and each of the sixteen earned the way it says. node tests/shelf.mjs
import { session, shot, sleep } from './harness.mjs';
import { sheet } from './sheet.mjs';

let bad = 0;
const say = (ok, text) => { if (!ok) bad++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${text}`); };
const ALL = ['duck', 'toaster', 'teapot', 'telly', 'gramophone', 'dreamer', 'slipper', 'paper', 'rocket', 'moth', 'anvil', 'suitcase', 'umbrella', 'piano', 'sled', 'bed'];
const names = [];
const { errors } = await session(async (page) => {
  const run = (fn, a) => page.evaluate(fn, a);
  const has = () => run(() => [...window.__FEVER_DEBUG__.game.save.shelf]);
  await sleep(2500);
  say((await has()).length === 0, 'the shelf is empty at first');

  // ---- by hammering, by a chain, by fever, by rings: as events of a real drive
  await run(() => { const d = window.__FEVER_DEBUG__; d.immortal(true); d.autopilot(true); d.start('SHELF:3'); });
  await sleep(2500);
  await run(() => { const g = window.__FEVER_DEBUG__.sim; for (let i = 0; i < 21; i++) g.kick(); });
  await sleep(300);
  say((await has()).includes('rocket'), 'twenty kicks: the rocket');
  await page.screenshot({ path: 'test-shots/shelf-said.jpg', type: 'jpeg', quality: 88 });
  names.push({ file: 'shelf-said', label: 'Wren, in the middle of a drive' });
  await run(() => { const g = window.__FEVER_DEBUG__.sim; g.events.push({ type: 'rings', count: 3, of: 3 }, { type: 'delirium', on: true }, { type: 'chain', n: 25, pot: 1 }); g.stats.distance += 31000; g.stats.smashes += 150; g.stats.sheep += 60; });
  await sleep(400);
  const now = await has();
  say(['paper', 'moth', 'gramophone', 'teapot', 'anvil', 'bed'].every((id) => now.includes(id)), `rings, fever, chain, nineteen miles, breaking, sheep: ${now.length} of 16`);

  // ---- from the save alone, on the title screen, and one after the other through the air
  await run(() => {
    const d = window.__FEVER_DEBUG__;
    const s = d.game.save;
    s.memories.push('cereal');
    s.nights = 1;
    s.home = 1;
    s.secrets.push('goose');
    s.daily['NIGHT-OF-2026-12-24'] = { score: 1, distance: 1, flips: 1, code: 'x' };
    s.results['1'] = { score: 1, rank: 'S', unders: 0, seconds: 1, windows: 6 };
    for (let i = 0; i < 24; i++) s.seen[`x${i}`] = 1;
    d.game.rest('title');
  });
  await sleep(1700);
  await shot(page, 'shelf-falling', 90);
  names.push({ file: 'shelf-falling', label: 'arriving' });
  const end = await has();
  say(ALL.every((id) => end.includes(id)) && end.length === 16, `all sixteen (${end.length})${end.length < 16 ? `, missing ${ALL.filter((id) => !end.includes(id)).join(' ')}` : ''}`);
  say(new Set(end).size === end.length, 'none twice');
  await sleep(8500);
  await shot(page, 'shelf-title', 92);
  names.push({ file: 'shelf-title', label: 'the title' });
  await run(() => document.body.append(Object.assign(document.createElement('style'), { textContent: '#ui{visibility:hidden}' })));
  await run(() => window.__FEVER_DEBUG__.game.rest('rest', 'wide'));
  await sleep(2600);
  await shot(page, 'shelf-room', 94);
  names.push({ file: 'shelf-room', label: 'the room' });
  await page.screenshot({ path: 'test-shots/shelf-close.jpg', type: 'jpeg', quality: 94, clip: { x: 880, y: 60, width: 720, height: 405 } });
  names.push({ file: 'shelf-close', label: 'close' });
  await run(() => { document.querySelector('style:last-of-type').remove(); window.__FEVER_DEBUG__.game.rest('title'); });
  await sleep(300);
  await run(() => [...document.querySelectorAll('.menu button')].find((b) => /Doors and dreams/.test(b.textContent)).click());
  await run(() => [...document.querySelectorAll('button')].find((b) => /The shelf/.test(b.textContent)).click());
  await sleep(400);

  await shot(page, 'shelf-list', 90);
  names.push({ file: 'shelf-list', label: 'the list' });
}, { width: 1600, height: 900, limit: 75 });
await sheet('shelf', 2, names, 900);
say(errors.length === 0, `no errors${errors.length ? `: ${errors.slice(0, 2).join(' | ')}` : ''}`);
process.exitCode ||= bad ? 1 : 0;
