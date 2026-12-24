// One check for each bug of the review of 2026-12-24, so that none comes back: node tests/fixes.mjs. About a minute.
// Rules without a picture (roads, doors, saves, dice) are in tests/fuzz.mjs.
import { readFileSync } from 'node:fs';
import { noHelp, root, session, sleep } from './harness.mjs';

/** `--dir=dist-before` holds an older build against the same questions. Only the interface of today is known here, so it may stop halfway. */
const dir = process.argv.find((a) => a.startsWith('--dir='))?.slice(6);
let bad = 0;
const say = (ok, text) => { if (!ok) bad++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${text}`); };
const src = (p) => readFileSync(`${root}src/${p}`, 'utf8');

// ---- nothing to run: the sound of the birds, and pow
say(!/setTimeout\(\(\) => \w+\.disconnect\(\)/.test(src('audio/audio.ts')), 'no sound is unplugged by a clock while it may still have something to play');
say(/#define pow\(x,y\) pow\(max\(x,0\.\),y\)/.test(src('render/glsl.ts')), 'pow in every dream is guarded against numbers below zero');

await session(async (page, { errors }) => {
  const run = (fn, a) => page.evaluate(fn, a);
  say((await run(() => window.__FEVER_DEBUG__.game.quality.id)) !== undefined, 'a save with an unknown quality ("banana") starts the game');
  const kept = await run(() => { const s = window.__FEVER_DEBUG__.game.save; return [s.settings.quality, s.autoQuality]; });
  say(kept[0] === 'auto' && ['low', 'high', 'ultra', null].includes(kept[1]), `and is mended: quality ${kept[0]}, learned ${kept[1]}`);
  await run(() => window.__FEVER_DEBUG__.game.paved());

  const cube = await run(() => {
    const w = window.__FEVER_DEBUG__.game.home;
    return w.cube.children.map((c) => { const e = c.matrixWorld.elements; return [-e[8], -e[9], -e[10]].map((v) => Math.round(v)).join(); });
  });
  say(new Set(cube).size === 6, `the reflection looks in ${new Set(cube).size} directions`);

  const guarded = await run(() => {
    const g = window.__FEVER_DEBUG__.game;
    const all = [...g.home.drawables, ...g.room.drawables].map((m) => m.material).filter((m) => /pow\(/.test(m.fragmentShader));
    const gl = g.renderer.getContext();
    const c = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); return [x, gl.getShaderParameter(x, gl.COMPILE_STATUS)]; };
    const [, ok] = c(gl.FRAGMENT_SHADER, '#version 300 es\nprecision highp float;\n#define pow(x,y) pow(max(x,0.),y)\nuniform float u;out vec4 o;void main(){o=vec4(pow(vec3(u-1.),vec3(2.2)),pow(1.-abs(dot(vec2(u),vec2(1.))),3.));}');
    return [all.length, all.filter((m) => m.fragmentShader.includes('#define pow(')).length, ok];
  });
  say(guarded[0] === guarded[1] && guarded[2], `${guarded[1]} of ${guarded[0]} materials with a pow carry the guard, and it compiles`);

  // ---- the store
  const store = await run(async () => {
    const d = window.__FEVER_DEBUG__;
    const g = d.game;
    g.losing = true;
    const p = g.pantry;
    d.start('SHAPES:9');
    const code = { ...g.sim.code };
    g.rest('title');
    g.haunting.last = { code: code.text, score: 1, data: new Float32Array(400), count: 100 };
    const cook = async (list) => { p.want(list); for (let i = 0; i < 4000 && !p.full; i++) { p.work(true); if (i % 4 === 0) await new Promise((r) => setTimeout(r, 0)); } return p.full; };
    const shape = (w) => { while (w.jobs.length) w.jobs.shift().run(); return w.drawables.map((m) => `${m.geometry.index?.count ?? 0}/${m.geometry.getAttribute('position')?.count ?? 0}`).join(' '); };
    const out = { runs: [], keys: 0 };
    for (const [what, goose] of [['ghost', false], ['goose', true]]) {
      goose ? g.spells.add('goose') : g.spells.clear();
      const list = g.recipe(code, 'dream', {}, null);
      const full = await cook(list);
      g.haunting.begin(goose ? '' : code.text);
      g.attract = false;
      const plan = list.length && g.sim.director.at(1);
      const label = list[0].key;
      const had = p.shelves.get(label)?.size ?? 0;
      const one = g.weave(plan);
      const a = shape(one);
      const left = one.stock?.size ?? -1;
      const two = g.weave(plan);
      const b = shape(two);
      out.runs.push({ what, full, had, left, same: a === b, haunted: one.jobs.length === 0 && !!one.ghost, n: one.drawables.length });
      one.dispose();
      two.dispose();
      g.attract = true;
      g.haunting.begin('');
    }
    const plain = new Set();
    for (const [ghost, goose] of [[false, false], [true, false], [false, true]]) { goose ? g.spells.add('goose') : g.spells.clear(); plain.add(g.label(g.sim.director.at(1), ghost)); }
    out.keys = plain.size;
    g.spells.clear();
    return out;
  });
  for (const r of store.runs) say(r.full && r.had > 5 && r.left === 0 && r.same, `store with a ${r.what}: ${r.had} shapes prepared, ${r.left} left over, ${r.n} things ${r.same ? 'the same as' : 'DIFFERENT from'} when built live${r.what === 'ghost' ? `, ghost ${r.haunted}` : ''}`);
  say(store.keys === 3, 'ghost, goose and neither have shelves of their own');
  const room = await run(async () => {
    const g = window.__FEVER_DEBUG__.game;
    const p = g.pantry;
    const seen = [];
    for (let n = 0; n < 7; n++) {
      const code = { ...g.sim.code, seed: 1000 + n * 77, text: `ROOM-${n}:9`, words: `ROOM-${n}` };
      p.want(g.recipe(code, 'dream', {}, null));
      for (let i = 0; i < 4000 && !p.full; i++) { p.work(true); if (i % 4 === 0) await new Promise((r) => setTimeout(r, 0)); }
      seen.push([p.stored, p.shelves.size, g.renderer.info.programs.length, g.renderer.info.memory.geometries]);
    }
    g.losing = false;
    return seen;
  });
  say(room.at(-1)[0] <= 14 && room.every((r) => r[1] <= 3), `after seven more endless dreams the store keeps ${room.map((r) => r[0]).join(', ')} sets of shaders, ${room.at(-1)[1]} shelves; ${room.map((r) => r[2]).join(', ')} programs; ${room.map((r) => r[3]).join(', ')} geometries`);

  // ---- a door does not lead into nothing
  await run(() => window.__FEVER_DEBUG__.start('DOOR:9'));
  await run(() => window.__FEVER_DEBUG__.until(() => window.__FEVER_DEBUG__.game.next?.ready, 30000));
  const door = await run(() => {
    const d = window.__FEVER_DEBUG__;
    const g = d.game;
    d.immortal(true);
    g.losing = true;
    const next = g.next;
    const work = g.loom.work;
    g.loom.work = () => {};
    next.ready = false;
    const at = g.sim.flip.plan.index;
    // Worse than any door: over in the middle of a slow frame, with ten more steps to come.
    const step = g.sim.step;
    let steps = 0;
    g.sim.step = function (c) { step.call(this, c); if (++steps === 3) this.flip.plan = { ...this.flip.plan, duration: this.flip.t }; };
    for (let i = 0; i < 30; i++) g.tick(0.1);
    delete g.sim.step;
    const waited = g.sim.flip.plan.index === at && g.world !== next;
    next.ready = true;
    for (let i = 0; i < 30 && g.sim.flip.plan.index === at; i++) g.tick(1 / 60);
    const r = [waited, g.sim.flip.plan.index === at + 1, g.world === next];
    g.loom.work = work;
    g.losing = false;
    return r;
  });
  say(door.every(Boolean), `with the next dream unfinished time waits (${door[0]}), and goes on when it stands (${door[1]}, ${door[2]})`);

  // ---- rules
  const mercy = await run(() => { const g = window.__FEVER_DEBUG__.lab('piano'); for (let i = 0; i < 9; i++) g.again(true); const chosen = g.mercy; g.again(); g.again(); return [chosen, g.mercy, g.unders]; });
  say(mercy[0] === 0 && mercy[1] === 2 && mercy[2] === 11, `beginning again nine times by choice gives ${mercy[0]} mercy, going under twice gives ${mercy[1]}`);
  const farm = await run(() => {
    const g = window.__FEVER_DEBUG__.lab('piano');
    const def = g.flip.def;
    const play = (xs) => { const from = g.score; const hot = g.fever; for (const x of xs) { g.car.x = x; g.car.grounded = true; g.fever = hot; def.tick(g, 1 / 120); } return Math.round((g.score - from) / (15 * g.multiplier)); };
    const trill = play(Array.from({ length: 200 }, (_, i) => (i % 2 ? -0.01 : 0.01)));
    const tune = play(Array.from({ length: 40 }, (_, i) => -7 + 1.4 * Math.abs((i % 16) - 8)));
    return [trill, tune];
  });
  say(farm[0] <= 2 && farm[1] >= 30, `200 trills over one key edge pay ${farm[0]} times, a run of 40 notes pays ${farm[1]} times`);
  const spark = await run(() => {
    const g = window.__FEVER_DEBUG__.lab('parlour');
    const things = ['memory', 'shard', 'ring', 'block', 'tower'].map((k, i) => g.spawn(k, g.car.s + 30 + i * 4, i - 2));
    const m = g.flip.mem;
    for (const k of ['charge', 'static', 'c']) if (k in m) m[k] = 1;
    for (let t = 0; t < 40 && things[3].hit < 0; t++) { for (const k in m) if (typeof m[k] === 'number' && m[k] < 1) m[k] = 1; g.lastInput = { steer: 0, boost: false, jump: true, jumpEdge: true }; g.step({ steer: 0, boost: false, jump: t % 2 === 0, jumpEdge: t % 2 === 0 }); g.car.s = Math.min(g.car.s, things[0].s - 12); }
    return things.map((e) => [e.kind, e.hit >= 0]);
  });
  say(!spark.slice(0, 3).some((e) => e[1]) && spark.slice(3).some((e) => e[1]), `the spark clears ${spark.filter((e) => e[1]).map((e) => e[0]).join(', ') || 'nothing'} and leaves ${spark.filter((e) => !e[1]).map((e) => e[0]).join(', ')}`);

  // ---- more things than expected are all drawn
  const crowd = await run(() => {
    const g = window.__FEVER_DEBUG__.game;
    g.losing = true;
    for (let i = 0; i < 240; i++) g.sim.spawn('tower', g.sim.car.s + 60 + i, 6);
    g.tick(1 / 60);
    const b = g.world.batches.get('tower');
    const r = [b.n, b.geo.instanceCount, b.a.count, g.world.decal.n];
    g.sim.entities.length = 0;
    g.losing = false;
    return r;
  });
  say(crowd[0] >= 240 && crowd[1] === crowd[0] && crowd[2] >= crowd[0] && crowd[3] >= 240, `240 towers at once: ${crowd[0]} drawn, room for ${crowd[2]}, ${crowd[3]} marks on the road`);

  // ---- hammering Back on a result
  await run(() => { const g = window.__FEVER_DEBUG__.game; window.__FEVER_DEBUG__.immortal(false); g.setPhase('over'); });
  await sleep(300);
  const at = () => run(() => document.body.dataset.screen);
  const first = await at();
  for (let i = 0; i < 16; i++) { await run(() => window.__FEVER_DEBUG__.game.input.onCommand('back')); await sleep(130); }
  const mashed = await at();
  await sleep(900);
  await run(() => window.__FEVER_DEBUG__.game.input.onCommand('back'));
  await sleep(300);
  say(first === 'over' && mashed === 'over' && (await at()) === 'title', `Back hammered for two seconds: still on "${mashed}"; pressed once after a pause: "${await at()}"`);

  // ---- the stereogram
  const dots = [];
  for (const [w, h] of [[1920, 1080], [1005, 449], [667, 375], [1180, 820], [3840, 2160]]) { await page.setViewportSize({ width: w, height: h }); await sleep(250); dots.push([w, await run(() => { const v = window.__FEVER_DEBUG__.game.home.u.uView.value; return [v.w / v.z, window.__FEVER_DEBUG__.game.post.inner.x / v.w]; })]); }
  say(dots.every(([, [p, n]]) => p >= 95 && p <= 175 && n >= 6.9 && n <= 23), `the pattern repeats every ${dots.map(([w, [p]]) => `${p.toFixed(0)} px on ${w}`).join(', ')}`);

  // ---- a preset that cannot be built. Last, because nothing works afterwards.
  await run(() => { const g = window.__FEVER_DEBUG__.game; g.save.settings.quality = 'ultra'; g.setup = () => Promise.reject(new Error('on purpose')); });
  await run(() => { const g = window.__FEVER_DEBUG__.game; g.setPhase('title'); });
  await page.keyboard.press('Escape');
  const sorry = await run(async () => {
    window.__change?.();
    await new Promise((r) => setTimeout(r, 200));
    return [document.querySelector('.sorry')?.textContent ?? '', JSON.parse(localStorage.getItem('fever-road')).settings.quality];
  });
  say(/would not change/.test(sorry[0]) && sorry[1] === 'auto', `a preset that fails says so ("${sorry[0].slice(0, 32)}...") and the next start is on ${sorry[1]}`);
  const real = errors.filter((e) => !/on purpose/.test(e));
  say(real.length === 0, `no errors on the console${real.length ? `: ${real.slice(0, 3).join(' | ').slice(0, 900)}` : ''}`);
}, { width: 1280, height: 720, limit: 150, dir: dir ?? 'dist', save: dir ? {} : { settings: { quality: 'banana' }, autoQuality: 'mush' }, init: `window.__patience = 0; (${noHelp})()` });
console.log(bad ? `${bad} FAILED` : 'all good');
process.exitCode = bad ? 1 : 0;
