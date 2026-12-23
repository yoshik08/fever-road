// Quick look: node tests/peek.mjs name[:mod+mod] ... [--t=sec] [--w=1280] [--auto]
import { session, shot, sleep } from './harness.mjs';
import { sheet } from './sheet.mjs';

const made = [];

const args = process.argv.slice(2);
const opt = Object.fromEntries(args.filter((a) => a.startsWith('--')).map((a) => a.slice(2).split('=')));
const names = args.filter((a) => !a.startsWith('--'));
const w = Number(opt.w ?? 1280);
const { errors } = await session(
  async (page) => {
    await page.evaluate(() => {
      const d = window.__FEVER_DEBUG__;
      d.autopilot(true);
      d.immortal(true);
      d.start('PEEK');
    });
    for (const n of names) {
      const [id, mods] = n.split(':');
      if (id !== 'home') await page.evaluate(([id, mods]) => window.__FEVER_DEBUG__.flip(id, mods, { cut: true }), [id, mods ? mods.split('+') : []]);
      for (const t of String(opt.t ?? '4').split(',')) {
        await page.evaluate((t) => window.__FEVER_DEBUG__.skip(t), Number(t));
        await sleep(450);
        const file = `peek-${id}${mods ? `-${mods}` : ''}${String(opt.t ?? '').includes(',') ? `-${t}` : ''}`;
        await shot(page, file);
        made.push(file);
      }
    }
    console.log(await page.evaluate(() => window.__FEVER_DEBUG__.info()));
    await sleep(50);
  },
  { width: w, height: Math.round((w * 9) / 16) },
);
console.log(errors.length ? `ERRORS\n${errors.slice(0, 6).join('\n---\n')}` : 'no errors');
if (made.length > 1) await sheet(opt.out ?? 'peek-sheet', Number(opt.cols ?? 2), made, Number(opt.cell ?? 800));
