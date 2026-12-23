// A trailer recorded from the game while it plays, with its own sound: node tests/trailer.mjs [--short]
// Needs the graphics card to itself, or it will stutter for everybody who watches it. Makes press/trailer.webm.
import { createWriteStream, statSync } from 'node:fs';
import { root, session, sleep } from './harness.mjs';

const short = process.argv.includes('--short');
/** Dream, seconds in it before the next one tears it away, how it is torn, and what happens there. */
const CUTS = short
  ? [['cereal', 2.2, 'rip'], ['iris', 2.2, 'slice']]
  : [
    ['cereal', 3.0, 'slice', 'hammer'], ['jelly', 3.0, 'rip', 'fly'], ['iris', 2.8, 'shatter', 'hammer'], ['lava', 2.6, 'drift', 'fly'], ['bones', 2.8, 'rip', 'hammer'],
    ['opart', 3.0, 'slice', 'hammer'], ['theatre', 2.4, 'shatter', ''], ['bossmoon', 3.4, 'mask', 'hammer'], ['horizon', 2.6, 'collapse', 'fly'],
  ];
const file = `${root}press/trailer${short ? '-short' : ''}.webm`;
const out = createWriteStream(file);
await session(async (page) => {
  const run = (fn, a) => page.evaluate(fn, a);
  await page.exposeFunction('__keep', (b64) => void out.write(Buffer.from(b64, 'base64')));
  await page.keyboard.press('Shift');
  await run((cuts) => {
    const d = window.__FEVER_DEBUG__;
    const s = d.game.save;
    s.nights = 2;
    s.settings.captions = false;
    d.immortal(true);
    d.autopilot(true);
    window.__cuts = cuts;
    d.night(3, 1);
  }, CUTS);
  await sleep(2500);
  // Everything is woven before the recording begins: each world waits for its turn, and nothing is built while it runs.
  await run(async () => {
    const d = window.__FEVER_DEBUG__;
    const g = d.game;
    const stream = g.canvas.captureStream(60);
    for (const t of window.__tape?.stream.getAudioTracks() ?? []) stream.addTrack(t);
    const rec = (window.__rec = new MediaRecorder(stream, { mimeType: 'video/webm;codecs=vp9,opus', videoBitsPerSecond: 18e6, audioBitsPerSecond: 192e3 }));
    window.__sent = Promise.resolve();
    rec.ondataavailable = (e) => {
      window.__sent = window.__sent.then(async () => {
        const bytes = new Uint8Array(await e.data.arrayBuffer());
        let b = '';
        for (let i = 0; i < bytes.length; i += 32768) b += String.fromCharCode(...bytes.subarray(i, i + 32768));
        await window.__keep(btoa(b));
      });
    };
    window.__gaps = [];
  });
  for (const [i, [id, seconds, how, what]] of CUTS.entries()) {
    // The next world is made while the tape is standing still.
    await run(async ([id, how, i]) => {
      const d = window.__FEVER_DEBUG__;
      const k = d.sim.flip.plan.index + 1;
      d.sim.director.force(k, d.flipDef(id), [], 600);
      d.sim.director.at(k).transition = how;
      d.game.prepareNext();
      await d.until(() => d.game.next?.ready, 30000);
      if (i === 0) window.__rec.start(500);
      else window.__rec.resume();
      let last = performance.now();
      const look = () => { const n = performance.now(); if (window.__rec.state === 'recording') window.__gaps.push(n - last); last = n; requestAnimationFrame(look); };
      if (i === 0) look();
      await new Promise((r) => setTimeout(r, 420));
      d.sim.flip.plan = { ...d.sim.flip.plan, duration: d.sim.flip.t, transition: how };
    }, [id, how, i]);
    await sleep(900);
    if (what) await run((what) => {
      const g = window.__FEVER_DEBUG__.sim;
      let n = 0;
      const t = setInterval(() => { g.kick(); g.chain = Math.max(g.chain, 8); g.chainT = 2; if (++n > 9) clearInterval(t); }, 170);
      if (what === 'fly') g.car.vy = Math.max(g.car.vy, 12);
    }, what);
    await sleep(seconds * 1000);
    await run(() => window.__rec.pause());
  }
  const gaps = await run(async () => {
    const rec = window.__rec;
    const done = new Promise((r) => (rec.onstop = r));
    rec.stop();
    await done;
    await window.__sent;
    return window.__gaps;
  });
  const late = gaps.filter((g) => g > 25 && g < 5000).length;
  console.log(`${gaps.length} pictures, ${late} of them late, worst ${Math.max(...gaps.filter((g) => g < 5000)).toFixed(0)} ms, sound ${await run(() => (window.__tape ? window.__tape.stream.getAudioTracks().length : 0))} track`);
}, {
  width: 1920, height: 1080, limit: 170, save: { settings: { quality: 'high' } }, args: ['--autoplay-policy=no-user-gesture-required'],
  // Whatever goes to the speakers also goes on tape.
  init: () => {
    const old = AudioNode.prototype.connect;
    AudioNode.prototype.connect = function (to, ...rest) {
      if (to instanceof AudioDestinationNode && !(this.context instanceof OfflineAudioContext)) old.call(this, (window.__tape ??= this.context.createMediaStreamDestination()));
      return old.call(this, to, ...rest);
    };
  },
});
await new Promise((r) => out.end(r));
console.log(`${file}: ${(statSync(file).size / 1e6).toFixed(1)} MB`);
