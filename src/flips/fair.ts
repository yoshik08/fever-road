import { M } from '../render/kit';
import { defineFlip } from './types';

const BULBS = 'float bulb(float x,float sp){float i=floor(x);float f=fract(x)-.5;return smoothstep(.30,.12,abs(f))*(.35+1.1*step(.5,fract(i*.25-uTime*sp)));}';

export default defineFlip({
  id: 'fair',
  name: 'The Last Ride',
  tagline: 'the fair left in October. nobody told the rides',
  twist: 'It is a roller coaster. Slow to the top, very fast down. Jump on the way over a crest and you fly.',
  order: 4.5,
  car: 'ball',
  palette: { sunDir: [-0.4, 0.45, -0.8], sun: 0xffb46a, sunPower: 0.7, ambient: 1, fog: 0x1a0a34, fogTint: 0.35, fogFar: 380, hazard: 0xff2f5e, edge: 0xffd23b, accent: 0x4ff0ff, road: 0x4a1a2a },
  look: { exposure: 0.86, shadows: 0x3a1a8a, highlights: 0xffe0a8, tint: 0.28, bloom: 0.78, contrast: 1.16, saturation: 1.14, rays: 0.2 },
  sky: `float y=d.y,a=atan(d.x,-d.z);vec3 c=mix(vec3(.34,.10,.30),vec3(.035,.018,.13),smoothstep(-.02,.45,y));c=mix(c,vec3(.006,.005,.03),smoothstep(.4,1.,y));c+=stars(d,80.,.06)*1.5*smoothstep(.12,.5,y);
    // Searchlights, and the glow of a town that has gone to bed
    for(int i=0;i<4;i++){float f=float(i);float an=-1.5+f*1.05+.35*sin(uTime*.35+f*2.);float w=abs(a-an-(y*.25)*sin(uTime*.35+f*2.));c+=mix(vec3(.55,.75,1.),vec3(1.,.6,.8),f*.33)*smoothstep(.030+y*.03,.0,w)*smoothstep(-.02,.1,y)*smoothstep(.95,.1,y)*.16;}
    if(y<.45){float cl=fbm(vec2(a*2.4,y*8.+uTime*.01));c+=vec3(.5,.16,.3)*smoothstep(.55,.9,cl)*smoothstep(.45,.0,y)*.4;}return c;`,
  road: {
    halfWidth: 7.5, edge: 'rail', thickness: 0.5,
    shape: { yaw: 0.6, yawLen: 460, pitch: 0.46, pitchLen: 330, bank: 1.7, features: { loop: 0.7, drop: 0.6 } },
    lib: BULBS,
    surface: `vec2 p=o.r.xz;float pl=floor(p.y/.62);float f=fract(p.y/.62);float g=fbm(vec2(p.x*1.2+h11(pl)*9.,p.y*9.));o.alb=mix(vec3(.30,.08,.10),vec3(.46,.15,.13),h11(pl+3.))*(.6+.6*g);o.alb*=smoothstep(.0,.07,f)*smoothstep(1.,.93,f)*.75+.25;o.rough=.42;
      // Two rails and a chain that hauls you up
      float r=abs(abs(p.x)-2.6);o.alb=mix(o.alb,vec3(.72,.74,.80),smoothstep(.17,.13,r));o.metal=smoothstep(.17,.13,r);o.rough=mix(o.rough,.16,o.metal);o.n=normalize(vec3((abs(p.x)-2.6)*sign(p.x)*3.*o.metal,1.,0.));
      float ch=smoothstep(.16,.12,abs(p.x))*step(.35,fract(p.y*1.6-uTime*3.));o.alb=mix(o.alb,vec3(.12),ch);o.emi+=vec3(1.,.78,.35)*bulb(p.y*.9,1.6)*smoothstep(.16,.08,abs(abs(p.x)-6.6))*1.8;`,
  },
  physics: { grip: 10, speed: 1.02 },
  music: { bpm: 140, root: 43, scale: 'harmonic', pad: 'organ', bass: 'brass', lead: 'organ', arp: 'music-box', drums: 'waltz', density: 0.65, reverb: 0.4, chords: [0, 4, 3, 4] },
  spawn: { weights: { single: 2, pair: 2.4, gate: 2, hurdle: 2, movers: 2, motes: 2.4, pads: 1.6, slalom: 1.6, ramp: 1 }, spacing: 1.08 },
  captions: ['You must be this tall to stop.', 'Keep your hands, arms and childhood inside the car.', 'The horses are only resting.', 'It smells of onions and Thursday.'],
  tick(g) {
    // The chain lets go at the top.
    const { climb } = g.flip.course.feel(g.car.s);
    g.flip.push = Math.min(1.45, Math.max(0.72, 1 - climb * 1.35));
  },
  build(w) {
    const wheel = 'float an=uTime*.16*(sd.x<.5?1.:-1.);if(aMat.w>.0005&&aMat.w<.0015){p.y-=17.;p.xy=rot(an)*p.xy;p.y+=17.;}else if(aMat.w>.0015&&aMat.w<.0025){float i=floor(pow(aCol.b,.4545)*15.94+.5);vec2 c=vec2(cos(i*.5236),sin(i*.5236))*14.5;vec2 c2=rot(an)*c;p.xy=p.xy-c+c2;}';
    // Big wheels, turning slowly for nobody
    w.props({
      count: 7, loop: 760, fixed: true,
      geo: (k) => {
        const rim = { c: 0xe8e4f0, m: [0.6, 0.3, 0, 0.001] as const };
        for (const z of [-1.1, 1.1]) {
          k.torus(14.5, 0.22, { ...rim, p: [0, 17, z] }, 6, 72);
          k.torus(9, 0.12, { ...rim, p: [0, 17, z] }, 5, 56);
          for (let i = 0; i < 12; i++) k.box(0.14, 29, 0.14, { ...rim, p: [0, 17, z], r: [0, 0, (i / 12) * Math.PI] });
          for (let i = 0; i < 48; i++) k.ball(0.3, { p: [Math.cos((i / 48) * 6.2832) * 14.5, 17 + Math.sin((i / 48) * 6.2832) * 14.5, z * 1.25], c: [0xffd23b, 0xff2f5e, 0x4ff0ff][i % 3] as number, m: [0, 0.6, 2.4, 0.001] }, 6, 5);
        }
        for (let i = 0; i < 12; i++) {
          const a = i * 0.5236;
          const [x, y] = [Math.cos(a) * 14.5, 17 + Math.sin(a) * 14.5];
          const c = (([0xff, 0xff, 0x4f][i % 3] as number) << 16) | (([0x30, 0xd2, 0xd0][i % 3] as number) << 8) | (i * 16);
          k.lathe([[0.001, -1.4], [1.1, -1.3], [1.3, -0.5], [1.35, -0.3]], { p: [x, y - 0.4, 0], c, m: [0, 0.4, 0.25, 0.002] }, 14);
          k.cone(1.6, 0.9, { p: [x, y + 1.2, 0], c, m: [0, 0.4, 0.25, 0.002] }, 14);
        }
        for (const s of [-1, 1]) for (const z of [-2.2, 2.2]) k.cyl(0.35, 0.55, 19.5, { p: [s * 4.4, 8.4, z], r: [0, 0, s * 0.27], c: 0x8a1a3a, m: M.gloss }, 10);
        k.cyl(1.2, 1.2, 5, { p: [0, 17, 0], r: [Math.PI / 2, 0, 0], c: 0xffd23b, m: M.glow(1.2) }, 20);
      },
      place: (i, r) => ({ s: i * 108 + r.range(0, 30), x: (i % 2 ? 1 : -1) * r.range(38, 74), y: -16, k: r.range(0.9, 1.5), yaw: (i % 2 ? -1 : 1) * r.range(0.3, 0.9) }),
      vert: wheel, frag: 'o.irid=0.;if(vM.z>2.)o.emi*=.35+1.2*step(.5,fract(o.sd.y*9.+o.l.x*.07+o.l.y*.05-uTime*.9))+.4*uBeat.x;o.fog=.7;',
    });
    // Tents
    w.props({
      count: 70, loop: 620,
      geo: (k) => { k.lathe([[6.2, 0], [6, 4.4], [6.7, 4.5], [3.2, 7], [0.5, 10.6], [0.001, 11]], { c: 0xffffff, m: M.matte }, 28); k.cyl(0.07, 0.07, 2, { p: [0, 11.8, 0], c: 0xffd23b, m: M.gold }, 6); k.ext([[0, 0], [1.8, 0.4], [0, 0.9]], 0.05, 0, { p: [0.05, 11.9, 0], c: 0xff2f5e, m: M.glow(0.7) }); },
      place: (_i, r) => ({ s: r.range(0, 620), x: r.sign() * r.range(18, 100), y: r.range(-17, -13), k: r.range(0.8, 1.9), yaw: r.range(0, 6) }),
      lib: BULBS, frag: 'if(vM.z<.1){float an=atan(o.l.z,o.l.x);float st=step(.5,fract(an*2.228));vec3 c=pal(floor(o.sd.x*5.)*.21+.02)*.5+.35;o.alb=mix(vec3(.90,.86,.78),c,st)*.85;o.emi=o.alb*vec3(1.,.62,.30)*.30*smoothstep(11.,0.,o.l.y);o.emi+=vec3(1.,.75,.35)*bulb(an*9.,1.2)*smoothstep(.28,.1,abs(o.l.y-4.5))*2.2;}',
    });
    // A carousel that has slipped its pole: the horses run beside you
    w.props({
      count: 60, loop: 420,
      geo: (k) => {
        const c = { c: 0xffffff, m: M.gloss };
        k.loft([{ z: 1.4, w: 0.3, y0: 1.6, y1: 2.5 }, { z: 0.7, w: 0.58, y0: 1.25, y1: 2.75 }, { z: -0.5, w: 0.54, y0: 1.35, y1: 2.7 }, { z: -1.2, w: 0.4, y0: 1.7, y1: 2.9 }], c, 18, 5);
        k.loft([{ z: -0.95, w: 0.32, y0: 2.0, y1: 3.0 }, { z: -1.5, w: 0.27, y0: 2.7, y1: 3.7 }, { z: -1.9, w: 0.25, y0: 3.2, y1: 4.0 }, { z: -2.6, w: 0.16, y0: 2.95, y1: 3.4 }], c, 14, 5);
        for (const s of [-1, 1]) {
          for (const [z, r] of [[-0.9, -0.7], [1.1, 0.7]] as const) { k.capsule(0.16, 1.0, { ...c, p: [s * 0.32, 1.15, z + r * 0.35], r: [r, 0, 0] }, 5, 10); k.capsule(0.12, 0.7, { ...c, p: [s * 0.32, 0.45, z + r * 1.05], r: [-r * 0.7, 0, 0] }, 5, 10); }
          k.cone(0.09, 0.36, { ...c, p: [s * 0.13, 4.15, -1.75] }, 8); k.ball(0.07, { p: [s * 0.22, 3.62, -2.05], c: 0x1a0a14, m: M.gloss }, 8, 6);
        }
        for (let i = 0; i < 8; i++) k.ball(0.22, { p: [0, 3.95 - i * 0.2, -1.55 + i * 0.13], s: [0.5, 1, 1], c: 0xffd23b, m: M.gold }, 8, 6);
        k.rbox(0.9, 0.24, 0.9, 0.1, { p: [0, 2.82, 0.1], c: 0xff2f5e, m: M.gloss }); k.tube([[0, 2.4, 1.4], [0, 2.2, 2.0], [0, 1.4, 2.2]], 0.16, { c: 0xffd23b, m: M.gold }, 10, 7);
        k.cyl(0.09, 0.09, 9, { p: [0, 4.2, 0.1], c: 0xffd36a, m: M.gold }, 10);
      },
      place: (i, r) => ({ s: r.range(0, 420), x: (i % 2 ? 1 : -1) * r.range(10.5, 17), y: r.range(-0.5, 1.5), k: r.range(0.9, 1.35), yaw: r.range(-0.15, 0.15) }),
      vert: 'float t=uTime*2.6+sd.x*TAU;a.z+=sin(t)*1.1;p.yz=rot(cos(t)*.10)*p.yz;a.x+=mod(uTime*9.*(.6+.6*sd.y),420.)*0.;', frag: 'if(o.alb.g>.9){vec3 c=pal(floor(o.sd.x*6.)*.17+.05)*.35+.6;o.alb=c;}o.emi+=o.alb*.12;',
    });
    // Everything the track stands on
    w.props({ count: 86, loop: 516, fixed: true, geo: (k) => { for (const s of [-1, 1]) { k.cyl(0.24, 0.3, 40, { p: [s * 7.2, -20.5, 0], c: 0xe8dcc8, m: M.satin }, 8); k.cyl(0.13, 0.13, 20, { p: [0, -8 - (s + 1) * 6, 0], r: [0, 0, s * 0.82], c: 0xe8dcc8, m: M.satin }, 6); } k.box(15.4, 0.4, 0.5, { p: [0, -0.75, 0], c: 0xe8dcc8, m: M.satin }); }, place: (i) => ({ s: i * 6, x: 0, y: 0 }) });
    w.terrain({ width: 300, columns: 60, sink: -19, height: 'return -17.+3.*fbm(p*.03);', surface: 'vec2 p=o.r.xz;float g=vn(p*2.);o.alb=vec3(.09,.05,.09)*(.6+.7*g);o.rough=.7;vec2 id=floor(p/3.4);vec2 f=fract(p/3.4)-.5;float on=step(.80,h21(id));o.emi=pal(h21(id+3.)*.8)*smoothstep(.16,.0,length(f))*on*(1.2+uBeat.x);' });
    w.weather({ count: 260, size: 0.13, box: [70, 34, 100], vel: [0.8, -1.0, 0], color: 0xffffff, power: 0.9, frag: 'vec2 p=rot(r.w*6.+uTime*(1.+r.x*3.))*q;p.x/=max(abs(cos(uTime*3.+r.y*20.)),.15);float a=smoothstep(.04,-.04,max(abs(p.x)-.4,abs(p.y)-.55));return vec4((pal(floor(r.z*6.)*.17)*.6+.3)*a*.9,a*.9);' });
    w.skin('block', { geo: (k) => { k.cyl(1.25, 1.05, 1.0, { p: [0, 0.55, 0], c: 0xff2f5e, m: M.gloss }, 26); k.torus(1.25, 0.12, { p: [0, 1.05, 0], r: [Math.PI / 2, 0, 0], c: 0xffd23b, m: M.glow(1.6) }, 8, 30); k.torus(0.95, 0.34, { p: [0, 1.6, 0.1], r: [1.2, 0, 0], c: 0xf0a0b8, m: M.gloss }, 12, 28); k.torus(0.95, 0.36, { p: [0.05, 1.66, 0.12], r: [1.2, 0, 0.1], c: 0xff5a9a, m: M.gloss }, 12, 28, 5.2); } });
    w.skin('tower', { geo: (k) => { k.cyl(0.14, 0.14, 6.2, { p: [0, 3.1, 0], c: 0xfff3dc, m: M.gloss }, 10); for (const [x, y, z, c] of [[0, 6.6, 0, 0xff2f5e], [0.75, 6.0, 0.3, 0x4ff0ff], [-0.7, 6.1, -0.2, 0xffd23b], [0.1, 5.5, 0.7, 0x9a5aff]] as const) k.ball(0.8, { p: [x, y, z], s: [1, 1.15, 1], c, m: [0.1, 0.12, 0.35, 0.2] }, 18, 14); k.cyl(0.5, 0.7, 0.5, { p: [0, 0.25, 0], c: 0xff2f5e, m: M.glow(0.8) }, 18); }, vert: 'if(p.y>4.5)p.x+=sin(uTime*2.+b.y*9.)*.2;' });
    w.skin('mover', { geo: (k) => { k.loft([{ z: -1.4, w: 0.6, y0: 0.3, y1: 0.8, n: 3 }, { z: -0.7, w: 0.95, y0: 0.2, y1: 1.1, n: 3 }, { z: 0.8, w: 0.95, y0: 0.2, y1: 1.2, n: 3 }, { z: 1.4, w: 0.7, y0: 0.3, y1: 1.0, n: 3 }], { c: 0x9a5aff, m: M.paint }, 24, 5); k.torus(1.15, 0.2, { p: [0, 0.42, 0], r: [Math.PI / 2, 0, 0], s: [1, 1.35, 1], c: 0x15101c, m: M.rubber }, 10, 32); k.rbox(1.2, 0.8, 0.25, 0.1, { p: [0, 1.4, 0.8], c: 0xff2f5e, m: M.gloss }); k.cyl(0.05, 0.05, 3.6, { p: [0, 2.8, 1.2], r: [-0.15, 0, 0], c: 0xc8ccd6, m: M.chrome }, 6); k.ball(0.16, { p: [0, 4.6, 1.45], c: 0x4ff0ff, m: M.glow(5) }, 8, 6); }, vert: 'p.xz=rot(uTime*2.4+b.y*9.)*p.xz;' });
    w.skin('bar', { geo: (k, hw) => { k.cyl(0.24, 0.24, hw * 2, { p: [0, 0.7, 0], r: [0, 0, Math.PI / 2], c: 0xffffff, m: M.gloss }, 14, 30); for (const s of [-1, 0, 1]) k.cyl(0.16, 0.24, 0.8, { p: [s * (hw - 0.4), 0.35, 0], c: 0xffd23b, m: M.gold }, 12); }, frag: 'if(o.alb.b>.9){float s=step(.5,fract(o.l.x*.6+atan(o.l.y-.7,o.l.z)*.159));o.alb=mix(vec3(.95,.92,.88),vec3(1.,.10,.22),s);o.emi=o.alb*(.25+.6*s);}' });
  },
});
