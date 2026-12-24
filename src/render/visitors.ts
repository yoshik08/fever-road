import type * as THREE from 'three';
import { smooth } from '../core/math';
import { M, type Kit } from './kit';
import type { World } from './world';

interface Visitor {
  line: string;
  sound: string;
  geo: (k: Kit) => void;
  vert: string;
  frag?: string;
  /** Size, height, seconds to cross. */
  k: number;
  y: number;
  secs: number;
}

const H = Math.PI / 2;

export const VISITORS: Record<string, Visitor> = {
  goose: {
    line: 'A goose. Continue.', sound: 'honk', k: 5.5, y: 26, secs: 9,
    geo: (k) => {
      k.loft([{ z: 2.4, w: 0.1, y0: 0.5, y1: 0.8 }, { z: 1.4, w: 0.6, y0: 0, y1: 1 }, { z: 0, w: 0.9, y0: -0.4, y1: 1.1 }, { z: -1.4, w: 0.55, y0: -0.1, y1: 0.9 }], { c: 0xf6f2ea, m: M.matte }, 20, 5);
      k.tube([[0, 0.5, -1.2], [0, 0.9, -2.2], [0, 1.0, -3.4], [0, 1.1, -4.2]], 0.26, { c: 0xf6f2ea, m: M.matte }, 16, 10);
      k.ball(0.42, { p: [0, 1.15, -4.4], c: 0xf6f2ea, m: M.matte }, 14, 10);
      k.cone(0.22, 0.75, { p: [0, 1.1, -5.05], r: [-H, 0, 0], c: 0xff8a1f, m: M.gloss }, 10);
      for (const s of [-1, 1]) {
        k.ball(0.08, { p: [s * 0.32, 1.28, -4.6], c: 0x0a0a0a, m: M.gloss }, 8, 6);
        k.ext([[0, 0.7], [1.6, 0.9], [3.6, 0.3], [4.2, -0.3], [2, -0.5], [0, -0.7]], 0.12, 0.03, { p: [s * 0.6, 0.6, 0], r: [-H, 0, 0], s: [s, 1, 1], c: 0xdedad0, m: M.matte });
      }
    },
    vert: 'float w=max(abs(p.x)-.8,0.);p.y+=sin(uTime*6.)*w*.55+cos(uTime*6.)*w*w*.05;if(p.z<-1.5)p.y+=sin(uTime*6.+1.)*.12*(-p.z-1.5);',
  },
  phone: {
    line: 'It is for you.', sound: 'phone', k: 6, y: 24, secs: 11,
    geo: (k) => {
      k.loft([{ z: 1.6, w: 1.9, y0: 0, y1: 0.5, n: 4 }, { z: 0.6, w: 1.6, y0: 0, y1: 1.2, n: 4 }, { z: -0.9, w: 1.3, y0: 0, y1: 1.9, n: 4 }, { z: -1.5, w: 1.2, y0: 0.2, y1: 1.7, n: 4 }], { c: 0xc8202c, m: M.gloss }, 26, 5);
      k.cyl(0.95, 0.95, 0.14, { p: [0, 1.05, 0.65], r: [0.62, 0, 0], c: 0xf6efe4, m: M.gloss }, 28);
      for (let i = 0; i < 10; i++) { const a = (i / 12) * Math.PI * 2 + 0.6; k.at([0, 1.05, 0.65], [0.62, 0, 0], 1, (q) => q.cyl(0.15, 0.15, 0.06, { p: [Math.cos(a) * 0.68, 0.08, Math.sin(a) * 0.68], c: 0x15161c }, 12)); }
      k.tube([[-1.9, 2.5, -0.6], [-1, 2.85, -0.6], [1, 2.85, -0.6], [1.9, 2.5, -0.6]], 0.3, { c: 0xc8202c, m: M.gloss }, 22, 12);
      for (const s of [-1, 1]) k.cyl(0.62, 0.7, 0.7, { p: [s * 1.95, 2.25, -0.6], c: 0xc8202c, m: M.gloss }, 22);
      k.tube([[1.6, 0.4, 1.2], [3, -1, 1.5], [2.4, -3, 1], [3.4, -5, 1.4], [2.8, -8, 1]], 0.1, { c: 0x15161c, m: M.rubber }, 40, 6);
    },
    vert: 'float r=step(.45,fract(uTime*.4))*(1.-uCalm*.7);p.x+=sin(uTime*55.)*.05*r;if(p.y>2.)p.y+=abs(sin(uTime*28.))*.35*r;',
  },
  hand: {
    line: 'Do not wave back. You waved back.', sound: 'bell', k: 7, y: 10, secs: 10,
    geo: (k) => {
      const c = 0xf0c0a0;
      k.rbox(2.4, 2.6, 0.9, 0.4, { p: [0, 0, 0], c, m: M.satin }, 4);
      for (let i = 0; i < 4; i++) k.capsule(0.29, [1.5, 1.9, 1.75, 1.2][i] as number, { p: [-0.9 + i * 0.6, 2.2 + ([0, 0.2, 0.1, -0.15][i] as number), 0], r: [0, 0, (1.5 - i) * 0.07], c, m: M.satin }, 6, 12);
      k.capsule(0.33, 1.2, { p: [1.6, 0.4, 0.1], r: [0, 0, -0.85], c, m: M.satin }, 6, 12);
      k.cyl(0.85, 1.0, 7, { p: [0, -4.6, 0], c, m: M.satin }, 20);
      k.cyl(1.25, 1.35, 1.2, { p: [0, -2.6, 0], c: 0xffffff, m: M.matte }, 22);
      k.cyl(1.3, 1.6, 5, { p: [0, -5.6, 0], c: 0x24346e, m: M.matte }, 22);
    },
    vert: 'float h=p.y+8.;p.xy=vec2(p.x,p.y+8.);p.xy=rot(sin(uTime*2.6)*.28)*p.xy;p.y-=8.;if(p.y>1.)p.z+=sin(uTime*2.6+p.x)*.2;',
  },
  carp: {
    line: 'Somebody has left the fish on.', sound: 'bubble', k: 6.5, y: 22, secs: 12,
    geo: (k) => {
      k.loft([{ z: 2.6, w: 0.12, y0: -0.2, y1: 0.3 }, { z: 1.2, w: 0.5, y0: -0.7, y1: 0.8 }, { z: -0.4, w: 0.8, y0: -1.1, y1: 1.1 }, { z: -1.8, w: 0.6, y0: -0.7, y1: 0.7 }, { z: -2.4, w: 0.25, y0: -0.25, y1: 0.25 }], { c: 0xff7a1a, m: M.pearl }, 22, 6);
      k.ext([[0, 0.2], [1.8, 1.7], [1.4, 0.2], [2.0, -1.6], [0, -0.2]], 0.08, 0.02, { p: [0, 0, 2.4], r: [0, -H, 0], c: 0xffb04a, m: M.pearl });
      k.ext([[-1.2, 0], [-0.3, 1.1], [1, 0.5], [1.2, 0]], 0.08, 0.02, { p: [0, 0.95, 0.1], r: [0, -H, 0], c: 0xffb04a, m: M.pearl });
      for (const s of [-1, 1]) {
        k.ball(0.26, { p: [s * 0.5, 0.25, -1.75], c: 0xffffff, m: M.gloss }, 14, 10);
        k.ball(0.14, { p: [s * 0.66, 0.25, -1.85], c: 0x0a0a0a, m: M.gloss }, 10, 8);
        k.ext([[0, 0.2], [1.2, -0.3], [0.9, -0.9], [0, -0.3]], 0.05, 0.01, { p: [s * 0.7, -0.3, -0.7], r: [0, s * 0.5, 0], s: [s, 1, 1], c: 0xffb04a, m: M.pearl });
      }
    },
    vert: 'p.x+=sin(uTime*4.-p.z*1.1)*.16*(p.z+2.6);',
    frag: 'vec2 q=vec2(o.l.z*2.2,o.l.y*2.6);q.x+=mod(floor(q.y),2.)*.5;float r=length(fract(q)-.5);o.alb*=.75+.35*smoothstep(.5,.3,r);',
  },
  saucer: {
    line: 'They only came for the tea.', sound: 'ufo', k: 5, y: 30, secs: 8,
    geo: (k) => {
      k.lathe([[0.001, -0.3], [1.2, -0.25], [3, 0.3], [3.2, 0.5], [2.9, 0.5], [1.2, 0.05], [0.001, 0]], { c: 0xf6f2ea, m: M.gloss }, 36);
      k.lathe([[0.9, 0.05], [1.0, 0.3], [1.5, 1.2], [1.6, 1.9], [1.5, 1.9], [0.9, 0.5]], { c: 0xf6f2ea, m: M.gloss }, 32);
      k.cyl(1.45, 1.45, 0.06, { p: [0, 1.7, 0], c: 0x9a4a1a, m: M.gloss }, 30);
      k.torus(0.5, 0.14, { p: [1.85, 1.1, 0], c: 0xf6f2ea, m: M.gloss }, 8, 20);
      for (let i = 0; i < 10; i++) k.ball(0.2, { p: [Math.cos(i * 0.628) * 2.5, 0.0, Math.sin(i * 0.628) * 2.5], c: 0x7affc0, m: M.glow(3) }, 10, 8);
      k.cone(2.6, 9, { p: [0, -4.9, 0], c: 0x7affc0, m: M.glow(0.35) }, 26);
    },
    vert: 'p.xz=rot(uTime*2.4)*p.xz;p.xy=rot(sin(uTime*2.)*.12)*p.xy;',
    frag: 'if(vM.z>.2&&vM.z<.6){float h=fract(o.l.y*.5-uTime);o.emi*=.4+.9*step(.5,h);if(fract(gl_FragCoord.x*.5+gl_FragCoord.y*.5)<.5)discard;}',
  },
};

export interface Guest {
  id: string;
  at: number;
  line: string;
  sound: string;
  announced: boolean;
}

/** Some dreams get a passer-by. Purely visual, chosen from the visual stream. */
export function invite(w: World, forced?: string): void {
  const r = w.rng.fork('guest');
  const ids = Object.keys(VISITORS);
  const id = forced ?? (r.chance(0.5) ? r.pick(ids) : null);
  const v = id ? VISITORS[id] : undefined;
  if (!id || !v) return;
  const dir = r.sign();
  const at = r.range(8, 15);
  w.guest = { id, at, line: v.line, sound: v.sound, announced: false };
  w.object({
    tag: id, geo: v.geo, vert: v.vert, frag: `${v.frag ?? ''}o.fog=.35;`, double: true,
    ready: (m: THREE.Mesh) => {
      m.visible = false;
      w.extras.push(() => {
        const t = (w.view.flipTime - at) / v.secs;
        const on = t > 0 && t < 1;
        m.visible = on;
        if (!on) return;
        const x = dir * (t * 2 - 1) * 95;
        const rise = id === 'hand' ? -34 + 34 * smooth(0, 0.18, t) * smooth(1, 0.82, t) : 0;
        w.pin(m, id === 'hand' ? dir * 34 : x, v.y + rise + Math.sin(t * 9) * 2.5, w.view.s + 100 - t * 14, v.k, id === 'hand' || id === 'saucer' || id === 'phone' ? 0 : -dir * H, 0, 0);
      });
    },
  });
}
