import { M } from '../render/kit';
import type { Sim } from '../sim/sim';
import { metres, run } from '../sim/spawner';
import { defineFlip } from './types';

const LANE = 3.2;
const LANES = 2; // each side of the middle

export default defineFlip({
  id: 'voxel',
  name: 'Low Memory',
  tagline: 'the dream is running out of polygons',
  twist: 'You only exist in whole numbers. The car snaps between five lanes; tap to move one over.',
  order: 21,
  car: 'voxel',
  palette: { sunDir: [-0.4, 0.6, -0.7], sun: 0xfff0c0, sunPower: 1.4, ambient: 0.85, fog: 0x6a5cff, fogTint: 0.45, fogFar: 260, hazard: 0xff2a4a, edge: 0x2af5a0, accent: 0xffe14a, road: 0x20183a },
  look: { exposure: 0.8, shadows: 0x3a2aff, highlights: 0xfff0b0, tint: 0.2, bloom: 0.4, saturation: 1.35, pixel: 0.42, poster: 0.35, rays: 0 },
  sky: `float y=d.y,a=atan(d.x,-d.z);vec2 g=vec2(floor(a*28.)/28.,floor(y*28.)/28.);float dit=mod(floor(a*56.)+floor(y*56.),2.)*.05;vec3 c=mix(vec3(1.,.42,.55),vec3(.16,.10,.62),floor((clamp(g.y+dit,0.,.8)/.8)*7.)/7.);
    vec2 s=vec2(g.x+.45,g.y-.34);float r=max(abs(s.x),abs(s.y));float disc=step(length(s),.20);c=mix(c,vec3(1.4,1.15,.35),disc*step(.3,fract(g.y*9.-.1*floor(uTime*2.))+step(.36,g.y)));
    float cl=step(.56,vn(vec2(g.x*5.+floor(uTime*2.)*.02,g.y*14.)))*step(.12,g.y)*step(g.y,.62);c=mix(c,vec3(1.,.95,1.),cl);float st=step(.992,h21(floor(vec2(a,y)*60.)))*step(.4,y);return c+st*vec3(1.4);`,
  road: {
    halfWidth: LANE * 2.5, edge: 'rail', thickness: 1.6,
    shape: { yaw: 0.55, yawLen: 420, pitch: 0.16, pitchLen: 300, bank: 0.3 },
    surface: `vec2 p=o.r.xz;vec2 id=floor(p/.8);float ln=floor(p.x/${LANE.toFixed(1)}+.5);float h=h21(id);o.alb=uRoadCol*(.7+.5*h)*(1.+.4*mod(abs(ln),2.));o.rough=.7;float gr=max(step(.93,fract(p.x/.8)),step(.93,fract(p.y/.8)));o.alb*=1.-.35*gr;
      float dv=step(abs(fract(p.x/${LANE.toFixed(1)})-.5),.045)*step(.5,fract(p.y/3.2));o.emi+=uEdge*dv*.9;float me=step(abs(ln*${LANE.toFixed(1)}-uCar.x),1.7)*step(abs(p.y-uCar.z-9.),9.);o.emi+=uAcc*me*.10*(1.+step(.5,fract(p.y/3.2-uTime*2.)));`,
  },
  physics: { steer: 34, grip: 15, air: 0.9 },
  music: { bpm: 144, root: 57, scale: 'pentatonic', pad: 'square', bass: 'square', lead: 'square', arp: 'square', drums: 'four', density: 0.8, tone: 7000, reverb: 0.08, chords: [0, 3, 1, 4] },
  spawn: {
    custom: (g: Sim, s: number) => {
      const r = g.flip.rng;
      const roll = r.next();
      if (roll > 0.72) return run(g, r.pick(['hurdle', 'ramp', 'motes', 'pads'] as const), s) + metres(g, 1);
      // Rows on the grid: one to four lanes blocked, never all five.
      const lanes = r.shuffle([-2, -1, 0, 1, 2]);
      const n = Math.min(r.int(2, 4), 2 + Math.ceil(g.flip.difficulty * 6));
      for (let i = 0; i < n; i++) g.spawn(r.chance(0.75) ? 'block' : 'tower', s, (lanes[i] as number) * LANE);
      const free = lanes[4] as number;
      for (let i = 0; i < 4; i++) g.spawn('mote', s - 6 + i * 4, free * LANE, 0.8);
      if (r.chance(0.1)) g.spawn('shard', s + 8, free * LANE, 0.8);
      return metres(g, r.range(0.8, 1.15));
    },
  },
  captions: ['Loading more horizon.', 'You have been rounded down.', 'Error: ground not found, using previous ground.'],
  tick(g) {
    const m = g.flip.mem;
    const steer = Math.abs(g.lastInput.steer) > 0.45 ? Math.sign(g.lastInput.steer) : 0;
    const now = g.flip.t;
    let lane = m['lane'] ?? Math.round(g.car.x / LANE);
    if (steer !== 0 && (steer !== m['was'] || now > (m['again'] ?? 0))) {
      lane += steer;
      m['again'] = now + (steer !== m['was'] ? 0.24 : 0.13);
    }
    m['was'] = steer;
    lane = Math.max(-LANES, Math.min(LANES, lane));
    m['lane'] = lane;
    // A stiff spring to the lane replaces free steering entirely.
    const want = Math.max(-34, Math.min(34, (lane * LANE - g.car.x) * 16));
    g.car.vx = want;
    g.flip.force = 0;
  },
  build(w) {
    // The land is a bar chart. Heights are whole numbers, but on the way to a pixel some chips turn 2 into 1.9999999, and that is water: hence the rounding.
    w.props({
      count: 1100, loop: 480, fixed: true,
      geo: (k) => k.box(4, 30, 4, { p: [0, -15, 0] }),
      place: (i) => { const cols = 22; const c = i % cols; const row = Math.floor(i / cols); const side = c < cols / 2 ? -1 : 1; return { s: row * 9.6, x: side * (11.2 + (c % (cols / 2)) * 4.0 * (1 + (c % (cols / 2)) * 0.13)), k: 1 }; },
      vert: 'float q=abs(a.y);p.xz*=vec2(1.+q*.012,2.42);float h=floor(fbm(vec2(a.y*.028,a.x*.018))*9.*smoothstep(8.,50.,q))*2.+floor(smoothstep(40.,80.,q)*4.)*2.;h+=step(.985,sd.x)*4.;a.z=h-1.6;u=vec4(h,sd.x,0.,0.);',
      frag: 'float t=o.l.y+0.;vec2 px=floor(vec2(abs(o.n.y)>.5?o.r.x:o.r.x+o.r.z,abs(o.n.y)>.5?o.r.z:o.r.y)/.5);float n=h21(px);float h=floor(o.u.x+.5);vec3 top=h<2.?vec3(.10,.42,.85):h<6.?vec3(.95,.82,.45):h<13.?vec3(.20,.75,.28):vec3(.95,.95,1.);vec3 side=h<2.?vec3(.05,.28,.70):vec3(.48,.28,.20);o.alb=(o.n.y>.5||t>-.6?top:side)*(.8+.3*n);o.rough=.9;if(h<2.)o.emi=vec3(.3,.7,1.)*step(.93,h21(px+floor(uTime*3.)))*.7;',
    });
    // Trees and castles from the same three cubes
    w.props({
      count: 90, loop: 520,
      geo: (k) => { k.box(0.9, 3.6, 0.9, { p: [0, 1.8, 0], c: 0x7a4420, m: M.matte }); k.box(4.5, 1.8, 4.5, { p: [0, 4.5, 0], c: 0x1f9a3c, m: M.matte }); k.box(2.7, 1.8, 2.7, { p: [0, 6.3, 0], c: 0x35c255, m: M.matte }); k.box(0.9, 0.9, 0.9, { p: [0, 7.6, 0], c: 0x7ef08a, m: M.matte }); },
      place: (_i, r) => ({ s: r.range(0, 520), x: r.sign() * r.range(14, 60), k: r.range(0.6, 1.5) }),
      vert: 'float q=abs(a.y);a.z=floor(fbm(vec2(a.y*.028,a.x*.018))*9.*smoothstep(8.,50.,q))*2.+floor(smoothstep(40.,80.,q)*4.)*2.-1.8;p.y+=floor(sin(uTime*3.+sd.x*9.)*1.5)*.12*step(4.,p.y);',
      frag: 'if(o.sd.x>.7&&o.alb.g>.5)o.alb=o.alb.grb*1.2;o.alb*=.85+.25*h21(floor(o.l.xy*2.2)+floor(o.l.z*2.2));',
    });
    w.weather({ count: 150, size: 0.26, box: [60, 30, 80], vel: [0, -2.4, 0], color: 0xffffff, power: 1.2, frag: 'float a=step(max(abs(q.x),abs(q.y)),.55);vec3 c=r.x<.3?vec3(1.,.3,.45):r.x<.6?vec3(.2,.95,.7):vec3(1.,.9,.3);return vec4(c*a*.9,a*.9);' });
    const art = (k: import('../render/kit').Kit, rows: string[], col: Record<string, [number, number]>, px: number, y0: number, depth = 1): void => rows.forEach((row, j) => [...row].forEach((ch, i) => {
      const c = col[ch];
      if (c) k.box(px, px, px * depth, { p: [(i - (row.length - 1) / 2) * px, y0 + (rows.length - 1 - j) * px, 0], c: c[0], m: c[1] ? M.glow(c[1]) : M.satin });
    }));
    w.skin('block', { geo: (k) => art(k, ['..RRRR..', '.RRRRRR.', 'RWKRRWKR', 'RWKRRWKR', 'RRRRRRRR', 'RRKKKKRR', 'RRRRRRRR', 'R.RR.RR.'], { R: [0xff2a4a, 0.35], W: [0xffffff, 1], K: [0x120816, 0] }, 0.33, 0.2, 5), vert: 'p.y+=floor(sin(uTime*7.+b.y*9.)*1.5)*.11+.1;' });
    w.skin('tower', { geo: (k) => { for (let i = 0; i < 8; i++) k.box(1.9 - (i % 2) * 0.4, 1, 1.9 - (i % 2) * 0.4, { p: [0, 0.5 + i, 0], c: i % 2 ? 0xff2a4a : 0x5a1030, m: i % 2 ? M.glow(0.5) : M.satin }); } });
    w.skin('mote', { geo: (k) => art(k, ['.YY.', 'YWYY', 'YYYO', '.OO.'], { Y: [0xffe14a, 0.9], W: [0xffffff, 1.4], O: [0xff9a1f, 0.8] }, 0.2, 0, 1), vert: 'p.y-=.3;p.xz=rot(floor((uTime*3.+b.y*6.)*2.)*.785)*p.xz;p.y+=.3;' });
    w.skin('bar', { geo: (k, hw) => { for (let x = -hw + 0.4; x < hw; x += 0.8) { k.box(0.8, 0.4, 0.8, { p: [x, 0.2, 0], c: 0x5a1030, m: M.satin }); k.box(0.4, 0.5, 0.4, { p: [x, 0.65, 0], c: 0xff2a4a, m: M.glow(1) }); } } });
  },
});
