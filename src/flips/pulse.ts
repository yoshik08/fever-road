import { M } from '../render/kit';
import { defineFlip } from './types';

const R = 9.5;
const RS = R.toFixed(1);

export default defineFlip({
  id: 'pulse',
  name: 'Inside Joke',
  tagline: 'you are somebody, but whose',
  twist: 'You are on an X-ray. Every heartbeat shoves you forward and sends a swell down the vessel: leave its crest to fly.',
  order: 15,
  car: 'pill',
  palette: { shade: 0, sunDir: [0, 0.2, -1], sun: 0x9adfff, sunPower: 0.5, ambient: 0.7, fog: 0x020a14, fogTint: 0.8, fogFar: 190, hazard: 0xff6a1a, edge: 0x9adfff, accent: 0xffb05a, road: 0x04101a },
  look: { shadows: 0x1a5a9a, highlights: 0xe8fbff, tint: 0.4, bloom: 0.95, saturation: 1.1, contrast: 1.25, grain: 1.8, vignette: 0.6, rays: 0 },
  sky: `float r=length(d.xy);vec3 c=vec3(.004,.012,.022);
    // The heart, a long way down the corridor
    vec2 q=vec2(d.x,-d.y+.02)/(.20+.035*uBeat.x);q.x=abs(q.x);float h=length(q-vec2(.42,-.32))-.52;h=min(h,max(abs(q.x)*.78+q.y*.62-.60,-q.y-.3));float g=exp(-max(h,0.)*5.);if(d.z<0.){float body=smoothstep(.04,-.04,h);if(body>0.)body*=.45+.35*fbm(q*4.+uTime*.3);c+=vec3(1.6,.42,.10)*(body+g*.35)*(.5+.9*uBeat.x*(1.-.6*uCalm));}return c;`,
  road: {
    halfWidth: Math.PI * R, edge: 'wrap', curl: 1 / R,
    shape: { yaw: 1.2, yawLen: 330, pitch: 0.6, pitchLen: 290, bank: 0 },
    height: {
      js: (x, s, t) => 1.35 * Math.pow(0.5 + 0.5 * Math.sin(s * 0.052 - t * 3.3), 4) + 0.3 * Math.sin((x * 3) / R + s * 0.04),
      glsl: `return 1.35*pow(.5+.5*sin(p.y*.052-uFt*3.3),4.)+.3*sin(p.x*3./${RS}+p.y*.04);`,
    },
    surface: `vec2 p=o.r.xz;float an=p.x/${RS};float n=fbm(vec2(sin(an),cos(an))*2.5+vec2(p.y*.06,p.y*.031));float fr=pow(1.-abs(dot(normalize(vN),o.v)),2.2);
      o.alb=vec3(.012,.03,.05);o.rough=.35;
      // Ribs: bright at their rims, hollow in the middle, like bone on film
      float s=p.y+3.2*cos(an)+1.2*n;float k=abs(fract(s/8.5)-.5)*8.5;float wd=.95+.35*cos(an);float rib=smoothstep(wd,wd-.25,k)*smoothstep(-.93,-.6,cos(an-PI)*-1.+.0);float rim=smoothstep(.30,.0,abs(k-wd+.22));vec3 bone=vec3(.62,.92,1.1);
      o.emi=bone*(rib*(.10+.10*n)+rim*rib*.55);
      // Spine along the roof
      float sp=abs(mod(an+PI*2.,PI*2.)-PI)*${RS};float v=abs(fract(p.y/4.2)-.5);float vb=smoothstep(2.4,2.1,sp+v*1.6)*smoothstep(.46,.40,v);o.emi+=bone*vb*(.22+.5*smoothstep(1.2,2.2,sp+v*1.6));
      float nv=smoothstep(.028,.0,abs(fbm(vec2(p.x*.14,p.y*.04)+3.)-.5));float sk=smoothstep(.88,1.,fract(p.y*.012-uTime*.8));o.emi+=mix(vec3(.10,.30,.45),vec3(1.8,.8,.25),sk)*nv*(.35+1.4*sk);
      float wv=pow(.5+.5*sin(p.y*.052-uFt*3.3),4.);o.emi+=vec3(1.,.42,.10)*wv*.16+vec3(.10,.28,.40)*fr*.5;`,
  },
  physics: { steer: 30, grip: 6.5, gravity: 38 },
  music: { bpm: 92, root: 36, scale: 'minor', pad: 'choir', bass: 'sub', lead: 'fm', arp: 'glass', drums: 'heart', density: 0.35, tone: 4200, reverb: 0.6, chords: [0, 0, 5, 3] },
  spawn: { weights: { single: 3, pair: 3, slalom: 2, gate: 1.6, rollers: 3, motes: 2.5, ramp: 1 }, spacing: 0.74 },
  bans: ['roll', 'flipped', 'negative'],
  captions: ['Turn left at the spleen.', 'That thumping is not the music. It is a bit the music.', 'You were told not to swallow that.'],
  tick(g) {
    const beat = (g.flip.t * 92) / 60;
    const ph = beat % 2;
    // lub, dub
    const kick = Math.exp(-ph * 7) + 0.7 * Math.exp(-Math.max(0, ph - 0.45) * 7) * (ph > 0.45 ? 1 : 0);
    g.flip.push = 0.94 + 0.36 * kick;
    if (Math.floor(beat / 2) !== g.flip.mem['b']) {
      g.flip.mem['b'] = Math.floor(beat / 2);
      if (g.flip.t > 2.2) g.events.push({ type: 'cue', name: 'surge' });
    }
  },
  build(w) {
    // Everything here is drawn as film: glowing rims, nothing solid
    const film = (c: string, k = 1): string => `float nv=abs(dot(normalize(o.n),o.v));o.alb=vec3(0.);o.metal=0.;o.rough=1.;o.emi=${c}*(pow(1.-nv,1.7)*${k.toFixed(2)}+.05);`;
    w.props({
      count: 150, loop: 340, blend: 'add',
      geo: (k) => k.lathe([[0.001, 0.12], [0.4, 0.15], [0.75, 0.3], [1, 0.16], [1, -0.16], [0.75, -0.3], [0.4, -0.15], [0.001, -0.12]], {}, 20),
      place: (_i, r) => ({ s: r.range(0, 340), x: 0, y: R, k: r.range(0.45, 1.15), yaw: r.range(0, 6) }),
      vert: 'float an=sd.x*TAU+uTime*(sd.y-.5)*.5,q=2.6+sd.z*3.6;a.y+=cos(an)*q;a.z+=sin(an)*q;float t=uTime*(1.+sd.x)+sd.y*9.;p.xy=rot(t)*p.xy;p.yz=rot(t*.6)*p.yz;n.xy=rot(t)*n.xy;n.yz=rot(t*.6)*n.yz;',
      frag: film('mix(vec3(.25,.65,.9),vec3(1.2,.4,.12),step(.8,o.sd.x))', 0.8),
    });
    // Swallowed over the years: spoon, key, toy horse, light bulb
    w.props({
      count: 26, loop: 620, blend: 'add',
      geo: (k) => { k.torus(1.5, 0.34, { p: [0, 3.4, 0] }, 8, 26); k.cyl(0.34, 0.34, 5, { p: [0, -0.6, 0] }, 12); k.box(1.5, 0.45, 0.5, { p: [0.7, -2.6, 0] }); k.box(1.1, 0.45, 0.5, { p: [0.55, -1.7, 0] }); },
      place: (_i, r) => ({ s: r.range(0, 620), x: 0, y: R, k: r.range(0.45, 0.9), yaw: r.range(0, 6) }),
      vert: 'float an=sd.x*TAU;a.y+=cos(an)*5.4;a.z+=sin(an)*5.4;float t=uTime*(.5+sd.y)+sd.z*9.;p.xy=rot(t)*p.xy;p.yz=rot(t*.6)*p.yz;n.xy=rot(t)*n.xy;n.yz=rot(t*.6)*n.yz;', frag: film('vec3(.9,1.1,1.2)', 1.1),
    });
    // Cartilage rings
    w.props({
      count: 16, loop: 640, fixed: true, blend: 'add', geo: (k) => k.torus(R - 0.2, 0.55, {}, 10, 64), place: (i) => ({ s: i * 40, x: 0, y: R }),
      vert: 'p.xy*=1.+.05*sin(atan(p.y,p.x)*5.+sd.x*9.)+.06*uBeat.x;', frag: film('vec3(.35,.8,1.)', 0.55),
    });
    w.weather({ count: 300, size: 0.07, box: [22, 22, 60], vel: [0, 0, 8], color: 0x9adfff, power: 1 });
    const hot = 'float nv=abs(dot(normalize(o.n),o.v));o.alb=vec3(.05,.015,.0);o.rough=.3;o.emi=vec3(1.4,.46,.08)*(pow(1.-nv,1.4)*1.2+.22);';
    w.skin('block', {
      // Safety pins, dice, a cocktail umbrella
      geo: (k) => { k.rbox(1.7, 1.7, 1.7, 0.28, { p: [0, 1.15, 0], r: [0.4, 0.6, 0.2] }, 3); for (const [x, y, z] of [[0, 1.15, 0], [0.45, 1.6, 0.3], [-0.45, 0.7, -0.3], [0.4, 0.7, 0.5], [-0.4, 1.6, -0.5]] as const) k.ball(0.17, { p: [x, y, z], m: M.glow(1) }, 8, 6); },
      frag: `${hot}if(vM.z>.5)o.emi=vec3(1.7,1.5,1.2);`, vert: 'p.y-=1.15;p.xy=rot(sin(uTime*2.+b.y*6.)*.3)*p.xy;p.y+=1.15;',
    });
    w.skin('tower', { geo: (k) => { k.cyl(0.24, 0.24, 5.4, { p: [0, 2.7, 0] }, 12); for (const x of [-0.75, -0.25, 0.25, 0.75]) k.capsule(0.12, 1.6, { p: [x, 6.7, 0] }, 4, 8); k.rbox(1.9, 0.8, 0.4, 0.2, { p: [0, 5.7, 0] }, 3); }, frag: hot });
    w.skin('roller', { geo: (k) => { k.torus(1.25, 0.24, { p: [0, 1.5, 0], r: [0, Math.PI / 2, 0] }, 8, 30); k.torus(0.8, 0.1, { p: [0, 1.5, 0], r: [0, Math.PI / 2, 0] }, 6, 26); k.cyl(1.2, 1.2, 0.12, { p: [0, 1.5, 0], r: [0, 0, Math.PI / 2] }, 26); }, frag: hot, vert: 'p.y-=1.5;p.yz=rot(-uTime*8.)*p.yz;n.yz=rot(-uTime*8.)*n.yz;p.y+=1.5;' });
  },
});
