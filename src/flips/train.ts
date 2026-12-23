import { M } from '../render/kit';
import type { Sim } from '../sim/sim';
import { arc, metres, run } from '../sim/spawner';
import { defineFlip } from './types';

/** One carriage plus its coupling. The surface and the scenery use the same length. */
const CAR = 64;
const GAP = 7;

export default defineFlip({
  id: 'train',
  name: 'Train of Thought',
  tagline: 'you got on at the wrong idea',
  twist: 'You are on the roof. Every carriage ends in a gap, at a steady rhythm: hop, hop, hop.',
  order: 30,
  car: 'suitcase',
  palette: { sunDir: [-0.8, 0.16, -0.6], sun: 0xff8a4a, sunPower: 1.9, ambient: 0.85, fog: 0xc85a4a, fogTint: 0.35, fogFar: 460, hazard: 0x1ae0c0, edge: 0xffd27a, accent: 0xffd27a, road: 0x7a2420 },
  look: { exposure: 0.8, shadows: 0x4a3ac0, highlights: 0xffc890, tint: 0.36, bloom: 0.45, saturation: 1.18, rays: 1 },
  sky: `float y=d.y,a=atan(d.x,-d.z);vec3 c=mix(vec3(1.35,.48,.20),vec3(.42,.20,.52),smoothstep(-.02,.34,y));c=mix(c,vec3(.05,.07,.26),smoothstep(.25,.95,y));float s=acos(clamp(dot(d,uSunDir),-1.,1.));c+=vec3(1.7,.7,.25)*smoothstep(.125,.12,s)*1.2+vec3(1.,.35,.12)*exp(-s*3.)*.6;
    for(int i=0;i<4;i++){float f=float(i);float b=.10+f*.085+.02*sin(a*3.+f*4.);if(y-b<-.028||y-b>.048)continue;float w=smoothstep(.028,.0,abs(y-b-.02*fbm(vec2(a*4.+f*9.,f))))*smoothstep(.40,.62,fbm(vec2(a*2.4+f*5.+uTime*.01,f*3.)));c=mix(c,vec3(1.5,.62,.40)-f*.12,w*.75);}
    // Thoughts drifting past, unfinished
    vec2 q=vec2(a*1.6+uTime*.015,(y-.52)*2.4);vec2 id=floor(q);vec2 f=fract(q)-.5;float bb=min(length(f*vec2(1.,1.5))-.20,min(length((f-vec2(.17,.02))*vec2(1.,1.4))-.14,length((f+vec2(.17,-.02))*vec2(1.,1.4))-.14));bb=min(bb,min(length(f+vec2(.12,.26))-.035,length(f+vec2(.17,.34))-.02));float on=step(.45,h11(id.x+3.))*step(abs(id.y),.5);c=mix(c,vec3(1.35,1.05,.95),smoothstep(.015,-.005,bb)*on*.9);float dt=0.;for(int i=-1;i<=1;i++)dt+=smoothstep(.028,.02,length(f-vec2(float(i)*.09,0.)))*step(float(i)+1.,mod(floor(uTime*1.6),4.));c=mix(c,vec3(.25,.10,.25),dt*on);return c;`,
  road: {
    halfWidth: 6.2, edge: 'void', thickness: 0.3,
    shape: { yaw: 0.75, yawLen: 620, pitch: 0.10, pitchLen: 420, bank: 0.3 },
    surface: `vec2 p=o.r.xz;float s=mod(p.y,${CAR.toFixed(1)});float id=floor(p.y/${CAR.toFixed(1)});float x=abs(p.x);vec3 c=mod(id,3.)<.5?vec3(.42,.07,.06):mod(id,3.)<1.5?vec3(.05,.20,.17):vec3(.50,.30,.07);float g=fbm(p*vec2(.8,.25));o.alb=c*(.75+.5*g);o.rough=.42;
      float rib=smoothstep(.10,.0,abs(fract(p.y/4.)-.5)-.42);o.alb=mix(o.alb,c*.45,1.-rib);o.n=normalize(vec3(p.x*.05,1.,(1.-rib)*.5));float ds=step(.82,fract(p.y*.9))*step(.82,fract(p.x*.9+.41));o.alb*=1.-.25*ds;
      float wk=smoothstep(1.6,1.5,x);o.alb=mix(o.alb,vec3(.20,.15,.12)*(.7+.6*step(.12,fract(p.y*1.6))),wk);float hz=step(s,3.2)+step(${(CAR - 3.2 - GAP).toFixed(1)},s);o.alb=mix(o.alb,mix(vec3(.02),vec3(1.,.72,.05),step(.5,fract((p.x+p.y)*.35))),min(hz,1.)*step(.5,fract(.75)));`,
  },
  physics: { gravity: 46, jump: 17 },
  music: { bpm: 132, root: 43, scale: 'dorian', pad: 'reed', bass: 'pluck', lead: 'brass', arp: 'pluck', drums: 'shuffle', density: 0.6, swing: 0.1, reverb: 0.35, chords: [0, 3, 0, 6] },
  spawn: {
    custom: (g: Sim, s: number) => {
      const r = g.flip.rng;
      const m = g.flip.mem;
      // Gaps come first and on schedule, whatever else happens.
      const end = Math.ceil((s + 6) / CAR) * CAR;
      if (m['made'] !== end) {
        m['made'] = end;
        g.hole(end - GAP, end, 0, 0);
        arc(g, end - GAP - 5, r.range(-3, 3), 17, 2.6, 4, 'mote');
      }
      const room = CAR - GAP - 30;
      const at = end - CAR + 18 + r.range(0, 4);
      if (at > s - 2 && at + 10 < end - GAP) {
        const x = r.range(-3.6, 3.6);
        const roll = r.next();
        if (roll < 0.42) g.spawn('block', at + r.range(0, room * 0.4), x);
        else if (roll < 0.6) {
          g.spawn('tower', at + 6, x);
          g.spawn('tower', at + 18, -x);
        } else if (roll < 0.72) run(g, 'pads', at);
        else if (roll < 0.84) g.spawn('mover', at + 12, 0).amp = 3.6;
        else if (r.chance(0.3)) g.spawn('shard', at + 14, x);
      }
      return Math.max(end - s, metres(g, 0.1));
    },
  },
  bans: ['moon'],
  windowAt: (s) => Math.floor(s / CAR) * CAR + 27,
  captions: ['Where was I.', 'The dining carriage is serving yesterday.', 'Tickets, please. No, the other kind.'],
  tick(g) {
    g.flip.force = Math.sin(g.flip.t * 1.7) * 7;
  },
  build(w) {
    w.terrain({
      width: 460, columns: 90, sink: -9.5,
      height: 'float a=abs(p.x);float m=smoothstep(90.,300.,a);float r=floor(fbm(p*.006)*9.)/9.;return -9.5+fbm(p*.03)*3.*smoothstep(10.,40.,a)+m*(r*r*150.-10.);',
      surface: 'vec2 p=o.r.xz;float h=o.r.y;float st=fract(h*.11+.15*fbm(p*.02));o.alb=mix(vec3(.62,.24,.12),vec3(.90,.52,.28),st);o.alb=mix(o.alb,vec3(.80,.50,.28)*(.8+.3*vn(p*2.)),smoothstep(.75,.95,o.u.x));o.rough=.95;float tr=smoothstep(.25,.1,abs(abs(p.x)-1.6));o.alb=mix(o.alb,vec3(.5),tr);',
    });
    // Carriage bodies under the roof, with lit windows
    w.props({
      count: 11, loop: CAR * 11, fixed: true, behind: 80, bendy: true,
      geo: (k) => { k.slab(12.2, 7, CAR - GAP, 2, 2, 24, { p: [0, -3.6, (CAR - GAP) / 2 - CAR + GAP], c: 0xffffff, m: M.gloss }); for (let i = 0; i < 6; i++) for (const s of [-1, 1]) k.cyl(1.2, 1.2, 0.5, { p: [s * 5.2, -7.8, -5 - i * 9.5], r: [0, 0, Math.PI / 2], c: 0x15161c, m: M.metal }, 18); k.cyl(0.4, 0.4, GAP + 2, { p: [0, -6, GAP / 2], r: [Math.PI / 2, 0, 0], c: 0x15161c, m: M.metal }, 8); },
      place: (i) => ({ s: i * CAR, x: 0, y: 0 }),
      frag: `if(o.alb.r>.9){float id=floor(o.r.z/${CAR.toFixed(1)});vec3 c=mod(id,3.)<.5?vec3(.50,.07,.06):mod(id,3.)<1.5?vec3(.05,.25,.20):vec3(.60,.36,.08);vec2 q=vec2(fract(o.r.z/4.6),o.l.y);float w0=step(.18,q.x)*step(q.x,.82)*step(-3.6,q.y)*step(q.y,-1.1)*step(abs(o.n.y),.5);o.alb=mix(c,vec3(.05),w0);o.alb=mix(o.alb,vec3(.95,.75,.3),smoothstep(.12,.05,abs(q.y+4.4)));o.emi=vec3(1.,.66,.26)*w0*(.6+.7*step(.35,h11(floor(o.r.z/4.6))));}`,
    });
    // Telegraph poles keep the beat
    w.props({ count: 32, loop: 640, fixed: true, geo: (k) => { k.cyl(0.22, 0.34, 26, { p: [0, 3, 0], c: 0x4a2a1c, m: M.matte }, 8); for (const y of [12, 14]) { k.box(5, 0.3, 0.3, { p: [0, y, 0], c: 0x4a2a1c, m: M.matte }); for (const x of [-2.2, -1, 1, 2.2]) k.cyl(0.14, 0.18, 0.4, { p: [x, y + 0.35, 0], c: 0x8fe0d8, m: M.glass }, 8); } }, place: (i) => ({ s: Math.floor(i / 2) * 40, x: i % 2 ? 15 : -15, y: 0 }) });
    w.props({ count: 130, loop: 600, geo: (k) => { k.capsule(0.7, 5, { p: [0, 2.6, 0], c: 0x2f6a3a, m: M.matte }, 6, 10); k.tube([[0.5, 2.6, 0], [2, 2.6, 0], [2.2, 4.6, 0]], 0.45, { c: 0x2f6a3a, m: M.matte }, 12, 8); k.tube([[-0.5, 1.6, 0], [-1.8, 1.7, 0], [-1.9, 3.4, 0]], 0.4, { c: 0x2f6a3a, m: M.matte }, 12, 8); k.poly('ico', 0.4, { p: [0, 5.9, 0], c: 0xff5a8a, m: M.glow(0.7) }, 1); }, place: (_i, r) => ({ s: r.range(0, 600), x: r.sign() * r.range(20, 110), y: -9.5, k: r.range(0.7, 1.8), yaw: r.range(0, 6) }) });
    // Smoke with something on its mind
    w.props({ count: 46, loop: 420, blend: 'alpha', geo: (k) => k.ball(2.4, { c: 0xffffff }, 16, 12), place: (_i, r) => ({ s: r.range(0, 420), x: r.range(-7, 7), y: r.range(9, 17), k: r.range(0.7, 2.2) }), vert: 'a.y+=sin(uTime*.4+sd.x*9.)*4.;p+=n*(vn(position+uTime*.7+sd.y*9.)-.5)*1.6;', frag: 'float nv=max(dot(normalize(o.n),o.v),0.);o.alb=vec3(.95,.72,.66);o.rough=1.;o.alpha=smoothstep(.1,.9,nv)*.42;' });
    w.weather({ count: 200, size: 0.07, box: [60, 26, 90], vel: [0, 1.5, 14], color: 0xffa050, power: 2.4, stretch: 4 });
    w.skin('block', { geo: (k) => { k.rbox(2.3, 1.7, 1.7, 0.16, { p: [0, 0.95, 0], c: 0x8a4a22, m: M.satin }, 3); for (const x of [-0.7, 0.7]) k.box(0.22, 1.76, 1.76, { p: [x, 0.95, 0], c: 0x4a2412, m: M.satin }); k.box(0.5, 0.35, 0.1, { p: [0, 1.0, 0.88], c: 0x1ae0c0, m: M.glow(2) }); k.rbox(1.6, 0.8, 1.2, 0.12, { p: [0.15, 2.15, 0], r: [0, 0.3, 0], c: 0x1a8a78, m: M.satin }, 2); } });
    w.skin('tower', { geo: (k) => { k.cyl(0.55, 0.7, 4.4, { p: [0, 2.2, 0], c: 0x2a2024, m: M.metal }, 18); k.lathe([[0.6, 4.4], [1.1, 5.2], [1.1, 5.6], [0.8, 5.7]], { c: 0x1ae0c0, m: M.glow(0.8) }, 22); for (const y of [0.6, 1.8, 3]) k.torus(0.72, 0.08, { p: [0, y, 0], r: [Math.PI / 2, 0, 0], c: 0x1ae0c0, m: M.glow(1.4) }, 6, 22); } });
    w.skin('mover', { geo: (k) => { k.capsule(0.55, 0.9, { p: [0, 1.0, 0], c: 0x26304a, m: M.matte }, 6, 14); k.ball(0.42, { p: [0, 2.1, 0], c: 0xf0c8a0, m: M.matte }, 14, 10); k.cyl(0.46, 0.46, 0.4, { p: [0, 2.5, 0], c: 0x26304a, m: M.matte }, 16); k.cyl(0.62, 0.62, 0.05, { p: [0, 2.32, -0.1], c: 0x111111, m: M.gloss }, 16); k.box(0.34, 0.2, 0.05, { p: [0, 2.52, 0.46], c: 0x1ae0c0, m: M.glow(2) }); k.ball(0.17, { p: [0, 1.2, 0.56], c: 0x1ae0c0, m: M.glow(1.5) }, 8, 6); }, vert: 'p.y+=abs(sin(uTime*7.+b.y*9.))*.18;p.xy=rot(sin(uTime*7.+b.y*9.)*.08)*p.xy;' });
  },
});
