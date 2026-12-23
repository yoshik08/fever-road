// Flash meter for calm mode. A flash is a pair of opposing luminance changes of 10% or more (WCAG 2.3.1).
// The limit is three in any second over a quarter of the screen. Cells: 4 x 3, so the third-worst cell decides.
import { session, shot, sleep } from './harness.mjs';

const RISKY = ['storm', 'powercut', 'channel', 'bossalarm', 'pinball', 'canyon', 'theatre', 'pulse'];
let fail = 0;
const { errors } = await session(
  async (page) => {
    const run = (fn, a) => page.evaluate(fn, a);
    await run(() => {
      const d = window.__FEVER_DEBUG__;
      d.immortal(true);
      d.autopilot(true);
      const g = d.game;
      g.setCalm(true);
      const c = new OffscreenCanvas(32, 18);
      const x = c.getContext('2d', { willReadFrequently: true });
      const old = g.onDrawn;
      const lin = Float32Array.from({ length: 256 }, (_, i) => (i / 255 <= 0.04045 ? i / 255 / 12.92 : ((i / 255 + 0.055) / 1.055) ** 2.4));
      window.__cells = null;
      g.onDrawn = () => {
        old();
        if (!window.__cells) return;
        x.drawImage(g.canvas, 0, 0, 32, 18);
        const p = x.getImageData(0, 0, 32, 18).data;
        const cells = new Float32Array(12);
        for (let j = 0; j < 18; j++) for (let i = 0; i < 32; i++) {
          const k = (j * 32 + i) * 4;
          cells[Math.floor(j / 6) * 4 + Math.floor(i / 8)] += (0.2126 * lin[p[k]] + 0.7152 * lin[p[k + 1]] + 0.0722 * lin[p[k + 2]]) / 48;
        }
        window.__cells.push([performance.now(), ...cells]);
      };
      d.start('CALM:9');
    });
    const measure = async (id) => {
      await run((id) => {
        window.__cells = [];
        return window.__FEVER_DEBUG__.flip(id, [], { settle: false });
      }, id);
      await sleep(2300);
      return run(() => {
        const rows = window.__cells;
        window.__cells = null;
        const worst = [];
        for (let c = 1; c <= 12; c++) {
          // Turning points of at least 10%.
          const turns = [];
          let ext = rows[0][c];
          let dir = 0;
          for (const r of rows) {
            const v = r[c];
            if (dir >= 0 && v < ext - 0.1 && Math.min(v, ext) < 0.8) turns.push(r[0]), (dir = -1), (ext = v);
            else if (dir <= 0 && v > ext + 0.1 && Math.min(v, ext) < 0.8) turns.push(r[0]), (dir = 1), (ext = v);
            else if ((dir >= 0 && v > ext) || (dir <= 0 && v < ext)) ext = v;
          }
          let most = 0;
          for (let i = 0; i < turns.length; i++) most = Math.max(most, turns.filter((t) => t >= turns[i] && t < turns[i] + 1000).length);
          worst.push(most / 2);
        }
        worst.sort((a, b) => b - a);
        return worst[2];
      });
    };
    for (const id of RISKY) {
      const calm = await measure(id);
      if (calm > 3) fail++;
      console.log(`${calm > 3 ? 'FAIL' : 'ok  '} ${id.padEnd(10)} calm mode: ${calm.toFixed(1)} flashes in the worst second`);
      if (id === 'storm') await shot(page, 'calm-storm');
    }
  },
  { width: 1280, height: 720, limit: 56 },
);
if (errors.length) console.log(errors.slice(0, 3).join('\n'));
process.exitCode = fail || errors.length ? 1 : 0;
