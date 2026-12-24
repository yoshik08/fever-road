// Every trick the picture can do, in two builds side by side: node tests/effects.mjs [dist-before] [dist] [--q=high] [--dream=home]
import { session, shotDir } from './harness.mjs';
import { sheet } from './sheet.mjs';

const args = process.argv.slice(2);
const opt = Object.fromEntries(args.filter((a) => a.startsWith('--')).map((a) => a.slice(2).split('=')));
const dirs = args.filter((x) => !x.startsWith('--'));
if (dirs.length < 2) dirs.splice(0, 9, 'dist-before', 'dist');
const q = opt.q ?? 'high';
const LOOKS = { plain: {}, wave: { wave: 1 }, melt: { melt: 1 }, fisheye: { fisheye: 0.7 }, kaleido: { kaleido: 1 }, pixel: { pixel: 0.8 }, mirror: { mirror: 1 }, glitch: { glitch: 1 }, ink: { ink: 1 }, halftone: { halftone: 1 }, thermal: { thermal: 1 }, negative: { negative: 1 }, poster: { poster: 1 }, mono: { mono: 1 }, scan: { scan: 1 }, rear: { rear: 1 } };
const PUSH = { delirium: { delirium: 1 }, strings: { cracks: 0.95 }, drift: { drift: 1 }, impact: { impact: 1 }, heat: { heat: 1 }, trip: { trip: 1 }, lids: { lids: 0.5 }, dark: { dark: 0.6 }, white: { white: 0.6 }, bars: { bars: 1 }, punch: { punch: 1 }, fever: { fever: 1, speed: 1 } };
await Promise.all(dirs.map((dir) => session(async (page, { errors }) => {
  await page.evaluate(() => document.head.append(Object.assign(document.createElement('style'), { textContent: '#ui{visibility:hidden}' })));
  await page.evaluate(async ({ q, dream }) => {
    const d = window.__FEVER_DEBUG__;
    const g = d.game;
    if (g.quality.id !== q) { await d.setQuality(q); await g.paved(); }
    g.losing = true;
    d.immortal(true);
    d.autopilot(true);
    d.start('STILL:9');
    if (dream !== 'home') {
      const i = g.sim.flip.plan.index + 1;
      g.sim.director.force(i, d.flipDef(dream), [], 600);
      g.prepareNext();
      await g.loom.finish();
      g.sim.flip.plan = { ...g.sim.flip.plan, duration: g.sim.flip.t };
      for (let k = 0; k < 90 && g.sim.flip.plan.index !== i; k++) g.tick(1 / 60);
      g.post.finishTear();
      g.rig.cut();
      g.car.settle();
    }
    d.skip(6);
    for (let k = 0; k < 60; k++) g.tick(1 / 60);
  }, { q, dream: opt.dream ?? 'home' });
  const one = async (name, look, push, calm = false, tear = -1) => {
    await page.evaluate(({ look, push, calm, tear }) => {
      const g = window.__FEVER_DEBUG__.game;
      const p = g.post;
      if (p.calm !== calm) { p.calm = calm; }
      p.setLook([g.world.def.look, look], true);
      const keep = {};
      for (const k in push) keep[k] = p[k];
      const draw = p.render.bind(p);
      p.render = (dt, t) => { Object.assign(p, push); draw(dt, t); };
      if (tear >= 0) { p.begin(window.__FEVER_DEBUG__.transitions[tear], 1, g.renderer && p.sunColor === undefined ? { x: 1, y: 0.5, z: 0.2, isVector3: true } : p.sunColor, 5); p.holdAt = 0.5; }
      for (let k = 0; k < (calm ? 40 : 2); k++) g.tick(0.0005);
      delete p.render;
      p.holdAt = null;
      if (tear >= 0) p.finishTear();
      Object.assign(p, keep);
    }, { look, push, calm, tear });
    await page.waitForTimeout(40);
    await page.screenshot({ path: `${shotDir}fx-${dir}-${name}.jpg`, type: 'jpeg', quality: 86 });
  };
  for (const [k, v] of Object.entries(LOOKS)) await one(k, v, {});
  for (const [k, v] of Object.entries(PUSH)) await one(k, {}, v);
  for (let t = 0; t < 8; t++) await one(`tear${t}`, {}, {}, false, t);
  await one('calm', {}, {}, true);
  if (errors.length) console.log(`${dir} ERRORS\n${errors.slice(0, 3).join('\n---\n').slice(0, 2000)}`);
}, { dir, width: 960, height: 540, limit: 170 })));
const names = [...Object.keys(LOOKS), ...Object.keys(PUSH), ...Array.from({ length: 8 }, (_, i) => `tear${i}`), 'calm'];
for (let i = 0; i < names.length; i += 20) await sheet(`effects-${q}-${i / 20 + 1}`, 8, names.slice(i, i + 20).flatMap((n) => dirs.map((d, k) => ({ file: `fx-${d}-${n}`, label: `${n} ${k ? 'new' : 'old'}` }))), 400, 84);
