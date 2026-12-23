import { M } from '../render/kit';
import { defineFlip } from './types';

export default defineFlip({
  id: 'commute',
  name: 'Monday',
  tagline: 'drive normally',
  twist: 'Nothing is wrong here. Nothing has ever been wrong here. Please do not boost.',
  kind: 'secret',
  order: 200,
  duration: [20, 22],
  car: 'dreamer',
  palette: { sunDir: [0.2, 0.8, -0.4], sun: 0xdadfe2, sunPower: 0.5, ambient: 0.9, fog: 0x9a9fa3, fogTint: 0.9, fogFar: 170, hazard: 0xc8402a, edge: 0xc8ccd0, accent: 0xd8dcdf, road: 0x34373a },
  look: { exposure: 0.86, saturation: 0.32, contrast: 0.98, bloom: 0.12, aberration: 0, vignette: 0.3, grain: 0.8, rays: 0, tint: 0 },
  sky: 'float y=d.y;vec3 c=mix(vec3(.60,.62,.64),vec3(.42,.45,.48),smoothstep(-.05,.7,y));return c*(.94+.10*fbm(d*2.4+uTime*.01));',
  road: {
    halfWidth: 8, edge: 'rail', thickness: 0.4,
    shape: { yaw: 0.25, yawLen: 900, pitch: 0.03, pitchLen: 600, bank: 0.2 },
    surface: 'vec2 p=o.r.xz;float g=vn(p*12.)*.5+vn(p*30.)*.5;o.alb=uRoadCol*(.8+.4*g);o.rough=.35+.2*g;float d=smoothstep(.10,.06,abs(abs(p.x)-2.7))*step(.62,fract(p.y/14.));float e=smoothstep(.12,.07,abs(abs(p.x)-7.2));o.alb=mix(o.alb,vec3(.72),max(d,e)*(.7+.3*g));o.edge=0.;',
  },
  physics: { speed: 0.5, boost: 1.02, jump: 6, steer: 12 },
  music: { bpm: 74, root: 53, scale: 'major', pad: 'organ', bass: 'pluck', lead: 'reed', drums: 'none', density: 0.4, tone: 2600, reverb: 0.15, chords: [0, 5, 1, 4] },
  spawn: { weights: { single: 1 }, spacing: 2.4 },
  captions: ['You will be on time.', 'The traffic is light. The light is traffic.', 'You have an email.', 'Is that your car. It is a normal car.'],
  tick(g) {
    // It cannot hold for ever.
    g.flip.mem['crack'] = Math.max(0, (g.flip.t - g.flip.plan.duration + 7) / 7);
    if (g.flip.t > 3 && g.flip.mem['paid'] !== 1 && g.stats.crashes === (g.flip.mem['c0'] ??= g.stats.crashes) && g.flip.t > g.flip.plan.duration - 0.1) {
      g.flip.mem['paid'] = 1;
      g.stats.shards += 3;
    }
  },
  update(w) {
    w.mem.x = w.sim?.flip.mem['crack'] ?? 0;
  },
  build(w) {
    w.terrain({ width: 260, columns: 40, sink: -0.3, height: 'float a=abs(p.x);return -.4+smoothstep(14.,40.,a)*5.+fbm(p*.02)*4.*smoothstep(20.,60.,a);', surface: 'vec2 p=o.r.xz;o.alb=vec3(.26,.30,.22)*(.7+.5*vn(p*3.));o.rough=1.;' });
    w.props({ count: 40, loop: 600, fixed: true, geo: (k) => { k.cyl(0.13, 0.2, 10, { p: [0, 5, 0], c: 0x8a8f94, m: M.metal }, 8); k.box(2.6, 0.12, 0.2, { p: [1.2, 10, 0], c: 0x8a8f94, m: M.metal }); k.box(0.9, 0.16, 0.36, { p: [2.4, 9.94, 0], c: 0xe8ecef, m: M.satin }); }, place: (i) => ({ s: Math.floor(i / 2) * 30, x: i % 2 ? 9.4 : -9.4, y: 0, yaw: i % 2 ? Math.PI : 0 }), vert: 'p.xy=rot(uMem.x*uMem.x*sin(uTime*2.+a.x)*1.2)*p.xy;' });
    w.props({ count: 60, loop: 560, geo: (k) => { k.box(14, 9, 10, { p: [0, 4.5, 0], c: 0x9a9c9a, m: M.matte }); }, place: (_i, r) => ({ s: r.range(0, 560), x: r.sign() * r.range(38, 110), y: 2, k: r.range(0.6, 1.8), yaw: r.pick([0, 1.57]) }), vert: 'p.y*=1.+uMem.x*3.*sin(uTime*3.+sd.x*9.)*uMem.x;', frag: 'float r=step(.55,fract(o.l.y*.4));o.alb=mix(vec3(.50,.51,.50),vec3(.20,.23,.26),r*step(abs(o.n.y),.5));' });
    w.props({ count: 14, loop: 700, fixed: true, geo: (k) => { k.box(8, 3, 0.2, { p: [0, 7.2, 0], c: 0x1f4a7a, m: M.satin }); for (const s of [-1, 1]) k.cyl(0.12, 0.12, 8, { p: [s * 3, 3.6, 0], c: 0x8a8f94, m: M.metal }, 8); for (let i = 0; i < 3; i++) k.box([4.6, 3.2, 5.4][i] as number, 0.36, 0.1, { p: [-0.6 - (i === 1 ? 0.7 : 0), 8.0 - i * 0.8, 0.14], c: 0xe8ecef, m: M.satin }); }, place: (i) => ({ s: i * 50, x: 13, y: 0 }), vert: 'p.y+=uMem.x*uMem.x*14.;p.xy=rot(uMem.x*uMem.x*3.)*p.xy;' });
    w.weather({ count: 500, size: 0.03, box: [40, 24, 60], vel: [0, -17, 0], color: 0xc8d0d8, power: 0.5, stretch: 3 });
    w.skin('block', { geo: (k) => { k.loft([{ z: -2, w: 0.7, y0: 0.3, y1: 0.8, n: 5 }, { z: -1.2, w: 0.9, y0: 0.25, y1: 0.95, n: 5 }, { z: 1.3, w: 0.9, y0: 0.25, y1: 1.0, n: 5 }, { z: 2, w: 0.8, y0: 0.35, y1: 0.95, n: 5 }], { c: 0x7a8288, m: M.paint }, 22, 4); k.loft([{ z: -0.9, w: 0.6, y0: 0.9, y1: 1.1 }, { z: -0.2, w: 0.7, y0: 0.9, y1: 1.5, n: 4 }, { z: 1, w: 0.7, y0: 0.9, y1: 1.48, n: 4 }, { z: 1.6, w: 0.6, y0: 0.9, y1: 1.05 }], { c: 0x1a1d20, m: M.glass }, 20, 4); for (const s of [-1, 1]) { for (const z of [-1.2, 1.2]) k.cyl(0.34, 0.34, 0.22, { p: [s * 0.82, 0.34, z], r: [0, 0, Math.PI / 2], c: 0x111111, m: M.rubber }, 16); k.box(0.4, 0.14, 0.05, { p: [s * 0.55, 0.78, 2.02], c: 0xc8402a, m: M.glow(1.6) }); } } });
  },
});
