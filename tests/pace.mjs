// The five nights, driven to the end by three clumsy driver models. How long, how often pulled under, where it is too hard?
// Models, not measured people: use the numbers to compare dreams and versions. No drawing, so it can share the machine.
import { session } from './harness.mjs';

const only = Number(process.argv[2] ?? 0);
const { errors } = await session(async (page) => {
  const r = await page.evaluate((only) => {
    const d = window.__FEVER_DEBUG__;
    const S = d.sim.constructor;
    const [flips, mods, home] = [d.sim.director.flips, d.sim.director.mods, d.sim.director.home];
    const out = [];
    const drivers = [['beginner', 0.3, 0.11, 0.9], ['average', 0.22, 0.05, 0.8], ['good', 0.15, 0.02, 0.6]];
    for (const [who, late, lapses, lapse] of drivers) {
      const rows = [];
      let total = 0;
      for (const night of d.nights()) {
        if (only && night.n !== only) continue;
        const save = { nights: night.n - 1, checkpoint: null, memories: [] };
        const g = new S(flips, mods, home);
        const { code, terms } = d.terms(night.n, 0, save);
        g.reset(code, 'story', { ...terms, known: [] });
        let q = 12345 + night.n * 77;
        const rnd = () => ((q = (q * 48271) % 2147483647) / 2147483647);
        const line = [];
        const n = Math.round(late * 120);
        const per = {};
        let away = 0;
        let key = 0;
        while (!g.won && g.seconds < 1500) {
          const id = g.flip.def.id;
          line.push(d.bot(g));
          const seen = line.length > n ? line.shift() : line[0];
          if (away <= 0 && rnd() < lapses / 120) away = lapse * (0.5 + rnd());
          away -= 1 / 120;
          if (Math.abs(seen.steer) > 0.33) key = Math.sign(seen.steer);
          else if (Math.abs(seen.steer) < 0.1 || Math.sign(seen.steer) !== key) key = 0;
          g.step(away > 0 ? { steer: 0, boost: false, jump: false, jumpEdge: false } : { ...seen, steer: key });
          const p = (per[id] ??= { t: 0, under: 0 });
          p.t += 1 / 120;
          if (g.awake) {
            p.under++;
            g.again();
          }
          g.events.length = 0;
        }
        total += g.seconds;
        rows.push(`  night ${night.n}: ${g.won ? '' : 'NOT FINISHED, '}${(g.seconds / 60).toFixed(1)} min, under ${g.unders} times, ${g.stats.memories.length} windows, longest chain ${g.stats.chain}, ${Math.round(g.score)} points\n    ${Object.entries(per).filter(([k]) => k !== 'home').map(([k, p]) => `${k} ${p.t.toFixed(0)} s${p.under ? ` (${p.under})` : ''}`).join(', ')}`);
      }
      out.push(`${who}: ${(total / 60).toFixed(0)} minutes of driving`, ...rows);
    }
    return out;
  }, only);
  console.log(r.join('\n'));
}, { width: 640, height: 360, limit: 110 });
if (errors.length) console.log(errors.slice(0, 3).join('\n'));
process.exitCode = errors.length ? 1 : 0;
