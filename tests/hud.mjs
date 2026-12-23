// The toys on the screen, photographed in every state: node tests/hud.mjs [dream] [--w=1600] [--h=900]
import { session, shot, sleep } from './harness.mjs';
import { sheet } from './sheet.mjs';

const args = process.argv.slice(2);
const opt = Object.fromEntries(args.filter((a) => a.startsWith('--')).map((a) => a.slice(2).split('=')));
const only = args.filter((a) => !a.startsWith('--'));
const w = Number(opt.w ?? 1600);
const h = Number(opt.h ?? 900);
const names = [];
const strips = [];
const { errors } = await session(async (page) => {
  const run = (fn, a) => page.evaluate(fn, a);
  const snap = async (n) => {
    await shot(page, `hud-${n}`, 92);
    names.push({ file: `hud-${n}`, label: n });
    // Both strips where the toys are, at their real size
    for (const [k, y] of [['top', 0], ['low', h - 260]]) await page.screenshot({ path: `test-shots/hud-${n}-${k}.jpg`, type: 'jpeg', quality: 92, clip: { x: 0, y, width: w, height: 260 } });
    strips.push({ file: `hud-${n}-top`, label: `${n} top` }, { file: `hud-${n}-low`, label: `${n} low` });
  };
  await run(() => {
    const d = window.__FEVER_DEBUG__;
    const s = d.game.save;
    s.nights = 2;
    s.memories.push('piano', 'train');
    d.immortal(true);
    d.autopilot(true);
    d.night(3, 1);
  });
  await sleep(2600);
  await snap('start');
  const list = only.length ? only : ['iris', 'fort', 'kites'];
  await run((id) => window.__FEVER_DEBUG__.flip(id, [], { cut: true }), list[0]);
  await run(() => {
    const g = window.__FEVER_DEBUG__.sim;
    g.score = 48213;
    g.fever = 39.4;
    g.lucidity = 2;
    for (let i = 0; i < 7; i++) g.link(100);
  });
  await sleep(500);
  await snap('chain');
  await run(async () => {
    const g = window.__FEVER_DEBUG__.sim;
    g.car.charge = 0.6;
    g.lucidity = 1;
    g.fever = 41.3;
    for (let i = 0; i < 26; i++) g.link(300);
    for (let i = 0; i < 9; i++) {
      g.kick(g.car.speed);
      await new Promise((r) => setTimeout(r, 110));
    }
  });
  await snap('hammer');
  if (list[1]) {
    await run((id) => window.__FEVER_DEBUG__.flip(id, [], { cut: true }), list[1]);
    await sleep(300);
    await run(() => {
      const g = window.__FEVER_DEBUG__.sim;
      g.lucidity = 3;
      g.car.charge = 2;
      g.score = 1234567;
      g.challengeAt = 0;
    });
    await sleep(1600);
    await snap('quest');
  }
  await run(() => window.__FEVER_DEBUG__.flip('bossmoon', [], { cut: true }).catch(() => window.__FEVER_DEBUG__.flip('bossalarm', [], { cut: true })));
  await sleep(1300);
  await run(() => {
    const g = window.__FEVER_DEBUG__.sim;
    if (g.bossHp > 1) g.bossHp--;
  });
  await sleep(230);
  await snap('boss');
  if (list[2]) {
    await run((id) => window.__FEVER_DEBUG__.flip(id, [], { cut: true }), list[2]);
    await run(() => {
      const g = window.__FEVER_DEBUG__.sim;
      g.delirium = 6;
    });
    await sleep(700);
    await snap('wild');
  }
  console.log(JSON.stringify(await run(() => window.__FEVER_DEBUG__.info())));
}, { width: w, height: h, save: { settings: { quality: 'high' } }, limit: 58 });
await sheet('hud-sheet', 2, names, 960, 90);
await sheet('hud-strips', 1, strips, w, 90);
console.log(errors.length ? errors.slice(0, 4).join('\n---\n').slice(0, 3000) : 'no errors');
process.exitCode = errors.length ? 1 : 0;
