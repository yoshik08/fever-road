// The rules without a picture: hours of driving with clumsy, stubborn and impossible hands, in Node, without a browser and without `dist`.
// About a minute. `node tests/fuzz.mjs roads saves` runs only some parts, `--more=5` drives five times as much.
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'vite';

const root = fileURLToPath(new URL('..', import.meta.url));
const only = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const more = Number(/--more=([\d.]+)/.exec(process.argv.join(' '))?.[1] ?? 1);

// ---------------------------------------------------------------- the simulation, bundled for Node

const PARTS = {
  sim: 'sim/sim', types: 'sim/types', director: 'sim/director', bot: 'sim/bot', challenges: 'sim/challenges', flips: 'flips', mods: 'flips/mods', rng: 'core/rng', save: 'core/save',
  nights: 'nights', campaign: 'campaign', meta: 'meta', ghost: 'ghost', secrets: 'secrets', keepsakes: 'keepsakes', cars: 'render/cars',
};
await build({
  configFile: false, root, logLevel: 'error', publicDir: false, define: { __WORKSHOP__: 'true', __VERSION__: '""' }, ssr: { noExternal: true },
  build: { ssr: true, target: 'es2023', outDir: `${root}.vite/fuzz`, rollupOptions: { input: 'fuzz', output: { entryFileNames: 'sim.mjs' } } },
  plugins: [{ name: 'fuzz', resolveId: (id) => (id === 'fuzz' ? '\0fuzz' : undefined), load: (id) => (id === '\0fuzz' ? Object.entries(PARTS).map(([k, p]) => `export * as ${k} from '${root.replace(/\\/g, '/')}src/${p}';`).join('\n') : undefined) }],
});
// As much of a browser as the modules ask for when they are loaded.
const shelf = new Map();
let room = Infinity;
const tabs = [];
globalThis.location = { search: '' };
globalThis.addEventListener = (type, f) => void (type === 'storage' && tabs.push(f));
Object.defineProperty(globalThis, 'localStorage', {
  configurable: true,
  value: {
    getItem: (k) => shelf.get(k) ?? null,
    removeItem: (k) => void shelf.delete(k),
    setItem: (k, v) => {
      if ([...shelf].reduce((n, [q, w]) => n + (q === k ? 0 : q.length + w.length), k.length + v.length) > room) throw new Error('QuotaExceededError');
      shelf.set(k, v);
    },
  },
});
const S = await import(pathToFileURL(`${root}.vite/fuzz/sim.mjs`).href);
const { FLIPS, HOME, WINDOWS, flipById } = S.flips;
const { MODS, modById } = S.mods;
const { Rng, makeCode, parseCode, dailyCode } = S.rng;
const { isHazard, DT } = S.types;
const sleepwalk = S.bot.sleepwalk;
const { NIGHTS } = S.nights;

let failed = 0;
const say = (ok, text) => {
  if (!ok) failed++;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${text}`);
};
/** Collects what went wrong, with the first place each thing happened at. */
const book = () => {
  const all = new Map();
  const add = (what, where) => {
    const e = all.get(what);
    if (e) e.n++;
    else all.set(what, { n: 1, where: where() });
  };
  return { add, get size() { return all.size; }, text: () => [...all].slice(0, 8).map(([k, v]) => `${k} (${v.n} times, first ${v.where})`).join('; ') };
};

const none = { steer: 0, boost: false, jump: false, jumpEdge: false };
const fresh = () => new S.sim.Sim(FLIPS, MODS, HOME);
const clamp1 = (v) => Math.max(-1, Math.min(1, v));
const normal = FLIPS.filter((f) => f.kind === 'normal');
/** A run that has just arrived in one dream, at some depth. */
const into = (id, { seed = 0, level, mods = [], secs = 40, powers } = {}) => {
  const g = fresh();
  g.immortal = true;
  g.reset(makeCode(`FUZZ-${seed}`, 99), 'dream', { powers });
  const at = g.director.at.bind(g.director);
  g.director.force(1, flipById(id), mods.map(modById), secs);
  if (level) g.director.at = (i) => (i === 1 ? { ...at(i), level } : at(i));
  while (g.flip.plan.index === 0) drive(g, sleepwalk(g));
  g.challengeAt = g.doorAt = Infinity;
  return g;
};
const night = (n, stop, nights = n - 1, memories = []) => {
  const g = fresh();
  const { code, terms } = S.campaign.nightRun({ ...S.save.freshSave(), nights, memories }, n, stop);
  g.reset(code, 'story', terms);
  return g;
};
/** One step. Returns what happened in it. */
const drive = (g, hands) => {
  g.step(hands);
  return g.events.splice(0);
};

const hands = {
  bot: () => sleepwalk,
  idle: () => () => none,
  left: () => () => ({ ...none, steer: -1 }),
  hammer: () => (g) => ({ ...sleepwalk(g), boost: g.tick % 6 < 3, boostEdge: g.tick % 6 === 0 }),
  wheel: () => (g) => ({ ...sleepwalk(g), boost: true, boostEdge: true }),
  jumper: () => (g) => ({ ...sleepwalk(g), jump: true, jumpEdge: g.tick % 5 === 0 }),
  slipper: () => (g) => ({ steer: Math.sin(g.tick / 31), boost: g.tick % 40 < 20, jump: g.tick % 60 < 10, jumpEdge: g.tick % 60 === 0, slipEdge: true }),
  noise: (r) => () => ({ steer: r.range(-1, 1), boost: r.chance(0.5), jump: r.chance(0.5), jumpEdge: r.chance(0.1), slipEdge: r.chance(0.05), boostEdge: r.chance(0.2) }),
  child: (r) => {
    let c = none;
    let left = 0;
    return () => {
      if (left-- > 0) return { ...c, jumpEdge: false };
      left = r.int(1, 90);
      c = { steer: r.pick([-1, 0, 1, 0.3, -0.3]), boost: r.chance(0.5), jump: r.chance(0.5) };
      return { ...c, jumpEdge: c.jump, slipEdge: r.chance(0.3), boostEdge: c.boost };
    };
  },
};

const parts = {
  /** Any hands, any kind of run: the numbers stay numbers, and everything stays where it can be. */
  async hands() {
    const odd = book();
    let steps = 0;
    let fast = 0;
    for (let k = 0; k < 160 * more; k++) {
      const r = new Rng(k * 7919 + 13);
      const style = r.pick(Object.keys(hands));
      const mode = r.pick(['dream', 'dream', 'story', 'story', 'lesson', 'homeward']);
      const [n, stop] = mode === 'story' ? [r.int(1, 5), r.int(0, 6)] : [1, 0];
      const g = mode === 'story' ? night(n, stop, r.int(n - 1, 5), WINDOWS.filter(() => r.chance(0.3)).map((f) => f.id)) : fresh();
      if (mode === 'lesson') {
        const { code, terms } = S.campaign.nightRun(S.save.freshSave(), 1, 0);
        g.reset(code, mode, terms);
      } else if (mode !== 'story') g.reset(makeCode(`FUZZ-${k}`, r.int(0, 20)), mode, { powers: { slip: r.chance(0.7), magnet: r.chance(0.5), shout: r.chance(0.5), eye: r.chance(0.5) } });
      if (mode === 'homeward') g.director.force(1, flipById('morning'), [], 400);
      g.immortal = mode === 'dream' && r.chance(0.3);
      const hand = hands[style](r);
      let score = g.score;
      for (let i = 120 * r.int(30, 200); i > 0; i--) {
        const [f, c] = [g.flip, g.car];
        const [index, y, lay] = [f.plan.index, c.y, c.grounded];
        const where = () => `${mode} ${mode === 'story' ? `${n}.${stop}` : k}, ${style} hands, ${g.flip.def.id} ${g.flip.mods.map((m) => m.id)} at ${g.flip.t.toFixed(2)} s`;
        const events = drive(g, hand(g));
        steps++;
        fast = Math.max(fast, c.speed - c.cruise);
        const road = g.flip.def.road;
        const wide = Math.abs(c.x) - road.halfWidth;
        const checks = {
          'a number that is none': ![c.s, c.x, c.y, c.vx, c.vy, c.speed, c.wheel, c.flow, c.charge, c.invuln, c.kicks, g.score, g.fever, g.pot, g.chainT, g.delirium].every(Number.isFinite),
          // A new dream may be a slower one, and a mouse wheel on the boost on a conveyor belt with wings is as fast as it gets.
          'more than 200 m/s above cruise': g.flip.t > 3 && c.speed - c.cruise > 200,
          'off the road': (road.edge === 'rail' && wide > 0) || (road.edge === 'soft' && wide > 6),
          'under the road': c.y < g.heightAt(c.x, c.s) - 17.5,
          fever: g.fever < 37 || g.fever > 42 || g.delirium < 0 || g.delirium > 8,
          eyes: g.lucidity < 0 || g.lucidity > g.maxLucidity,
          // Parked in front of the house he may roll about, and nobody is counting any more.
          'the score fell': g.score < score - 1e-6 && mode !== 'homeward',
          'a chain without a clock': g.chain > 0 && g.chainT <= 0,
          'a dream left out': g.flip.plan.index !== index && g.flip.plan.index !== index + 1,
          'dropped into the next dream': g.flip.plan.index !== index && lay && c.grounded && Math.abs(c.y - g.heightAt(c.x, c.s)) > 0.3 && y > 0,
        };
        for (const [what, bad] of Object.entries(checks)) if (bad) odd.add(what, where);
        if (i % 60 === 0) {
          const all = [...g.entities, ...g.pool];
          if (new Set(all).size !== all.length) odd.add('the same thing twice', where);
          if (g.entities.length > 140 || g.holes.length > 14) odd.add('a road that fills up', where);
        }
        score = g.score;
        if (events.some((e) => e.type === 'arrived') || g.won || (g.awake && mode !== 'story')) break;
        if (g.awake) {
          g.again();
          score = g.score;
        }
      }
    }
    say(!odd.size, `${(steps * DT / 60).toFixed(0)} minutes with nine kinds of hands in every kind of run, at most ${fast.toFixed(0)} m/s above cruise${odd.size ? `: ${odd.text()}` : ''}`);
  },

  /** One code is one road, whoever drives and whatever was driven before. */
  async roads() {
    const road = (g, hand, dreams) => {
      const out = [];
      let last = 0;
      const look = () => {
        const f = (out[g.flip.plan.index] ??= { id: g.flip.def.id, boss: g.flip.def.kind === 'boss', things: [], quiet: [], end: 0 });
        for (const e of g.entities) if (e.id > last && e.kind !== 'memory' && e.kind !== 'door') f.things.push([{ kind: e.kind, vs: e.vs }, `${e.kind} ${e.x0} ${e.vs ? 'rolls' : e.s} ${e.amp} ${e.phase}`, e.s]);
        for (const e of g.entities) last = Math.max(last, e.id);
        const q = g.flip.quiet;
        if (q && f.quiet.at(-1)?.from !== q.from) f.quiet.push({ from: q.from, to: q.to });
        f.end = g.car.s;
      };
      look();
      while (g.flip.plan.index < dreams && !g.won && g.time < 90 * dreams) {
        drive(g, hand(g));
        look();
      }
      return out;
    };
    const ways = { idle: () => none, boost: (g) => ({ ...sleepwalk(g), boost: true }), hammer: (g) => ({ ...sleepwalk(g), boost: g.tick % 12 < 6, boostEdge: g.tick % 12 === 0 }), jumpy: (g) => ({ steer: Math.sin(g.tick / 50), boost: false, jump: true, jumpEdge: g.tick % 30 === 0 }) };
    const starts = [...Array.from({ length: Math.ceil(7 * more) }, (_, k) => () => { const g = fresh(); g.reset(makeCode(`ROAD-${k}`, 99)); return g; }), ...NIGHTS.map((n) => () => night(n.n, 0))];
    const odd = book();
    let dreams = 0;
    for (const start of starts) {
      const go = (hand) => { const g = start(); g.immortal = true; return road(g, hand, 8); };
      const one = go(sleepwalk);
      for (const [who, hand] of Object.entries(ways)) go(hand).forEach((b, i) => {
        const a = one[i];
        // A boss gets less careful the more it hurts.
        if (!a || a.boss) return;
        dreams++;
        // Left out: the stretch that is cleared around a window, which is only lit for whoever has missed the first.
        const zones = [...a.quiet, ...b.quiet];
        const upto = Math.min(a.end, b.end) + 380;
        const seen = (l) => l.things.filter(([e, , s]) => s < upto && !e.vs && !(isHazard(e.kind) && zones.some((z) => s > z.from - 1 && s < z.to + 1))).map(([, t]) => t).join('|');
        if (seen(a) !== seen(b)) odd.add('another road', () => `${a.id} for ${who} hands`);
      });
    }
    say(!odd.size, `${dreams} dreams driven by five kinds of hands: the same code is the same road${odd.size ? `: ${odd.text()}` : ''}`);
    const log = (g, code) => {
      g.logging = g.immortal = true;
      g.reset(code, 'dream', {});
      for (let i = 0; i < 120 * 150; i++) drive(g, sleepwalk(g));
      return `${g.log.map((l) => `${l.tick} ${l.what}`).join('\n')} ${g.score}`;
    };
    const used = fresh();
    const same = ['A', 'B', 'C'].every((w) => log(used, makeCode(`SAME-${w}`, 99)) === log(fresh(), makeCode(`SAME-${w}`, 99)));
    say(same, 'a simulation that has driven before gives the same log as a new one');
  },

  /** Every night from every dream of it, as after quitting there, and what must never happen on the way. */
  async story() {
    const odd = book();
    let minutes = 0;
    for (const n of NIGHTS) for (let stop = 0; stop < 7; stop++) {
      const g = night(n.n, stop);
      const where = () => `night ${n.n} from dream ${stop + 1}, in ${g.flip.def.id}`;
      const want = ['home', ...[...n.stops.map((s) => s.id), n.boss].slice(stop)];
      let opened = 0;
      while (!g.won && g.seconds < 1500) {
        const index = g.flip.plan.index;
        if (g.flip.def.id !== want[index]) odd.add('the wrong dream', where);
        for (const e of drive(g, sleepwalk(g))) if (e.type === 'pickup' && e.kind === 'memory') opened++;
        if (g.flip.remembered && g.entities.some((e) => e.kind === 'memory' && e.hit < 0 && e.s > g.car.s)) odd.add('a second door behind an open one', where);
        if (g.awake || g.flip.plan.index !== index) opened = 0;
        if (opened > 1) odd.add('a door opened twice', where);
        if (g.awake) g.again();
      }
      minutes += g.seconds / 60;
      if (!g.won) odd.add('a night without an end', where);
    }
    say(!odd.size, `every night from every dream of it comes to its end, ${minutes.toFixed(0)} minutes${odd.size ? `: ${odd.text()}` : ''}`);

    const lost = NIGHTS.filter((n) => {
      const g = night(n.n, 6);
      while (g.flip.plan.index === 0) drive(g, sleepwalk(g));
      while (g.bossHp > 0) g.hurtBoss();
      Object.assign(g, { lucidity: 1, held: 0, delirium: 0, fever: 37 });
      g.car.invuln = 0;
      for (let x = -6; x <= 6; x += 3) g.spawn('tower', g.car.s + 40, x);
      while (!g.awake && !g.won) drive(g, none);
      return !g.won;
    });
    say(!lost.length, `whoever has beaten a boss has won${lost.length ? `, except in night ${lost.map((n) => n.n)}` : ''}`);

    const g = into('parlour');
    g.entities.length = 0;
    g.flip.mem.q = g.flip.mem.full = 1;
    const door = g.spawn('memory', g.car.s + 45, g.car.x);
    drive(g, { ...none, jump: true, jumpEdge: true });
    say(door.hit < 0, 'the spark in the living room leaves the door alone');

    const crowd = into('bosssheep', { secs: 600 });
    crowd.entities.length = 0;
    crowd.flip.nextRow = 1e9;
    crowd.delirium = 8;
    for (let i = 0; i < 10; i++) crowd.spawn('block', crowd.car.s + 20 + i * 12, crowd.car.x);
    for (let i = 0; i < 480; i++) drive(crowd, none);
    say(crowd.stats.sheep === crowd.stats.smashes && crowd.stats.sheep > 5, `sheep count in delirium as well (${crowd.stats.sheep} of ${crowd.stats.smashes})`);

    const pupil = fresh();
    const { code, terms } = S.campaign.nightRun(S.save.freshSave(), 1, 0);
    pupil.reset(code, 'lesson', terms);
    let step = '';
    for (let i = 0; i < 120 * 40; i++) {
      const m = pupil.entities.find((e) => e.kind === 'mote' && e.hit < 0 && e.s > pupil.car.s);
      drive(pupil, { ...none, steer: m ? clamp1((m.x - pupil.car.x) * 0.5) : 0 });
      step = pupil.lesson.step ?? step;
    }
    say(step === 'jump', `the lesson waits for a jump (it stands at "${step}")`);

    const pad = into('ink');
    for (let i = 0; i < 1200; i++) drive(pad, { ...none, boost: i % 8 < 4 });
    pad.entities.length = 0;
    const v = pad.car.speed;
    pad.spawn('pad', pad.car.s + 4, pad.car.x);
    const got = drive(pad, { ...none, boost: true }).some((e) => e.type === 'pickup');
    say(got && pad.car.speed > v - 2, `a speed pad does not slow anybody down (${v.toFixed(0)} to ${pad.car.speed.toFixed(0)} m/s)`);
  },

  /** Is there always a way through? Copies of one drive with random hands; whoever is hurt drops out and somebody else is copied instead. */
  async ways() {
    const twin = (g) => {
      const like = (o) => Object.assign(Object.create(Object.getPrototypeOf(o)), o);
      const h = like(g);
      const to = new Map(g.entities.map((e) => [e, { ...e }]));
      const [c, f] = [g.car, g.flip];
      Object.assign(h, { car: { ...c, ride: c.ride && { ...c.ride }, slip: c.slip && { ...c.slip } }, prev: { ...g.prev }, entities: [...to.values()], holes: g.holes.map((x) => ({ ...x })), pool: [], events: [], log: [] });
      h.flip = { ...f, rng: like(f.rng), dice: like(f.dice), mem: { ...f.mem }, windows: [...f.windows], quiet: f.quiet && { ...f.quiet, e: to.get(f.quiet.e) ?? { ...f.quiet.e } } };
      h.stats = { ...g.stats, memories: [...g.stats.memories], seen: [...g.stats.seen], mods: [...g.stats.mods] };
      return h;
    };
    /** Where nobody of `many` got through, or null. Every hand decides again after `every` steps. */
    const stuck = (from, boost, many, every, until) => {
      const r = new Rng(5);
      let all = Array.from({ length: many }, () => ({ g: twin(from), c: none }));
      for (;;) {
        const alive = [];
        for (const { g, c: old } of all) {
          const jump = r.chance(0.3);
          const c = { boost, steer: r.chance(0.55) ? old.steer : r.pick([-1, -1, -0.6, -0.3, 0, 0, 0.3, 0.6, 1, 1]), jump: jump || (old.jump && r.chance(0.6)), jumpEdge: false };
          const bot = r.chance(0.35);
          let hurt = false;
          for (let i = 0; i < every && !hurt; i++) hurt = drive(g, bot ? { ...sleepwalk(g), boost } : { ...c, jumpEdge: jump && i === 0 }).some((e) => e.type === 'crash' || e.type === 'fall');
          if (!hurt) alive.push({ g, c });
        }
        if (!alive.length) return all[0].g.car.s;
        if (alive.some(({ g }) => g.flip.t > until || g.flip.plan.index > 1)) return null;
        all = alive;
        while (all.length < many) {
          const o = alive[r.int(0, alive.length - 1)];
          all.push({ g: twin(o.g), c: o.c });
        }
      }
    };
    const wall = into('ink', { secs: 20 });
    wall.entities.length = 0;
    wall.flip.nextRow = 1e9;
    for (let x = -9; x <= 9; x += 2) wall.spawn('tower', wall.car.s + 300, x);
    say(stuck(wall, false, 32, 12, 15) !== null, 'the search finds a road that is walled up');
    const bad = [];
    const list = normal.flatMap((f, i) => Array.from({ length: Math.ceil(more) }, (_, k) => ({ f, seed: i + k * 100, boost: (i + k) % 2 === 1 })));
    for (const { f, seed, boost } of list) {
      const g = into(f.id, { seed, level: 14, secs: 60 });
      const until = 11 + 10 * Math.min(1, more);
      // Fewer copies first; only what stops them is worth many.
      if (stuck(g, boost, 24, 12, until) === null) continue;
      const s = stuck(g, boost, 300, 6, until);
      if (s !== null) bad.push(`${f.id} seed ${seed} at ${s.toFixed(0)} m${boost ? ' with the boost held' : ''}`);
    }
    say(!bad.length, `${list.length} deep dreams, half of them with the boost held: there is a way through${bad.length ? `, except in ${bad.join(', ')}` : ''}`);
  },

  /** Everything he can be asked for can be done, by somebody who tries. */
  async wishes() {
    const to = (g, x) => clamp1(g.dx(x) * 0.45 - g.car.vx * 0.05);
    const tries = {
      lava: (g) => ({ ...sleepwalk(g), jump: true, jumpEdge: g.car.grounded || (g.car.jumpsLeft > 0 && g.car.vy < 0 && g.car.y - g.heightAt(g.car.x, g.car.s) < 0.7 - g.car.vy * 0.03) }),
      float: (g) => ({ ...sleepwalk(g), jump: true, jumpEdge: g.car.grounded }),
      fasting: (g) => ({ ...none, steer: clamp1(-3 * g.entities.reduce((p, e) => (e.kind === 'mote' && e.hit < 0 && e.s > g.car.s - 2 && e.s - g.car.s < 90 ? p + Math.sign(g.dx(e.x) || 1) / (2 + Math.abs(g.dx(e.x))) : p), 0)) }),
      glutton: (g) => {
        const m = g.entities.filter((e) => e.kind === 'mote' && e.hit < 0 && e.s > g.car.s + 3).sort((a, b) => a.s + Math.abs(g.dx(a.x)) * 4 - b.s - Math.abs(g.dx(b.x)) * 4)[0];
        return { ...sleepwalk(g), boost: true, steer: m ? to(g, m.x) : 0 };
      },
      close: (g) => {
        const e = g.entities.filter((o) => isHazard(o.kind) && o.hit < 0 && !o.passed && o.s > g.car.s + 2 && o.s - g.car.s < 110).sort((a, b) => a.s - b.s)[0];
        if (!e || e.kind === 'bar') return { ...sleepwalk(g), steer: 0 };
        return { ...none, steer: to(g, e.x + Math.sign(-g.dx(e.x) || 1) * (e.w + 1.4)) };
      },
      hurry: (g) => ({ ...sleepwalk(g), boost: true }),
      leftist: (g) => ({ ...sleepwalk(g), steer: to(g, -4) }),
      righteous: (g) => ({ ...sleepwalk(g), steer: to(g, 4) }),
      hiccup: (g) => ({ ...sleepwalk(g), jump: false, jumpEdge: g.car.grounded && !g.car.ride }),
      swerve: (g) => ({ ...sleepwalk(g), steer: to(g, Math.sin(g.flip.t * 3.4) > 0 ? 4 : -4) }),
      polite: sleepwalk,
    };
    const out = [];
    let bad = false;
    for (const def of S.challenges.CHALLENGES) {
      let won = 0;
      let asked = 0;
      let bumps = 0;
      for (const [i, f] of normal.entries()) {
        // With everything the story gives: a power must not spoil a wish.
        const g = into(f.id, { seed: i, secs: 60, powers: { slip: true, magnet: true, shout: true, eye: true } });
        if (!def.fits(g)) continue;
        asked++;
        while (g.flip.t < 6) drive(g, sleepwalk(g));
        g.challenge = { def, t: 0, mem: {}, reward: 0 };
        def.start?.(g, g.challenge.mem);
        while (g.challenge) for (const e of drive(g, tries[def.id](g))) {
          if (e.type === 'challenge' && e.phase === 'won') won++;
          if (def.id === 'polite' && e.type === 'cue' && e.name === 'bump') bumps++;
        }
      }
      if (won < asked * 0.4 || bumps > 0) bad = true;
      out.push(`${def.id} ${won}/${asked}`);
    }
    say(!bad, `every wish can be granted where it is asked: ${out.join(', ')}`);
  },

  /** The same drive twice: the ghost of the first is where the second one is, also after a reload. */
  async ghosts() {
    const code = dailyCode(new Date(2026, 11, 24));
    const go = (h, hand, look) => {
      const g = fresh();
      g.immortal = true;
      g.reset(code);
      g.director.force(1, flipById('canyon'), [], 60);
      h.begin(code.text);
      while (g.time < 150) {
        drive(g, hand(g));
        h.record(g);
        look?.(g);
      }
      h.finish(code.text, g.score, true);
    };
    let off = 0;
    let back = -1;
    let was = [0, 0];
    for (const hand of [sleepwalk, () => ({ ...none, steer: 1 })]) {
      back = -1;
      shelf.clear();
      go(new S.ghost.Haunting(), hand);
      const again = new S.ghost.Haunting();
      go(again, hand, (g) => {
        const [k, p] = [0.4, again.at(g, 0.4)];
        // Who falls off is put back on the road, and for a tenth of a second the ghost is between the two places.
        if (Math.hypot(g.car.s - was[0], g.car.x - was[1]) > 5 && g.flip.def.road.edge !== 'wrap') back = g.time;
        was = [g.car.s, g.car.x];
        if (p && g.time - back > 0.25 && !g.car.fell && g.car.y > g.heightAt(g.car.x, g.car.s) - 1) off = Math.max(off, Math.hypot(p.s - g.prev.s - (g.car.s - g.prev.s) * k, p.x - g.prev.x - (g.car.x - g.prev.x) * k));
      });
    }
    // Ten samples a second cut the corner of a kick.
    say(off < 1.2, `the ghost of the same drive is never more than ${off.toFixed(2)} m away, round and round a tube as well`);
  },

  /** Damaged saves, two tabs, a full storage. */
  async saves() {
    const { loadSave, storeSave, freshSave } = S.save;
    const best = { score: 5, distance: 6, flips: 7, code: 'A:1' };
    const good = () => ({
      ...freshSave(), nights: 2, checkpoint: { night: 3, stop: 2, score: 1234, unders: 1, seconds: 99.5 }, opened: true, noticed: true, taught: true, autoQuality: 'low', measured: true, shards: 77, runs: 5, best, daily: { 'NIGHT-OF-2026-12-20': best },
      results: { 1: { score: 10, rank: 'A', unders: 0, seconds: 300, windows: 6 } }, seen: { jelly: 3 }, mods: { moon: 1 }, secrets: ['goose'], memories: ['cereal', 'fort'], shelf: ['duck'], heard: [1], home: 1,
      settings: { ...freshSave().settings, quality: 'low', calm: true, music: 0.3, costume: 'duck', mood: 'mint', steering: 'sharp', fps: 144, tilt: false }, totals: { distance: 5.5, nears: 5, smashes: 5, bosses: 1, sheep: 9 },
    });
    const sorted = (v) => (typeof v !== 'object' || v === null ? v : Array.isArray(v) ? v.map(sorted) : Object.fromEntries(Object.keys(v).sort().map((k) => [k, sorted(v[k])])));
    const same = (a, b) => JSON.stringify(sorted(a)) === JSON.stringify(sorted(b));
    const load = (text) => {
      shelf.clear();
      shelf.set('fever-road', text);
      return loadSave();
    };
    say(same(load(JSON.stringify(good())), good()) && same(load(JSON.stringify(freshSave())), freshSave()), 'a healthy save comes back exactly as it was');

    const odd = book();
    let count = 0;
    /** What the game does with a save before anybody drives. */
    const use = (s, where) => {
      const fine = [Number.isInteger(s.nights) && s.nights >= 0 && s.nights <= 5, s.settings.quality === 'auto' || s.settings.quality in { low: 1, high: 1, ultra: 1 }, s.settings.costume === 'dream' || s.settings.costume in S.cars.CARS, s.settings.mood in S.meta.MOODS, s.settings.music <= 1 && s.settings.sfx <= 1, s.settings.fps >= 0];
      if (fine.includes(false)) odd.add('a setting that does not exist', where);
      const at = S.campaign.next(s);
      const { code, terms } = S.campaign.nightRun(s, at.night, at.stop);
      const g = fresh();
      g.reset(code, 'story', terms);
      for (let i = 0; i < 700; i++) drive(g, none);
      if (!terms.route.stops.length || !Number.isFinite(g.score) || !Number.isFinite(g.car.s)) odd.add('a night that cannot be driven', where);
      S.keepsakes.gather(s, { distance: 0, smashes: 0, sheep: 0 }, null);
      S.meta.nextUnlock(s);
      if (!Number.isInteger(S.meta.depthOf(s))) odd.add('no depth', where);
      if (!Number.isFinite(Object.values(s.results).reduce((a, r) => a + r.score + r.unders + r.seconds, 0) + Object.values(s.totals).reduce((a, v) => a + v, 0))) odd.add('sums that are none', where);
      if ([s.secrets, s.memories, s.shelf].some((l) => l.some((w) => typeof w !== 'string'))) odd.add('words that are none', where);
    };
    const paths = (o, p = []) => Object.entries(o).flatMap(([k, v]) => [[...p, k], ...(typeof v === 'object' && v !== null ? paths(v, [...p, k]) : [])]);
    const texts = ['null', '[]', '3', '{}', ...[0, -4, 2.5, 99, '4', null].map((version) => JSON.stringify({ ...good(), version })), ...Array.from({ length: 30 }, (_, i) => JSON.stringify(good()).slice(0, i * 45))];
    for (const p of paths(good())) for (const junk of [null, true, -1, 2.5, 1e308, -1e9, '', 'x', [], [null], {}, { night: 1 }, { score: null }]) {
      const s = good();
      p.slice(0, -1).reduce((o, k) => o[k], s)[p.at(-1)] = junk;
      texts.push(JSON.stringify(s));
    }
    for (const t of texts) {
      count++;
      try {
        use(load(t), () => t.slice(0, 80));
      } catch (e) {
        odd.add(e.message, () => t.slice(0, 80));
      }
    }
    say(!odd.size, `${count} damaged saves, and the game begins with every one of them${odd.size ? `: ${odd.text()}` : ''}`);
    say([1, 2, 3, 4, '4', 2.5, null].every((version) => load(JSON.stringify({ ...good(), version })).shards === 77), 'shards survive every version number');

    shelf.clear();
    tabs.length = 0;
    storeSave(good());
    const [a, b] = [loadSave(), loadSave()];
    b.nights = 3;
    b.memories.push('iris');
    storeSave(b);
    tabs[0]({ key: 'fever-road' });
    a.settings.music = 0.5;
    storeSave(a);
    const both = loadSave();
    say(both.nights === 3 && both.memories.length === 3 && both.settings.music === 0.5, 'two tabs do not write over each other');

    shelf.clear();
    storeSave(freshSave());
    shelf.set('fever-road-ghost', 'x'.repeat(4000));
    shelf.set('fever-road-polaroids', 'x'.repeat(9000));
    room = [...shelf].reduce((n, [k, v]) => n + k.length + v.length, 60);
    storeSave(good());
    say(loadSave().nights === 2 && shelf.has('fever-road-polaroids'), 'in a full storage the ghost makes room for the night');
    room = Infinity;
  },

  /** Codes typed by hand, words for the title screen, and midnight. */
  async codes() {
    const r = new Rng(5);
    const bits = [' ', '-', ':', '1', '9', 'a', 'Z', '\t', '\n', '\u00df', '\u0130', '\u0149', '\u0390', 'e\u0301', '\u{1f697}', '\u00a0', '\u2011', '\u2014', '\ufb03'];
    const typed = ['', ':', ':5', 'foo:123', 'a:5:7', 'NIGHT-OF-0-0-0', '__proto__', 'x'.repeat(41), ...Array.from({ length: 6000 }, () => Array.from({ length: r.int(0, 50) }, () => r.pick(bits)).join(''))];
    const lost = typed.filter((t) => {
      const a = parseCode(t, 7);
      const b = parseCode(a.text, 3);
      return a.seed !== b.seed || a.depth !== b.depth || !(a.words.length > 0);
    });
    say(!lost.length, `${typed.length} odd codes lead to the same dream when they are typed off the screen${lost.length ? `, not ${JSON.stringify(lost[0])}` : ''}`);
    say(new Set(['VELVET-OTTER-42', 'velvet otter 42', 'VELVET\u2011OTTER\u201342'].map((t) => parseCode(t, 3).seed)).size === 1 && makeCode('VELVET-OTTER-42', 3).seed === 2947708907, 'and the old ones still lead where they did');
    const deaf = [...Object.keys(S.secrets.SPELLS), ...S.flips.DREAMS.map((f) => f.id), 'monday'].filter((w) => Array.from(w, (_, i) => S.secrets.hear(`qq${w.slice(0, i + 1)}`)).findIndex(Boolean) !== w.length - 1);
    say(!deaf.length, `the title screen hears every word out${deaf.length ? `, but not ${deaf}` : ''}`);
    const twice = Array.from({ length: 300 }, (_, k) => new S.director.FlipDirector(makeCode(`PLAN-${k}`, k % 30), FLIPS, MODS, HOME)).some((d) => Array.from({ length: 40 }, (_, i) => d.at(i + 1).flip.id).some((id, i, l) => id === l[i + 1]));
    say(!twice, 'no dream follows itself');

    const RealDate = Date;
    const at = (t) => { globalThis.Date = class extends RealDate { constructor(...a) { super(...(a.length ? a : [t])); } }; };
    const kept = (text, end) => {
      at(end);
      const g = fresh();
      g.reset(parseCode(text, 99));
      g.score = 50;
      const s = S.save.freshSave();
      S.meta.bank(s, g);
      globalThis.Date = RealDate;
      return Object.keys(s.daily).join();
    };
    say(kept('NIGHT-OF-2026-12-24', '2026-12-24T23:50:00') === 'NIGHT-OF-2026-12-24' && kept('NIGHT-OF-2026-12-24', '2026-12-25T00:04:00') === 'NIGHT-OF-2026-12-24' && !kept('NIGHT-OF-2026-12-24', '2026-12-26T12:00:00') && !kept('NIGHT-OF-2026-12-24:0', '2026-12-24T20:00:00'), "tonight's dream belongs to the night it began in");
  },
};

const wrong = only.filter((n) => !parts[n]);
if (wrong.length) throw new Error(`no part ${wrong}. There are ${Object.keys(parts).join(', ')}`);
const t0 = performance.now();
for (const [name, run] of Object.entries(parts)) {
  if (only.length && !only.includes(name)) continue;
  const t = performance.now();
  await run();
  console.log(`     ${name}: ${((performance.now() - t) / 1000).toFixed(1)} s`);
}
console.log(failed ? `${failed} FAILED` : `all of it holds, ${((performance.now() - t0) / 1000).toFixed(0)} s`);
process.exitCode = failed ? 1 : 0;
