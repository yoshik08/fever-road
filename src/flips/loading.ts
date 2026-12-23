import { damp } from '../core/math';
import { M } from '../render/kit';
import { defineFlip } from './types';

/** Ordered dither, the way pictures were made of too few colours. */
const DITHER = /* glsl */ `
float b2(vec2 a){a=floor(a);return fract(a.x*.5+a.y*a.y*.75);}
float b4(vec2 a){return b2(a*.5)*.25+b2(a);}
float b8(vec2 a){return b4(a*.5)*.25+b2(a);}
/** Whole steps of sharpness: it snaps to the next one, as a picture on a slow line does. */
float grain(float lo,float hi){return exp2(floor(mix(lo,hi,uMem.x)*1.5+.5)/1.5);}
vec3 few(vec3 c,vec2 cell){float n=floor(mix(2.,7.,uMem.x)+.5);return floor(sqrt(max(c,0.))*n+b8(cell)*.98)/n*floor(sqrt(max(c,0.))*n+b8(cell)*.98)/n;}
`;

/** The same spots for the thing and for the box that stands there until the thing has loaded. */
const spots = (_i: number, r: { range(a: number, b: number): number; sign(): number }): { s: number; x: number; y: number; k: number; yaw: number } => ({
  s: r.range(0, 560), x: r.sign() * r.range(14, 74), y: -1.2, k: r.range(0.8, 1.9), yaw: r.range(0, 6),
});

export default defineFlip({
  id: 'loading',
  name: 'Still Loading',
  tagline: 'please wait while the sea arrives',
  twist: 'The world only loads as fast as you drive. Hammer the boost and it comes out sharp. Fully loaded pays by the second.',
  order: 9.2,
  car: 'telly',
  palette: { sunDir: [0.35, 0.45, -0.8], sun: 0xffe6b0, sunPower: 1.25, ambient: 1, fog: 0x8ad0ff, fogTint: 0.4, fogFar: 380, hazard: 0xff1ae0, edge: 0xffffff, accent: 0x3affb0, road: 0x1a2238 },
  look: { exposure: 0.86, shadows: 0x2a4ac0, highlights: 0xfff0c8, tint: 0.14, bloom: 0.35, contrast: 1.08, saturation: 1.25, vignette: 0.25, rays: 0, grain: 0.2, aberration: 0.3 },
  skyLib: `${DITHER}
vec3 view_(vec2 q){float a=q.x,y=q.y; // a holiday, seen from a car
  vec3 c=mix(vec3(1.,.74,.42),vec3(.98,.42,.50),smoothstep(.0,.20,y));c=mix(c,vec3(.34,.42,.92),smoothstep(.14,.55,y));c=mix(c,vec3(.06,.10,.46),smoothstep(.5,1.,y));
  float s=length(vec2(a-.34,y-.20));c=mix(c,vec3(1.5,1.25,.62),smoothstep(.115,.105,s));c+=vec3(1.,.5,.25)*exp(-s*5.)*.45;
  if(y>.10&&y<.85){float cl=fbm(vec2(a*2.2+uTime*.008,y*8.));c=mix(c,vec3(1.1,.95,.95),smoothstep(.52,.70,cl)*smoothstep(.10,.24,y)*smoothstep(.85,.4,y)*.9);}
  if(y<.15)for(int i=0;i<3;i++){float f=float(i);float h=.045+.10*fbm(vec2(a*(2.2+f)+f*7.,f))*(1.-f*.2)-.012*f;c=mix(c,mix(vec3(.40,.38,.76),vec3(.10,.26,.44),f*.5),smoothstep(h+.004,h-.004,y));}
  // The sea, and a boat. It was always a boat.
  float sea=smoothstep(.022,.018,y);c=mix(c,mix(vec3(.10,.42,.72),vec3(1.,.80,.50),smoothstep(.22,.0,abs(a-.34))*(.5+.5*sin(y*900.+uTime*3.))),sea);
  vec2 b=vec2(a+.30-.02*sin(uTime*.12),y-.028-.002*sin(uTime*1.3));float hull=step(abs(b.x),.030-.35*max(-b.y,0.))*step(abs(b.y),.008);float sail=step(0.,b.y-.010)*step(b.y,.062)*step(abs(b.x-.002),(.064-b.y)*.42);c=mix(c,vec3(.62,.12,.14),hull);c=mix(c,vec3(1.1,1.05,.95),sail);return c;}`,
  sky: `vec2 q=vec2(atan(d.x,-d.z),d.y);float R=grain(2.6,7.6);vec2 id=floor(q*R);vec3 c=few(view_((id+.5)/R),id);
    // The bar
    vec2 b=vec2(q.x,q.y-.46);vec2 g=floor(b*90.)/90.;float in_=step(abs(g.x),.36)*step(abs(g.y),.026);float rim=in_*(1.-step(abs(g.x),.345)*step(abs(g.y),.014));float fill=step(abs(g.x),.332)*step(abs(g.y),.0045+.006)*step((g.x+.332)/.664,uMem.x)*step(.22,fract(g.x*22.));
    c=mix(c,vec3(.02,.03,.12),in_);c=mix(c,vec3(1.),rim);c=mix(c,mix(vec3(.25,1.,.62),vec3(1.4,1.3,.6),step(.97,uMem.x)),fill);return c;`,
  road: {
    halfWidth: 8.5, edge: 'rail', thickness: 0.6,
    shape: { yaw: 0.65, yawLen: 440, pitch: 0.2, pitchLen: 320, bank: 0.7 },
    surface: `vec2 p=o.r.xz;o.alb=uRoadCol*(.75+.5*vn(p*vec2(5.,2.)));o.rough=.5;o.emi+=vec3(1.)*line(p.x,.10)*step(fract(p.y/9.),.5)*.75;float ch=step(abs(abs(p.x)-7.7),.4)*step(.5,fract(p.y/2.4));o.alb=mix(o.alb,vec3(.9),ch*.8);`,
  },
  music: { bpm: 132, root: 48, scale: 'major', pad: 'square', bass: 'square', lead: 'square', arp: 'square', drums: 'four', density: 0.7, tone: 9000, reverb: 0.15, chords: [0, 4, 5, 3] },
  spawn: { weights: { single: 3, pair: 3, gate: 2, slalom: 2.2, movers: 1.8, hurdle: 1.8, motes: 2.4, ramp: 1.8, pads: 1.6 } },
  captions: ['Top half first. Then we guess.', 'Is it a boat? It is going to be a boat.', 'Somebody has picked up the phone. Start again.', 'Four minutes remaining. Six minutes remaining. A day remaining.'],
  tick(g, dt) {
    const m = g.flip.mem;
    const c = g.car;
    // Its own pace is a blur; twice that is a photograph.
    const want = Math.min(1, Math.max(0, (c.speed / Math.max(c.cruise, 1) - 0.86) / 0.78));
    m['load'] = damp(m['load'] ?? 0, want, want > (m['load'] ?? 0) ? 1.5 : 0.5, dt);
    if (m['load'] > 0.9) g.score += dt * 260 * g.multiplier;
    const full = m['load'] > 0.93 ? 1 : 0;
    if (full && !m['full']) g.events.push({ type: 'cue', name: 'secret' });
    m['full'] = m['load'] < 0.7 ? 0 : Math.max(full, m['full'] ?? 0);
  },
  update(w) {
    w.mem.x = w.sim?.flip.mem['load'] ?? 0.35;
  },
  build(w) {
    w.terrain({
      width: 300, columns: 80, sink: -0.8, lib: DITHER,
      height: 'float a=abs(p.x);float h=smoothstep(10.,90.,a)*9.*fbm(p*vec2(.022,.016))+smoothstep(90.,290.,a)*30.*fbm(p*.011+4.);float st=mix(3.2,.35,uMem.x);return -1.2+mix(floor(h/st+.5)*st,h,smoothstep(.75,1.,uMem.x));',
      surface: `vec2 p=o.r.xz;float cell=9./grain(1.,6.4);cell=max(cell*1.6,.10);vec2 id=floor(p/cell);vec2 q=(id+.5)*cell;float n=fbm(q*.07),n2=vn(q*.6);vec3 c=mix(vec3(.10,.42,.16),vec3(.52,.66,.20),n);c=mix(c,vec3(.92,.80,.48),smoothstep(.34,.26,fbm(q*.03+2.)));c*=.78+.4*n2;c=mix(c,vec3(1.,.55,.70),step(.965,h21(floor(q/.9)))*uMem.x);o.alb=few(c,id);o.rough=.95;`,
    });
    w.props({
      count: 110, loop: 560, seed: 'things',
      geo: (k) => { k.cyl(0.24, 0.42, 5.4, { p: [0, 2.7, 0], r: [0, 0, 0.06], c: 0x8a5a34, m: M.matte }, 9); for (let i = 0; i < 9; i++) k.at([0.1, 5.5, 0], [0, i * 0.7, 0], 1, (q) => q.tube([[0, 0, 0], [1.3, 0.75, 0], [2.6, 0.3, 0], [3.5, -0.9, 0]], 0.17, { c: i % 2 ? 0x2f9a4a : 0x46b45a, m: M.satin, s: [1, 1, 2.6] }, 9, 6)); for (let i = 0; i < 3; i++) k.ball(0.3, { p: [Math.cos(i * 2) * 0.4, 5.2, Math.sin(i * 2) * 0.4], c: 0x6a3a1a, m: M.satin }, 10, 8); },
      place: spots, vert: 'float on=step(sd.x*.62+.24,uMem.x);p*=on;p.x+=.05*p.y*sin(uTime*1.4+sd.y*9.);',
    });
    // Until it has loaded, this is what stands there
    w.props({
      count: 110, loop: 560, seed: 'things', geo: (k) => k.box(2.6, 5, 2.6, { p: [0, 2.5, 0], c: 0xffffff, m: M.matte }),
      place: spots, vert: 'p*=1.-step(sd.x*.62+.24,uMem.x);', frag: 'vec3 g=floor(o.l/.65+.001);float k=mod(g.x+g.y+g.z,2.);o.alb=mix(vec3(.02),vec3(.95,.0,.85),k);o.emi=vec3(.9,.0,.8)*k*.16;o.rough=1.;',
    });
    // Windows about windows
    w.props({
      count: 18, loop: 760, double: true,
      geo: (k) => { k.rbox(11, 7.4, 0.3, 0.1, { p: [0, 9, 0], c: 0xd8dce8, m: M.satin }, 1); k.box(10.5, 1, 0.34, { p: [0, 12, 0.02], c: 0x2a3ad8, m: M.satin }); k.box(0.7, 0.6, 0.4, { p: [4.8, 12, 0.03], c: 0xff5a4a, m: M.satin }); k.box(9.4, 0.8, 0.36, { p: [0, 8.2, 0.02], c: 0x10142c, m: M.matte }); k.box(3, 0.9, 0.4, { p: [0, 6.4, 0.02], c: 0xb8bed0, m: M.satin }); for (const x of [-4, 4]) k.cyl(0.12, 0.12, 6, { p: [x, 3, -0.1], c: 0x8a90a8, m: M.metal }, 8); },
      place: (i, r) => ({ s: i * 42 + r.range(0, 12), x: (i % 2 ? 1 : -1) * r.range(20, 34), y: -1, k: r.range(0.9, 1.4), yaw: (i % 2 ? -1 : 1) * r.range(0.25, 0.55) }),
      frag: 'if(abs(o.l.y-8.2)<.42&&o.l.z>.1&&abs(o.l.x)<4.5){float t=fract(uMem.x*.7+o.sd.x*.3+.02*sin(uTime+o.sd.y*9.));o.emi=vec3(.2,1.,.55)*step((o.l.x+4.5)/9.,t)*step(.25,fract(o.l.x*1.6))*.9;}',
    });
    w.skin('block', { geo: (k) => k.box(2.5, 2.5, 2.5, { p: [0, 1.25, 0], c: 0xffffff, m: M.matte }), frag: 'vec3 g=floor(o.l/.625+.001);float k=mod(g.x+g.y+g.z,2.);o.alb=mix(vec3(.02),vec3(1.,.0,.86),k);o.emi=vec3(1.,.0,.85)*k*.5;' });
    w.skin('tower', { geo: (k) => k.box(1.6, 8, 1.6, { p: [0, 4, 0], c: 0xffffff, m: M.matte }), frag: 'vec3 g=floor(o.l/.533+.001);float k=mod(g.x+g.y+g.z,2.);o.alb=mix(vec3(.02),vec3(1.,.0,.86),k);o.emi=vec3(1.,.0,.85)*k*.5;' });
    // An hourglass that somebody left running
    w.skin('mover', { geo: (k) => { k.lathe([[0.9, 0], [0.9, 0.2], [0.75, 0.3], [0.12, 1.45], [0.75, 2.6], [0.9, 2.7], [0.9, 2.9]], { p: [0, 0.2, 0], c: 0xff1ae0, m: M.gloss }, 22); }, vert: 'p.y-=1.65;p.xy=rot(floor(uTime*1.2)*1.5708+1.5708*smoothstep(.7,1.,fract(uTime*1.2)))*p.xy;p.y+=1.65;', frag: 'o.emi=uHaz*.35;' });
  },
});
