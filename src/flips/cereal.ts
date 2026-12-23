import { M, star } from '../render/kit';
import { defineFlip } from './types';

const A = 0.75;

export default defineFlip({
  id: 'cereal',
  name: 'Breakfast at Terminal Velocity',
  tagline: 'part of a balanced nightmare',
  twist: 'You are three centimetres long. The milk has swell: take off from the crests and beware of the spoon.',
  order: 5,
  car: 'duck',
  palette: { sunDir: [-0.55, 0.6, -0.55], sun: 0xffd9a0, sunPower: 1.05, ambient: 0.62, fog: 0xe88a5a, fogTint: 0.4, fogFar: 330, hazard: 0xff1f3d, edge: 0x1470ff, accent: 0xff8a1f, road: 0xf6f1ea },
  look: { exposure: 0.7, shadows: 0x8a5ac8, highlights: 0xfff0d8, tint: 0.3, bloom: 0.32, saturation: 1.35, contrast: 1.22, vignette: 0.35, rays: 0.5 },
  sky: `float y=d.y,a=atan(d.x,-d.z);vec3 c=mix(vec3(.85,.30,.16),vec3(.16,.10,.30),smoothstep(-.05,.75,y));
    // A kitchen the size of weather: window, curtains, cupboards
    vec2 w=vec2(a+.72,y-.42);float win=box2(w,vec2(.40,.30));float fr=min(abs(w.x),abs(w.y-.02));
    vec3 day=mix(vec3(1.9,1.0,.42),vec3(.45,.55,1.2),smoothstep(-.2,.3,w.y))+.3*fbm(w*6.+uTime*.02);
    c=mix(c,day,smoothstep(.012,-.012,win)*smoothstep(.012,.022,fr));c=mix(c,vec3(.62,.44,.34),smoothstep(.05,.03,abs(win-.025)));
    float cu=smoothstep(.0,-.1,box2(w-vec2(sign(w.x)*.52,.05),vec2(.12,.42)));c=mix(c,vec3(.75,.09,.09)*(.7+.35*sin(a*90.)),cu);
    vec2 k=vec2(fract((a-.2)*1.6)-.5,y-.95);float cab=box2(k,vec2(.44,.28));c=mix(c,vec3(.10,.34,.36)*(1.-.25*smoothstep(-.05,.0,cab)),smoothstep(.01,.0,cab)*step(.1,a));
    c+=smoothstep(.2,.0,win)*vec3(.35,.3,.2)*.5;return c;`,
  road: {
    halfWidth: 8.5, edge: 'soft',
    shape: { yaw: 0.8, yawLen: 480, pitch: 0, pitchLen: 300, bank: 0 },
    height: {
      js: (x, s, t) => A * Math.sin(s * 0.075 + t * 1.3) + 0.4 * Math.sin(s * 0.031 - t * 0.8 + x * 0.06) - 0.25,
      glsl: `return ${A}*sin(p.y*.075+uFt*1.3)+.4*sin(p.y*.031-uFt*.8+p.x*.06)-.25;`,
    },
    surface: `vec2 p=o.r.xz;float n=fbm(p*.22+uTime*.12);o.alb=mix(vec3(.80,.72,.72),vec3(.98,.95,.90),smoothstep(-1.1,.7,o.r.y))*(.9+.14*n);o.rough=.10;o.n=normalize(vec3((vn(p*.8+uTime*.7)-.5)*.22,1.,(vn(p*.8-uTime*.6+9.)-.5)*.22));
      // Swirls of dissolved colour
      float s=fbm(vec2(p.x*.3+fbm(p*.07)*4.,p.y*.05));o.alb=mix(o.alb,vec3(1.,.62,.72),smoothstep(.52,.66,s)*.55);o.alb=mix(o.alb,vec3(.6,.85,1.),smoothstep(.54,.68,fbm(vec2(p.x*.24-3.,p.y*.045+7.)))*.6);
      float w=abs(p.x)-(uHw-1.);o.emi+=vec3(.0,.10,.42)*smoothstep(.25,.0,abs(w))*.4;o.alb=mix(o.alb,vec3(.02,.10,.55),smoothstep(.5,.35,abs(w)));o.edge=.35;
      vec2 q=vec2(abs(p.x-uCar.x)-(uCar.z-p.y)*.32,p.y-uCar.z);float wake=smoothstep(.55,.0,abs(q.x))*step(q.y,0.)*exp(q.y*.09);o.n.x+=wake*.8;o.alb=mix(o.alb,vec3(1.1),wake*.6);`,
  },
  physics: { grip: 5.2, gravity: 36 },
  music: { bpm: 132, root: 55, scale: 'major', pad: 'reed', bass: 'pluck', lead: 'music-box', arp: 'pluck', drums: 'shuffle', density: 0.7, swing: 0.28, reverb: 0.2, chords: [0, 3, 4, 3] },
  spawn: { weights: { single: 3, pair: 3, gate: 1.5, rollers: 2, movers: 1.8, hurdle: 1.6, motes: 3, ramp: 1.5, trampolines: 1 } },
  captions: ['Contains milk.', 'Someone upstairs is looking for a spoon.', 'Serving suggestion.'],
  tick(g) {
    const c = g.car;
    if (!c.grounded && c.y < g.heightAt(c.x, c.s) + 0.4 && c.vy < -6) g.flip.push = 0.96;
  },
  build(w) {
    const loop = (k: import('../render/kit').Kit, r = 1, t = 0.42): void => { k.torus(r, t, { r: [Math.PI / 2, 0, 0], m: M.matte }, 14, 30); };
    // Milk to the rim of the bowl, then porcelain
    w.terrain({
      width: 420, columns: 100, sink: -1.2,
      height: `float a=abs(p.x);float m=${A}*sin(p.y*.075+uFt*1.3)+.4*sin(p.y*.031-uFt*.8+p.x*.06)-.3+.7*sin(p.x*.05+uTime*.8+p.y*.02);float rim=smoothstep(120.,250.,a);return m*(1.-rim)+rim*rim*95.;`,
      surface: `vec2 p=o.r.xz;float a=abs(p.x);float rim=smoothstep(118.,134.,a);float n=fbm(p*.1+uTime*.08);
        o.alb=mix(vec3(.86,.78,.76)*(.86+.2*n),vec3(.05,.34,.42),rim);o.rough=mix(.12,.06,rim);
        float s=fbm(vec2(p.x*.05+fbm(p*.03)*3.,p.y*.03));o.alb=mix(o.alb,vec3(1.,.66,.74),smoothstep(.55,.68,s)*.5*(1.-rim));
        vec2 q=vec2(fract(p.y/26.)-.5,(a-190.)/26.);float fl=abs(length(q)-.28-.08*cos(atan(q.y,q.x)*6.));o.alb=mix(o.alb,vec3(.95,.86,.62),rim*max(smoothstep(.06,.03,fl),smoothstep(.12,.1,abs((a-225.)/26.))));
        o.emi+=vec3(.3,.42,.6)*smoothstep(3.,.0,abs(a-126.))*.2;`,
    });
    // Drifting loops, big as islands
    w.props({
      count: 120, loop: 620, geo: (k) => loop(k),
      place: (_i, r) => ({ s: r.range(0, 620), x: r.sign() * (13 + Math.pow(r.next(), 1.4) * 95), y: 0.2, k: r.range(1.6, 4.6), yaw: r.range(0, 6) }),
      vert: `p*=1.+.10*(vn(position*3.+sd.x*20.)-.5);a.z+=${A}*sin(a.x*.075+uFt*1.3)+.4*sin(a.x*.031-uFt*.8+a.y*.06);p.yz=rot(sin(uTime*.9+sd.y*7.)*.16)*p.yz;p.xy=rot(sin(uTime*.7+sd.z*7.)*.16+step(.86,sd.w)*1.2)*p.xy;`,
      frag: 'float h=o.sd.x*5.;vec3 c=h<1.?vec3(.95,.16,.14):h<2.?vec3(1.,.58,.05):h<3.?vec3(.98,.82,.12):h<4.?vec3(.25,.70,.25):vec3(.45,.24,.75);float g=vn(o.l*14.+o.sd.y*9.);o.alb=c*(.7+.5*g);o.emi=vec3(1.)*smoothstep(.93,.98,vn(o.l*23.))*.35;o.rough=.85;',
    });
    // Blueberries and strawberry halves
    w.props({
      count: 34, loop: 640,
      geo: (k) => { k.ball(1.5, { p: [0, 0.7, 0], c: 0x2c3a8f, m: M.satin }, 24, 18); k.torus(0.5, 0.17, { p: [0, 2.05, 0], r: [Math.PI / 2, 0, 0], c: 0x1a2360, m: M.satin }, 8, 12); },
      place: (_i, r) => ({ s: r.range(0, 640), x: r.sign() * r.range(15, 70), y: 0, k: r.range(1.4, 3.6), yaw: r.range(0, 6) }),
      vert: `a.z+=${A}*sin(a.x*.075+uFt*1.3);p.xy=rot(sin(uTime*.8+sd.x*7.)*.3)*p.xy;`,
      frag: 'o.alb*=.8+.5*vn(o.l*3.);o.rough=.35+.3*vn(o.l*9.);',
    });
    // The spoons
    w.props({
      count: 7, loop: 700, fixed: true,
      geo: (k) => { k.at([0, 0, 0], [0.5, 0, 0], 1, (q) => { q.ball(6.5, { s: [0.72, 0.22, 1.05], c: 0xe8edf5, m: M.chrome }, 32, 20); q.tube([[0, 0.4, 6], [0, 2.6, 12], [0, 3.4, 26], [0, 3.2, 54]], 0.8, { c: 0xe8edf5, m: M.chrome }, 30, 12); }); },
      place: (i, r) => ({ s: i * 100 + 40, x: (i % 2 ? 1 : -1) * r.range(24, 40), y: 1, k: r.range(1, 1.8), yaw: r.range(-0.8, 0.8) + (i % 2 ? 1.2 : -1.2) }),
      vert: 'a.z+=sin(uTime*.6+sd.x*6.)*5.+2.;p.yz=rot(sin(uTime*.6+sd.x*6.)*.18)*p.yz;',
    });
    w.weather({ count: 240, size: 0.12, box: [70, 30, 90], vel: [0.3, -0.6, 0], color: 0xffffff, power: 1.1, frag: 'float a=smoothstep(1.,.5,length(q));return vec4(vec3(1.,.95,.85)*a*.8,a*.5);' });
    const paint = 'float h=fract(o.sd.x*3.7);vec3 c=h<.33?vec3(.95,.08,.10):h<.66?vec3(1.,.45,.02):vec3(.52,.12,.72);o.alb=c*(.65+.55*vn(o.l*9.));o.rough=.7;';
    w.skin('block', { geo: (k) => k.torus(0.95, 0.44, { p: [0, 0.75, 0], r: [1.2, 0, 0], m: M.matte }, 14, 28), frag: paint, vert: 'p.y-=.75;p.xz=rot(uTime*.8+b.y*6.)*p.xz;p.y+=.75+.15*sin(uTime*2.+b.y*8.);' });
    w.skin('roller', { geo: (k) => k.torus(1.15, 0.5, { p: [0, 1.6, 0], r: [0, Math.PI / 2, 0], m: M.matte }, 14, 30), frag: paint, vert: 'p.y-=1.6;p.yz=rot(-uTime*9.)*p.yz;n.yz=rot(-uTime*9.)*n.yz;p.y+=1.6;' });
    w.skin('tower', { geo: (k) => { k.at([0, 7.6, 0], [0, 0, Math.PI], 1, (q) => { q.cyl(0.24, 0.3, 6.4, { p: [0, 3.4, 0], c: 0xe8edf5, m: M.chrome }, 12); q.ball(1.05, { p: [0, 7, 0], s: [1, 1.2, 0.4], c: 0xe8edf5, m: M.chrome }, 20, 14); }); k.torus(1, 0.09, { p: [0, 0.4, 0], r: [Math.PI / 2, 0, 0], c: 0xff1f3d, m: M.glow(1.5) }, 6, 28); } });
    w.skin('bar', { geo: (k, hw) => { k.capsule(0.46, hw * 2 - 1, { p: [0, 0.4, 0], r: [0, 0, Math.PI / 2], c: 0xffe27a, m: M.satin }, 6, 16); for (let x = -hw + 1; x < hw; x += 1.6) k.cyl(0.47, 0.47, 0.16, { p: [x, 0.4, 0], r: [0, 0, Math.PI / 2], c: 0xff1f3d, m: M.glow(0.8) }, 16); } });
    w.skin('mote', { geo: (k) => k.ext(star(5, 0.42, 0.19), 0.16, 0.04, { c: 0xffffff, m: M.glow(0.8) }), vert: 'p.xz=rot(uTime*3.+b.y*6.)*p.xz;p.y+=.2*sin(uTime*4.+a.x*.3);', frag: 'vec3 c=pal(o.sd.x);o.alb=c;o.emi=c*.9+.1;' });
  },
});
