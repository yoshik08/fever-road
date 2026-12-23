// The morning that is not one: smooth, nothing of the game on screen, and safe to pause, restart or leave in the middle. node tests/wake.mjs
import { session, sleep } from './harness.mjs';

let bad = 0;
const say = (ok, text) => { if (!ok) bad++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${text}`); };
const { errors } = await session(async (page) => {
  const run = (fn, a) => page.evaluate(fn, a);
  /** An endless dream whose next change is a false awakening. Returns once it has begun. */
  const fall = async (code) => {
    await run(async (code) => {
      const d = window.__FEVER_DEBUG__;
      d.start(code);
      d.immortal(true);
      d.autopilot(true);
      const i = d.sim.flip.plan.index + 1;
      d.sim.director.at(i).falseWake = true;
      d.sim.director.force(i, d.flipDef('globe'), [], 60);
      d.game.prepareNext();
      await d.until(() => d.game.next?.ready, 15000);
      window.__score = d.sim.score;
      const gaps = (window.__gaps = []);
      let last = performance.now();
      const f = () => { const n = performance.now(); gaps.push(n - last); last = n; if (gaps === window.__gaps) requestAnimationFrame(f); };
      requestAnimationFrame(f);
      d.sim.flip.plan = { ...d.sim.flip.plan, duration: d.sim.flip.t };
      await d.until(() => d.game.falseWake > 0, 5000);
    }, code);
  };
  const look = () => run(() => {
    const d = window.__FEVER_DEBUG__;
    return { phase: d.game.phase, left: d.game.falseWake, hud: document.querySelector('.hud').classList.contains('on'), toys: d.game.toys.state.on, words: document.querySelector('.subs').classList.contains('on') ? document.querySelector('.subs p.on')?.textContent ?? '' : '', dream: d.sim.flip.def.id, t: d.sim.flip.t, score: d.sim.score };
  });
  await sleep(1200);
  await fall('WAKE:3');
  await sleep(1000);
  const a = await look();
  say(!a.hud && !a.toys, 'nothing of the game is on the screen');
  say(a.words.length > 0, `she speaks: "${a.words}"`);
  await sleep(2200);
  const b = await look();
  say(b.words.length > 0 && b.words !== a.words, `then he does: "${b.words}"`);
  say(b.t === a.t && b.score === a.score, 'the road waits meanwhile');
  await sleep(2600);
  const c = await look();
  say(c.left <= 0 && c.hud && c.toys && c.t > 0.3 && c.words === '', `the dream goes on (${c.dream}, ${c.t.toFixed(1)} s in)`);
  const g = await run(() => { const x = window.__gaps; window.__gaps = null; return x.slice(2); });
  say(Math.max(...g) < 34, `worst frame of the whole thing ${Math.max(...g).toFixed(1)} ms, ${g.length} frames`);

  await fall('WAKE:4');
  await sleep(1500);
  await run(() => window.__FEVER_DEBUG__.game.pause(true));
  const p1 = await look();
  await sleep(700);
  const p2 = await look();
  say(p1.phase === 'pause' && Math.abs(p1.left - p2.left) < 1e-6, 'a pause stops it');
  await run(() => window.__FEVER_DEBUG__.game.pause(false));
  await sleep(250);
  const p3 = await look();
  say(p3.left < p2.left && !p3.hud && !p3.toys, 'and it goes on without the toys coming back');
  await sleep(4200);
  say((await look()).left <= 0, 'and ends');

  await fall('WAKE:5');
  await sleep(1200);
  await run(() => window.__FEVER_DEBUG__.start('WAKE:6'));
  await sleep(500);
  const r = await look();
  say(r.phase === 'drive' && r.left <= 0 && r.hud && r.toys && r.dream === 'home' && r.words === '', 'starting over in the middle gives a clean run');

  await fall('WAKE:7');
  await sleep(1200);
  await run(() => window.__FEVER_DEBUG__.game.rest('title'));
  await sleep(600);
  const q = await look();
  say(q.phase === 'title' && q.left <= 0 && !q.toys && q.words === '', 'leaving for the title in the middle leaves nothing behind');

  // ---- once in the story: the third night, before the fifth dream, and not again when that dream is where he goes on
  await run(() => { const d = window.__FEVER_DEBUG__; d.game.save.nights = 2; d.night(3, 3); d.immortal(true); d.autopilot(true); });
  await run(() => window.__FEVER_DEBUG__.until(() => window.__FEVER_DEBUG__.sim.flip.def.id === 'office', 30000));
  await run(() => window.__FEVER_DEBUG__.until(() => window.__FEVER_DEBUG__.game.next?.ready && !window.__FEVER_DEBUG__.game.post.tearing, 15000));
  await run(() => { const s = window.__FEVER_DEBUG__.sim; s.flip.plan = { ...s.flip.plan, duration: s.flip.t }; });
  say(await run(() => window.__FEVER_DEBUG__.until(() => window.__FEVER_DEBUG__.game.falseWake > 0, 6000)), 'the story has one of its own, in the third night');
  await sleep(3400);
  say((await look()).words === 'I do her voice rather well.', 'and he says the line that belongs there');
  say(await run(() => window.__FEVER_DEBUG__.until(() => window.__FEVER_DEBUG__.game.falseWake <= 0 && window.__FEVER_DEBUG__.sim.flip.def.id === 'opart' && window.__FEVER_DEBUG__.sim.flip.t > 0.4, 6000)), 'then nothing is moving');
  say(await run(() => { const d = window.__FEVER_DEBUG__; d.night(3, 4); return d.sim.director.at(1).falseWake === false && d.sim.director.at(1).flip.id === 'opart'; }), 'going on from that dream starts the dream at once');
}, { width: 1600, height: 900, limit: 130 });
say(errors.length === 0, `no errors${errors.length ? `: ${errors.slice(0, 2).join(' | ')}` : ''}`);
process.exitCode ||= bad ? 1 : 0;
