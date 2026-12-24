// Moving pictures of the game for the README, stepped picture by picture so that nothing stutters: node tests/clips.mjs [main] [boost] [fly] [slip]
// Every picture is drawn twice as large as it is kept. Makes docs/readme/clip-<name>.webp, an animated WebP put together right here.
import { statSync, writeFileSync } from 'node:fs';
import { root, session } from './harness.mjs';

const FPS = 20;
const CLIPS = {
  // Three worlds and back to the first. `how` is the way each is torn away.
  main: { size: [832, 468], q: 0.5, ids: ['cereal', 'lava', 'jelly', 'cereal'], how: ['rip', 'slice', 'drift'], secs: [2, 2.7, 2.7, 1.5] },
  boost: { size: [560, 316], q: 0.5, ids: ['horizon'], secs: [3], act: 'boost' },
  fly: { size: [560, 316], q: 0.5, ids: ['ice'], secs: [3.2], act: 'fly' },
  slip: { size: [560, 316], q: 0.5, ids: ['suburb'], secs: [2.6], act: 'slip' },
};
const only = process.argv.slice(2).filter((a) => !a.startsWith('--'));

/** Still WebPs, one after another, as one that moves. */
function movie(frames, [w, h], ms) {
  const u24 = (v) => Buffer.from([v & 255, (v >> 8) & 255, (v >> 16) & 255]);
  const chunk = (tag, data) => { const head = Buffer.alloc(8); head.write(tag, 0, 'latin1'); head.writeUInt32LE(data.length, 4); return Buffer.concat([head, data, Buffer.alloc(data.length & 1)]); };
  const parts = [chunk('VP8X', Buffer.concat([Buffer.from([2, 0, 0, 0]), u24(w - 1), u24(h - 1)])), chunk('ANIM', Buffer.from([0, 0, 0, 255, 0, 0]))];
  for (const f of frames) {
    // Behind the file's own head are the chunks of the picture; only the picture itself is wanted.
    let at = 12;
    let picture = null;
    while (at < f.length) { const size = f.readUInt32LE(at + 4); if (/^VP8[ L]$/.test(f.toString('latin1', at, at + 4))) picture = f.subarray(at, at + 8 + size + (size & 1)); at += 8 + size + (size & 1); }
    parts.push(chunk('ANMF', Buffer.concat([u24(0), u24(0), u24(w - 1), u24(h - 1), u24(ms), Buffer.from([2]), picture])));
  }
  const body = Buffer.concat([Buffer.from('WEBP', 'latin1'), ...parts]);
  const head = Buffer.alloc(8);
  head.write('RIFF', 0, 'latin1');
  head.writeUInt32LE(body.length, 4);
  return Buffer.concat([head, body]);
}

for (const [name, c] of Object.entries(CLIPS)) {
  if (only.length && !only.includes(name)) continue;
  await session(async (page, { errors }) => {
    await page.evaluate(() => document.head.append(Object.assign(document.createElement('style'), { textContent: '#ui{visibility:hidden}' })));
    const frames = await page.evaluate(async ({ c, FPS }) => {
      const d = window.__FEVER_DEBUG__;
      const g = d.game;
      const sim = d.sim;
      const [w, h] = c.size;
      const paper = new OffscreenCanvas(w, h);
      const ctx = paper.getContext('2d', { alpha: false });
      ctx.imageSmoothingQuality = 'high';
      const list = [];
      await d.setQuality('ultra');
      await g.paved();
      g.losing = true;
      d.immortal(true);
      d.autopilot(true);
      d.start('STILL:9');
      // What the hands do on top of the autopilot
      const extra = {};
      const step = sim.step.bind(sim);
      sim.step = (input) => { step({ ...input, ...extra }); extra.boostEdge = extra.slipEdge = extra.jumpEdge = false; };
      const go = async (id, how) => {
        const i = sim.flip.plan.index + 1;
        sim.director.force(i, d.flipDef(id), [], 600);
        if (how) sim.director.at(i).transition = how;
        g.prepareNext();
        await g.loom.finish();
        await d.until(() => g.next?.ready === true);
        return i;
      };
      const tear = () => { sim.flip.plan = { ...sim.flip.plan, duration: sim.flip.t }; };
      const still = () => { g.world.quality = { ...g.world.quality, mirror: 0 }; };
      const pre = [];
      const last = 6;
      const total = c.secs.reduce((a, b) => a + b, 0) * FPS;
      const shoot = async () => {
        ctx.globalAlpha = 1;
        ctx.drawImage(g.canvas, 0, 0, w, h);
        // The end runs into the moments before the beginning, so nobody sees where it starts again.
        const k = Math.round(list.length - (total - last));
        if (k >= 0 && pre[k]) { ctx.globalAlpha = (k + 1) / (last + 1); ctx.drawImage(pre[k], 0, 0); }
        const bytes = new Uint8Array(await (await paper.convertToBlob({ type: 'image/webp', quality: c.q })).arrayBuffer());
        let s = '';
        for (let i = 0; i < bytes.length; i += 32768) s += String.fromCharCode(...bytes.subarray(i, i + 32768));
        list.push(btoa(s));
      };
      let i = await go(c.ids[0]);
      tear();
      for (let k = 0; k < 90 && sim.flip.plan.index !== i; k++) g.tick(1 / 60);
      g.post.finishTear();
      g.rig.cut();
      g.car.settle();
      still();
      d.skip(4);
      const car = sim.car;
      if (c.act) {
        // An empty road, and on it only what this one is about
        sim.spawner?.quiet?.(60);
        sim.entities.length = 0;
      }
      for (let k = 0; k < 90; k++) { if (c.act) sim.entities.length = 0; g.tick(1 / 60); if (k % 15 === 14) await new Promise((r) => setTimeout(r, 4)); }
      const wall = [];
      if (c.act === 'fly') sim.ramp(car.s + car.speed * 0.95, 0, 4);
      if (c.act === 'slip') for (const [at, x] of [[1.05, 0], [1.9, 2.2]]) wall.push(sim.spawn('tower', car.s + car.speed * at, x));
      const mine = c.act ? new Set(sim.entities) : null;
      const pace = () => {
        if (!c.act) return;
        for (let k = sim.entities.length - 1; k >= 0; k--) if (!mine.has(sim.entities[k])) sim.entities.splice(k, 1);
        if (c.act !== 'boost') extra.steer = Math.max(-1, Math.min(1, ((c.act === 'fly' ? 0 : 0) - car.x) * 0.35 - car.vx * 0.08));
      };
      const beat = (n) => {
        if (c.act === 'boost' && n > 8 && n < 46 && n % 3 === 0) extra.boostEdge = true;
        if (!c.act && n % 26 > 10 && n % 26 < 22 && n % 3 === 0) extra.boostEdge = true;
        if (c.act === 'slip') { const next = wall.find((e) => e.s > car.s); if (next && next.s - car.s < car.speed * 0.13 && !car.slip) { extra.slipEdge = true; extra.steer = next === wall[0] ? 1 : -1; } }
      };
      for (let k = 0; k < last; k++) { pace(); g.tick(1 / FPS); const b = new OffscreenCanvas(w, h); b.getContext('2d', { alpha: false }).drawImage(g.canvas, 0, 0, w, h); pre.push(b); }
      let n = 0;
      for (let k = 0; k < c.ids.length; k++) {
        if (k + 1 < c.ids.length) i = await go(c.ids[k + 1], c.how[k]);
        for (let f = 0; f < c.secs[k] * FPS; f++) { pace(); beat(n++); g.tick(1 / FPS); await shoot(); }
        if (k + 1 < c.ids.length) { tear(); for (let t = 0; t < 4 && sim.flip.plan.index !== i; t++) g.tick(1 / 120); still(); }
      }
      return list;
    }, { c, FPS });
    const file = `${root}docs/readme/clip-${name}.webp`;
    writeFileSync(file, movie(frames.map((f) => Buffer.from(f, 'base64')), c.size, 1000 / FPS));
    // For whoever has asked their system for less motion
    writeFileSync(`${root}docs/readme/clip-${name}-still.webp`, Buffer.from(frames[Math.round(frames.length * 0.18)], 'base64'));
    console.log(`${name}: ${frames.length} pictures, ${(statSync(file).size / 1e6).toFixed(2)} MB${errors.length ? `\nERRORS ${errors.slice(0, 3).join('\n').slice(0, 1200)}` : ''}`);
  }, { width: c.size[0] * 2, height: c.size[1] * 2, limit: 170, save: { nights: 2, settings: { quality: 'ultra', captions: false } } });
}
