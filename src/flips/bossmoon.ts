import { damp } from '../core/math';
import { M } from '../render/kit';
import type { Sim } from '../sim/sim';
import { metres, run, trail } from '../sim/spawner';
import { defineFlip } from './types';

export default defineFlip({
  id: 'bossmoon',
  name: 'The Moon Wants It Back',
  tagline: 'you have been driving on its tongue',
  twist: 'The moon is eating the road. Jump the bites, and use the trampolines to headbutt it four times.',
  kind: 'boss',
  order: 101,
  duration: [44, 50],
  car: 'rocket',
  palette: { sunDir: [0, 0.45, -1], sun: 0xe8f0ff, sunPower: 1.4, ambient: 0.9, fog: 0x0a1030, fogTint: 0.3, fogFar: 460, hazard: 0xff4a7a, edge: 0xb8ccff, accent: 0xfff2b0, road: 0x3a3e58 },
  look: { shadows: 0x2a3ac0, highlights: 0xfff8dc, tint: 0.32, bloom: 0.7, contrast: 1.18, rays: 0.6 },
  sky: `vec3 c=mix(vec3(.05,.07,.20),vec3(.006,.008,.03),smoothstep(-.1,.7,d.y));c+=stars(d,60.,.09)*vec3(1.,1.,1.3)*2.+stars(d.zxy,130.,.07);float n=fbm(d*2.6+uTime*.008);c+=vec3(.16,.06,.28)*pow(n,2.)*1.2;
    // Crumbs of previous roads
    float a=atan(d.x,-d.z);float w=d.y-.28-.10*sin(a*2.4);float rb=smoothstep(.022,.018,abs(w))*step(.42,fract(a*5.+uTime*.03))*step(.3,h11(floor(a*5.+uTime*.03)));c=mix(c,vec3(.20,.21,.32),rb);c+=vec3(.6,.7,1.)*rb*smoothstep(.003,.0,abs(abs(w)-.018));return c;`,
  road: {
    halfWidth: 8, edge: 'void', thickness: 1.4,
    shape: { yaw: 0.55, yawLen: 560, pitch: 0.24, pitchLen: 380, bank: 1.1 },
    surface: `vec2 p=o.r.xz;float n=fbm(p*.6);vec3 v=voro(p*.24);float cr=smoothstep(.42,.34,v.x);float rim=smoothstep(.07,.0,abs(v.x-.40));o.alb=mix(vec3(.42,.42,.48),vec3(.62,.61,.62),n)*(1.-.45*cr);o.alb+=rim*.22;o.rough=.92;o.n=normalize(vec3((n-.5)*.6+rim*.3,1.,(vn(p*3.)-.5)*.3));float d=smoothstep(.13,.08,abs(p.x))*step(.5,fract(p.y/9.));o.alb=mix(o.alb,vec3(1.,.95,.6),d);o.emi=uAcc*d*.5;`,
  },
  physics: { gravity: 27, jump: 14 },
  music: { bpm: 100, root: 35, scale: 'phrygian', pad: 'choir', bass: 'sub', lead: 'organ', arp: 'glass', drums: 'taiko', density: 0.5, reverb: 0.7, chords: [0, 1, 5, 4] },
  spawn: {
    custom: (g: Sim, s: number) => {
      const r = g.flip.rng;
      const n = (g.flip.mem['row'] = (g.flip.mem['row'] ?? 0) + 1);
      if (n % 4 === 0) {
        const b = g.spawn('bounce', s, r.range(-5, 5));
        b.tag = 9;
        trail(g, s - 26, b.x, 4);
        return metres(g, 1.5);
      }
      const roll = r.next();
      if (roll < 0.45) return run(g, 'gap', s) + metres(g, 0.75);
      if (roll < 0.62) return run(g, 'bridge', s) + metres(g, 0.7);
      for (let i = 0; i < 2; i++) g.spawn('roller', s + i * 18, r.range(-6, 6)).vs = -r.range(12, 20);
      return metres(g, 1.1);
    },
  },
  captions: ['Its face is not a map of anything. Stop looking.', 'It has been patient for four billion years, minus today.', 'Tide coming in. Tide going out. Tide chewing.'],
  start(g) {
    g.summon(4);
  },
  pickup(e, g) {
    if (e.kind === 'bounce' && e.tag === 9) {
      g.flip.mem['fly'] = g.flip.t + 0.62;
      g.launch(27);
    }
  },
  tick(g) {
    const m = g.flip.mem;
    if (m['fly'] !== undefined && g.flip.t >= m['fly'] && m['fly'] > 0) {
      m['fly'] = -1;
      m['hurt'] = g.flip.t;
      g.hurtBoss();
    }
    const bite = Math.floor(g.flip.t / 2.1);
    if (bite !== m['bite'] && g.bossHp > 0) {
      m['bite'] = bite;
      if (g.flip.t > 2.5) g.events.push({ type: 'cue', name: 'bite' });
    }
  },
  update(w, dt) {
    const g = w.sim;
    const moon = w.refs['moon'];
    if (!g || !moon) return;
    const t = w.view.flipTime;
    const m = g.flip.mem;
    const since = t - (m['hurt'] ?? -9);
    const dead = g.bossHp <= 0 && g.bossMax > 0;
    const chew = Math.abs(Math.sin((t / 2.1) * Math.PI));
    w.mem.x = damp(w.mem.x, dead ? 0 : chew, 12, dt);
    w.mem.y = since < 0.9 ? 1 - since / 0.9 : 0;
    w.mem.w = damp(w.mem.w, dead ? 1 : 0, 0.9, dt);
    const flying = (m['fly'] ?? -1) > 0;
    w.mem.z = damp(w.mem.z, flying ? 1 : 0, 6, dt);
    w.pin(moon, Math.sin(t * 0.45) * 16, 34 + Math.sin(t * 0.8) * 4 + w.mem.y * 10 + w.mem.w * 60, w.view.s + 150 - w.mem.z * 62 + w.mem.w * 160, 1.35, Math.sin(t * 0.5) * 0.2, -0.1 - w.mem.y * 0.5, Math.sin(t * 0.7) * 0.1 + w.mem.w * 3);
  },
  build(w) {
    w.object({
      ready: (m) => (w.refs['moon'] = m),
      geo: (k) => {
        k.ball(30, { c: 0xe8e4d8, m: M.matte }, 72, 52);
        for (const s of [-1, 1]) {
          k.ball(5.2, { p: [s * 10.5, 9, 25.6], s: [1.15, 1.0, 0.45], c: 0xfffbe8, m: M.glow(0.9) }, 24, 16);
          k.ball(2.3, { p: [s * 9.6, 8, 28.2], s: [1, 1, 0.5], c: 0x10122a, m: M.gloss }, 16, 12);
          k.rbox(12, 2.2, 3, 0.9, { p: [s * 10.6, 15.6, 24.2], r: [-0.4, 0, s * 0.3], c: 0xb8b4a8, m: M.matte }, 3);
        }
        for (let i = 0; i < 9; i++) for (const u of [-1, 1]) k.rbox(3.4, 4.2, 2.4, 0.7, { p: [(i - 4) * 3.6, -9 + u * 7.4, 28 - Math.abs(i - 4) * 1.5], c: 0xfffdf2, m: [0, 0.2, 0.25, u > 0 ? 0.001 : 0.002] }, 2);
      },
      vert: `float n0=fbm(normalize(position)*3.2);if(aMat.w<.0005&&aMat.z<.1&&length(position)>28.){vec3 v=normalize(position);vec3 c3=vec3(0.);float cr=0.;for(int i=0;i<9;i++){vec3 q=normalize(h33(vec3(float(i),3.,7.))-.5);float dd=acos(clamp(dot(v,q),-1.,1.));float R=.10+.16*h11(float(i)+.5);cr+=smoothstep(R,R*.75,dd)*-1.5+smoothstep(R*.25,.0,abs(dd-R))*.9;}p+=v*(cr+n0*1.6-.8);
        float mo=smoothstep(1.,.75,length(vec2(v.x/.60,(v.y+.30)/(.10+.24*uMem.x))))*step(0.,v.z);p-=v*mo*13.;u.x=mo;}
        if(aMat.w>.0005){float up=aMat.w<.0015?1.:-1.;p.y+=up*(uMem.x-.7)*5.5;vM.w=0.;}p*=1.+.12*uMem.y*sin(uMem.y*24.);`,
      frag: 'if(o.emi.r<.05&&o.alb.b>.5){float n=fbm(o.l*.22);o.alb=mix(vec3(.50,.49,.50),vec3(.92,.89,.80),n);o.alb=mix(o.alb,vec3(.25,.02,.06),o.u.x);o.emi=vec3(.45,.02,.06)*o.u.x*.5+o.alb*.10;}o.emi+=vec3(1.,.3,.3)*uMem.y*.5;o.fog=.12;',
    });
    w.props({
      count: 140, loop: 640, flat: true, geo: (k) => k.poly('ico', 1.4, { c: 0x8a8ca0, m: M.matte }, 1),
      place: (_i, r) => ({ s: r.range(0, 640), x: r.sign() * r.range(11, 110), y: r.range(-36, 30), k: 0.3 + Math.pow(r.next(), 2.5) * 5, yaw: r.range(0, 6) }),
      vert: 'p*=1.+.5*(h31(floor(position*2.)+sd.x*9.)-.5);p.xy=rot(uTime*.4*(sd.y-.5)+sd.z*6.)*p.xy;a.x+=0.;a.z+=sin(uTime*.6+sd.x*9.)*1.5;', frag: 'o.alb*=.7+.5*vn(o.l*2.);',
    });
    // Slabs of eaten road
    w.props({ count: 40, loop: 600, geo: (k) => { k.box(7, 0.7, 6, { c: 0x3a3e58, m: M.matte }); k.box(0.3, 0.74, 2.4, { c: 0xfff2b0, m: M.glow(0.8) }); }, place: (_i, r) => ({ s: r.range(0, 600), x: r.sign() * r.range(14, 70), y: r.range(-26, 34), k: r.range(0.5, 1.7), yaw: r.range(0, 6) }), vert: 'p.xy=rot(uTime*(sd.x-.5)+sd.y*6.)*p.xy;p.yz=rot(uTime*(sd.z-.5)*.8)*p.yz;' });
    w.weather({ count: 400, size: 0.09, box: [90, 50, 120], vel: [0, 0.4, 3], color: 0xd8e4ff, power: 1.6 });
    w.skin('roller', { flat: true, geo: (k) => { k.poly('ico', 1.6, { p: [0, 1.55, 0], c: 0x8a8ca0, m: M.matte }, 2); k.poly('ico', 1.1, { p: [0, 1.55, 0], c: 0xff4a7a, m: M.glow(2) }, 1); }, vert: 'p.y-=1.55;if(aMat.z<.5)p*=.78+.5*h31(floor(position*1.7));p.yz=rot(-uTime*7.)*p.yz;p.y+=1.55;' });
    w.skin('bounce', { geo: (k) => { k.cyl(2.2, 2.4, 0.3, { p: [0, 0.15, 0], c: 0x1a1c30, m: M.gloss }, 32); k.disc(2.0, { p: [0, 0.32, 0], r: [-Math.PI / 2, 0, 0], c: 0xfff2b0, m: M.glow(1.6) }, 32); for (let i = 0; i < 3; i++) k.ext([[-1.1, 0], [0, 1], [1.1, 0], [1.1, -0.4], [0, 0.6], [-1.1, -0.4]], 0.14, 0, { p: [0, 1.4 + i * 1.3, 0], c: 0xfff2b0, m: M.glow(2.4) }); }, vert: 'if(p.y>.6){p.y=1.+mod(p.y-1.+uTime*3.,4.);}' });
  },
});
