// The same moment of a dream in two builds, and how far apart the pictures are: node tests/still.mjs [--a=dist-before] [--b=dist] [--q=high] dream ...
// With --time=1 it measures instead what that one moment costs the card in both, which is far steadier than a drive; --tear=1 in the middle of a transition.
// The clock is ours, one frame is a sixtieth of a second and chance is seeded, so two equal builds draw equal pictures.
import { readFileSync } from 'node:fs';
import { session, shotDir } from './harness.mjs';
import { sheet } from './sheet.mjs';

const args = process.argv.slice(2);
const opt = Object.fromEntries(args.filter((a) => a.startsWith('--')).map((a) => a.slice(2).split('=')));
const dreams = args.filter((a) => !a.startsWith('--'));
const q = opt.q ?? 'high';
const cost = {};
const init = () => {
  let n = 7;
  Math.random = () => (n = (n * 16807) % 2147483647) / 2147483647;
};
for (const dir of [opt.a ?? 'dist-before', opt.b ?? 'dist']) await session(async (page, { errors }) => {
  for (const id of dreams) {
    await page.evaluate(async ({ id, q, t }) => {
      const d = window.__FEVER_DEBUG__;
      const g = d.game;
      g.losing = false;
      if (g.quality.id !== q) await d.setQuality(q);
      g.losing = true;
      d.immortal(true);
      d.autopilot(true);
      d.start('STILL:9');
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
      g.world.quality = { ...g.world.quality, mirror: 0 };
      d.skip(t);
      for (let k = 0; k < 100; k++) {
        g.tick(1 / 60);
        if (k % 10 === 9) await new Promise((r) => setTimeout(r, 4));
      }
    }, { id, q, t: Number(opt.t ?? 6) });
    if (opt.time) {
      (cost[id] ??= []).push(await page.evaluate(async (tear) => {
        const g = window.__FEVER_DEBUG__.game;
        if (tear) g.post.tear.progress = g.post.holdAt = 0.5;
        g.gauge.every = 1;
        g.gauge.clear();
        const t0 = performance.now();
        while (g.gauge.samples < 60 && performance.now() - t0 < 2500) {
          await new Promise((r) => requestAnimationFrame(r));
          g.gauge.begin();
          g.tick(0.0005);
          g.gauge.end();
        }
        g.post.holdAt = null;
        g.post.finishTear();
        return g.gauge.ms;
      }, !!opt.tear));
      continue;
    }
    await page.waitForTimeout(150);
    await page.screenshot({ path: `${shotDir}still-${id}-${dir}.png` });
    await page.screenshot({ path: `${shotDir}still-${id}-${dir}.jpg`, type: 'jpeg', quality: 90 });
  }
  if (errors.length) console.log(`ERRORS\n${errors.slice(0, 4).join('\n---\n').slice(0, 2500)}`);
}, { dir, width: 1600, height: 900, init, limit: 110, args: opt.time ? ['--disable-gpu-vsync', '--disable-frame-rate-limit'] : [] });
if (opt.time) {
  for (const [id, [a, b]] of Object.entries(cost)) console.log(`${id.padEnd(14)} ${q}: ${a.toFixed(2)} -> ${b.toFixed(2)} ms (${(((b - a) / a) * 100).toFixed(0)}%)`);
  process.exit();
}
await session(async (page) => {
  for (const id of dreams) {
    const pair = [opt.a ?? 'dist-before', opt.b ?? 'dist'].map((d) => `data:image/png;base64,${readFileSync(`${shotDir}still-${id}-${d}.png`).toString('base64')}`);
    const r = await page.evaluate(async (pair) => {
      const [a, b] = await Promise.all(pair.map(async (src) => {
        const im = new Image();
        im.src = src;
        await im.decode();
        const c = document.createElement('canvas');
        c.width = im.width;
        c.height = im.height;
        const x = c.getContext('2d');
        x.drawImage(im, 0, 0);
        return x.getImageData(0, 0, c.width, c.height).data;
      }));
      let sum = 0;
      let far = 0;
      for (let i = 0; i < a.length; i += 4) {
        const e = Math.max(Math.abs(a[i] - b[i]), Math.abs(a[i + 1] - b[i + 1]), Math.abs(a[i + 2] - b[i + 2]));
        sum += e;
        if (e > 24) far++;
      }
      return [sum / (a.length / 4), (far / (a.length / 4)) * 100];
    }, pair);
    console.log(`${id.padEnd(14)} mean difference ${r[0].toFixed(2)} of 255, clearly different ${r[1].toFixed(2)}% of the pixels`);
  }
}, { query: '', width: 400, height: 300 });
await sheet('still', 2, dreams.flatMap((id) => [opt.a ?? 'dist-before', opt.b ?? 'dist'].map((d) => `still-${id}-${d}`)), 900);
