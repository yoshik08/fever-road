import { damp } from '../core/math';
import { M } from '../render/kit';
import { defineFlip } from './types';

const R = 11;

export default defineFlip({
  id: 'canyon',
  name: 'Gravity Slip',
  tagline: 'down is wherever you left it',
  twist: 'Drive all the way round the walls. Down moves, and drags you with it. Follow the bright seam for speed.',
  order: 3,
  car: 'dreamer',
  palette: { shade: 0, sunDir: [0.1, 0.3, -1], sun: 0xff4fa0, sunPower: 1.1, ambient: 1.2, fog: 0x2b0640, fogFar: 300, fogTint: 0.4, hazard: 0xffe11a, edge: 0x19e3ff, accent: 0x19e3ff, road: 0x0c0618 },
  look: { shadows: 0x3a2cff, highlights: 0xff8ad0, tint: 0.34, bloom: 0.8, aberration: 1.5 },
  sky: `float y=d.y;vec3 c=mix(vec3(1.2,.12,.5),vec3(.10,.02,.32),smoothstep(-.15,.5,abs(y)));float a=atan(d.x,-d.z);
    float city=0.;for(int i=0;i<3;i++){float f=float(i);float h=h11(floor(a*(18.+f*9.))+f*31.)*(.34-.07*f);city=max(city,step(abs(y),h)*(.4+f*.2));}
    c=mix(c,vec3(.02,.005,.06),city*.9);float win=step(.62,h21(floor(vec2(a*110.,y*90.))))*step(.1,city);c+=win*mix(vec3(.1,.9,1.),vec3(1.,.2,.6),h21(floor(vec2(a*18.,3.))))*.9;
    return c+pow(max(dot(d,uSunDir),0.),24.)*vec3(1.4,.5,.9);`,
  road: {
    halfWidth: Math.PI * R, edge: 'wrap', curl: 1 / R,
    shape: { yaw: 1.0, yawLen: 420, pitch: 0.4, pitchLen: 360, bank: 0.2 },
    surface: `vec2 p=o.r.xz;float cell=${(Math.PI * R / 6).toFixed(5)};vec2 q=vec2(p.x/cell,p.y/9.);vec2 id=floor(q),f=fract(q)-.5;
      float h=h21(vec2(mod(id.x+6.,12.),id.y));float e=max(abs(f.x)*1.,abs(f.y));
      // Open windows onto the city
      if(h>.80&&e<.40&&abs(f.x)<.38)discard;
      float seam=smoothstep(.455,.49,e);o.alb=mix(uRoadCol*(1.+h),vec3(.02),seam);o.rough=mix(.16,.4,h);o.metal=.6;
      vec3 neon=mix(vec3(.05,.75,1.),vec3(1.,.08,.55),step(.5,fract(h*7.)));
      o.emi+=neon*smoothstep(.02,.0,abs(e-.42))*(h>.80?2.:.42);
      float run=smoothstep(.9,1.,fract(p.y*.012-uTime*.6+h*.2));o.emi+=neon*seam*run*2.;
      // The seam marks where gravity points
      float dx=mod(p.x-uMem.x+uHw,2.*uHw)-uHw;float s=smoothstep(2.6,2.3,abs(dx));
      o.emi+=vec3(1.,.95,.75)*(s*.10+smoothstep(.12,.02,abs(abs(dx)-2.45))*1.5+s*step(.5,fract((p.y-abs(dx)*1.2)*.16-uTime*2.4))*.32);`,
  },
  physics: { steer: 34, grip: 6, gravity: 40 },
  music: { bpm: 128, root: 43, scale: 'minor', pad: 'saw', bass: 'acid', lead: 'square', arp: 'saw', drums: 'four', density: 0.6, reverb: 0.3, chords: [0, 5, 2, 6] },
  spawn: { weights: { single: 3, pair: 3, gate: 2, slalom: 3, movers: 1.5, motes: 2.5, ramp: 1.2, pads: 1.5, rollers: 1 }, spacing: 0.72 },
  bans: ['roll', 'flipped'],
  captions: ['The ceiling has right of way.', 'You used to be up there. Or down there.'],
  tick(g, dt) {
    const m = g.flip.mem;
    const t = g.flip.t;
    if (t > (m['next'] ?? 2)) {
      m['next'] = t + g.flip.dice.range(3.4, 5.4);
      m['to'] = (m['to'] ?? 0) + g.flip.dice.sign() * g.flip.dice.range(0.35, 0.8) * R * Math.PI;
    }
    m['down'] = damp(m['down'] ?? 0, m['to'] ?? 0, 1.1, dt);
    const d = -g.dx(m['down'] ?? 0);
    g.flip.force = -Math.sin(d / R) * 30;
    if (Math.abs(d) < 2.4 && g.car.grounded) g.flip.push = 1.16;
  },
  update(w) {
    w.mem.x = w.sim?.flip.mem['down'] ?? 0;
  },
  build(w) {
    // Rings the road threads through
    w.props({
      count: 12, loop: 660, fixed: true,
      geo: (k) => { k.torus(R + 3.2, 0.32, { c: 0x19e3ff, m: M.glow(1.6) }, 6, 64); k.torus(R + 4.6, 0.8, { c: 0x140a22, m: M.metal }, 6, 40); for (let i = 0; i < 8; i++) k.box(0.7, 3, 1.4, { p: [Math.cos((i / 8) * 6.283) * (R + 3.6), Math.sin((i / 8) * 6.283) * (R + 3.6), 0], r: [0, 0, (i / 8) * 6.283 + 1.57], c: 0x241038, m: M.metal }); },
      place: (i) => ({ s: i * 55, x: 0, y: R }),
      vert: 'p.xy=rot(uTime*.4*(sd.x>.5?1.:-1.)+sd.y*6.)*p.xy;',
      frag: 'if(vM.z>0.)o.emi*=.5+1.4*step(.5,fract(atan(o.l.y,o.l.x)*2.5464+uTime));',
    });
    // Towers of the canyon, far outside, glimpsed through the windows
    w.props({
      count: 90, loop: 640, geo: (k) => k.slab(9, 60, 9, 1, 6, 1, { c: 0x120824, m: M.metal }),
      place: (_i, r) => { const a = r.range(0, 6.283); const q = r.range(26, 80); return { s: r.range(0, 640), x: 0, y: 0, k: r.range(0.6, 1.5), yaw: a + q * 10 }; },
      vert: 'float q=floor(iB.x/10.)+26.;float an=fract(sd.x)*TAU;p=p.xzy;n=n.xzy;p.xy=rot(an)*(p.xy+vec2(q+14.,0.));n.xy=rot(an)*n.xy;p.y+=11./a.w;u=vec4(sd.x,an,0.,0.);',
      frag: 'vec2 g=floor(vec2(o.l.x+o.l.z,o.l.y)*vec2(1.2,.8));float on=step(.6,h21(g+floor(o.sd.x*99.)));on*=1.-smoothstep(.25,.7,max(fwidth(o.l.y),fwidth(o.l.x+o.l.z)));o.emi=mix(vec3(.05,.8,1.),vec3(1.,.1,.5),step(.5,o.sd.y))*on*.42;',
    });
    // Neon rain that always falls towards the current floor
    w.props({
      count: 420, loop: 260, behind: 10, blend: 'add', geo: (k) => k.box(0.04, 1.3, 0.04, { c: 0xffffff }),
      place: (_i, r) => ({ s: r.range(0, 260), x: 0, y: 0, k: r.range(0.5, 1.4) }),
      vert: `float an=uMem.x/${R}.;float fall=fract(sd.x*7.+uTime*(.7+sd.y*.6));vec2 q=vec2((sd.z-.5)*${(R * 1.9).toFixed(1)},${(R * 0.95).toFixed(1)}-fall*${(R * 1.95).toFixed(1)});p.xy+=q/a.w;p.xy=rot(an)*p.xy;p.y+=${R}./a.w;u.x=step(length(q),${R - 0.6});`,
      frag: 'o.alb=vec3(0.);o.metal=0.;o.rough=1.;o.emi=mix(vec3(.1,.8,1.),vec3(1.,.2,.6),o.sd.y)*.9*o.u.x;',
    });
    w.skin('block', {
      geo: (k) => { k.rbox(2.4, 1.5, 1.6, 0.12, { p: [0, 1.15, 0], c: 0x180c22, m: M.metal }); k.torus(0.52, 0.09, { p: [0, 1.15, 0.84], c: 0xffe11a, m: M.glow(2.6) }, 6, 24, 5); for (const s of [-1, 1]) { k.box(0.09, 1.5, 0.06, { p: [s * 1.1, 1.15, 0.82], c: 0xffe11a, m: M.glow(2) }); k.cyl(0.08, 0.08, 0.5, { p: [s * 0.8, 0.2, 0], c: 0x555566, m: M.metal }); } },
    });
    w.skin('tower', { geo: (k) => { k.cyl(0.5, 0.8, R * 1.4, { p: [0, R * 0.7, 0], c: 0x180c22, m: M.metal }, 10); for (let i = 0; i < 6; i++) k.torus(0.78, 0.09, { p: [0, 1 + i * 2.2, 0], r: [Math.PI / 2, 0, 0], c: 0xffe11a, m: M.glow(2.2) }, 6, 22); } });
  },
});
