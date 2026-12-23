// The computer stands still for a second in the middle of a drive: does the road go on from where it was, gently? node tests/stood.mjs
import { session, sleep } from './harness.mjs';

let bad = 0;
const say = (ok, text) => { if (!ok) bad++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${text}`); };
await session(async (page) => {
  await sleep(1500);
  const r = await page.evaluate(() => new Promise((done) => {
    const d = window.__FEVER_DEBUG__;
    const g = d.game;
    d.immortal(true);
    d.autopilot(true);
    d.night(1, 0);
    const log = [];
    let stop = 0;
    const f = () => {
      const now = performance.now();
      const t = g.sim.flip.t;
      if (!stop && t > 4) {
        // Nothing on this page moves for 0.9 s, just as when Windows holds everybody.
        const before = t;
        while (performance.now() < now + 900);
        stop = performance.now();
        log.push([0, before]);
      } else if (stop) {
        log.push([(now - stop) / 1000, t]);
        if (now - stop > 2600) return done(log);
      }
      requestAnimationFrame(f);
    };
    f();
  }));
  const at = (s) => r.find(([x]) => x >= s) ?? r.at(-1);
  const rate = (a, b) => (at(b)[1] - at(a)[1]) / (at(b)[0] - at(a)[0]);
  const jump = r[2][1] - r[0][1];
  say(jump < 0.04, `the road moved on ${(jump * 1000).toFixed(0)} ms in the first pictures after 900 ms of standstill`);
  say(rate(0.03, 0.2) < 0.55, `then time runs at ${rate(0.03, 0.2).toFixed(2)} of its speed`);
  say(rate(1.8, 2.5) > 0.9, `and at ${rate(1.8, 2.5).toFixed(2)} two seconds later`);
}, { limit: 40 });
process.exitCode ||= bad ? 1 : 0;
