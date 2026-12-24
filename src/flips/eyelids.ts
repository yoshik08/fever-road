import { FORMS } from './illusions';
import { M } from '../render/kit';
import { defineFlip } from './types';

/** Seconds one pattern stays. */
const STAY = 7.5;

export default defineFlip({
  id: 'eyelids',
  name: 'Behind Your Eyelids',
  tagline: 'press gently. now look at that',
  twist: 'Tunnel, spiral, honeycomb, cobweb. When it turns into a spiral it takes the road with it: lean against it.',
  order: 8.2,
  car: 'nautilus',
  palette: { shade: 0, sunDir: [0, 0.5, -0.8], sun: 0xff8ad0, sunPower: 0.6, ambient: 0.9, fog: 0x14020e, fogTint: 0.75, fogFar: 330, hazard: 0xfff04a, edge: 0x5affd8, accent: 0xff4ad0, road: 0x08020c },
  look: { exposure: 0.92, shadows: 0x5a0a5a, highlights: 0xd8fff0, tint: 0.18, bloom: 0.72, contrast: 1.12, saturation: 1.2, vignette: 0.45, rays: 0, grain: 0.9 },
  skyLib: FORMS,
  sky: `vec3 g=normalize(vec3(0.,.09,-1.)),u=normalize(cross(vec3(0.,1.,0.),g)),v=cross(g,u);float r=acos(clamp(dot(d,g),-1.,1.)),th=atan(dot(d,v),dot(d,u));
    vec2 q=vec2(log(r+.05)-uMem.y,th);float P=forms(q,uMem.x);float slow=1.-.6*uCalm;
    // The inside of a lid: red, wet and full of small rivers
    vec3 c=mix(vec3(.10,.008,.022),vec3(.030,.002,.030),smoothstep(0.,1.2,r));float ve=abs(fbm(d*3.2)-.5);c+=vec3(.20,.012,.02)*smoothstep(.03,.0,ve)*.7;
    vec3 h1=pal(.62+.10*log(r+.05)+.03*uTime*slow),h2=pal(.95+.16*sin(th)+.03*uTime*slow);
    float fill=smoothstep(-.05,.75,P),rim=smoothstep(.20,.0,abs(P-.12));float seen=smoothstep(.02,.22,r);
    c+=(h1*h1*fill*.55+h2*rim*1.15)*seen*slow;c+=h1*pow(max(P,0.),6.)*.8*seen*slow;
    // Grey-green rain, the thing that is there before anything else is
    c+=(h21(floor(gl_FragCoord.xy*.5)+floor(uTime*mix(14.,4.,uCalm)))-.5)*.035*vec3(.7,1.,.8);return c;`,
  road: {
    halfWidth: 8, edge: 'rail', thickness: 0.3,
    shape: { yaw: 0.75, yawLen: 460, pitch: 0.24, pitchLen: 340, bank: 1.4, features: { corkscrew: 0.5 } },
    lib: FORMS,
    surface: `vec2 p=o.r.xz;o.alb=vec3(.010,.003,.014);o.rough=.10;o.metal=.3;float ah=max(p.y-uCar.z+7.,.5);vec2 q=vec2(log(ah)*1.1-uMem.y,(p.x-uCar.x)*.13);float P=forms(q,uMem.x);
      o.emi=pal(.62+.02*p.y)*smoothstep(.16,.0,abs(P-.12))*.26*smoothstep(6.,20.,ah)*(1.-.5*uCalm);o.emi+=uEdge*line(p.x,.08)*step(fract(p.y/8.),.5)*.8;`,
  },
  physics: { glide: 0.75 },
  music: { bpm: 92, root: 38, scale: 'phrygian', pad: 'choir', bass: 'sub', lead: 'glass', arp: 'fm', drums: 'heart', density: 0.35, reverb: 0.9, chords: [0, 1, 0, 5] },
  spawn: { weights: { single: 3, pair: 2.6, slalom: 2.6, movers: 2.2, gate: 1.6, motes: 2.6, ramp: 1.8, pads: 1.2 } },
  captions: ['Everybody has this one. Nobody mentions it.', 'If there is a person in it, wake up.', 'That is not a pattern. That is you, looking.', 'Do not rub.'],
  tick(g, dt) {
    const m = g.flip.mem;
    const ph = g.flip.t / STAY;
    m['ph'] = ph;
    // Only the spiral pulls, now to one side, now to the other.
    const k = Math.floor(ph) % 4;
    const f = ph % 1;
    const on = k === 1 ? Math.min(1, (1 - f) * 5) : k === 0 ? Math.max(0, (f - 0.8) * 5) : 0;
    m['pull'] = (m['pull'] ?? 0) + (on - (m['pull'] ?? 0)) * Math.min(1, dt * 4);
    g.flip.force = 15 * (m['pull'] as number);
  },
  update(w) {
    const g = w.sim;
    w.mem.set(g?.flip.mem['ph'] ?? w.age / STAY, (g?.car.s ?? w.age * 30) * 0.011, g?.flip.mem['pull'] ?? 0, 0);
  },
  build(w) {
    w.terrain({
      width: 260, columns: 74, sink: -1.4, lib: FORMS,
      height: 'float a=abs(p.x);return -1.6+smoothstep(12.,150.,a)*44.+2.2*sin(p.y*.05+a*.08)*smoothstep(9.,30.,a);',
      surface: `vec2 p=o.r.xz;float a=abs(p.x);o.alb=mix(vec3(.075,.006,.022),vec3(.18,.018,.05),fbm(p*.08));o.rough=.32;float ve=abs(fbm(p*.045+3.)-.5);o.emi=vec3(.42,.02,.05)*smoothstep(.028,.0,ve)*.7;
        vec2 h=p*.105;float hex=(cos(h.x*2.)+cos(-h.x+1.732*h.y)+cos(-h.x-1.732*h.y))*.5;float wave=.5+.5*sin(length(p-vec2(uCar.x,uCar.z))*.07-uTime*2.2*(1.-.5*uCalm));
        o.emi+=pal(.9+a*.004)*smoothstep(.22,.0,abs(hex-.05))*wave*wave*.8*(1.-.5*uCalm);`,
    });
    // Lashes, from the inside
    w.props({
      count: 84, loop: 640, fixed: true,
      geo: (k) => k.tube([[0, 0, 0], [-1.4, 9, 0], [-5.6, 18, 0], [-13, 25.5, 0], [-21, 28, 0]], 0.62, { c: 0x0a0308, m: M.gloss }, 26, 7),
      place: (i, r) => ({ s: Math.floor(i / 2) * 15.2 + r.range(-3, 3), x: (i % 2 ? 1 : -1) * r.range(17, 23), y: -3, k: r.range(0.8, 1.5), yaw: i % 2 ? 0 : Math.PI }),
      vert: 'float t=sat(p.y/28.);p.xz*=1.;p.x-=t*t*2.*sin(uTime*.6+a.x*.02);float w_=1.-t*.82;p+=n*(w_-1.)*.55;', frag: 'float nv=max(dot(o.n,o.v),0.);o.emi=uAcc*pow(1.-nv,3.)*.5+uEdge*pow(1.-nv,6.)*.6;',
    });
    // Sparks from pressing too hard
    w.props({
      count: 90, loop: 560, blend: 'add', double: true,
      geo: (k) => k.plane(2, 2, { c: 0xffffff, m: M.glow(1) }),
      place: (_i, r) => ({ s: r.range(0, 560), x: r.sign() * r.range(11, 80), y: r.range(1, 34), k: r.range(0.6, 3.2) }),
      vert: 'a.z+=sin(uTime*.7+sd.x*20.)*1.5;',
      frag: 'float r=length(o.l.xy);float t=fract(uTime*.35*(1.-.5*uCalm)+o.sd.x);float ring=smoothstep(.09,.0,abs(r-t))*(1.-t)+smoothstep(.06,.0,abs(r-t*.6))*(1.-t)*.6;o.alb=vec3(0.);o.metal=0.;o.rough=1.;o.emi=pal(o.sd.y+uTime*.05)*ring*1.6;o.alpha=0.;',
    });
    w.weather({ count: 260, size: 0.12, box: [70, 34, 90], vel: [0.3, 0.5, 0], color: 0xff9ae0, power: 1.1 });
    const jelly = 'float nv=max(dot(o.n,o.v),0.);o.alb=vec3(.12,.10,.0);o.emi=uHaz*(.28+1.5*pow(1.-nv,2.));';
    w.skin('block', { geo: (k) => { k.ball(1.1, { p: [0, 1.35, 0], c: 0xfff04a, m: M.gloss }, 28, 20); k.torus(1.45, 0.09, { p: [0, 1.35, 0], c: 0xfff04a, m: M.glow(1.5) }, 6, 36); }, vert: 'p.y+=.14*sin(uTime*3.+b.y*9.);', frag: `if(vM.z<.5){${jelly}}` });
    w.skin('tower', { geo: (k) => k.lathe([[0.02, 0], [0.5, 0.3], [0.85, 2.2], [0.4, 4.4], [0.7, 6.2], [0.02, 8.4]], { c: 0xfff04a, m: M.gloss }, 24), frag: jelly });
    w.skin('mover', { geo: (k) => { for (let i = 0; i < 6; i++) k.ball(0.5 - i * 0.05, { p: [Math.sin(i * 1.05) * 1.1, 1.5 + Math.cos(i * 1.05) * 1.1, 0], c: 0xfff04a, m: M.gloss }, 16, 12); }, vert: 'p.y-=1.5;p.xy=rot(uTime*4.)*p.xy;p.y+=1.5;', frag: jelly });
  },
});
