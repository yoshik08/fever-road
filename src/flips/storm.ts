import { M } from '../render/kit';
import type { Sim } from '../sim/sim';
import { metres, run } from '../sim/spawner';
import { defineFlip } from './types';

export default defineFlip({
  id: 'storm',
  name: 'It Rains Upwards',
  tagline: 'the sea is returning its deposit',
  twist: 'Lightning strikes ahead and freezes into bridges. Cross the gaps on them before you fall into the rain.',
  order: 10,
  car: 'umbrella',
  palette: { sunDir: [0.3, 0.55, -0.8], sun: 0xb8c8ff, sunPower: 0.9, ambient: 1.05, fog: 0x1a2a4a, fogFar: 260, fogTint: 0.35, hazard: 0xff7a1a, edge: 0xd8e4ff, accent: 0xfff27a, road: 0x0d1220 },
  look: { shadows: 0x2a4a9a, highlights: 0xe8f0ff, tint: 0.3, bloom: 0.75, contrast: 1.2, saturation: 0.95, rays: 0.2 },
  sky: `float y=d.y,a=atan(d.x,-d.z);vec2 q=d.xz/(abs(y)+.12);vec3 bl=vec3(.8,.9,1.3)*uMem.y;
    if(y<0.){float w=fbm(q*3.+uTime*.6);return mix(vec3(.01,.02,.05),vec3(.10,.16,.28),w)+bl*.1;}
    float n=fbm(q*.55+vec2(uTime*.05,0.)),m=fbm(q*1.6+n*2.-uTime*.03);
    vec3 c=mix(vec3(.05,.08,.17),vec3(.30,.38,.55),smoothstep(.35,.8,m)*smoothstep(-.02,.5,y));c=mix(c,vec3(.16,.24,.42),smoothstep(.12,.0,abs(y)));
    float t=uMem.x;c+=bl*smoothstep(.4,.9,m)*mix(1.6,.35,uCalm)*smoothstep(1.4,.0,abs(a-t));
    // Bolts
    if(uMem.y>0.){float bx=a-t-(fbm(vec2(y*7.,t*9.))-.5)*.5-(vn(vec2(y*38.,t*5.))-.5)*.07;float bolt=smoothstep(.02,.0,abs(bx))*smoothstep(-.1,.0,y);c+=vec3(1.4,1.6,2.4)*bolt*uMem.y*mix(3.,.8,uCalm);}return c;`,
  road: {
    halfWidth: 8, edge: 'void', thickness: 1.2,
    shape: { yaw: 0.7, yawLen: 460, pitch: 0.2, pitchLen: 300, bank: 1.1 },
    surface: `vec2 p=o.r.xz;float g=vn(p*vec2(8.,8.));o.alb=uRoadCol*(.8+.5*g);o.rough=.09+.2*vn(p*.5);vec2 c=floor(p*1.6);vec2 f=fract(p*1.6)-.5;float t=fract(uTime*1.4+h21(c));float r=length(f);o.n.xz+=normalize(f+1e-4)*smoothstep(.06,.0,abs(r-(1.-t)*.45))*.8*t;
      for(int i=0;i<6;i++){vec4 h=uHoles[i];if(h.w>.5&&p.y>h.x-3.&&p.y<h.y+3.){float x=p.x-h.z;float b=(fbm(vec2(p.y*.7,h.x))-.5)*h.w*1.1;float v=smoothstep(.16,.02,abs(x-b));for(int k=0;k<3;k++){float fk=float(k);v+=smoothstep(.07,.0,abs(x-b*(fk-1.)*1.6-(vn(vec2(p.y*1.3,fk+h.x))-.5)*2.))*.7;}
        float ins=smoothstep(h.x-3.,h.x,p.y)*smoothstep(h.y+3.,h.y,p.y);o.alb=mix(o.alb,vec3(.35,.5,.75),ins);o.rough=mix(o.rough,.03,ins);o.irid=.35*ins;o.emi+=vec3(1.1,1.4,2.2)*v*ins*(1.1+.5*uBeat.x);}}
      float d=smoothstep(.12,.07,abs(p.x))*step(.5,fract(p.y/8.));o.emi+=vec3(.8,.9,1.)*d*.4;`,
  },
  physics: { gravity: 34 },
  music: { bpm: 140, root: 38, scale: 'minor', pad: 'choir', bass: 'saw', lead: 'reed', arp: 'pluck', drums: 'break', density: 0.5, reverb: 0.5, chords: [0, 5, 3, 4] },
  spawn: {
    custom: (g: Sim, s: number) => {
      const r = g.flip.rng;
      const gap = metres(g, r.range(1.05, 1.35));
      const roll = r.next();
      if (roll < 0.4) return run(g, 'bridge', s) + gap * 0.8;
      if (roll < 0.52) return run(g, 'gap', s) + gap * 0.8;
      return run(g, r.pick(['single', 'pair', 'hurdle', 'motes', 'movers', 'gate'] as const), s) + gap;
    },
  },
  captions: ['The clouds are filling up from below.', 'Your umbrella is on the wrong side of this.', 'Every bolt lands exactly where it is needed.'],
  update(w, dt) {
    // Visual thunder. Uses the visual stream only.
    w.mem.y = Math.max(0, w.mem.y - dt * 2.4);
    w.mem.z -= dt;
    if (w.mem.z <= 0) {
      w.mem.z = w.rng.range(1.6, 4.2);
      w.mem.x = w.rng.range(-0.9, 0.9);
      w.mem.y = 1;
    }
  },
  build(w) {
    // A sea in the wrong mood, far below
    w.terrain({
      width: 420, columns: 90, sink: -34,
      height: 'return -30.+sin(p.x*.05+uTime*1.1+sin(p.y*.03)*2.)*4.+sin(p.y*.08-uTime*1.4+p.x*.02)*3.+fbm(p*.05+uTime*.2)*7.;',
      surface: 'vec2 p=o.r.xz;o.alb=vec3(.01,.03,.07);o.rough=.08;float f=smoothstep(.58,.8,fbm(p*.12+uTime*.15)+(o.r.y+30.)*.03);o.alb=mix(o.alb,vec3(.7,.8,.95),f);o.rough=mix(.08,.8,f);o.emi=vec3(.5,.7,1.)*uMem.y*.12*(1.-uCalm);',
    });
    // Rain, leaving
    w.weather({ count: 1500, size: 0.035, box: [56, 40, 70], vel: [1.5, 34, 0], color: 0xa9c4ff, power: 1.3, stretch: 3.4, frag: 'float a=max(1.-abs(q.x),0.)*max(1.-q.y*q.y,0.);return vec4(uTint*a*.55,0.);' });
    // Umbrellas, abandoned mid-flight
    w.props({
      count: 90, loop: 420, double: true,
      geo: (k) => { k.dome(1.6, { s: [1, 0.55, 1], c: 0xffffff, m: M.satin }, 8, 5); k.cyl(0.05, 0.05, 2.2, { p: [0, -0.2, 0], c: 0xc8ccd6, m: M.chrome }, 6); k.torus(0.2, 0.05, { p: [0.2, -1.3, 0], c: 0x6b2a14 }, 6, 12, 3.4); },
      place: (_i, r) => ({ s: r.range(0, 420), x: r.sign() * r.range(10, 60), y: r.range(-22, 26), k: r.range(0.7, 2.2), yaw: r.range(0, 6) }),
      vert: 'float rise=mod(a.z+30.+uTime*(1.5+sd.x*3.),60.)-30.;a.z=rise;p.xy=rot(sin(uTime*(.8+sd.y)+sd.z*9.)*.7)*p.xy;p.xz=rot(uTime*(sd.x-.5)*2.)*p.xz;',
      frag: 'if(o.alb.r>.95){float g=step(.5,fract(atan(o.l.z,o.l.x)*1.2732));vec3 c=o.sd.x<.3?vec3(.85,.10,.14):o.sd.x<.6?vec3(.98,.78,.12):o.sd.x<.8?vec3(.08,.35,.75):vec3(.05,.06,.09);o.alb=mix(c,c*.55+.2,g);}',
    });
    // Pillars of dark cloud
    w.props({
      count: 30, loop: 700, flat: false,
      geo: (k) => { for (let i = 0; i < 9; i++) k.ball(5 + (i % 3) * 1.6, { p: [Math.sin(i * 2.3) * 3.4, i * 5.2, Math.cos(i * 1.7) * 3.4], c: 0x3a4a6a, m: M.matte }, 24, 18); },
      place: (_i, r) => ({ s: r.range(0, 700), x: r.sign() * r.range(55, 170), y: -26, k: r.range(0.8, 2.1), yaw: r.range(0, 6) }),
      vert: 'p+=n*(vn(position*.35+uTime*.25)-.5)*3.6;',
      frag: 'float f=fbm(o.l*.22+uTime*.08);o.alb=mix(vec3(.05,.07,.13),vec3(.34,.42,.60),f*sat(o.n.y*.5+.6));o.rough=1.;o.emi=vec3(.7,.85,1.4)*uMem.y*f*.5*step(.6,o.sd.x)*(1.-uCalm*.7);',
    });
    w.skin('block', { geo: (k) => { for (const [x, y, z, r] of [[0, 1.0, 0, 1.0], [0.75, 0.8, 0.2, 0.7], [-0.75, 0.75, 0.1, 0.72], [0.2, 1.6, -0.2, 0.7]] as const) k.ball(r, { p: [x, y, z], c: 0x2a3246, m: M.satin }, 14, 10); k.ext([[-0.2, 0.3], [0.25, 0.3], [0.05, -0.2], [0.35, -0.2], [-0.2, -1], [-0.02, -0.4], [-0.3, -0.4]], 0.12, 0.02, { p: [0, 0.9, 1.05], s: 1.1, c: 0xff7a1a, m: M.glow(3) }); }, vert: 'p+=n*sin(uTime*3.+position.x*3.+b.y*6.)*.06;' });
    w.skin('tower', { flat: true, geo: (k) => { let x = 0; for (let i = 0; i < 7; i++) { const nx = Math.sin(i * 2.7) * 0.45; const dx = nx - x; k.cyl(0.3, 0.34, 1.35, { p: [(x + nx) / 2, 0.6 + i * 1.15, 0], r: [0, 0, -Math.atan2(dx, 1.15)], c: 0xff7a1a, m: M.glow(1.6) }, 5); x = nx; } }, vert: 'p.xz*=1.+.25*sin(uTime*19.+p.y*3.)*(1.-uCalm);' });
    w.skin('bar', { geo: (k, hw) => { k.cyl(0.13, 0.13, hw * 2, { p: [0, 0.85, 0], r: [0, 0, Math.PI / 2], c: 0xff7a1a, m: M.glow(2.2) }, 8, 24); for (let x = -hw + 0.5; x <= hw; x += 2.1) k.cone(0.22, 1.1, { p: [x, 0.5, 0], c: 0x2a3246, m: M.metal }, 8); }, vert: 'if(aMat.z>1.)p.y+=(vn(vec2(p.x*3.,uTime*14.*(1.-uCalm*.8)))-.5)*.5;' });
  },
});
