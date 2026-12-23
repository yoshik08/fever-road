import { M } from '../render/kit';
import { defineFlip } from './types';

export default defineFlip({
  id: 'parlour',
  name: 'The Living Room, Continued',
  tagline: 'shoes off, engine off, sofa on',
  twist: 'Carpet builds static. When your socks crackle, jump: the spark clears the road ahead.',
  order: 12,
  car: 'sofa',
  palette: { sunDir: [0.5, 0.45, -0.7], sun: 0xffc27a, sunPower: 1.25, ambient: 0.7, fog: 0x3a1a1c, fogTint: 0.4, fogFar: 260, hazard: 0x31e8ff, edge: 0xffc060, accent: 0xa8f0ff, road: 0x7a1c22 },
  look: { exposure: 0.8, shadows: 0x4a2a6a, highlights: 0xffd9a0, tint: 0.32, bloom: 0.6, saturation: 1.12, rays: 0.5 },
  sky: `float y=d.y,a=atan(d.x,-d.z);vec3 wall=mix(vec3(.16,.27,.22),vec3(.05,.10,.09),smoothstep(0.,.9,y));
    // Damask wallpaper the size of a mountain range
    vec2 q=vec2(a*3.4,y*3.6);q.x+=step(1.,mod(q.y,2.))*.5;vec2 f=fract(q)-.5;float an=atan(f.y,f.x),r=length(f);float pt=smoothstep(.03,.0,r-.30-.10*cos(an*4.)-.05*cos(an*8.));pt-=smoothstep(.03,.0,r-.12-.05*cos(an*6.));wall=mix(wall,wall*1.9+vec3(.05,.04,.0),pt*.75);
    // A window with a sunset stuck to it
    vec2 w=vec2(a-.55,y-.42);float wi=box2(w,vec2(.30,.26));float bars=min(abs(w.x),abs(w.y+.02));vec3 sun=mix(vec3(2.,.75,.25),vec3(.45,.25,.8),smoothstep(-.2,.26,w.y));wall=mix(wall,sun,smoothstep(.01,.0,wi)*smoothstep(.01,.018,bars));wall=mix(wall,vec3(.55,.33,.18),smoothstep(.035,.03,abs(wi-.02)));
    // Portraits that disapprove
    vec2 p=vec2(fract(a*.8+.1)-.5,y-.45);float fr=box2(p*vec2(1.25,1.),vec2(.15,.2));if(abs(a-.55)>.55){wall=mix(wall,vec3(.65,.42,.12),smoothstep(.03,.025,abs(fr-.015)));float face=smoothstep(.01,.0,length(p*vec2(1.25,1.)-vec2(0.,.02))-.075);wall=mix(wall,mix(vec3(.07,.05,.04),vec3(.55,.38,.26),face),smoothstep(.005,.0,fr));for(int i=-1;i<=1;i+=2)wall=mix(wall,vec3(1.,.95,.8),smoothstep(.012,.006,length(p*vec2(1.25,1.)-vec2(float(i)*.027,.035)))*smoothstep(.005,.0,fr));}
    float sk=smoothstep(.03,.02,abs(y-.02)-.04);return mix(wall,vec3(.30,.16,.09),sk);`,
  road: {
    halfWidth: 8.5, edge: 'soft', thickness: 0.3,
    shape: { yaw: 0.8, yawLen: 480, pitch: 0.16, pitchLen: 260, bank: 0.6 },
    surface: `vec2 p=o.r.xz;float pile=vn(p*vec2(16.,16.))*.6+vn(p*vec2(48.,48.))*.4;vec2 q=vec2(abs(p.x),abs(mod(p.y,24.)-12.));
      float dm=q.x/6.+q.y/9.;float r1=smoothstep(.04,.0,abs(dm-.95)-.06),r2=smoothstep(.04,.0,abs(dm-.55)-.05);vec3 c=mix(uRoadCol,vec3(.06,.10,.24),step(dm,.85));c=mix(c,vec3(.85,.62,.30),r1);c=mix(c,vec3(.80,.24,.12),r2);
      vec2 g=fract(p*.5)-.5;c=mix(c,vec3(.88,.74,.46),smoothstep(.13,.1,abs(g.x)+abs(g.y))*step(.95,dm));float bd=uHw-abs(p.x);c=mix(c,vec3(.88,.72,.42),smoothstep(.05,.0,abs(bd-1.5)-.16));c=mix(c,vec3(.05,.08,.18),step(bd,1.2)*step(.5,fract(p.y*.4)));
      o.alb=c*(.45+.85*pile);o.rough=1.;o.n=normalize(vec3((pile-.5)*.7,1.,(vn(p*17.+5.)-.5)*.7));o.edge=.45;
      float ch=uMem.x;float rr=length(p-uCar.xz);float ar=smoothstep(.72,.95,vn(vec2(atan(p.x-uCar.x,p.y-uCar.z)*6.,rr*1.3-uTime*9.)))*exp(-rr*.32)*ch;o.emi+=vec3(.4,.9,1.4)*ar*2.4;`,
  },
  physics: { grip: 6.5 },
  music: { bpm: 96, root: 46, scale: 'dorian', pad: 'keys', bass: 'pluck', lead: 'brass', arp: 'keys', drums: 'shuffle', density: 0.55, swing: 0.3, reverb: 0.3, chords: [0, 3, 1, 4] },
  spawn: { weights: { single: 3, pair: 3, gate: 3, slalom: 2.4, hurdle: 1, motes: 2, rollers: 1.4, wall: 1.4 }, spacing: 0.9 },
  captions: ['The remote is down the side of you.', 'The portraits have started a neighbourhood watch.', 'Do not feed the lamps.'],
  tick(g, dt) {
    const m = g.flip.mem;
    const c = g.car;
    if (c.grounded) m['q'] = Math.min(1, (m['q'] ?? 0) + dt * 0.24);
    if ((m['q'] ?? 0) >= 1 && m['full'] !== 1) {
      m['full'] = 1;
      g.events.push({ type: 'cue', name: 'crackle' });
    }
    if (!c.grounded && c.vy > 6 && c.airTime < 0.05 && m['full'] === 1) {
      m['full'] = 0;
      m['q'] = 0;
      g.events.push({ type: 'cue', name: 'zap' });
      for (const e of g.entities) if (e.hit < 0 && !e.passed && e.s > c.s && e.s < c.s + 72 && Math.abs(g.dx(e.x)) < 7 + e.w && e.kind !== 'mote' && e.kind !== 'shard' && e.kind !== 'ring' && e.kind !== 'pad' && e.kind !== 'ramp' && e.kind !== 'bounce' && e.kind !== 'door') g.smash(e);
    }
  },
  update(w) {
    const q = w.sim?.flip.mem['q'] ?? 0;
    w.mem.x = q >= 1 ? 1 : q * q * 0.35;
  },
  build(w) {
    w.terrain({
      width: 240, columns: 70, sink: -0.4,
      height: 'float a=abs(p.x);return -.5+vn(p*.05)*1.2*smoothstep(10.,40.,a);',
      surface: `vec2 p=o.r.xz;float b=p.x/3.2;float id=floor(b);float off=h11(id)*20.;float ln=floor((p.y+off)/14.);float g=fbm(vec2(p.x*1.3+h21(vec2(id,ln))*9.,p.y*.10));o.alb=mix(vec3(.17,.07,.03),vec3(.46,.23,.10),g+.25*h21(vec2(id,ln)));float gap=min(min(fract(b),1.-fract(b))*3.2,min(fract((p.y+off)/14.),1.-fract((p.y+off)/14.))*14.);o.alb*=smoothstep(0.,.07,gap)*.7+.3;o.rough=.16+.2*g;`,
    });
    // Forest of standard lamps
    w.props({
      count: 58, loop: 580,
      geo: (k) => { k.lathe([[1.6, 0], [1.5, 0.3], [0.3, 0.8], [0.16, 1.4], [0.24, 7], [0.14, 7.6], [0.14, 17]], { c: 0xb8863a, m: M.gold }, 16); k.lathe([[3.4, 15.4], [2.0, 20]], { c: 0xffc98a, m: M.glow(1.5) }, 30); k.torus(3.4, 0.13, { p: [0, 15.4, 0], r: [Math.PI / 2, 0, 0], c: 0x7a1c22, m: M.matte }, 6, 30); for (let i = 0; i < 26; i++) k.box(0.06, 0.8, 0.06, { p: [Math.cos(i * 0.2417) * 3.4, 15, Math.sin(i * 0.2417) * 3.4], c: 0xffd98a, m: M.gold }); k.ball(0.9, { p: [0, 17.2, 0], c: 0xfff2cc, m: M.glow(5) }, 14, 10); },
      place: (_i, r) => ({ s: r.range(0, 580), x: r.sign() * r.range(14, 85), y: -0.5, k: r.range(0.7, 1.8), yaw: r.range(0, 6) }),
      vert: 'p.x+=sin(uTime*.7+sd.x*9.)*p.y*p.y*.0022;', double: true,
      frag: 'if(vM.z>.5&&vM.z<3.){vec3 c=o.sd.x<.4?vec3(1.,.62,.28):o.sd.x<.7?vec3(.95,.25,.18):vec3(.35,.75,.55);o.alb=c;o.emi=c*(.5+1.1*smoothstep(20.,15.,o.l.y));o.emi*=.8+.2*step(.5,fract(atan(o.l.z,o.l.x)*2.5));}',
    });
    // Bookcases, armchairs, a grandfather or two
    w.props({
      count: 26, loop: 600,
      geo: (k) => { const c = 0x8a5a2a; k.rbox(9, 3, 8, 0.9, { p: [0, 2.6, 0], c, m: M.matte }, 3); k.rbox(9, 8, 2.4, 1, { p: [0, 6, -3.4], r: [0.12, 0, 0], c, m: M.matte }, 3); for (const s of [-1, 1]) { k.rbox(2.2, 5, 8, 1, { p: [s * 4.2, 3.6, 0], c, m: M.matte }, 3); k.cyl(0.3, 0.4, 1.4, { p: [s * 3.6, 0.6, 3], c: 0x3a1a0c, m: M.gloss }, 10); } k.rbox(6, 1.4, 6, 0.6, { p: [0, 4.6, 0.6], c: 0xa87040, m: M.matte }, 3); },
      place: (_i, r) => ({ s: r.range(0, 600), x: r.sign() * r.range(22, 70), y: -0.5, k: r.range(0.9, 2.3), yaw: r.range(0, 6) }),
      frag: 'vec3 c=o.sd.x<.33?vec3(.10,.28,.30):o.sd.x<.66?vec3(.55,.30,.08):vec3(.35,.06,.16);if(o.l.y>1.3){float b=smoothstep(.10,.0,length(fract(o.l.xy*.55)-.5));o.alb=mix(c*(.8+.4*vn(o.l*3.)),vec3(.8,.6,.3),b*step(o.l.z,-1.8));}',
    });
    w.weather({ count: 300, size: 0.06, box: [60, 24, 80], vel: [0.3, 0.12, 0], color: 0xffd8a0, power: 1.4 });
    w.skin('block', { geo: (k) => { k.lathe([[0.7, 0], [1.25, 0.4], [1.3, 1.1], [0.7, 1.8], [0.5, 2.0], [0.62, 2.2]], { c: 0x1d5fa8, m: M.gloss }, 24); k.lathe([[1.27, 0.75], [1.33, 0.95], [1.27, 1.15]], { c: 0xffffff, m: M.gloss }, 24); for (let i = 0; i < 5; i++) { k.cyl(0.03, 0.03, 1.2, { p: [Math.cos(i * 1.3) * 0.3, 2.6, Math.sin(i * 1.3) * 0.3], r: [Math.sin(i * 1.3) * 0.3, 0, -Math.cos(i * 1.3) * 0.3], c: 0x2f7d3a }, 5); k.poly('ico', 0.28, { p: [Math.cos(i * 1.3) * 0.5, 3.15, Math.sin(i * 1.3) * 0.5], c: 0x31e8ff, m: M.glow(1.2) }, 1); } } });
    w.skin('tower', { geo: (k) => { k.lathe([[0.9, 0], [0.85, 0.2], [0.25, 0.5], [0.16, 1], [0.16, 5.6]], { c: 0x2a2f3a, m: M.metal }, 14); k.lathe([[1.25, 5.2], [0.7, 7.4]], { c: 0x31e8ff, m: M.glow(1.5) }, 24); }, double: true });
    w.skin('bar', { geo: (k, hw) => { k.capsule(0.42, hw * 2 - 1, { p: [0, 0.45, 0], r: [0, 0, Math.PI / 2], c: 0x1d5fa8, m: M.matte }, 6, 16); for (const s of [-1, 1]) k.poly('ico', 0.55, { p: [s * (hw - 0.3), 0.5, 0], c: 0x31e8ff, m: M.glow(1) }, 1); }, frag: 'if(vM.z<.1)o.alb=mix(vec3(.10,.28,.62),vec3(.95,.88,.7),step(.5,fract(o.l.x*.55+o.l.y*.4)));' });
  },
});
