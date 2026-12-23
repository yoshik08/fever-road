// Is there really something in the sky? Finds, for every patch of the stereogram, how far it repeats, and paints that as height.
import { session, sleep, shotDir } from './harness.mjs';
import { writeFileSync } from 'node:fs';

let ok = 0;
const { errors } = await session(async (page) => {
  await page.evaluate(async () => {
    const d = window.__FEVER_DEBUG__;
    d.autopilot(true);
    d.immortal(true);
    d.start('EYE');
    await d.flip('magiceye', [], { cut: true });
    d.game.toys.state.on = false;
  });
  await sleep(1500);
  const out = await page.evaluate(async () => {
    const g = window.__FEVER_DEBUG__.game;
    const w = g.canvas.width;
    const h = Math.round(g.canvas.height * 0.46);
    const c = new OffscreenCanvas(w, h);
    const x = c.getContext('2d', { willReadFrequently: true });
    const all = [];
    for (let kind = 0; kind < 4; kind++) {
      // The sky shows one picture for sixteen seconds.
      const shot = await new Promise((done) => {
        const old = g.onDrawn;
        g.time = kind * 16 + 6;
        let n = 0;
        g.onDrawn = () => {
          old();
          if (++n < 4) return;
          x.drawImage(g.canvas, 0, 0);
          g.onDrawn = old;
          done(x.getImageData(0, 0, w, h).data);
        };
      });
      const L = new Float32Array(w * h);
      for (let i = 0; i < w * h; i++) L[i] = shot[i * 4] * 0.5 + shot[i * 4 + 1] - shot[i * 4 + 2] * 0.5;
      const step = 8;
      const cols = Math.floor(w / step);
      const rows = Math.floor(h / step);
      const map = new Float32Array(cols * rows);
      for (let r = 1; r < rows - 1; r++) for (let q = 0; q < cols; q++) {
        const cx = q * step;
        if (cx < 150) continue;
        let best = 0;
        let bestE = Infinity;
        for (let s = 78; s <= 124; s++) {
          let e = 0;
          for (let dy = -6; dy <= 6; dy += 2) for (let dx = -10; dx <= 10; dx += 2) {
            const a = (r * step + dy) * w + Math.min(w - 1, cx + dx);
            e += Math.abs((L[a] ?? 0) - (L[a - s] ?? 0));
          }
          if (e < bestE) (bestE = e), (best = s);
        }
        map[r * cols + q] = best;
      }
      const o = new OffscreenCanvas(cols * 4, rows * 4);
      const y = o.getContext('2d');
      const hist = {};
      for (let r = 0; r < rows; r++) for (let q = 0; q < cols; q++) {
        const v = map[r * cols + q];
        if (v) hist[v] = (hist[v] ?? 0) + 1;
        const k = v ? Math.round(((118 - v) / 30) * 255) : 0;
        y.fillStyle = `rgb(${k},${k},${v ? Math.min(255, k + 50) : 0})`;
        y.fillRect(q * 4, r * 4, 4, 4);
      }
      // Wall in the corners, something nearer in the middle.
      const at = (fx, fy) => map[Math.floor(fy * rows) * cols + Math.floor(fx * cols)];
      let near = 0;
      let n = 0;
      for (let r = Math.floor(rows * 0.25); r < rows * 0.75; r++) for (let q = Math.floor(cols * 0.42); q < cols * 0.58; q++) (n++, (near += map[r * cols + q] < 112 ? 1 : 0));
      const b = await o.convertToBlob({ type: 'image/png' });
      const u = new Uint8Array(await b.arrayBuffer());
      let s = '';
      for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192));
      all.push({ png: btoa(s), wall: [at(0.2, 0.2), at(0.85, 0.2), at(0.25, 0.6)], near: near / n });
    }
    return all;
  });
  out.forEach((o, i) => {
    writeFileSync(`${shotDir}magiceye-depth-${i}.png`, Buffer.from(o.png, 'base64'));
    const good = o.near > 0.2 && o.wall.filter((v) => Math.abs(v - 118) <= 1).length >= 2;
    if (good) ok++;
    console.log(`${good ? 'ok  ' : 'FAIL'} picture ${i}: the wall repeats every ${o.wall.join(', ')} px, ${(o.near * 100).toFixed(0)}% of the middle stands out from it`);
  });
}, { width: 1600, height: 900 });
if (errors.length) console.log(errors.slice(0, 3).join('\n'));
process.exitCode = ok === 4 && !errors.length ? 0 : 1;
