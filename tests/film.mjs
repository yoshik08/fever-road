// Stills from a film: node tests/film.mjs opening 1,3,8.5 [--w=1280] [--cols=3] . Without times, one still every three seconds.
import { session, shot, sleep } from './harness.mjs';
import { sheet } from './sheet.mjs';

const args = process.argv.slice(2);
const opt = Object.fromEntries(args.filter((a) => a.startsWith('--')).map((a) => a.slice(2).split('=')));
const [id, times] = args.filter((a) => !a.startsWith('--'));
const w = Number(opt.w ?? 1280);
const names = [];
const { errors } = await session(async (page) => {
  const film = await page.evaluate((id) => window.__FEVER_DEBUG__.films().find((f) => f.id === id), id);
  const list = times ? times.split(',').map(Number) : Array.from({ length: Math.floor(film.seconds / 3) + 1 }, (_, i) => i * 3 + 0.5);
  await page.evaluate((id) => window.__FEVER_DEBUG__.film(id), id);
  await sleep(500);
  for (const t of list) {
    await page.evaluate((t) => window.__FEVER_DEBUG__.at(t), t);
    await sleep(120);
    const n = `film-${id}-${t.toFixed(1)}`;
    await shot(page, n);
    names.push({ file: n, label: `${t.toFixed(1)}` });
  }
}, { width: w, height: Math.round((w * 9) / 16), limit: 110 });
if (errors.length) console.log(`ERRORS\n${errors.slice(0, 4).join('\n---\n').slice(0, 4000)}`);
if (names.length > 1) await sheet(opt.out ?? `film-${id}`, Number(opt.cols ?? 3), names, Number(opt.cell ?? 640));
