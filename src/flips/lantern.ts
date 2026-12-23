import { M } from '../render/kit';
import { defineFlip } from './types';

/** Where the dragon is across the road, `s` metres along, `t` seconds in. The same line in both languages. */
const weave = (s: number, t: number): number => Math.sin(s * 0.017 - t * 0.75) * 4.6 + Math.sin(s * 0.041 - t * 1.3) * 1.3;
const WEAVE = 'float weave(float s,float t){return sin(s*.017-t*.75)*4.6+sin(s*.041-t*1.3)*1.3;}';

export default defineFlip({
  id: 'lantern',
  name: 'The Year Turns Over',
  tagline: 'everybody is on the bridge. nobody is on the clock',
  twist: 'Follow the dragon. Under its belly the road burns gold: points pour in and your boost fills up.',
  order: 8.5,
  car: 'gramophone',
  palette: { sunDir: [-0.2, 0.5, -0.8], sun: 0xffb070, sunPower: 0.8, ambient: 1.05, fog: 0x2a0a1e, fogTint: 0.35, fogFar: 330, hazard: 0x2affc0, edge: 0xff4a2a, accent: 0xffc83a, road: 0x1a0c14 },
  look: { exposure: 0.88, shadows: 0x5a1a7a, highlights: 0xffd9a0, tint: 0.3, bloom: 0.82, contrast: 1.15, saturation: 1.16, rays: 0.3 },
  skyLib: `vec3 fw(vec2 q,float sd,float t){ // one firework: rises, opens, falls
    float k=fract(t);float n=floor(t);vec2 c=vec2((h11(n+sd)-.5)*2.6,.34+.34*h11(n*1.7+sd));vec3 col=pal(h11(n*3.1+sd));float up=sat(k/.28);vec3 o=vec3(0.);if(k<.28){vec2 h=vec2(c.x,mix(-.1,c.y,1.-pow(1.-up,2.)));o+=vec3(1.,.8,.5)*smoothstep(.010,.0,length((q-h)*vec2(1.,.35)))*1.5;}
    else{float e=(k-.28)/.72;float R=(.10+.16*h11(n+sd+5.))*(1.-pow(1.-e,3.));vec2 w=q-c;w.y+=e*e*.10;float r=length(w),a=atan(w.y,w.x);float N=22.;float i=floor(a/TAU*N+.5);float da=abs(a-i*TAU/N)*r;float hd=smoothstep(.0075,.0,length(vec2(r-R*(.75+.35*h11(i+n)),da)));float tl=smoothstep(.0035,.0,da)*smoothstep(R,R*.4,r)*step(r,R)*.35;float fl=.6+.4*sin(t*160.+i*7.);o+=col*(hd*3.2*fl+tl)*(1.-e)+col*exp(-r*9.)*.16*(1.-e)*(1.-e);}return o;}`,
  sky: `float y=d.y,a=atan(d.x,-d.z);vec3 c=mix(vec3(.30,.07,.10),vec3(.05,.015,.09),smoothstep(-.02,.4,y));c=mix(c,vec3(.010,.005,.03),smoothstep(.35,1.,y));c+=stars(d,85.,.05)*smoothstep(.2,.6,y);float cl=fbm(vec2(a*3.,y*9.-uTime*.02));vec2 q=vec2(a,y);vec3 f=vec3(0.);for(int i=0;i<5;i++)f+=fw(q,float(i)*7.3,uTime*(.30+.03*float(i))+float(i)*.41)*(1.-uCalm*.6);c+=f;c+=(vec3(.4,.13,.14)+f*.4)*smoothstep(.5,.85,cl)*smoothstep(.55,.05,y)*.5;return c;`,
  road: {
    halfWidth: 9, edge: 'rail', thickness: 0.7,
    shape: { yaw: 0.7, yawLen: 480, pitch: 0.24, pitchLen: 280, bank: 0.7 },
    lib: WEAVE,
    surface: `vec2 p=o.r.xz;float pl=floor(p.y/.9);float f=fract(p.y/.9);float g=fbm(vec2(p.x*1.4+h11(pl)*9.,p.y*7.));o.alb=mix(vec3(.17,.045,.05),vec3(.27,.08,.07),h11(pl+3.))*(.6+.6*g);o.alb*=smoothstep(.0,.05,f)*.7+.3;o.rough=.16+.2*g;
      // Where the dragon passes
      float w=weave(p.y,uFt);float dx=abs(p.x-w);float ah=p.y-uCar.z;float on=smoothstep(2.9,1.6,dx)*smoothstep(190.,60.,ah);float sc=smoothstep(.10,.0,abs(length(fract(vec2(p.x-w,p.y)*.8+vec2(0.,uTime*1.4))-vec2(.5,.2))-.42));o.emi=vec3(1.,.60,.12)*on*(.28+.9*sc)*(.8+.4*uBeat.x);o.emi+=vec3(1.,.75,.3)*smoothstep(.12,.0,abs(dx-2.3))*smoothstep(190.,60.,ah)*1.2;`,
  },
  music: { bpm: 118, root: 45, scale: 'pentatonic', pad: 'reed', bass: 'pluck', lead: 'pluck', arp: 'bell', drums: 'taiko', density: 0.65, reverb: 0.45, chords: [0, 3, 4, 2] },
  spawn: { weights: { single: 2, pair: 2, gate: 1.6, slalom: 2, hurdle: 2, motes: 2.6, ramp: 2, movers: 1.6, pads: 1 } },
  captions: ['Three, two, one. Three, two, one. It keeps not being next year.', 'Its other end is in the next street.', 'You slept through this one. Everybody kept your place.', 'Do not let go of the string. Oh.'],
  tick(g, dt) {
    const m = g.flip.mem;
    const c = g.car;
    const near = Math.abs(c.x - weave(c.s, g.flip.t)) < 2.3;
    m['under'] = near ? Math.min(1, (m['under'] ?? 0) + dt * 3) : Math.max(0, (m['under'] ?? 0) - dt * 3);
    if (!near) return;
    g.score += dt * 220 * g.multiplier;
    c.boost = Math.min(1, c.boost + dt * 0.16);
    g.heat(dt * 0.05);
  },
  update(w) {
    w.mem.x = w.sim?.flip.mem['under'] ?? 0;
  },
  build(w) {
    // The dragon: ninety scales of the same beast, each knows only its number
    const N = 92;
    const body = `float i=a.z;float gap=2.05;float s0=uCar.z+118.-i*gap;float k=s0-uCar.z;a.x=s0;a.y=weave(s0,uFt);a.z=5.2+1.1*sin(s0*.045-uFt*1.5)+smoothstep(26.,0.,abs(k))*1.6;float sl=(weave(s0+1.,uFt)-weave(s0-1.,uFt))*.5;p.xz=rot(sl)*p.xz;n.xz=rot(sl)*n.xz;float th=smoothstep(0.,6.,i)*smoothstep(${N}.,${N - 26}.,i)*.55+.45;`;
    w.props({
      count: N, loop: 420, behind: 100, fixed: true, steady: true, lib: WEAVE,
      geo: (k) => { k.cyl(1.25, 1.35, 2.4, { r: [Math.PI / 2, 0, 0], c: 0xd8241c, m: [0.1, 0.35, 0, 0.05] }, 18, 2); k.box(1.5, 0.24, 2.4, { p: [0, -1.2, 0], c: 0xffd27a, m: M.glow(0.7) }); k.cone(0.5, 1.5, { p: [0, 1.7, 0.2], r: [0.5, 0, 0], s: [0.3, 1, 1], c: 0xffc83a, m: M.gold }, 6); for (const s of [-1, 1]) k.box(0.1, 0.7, 2.2, { p: [s * 1.32, 0.35, 0], r: [0, 0, s * -0.3], c: 0xffc83a, m: M.glow(0.8) }); },
      place: (i) => ({ s: i * 4, x: 0, y: i }),
      vert: `${body}p.xy*=th;`, frag: 'if(o.alb.r>.5&&o.alb.g<.3){float an=atan(o.l.y,o.l.x);vec2 q=vec2(an*3.2,o.l.z*2.2);q.x+=mod(floor(q.y),2.)*.5;float r=length(fract(q)-vec2(.5,.15));o.alb=mix(o.alb,vec3(1.,.62,.12),smoothstep(.10,.03,abs(r-.5)));o.emi=o.alb*(.20+.25*uBeat.x);}o.fog=.5;',
    });
    w.props({
      count: 1, loop: 420, behind: 100, fixed: true, steady: true, lib: WEAVE,
      geo: (k) => {
        const red = { c: 0xd8241c, m: M.gloss };
        const gold = { c: 0xffc83a, m: M.gold };
        k.loft([{ z: 2, w: 1.2, y0: -1.1, y1: 1.2 }, { z: 0.4, w: 1.9, y0: -1.0, y1: 1.7 }, { z: -1.6, w: 1.6, y0: -0.2, y1: 1.4 }, { z: -3.4, w: 1.25, y0: 0.0, y1: 1.1 }, { z: -4.2, w: 0.9, y0: 0.2, y1: 0.95 }], red, 22, 5);
        k.loft([{ z: 0.6, w: 1.3, y0: -1.5, y1: -0.8 }, { z: -1.6, w: 1.2, y0: -1.6, y1: -0.9 }, { z: -3.6, w: 0.8, y0: -1.2, y1: -0.7 }], red, 16, 4);
        k.loft([{ z: -0.4, w: 0.7, y0: -0.95, y1: -0.7 }, { z: -2.6, w: 0.7, y0: -1.0, y1: -0.75 }, { z: -4.4, w: 0.4, y0: -0.8, y1: -0.6 }], { c: 0xff6a8a, m: M.gloss }, 12, 4);
        for (const s of [-1, 1]) {
          k.ball(0.62, { p: [s * 1.1, 1.6, -0.9], c: 0xfff6e0, m: M.glow(1.4) }, 18, 14); k.ball(0.28, { p: [s * 1.25, 1.65, -1.42], c: 0x14060a, m: M.gloss }, 10, 8); k.torus(0.72, 0.14, { ...gold, p: [s * 1.1, 1.65, -0.85], r: [0, s * 0.3, 0] }, 7, 22);
          k.tube([[s * 0.8, 1.9, 0.6], [s * 1.5, 3.2, 1.6], [s * 1.4, 4.2, 3.0], [s * 2.2, 4.8, 3.6]], 0.2, gold, 20, 8);
          k.tube([[s * 0.8, 0.7, -4.0], [s * 2.2, 0.9, -4.2], [s * 3.4, 0.2, -2.6], [s * 4.6, 0.8, -0.8]], 0.09, gold, 24, 6);
          for (let i = 0; i < 5; i++) { k.cone(0.13, 0.5, { p: [s * (0.95 - i * 0.02), -0.05, -3.7 + i * 0.6], r: [Math.PI, 0, 0], c: 0xfff6e0, m: M.gloss }, 7); k.cone(0.7, 2.6, { p: [s * (1.7 + i * 0.1), 0.9 - i * 0.55, 1.6 + i * 0.1], r: [1.5, 0, s * -0.7 - i * 0.12 * s], s: [0.3, 1, 1], c: i % 2 ? 0xffc83a : 0xff7a2a, m: M.glow(0.6) }, 7); }
          k.ball(0.24, { p: [s * 0.42, 1.02, -4.05], c: 0x14060a }, 8, 6);
        }
      },
      place: () => ({ s: 0, x: 0, y: -2.2 }),
      vert: `${body}p*=1.25;if(position.y<-.55)p.y-=.45+.35*sin(uTime*3.);p.y+=.5;p.xy=rot(sin(uTime*1.6)*.16)*p.xy;`, frag: 'o.emi+=o.alb*.12;o.fog=.4;',
    });
    // Paper lanterns going up for good
    w.props({
      count: 320, loop: 520,
      geo: (k) => { k.lathe([[0.42, -0.9], [0.8, -0.3], [0.86, 0.3], [0.6, 0.85], [0.001, 1.05]], { c: 0xffffff, m: M.glow(1) }, 16); k.torus(0.42, 0.05, { p: [0, -0.9, 0], r: [Math.PI / 2, 0, 0], c: 0x3a1408, m: M.matte }, 5, 16); },
      place: (_i, r) => ({ s: r.range(0, 520), x: r.sign() * r.range(10, 100), y: r.range(-6, 60), k: 0.6 + Math.pow(r.next(), 2) * 1.8 }),
      vert: 'a.z=mod(a.z+uTime*(1.+1.6*sd.x),66.)-8.;a.y+=sin(uTime*.5+sd.y*9.)*2.;p.xy=rot(sin(uTime*.8+sd.z*9.)*.16)*p.xy;', frag: 'if(vM.z>.5){vec3 c=mix(vec3(1.,.36,.10),vec3(1.,.66,.25),o.sd.y);float fl=.85+.15*sin(uTime*7.+o.sd.x*40.);o.alb=c*.3;o.emi=c*(.5+1.9*smoothstep(.9,-.9,o.l.y))*fl;float rib=smoothstep(.03,.0,abs(fract(atan(o.l.z,o.l.x)*1.273)-.5)-.0);o.emi*=1.-.35*rib;}o.fog=.6;',
    });
    // Roofs and lit windows along the water
    w.props({
      count: 90, loop: 560,
      geo: (k) => { for (let i = 0; i < 3; i++) { const s = 1 - i * 0.22; k.box(9 * s, 5, 8 * s, { p: [0, 2.5 + i * 6, 0], c: 0x3a1820, m: M.matte }); k.ext([[-6.4 * s, 0.2], [-4.6 * s, 0.9], [0, 2.3], [4.6 * s, 0.9], [6.4 * s, 0.2], [6.2 * s, 0], [-6.2 * s, 0]], 9.6 * s, 0.1, { p: [0, 5 + i * 6, 0], c: 0x14202a, m: M.gloss }); } k.cyl(0.1, 0.2, 3.4, { p: [0, 20.4, 0], c: 0xffc83a, m: M.gold }, 8); },
      place: (_i, r) => ({ s: r.range(0, 560), x: r.sign() * r.range(24, 95), y: r.range(-12, -9), k: r.range(0.7, 1.7), yaw: r.pick([0, 0, 0.3, -0.3]) }),
      frag: 'if(o.alb.r>.02&&abs(o.n.y)<.5&&o.alb.b<.02+o.alb.r){vec2 q=vec2(abs(o.n.x)>.5?o.l.z:o.l.x,mod(o.l.y,6.));vec2 g=vec2(q.x/1.5,q.y/2.2);vec2 f=abs(fract(g)-.5);float w=step(f.x,.34)*step(f.y,.34)*step(q.y,4.6);float on=step(.35,h21(floor(g)+floor(o.l.y/6.)*7.+floor(o.sd.x*50.)));float mu=smoothstep(.03,.0,min(abs(fract(g.x*3.)-.5),abs(fract(g.y*3.)-.5)));o.emi=vec3(1.,.55,.2)*w*on*(1.-.8*mu)*1.5;}',
    });
    w.terrain({ width: 260, columns: 60, sink: -9, height: 'return -10.+.25*sin(p.x*.5+uTime)*sin(p.y*.35-uTime*.8);', surface: 'vec2 p=o.r.xz;o.alb=vec3(.02,.015,.035);o.rough=.06;o.n=normalize(vec3((vn(p*1.3+uTime*.5)-.5)*.5,1.,(vn(p*1.3+7.-uTime*.4)-.5)*.5));vec2 g=floor(p/5.);vec2 f=fract(p/5.)-.5-(h22(g)-.5)*.5;float on=step(.76,h21(g));o.emi=vec3(1.,.5,.15)*on*(smoothstep(.10,.03,length(f))*2.4+exp(-length(f*vec2(1.,.4))*7.)*.4);' });
    w.weather({ count: 260, size: 0.055, box: [70, 40, 90], vel: [0.5, 2.2, 0], color: 0xffa040, power: 2.2 });
    w.weather({ count: 160, size: 0.14, box: [60, 30, 90], vel: [0.9, -1.1, 0], color: 0xffffff, power: 1, frag: 'vec2 p=rot(r.w*6.+uTime*(1.+r.x*3.))*q;p.x/=max(abs(cos(uTime*3.+r.y*20.)),.15);float a=smoothstep(.04,-.04,max(abs(p.x)-.35,abs(p.y)-.6));return vec4(mix(vec3(1.,.72,.2),vec3(.95,.12,.10),step(.5,r.z))*a*.9,a*.9);' });
    w.skin('block', { geo: (k) => { k.cyl(1.25, 1.25, 1.7, { p: [0, 1.35, 0], r: [Math.PI / 2, 0, 0], c: 0xb8201a, m: M.gloss }, 28); for (const z of [-0.86, 0.86]) { k.disc(1.12, { p: [0, 1.35, z * 1.01], r: [0, z < 0 ? Math.PI : 0, 0], c: 0xf2e2c0, m: M.satin }, 28); k.torus(1.2, 0.12, { p: [0, 1.35, z], c: 0x2affc0, m: M.glow(1.4) }, 7, 32); } for (const s of [-1, 1]) k.box(0.2, 1.4, 2, { p: [s * 0.95, 0.5, 0], r: [0, 0, s * 0.5], c: 0x3a1410, m: M.gloss }); }, vert: 'p*=1.+.05*uBeat.x;' });
    w.skin('tower', { geo: (k) => { k.cyl(0.2, 0.26, 7, { p: [0, 3.5, 0], c: 0x3a1410, m: M.gloss }, 10); for (const y of [2.2, 4.2, 6.2]) { k.ball(0.85, { p: [0, y, 0], s: [1, 0.86, 1], c: 0xff3a24, m: M.glow(0.9) }, 20, 14); k.cyl(0.4, 0.4, 0.16, { p: [0, y + 0.74, 0], c: 0x2affc0, m: M.glow(1.4) }, 14); k.cyl(0.05, 0.12, 0.5, { p: [0, y - 0.95, 0], c: 0xffc83a, m: M.gold }, 6); } }, vert: 'p.x+=sin(uTime*1.7+b.y*9.)*.02*p.y;' });
    w.skin('mover', { geo: (k) => { k.ball(1.2, { p: [0, 1.5, 0], c: 0xffc83a, m: M.glow(0.7) }, 22, 16); for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2; k.cone(0.34, 1.1, { p: [Math.cos(a) * 1.35, 1.5 + Math.sin(a) * 1.35, 0], r: [0, 0, a - Math.PI / 2], c: 0x2affc0, m: M.glow(1.1) }, 6); } for (const s of [-1, 1]) k.ball(0.24, { p: [s * 0.45, 1.75, 1.0], c: 0x14060a, m: M.gloss }, 10, 8); }, vert: 'p.y-=1.5;if(length(p.xy)>1.25)p.xy=rot(uTime*2.)*p.xy;p.y+=1.5;' });
    w.skin('bar', { geo: (k, hw) => { k.tube([[-hw, 0.95, 0], [-hw / 2, 0.62, 0], [0, 0.85, 0], [hw / 2, 0.62, 0], [hw, 0.95, 0]], 0.05, { c: 0xffc83a, m: M.gold }, 40, 6); for (let i = 0; i < 15; i++) { const x = -hw + 0.6 + i * ((hw * 2 - 1.2) / 14); k.capsule(0.13, 0.42, { p: [x, 0.5, 0], r: [0, 0, (i % 2 ? 1 : -1) * 0.5], c: i % 2 ? 0xd8241c : 0x2affc0, m: M.glow(1.2) }, 4, 8); } for (const s of [-1, 1]) k.cyl(0.12, 0.16, 1.2, { p: [s * hw, 0.6, 0], c: 0x3a1410, m: M.gloss }, 8); } });
  },
});
