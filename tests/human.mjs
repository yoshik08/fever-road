// How hard is it for a person? Whole nights with late reactions, keys instead of a stick, and lapses of attention.
// The three drivers are models, not measured people: use the numbers to compare dreams and versions.
import { session } from './harness.mjs';
const { errors } = await session(async (page) => {
  const r = await page.evaluate(() => {
    const d = window.__FEVER_DEBUG__;
    const S = d.sim.constructor;
    const [flips, mods, home] = [d.sim.director.flips, d.sim.director.mods, d.sim.director.home];
    const per = {};
    const lines = [];
    const drivers = [['beginner', 0.3, 0.11, 0.9, 0], ['average', 0.22, 0.05, 0.8, 5], ['good', 0.15, 0.02, 0.6, 11]];
    for (const [who, late, lapses, lapse, depth] of drivers) {
      const nights = [];
      for (let k = 0; k < 24; k++) {
        const g = new S(flips, mods, home);
        g.reset({ ...d.fresh({ shards: 0, memories: [] }), words: `HUMAN-${k}`, seed: 7919 * (k + 1), text: `HUMAN-${k}:${depth}`, depth });
        // A private random stream, so that every version meets the same drivers.
        let q = 12345 + k * 77;
        const rnd = () => ((q = (q * 48271) % 2147483647) / 2147483647);
        const line = [];
        let away = 0;
        let key = 0;
        const n = Math.round(late * 120);
        while (!g.awake && g.time < 420) {
          const id = g.flip.def.id;
          line.push(d.bot(g));
          const seen = line.length > n ? line.shift() : line[0];
          if (away <= 0 && rnd() < lapses / 120) away = lapse * (0.5 + rnd());
          away -= 1 / 120;
          // Keys: on above a third, off below a tenth.
          if (Math.abs(seen.steer) > 0.33) key = Math.sign(seen.steer);
          else if (Math.abs(seen.steer) < 0.1 || Math.sign(seen.steer) !== key) key = 0;
          const c = g.stats.crashes;
          const l = g.lucidity;
          g.step(away > 0 ? { steer: 0, boost: false, jump: false, jumpEdge: false } : { ...seen, steer: key });
          const p = (per[id] ??= { t: 0, crashes: 0, ends: 0 });
          p.t += 1 / 120;
          p.crashes += g.stats.crashes - c;
          if (l > 0 && g.awake) p.ends++;
          g.events.length = 0;
        }
        nights.push({ t: g.time, flips: g.stats.flips, windows: g.stats.memories.length, crashes: g.stats.crashes });
      }
      const mid = (k) => nights.map((x) => x[k]).sort((a, b) => a - b)[12];
      const sum = (k) => nights.reduce((a, x) => a + x[k], 0);
      lines.push(`${who.padEnd(9)} middle night ${mid('t').toFixed(0)} s, ${mid('flips')} dreams, ${mid('windows')} windows; ${((60 * sum('crashes')) / sum('t')).toFixed(1)} crashes a minute; ${nights.filter((x) => x.t < 40).length} of 24 over within 40 s, ${nights.filter((x) => x.t >= 420).length} still asleep after 7 min; ${((100 * sum('windows')) / Math.max(1, sum('flips'))).toFixed(0)}% windows per dream`);
    }
    const dreams = Object.entries(per).filter(([, p]) => p.t > 30).map(([id, p]) => ({ id, rate: (60 * p.crashes) / p.t, ends: p.ends, t: p.t })).sort((a, b) => b.rate - a.rate);
    return { lines, dreams };
  });
  console.log(r.lines.join('\n'));
  console.log(`crashes a minute, all drivers: ${r.dreams.map((x) => `${x.id} ${x.rate.toFixed(1)}`).join(', ')}`);
}, { width: 640, height: 360, limit: 58 });
if (errors.length) console.log(errors.slice(0, 3).join('\n'));
process.exitCode = errors.length ? 1 : 0;
