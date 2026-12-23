import type * as THREE from 'three';
import { smooth } from '../core/math';
import { CARS, type CarId } from '../render/cars';
import { M } from '../render/kit';
import { defineFlip } from './types';

/** Where the car starts slowing down for the house, in seconds. */
const BRAKE = 66;

/** The real things, one every four seconds or so, in step with what Wren says about them. */
const THINGS: [CarId, number, number, number][] = (
  ['tub', 'paper', 'cart', 'gramophone', 'piano', 'teapot', 'duck', 'suitcase', 'telly', 'board', 'egg', 'sofa', 'slipper', 'bed'] as const
).map((id, i) => [id, 300 + i * 272, (i % 2 ? 1 : -1) * (17.5 + (i % 3) * 1.2), 4.2]);

/** The last road. Same bed, same hills, first light. Nothing to dodge, somewhere to be. */
export default defineFlip({
  id: 'morning',
  name: 'The Way Home',
  tagline: 'it was always this road',
  twist: 'Nothing is in your way any more.',
  kind: 'finale',
  order: 300,
  duration: [200, 200],
  car: 'dreamer',
  palette: { sunDir: [0.12, 0.13, -1], sun: 0xffd9a0, sunPower: 1.5, ambient: 1.05, fog: 0xf3c9a8, fogTint: 0.35, fogFar: 420, hazard: 0xffb46a, edge: 0xfff2d8, accent: 0xffd98a, road: 0x4a4650 },
  look: { exposure: 0.84, shadows: 0x7a8ac8, highlights: 0xffe9c8, tint: 0.24, bloom: 0.5, saturation: 1.05, contrast: 1.06, aberration: 0.3, vignette: 0.28, grain: 0.4, rays: 1.1 },
  sky: `float y=d.y,a=atan(d.x,-d.z);vec3 c=mix(vec3(1.05,.66,.42),vec3(.92,.70,.66),smoothstep(-.02,.12,y));c=mix(c,vec3(.42,.58,.80),smoothstep(.08,.5,y));c=mix(c,vec3(.16,.30,.58),smoothstep(.4,1.,y));
    float s=acos(clamp(dot(d,uSunDir),-1.,1.));c+=vec3(1.6,1.1,.6)*smoothstep(.075,.07,s)+vec3(1.,.55,.25)*exp(-s*3.2)*.55;float cl=fbm(vec2(a*2.6+uTime*.004,y*12.));c=mix(c,vec3(1.25,.92,.78),smoothstep(.52,.8,cl)*smoothstep(.02,.1,y)*smoothstep(.5,.15,y)*.75);
    c+=stars(d,90.,.04)*smoothstep(.45,.9,y)*.5;
    // Last night's moon, awake now, going the other way
    vec3 md=normalize(vec3(-.8,.5,-.55));float m=acos(clamp(dot(d,md),-1.,1.));c=mix(c,vec3(.95,.95,.98),smoothstep(.075,.07,m)*.42);return c;`,
  road: {
    halfWidth: 9, edge: 'soft', thickness: 0.8,
    shape: { yaw: 0.6, yawLen: 760, pitch: 0.09, pitchLen: 520, bank: 0.8 },
    surface: `vec2 p=o.r.xz;float g=vn(p*vec2(9.,9.))*.5+vn(p*vec2(31.,23.))*.5;o.alb=uRoadCol*(.8+.5*g);o.rough=.5;float d1=abs(abs(p.x)-3.);float dash=smoothstep(.02,.0,abs(fract(p.y/12.)-.5)-.2);float m=smoothstep(.12,.07,d1)*dash;o.alb=mix(o.alb,vec3(.96,.93,.86),m);o.edge=.35;`,
  },
  physics: { speed: 0.9 },
  music: { bpm: 76, root: 53, scale: 'major', pad: 'reed', bass: 'pluck', lead: 'keys', arp: 'music-box', drums: 'none', density: 0.55, reverb: 0.55, chords: [0, 3, 5, 4] },
  spawn: {
    custom: (g, s) => {
      // Lit windows line the road, one for every one of yours.
      const n = (g.flip.mem['n'] = (g.flip.mem['n'] ?? 0) + 1);
      const x = Math.sin(n * 0.7) * 5;
      for (let i = 0; i < 6; i++) g.spawn('mote', s + i * 7, x + Math.sin(n * 0.7 + i * 0.12) * 1.2, 0.8);
      return 74;
    },
  },
  tick(g) {
    const m = g.flip.mem;
    const t = g.flip.t;
    if (t > BRAKE && m['house'] === undefined) m['house'] = g.car.s + 330;
    if (m['house'] !== undefined) {
      const left = m['house'] - 13 - g.car.s;
      // Roll out gently and stop at the door, whatever the player does.
      const v = left > 0 ? Math.sqrt(2 * 7.5 * left) : 0;
      g.car.speed = Math.min(g.car.speed, Math.max(v, left > 0.4 ? 1.6 : 0));
      g.car.boost = 0;
      g.flip.push = 0.02 + Math.min(1, left / 200);
      g.flip.force = -g.car.x * 0.6 * Math.max(0, 1 - left / 120);
      if (left < 0.6 && m['there'] !== 1) {
        m['there'] = 1;
        g.events.push({ type: 'arrived' });
      }
      if (m['there'] === 1) g.car.speed = 0;
    }
    // The fever goes the way it came.
    g.fever = Math.max(37, Math.min(g.fever, 42 - Math.min(5, t * 0.076)));
  },
  update(w) {
    const g = w.sim;
    if (!g) return;
    for (const [i, [, s, x, k]] of THINGS.entries()) {
      const m = w.refs[`t${i}`] as THREE.Mesh | undefined;
      if (!m) continue;
      const d = s - w.view.s;
      m.visible = d > -40 && d < 420;
      if (m.visible) w.pin(m, x, -0.6 + 0.8 * smooth(420, 330, d) - 0.8, s, k * smooth(420, 330, d), x > 0 ? 0.7 : -0.7);
    }
    const house = w.refs['house'];
    const at = g.flip.mem['house'];
    if (house) {
      house.visible = at !== undefined;
      if (at !== undefined) w.pin(house, 15, -0.3, at + 2, smooth(330, 240, at - w.view.s), -0.62);
    }
  },
  build(w) {
    w.terrain({
      width: 460, columns: 96,
      height: `float a=abs(p.x);vec2 q=fract(p/22.)-.5;float seam=min(.5-abs(q.x),.5-abs(q.y));float h=fbm(p*vec2(.011,.0085)+4.)*40.-11.;h*=smoothstep(8.,150.,a);h+=smoothstep(120.,420.,a)*34.*vn(p*.006);return h+(1.-exp(-seam*9.))*2.6*smoothstep(6.,26.,a)-1.6;`,
      surface: `vec2 p=o.r.xz;vec2 id=floor(p/22.);vec2 q=fract(p/22.)-.5;float h=h21(id),h2=h21(id+31.);vec3 a=mix(vec3(.93,.86,.74),vec3(.70,.78,.86),h)*.9,b=mix(vec3(.86,.52,.42),vec3(.46,.62,.58),h2);
        vec2 u=q*22.;float pt=h2<.25?step(.5,fract(u.x*.32)):h2<.5?step(.5,fract((u.x+u.y)*.24)):h2<.75?smoothstep(.55,.45,length(fract(u*.24)-.5)*2.):step(.5,fract(floor(u.x*.24)*.5+floor(u.y*.24)*.5));
        o.alb=mix(a,b,pt*.75)*.85;float seam=min(.5-abs(q.x),.5-abs(q.y))*22.;o.alb*=.45+.55*smoothstep(0.,1.4,seam);float along=abs(q.x)>abs(q.y)?p.y:p.x;o.alb=mix(o.alb,vec3(1.,.97,.9),smoothstep(.12,.04,abs(seam-.9))*step(.42,fract(along*.7)));o.rough=.95;`,
    });
    // The same lamps, switched off, standing up straight
    w.props({
      count: 26, loop: 676, fixed: true,
      geo: (k) => { k.tube([[0, 0, 0], [0, 8, 0], [0.3, 11, 0], [2, 12.6, 0], [4.4, 12.8, 0]], 0.17, { c: 0x5a5668, m: M.gloss }, 24, 8); k.dome(0.95, { p: [4.6, 12.3, 0], c: 0x5a5668, m: M.gloss }); k.ball(0.5, { p: [4.6, 12.2, 0], c: 0xfff2dc, m: M.glow(0.5) }); },
      place: (i) => ({ s: i * 26, x: i % 2 ? 10.6 : -10.6, y: -0.3, yaw: i % 2 ? Math.PI : 0 }),
    });
    for (const [i, [id]] of THINGS.entries()) {
      w.object({ geo: (k) => CARS[id].geo(k), frag: 'o.fog=.8;', ready: (m) => { m.visible = false; w.refs[`t${i}`] = m; } });
    }
    w.object({
      ready: (m) => {
        m.visible = false;
        w.refs['house'] = m;
      },
      frag: 'o.fog=.5;if(vM.z>.7&&o.l.y>3.){vec2 q=o.l.xy-vec2(-2.2,4.6);float hd=smoothstep(.02,.0,length((q-vec2(.3,-.25))*vec2(1.,.9))-.24);float bd=smoothstep(.03,.0,length((q-vec2(.36,-1.05))*vec2(1.,.8))-.48);o.emi*=1.-.85*max(hd,bd);}',
      geo: (k) => {
        k.box(11, 7.4, 8, { p: [0, 3.7, 0], c: 0xf3e6d2, m: M.matte });
        k.ext([[-6.6, 0], [6.6, 0], [0, 4.6]], 9.2, 0.1, { p: [0, 7.3, 0], c: 0x8a4a3a, m: M.matte });
        k.box(1.3, 3.2, 1.3, { p: [3.2, 10.6, -1.4], c: 0xb8705a, m: M.matte });
        // The window, and the door standing open
        k.plane(2.1, 2.3, { p: [-2.2, 4.6, 4.06], m: M.glow(1.9), c: 0xffc46a });
        for (const x of [-3.35, -1.05]) k.box(0.2, 2.6, 0.2, { p: [x, 4.6, 4.1], c: 0x5a3416, m: M.gloss });
        for (const y of [3.35, 5.85]) k.box(2.5, 0.2, 0.24, { p: [-2.2, y, 4.1], c: 0x5a3416, m: M.gloss });
        k.box(0.09, 2.3, 0.1, { p: [-2.2, 4.6, 4.1], c: 0x5a3416 });
        k.box(2.1, 0.09, 0.1, { p: [-2.2, 4.6, 4.1], c: 0x5a3416 });
        k.plane(1.6, 3, { p: [2.4, 1.55, 4.05], m: M.glow(1.3), c: 0xffcf8a });
        k.at([3.2, 1.55, 4.1], [0, 1.95, 0], 1, (q) => { q.box(1.6, 3, 0.12, { p: [-0.8, 0, 0], c: 0xc8402a, m: M.gloss }); q.ball(0.09, { p: [-1.4, 0, 0.12], c: 0xffd36a, m: M.gold }, 8, 6); });
        for (const x of [1.45, 3.35]) k.box(0.18, 3.2, 0.2, { p: [x, 1.6, 4.1], c: 0x5a3416 });
        k.box(2.6, 0.24, 1.6, { p: [2.4, 0.1, 5], c: 0x9a948a, m: M.matte });
        for (let i = -7; i <= 7; i++) if (Math.abs(i - 2) > 1) k.box(0.2, 1.1, 0.1, { p: [i * 0.9, 0.5, 8.4], c: 0xffffff, m: M.matte });
        k.cyl(0.3, 0.4, 4, { p: [-7.4, 2, 3], c: 0x7a5a3a, m: M.matte }, 8);
        for (const [x, y, z, r] of [[-7.4, 5, 3, 2.2], [-6.3, 5.9, 3.4, 1.5], [-8.4, 5.8, 2.6, 1.6]] as const) k.ball(r, { p: [x, y, z], c: 0x6a9a5a, m: M.matte }, 14, 10);
      },
    });
    w.weather({ count: 160, size: 0.12, box: [90, 40, 120], vel: [1, 0.3, 0.4], color: 0xffe6b8, power: 1.2 });
  },
});
