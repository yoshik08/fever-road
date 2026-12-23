import { M } from '../render/kit';
import { defineFlip } from './types';

/** Clocks stand every 150 m on alternating sides. The simulation and the scenery share this rule. */
const EVERY = 150;

export default defineFlip({
  id: 'clocks',
  name: 'Dunes of Unhour',
  tagline: 'you are late for something that already happened',
  twist: 'Time thickens beside every giant clock. Use the slow seconds to thread what comes next.',
  order: 9,
  car: 'bed',
  palette: { sunDir: [-0.7, 0.5, -0.5], sun: 0xffe0a0, sunPower: 1.7, ambient: 0.85, fog: 0xe7a860, fogTint: 0.35, fogFar: 380, hazard: 0xd4145a, edge: 0x0fb5ae, accent: 0x18d6cc, road: 0x2a3140 },
  look: { exposure: 0.8, shadows: 0x2a6a9a, highlights: 0xffe2a8, tint: 0.34, bloom: 0.4, saturation: 1.15, rays: 0.6 },
  sky: `float y=d.y,a=atan(d.x,-d.z);vec3 c=mix(vec3(1.05,.68,.34),vec3(.06,.38,.46),smoothstep(-.02,.42,y));c=mix(c,vec3(.01,.10,.20),smoothstep(.35,1.,y));
    // The sky is a dial. Its hands go the wrong way.
    vec2 q=d.xz/(y+.22);float r=length(q),g=atan(q.y,q.x);if(y>-.05){float tick=smoothstep(.035,.0,abs(fract(g*1.90986)-.5)*r)*smoothstep(1.55,1.6,r)*smoothstep(2.1,2.05,r);float mi=smoothstep(.02,.0,abs(fract(g*9.5493)-.5)*r)*smoothstep(1.85,1.88,r)*smoothstep(2.1,2.05,r);
      float ring=smoothstep(.03,.01,abs(r-2.18))+smoothstep(.02,.0,abs(r-1.45));float an=-uTime*.35;vec2 h=rot(an)*q;float hand=smoothstep(.05,.03,abs(h.y))*step(0.,h.x)*step(h.x,1.75);h=rot(an*.083+1.)*q;hand=max(hand,smoothstep(.08,.06,abs(h.y))*step(0.,h.x)*step(h.x,1.05));
      c+=vec3(1.,.86,.55)*(tick+mi*.6+ring+hand)*.55*smoothstep(-.05,.25,y);}
    c+=vec3(1.4,.9,.45)*pow(max(dot(d,uSunDir),0.),40.);if(abs(y-.18)<.5){float wisp=fbm(vec2(a*5.,y*22.+uTime*.03));c=mix(c,vec3(1.2,.85,.55),smoothstep(.55,.85,wisp)*.35*smoothstep(.5,.05,abs(y-.18)));}return c;`,
  road: {
    halfWidth: 8.5, edge: 'soft',
    shape: { yaw: 0.85, yawLen: 560, pitch: 0.16, pitchLen: 300, bank: 0.8 },
    surface: `vec2 p=o.r.xz;float sand=smoothstep(.45,.7,fbm(p*vec2(.2,.06))+smoothstep(5.5,9.,abs(p.x))*.4);float g=vn(p*14.);
      o.alb=mix(uRoadCol*(.8+.5*g),vec3(.80,.52,.26)*(.8+.3*g)*(.9+.12*sin(p.y*2.4+sin(p.x)*2.)),sand);o.rough=mix(.45,.95,sand);
      // Minute marks
      float m=smoothstep(.13,.09,abs(fract(p.y/3.)-.5)*3.)*step(uHw-(mod(floor(p.y/3.),5.)<.5?3.6:2.4),abs(p.x))*step(abs(p.x),uHw-1.1);o.emi+=uEdge*m*.7*(1.-sand*.6);
      float s=mod(p.y,${EVERY.toFixed(1)});float slow=exp(-pow((min(s,${EVERY.toFixed(1)}-s))/26.,2.));o.emi+=vec3(1.,.82,.45)*slow*smoothstep(.12,.0,abs(fract((p.y+length(p.xx)*.3)*.12+uTime*.5)-.5)-.38)*.28;`,
  },
  music: { bpm: 60, root: 50, scale: 'phrygian', pad: 'reed', bass: 'pluck', lead: 'music-box', arp: 'bell', drums: 'clock', density: 0.6, reverb: 0.5, chords: [0, 1, 3, 1] },
  spawn: { weights: { single: 2.5, pair: 3, gate: 3, slalom: 3, movers: 2, motes: 2, ramp: 1.4, hurdle: 1.6 }, spacing: 0.88 },
  captions: ['It is always ten to two in here.', 'The second hand has filed a complaint about the first.', 'You have time. It has you too.'],
  tick(g) {
    const s = ((g.car.s % EVERY) + EVERY) % EVERY;
    const d = Math.min(s, EVERY - s);
    const k = Math.exp(-(d / 26) * (d / 26));
    if (g.car.s > 60) g.flip.timeScale = 1 - 0.52 * k;
    if (k > 0.5 && g.flip.mem['in'] !== 1) {
      g.flip.mem['in'] = 1;
      g.events.push({ type: 'cue', name: 'tock' });
    } else if (k < 0.1) g.flip.mem['in'] = 0;
  },
  build(w) {
    w.terrain({
      width: 440, columns: 100, sink: -0.35,
      height: 'float a=abs(p.x);float d=sin(p.x*.028+sin(p.y*.011)*2.6)+.55*sin(p.x*.06-p.y*.024);d=1.-abs(d*.6);return (d*20.+fbm(p*.01)*22.-16.)*smoothstep(8.,80.,a)-.5;',
      surface: 'vec2 p=o.r.xz;float rp=sin(p.y*2.2+p.x*.9+3.*fbm(p*.12))*.5+.5;o.alb=mix(vec3(.72,.40,.17),vec3(.98,.70,.38),smoothstep(-6.,18.,o.r.y))*(.9+.13*rp);o.rough=.95;o.n=normalize(o.n+vec3(rp-.5,0.,rp-.5)*.10);float sp=step(.996,h21(floor(p*7.)));o.emi=vec3(1.,.9,.6)*sp*.8;',
    });
    // The clocks: half swallowed by the dunes
    w.props({
      count: 5, loop: EVERY * 5, fixed: true, behind: 60,
      geo: (k) => {
        k.cyl(12, 12, 2.4, { p: [0, 7, 0], r: [Math.PI / 2, 0, 0], c: 0xf6ead0, m: M.satin }, 48);
        k.torus(12.2, 0.9, { p: [0, 7, 0], c: 0xb8863a, m: M.gold }, 12, 64);
        k.torus(12.2, 0.35, { p: [0, 7, 1.3], c: 0x18d6cc, m: M.glow(0.9) }, 8, 64);
        for (let i = 0; i < 12; i++) {
          const a = (i / 12) * Math.PI * 2;
          k.box(i % 3 ? 0.35 : 0.8, i % 3 ? 1.5 : 2.4, 0.3, { p: [Math.sin(a) * 9.8, 7 + Math.cos(a) * 9.8, 1.35], r: [0, 0, -a], c: 0x2a2233, m: M.gloss });
        }
        k.box(0.6, 8.6, 0.2, { p: [0, 7 + 3.6, 1.6], c: 0x2a2233, m: [0, 0.3, 0, 0.001] });
        k.box(0.85, 5.8, 0.2, { p: [0, 7 + 2.4, 1.8], c: 0x2a2233, m: [0, 0.3, 0, 0.002] });
        k.cyl(0.8, 0.8, 0.7, { p: [0, 7, 1.7], r: [Math.PI / 2, 0, 0], c: 0xb8863a, m: M.gold }, 20);
      },
      place: (i) => ({ s: i * EVERY, x: i % 2 ? 25 : -25, y: -2, yaw: i % 2 ? -0.75 : 0.75, k: 1.25 }),
      vert: 'float h=aMat.w>.0015?-uTime*.35:aMat.w>.0005?-uTime*4.2:0.;if(h!=0.){vec2 q=vec2(p.x,p.y-7.);q=rot(h+sd.x*6.)*q;p.x=q.x;p.y=q.y+7.;vM.w=0.;}p.xy=rot((sd.y-.5)*.5)*p.xy;',
    });
    // Smaller ones, sinking
    w.props({
      count: 70, loop: 600,
      geo: (k) => { k.cyl(1.6, 1.6, 0.6, { p: [0, 1, 0], r: [Math.PI / 2, 0, 0], c: 0xf6ead0, m: M.satin }, 28); k.torus(1.65, 0.2, { p: [0, 1, 0], c: 0xb8863a, m: M.gold }, 8, 30); k.box(0.12, 1.2, 0.08, { p: [0, 1.5, 0.36], c: 0x2a2233 }); k.box(0.12, 0.9, 0.08, { p: [0.35, 1, 0.36], r: [0, 0, 1.57], c: 0xd4145a, m: M.glow(0.6) }); },
      place: (_i, r) => ({ s: r.range(0, 600), x: r.sign() * r.range(12, 80), y: r.range(-1.4, 0.4), k: r.range(0.7, 2.6), yaw: r.range(0, 6) }),
      vert: 'p.xy=rot((sd.x-.5)*1.4)*p.xy;p.yz=rot((sd.y-.5)*1.2)*p.yz;',
    });
    // Hourglass columns
    w.props({
      count: 18, loop: 720,
      geo: (k) => { k.lathe([[4, 0], [4.2, 1], [3.4, 5], [0.7, 9], [3.4, 13], [4.2, 17], [4, 18]], { c: 0xcfeff0, m: M.glass }, 26); for (const y of [0, 18]) k.cyl(4.9, 4.9, 1, { p: [0, y, 0], c: 0x7a4a1c, m: M.gloss }, 26); for (let i = 0; i < 4; i++) k.cyl(0.3, 0.3, 18, { p: [Math.cos(i * 1.57) * 4.4, 9, Math.sin(i * 1.57) * 4.4], c: 0xb8863a, m: M.gold }, 8); k.cyl(0.22, 0.22, 8, { p: [0, 5, 0], c: 0xffc060, m: M.glow(1.4) }, 8); },
      place: (_i, r) => ({ s: r.range(0, 720), x: r.sign() * r.range(38, 120), y: -4, k: r.range(0.9, 2), yaw: r.range(0, 6) }),
      vert: 'p.xy=rot((sd.x-.5)*.5)*p.xy;',
    });
    w.weather({ count: 380, size: 0.07, box: [80, 24, 110], vel: [7, 0.4, 2], color: 0xffd080, power: 1.2, stretch: 6 });
    w.skin('block', { geo: (k) => { k.cyl(1.25, 1.25, 0.5, { p: [0, 1.25, 0], r: [Math.PI / 2, 0, 0], c: 0xfff6e2, m: M.satin }, 28); k.torus(1.28, 0.16, { p: [0, 1.25, 0], c: 0xd4145a, m: M.glow(0.7) }, 8, 30); k.torus(0.24, 0.08, { p: [0, 2.75, 0], c: 0xb8863a, m: M.gold }, 6, 16); k.box(0.12, 0.9, 0.08, { p: [0, 1.6, 0.3], c: 0x2a2233 }); k.box(0.1, 0.7, 0.08, { p: [0.28, 1.25, 0.3], r: [0, 0, 1.57], c: 0x2a2233 }); }, vert: 'if(position.z>.25&&abs(aMat.y-.45)<.02){vec2 q=vec2(p.x,p.y-1.25);q=rot(-uTime*3.+b.y*6.)*q;p.x=q.x;p.y=q.y+1.25;}' });
    w.skin('tower', { geo: (k) => { k.rbox(1.8, 6.6, 1.5, 0.15, { p: [0, 3.3, 0], c: 0x6b2a14, m: M.gloss }); k.ext([[-1.1, 0], [1.1, 0], [0, 1.2]], 1.6, 0.05, { p: [0, 6.6, 0], c: 0x6b2a14, m: M.gloss }); k.cyl(0.62, 0.62, 0.1, { p: [0, 5.4, 0.78], r: [Math.PI / 2, 0, 0], c: 0xfff6e2, m: M.glow(0.6) }, 24); k.box(1.1, 3, 0.06, { p: [0, 2.6, 0.78], c: 0x150a08, m: M.glass }); k.cyl(0.32, 0.32, 0.1, { p: [0, 1.6, 0.84], r: [Math.PI / 2, 0, 0], c: 0xd4145a, m: M.glow(1.4) }, 18); }, vert: 'if(position.z>.8&&position.y<2.4)p.x+=sin(uTime*3.+b.y*6.)*.32;' });
  },
});
