// Every dream at the same moment, always the same picture from the same build: node tests/gallery.mjs [--dir=dist] [--q=high] [--t=6] [--tag=name] [--part=1/3] [--cols=2] [--cell=960] [dream ...]
// --boost=1 is the moment in which somebody hammers the boost, the hardest test for a sharp picture. --phone=1 looks at it the way a phone does: small page, many pixels. Pictures land in test-shots/g-<tag>-<dream>.jpg and on sheets of six.
import { session, shotDir } from './harness.mjs';
import { sheet } from './sheet.mjs';

const args = process.argv.slice(2);
const opt = Object.fromEntries(args.filter((a) => a.startsWith('--')).map((a) => a.slice(2).split('=')));
const only = args.filter((a) => !a.startsWith('--'));
const tag = opt.tag ?? 'now';
const q = opt.q ?? 'high';
const [part, of] = (opt.part ?? '1/1').split('/').map(Number);
const phone = opt.phone === '1';
const init = `{let n=7;Math.random=()=>(n=(n*16807)%2147483647)/2147483647;${phone ? 'Object.defineProperty(window,"devicePixelRatio",{get:()=>3});' : ''}}`;
let made = [];
await session(async (page, { errors }) => {
  let ids = await page.evaluate(() => window.__FEVER_DEBUG__.flips().map((f) => f.id));
  if (only.length) ids = only;
  ids = ids.filter((_, i) => i % of === part - 1);
  await page.evaluate(() => document.head.append(Object.assign(document.createElement('style'), { textContent: '#ui{visibility:hidden}' })));
  for (const id of ids) {
    const info = await page.evaluate(async ({ id, q, t, boost }) => {
      const d = window.__FEVER_DEBUG__;
      const g = d.game;
      g.losing = false;
      if (g.quality.id !== q) {
        await d.setQuality(q);
        await g.paved();
      }
      g.losing = true;
      d.immortal(true);
      d.autopilot(true);
      d.start('STILL:9');
      if (id !== 'home') {
        const i = g.sim.flip.plan.index + 1;
        g.sim.director.force(i, d.flipDef(id), [], 600);
        g.prepareNext();
        await g.loom.finish();
        await d.until(() => g.next?.ready === true);
        g.sim.flip.plan = { ...g.sim.flip.plan, duration: g.sim.flip.t };
        for (let k = 0; k < 90 && g.sim.flip.plan.index !== i; k++) g.tick(1 / 60);
        g.post.finishTear();
        g.rig.cut();
        g.car.settle();
      }
      g.world.quality = { ...g.world.quality, mirror: 0 };
      if (boost) { const p = g.post; const draw = p.render.bind(p); p.render = (dt, time) => { p.speed = 1; p.punch = 0.45; draw(dt, time); }; }
      d.skip(t);
      for (let k = 0; k < 100; k++) {
        g.tick(1 / 60);
        if (k % 10 === 9) await new Promise((r) => setTimeout(r, 4));
      }
      return { calls: g.stats.calls, tris: g.stats.triangles, size: [g.drawingSize.x, g.drawingSize.y] };
    }, { id, q, t: Number(opt.t ?? 6), boost: opt.boost === '1' });
    await page.waitForTimeout(120);
    await page.screenshot({ path: `${shotDir}g-${tag}-${id}.jpg`, type: 'jpeg', quality: 92 });
    made.push(id);
    console.log(`${id.padEnd(12)} ${info.calls} draws ${(info.tris / 1000).toFixed(0)}k triangles ${info.size.join('x')}`);
  }
  if (errors.length) console.log(`ERRORS\n${errors.slice(0, 4).join('\n---\n').slice(0, 2500)}`);
}, { dir: opt.dir ?? 'dist', width: phone ? 915 : Number(opt.w ?? 1600), height: phone ? 412 : Number(opt.h ?? 900), init, limit: 220 });
if (of > 1) made = made.sort();
const cols = Number(opt.cols ?? 2);
for (let i = 0; i < made.length; i += 6) {
  const name = `sheet-${tag}-${part}-${i / 6 + 1}`;
  await sheet(name, cols, made.slice(i, i + 6).map((id) => ({ file: `g-${tag}-${id}`, label: id })), Number(opt.cell ?? 960), 88);
  console.log(name);
}
