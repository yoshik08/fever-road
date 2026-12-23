import type { Controls } from '../core/input';
import { clamp } from '../core/math';
import type { Sim } from './sim';
import { isHazard } from './types';

/**
 * Sleepwalker: a driver that only reads simulation state, so the same seed gives the same drive.
 * Runs the title screen and the headless tests.
 */
export function sleepwalk(g: Sim): Controls {
  const c = g.car;
  const f = g.flip;
  const road = f.def.road;
  const hw = road.halfWidth;
  const wrap = road.edge === 'wrap';
  const lim = hw - 1.6;
  const speed = Math.max(c.speed, 10);
  const reach = Math.min(10, f.phys.steer * 0.75);
  let best = 0;
  let bestCost = Infinity;
  let jump = false;
  // At the end of a night there is something to hit, not only things to miss.
  const goal = (e: { kind: string; tag: number }): boolean => e.tag >= 9 && (e.kind === 'ring' || e.kind === 'bounce' || e.kind === 'pad');
  const bumpy = f.def.bumpers === true;

  for (let i = -8; i <= 8; i++) {
    const off = (i / 8) * reach;
    const x = wrap ? c.x + off : clamp(c.x + off, -lim, lim);
    let cost = Math.abs(off) * 0.1 + (wrap ? 0 : Math.abs(x) * 0.05);
    for (const e of g.entities) {
      if (e.hit >= 0 || e.passed) continue;
      const ds = e.s - c.s;
      if (ds < -3 || ds > speed * 1.35) continue;
      const eta = ds / speed;
      const ex = e.kind === 'mover' ? e.x0 + Math.sin((f.t + eta) * e.freq + e.phase) * e.amp : e.x;
      let d = ex - x;
      if (wrap) d = ((((d + hw) % (2 * hw)) + 2 * hw) % (2 * hw)) - hw;
      d = Math.abs(d);
      if (isHazard(e.kind)) {
        if (e.kind === 'bar') continue;
        if (bumpy) {
          if (d < e.w + 0.5) cost -= 6 / (0.4 + eta);
          continue;
        }
        const clear = d - e.w - 1.1;
        if (clear < 0) cost += (60 + 20 * -clear) / (0.25 + eta);
        else if (clear < 1) cost += (1 - clear) * 2;
      } else if (goal(e)) cost += Math.min(d, 8) * 3 - 14;
      else if (d < e.w) cost -= e.kind === 'shard' ? 3 : e.kind === 'mote' ? 0.35 : e.kind === 'memory' ? 9 : e.kind === 'door' ? 6 : 1;
    }
    for (const h of g.holes) {
      if (h.w > 0 && h.s1 > c.s && h.s0 < c.s + speed * 1.2) cost += Math.max(0, Math.abs(x - h.x) - h.w * 0.5) * 9;
    }
    if (cost < bestCost) {
      bestCost = cost;
      best = x;
    }
  }

  const lead = 0.27 * speed;
  for (const e of g.entities) {
    if (e.hit >= 0 || e.passed || !isHazard(e.kind)) continue;
    const ds = e.s - c.s;
    if (ds < 0 || ds > lead + 2) continue;
    const blocked = Math.abs(g.dx(e.x)) < e.w + 0.9;
    if (blocked && e.h < 2.6 && e.y < 1.2 && !(bumpy && e.kind !== 'bar')) jump = true;
  }
  for (const h of g.holes) {
    const ds = h.s0 - c.s;
    if (ds > 0 && ds < speed * 0.09 && Math.abs(c.x - h.x) >= h.w) jump = true;
  }

  const steer = clamp((best - c.x) * 0.5 - c.vx * 0.055, -1, 1);
  const edge = jump && c.grounded;
  const ask = g.entities.some((e) => e.kind === 'pad' && e.tag >= 9 && !e.passed && e.hit < 0 && e.s > c.s && e.s - c.s < 34);
  // It takes its time, most of the time.
  const hurry = f.t % 6.5 < 1.7 && (g.lesson === null || g.lesson.over);
  return { steer, boost: ask || hurry, jump: jump || c.vy > 0 || f.phys.glide < 1, jumpEdge: edge };
}
