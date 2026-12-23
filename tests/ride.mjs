// Ramps, trampolines, steering and momentum, measured in the simulation. No timing, so it can share the machine.
import { session } from './harness.mjs';

const { errors } = await session(async (page) => {
  const r = await page.evaluate(() => {
    const d = window.__FEVER_DEBUG__;
    const none = { steer: 0, boost: false, jump: false, jumpEdge: false };
    const ways = {
      'hands off': () => none,
      boosting: () => ({ ...none, boost: true }),
      'jumping onto it': (i, g, at) => ({ ...none, jump: g.car.s < at, jumpEdge: Math.abs(at - 16 - g.car.s) < 0.5 }),
      'boost, tapping': (i) => ({ ...none, boost: true, steer: i % 60 < 10 ? (i % 120 < 60 ? 1 : -1) : 0 }),
    };
    const rows = [];
    for (const f of d.flips()) {
      if (f.kind === 'finale') continue;
      const row = { id: f.id, got: {}, peak: 0, air: 0 };
      for (const [name, how] of Object.entries(ways)) {
        const g = d.lab(f.id);
        g.immortal = true;
        for (const x of f.id === 'voxel' ? [0] : [0, -3.5]) {
          for (const e of g.entities) e.s = -1e6;
          g.car.x = x;
          g.car.vx = 0;
          g.car.boost = 1;
          const at = g.car.s + 70;
          const things = g.ramp(at, x);
          const rings = things.filter((e) => e.kind === 'ring');
          let air = 0;
          let caught = false;
          for (let i = 0; i < 560; i++) {
            g.step(how(i, g, at));
            if (g.car.ride) caught = true;
            if (!g.car.grounded) air++;
            row.peak = Math.max(row.peak, g.car.y);
            if (rings.length && g.car.s > rings[rings.length - 1].s + 40) break;
          }
          row.air = Math.max(row.air, air / 120);
          if (name === 'jumping onto it' && !caught) continue;
          row.got[`${name} ${x}`] = `${rings.filter((e) => e.hit >= 0).length}/${rings.length}`;
        }
      }
      rows.push(row);
    }
    const out = [];
    for (const id of ['office', 'jelly', 'pulse']) {
      const g = d.lab(id);
      const things = g.ramp(g.car.s + 70, 0);
      let off = 0;
      for (let i = 0; i < 560 && g.car.s < things[3].s + 5; i++) {
        g.step({ ...none, steer: g.car.ride?.flying ? 1 : 0 });
        off = g.car.x;
      }
      out.push(`${id}, holding the wheel over once in the air: ${things.filter((e) => e.kind === 'ring' && e.hit >= 0).length}/3 rings, ${off.toFixed(1)} m to the side`);
    }
    const steer = (label, feel) => {
      const c = { ...none, feel };
      const a = d.lab('office');
      const x0 = a.car.x;
      for (let i = 0; i < 8; i++) a.step({ ...c, steer: 1 });
      for (let i = 0; i < 90; i++) a.step(c);
      const b = d.lab('office');
      b.car.x = -6;
      let n = 0;
      while (b.car.x < 2 && n < 300) {
        b.step({ ...c, steer: 1 });
        n++;
      }
      const at = b.car.x;
      let settle = 0;
      for (let i = 0; i < 160; i++) {
        b.step(c);
        if (Math.abs(b.car.vx) > 0.4) settle = i;
      }
      const e = d.lab('office');
      for (let i = 0; i < 30; i++) e.step({ ...c, steer: 1 });
      let turn = 0;
      while (e.car.vx > 0 && turn < 200) {
        e.step({ ...c, steer: -1 });
        turn++;
      }
      const h = d.lab('office');
      for (let i = 0; i < 12; i++) h.step({ ...c, steer: 1 });
      for (let i = 0; i < 90; i++) h.step(c);
      out.push(`${label}: a 100 ms tap moves ${h.car.x.toFixed(2)} m, 66 ms ${(a.car.x - x0).toFixed(2)} m; 8 m across takes ${(n / 120).toFixed(2)} s and coasts ${(b.car.x - at).toFixed(2)} m, still after ${(settle / 120).toFixed(2)} s; reversing takes ${(turn / 120).toFixed(2)} s`);
    };
    steer('soft', 0.62);
    steer('normal', 1);
    steer('sharp', 1.6);
    const g = d.lab('office');
    for (let i = 0; i < 240; i++) g.step(none);
    const v0 = g.car.speed;
    g.car.boost = 1;
    let up = 0;
    let top = v0;
    for (let i = 0; i < 180; i++) {
      g.step({ ...none, boost: true });
      top = Math.max(top, g.car.speed);
      if (!up && g.car.speed > v0 + 10) up = i / 120;
    }
    let down = 0;
    while (g.car.speed > g.flip.nominal + 3 && down < 900) {
      g.step(none);
      down++;
    }
    out.push(`boost: ${v0.toFixed(0)} to ${top.toFixed(0)} m/s, +10 after ${up.toFixed(2)} s, momentum is gone ${(down / 120).toFixed(1)} s after letting go`);
    // Mashing the boost key must never beat holding it. Pulses of a second or so do, a little: holding runs the tank dry
    // after four seconds, and pacing yourself is allowed to be clever.
    const race = (on, off) => {
      const g = d.lab('office');
      g.car.boost = 1;
      const from = g.car.s;
      const total = on + off;
      for (let i = 0; i < 120 * 12; i++) g.step({ ...none, boost: off === 0 || i % total < on });
      return g.car.s - from;
    };
    const hold = race(1, 0);
    const mash = [[4, 4], [8, 8], [12, 12], [6, 18], [24, 24], [48, 48], [60, 100], [120, 120], [30, 240]].map(([a, b]) => [a + b, `${((a * 1000) / 120).toFixed(0)}/${((b * 1000) / 120).toFixed(0)} ms`, race(a, b) / hold]);
    out.push(`boost for 12 s, compared with holding it: ${mash.map(([, k, v]) => `${k} ${(v * 100 - 100).toFixed(1)}%`).join(', ')}`);
    return { rows, out, cheat: mash.some(([n, , v]) => n <= 100 && v > 1) };
  });
  let bad = 0;
  for (const { id, got, peak, air } of r.rows) {
    const miss = Object.entries(got).filter(([k, v]) => {
      const [a, b] = v.split('/').map(Number);
      return a < (k.startsWith('jumping') ? 2 : b);
    });
    if (miss.length) bad++;
    console.log(`${miss.length ? 'FAIL' : 'ok  '} ${id.padEnd(10)} up to ${peak.toFixed(1)} m high, ${air.toFixed(2)} s in the air${miss.length ? `  ${miss.map(([k, v]) => `${k}: ${v}`).join(', ')}` : ''}`);
  }
  console.log(r.out.join('\n'));
  console.log(bad ? `FAIL ${bad} dreams where rings can be missed` : 'ok   every ring on every ramp is reachable');
  console.log(r.cheat ? 'FAIL mashing the boost key is faster than holding it' : 'ok   mashing the boost key never pays');
  if (bad || r.cheat) process.exitCode = 1;
}, { width: 640, height: 360, limit: 50 });
if (errors.length) {
  console.log(errors.join('\n'));
  process.exitCode = 1;
}
