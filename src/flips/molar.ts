import { M, tunnel } from '../render/kit';
import { defineFlip } from './types';

export default defineFlip({
  id: 'molar',
  name: 'Open Wide',
  tagline: 'this will not hurt the road at all',
  twist: 'A bite runs down the jaw towards you. Be in the gaps between teeth when it arrives.',
  order: 14,
  car: 'skate',
  palette: { sunDir: [0, 0.5, -1], sun: 0xffe8dc, sunPower: 1.2, ambient: 0.85, fog: 0x5a0a1c, fogTint: 0.55, fogFar: 200, hazard: 0x24e0ff, edge: 0xfff0e0, accent: 0x9affea, road: 0xc83a4e },
  look: { exposure: 0.82, shadows: 0x8a1040, highlights: 0xffd8cc, tint: 0.3, bloom: 0.5, saturation: 1.12, rays: 0.4 },
  sky: `float y=d.y,a=atan(d.x,-d.z);vec3 p=d*3.+vec3(0.,0.,uTime*.1);float n=fbm(p*1.5);vec3 c=mix(vec3(.10,.01,.05),vec3(.30,.05,.10),n);float rg=sin(d.z*26.+n*5.+sin(d.x*4.)*2.);c*=.8+.28*rg*step(0.,y);float th=length(d.xy-vec2(0.,.12));c=mix(c,vec3(.03,.0,.01),smoothstep(.34,.12,th)*step(d.z,0.));
    float uv=smoothstep(.05,.035,length(vec2(d.x*1.3,max(d.y-.12,-.1)-.05+.02*sin(uTime*2.)))) *step(d.z,0.);c=mix(c,vec3(.95,.25,.28),uv);return c;`,
  road: {
    halfWidth: 8.5, edge: 'rail', curl: 0.018, thickness: 2,
    shape: { yaw: 0.9, yawLen: 400, pitch: 0.26, pitchLen: 260, bank: 0.6 },
    height: { js: (x, s, t) => 0.45 * Math.sin(s * 0.06 - t * 2.4) - 0.35 * Math.exp(-x * x * 0.35), glsl: 'return .45*sin(p.y*.06-uFt*2.4)-.35*exp(-p.x*p.x*.35);' },
    surface: `vec2 p=o.r.xz;vec3 v=voro(p*1.5);float n=fbm(p*.4);o.alb=mix(vec3(.26,.03,.09),vec3(.66,.16,.22),smoothstep(.5,.1,v.x))*(.75+.5*n);o.rough=.28;float bump=smoothstep(.55,.1,v.x);vec2 g=vec2(dFdx(bump),dFdy(bump));o.n=normalize(vec3(-g.x*.9,1.,g.y*.9));o.alb=mix(o.alb,vec3(.42,.04,.08),smoothstep(.35,.0,abs(p.x)));o.emi=vec3(.35,.03,.05)*(.25+.3*uBeat.x);o.edge=.7;`,
  },
  music: { bpm: 126, root: 48, scale: 'octatonic', pad: 'reed', bass: 'fm', lead: 'music-box', arp: 'square', drums: 'march', density: 0.6, reverb: 0.4, chords: [0, 3, 1, 4] },
  spawn: { weights: { slams: 4, single: 2, pair: 2, slalom: 2, hurdle: 2, gate: 1.4, motes: 2, ramp: 1 } },
  captions: ['When did you last floss the horizon?', 'Rinse. Spit. Accelerate.', 'It is only a small mouth from the outside.'],
  hazard(e, g) {
    // One travelling bite instead of independent hammers.
    if (e.kind !== 'slam') return;
    const u = (((g.flip.t * 0.62 + e.s * 0.006) % 1) + 1) % 1;
    e.y = u < 0.46 ? 6.4 : u < 0.55 ? 6.4 * (1 - ((u - 0.46) / 0.09) ** 2) : u < 0.76 ? 0 : 6.4 * ((u - 0.76) / 0.24);
  },
  build(w) {
    const bite = 'float bu=fract(uFt*.62+a.x*.006);float jaw=bu<.46?1.:bu<.55?1.-pow((bu-.46)/.09,2.):bu<.76?0.:(bu-.76)/.24;';
    const tooth = (k: import('../render/kit').Kit): void => {
      k.loft([{ z: 0, w: 2.2, y0: -2.1, y1: 2.1, n: 3.4 }, { z: 2.4, w: 2.5, y0: -2.4, y1: 2.4, n: 3.4 }, { z: 4.6, w: 2.3, y0: -2.2, y1: 2.2, n: 3 }, { z: 5.4, w: 1.4, y0: -1.3, y1: 1.3, n: 2.6 }], { r: [-Math.PI / 2, 0, 0], c: 0xfff6e6, m: [0, 0.12, 0, 0.08] }, 24, 5);
      for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) k.ball(0.95, { p: [x * 0.95, 5, z * 0.95], c: 0xfff6e6, m: [0, 0.12, 0, 0.08] }, 12, 8);
    };
    // Lower teeth stand in the gums, upper teeth come down with the bite
    w.props({ count: 104, loop: 520, fixed: true, geo: tooth, place: (i) => ({ s: Math.floor(i / 2) * 10, x: i % 2 ? 13.4 : -13.4, y: -0.8, k: 0.9 }), vert: 'p*=.9+.25*sd.x;p.xy=rot((sd.y-.5)*.25)*p.xy;', frag: 'o.alb=mix(o.alb,vec3(.95,.82,.5),smoothstep(3.,.0,o.l.y)*.5);o.emi=o.alb*vec3(.42,.46,.46)*(.45+.55*max(dot(o.n,o.v),0.));if(o.sd.z>.93){o.alb=vec3(1.,.72,.25);o.metal=1.;o.rough=.15;}' });
    w.props({ count: 104, loop: 520, fixed: true, geo: (k) => k.at([0, 0, 0], [Math.PI, 0, 0], 1, tooth), place: (i) => ({ s: Math.floor(i / 2) * 10 + 5, x: i % 2 ? 13.4 : -13.4, y: 13, k: 0.9 }), vert: `${bite}a.z=10.2+jaw*5.2;p*=.9+.25*sd.x;`, frag: 'o.alb=mix(o.alb,vec3(.95,.82,.5),smoothstep(-3.,.0,o.l.y)*.5);o.emi=o.alb*vec3(.42,.46,.46)*(.45+.55*max(dot(o.n,o.v),0.));' });
    // Gums, cheeks and palate as one ribbed tunnel
    w.props({
      count: 65, loop: 520, fixed: true, double: true, bendy: true,
      geo: (k) => k.add(tunnel(17.5, 8.2, 40, 4), { p: [0, 4, 0], m: [0, 0.26, 0, 0.05], c: 0xb02a3c }),
      place: (i) => ({ s: i * 8, x: 0 }),
      vert: `${bite}float top=smoothstep(0.,9.,p.y-4.);p.y+=top*(jaw*4.6-3.4);float w=sin(p.z*.7854)*.7+(vn(vec2(atan(p.y-4.,p.x)*5.,(a.x-p.z)*.25))-.5)*1.6;p.xy+=normalize(vec2(p.x,p.y-4.))*w;u.x=w;`,
      frag: 'float n=fbm(vec2(atan(o.l.y-4.,o.l.x)*5.,o.r.z*.18));o.alb=mix(vec3(.20,.02,.07),vec3(.62,.17,.22),n);float ve=smoothstep(.03,.0,abs(fbm(vec2(atan(o.l.y-4.,o.l.x)*3.,o.r.z*.07)+3.)-.5));o.alb=mix(o.alb,vec3(.35,.02,.18),ve*.6);o.emi=vec3(.25,.02,.03)*.6;',
    });
    w.weather({ count: 220, size: 0.1, box: [36, 22, 60], vel: [0, -1.4, 0], color: 0xd8fff6, power: 1.3, stretch: 2 });
    w.skin('slam', { geo: (k) => k.at([0, 3.2, 0], [Math.PI, 0, 0], 0.62, tooth), frag: 'o.alb=vec3(.98,.95,.88);o.emi=uHaz*smoothstep(1.4,.0,o.l.y)*.7;' });
    w.skin('block', { geo: (k) => { k.at([0, 0, 0], [0, 0, 0], 0.42, tooth); k.ball(0.42, { p: [0.4, 2.0, 0.5], c: 0x150a08, m: M.matte }, 12, 8); k.torus(1.05, 0.08, { p: [0, 0.35, 0], r: [Math.PI / 2, 0, 0], c: 0x24e0ff, m: M.glow(2) }, 6, 26); } });
    w.skin('tower', { geo: (k) => { k.cyl(0.3, 0.42, 6, { p: [0, 3, 0], c: 0x24b8d8, m: M.gloss }, 14); for (let j = 0; j < 4; j++) for (let i = 0; i < 5; i++) k.box(0.13, 1.0, 0.13, { p: [0.75, 5 + j * 0.35, -0.5 + i * 0.25], r: [0, 0, 1.57], c: i % 2 ? 0x24e0ff : 0xffffff, m: M.glow(0.8) }); k.rbox(0.5, 2, 1.5, 0.2, { p: [0.15, 5.6, 0], c: 0x24b8d8, m: M.gloss }); }, vert: 'p.xz=rot(b.y*6.)*p.xz;p.x+=sin(uTime*16.)*.06*(1.-uCalm);' });
    w.skin('bar', { geo: (k, hw) => { k.tube([[-hw, 1.0, 0], [-hw * 0.5, 0.6, 0], [0, 0.55, 0], [hw * 0.5, 0.6, 0], [hw, 1.0, 0]], 0.1, { c: 0xdfe6ee, m: M.chrome }, 40, 8); for (let x = -hw + 0.8; x < hw; x += 1.5) { k.rbox(0.55, 0.55, 0.3, 0.08, { p: [x, 0.6, 0.06], c: 0xdfe6ee, m: M.chrome }); k.torus(0.3, 0.06, { p: [x, 0.6, 0.24], c: 0x24e0ff, m: M.glow(1.8) }, 6, 14); } } });
  },
});
