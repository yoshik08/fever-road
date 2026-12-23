import { M, star } from '../render/kit';
import { defineFlip } from './types';

const A = 0.75;
/** Something dark and big close by, in front of white milk, is a flash. Calm mode moves all of it away from the road. */
const AWAY = 'a.y+=sign(a.y)*uCalm*(9.+a.w*2.5);p*=1.-.25*uCalm;';

export default defineFlip({
  id: 'cereal',
  name: 'Breakfast at Terminal Velocity',
  tagline: 'part of a balanced nightmare',
  twist: 'You are three centimetres long. The milk has swell: take off from the crests and beware of the spoon.',
  order: 5,
  car: 'duck',
  palette: { sunDir: [-0.5, 0.62, -0.6], sun: 0xfff0d8, sunPower: 1.2, ambient: 0.95, fog: 0x86d8e6, fogTint: 0.4, fogFar: 430, hazard: 0xff1f3d, edge: 0x1470ff, accent: 0xff8a1f, road: 0xf6f1ea },
  look: { exposure: 0.58, shadows: 0x5a6ae0, highlights: 0xfff4e2, tint: 0.16, bloom: 0.34, saturation: 1.28, contrast: 1.12, vignette: 0.3, rays: 0.45 },
  sky: `float y=d.y,a=atan(d.x,-d.z);
    // A kitchen the size of weather. Tiles first, mint and cream, with light sliding over them
    vec2 t=vec2(a*7.,y*8.);vec2 id=floor(t);vec2 f=fract(t);float chk=mod(id.x+id.y,2.);vec3 c=mix(vec3(.16,.62,.66),vec3(.74,.90,.84),chk);c*=.88+.16*h21(id);float gr=min(min(f.x,1.-f.x),min(f.y,1.-f.y));c=mix(vec3(.92,.96,.94),c,smoothstep(.02,.05,gr));c+=vec3(.25)*smoothstep(.20,.05,length(f-vec2(.25,.78)))*.6;
    c=mix(c,vec3(.96,.90,.78),smoothstep(.86,.88,y));c=mix(c,vec3(.95,.45,.22),smoothstep(.012,.0,abs(y-.87)-.012));
    vec2 w=vec2(a+.50,y-.40);float win=box2(w,vec2(.42,.29));float fr=min(abs(w.x),abs(w.y-.02));
    if(win<.012){vec3 day=mix(vec3(1.9,1.15,.55),vec3(.45,.78,1.35),smoothstep(-.2,.25,w.y));day=mix(day,vec3(1.7),smoothstep(.55,.75,fbm(w*5.+uTime*.02))*.7);day+=vec3(2.,1.3,.5)*exp(-length(w-vec2(-.08,-.06))*9.);
    c=mix(c,day,smoothstep(.012,-.012,win)*smoothstep(.012,.022,fr));}c=mix(c,vec3(.98,.95,.88),smoothstep(.05,.03,abs(win-.025)));
    // Gingham, red
    float side=sign(w.x);vec2 cq=w-vec2(side*(.50+.03*sin(y*9.+uTime*.6)),.04);float cu=smoothstep(.004,-.004,box2(cq,vec2(.11,.40)));vec2 g=step(.5,fract(vec2(a*34.,y*34.)));c=mix(c,mix(vec3(1.,.96,.92),vec3(.92,.10,.12),(g.x+g.y)*.5)*(.78+.26*sin(a*70.)),cu);
    // A shelf, and what stands on it
    float sh=smoothstep(.004,.0,abs(y-.30)-.012)*step(.22,a);c=mix(c,vec3(.72,.42,.22),sh);vec2 j=vec2(fract((a-.2)*4.2)-.5,(y-.312)*4.2);float ji=floor((a-.2)*4.2);float jar=box2(j-vec2(0.,.34),vec2(.24,.30))-.05;c=mix(c,pal(h11(ji+3.))*.55+.35,smoothstep(.01,-.01,jar)*step(.24,a)*step(a,2.6));c=mix(c,vec3(.95,.92,.85),smoothstep(.01,-.01,box2(j-vec2(0.,.74),vec2(.27,.05)))*step(.24,a)*step(a,2.6));return c;`,
  road: {
    halfWidth: 8.5, edge: 'soft',
    shape: { yaw: 0.8, yawLen: 480, pitch: 0, pitchLen: 300, bank: 0 },
    height: {
      js: (x, s, t) => A * Math.sin(s * 0.075 + t * 1.3) + 0.4 * Math.sin(s * 0.031 - t * 0.8 + x * 0.06) - 0.25,
      glsl: `return ${A}*sin(p.y*.075+uFt*1.3)+.4*sin(p.y*.031-uFt*.8+p.x*.06)-.25;`,
    },
    surface: `vec2 p=o.r.xz;float n=fbm(p*.22+uTime*.12);o.alb=mix(vec3(.42,.52,.88),vec3(.95,.94,.95),smoothstep(-1.2,.5,o.r.y))*(.90+.10*n);o.rough=.09;o.n=normalize(vec3((vn(p*.8+uTime*.7)-.5)*.20,1.,(vn(p*.8-uTime*.6+9.)-.5)*.20));
      // Colour coming off the loops, pulled into ribbons
      float wv=fbm(p*vec2(.09,.05)+uTime*.03)*6.;float rb=sin(p.x*.55+wv*2.2);float on=smoothstep(.34,.56,fbm(p*vec2(.07,.022)+4.));o.alb=mix(o.alb,mix(vec3(1.,.42,.62),vec3(1.,.80,.25),smoothstep(-.6,.6,sin(wv*1.7))),smoothstep(.25,.85,rb)*on*.75);o.alb=mix(o.alb,vec3(.40,.72,1.),smoothstep(.35,.9,-rb)*on*.65);
      float w=abs(p.x)-(uHw-1.);o.alb=mix(o.alb,vec3(.03,.14,.72),smoothstep(.55,.40,abs(w)));o.emi+=vec3(.02,.16,.70)*smoothstep(.35,.0,abs(w))*.45;o.edge=.35;
      vec2 q=vec2(abs(p.x-uCar.x)-(uCar.z-p.y)*.32,p.y-uCar.z);float wake=smoothstep(.55,.0,abs(q.x))*step(q.y,0.)*exp(q.y*.09);o.n.x+=wake*.8;o.alb=mix(o.alb,vec3(1.15),wake*.7);`,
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
      surface: `vec2 p=o.r.xz;float a=abs(p.x);float rim=smoothstep(118.,134.,a);float n=0.;if(rim<1.)n=fbm(p*.1+uTime*.08);
        o.alb=mix(vec3(.80,.86,.98)*(.86+.18*n),vec3(.88,.91,.98),rim);o.rough=mix(.10,.05,rim);
        if(rim<1.){float wv=fbm(p*vec2(.05,.03)+uTime*.02)*6.;float rb=sin(p.x*.16+wv*2.);float on=smoothstep(.36,.58,fbm(p*.018+4.));o.alb=mix(o.alb,vec3(1.,.55,.72),smoothstep(.3,.9,rb)*on*.6*(1.-rim));o.alb=mix(o.alb,vec3(.55,.80,1.),smoothstep(.3,.9,-rb)*on*.55*(1.-rim));}
        // Blue and white china
        if(rim>0.){vec2 q=vec2(fract(p.y/34.)-.5,(a-196.)/34.);float r=length(q),an=atan(q.y,q.x);float fl=smoothstep(.02,.0,r-.24-.09*cos(an*6.))*step(.09,r);float vine=smoothstep(.05,.02,abs((a-164.)/34.-.16*sin(p.y*.37)));float dot_=smoothstep(.02,.0,length(vec2(fract(p.y/8.5)-.5,(a-146.)/8.5))-.24);float band=smoothstep(.06,.03,abs(abs((a-196.)/34.)-.62));
        o.alb=mix(o.alb,vec3(.05,.20,.70),rim*max(max(fl,vine),max(dot_,band)));}o.emi+=vec3(.4,.6,1.)*smoothstep(4.,.0,abs(a-126.))*.12;`,
    });
    // Drifting loops, big as islands
    w.props({
      count: 230, loop: 620, geo: (k) => loop(k),
      place: (_i, r) => ({ s: r.range(0, 620), x: r.sign() * (12.5 + Math.pow(r.next(), 1.5) * 98), y: 0.2, k: r.range(1.3, 5.2), yaw: r.range(0, 6) }),
      vert: `${AWAY}p*=1.+.10*(vn(position*3.+sd.x*20.)-.5);a.z+=${A}*sin(a.x*.075+uFt*1.3)+.4*sin(a.x*.031-uFt*.8+a.y*.06);p.yz=rot(sin(uTime*.9+sd.y*7.)*.16)*p.yz;p.xy=rot(sin(uTime*.7+sd.z*7.)*.16+step(.86,sd.w)*1.2)*p.xy;`,
      frag: 'float h=o.sd.x*5.;vec3 c=h<1.?vec3(1.,.12,.16):h<2.?vec3(1.,.48,.02):h<3.?vec3(1.,.80,.06):h<4.?vec3(.16,.72,.22):vec3(.48,.16,.86);float g=vn(o.l*14.+o.sd.y*9.);o.alb=c*(.7+.5*g);o.emi=vec3(1.)*smoothstep(.93,.98,vn(o.l*23.))*.35;o.rough=.85;',
    });
    // Blueberries and strawberry halves
    w.props({
      count: 34, loop: 640,
      geo: (k) => { k.ball(1.5, { p: [0, 0.7, 0], c: 0x2c3a8f, m: M.satin }, 24, 18); k.torus(0.5, 0.17, { p: [0, 2.05, 0], r: [Math.PI / 2, 0, 0], c: 0x1a2360, m: M.satin }, 8, 12); },
      place: (_i, r) => ({ s: r.range(0, 640), x: r.sign() * r.range(15, 70), y: 0, k: r.range(1.4, 3.6), yaw: r.range(0, 6) }),
      vert: `${AWAY}a.z+=${A}*sin(a.x*.075+uFt*1.3);p.xy=rot(sin(uTime*.8+sd.x*7.)*.3)*p.xy;`,
      frag: 'o.alb*=.8+.5*vn(o.l*3.);o.rough=.35+.3*vn(o.l*9.);',
    });
    // Strawberries, whole
    w.props({
      count: 40, loop: 600,
      geo: (k) => { k.lathe([[0.01, -1.5], [0.5, -1.15], [1.05, -0.2], [1.12, 0.45], [0.8, 0.92], [0.01, 1.0]], { p: [0, 0.8, 0], r: [0.5, 0, 0.9], c: 0xf0122a, m: M.gloss }, 26); for (let i = 0; i < 6; i++) k.at([-0.72, 1.32, 0.38], [0.5, 0, 0.9], 1, (q) => q.at([0, 0, 0], [0, i * 1.047, 0], 1, (l) => l.ext([[0, 0], [0.34, 0.5], [0, 1.0], [-0.34, 0.5]], 0.05, 0.01, { r: [1.2, 0, 0], c: 0x2fae3a, m: M.satin }))); },
      place: (_i, r) => ({ s: r.range(0, 600), x: r.sign() * r.range(14, 80), y: 0.1, k: r.range(1.3, 3.8), yaw: r.range(0, 6) }),
      vert: `${AWAY}a.z+=${A}*sin(a.x*.075+uFt*1.3);p.xy=rot(sin(uTime*.8+sd.x*7.)*.2)*p.xy;`,
      frag: 'if(vC.r>.5){vec3 q=o.l*3.4;vec3 f=fract(q)-.5;float sd=smoothstep(.20,.12,length(f*vec3(1.6,1.,1.6)));o.alb=mix(o.alb*(.8+.3*vn(o.l*3.)),vec3(1.,.86,.40),sd);o.rough=.22;}',
    });
    // The box it all came out of. He hid the duck in there.
    const box = w.texture(256, 384, (c) => {
      const g = c.createRadialGradient(128, 215, 10, 128, 215, 260);
      g.addColorStop(0, '#ffe14a');
      g.addColorStop(1, '#ff7a1a');
      c.fillStyle = g;
      c.fillRect(0, 0, 256, 384);
      c.fillStyle = 'rgba(255,255,255,.35)';
      for (let i = 0; i < 16; i++) {
        c.beginPath();
        c.moveTo(128, 215);
        c.arc(128, 215, 330, (i / 16) * 6.283, ((i + 0.5) / 16) * 6.283);
        c.fill();
      }
      c.fillStyle = '#d8142c';
      c.fillRect(0, 18, 256, 78);
      c.fillStyle = '#ffffff';
      c.textAlign = 'center';
      c.font = '900 43px "Arial Black", Impact, sans-serif';
      c.fillText('DUCK-Os', 128, 73);
      // The duck, who is not sorry
      c.fillStyle = '#ffc61a';
      c.beginPath();
      c.arc(128, 188, 52, 0, 7);
      c.fill();
      c.beginPath();
      c.ellipse(128, 262, 78, 46, 0, 0, 7);
      c.fill();
      c.fillStyle = '#ff6a10';
      c.beginPath();
      c.ellipse(128, 204, 26, 11, 0, 0, 7);
      c.fill();
      c.fillStyle = '#1a1016';
      for (const x of [108, 148]) {
        c.beginPath();
        c.arc(x, 176, 8, 0, 7);
        c.fill();
      }
      c.fillStyle = '#ffffff';
      c.beginPath();
      c.ellipse(128, 318, 104, 34, 0, 0, Math.PI);
      c.fill();
      c.fillStyle = '#1470ff';
      c.fillRect(24, 312, 208, 8);
      c.fillStyle = '#d8142c';
      c.font = '700 20px "Arial Black", Impact, sans-serif';
      c.fillText('FREE DUCK INSIDE', 128, 374);
    });
    w.props({
      count: 16, loop: 720, fixed: true, lib: 'uniform sampler2D tBox;', uniforms: { tBox: box },
      geo: (k) => { k.rbox(20, 30, 7, 0.3, { p: [0, 12, 0], c: 0xe8641a, m: M.satin }, 1); k.plane(19.4, 29.2, { p: [0, 12, 3.53], c: 0xffffff, m: [0, 0.42, 0.001, 0] }); for (const s of [-1, 1]) k.box(20, 0.2, 4, { p: [0, 28.2, s * 4.6], r: [s * 0.6, 0, 0], c: 0xd8a060, m: M.matte }); },
      place: (i, r) => ({ s: i * 45 + r.range(0, 16), x: (i % 2 ? 1 : -1) * r.range(38, 74), y: -4, k: r.range(0.8, 1.7), yaw: (i % 2 ? -1 : 1) * r.range(0.45, 0.85) }),
      vert: `${AWAY}`+'p.xy=rot(.05*sin(sd.x*9.)+.02*sin(uTime*.7+sd.y*9.))*p.xy;a.z+=sin(uTime*.5+sd.x*6.)*.8;',
      frag: 'if(vM.z>.0005){vec2 q=vec2(o.l.x/19.4,(o.l.y-12.)/29.2)+.5;o.alb=pow(texture2D(tBox,q).rgb,vec3(2.2));o.emi=o.alb*.10;}else if(o.l.y>27.||abs(o.n.y)<.5)o.alb*=.8+.2*step(.5,fract(o.l.y*.25));',
    });
    // Somebody is still pouring
    w.props({
      count: 7, loop: 770, fixed: true,
      geo: (k) => { k.cyl(3.0, 3.8, 70, { p: [0, 34, 0], c: 0xffffff, m: M.gloss }, 26, 24, true); k.torus(4.6, 1.1, { p: [0, 0.4, 0], r: [Math.PI / 2, 0, 0], c: 0xffffff, m: M.gloss }, 12, 34); k.torus(7.4, 0.6, { p: [0, 0.1, 0], r: [Math.PI / 2, 0, 0], c: 0xffffff, m: M.gloss }, 10, 38); },
      place: (i, r) => ({ s: i * 110 + 70, x: (i % 2 ? -1 : 1) * r.range(48, 88), y: -0.4, k: r.range(0.9, 1.5) }),
      vert: 'float up=smoothstep(1.,8.,p.y);p.xz*=1.+.16*sin(p.y*.35+uTime*7.)*up*.6+.10*sin(atan(p.z,p.x)*5.+p.y*.2+uTime*5.);if(p.y<2.)p.y+=.5*sin(atan(p.z,p.x)*7.+uTime*9.);',
      frag: 'float fl=vn(vec2(atan(o.l.z,o.l.x)*5.,o.l.y*.22+uTime*5.));o.alb=mix(vec3(.72,.80,1.),vec3(1.05),fl);o.rough=.08;o.emi=vec3(.10,.12,.16);',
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
