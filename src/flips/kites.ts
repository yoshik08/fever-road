import { M } from '../render/kit';
import { defineFlip } from './types';

const gust = (t: number, seed: number): number => {
  const v = Math.sin(t * 0.62 + (seed % 7)) + 0.45 * Math.sin(t * 1.37 + (seed % 5));
  return Math.sign(v) * Math.max(0, Math.abs(v) - 0.35);
};

export default defineFlip({
  id: 'kites',
  name: 'Wind, With Strings Attached',
  tagline: 'hold on to this for me. just for a second',
  twist: 'The gusts come with the leaves. Lean into them, or jump, hold on, and let them carry you.',
  order: 9.5,
  car: 'paper',
  palette: { sunDir: [0.55, 0.26, -0.8], sun: 0xffd08a, sunPower: 3.4, ambient: 0.8, fog: 0xf0b070, fogTint: 0.35, fogFar: 330, hazard: 0x2a3ad8, edge: 0xfff2d8, accent: 0xff5a2a, road: 0x6a4a38 },
  look: { exposure: 0.8, shadows: 0x7a5ab8, highlights: 0xffe6b0, tint: 0.24, bloom: 0.5, contrast: 1.1, saturation: 1.12, vignette: 0.3, rays: 1.2 },
  sky: `float y=d.y,a=atan(d.x,-d.z);vec3 c=mix(vec3(1.10,.62,.28),vec3(.95,.66,.48),smoothstep(-.02,.12,y));c=mix(c,vec3(.40,.60,.82),smoothstep(.08,.5,y));c=mix(c,vec3(.14,.32,.64),smoothstep(.4,1.,y));float s=acos(clamp(dot(d,uSunDir),-1.,1.));c+=vec3(1.8,1.2,.6)*smoothstep(.07,.06,s)+vec3(1.,.55,.2)*exp(-s*3.)*.7;
    if(y<=.03||y>=.95)return c;float cl=fbm(vec2(a*1.6+uTime*.03,y*5.));if(cl<.36)return c;float c2=fbm(vec2(a*5.+uTime*.05,y*17.));c=mix(c,mix(vec3(.95,.62,.50),vec3(1.35,1.12,.92),smoothstep(.5,.8,c2)),smoothstep(.48,.72,cl+.12*c2)*smoothstep(.03,.14,y)*smoothstep(.95,.35,y)*.85);return c;`,
  road: {
    halfWidth: 8, edge: 'soft', thickness: 0.2,
    shape: { yaw: 0.9, yawLen: 460, pitch: 0.34, pitchLen: 340, bank: 0.8 },
    surface: `vec2 p=o.r.xz;float g=fbm(p*vec2(1.2,.5));float gr=vn(p*18.);float track=smoothstep(1.1,.5,abs(abs(p.x)-2.6));o.alb=mix(vec3(.50,.36,.20),vec3(.30,.20,.12),track)*(.65+.5*g)*(.85+.3*gr);float grass=smoothstep(.35,.62,fbm(p*vec2(.9,.25)+4.)+smoothstep(4.5,8.,abs(p.x))*.4-track*.4);o.alb=mix(o.alb,vec3(.62,.48,.16)*(.6+.7*vn(p*vec2(30.,8.))),grass);
      // Leaves that have already landed
      vec2 q=p*1.25;vec2 id=floor(q);vec2 f=fract(q)-.5-(h22(id)-.5)*.5;f=rot(h21(id)*6.)*f;float lf=smoothstep(.03,.0,length(f*vec2(1.,2.1))-.20)*step(.60,h21(id+3.));o.alb=mix(o.alb,mix(vec3(.75,.20,.05),vec3(.90,.52,.08),h21(id+7.)),lf);o.rough=.95;o.n=normalize(vec3((g-.5)*.6,1.,(gr-.5)*.4));o.edge=.35;`,
  },
  physics: { glide: 0.28, gravity: 32, jump: 16, air: 0.8 },
  music: { bpm: 96, root: 50, scale: 'major', pad: 'reed', bass: 'pluck', lead: 'keys', arp: 'pluck', drums: 'break', density: 0.55, reverb: 0.45, chords: [0, 4, 5, 3] },
  spawn: { weights: { single: 2.4, pair: 2.2, slalom: 2, ramp: 3, motes: 2.6, hurdle: 1.8, movers: 1.4, rollers: 1.2 } },
  captions: ['Run. No, the other way. Run!', 'It is pulling. That is it saying hello.', 'The tail is one of Dad\'s ties.', 'If it goes, wave.'],
  tick(g) {
    const w = gust(g.flip.t, g.flip.plan.seed);
    g.flip.mem['w'] = w;
    g.flip.force += w * (g.car.grounded ? 13 : 24);
  },
  update(w, dt) {
    const v = w.sim?.flip.mem['w'] ?? 0;
    w.mem.x += (v - w.mem.x) * Math.min(1, dt * 4);
    w.mem.y += dt * (3 + Math.abs(w.mem.x) * 9) * Math.sign(w.mem.x || 1);
  },
  build(w) {
    w.terrain({
      width: 420, columns: 96,
      height: 'float a=abs(p.x);float h=fbm(p*.009+3.)*44.-13.;return h*smoothstep(9.,130.,a)-.5+.3*vn(p*.5);',
      surface: `vec2 p=o.r.xz;float wv=sin(p.x*.16+p.y*.05-uTime*2.2*(.5+abs(uMem.x)))*.5+.5;wv*=vn(p*.05+uTime*.12);float bl=vn(p*vec2(7.,2.))*.6+vn(p*vec2(17.,5.))*.4;o.alb=mix(vec3(.46,.30,.09),vec3(.86,.62,.22),bl)*(.62+.5*wv);o.alb=mix(o.alb,vec3(.55,.20,.07),smoothstep(.55,.75,fbm(p*.02+7.))*.6);o.rough=1.;o.emi=o.alb*vec3(1.,.7,.35)*pow(1.-sat(dot(o.n,o.v)),2.)*(.20+.35*wv);`,
    });
    // Tall grass that shows where the wind is
    w.props({
      cast: false, count: 1400, loop: 190, double: true, fixed: false,
      geo: (k) => { for (let i = 0; i < 6; i++) k.at([Math.cos(i * 2.4) * 0.35, 0, Math.sin(i * 2.4) * 0.35], [0, i * 1.1, 0], 1, (q) => q.ext([[-0.045, 0], [0.045, 0], [0.012, 1.5 + (i % 3) * 0.35]], 0.01, 0, { c: 0xd8a84a, m: M.matte })); },
      place: (_i, r) => ({ s: r.range(0, 190), x: r.sign() * (8.2 + Math.pow(r.next(), 1.7) * 26), y: -0.5, k: r.range(0.7, 1.5), yaw: r.range(0, 6) }),
      vert: 'float h=p.y*p.y*.20;p.x+=(uMem.x*.8+sin(uTime*3.+a.x*.3+sd.x*6.)*.25)*h;p.z+=cos(uTime*2.3+a.y*.4+sd.y*6.)*.18*h;u.x=p.y;', frag: 'o.alb=mix(vec3(.34,.20,.06),mix(vec3(.95,.70,.28),vec3(.90,.42,.14),o.sd.x),sat(o.u.x*.55));o.emi=o.alb*.18*o.u.x;',
    });
    // Kites the size of ships
    w.props({
      count: 30, loop: 720, fixed: true, double: true,
      geo: (k) => {
        for (const [sx, y1, i] of [[-1, 6, 0], [1, 6, 1], [-1, -9, 2], [1, -9, 3]] as const) k.ext(sx * y1 > 0 ? [[0, 0], [sx * 5, 0], [0, y1]] : [[0, 0], [0, y1], [sx * 5, 0]], 0.08, 0, { c: [0xff3a2a, 0xffc83a, 0x2a7de1, 0x3ab86a][i] as number, m: M.matte });
        k.cyl(0.1, 0.1, 15, { p: [0, -1.5, 0.1], c: 0x5a3416, m: M.satin }, 6); k.cyl(0.1, 0.1, 10, { p: [0, 0, 0.1], r: [0, 0, Math.PI / 2], c: 0x5a3416, m: M.satin }, 6);
        for (let i = 0; i < 9; i++) for (const s of [-1, 1]) k.ext([[0, 0], [s * 1.2, 0.5], [s * 1.2, -0.5]], 0.06, 0, { p: [0, -10.5 - i * 1.9, 0.02 + (i + 1) * 0.001], c: i % 2 ? 0xfff2d8 : 0xff5a2a, m: M.matte });
        k.slab(0.1, 18, 0.05, 1, 18, 1, { p: [0, -18, 0], c: 0x5a3416, m: M.matte });
      },
      place: (i, r) => ({ s: i * 24 + r.range(0, 12), x: r.sign() * r.range(10, 80), y: r.range(24, 62), k: r.range(0.55, 1.9), yaw: r.range(-0.6, 0.6) }),
      vert: 'float t=uTime*(.8+.4*sd.x)+sd.y*20.;float dn=max(0.,-9.-p.y);p.x+=sin(dn*.55-uTime*4.+sd.z*9.)*dn*.16-uMem.x*dn*.25;p.z+=cos(dn*.4-uTime*3.)*dn*.10;p.yz=rot(.42)*p.yz;p.xy=rot(sin(t)*.28-uMem.x*.35)*p.xy;a.y+=sin(t*.7)*5.+uMem.x*6.;a.z+=cos(t*.9)*3.;', frag: 'o.emi+=o.alb*vec3(1.,.8,.55)*(.28+.25*max(dot(-o.v,uSunDir),0.));o.fog=.6;if(o.sd.x>.5)o.alb=o.alb.brg;',
    });
    // And the lines that hold them, down to somebody very small
    w.props({ count: 30, loop: 720, fixed: true, blend: 'add', double: true, bendy: true, geo: (k) => k.cyl(0.025, 0.025, 60, { p: [0, 30, 0] }, 4, 10, true), place: (_i, r) => ({ s: r.range(0, 720), x: r.sign() * r.range(12, 70), y: -2, yaw: 0 }), vert: 'p.x+=p.y*p.y*.004*(sd.x-.5)+sin(uTime*2.+p.y*.1)*.2;p.z+=p.y*.3;', frag: 'o.alb=vec3(0.);o.metal=0.;o.rough=1.;o.emi=vec3(.5,.40,.28)*.7;' });
    w.props({
      count: 34, loop: 600,
      geo: (k) => { k.tube([[0, -1, 0], [0.3, 4, 0], [-0.2, 8, 0.3], [0.3, 11, 0]], 0.55, { c: 0x5a3826, m: M.matte }, 20, 8); for (let i = 0; i < 12; i++) { const a = i * 2.4; const y = 8 + (i % 5) * 1.5; const r = 3.4 - (i % 5) * 0.4; k.ball(2.1, { p: [Math.cos(a) * r, y, Math.sin(a) * r], s: [1, 0.8, 1], c: 0xe0701a, m: M.matte }, 12, 9); } },
      place: (_i, r) => ({ s: r.range(0, 600), x: r.sign() * r.range(20, 110), y: -1, k: r.range(0.7, 1.9), yaw: r.range(0, 6) }),
      vert: 'float up=step(6.,position.y);p+=n*(vn(position*.9+sd.x*9.)-.4)*1.5*up;p.x+=(uMem.x*.05+sin(uTime*1.3+sd.y*9.)*.012)*p.y*p.y*.12;', frag: 'if(o.l.y>6.&&o.alb.r>.3){o.alb=mix(vec3(.80,.24,.05),vec3(.95,.62,.12),fbm(o.l*.6+o.sd.x*9.))*(.7+.5*vn(o.l*5.));o.emi=o.alb*.18;}',
    });
    // Leaves, blown the way you are about to be
    w.weather({ count: 620, size: 0.17, box: [64, 26, 84], vel: [0, -1.1, 0.6], color: 0xffffff, power: 1, vert: 'p.x=mod(p.x-uCam.x+uMem.y*(.7+.6*r.w)+32.,64.)-32.+uCam.x;p.y+=sin(uTime*2.6+r.x*40.)*.7;', frag: 'vec2 p=rot(r.w*6.+uTime*(1.5+r.x*4.))*q;p.x/=max(abs(cos(uTime*3.+r.y*20.)),.18);float a=smoothstep(.05,-.05,length(p*vec2(1.,2.))-.72+.2*p.x);vec3 c=mix(vec3(.80,.18,.04),vec3(.98,.62,.10),r.y);c*=1.-.4*smoothstep(.05,.0,abs(p.y));return vec4(c*a*.95,a);' });
    w.skin('block', { geo: (k) => { k.cyl(1.4, 1.4, 1.9, { p: [0, 1.4, 0], r: [0, 0, Math.PI / 2], c: 0xd8a84a, m: M.matte }, 26); for (const x of [-0.5, 0.5]) k.torus(1.42, 0.06, { p: [x, 1.4, 0], r: [0, Math.PI / 2, 0], c: 0x2a3ad8, m: M.glow(1.2) }, 6, 30); }, frag: 'if(o.alb.r>.4){float r=length(o.l.yz-vec2(1.4,0.));o.alb*=.6+.6*vn(vec2(r*22.,atan(o.l.y-1.4,o.l.z)*9.))*step(.5,abs(o.n.x))+.5*vn(vec2(atan(o.l.y-1.4,o.l.z)*40.,o.l.x*5.))*step(abs(o.n.x),.5);}' });
    w.skin('tower', { geo: (k) => { k.cyl(0.14, 0.18, 5.6, { p: [0, 2.8, 0], c: 0x5a3826, m: M.matte }, 8); k.cyl(0.11, 0.11, 3.4, { p: [0, 3.9, 0], r: [0, 0, Math.PI / 2], c: 0x5a3826, m: M.matte }, 8); k.lathe([[0.3, 2.2], [0.9, 2.4], [0.72, 4.2], [0.3, 4.4]], { c: 0x2a3ad8, m: M.matte }, 14); for (const s of [-1, 1]) k.capsule(0.34, 0.9, { p: [s * 1.0, 3.9, 0], r: [0, 0, Math.PI / 2], c: 0x2a3ad8, m: M.matte }, 5, 10); k.ball(0.62, { p: [0, 5.1, 0], c: 0xe6c68a, m: M.matte }, 16, 12); for (const s of [-1, 1]) k.ball(0.1, { p: [s * 0.22, 5.2, 0.55], c: 0x14100c, m: M.gloss }, 8, 6); k.cyl(1.05, 1.05, 0.08, { p: [0, 5.5, 0], c: 0x8a4a1a, m: M.matte }, 20); k.cyl(0.5, 0.58, 0.7, { p: [0, 5.85, 0], c: 0x8a4a1a, m: M.matte }, 18); }, vert: 'p.x+=sin(uTime*2.+b.y*9.)*.012*p.y*p.y;' });
    w.skin('bar', { geo: (k, hw) => { for (const y of [0.4, 0.82]) k.cyl(0.11, 0.11, hw * 2, { p: [0, y, 0], r: [0, 0, Math.PI / 2], c: 0x8a5a34, m: M.matte }, 8); for (let x = -hw + 0.3; x <= hw; x += (hw * 2 - 0.6) / 4) k.box(0.26, 1.15, 0.26, { p: [x, 0.56, 0], c: 0x8a5a34, m: M.matte }); for (let i = 0; i < 9; i++) k.ext([[-0.24, 0], [0.24, 0], [0, -0.5]], 0.03, 0, { p: [-hw + 1 + i * ((hw * 2 - 2) / 8), 0.85, 0.16], c: 0x2a3ad8, m: M.glow(1.3) }); } });
    w.skin('mover', { geo: (k) => { k.ext([[0, -1.6], [1.1, 0], [0, 1.1], [-1.1, 0]], 0.1, 0.02, { p: [0, 1.9, 0], c: 0x2a3ad8, m: M.glow(0.7) }); k.box(0.07, 2.7, 0.07, { p: [0, 1.65, 0.1], c: 0xfff2d8 }); k.box(2.2, 0.07, 0.07, { p: [0, 1.9, 0.1], c: 0xfff2d8 }); for (let i = 0; i < 5; i++) k.ball(0.14, { p: [Math.sin(i) * 0.3, 0.2 - i * 0.02 + 0.1, 0.4 + i * 0.4], c: 0xfff2d8, m: M.glow(0.8) }, 6, 5); }, vert: 'p.xy=rot(sin(uTime*4.+b.y*9.)*.3)*p.xy;' });
    w.skin('roller', { geo: (k) => { for (let i = 0; i < 26; i++) { const y = 1 - (i / 25) * 2; const r = Math.sqrt(1 - y * y); k.tube([[Math.cos(i * 2.4) * r * 1.5, 1.6 + y * 1.5, Math.sin(i * 2.4) * r * 1.5], [Math.cos(i * 2.4 + 1) * r * 0.9, 1.6 + y * 0.8, Math.sin(i * 2.4 + 1) * r * 0.9], [Math.cos(i * 2.4 + 2.2) * r * 1.5, 1.6 - y * 1.4, Math.sin(i * 2.4 + 2.2) * r * 1.5]], 0.05, { c: i % 5 ? 0x8a5a2a : 0x2a3ad8, m: i % 5 ? M.matte : M.glow(1.5) }, 8, 4); } }, vert: 'p.y-=1.6;p.yz=rot(-uTime*7.)*p.yz;p.y+=1.6+.2*abs(sin(uTime*5.+b.y*9.));' });
  },
});
