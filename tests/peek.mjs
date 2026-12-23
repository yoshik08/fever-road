// Quick look: node tests/peek.mjs name[:mod+mod] ... [--t=sec] [--w=1280] [--auto]
import { session, shot, sleep } from './harness.mjs';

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
      if (id !== 'home') await page.evaluate(([id, mods]) => window.__FEVER_DEBUG__.flip(id, mods), [id, mods ? mods.split('+') : []]);
      for (const t of String(opt.t ?? '4').split(',')) {
        await page.evaluate((t) => window.__FEVER_DEBUG__.skip(t), Number(t));
        await sleep(450);
        await shot(page, `peek-${id}${mods ? `-${mods}` : ''}${String(opt.t ?? '').includes(',') ? `-${t}` : ''}`);
      }
    }
    console.log(await page.evaluate(() => window.__FEVER_DEBUG__.info()));
    await sleep(50);
  },
  { width: w, height: Math.round((w * 9) / 16) },
);
console.log(errors.length ? `ERRORS\n${errors.slice(0, 6).join('\n---\n')}` : 'no errors');
