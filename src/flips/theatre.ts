import { damp } from '../core/math';
import { M } from '../render/kit';
import { defineFlip } from './types';

export default defineFlip({
  id: 'theatre',
  name: 'Standing Ovation',
  tagline: 'you have forgotten every line',
  twist: 'Stay in the spotlight. Applause pays by the second and warms your fever; the dark pays nothing.',
  order: 26,
  car: 'moth',
  palette: { sunDir: [0, 0.7, 0.7], sun: 0xffe6c0, sunPower: 0.7, ambient: 0.7, fog: 0x1a0410, fogTint: 0.6, fogFar: 230, hazard: 0x3ad0ff, edge: 0xffc45a, accent: 0xffe08a, road: 0x6a3a1a },
  look: { exposure: 0.95, shadows: 0x4a0a3a, highlights: 0xffe6b0, tint: 0.3, bloom: 0.75, vignette: 0.65, saturation: 1.15, rays: 0 },
  sky: `float y=d.y,a=atan(d.x,-d.z);vec3 c=vec3(.02,.004,.012);
    // Proscenium and curtain
    float f=sin(a*46.+sin(y*4.)*1.4);vec3 cur=mix(vec3(.10,.002,.02),vec3(.62,.03,.06),pow(f*.5+.5,1.6));float sw=.72+.10*sin(a*7.);cur*=smoothstep(.02,.0,abs(y-sw)-.05)*.0+1.;float open=abs(a)-.42-.16*pow(max(y,0.),.6);c=mix(c,cur*(.4+.6*smoothstep(-.1,.5,y)),smoothstep(.0,.03,open));float hem=smoothstep(.03,.0,abs(open-.02));c+=vec3(1.,.65,.2)*hem*.8;
    float val=y-(.66+.07*abs(sin(a*7.)));c=mix(c,mix(vec3(.10,.002,.02),vec3(.70,.05,.07),pow(.5+.5*sin(a*60.),2.)),smoothstep(0.,.02,val));c+=vec3(1.2,.8,.25)*smoothstep(.02,.0,abs(val-.01));
    // Follow spots from the gods
    for(int i=0;i<4;i++){float s=float(i)-1.5;float x=a-s*.55-.16*sin(uTime*.6+s*2.)*(1.-y);float b=exp(-pow(x/(.03+.10*(1.-clamp(y,0.,1.))),2.))*smoothstep(-.05,.3,y)*smoothstep(1.1,.2,y);c+=vec3(1.,.85,.6)*b*.16;}return c;`,
  road: {
    halfWidth: 9, edge: 'soft', thickness: 1.8,
    shape: { yaw: 0.7, yawLen: 440, pitch: 0.12, pitchLen: 300, bank: 0.4 },
    surface: `vec2 p=o.r.xz;float b=p.x/.9;float id=floor(b);float off=h11(id)*30.;float g=fbm(vec2(p.x*1.6+h11(id)*20.,p.y*.14));o.alb=mix(vec3(.16,.06,.02),vec3(.46,.22,.09),g)*(.8+.3*h21(vec2(id,floor((p.y+off)/11.))));float gap=smoothstep(.05,.0,min(fract(b),1.-fract(b)));o.alb*=1.-.6*gap;o.rough=.16+.2*g;
      vec2 q=vec2((p.x-uMem.x)/3.1,(p.y-uCar.z-3.)/5.2);float r=length(q);float sp=smoothstep(1.,.86,r);o.emi+=o.alb*vec3(1.6,1.4,1.05)*sp*(.9+.6*uMem.y);o.emi+=vec3(1.,.85,.5)*smoothstep(.06,.0,abs(r-.97))*.7;o.alb*=mix(.55,1.,sp);
      float mk=smoothstep(.14,.08,min(abs((p.x-mod(floor(p.y/24.),3.)*4.+4.)+(mod(p.y,24.)-12.)),abs((p.x-mod(floor(p.y/24.),3.)*4.+4.)-(mod(p.y,24.)-12.))))*step(abs(mod(p.y,24.)-12.),.8);o.alb=mix(o.alb,vec3(.95),mk);`,
  },
  music: { bpm: 124, root: 50, scale: 'mixolydian', pad: 'brass', bass: 'pluck', lead: 'brass', arp: 'keys', drums: 'march', density: 0.7, reverb: 0.5, chords: [0, 3, 0, 4] },
  spawn: { weights: { single: 3, pair: 3, slalom: 2, movers: 2.4, hurdle: 2, gate: 2, wall: 1.4, motes: 1.6, ramp: 1.2 } },
  captions: ['The prompter is asleep.', 'It is a very good likeness of you, says the critic.', 'Break an axle.'],
  tick(g, dt) {
    const m = g.flip.mem;
    const t = g.flip.t;
    if (t > (m['next'] ?? 0)) {
      m['next'] = t + g.flip.rng.range(1.6, 3);
      m['to'] = g.flip.rng.range(-0.72, 0.72) * g.flip.def.road.halfWidth;
    }
    m['x'] = damp(m['x'] ?? 0, m['to'] ?? 0, 1.5, dt);
    const lit = Math.abs(g.car.x - (m['x'] ?? 0)) < 2.9;
    m['lit'] = damp(m['lit'] ?? 0, lit ? 1 : 0, 5, dt);
    if (lit) {
      g.score += dt * 220 * g.multiplier;
      g.heat(dt * 0.2);
      m['clap'] = (m['clap'] ?? 0) + dt;
      if ((m['clap'] ?? 0) > 1.4) {
        m['clap'] = 0;
        g.events.push({ type: 'cue', name: 'applause' });
      }
    }
  },
  update(w) {
    const m = w.sim?.flip.mem;
    if (m) w.mem.set(m['x'] ?? 0, m['lit'] ?? 0, 0, 0);
  },
  build(w) {
    w.terrain({ width: 170, columns: 46, sink: -2.4, height: 'float a=abs(p.x)-uHw;return -4.+floor(max(a-4.,0.)/5.)*2.3;', surface: 'vec2 p=o.r.xz;o.alb=vec3(.20,.015,.035)*(.6+.6*vn(p*5.));o.rough=1.;float ed=smoothstep(.2,.0,abs(fract((abs(p.x)-13.)/5.)));o.emi=vec3(1.,.6,.2)*ed*.10;' });
    // The audience: rows of gloves, applauding
    w.props({
      count: 720, loop: 420, fixed: true,
      geo: (k) => {
        for (const s of [-1, 1]) {
          k.rbox(0.5, 0.62, 0.2, 0.09, { p: [s * 0.36, 2.7, 0], c: 0xfff6ea, m: M.matte }, 2);
          for (let i = 0; i < 4; i++) k.capsule(0.065, 0.34, { p: [s * 0.36 - 0.18 + i * 0.12, 3.2, 0], c: 0xfff6ea, m: M.matte }, 3, 6);
          k.capsule(0.07, 0.22, { p: [s * 0.08, 2.8, 0], r: [0, 0, s * 0.8], c: 0xfff6ea, m: M.matte }, 3, 6);
          k.cyl(0.16, 0.24, 2.3, { p: [s * 0.42, 1.2, 0], r: [0, 0, s * 0.05], c: 0x14060e, m: M.matte }, 7);
        }
        k.ball(0.42, { p: [0, 1.7, 0.35], c: 0x14060e, m: M.matte }, 10, 8);
      },
      place: (i, r) => { const row = i % 9; const side = Math.floor(i / 9) % 2 ? 1 : -1; return { s: Math.floor(i / 18) * 10.5 + r.range(-3, 3), x: side * (14.5 + row * 5 + r.range(-0.6, 0.6)), y: -4 + row * 2.3, k: r.range(1.1, 1.5), yaw: side < 0 ? 1.2 : -1.2 }; },
      vert: 'float on=.25+.75*uMem.y;float t=uTime*(13.+sd.x*4.)+sd.y*40.;float cl=.5+.5*sin(t);if(p.y>.5)p.x+=-sign(p.x)*(1.-cl)*.30*on*step(.02,abs(p.x));p.y+=on*(sd.z*.6+.25*sin(uTime*3.+sd.x*20.))*step(.3,p.y);',
      frag: 'if(o.alb.r>.5){vec3 c=o.sd.x<.6?vec3(1.,.95,.88):o.sd.x<.8?vec3(.85,.10,.14):vec3(.98,.75,.2);o.alb=c;o.emi=c*(.05+.14*uMem.y);}',
    });
    // Footlights
    w.props({ count: 100, loop: 500, fixed: true, geo: (k) => { k.dome(0.42, { r: [0, 0, 0], c: 0xc8903a, m: M.gold }, 14, 6); k.ball(0.26, { p: [0, 0.2, 0], c: 0xffe6b0, m: M.glow(4) }, 10, 8); }, place: (i) => ({ s: Math.floor(i / 2) * 10, x: i % 2 ? 9.7 : -9.7, y: 0 }) });
    // Roses
    w.weather({ count: 170, size: 0.34, box: [44, 22, 70], vel: [0.6, -4.2, 0], color: 0xffffff, power: 1, frag: 'vec2 p=rot(r.w*6.+uTime*(2.+r.x*3.))*q;float hd=length(p-vec2(0.,.45));float pe=smoothstep(.32,.26,hd*(1.+.12*sin(atan(p.x,p.y-.45)*5.+hd*30.)));float st=step(abs(p.x),.045)*step(-.95,p.y)*step(p.y,.35);vec3 c=mix(vec3(.05,.35,.10),vec3(.95,.05,.12)*(1.2-hd*2.),pe);float a=max(pe,st);return vec4(c*a*1.2,a);' });
    w.skin('block', { geo: (k) => { k.ext([[-1.25, 0.6], [-1.1, 1.7], [-0.5, 2.3], [0.5, 2.3], [1.1, 1.7], [1.25, 0.6], [0.7, -0.1], [0, -0.35], [-0.7, -0.1]], 0.4, 0.12, { p: [0, 0.4, 0], c: 0xf6fbff, m: M.gloss }); for (const s of [-1, 1]) k.tube([[s * 0.75, 1.85, 0.26], [s * 0.45, 2.0, 0.28], [s * 0.18, 1.8, 0.26]], 0.1, { c: 0x3ad0ff, m: M.glow(2) }, 10, 6); k.tube([[-0.62, 1.0, 0.26], [0, 0.55, 0.3], [0.62, 1.0, 0.26]], 0.13, { c: 0x3ad0ff, m: M.glow(2) }, 14, 6); }, vert: 'p.y+=.12*sin(uTime*2.4+b.y*9.);if(b.y>.5&&position.y<1.6&&position.z>.2&&aMat.z>1.)p.y=2.0-(p.y-.9)*.9-.0;' });
    w.skin('tower', { geo: (k) => { k.cyl(0.2, 0.26, 7, { p: [0, 3.5, 0], c: 0x111318, m: M.metal }, 12); k.cyl(0.6, 0.42, 1.3, { p: [0, 7, 0.3], r: [0.9, 0, 0], c: 0x111318, m: M.metal }, 20); k.disc(0.56, { p: [0, 7.4, 0.82], r: [-0.65, 0, 0], c: 0x3ad0ff, m: M.glow(3) }, 24); for (const s of [0, 2.1, 4.2]) k.cyl(0.07, 0.07, 1.4, { p: [Math.cos(s) * 0.5, 0.45, Math.sin(s) * 0.5], r: [Math.sin(s) * 0.8, 0, -Math.cos(s) * 0.8], c: 0x111318, m: M.metal }, 6); } });
    w.skin('wall', { geo: (k, hw) => { k.box(hw - 0.4, 4.2, 0.2, { p: [0, 2.1, 0], c: 0x7a5030, m: M.matte }); for (const x of [-hw / 2 + 0.3, hw / 2 - 0.3]) k.box(0.2, 4.2, 0.5, { p: [x, 2.1, 0.2], c: 0x3ad0ff, m: M.glow(0.8) }); k.ball(1.2, { p: [0, 2.6, 0.12], s: [1, 1, 0.12], c: 0xffd23b, m: M.glow(0.5) }, 20, 14); for (let i = 0; i < 3; i++) k.ball(0.9, { p: [-1.6 + i * 1.6, 0.9, 0.2], s: [1.4, 0.7, 0.12], c: 0xf6fbff, m: M.matte }, 14, 10); } });
  },
});
