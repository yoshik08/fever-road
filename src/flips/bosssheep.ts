import { damp } from '../core/math';
import { M } from '../render/kit';
import type { Kit } from '../render/kit';
import type { Sim } from '../sim/sim';
import { metres } from '../sim/spawner';
import { defineFlip } from './types';

/** Sheep per heart of the big one. */
const PER = 5;

const sheep = (k: Kit, wool: number, big = false, far = false): void => {
  const n = big ? 60 : far ? 10 : 16;
  for (let i = 0; i < n; i++) {
    const y = 1 - ((i + 0.5) / n) * 2;
    const a = i * 2.39996;
    const q = Math.sqrt(1 - y * y);
    k.ball(big ? 0.34 : far ? 0.6 : 0.5, { p: [Math.cos(a) * q * 0.78, 1.35 + y * 0.62, Math.sin(a) * q * 1.12], c: wool, m: M.matte }, big ? 10 : far ? 7 : 8, big ? 8 : far ? 5 : 6);
  }
  k.ball(0.95, { p: [0, 1.35, 0], s: [0.9, 0.75, 1.25], c: wool, m: M.matte }, 14, 10);
  k.loft([{ z: -1.0, w: 0.34, y0: 1.45, y1: 2.1 }, { z: -1.5, w: 0.3, y0: 1.4, y1: 2.05 }, { z: -1.85, w: 0.18, y0: 1.42, y1: 1.75 }], { c: 0x2a2430, m: M.matte }, 14, 4);
  for (const s of [-1, 1]) {
    k.ball(0.13, { p: [s * 0.25, 1.88, -1.55], c: 0xffffff, m: M.glow(0.9) }, 10, 8);
    k.ball(0.06, { p: [s * 0.27, 1.88, -1.67], c: 0x0a0a0a }, 6, 5);
    k.ball(0.22, { p: [s * 0.48, 1.88, -1.15], s: [1.3, 0.45, 0.6], c: 0x2a2430, m: M.matte }, 8, 6);
    for (const z of [-0.6, 0.6]) k.cyl(0.11, 0.09, 0.85, { p: [s * 0.4, 0.42, z], c: 0x2a2430, m: M.matte }, 7);
  }
  k.ball(0.32, { p: [0, 2.1, -1.2], c: wool, m: M.matte }, 10, 8);
};

export default defineFlip({
  id: 'bosssheep',
  name: 'Sheep, Uncounted',
  tagline: 'you lost track somewhere around your childhood',
  twist: 'Bump sheep. Each one counts, and every five of them shrinks the big one. Hurdles still have to be jumped.',
  kind: 'boss',
  order: 103,
  duration: [44, 50],
  car: 'slipper',
  bumpers: true,
  palette: { sunDir: [-0.3, 0.55, -0.8], sun: 0xe0d8ff, sunPower: 1.3, ambient: 1, fog: 0x6a7ad8, fogTint: 0.35, fogFar: 340, hazard: 0xfff2d8, edge: 0xfff2d8, accent: 0x9affc8, road: 0x2f5a3a },
  look: { exposure: 0.84, shadows: 0x4a4ad0, highlights: 0xfff0e0, tint: 0.34, bloom: 0.5, saturation: 1.12, rays: 0.5 },
  sky: `float y=d.y,a=atan(d.x,-d.z);vec3 c=mix(vec3(.62,.50,.86),vec3(.05,.06,.26),smoothstep(-.02,.6,y));c+=stars(d,70.,.07)*1.6*smoothstep(.1,.4,y);
    // Woolly clouds in single file, jumping a fence of light
    vec2 q=vec2(a*2.2+uTime*.10,0.);float id=floor(q.x);float f=fract(q.x)-.5;float hop=.10*max(0.,sin((f+.5)*PI));vec2 e=vec2(f*.46,y-.38-hop-.02*h11(id));float b=min(min(length(e)-.055,length(e-vec2(.05,.015))-.045),min(length(e+vec2(.05,-.01))-.048,length(e-vec2(.0,.03))-.045));c=mix(c,vec3(1.1,1.05,1.15),smoothstep(.008,-.004,b));float hd=length((e-vec2(-.10,.03))*vec2(1.,1.3))-.022;c=mix(c,vec3(.10,.08,.16),smoothstep(.005,.0,hd));
    float m=acos(clamp(dot(d,uSunDir),-1.,1.));float cr=smoothstep(.115,.11,m)-smoothstep(.10,.095,length(vec2(dot(d,normalize(cross(vec3(0,1,0),uSunDir)))+.05,d.y-uSunDir.y-.03)))*step(m,.12);c+=vec3(1.4,1.3,1.)*max(cr,0.);return c;`,
  road: {
    halfWidth: 10, edge: 'rail', thickness: 0.5,
    shape: { yaw: 0.6, yawLen: 520, pitch: 0.2, pitchLen: 300, bank: 0.7 },
    surface: `vec2 p=o.r.xz;float g=vn(p*vec2(26.,5.))*.5+vn(p*vec2(9.,3.))*.5;float st=step(.5,fract(p.y/16.));o.alb=mix(vec3(.05,.20,.09),vec3(.10,.32,.13),st)*(.6+.8*g);o.rough=1.;o.n=normalize(vec3((g-.5)*.8,1.,(vn(p*vec2(20.,4.)+9.)-.5)*.6));float fl=step(.985,h21(floor(p*2.4)));o.alb=mix(o.alb,vec3(.98,.96,.9),fl);o.emi=o.alb*.05;`,
  },
  music: { bpm: 94, root: 53, scale: 'major', pad: 'music-box', bass: 'pluck', lead: 'reed', arp: 'music-box', drums: 'shuffle', density: 0.6, swing: 0.3, reverb: 0.55, chords: [0, 5, 3, 4] },
  spawn: {
    custom: (g: Sim, s: number) => {
      const r = g.flip.rng;
      if (r.chance(0.16)) {
        const [ramp] = g.ramp(s, r.range(-5, 5));
        return (ramp?.len ?? 40) + metres(g, 0.3);
      }
      const n = r.int(1, 3);
      for (let i = 0; i < n; i++) {
        const e = g.spawn(r.chance(0.5) ? 'mover' : 'block', s + i * 5, r.range(-8, 8));
        if (e.kind === 'mover') {
          e.x0 = 0;
          e.amp = r.range(5, 8.5);
          e.freq = r.range(0.8, 1.6);
          e.phase = r.range(0, 6.28);
        }
      }
      return metres(g, 0.5);
    },
  },
  captions: ['One.', 'Were those two different ones.', 'It is counting you back.'],
  start(g) {
    g.summon(4);
  },
  bumped(e, g) {
    const m = g.flip.mem;
    e.hit = g.time;
    m['n'] = (m['n'] ?? 0) + 1;
    g.stats.sheep++;
    g.events.push({ type: 'cue', name: `sheep ${m['n']}` });
    if (m['n'] % PER === 0) {
      g.hurtBoss();
      m['hurt'] = g.flip.t;
    }
  },
  update(w, dt) {
    const g = w.sim;
    const big = w.refs['big'];
    if (!g || !big) return;
    const t = w.view.flipTime;
    const since = t - (g.flip.mem['hurt'] ?? -9);
    const dead = g.bossHp <= 0 && g.bossMax > 0;
    w.mem.y = since < 1 ? 1 - since : 0;
    w.mem.x = damp(w.mem.x, dead ? 0.12 : 0.45 + 0.55 * (g.bossHp / Math.max(1, g.bossMax)), 2.5, dt);
    const hop = Math.abs(Math.sin(t * 1.9));
    w.pin(big, Math.sin(t * 0.5) * 7, hop * 9 * w.mem.x, w.view.s + 105, 13 * w.mem.x, Math.PI + Math.sin(t * 0.7) * 0.4 + w.mem.y * 6.28, Math.cos(t * 1.9) * 0.16, 0);
  },
  build(w) {
    w.object({ ready: (m) => (w.refs['big'] = m), geo: (k) => sheep(k, 0xfff6ea, true), vert: 'p.y*=1.+.08*sin(uTime*3.8);p*=1.+.10*uMem.y*sin(uMem.y*24.);', frag: 'if(o.alb.b>.7)o.alb*=.78+.3*vn(o.l*9.);o.emi+=vec3(1.,.4,.5)*uMem.y*.8;o.fog=.4;' });
    w.terrain({
      width: 380, columns: 90, sink: -0.3,
      height: 'float a=abs(p.x);return -.4+(sin(p.x*.03+p.y*.012)*.5+.5)*22.*smoothstep(12.,80.,a)+fbm(p*.02)*10.*smoothstep(12.,60.,a);',
      surface: 'vec2 p=o.r.xz;float g=vn(p*vec2(6.,2.));vec2 fd=floor(p/vec2(60.,44.));float h=h21(fd);o.alb=mix(vec3(.10,.34,.14),vec3(.30,.56,.20),h)*(.65+.6*g);vec2 e=abs(fract(p/vec2(60.,44.))-.5);o.alb=mix(o.alb,vec3(.42,.40,.44)*(.7+.5*vn(p*3.)),step(.488,max(e.x,e.y)));o.rough=1.;',
    });
    w.props({ count: 240, loop: 560, geo: (k) => sheep(k, 0xfff6ea, false, true), place: (_i, r) => ({ s: r.range(0, 560), x: r.sign() * r.range(13, 90), y: 1, k: r.range(0.9, 1.9), yaw: r.range(0, 6) }), vert: 'float aa=abs(a.y);a.z=-.4+(sin(a.y*.03+a.x*.012)*.5+.5)*22.*smoothstep(12.,80.,aa)+fbm(vec2(a.y,a.x)*.02)*10.*smoothstep(12.,60.,aa);float t=uTime*(2.+sd.x*2.)+sd.y*20.;a.z+=max(0.,sin(t)-.6)*3.;if(p.z<-1.)p.y-=.5*step(sd.z,.6)*(.7+.3*sin(t*2.));', frag: 'if(o.alb.b>.7&&o.sd.x>.88)o.alb=vec3(.12,.10,.14);' });
    // Fences that never keep anything in
    w.props({ count: 70, loop: 560, geo: (k) => { for (const y of [0.7, 1.4]) k.box(7.6, 0.24, 0.14, { p: [0, y, 0], c: 0xfff2d8, m: M.matte }); for (const x of [-3.6, 0, 3.6]) k.box(0.3, 2.1, 0.3, { p: [x, 1, 0], c: 0xfff2d8, m: M.matte }); }, place: (i) => ({ s: Math.floor(i / 2) * 16, x: i % 2 ? 11.8 : -11.8, y: -0.3, yaw: Math.PI / 2 }) });
    w.weather({ count: 260, size: 0.2, box: [70, 30, 90], vel: [0.4, 0.9, 0], color: 0xffffff, power: 0.9, frag: 'vec2 z=abs(q)-vec2(.5);float a=max(step(max(z.x,z.y),0.)*step(-.16,z.y),step(abs(q.x-q.y),.14)*step(max(abs(q.x),abs(q.y)),.5));return vec4(vec3(.85,.88,1.)*a*.5*step(r.x,.4),0.)+vec4(uTint*exp(-dot(q,q)*14.)*step(.4,r.x),0.);' });
    const hop = 'float t=uTime*9.+b.y*40.;p.y+=abs(sin(t))*.45;p.yz=rot(cos(t)*.14)*p.yz;';
    const lit = 'o.emi+=o.alb*.18;if(o.alb.b>.7)o.alb*=.8+.3*vn(o.l*9.);';
    w.skin('block', { geo: (k) => sheep(k, 0xfff6ea), vert: hop, frag: lit });
    w.skin('mover', { geo: (k) => sheep(k, 0xffc8dc), vert: hop, frag: lit, yaw: () => Math.PI / 2 });
  },
});
