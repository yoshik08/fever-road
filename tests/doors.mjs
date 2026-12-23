// Stills from behind the doors: node tests/doors.mjs [true|lies] [--from=1] [--to=30] [--at=0.5,0.92]
import { session, shot, sleep } from './harness.mjs';
import { sheet } from './sheet.mjs';

const args = process.argv.slice(2);
const opt = Object.fromEntries(args.filter((a) => a.startsWith('--')).map((a) => a.slice(2).split('=')));
const which = args.find((a) => !a.startsWith('--')) ?? 'true';
const from = Number(opt.from ?? 1);
const to = Number(opt.to ?? 30);
// Fractions of a chapter, or seconds with an s: 0.7s
const at = String(opt.at ?? '0.5,0.9').split(",").map((v) => (v.endsWith("s") ? -Number(v.slice(0, -1)) : Number(v)));
const made = [];
const { errors } = await session(async (page) => {
  const id = `doors-${which}`;
  const film = await page.evaluate((id) => window.__FEVER_DEBUG__.films().find((f) => f.id === id), id);
  await page.evaluate((id) => window.__FEVER_DEBUG__.film(id), id);
  for (let i = from; i <= to; i++) {
    const a = film.marks[i - 1];
    const b = film.marks[i] ?? film.seconds;
    for (const k of at) {
      await page.evaluate((t) => window.__FEVER_DEBUG__.at(t), k < 0 ? a - k : a + (b - a) * k);
      await sleep(40);
      const n = `door-${which}-${String(i).padStart(2, '0')}-${k}`;
      await shot(page, n);
      made.push({ file: n, label: `${i} @${k}` });
    }
  }
  console.log(JSON.stringify(await page.evaluate(() => window.__FEVER_DEBUG__.info())), `film ${film.seconds.toFixed(0)} s`);
}, { width: 1280, height: 720, limit: 100 });
await sheet(`doors-${which}-${from}-${to}`, Number(opt.cols ?? 4), made, 480, 88);
console.log(errors.length ? `ERRORS\n${errors.slice(0, 6).join('\n---\n').slice(0, 5000)}` : 'no errors');
process.exitCode = errors.length ? 1 : 0;
