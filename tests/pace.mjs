// How many nights until the way home opens? Dreams per night and the share of windows caught are assumptions.
import { session } from './harness.mjs';
await session(async (page) => {
  const rows = await page.evaluate(() => {
    const d = window.__FEVER_DEBUG__;
    const S = d.sim.director.constructor;
    const kinds = Object.fromEntries(d.flips().map((f) => [f.id, f.kind]));
    const [flips, mods, home] = [d.sim.director.flips, d.sim.director.mods, d.sim.director.home];
    const out = [];
    for (const [who, dreams, caught] of [['a beginner', 2.5, 0.55], ['somebody getting the hang of it', 5, 0.7], ['a good driver', 9, 0.85]]) {
      let nights = 0;
      let worst = 0;
      let seconds = 0;
      for (let k = 0; k < 12; k++) {
        const save = { shards: 0, memories: [] };
        let n = 0;
        while (save.memories.length < 24 && n < 200) {
          n++;
          const dir = new S(d.fresh(save), flips, mods, home);
          const len = Math.max(1, Math.round(dreams * (0.5 + Math.random())));
          seconds += 16;
          for (let i = 1; i <= len; i++) {
            const p = dir.at(i);
            seconds += p.duration;
            if (kinds[p.flip.id] === 'normal' && !save.memories.includes(p.flip.id) && Math.random() < caught) {
              save.memories.push(p.flip.id);
              save.shards += 2;
            }
            if (Math.random() < 0.3) save.shards++;
          }
        }
        nights += n / 12;
        worst = Math.max(worst, n);
      }
      out.push(`${who} (${dreams} dreams a night, ${caught * 100}% of windows): ${nights.toFixed(0)} nights, ${(seconds / 12 / 60).toFixed(0)} minutes of driving, worst ${worst} nights`);
    }
    return out;
  });
  console.log(rows.join('\n'));
}, { width: 640, height: 360, limit: 40 });
