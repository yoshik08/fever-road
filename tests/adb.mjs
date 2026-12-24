// One night on a real Android phone over USB, frame by frame: node tests/adb.mjs [night] [seconds] [--burst=home,iris] [--ratios=0.36,0.72,1] [--dir=dist] [--salt=1]
// Read tests/usb.mjs first: it is somebody's own phone, and it needs their word every time. --salt makes every shader new to the phone, as on a first visit.
import { onPhone, sh } from './usb.mjs';
import { sleep } from './harness.mjs';

const args = process.argv.slice(2);
const opt = Object.fromEntries(args.filter((a) => a.startsWith('--')).map((a) => a.slice(2).split('=')));
const [night = 1, secs = 45] = args.filter((a) => !a.startsWith('--')).map(Number);
const salt = opt.salt ? `&salt=${(Date.now() % 900000) + 1000}` : '';
await onPhone(async ({ run, until, picture, heat }) => {
  console.log(await run(() => {
    const g = window.__FEVER_DEBUG__.game;
    const s = g.drawingSize;
    return `${g.rendererName}, ${innerWidth}x${innerHeight} at ${devicePixelRatio.toFixed(2)}, drawn at ${s.x}x${s.y}, ${g.quality.id}, scale ${g.renderScale}`;
  }), `${heat()} °C`);
  await run((n) => {
    const d = window.__FEVER_DEBUG__;
    d.immortal(true);
    d.autopilot(true);
    window.__t0 = performance.now();
    window.__gaps = [];
    let last = 0;
    const f = (t) => { if (last) window.__gaps.push([t - window.__t0, t - last]); last = t; requestAnimationFrame(f); };
    requestAnimationFrame(f);
    d.night(n);
  }, night);
  const wait = await until(() => window.__FEVER_DEBUG__.game.phase === 'drive' && !window.__FEVER_DEBUG__.game.waiting && Math.round(performance.now() - window.__t0));
  console.log(`night ${night} begins ${wait} ms after it was chosen`);
  await sleep(secs * 1000);
  console.log(await run((wait) => {
    const l = window.__gaps.filter(([t]) => t > wait + 1200).map(([, d]) => d);
    const over = (ms) => l.filter((d) => d > ms).length;
    const s = [...l].sort((a, b) => a - b);
    const d = window.__FEVER_DEBUG__;
    return `${l.length} frames, middle ${s[s.length >> 1].toFixed(1)} ms, 99% ${s[Math.floor(s.length * 0.99)].toFixed(1)} ms, worst ${s.at(-1).toFixed(0)} ms; over 20: ${over(20)}, over 34: ${over(34)}, over 60: ${over(60)}, over 100: ${over(100)}; dream ${d.sim.flip.plan.index}, heap ${Math.round((performance.memory?.usedJSHeapSize ?? 0) / 1048576)} MB, ${d.info().memory.textures} textures, scale ${d.game.renderScale.toFixed(2)}`;
  }, wait));
  await picture(`adb-night${night}`);
  // Frames back to back, the last one waited for: what a picture really costs, whatever pace the screen has.
  for (const id of (opt.burst ?? '').split(',').filter(Boolean)) for (const ratio of (opt.ratios ?? '0.36,0.72,1').split(',').map(Number)) console.log(await run(async ({ id, ratio }) => {
    const d = window.__FEVER_DEBUG__;
    const g = d.game;
    const gl = g.renderer.getContext();
    if (g.sim.flip.def.id !== id) {
      g.losing = false;
      d.start('BURST:9');
      if (id !== 'home') await d.flip(id, [], { cut: true });
      d.skip(4);
      await new Promise((r) => setTimeout(r, 1200));
    }
    g.losing = true;
    g.renderScale = 1;
    g.quality = { ...g.quality, pixelRatio: ratio };
    g.resize();
    const px = new Uint8Array(4);
    const seen = [];
    for (let k = 0; k < 5; k++) {
      const t = performance.now();
      for (let i = 0; i < 12; i++) g.tick(1 / 60);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
      seen.push((performance.now() - t) / 12);
      await new Promise((r) => setTimeout(r, 40));
    }
    const s = g.drawingSize;
    return `${id.padEnd(9)} ${s.x}x${s.y} ${seen.map((v) => v.toFixed(1)).join(' ')} ms`;
  }, { id, ratio }));
  console.log(sh('dumpsys meminfo com.android.chrome').split('\n').filter((l) => /TOTAL PSS|Graphics:/.test(l)).slice(0, 2).map((l) => l.trim().replace(/\s+/g, ' ')).join('; '), `${heat()} °C`);
}, { dir: opt.dir ?? 'dist', query: `debug=1${salt}`, limit: Number(opt.limit ?? 230) });
process.exit();
