import { M } from '../render/kit';
import { defineFlip } from './types';

/** Seconds for one full swap of the live half. */
const CYCLE = 5;

export default defineFlip({
  id: 'circuit',
  name: 'Motherboard Savannah',
  tagline: 'the herd is migrating to a newer socket',
  twist: 'One half of the board is live at a time. Drive on the live copper for speed, but it burns your boost.',
  order: 31,
  car: 'windup',
  palette: { sunDir: [-0.35, 0.17, -0.9], sun: 0xff9a4a, sunPower: 1.7, ambient: 0.75, fog: 0xb84a2a, fogTint: 0.3, fogFar: 360, hazard: 0xff2a6a, edge: 0xffc24a, accent: 0x5affd0, road: 0x04160f },
  look: { exposure: 0.84, shadows: 0x0a4a5a, highlights: 0xffdca0, tint: 0.28, bloom: 0.5, saturation: 1.18, contrast: 1.24, rays: 0.9 },
  sky: `float y=d.y,a=atan(d.x,-d.z);vec3 c=mix(vec3(1.25,.48,.10),vec3(.62,.12,.16),smoothstep(-.02,.24,y));c=mix(c,vec3(.10,.05,.20),smoothstep(.18,.55,y));c=mix(c,vec3(.012,.02,.07),smoothstep(.5,1.,y));
    // Constellations routed at right angles
    vec2 q=vec2(a*6.,y*7.);vec2 id=floor(q),f=fract(q)-.5;float h=h21(id);float w=h<.35?abs(f.x):h<.7?abs(f.y):(f.x+f.y>0.?min(abs(f.x-.0)+step(f.y,0.),abs(f.y)+step(f.x,0.)):9.);float tr=smoothstep(.035,.015,w);float pad=smoothstep(.13,.11,length(f))-smoothstep(.07,.05,length(f));float run=smoothstep(.75,1.,fract((q.x+q.y)*.25-uTime*.35));c+=vec3(1.,.82,.3)*(tr*.18+pad*step(.6,h21(id+2.))*.35)*smoothstep(.05,.25,y)+vec3(.4,1.,.85)*tr*run*.9*smoothstep(.05,.25,y);
    c+=vec3(1.8,1.0,.25)*smoothstep(.21,.205,acos(clamp(dot(d,uSunDir),-1.,1.)));return c;`,
  road: {
    halfWidth: 9, edge: 'rail', thickness: 0.6,
    shape: { yaw: 0.7, yawLen: 480, pitch: 0.12, pitchLen: 300, bank: 0.6 },
    surface: `vec2 p=o.r.xz;float ln=p.x/1.5;float id=floor(ln);float jog=step(.5,h21(vec2(id,floor(p.y/18.))))*.0;float f=abs(fract(ln+jog)-.5);float tr=smoothstep(.17,.14,f);float side=sign(p.x);float live=uMem.x*side;float on=smoothstep(-.1,.6,live);
      float g=vn(p*7.);o.alb=uRoadCol*(.8+.4*g);o.alb=mix(o.alb,uRoadCol*1.9,smoothstep(.20,.18,f));o.rough=.35;o.alb=mix(o.alb,vec3(.95,.62,.20),tr*.85);o.metal=tr*.9;o.rough=mix(o.rough,.2,tr);
      float el=smoothstep(.86,1.,fract(p.y*.035-uTime*1.7+h11(id)*3.));o.emi=mix(vec3(.2,1.,.75),vec3(1.,.95,.5),el)*tr*on*(.12+1.9*el);
      vec2 v=vec2(fract(ln)-.5,(fract(p.y/18.)-.5)*12.);float ring=smoothstep(.42,.38,length(v))-smoothstep(.2,.16,length(v));o.alb=mix(o.alb,vec3(.95,.65,.22),ring);o.metal=max(o.metal,ring);
      float mid=smoothstep(.16,.08,abs(p.x));o.emi+=uEdge*mid*(.5+.7*step(.5,fract(uMem.y*6.)));float sk=step(.55,h21(floor(p*vec2(1.6,.35))))*step(7.2,abs(p.x));o.alb=mix(o.alb,vec3(.92),sk*.5);`,
  },
  music: { bpm: 130, root: 48, scale: 'dorian', pad: 'square', bass: 'fm', lead: 'fm', arp: 'square', drums: 'four', density: 0.7, reverb: 0.25, chords: [0, 3, 4, 6] },
  spawn: { weights: { single: 3, pair: 3, gate: 2, slalom: 2, wall: 1.4, movers: 2, hurdle: 1.6, motes: 2, ramp: 1 } },
  captions: ['The capacitors come down to drink at dusk.', 'Have you tried turning the sky off and on again.', 'Warranty void beyond this point.'],
  tick(g, dt) {
    const u = (g.flip.t % CYCLE) / CYCLE;
    const live = Math.sin(u * Math.PI * 2) >= 0 ? 1 : -1;
    const c = g.car;
    if (live !== g.flip.mem['live']) {
      g.flip.mem['live'] = live;
      g.events.push({ type: 'cue', name: 'relay' });
    }
    if (c.grounded && Math.sign(c.x) === live) {
      g.flip.push = 1.3;
      c.boost = Math.max(0, c.boost - dt * 0.12);
      g.score += dt * 90 * g.multiplier;
    }
  },
  update(w) {
    const t = w.view.flipTime % CYCLE;
    w.mem.x = Math.max(-1, Math.min(1, Math.sin((t / CYCLE) * Math.PI * 2) * 6));
    w.mem.y = (t % (CYCLE / 2)) / (CYCLE / 2) > 0.8 ? t : 0;
  },
  build(w) {
    w.terrain({
      width: 420, columns: 60, sink: -0.6,
      height: 'vec2 i=floor(p/24.);float a=abs(p.x);return -.8+floor(h21(i)*4.)*1.3*smoothstep(14.,40.,a)*step(.45,h21(i+4.))+smoothstep(120.,420.,a)*30.;',
      surface: 'vec2 p=o.r.xz;vec2 q=p/3.;vec2 id=floor(q),f=fract(q)-.5;float h=h21(id);float w0=h<.35?abs(f.x):h<.7?abs(f.y):abs(f.x+f.y)*.7;float tr=smoothstep(.10,.07,w0);o.alb=mix(vec3(.008,.05,.035),vec3(.02,.13,.08),vn(p*.1));o.alb=mix(o.alb,vec3(.85,.62,.22),tr*.7);o.metal=tr*.7;o.rough=.3;float run=smoothstep(.9,1.,fract((p.x+p.y)*.02-uTime*.5+h*.1));o.emi=vec3(.3,1.,.7)*tr*run*1.2;',
    });
    // The herd: capacitors with giraffe manners
    w.props({
      count: 62, loop: 600,
      geo: (k) => { for (const x of [-0.7, 0.7]) for (const z of [-1.3, 1.3]) k.cyl(0.13, 0.13, 6, { p: [x, 3, z], c: 0xdfe4ee, m: M.chrome }, 6); k.capsule(1.5, 2.6, { p: [0, 6.8, 0], r: [Math.PI / 2, 0, 0], c: 0xffa52e, m: M.gloss }, 8, 18); k.tube([[0, 7.4, -1.8], [0, 10, -2.6], [0, 13.4, -3]], 0.42, { c: 0xffa52e, m: M.gloss }, 12, 9); k.cyl(0.75, 0.75, 2.2, { p: [0, 13.9, -3.5], r: [Math.PI / 2, 0, 0], c: 0x1d3a8f, m: M.gloss }, 18); for (const s of [-1, 1]) { k.cyl(0.05, 0.05, 1, { p: [s * 0.3, 15, -3.2], c: 0xdfe4ee, m: M.chrome }, 5); k.ball(0.18, { p: [s * 0.3, 15.5, -3.2], c: 0x6affd8, m: M.glow(2.4) }, 8, 6); } },
      place: (_i, r) => ({ s: r.range(0, 600), x: r.sign() * r.range(16, 90), y: -0.6, k: r.range(0.6, 1.5), yaw: r.range(0, 6) }),
      vert: 'float t=uTime*2.+sd.x*20.;if(p.y<5.8)p.z+=sin(t+sign(p.x*p.z)*1.57)*.5*(1.-p.y/6.);if(p.y>7.8){float h=p.y-7.8;p.z-=(.5+.5*sin(uTime*.6+sd.y*9.))*h*.42;p.y-=(.5+.5*sin(uTime*.6+sd.y*9.))*h*.25;}',
      frag: 'if(o.metal<.1&&o.alb.r>.8){vec3 v=voro(vec2(atan(o.l.x,o.l.y-6.8)*2.,o.l.z*1.1+o.l.y*.7));o.alb=mix(vec3(.38,.15,.03),o.alb,smoothstep(.06,.14,v.y));}',
    });
    // Chips as plateaus
    w.props({
      count: 40, loop: 640,
      geo: (k) => { k.rbox(16, 4, 16, 0.4, { p: [0, 3, 0], c: 0x101418, m: M.satin }); for (let i = 0; i < 9; i++) for (const s of [-1, 1]) { k.tube([[s * 8, 2.4, -7 + i * 1.75], [s * 9.4, 2.4, -7 + i * 1.75], [s * 9.7, 0, -7 + i * 1.75]], 0.3, { c: 0xdfe4ee, m: M.chrome }, 8, 5); } k.cyl(0.8, 0.8, 0.1, { p: [-6, 5.02, -6], c: 0x6affd8, m: M.glow(1.4) }, 20); },
      place: (_i, r) => ({ s: r.range(0, 640), x: r.sign() * r.range(26, 120), y: -1, k: r.range(0.5, 1.7), yaw: r.pick([0, 1.57]) }),
      frag: 'if(o.n.y>.9&&o.metal<.1){vec2 q=o.l.xz;float t=step(.45,h21(floor(q*vec2(1.6,.8))))*step(abs(q.x),5.)*step(abs(fract(q.y*.4)-.5),.18)*step(abs(q.y),4.);o.alb=mix(o.alb,vec3(.75),t);}',
    });
    // Resistors: striped trees with LEDs for fruit
    w.props({
      count: 110, loop: 520,
      geo: (k) => { k.cyl(0.12, 0.12, 9, { p: [0, 4.5, 0], c: 0xdfe4ee, m: M.chrome }, 6); k.capsule(0.75, 2.4, { p: [0, 5.4, 0], c: 0xd9b98a, m: M.gloss }, 6, 16); for (const [i, c] of [0xe3261c, 0x7a4af0, 0xf5c518, 0x111111].entries()) k.cyl(0.8, 0.8, 0.28, { p: [0, 4.4 + i * 0.62, 0], c, m: M.gloss }, 18); k.dome(0.6, { p: [0, 9.2, 0], c: 0xff4a5a, m: M.glow(2.4) }, 14, 7); },
      place: (_i, r) => ({ s: r.range(0, 520), x: r.sign() * r.range(11.5, 60), y: -0.8, k: r.range(0.5, 1.5) }),
      frag: 'if(vM.z>1.){vec3 c=o.sd.x<.33?vec3(1.,.12,.12):o.sd.x<.66?vec3(.15,1.,.3):vec3(1.,.75,.1);float b=step(.4,fract(uTime*(.4+o.sd.y)+o.sd.z));o.alb=c;o.emi=c*(.3+3.*mix(b,.6,uCalm));}',
    });
    w.weather({ count: 260, size: 0.07, box: [60, 26, 90], vel: [0, 0.8, 0], color: 0xa0ffd8, power: 2 });
    w.skin('block', { geo: (k) => { k.rbox(2.3, 1.7, 2, 0.12, { p: [0, 1.0, 0], c: 0x111418, m: M.gloss }); for (let i = 0; i < 4; i++) k.box(2.34, 0.1, 0.2, { p: [0, 1.0, -0.75 + i * 0.5], c: 0xdfe4ee, m: M.chrome }); k.box(1.4, 0.5, 0.06, { p: [0, 1.15, 1.02], c: 0xff4a5a, m: M.glow(1.8) }); for (let i = 0; i < 8; i++) k.box(0.12, 0.7, 0.12, { p: [i % 2 ? 1.2 : -1.2, 0.3, -0.75 + Math.floor(i / 2) * 0.5], c: 0xdfe4ee, m: M.chrome }); } });
    w.skin('tower', { geo: (k) => { k.cyl(0.95, 0.95, 5.6, { p: [0, 3.2, 0], c: 0x1d3a8f, m: M.gloss }, 24); k.cyl(0.98, 0.98, 0.3, { p: [0, 0.5, 0], c: 0xdfe4ee, m: M.chrome }, 24); k.cyl(0.88, 0.88, 0.1, { p: [0, 6.02, 0], c: 0xdfe4ee, m: M.chrome }, 24); k.box(0.42, 5, 0.1, { p: [0, 3.3, 0.94], c: 0xff4a5a, m: M.glow(1.3) }); } });
    w.skin('bar', { geo: (k, hw) => { k.cyl(0.1, 0.1, hw * 2, { p: [0, 0.6, 0], r: [0, 0, Math.PI / 2], c: 0xdfe4ee, m: M.chrome }, 8); for (let x = -hw + 1.4; x < hw; x += 2.9) { k.capsule(0.42, 1.1, { p: [x, 0.6, 0], r: [0, 0, Math.PI / 2], c: 0xff4a5a, m: M.glow(0.5) }, 6, 14); for (let j = 0; j < 3; j++) k.cyl(0.44, 0.44, 0.14, { p: [x - 0.4 + j * 0.4, 0.6, 0], r: [0, 0, Math.PI / 2], c: [0xffffff, 0x111418, 0xf5c518][j] as number, m: M.gloss }, 14); } } });
  },
});
