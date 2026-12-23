import { M } from '../render/kit';
import { defineFlip } from './types';

/** Animals drawn by joining dots: points in metres, then which of them are joined. */
const SHAPES: readonly { at: readonly [number, number][]; join: readonly [number, number][]; legs: readonly number[] }[] = [
  // Bear
  { at: [[-7, 6], [-9.5, 8.5], [-8.5, 10.5], [-6, 9.5], [-3, 9], [2, 9.4], [6, 8], [7, 5.5], [5.5, 0], [3.5, 4.6], [-3, 4.2], [-4, 0], [-6, 0], [7.6, 0]], join: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [7, 9], [9, 10], [10, 0], [9, 8], [7, 13], [10, 11], [0, 12], [3, 0]], legs: [8, 11, 12, 13] },
  // Stag
  { at: [[-6, 9], [-8.4, 9.6], [-6.6, 11], [-5, 13.6], [-7.4, 15], [-3.6, 15.4], [-3.4, 7], [3, 7.4], [5.4, 8.6], [4.4, 5.2], [-2.6, 4.8], [5.2, 0], [3.4, 0], [-1.8, 0], [-3.6, 0]], join: [[1, 0], [1, 2], [2, 0], [2, 3], [3, 4], [3, 5], [0, 6], [6, 7], [7, 8], [7, 9], [9, 10], [10, 6], [9, 11], [9, 12], [10, 13], [10, 14]], legs: [11, 12, 13, 14] },
  // Whale
  { at: [[-11, 6], [-9, 9], [-3, 10], [4, 8.4], [9, 7.6], [12, 10.6], [13.4, 7.4], [6, 5.4], [-1, 3.6], [-8, 3.8], [-3, 1.2], [0.6, 5.2], [-6, 12.6], [-8, 13]], join: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [4, 6], [4, 7], [7, 8], [8, 9], [9, 0], [8, 10], [10, 11], [1, 12], [1, 13]], legs: [10] },
  // Hare
  { at: [[-5, 6.4], [-6.8, 5.4], [-4.6, 11], [-3.4, 10.6], [-3.4, 6.8], [-1, 5], [3, 6.4], [5, 4.4], [5.8, 5.2], [4.4, 1.6], [1, 0], [6, 0], [-2, 2.4], [-3.6, 0]], join: [[1, 0], [0, 2], [2, 4], [4, 3], [3, 0], [4, 5], [5, 6], [6, 7], [7, 8], [7, 9], [9, 10], [9, 11], [5, 12], [12, 13], [1, 4]], legs: [10, 11, 13] },
];

export default defineFlip({
  id: 'stars',
  name: 'Ceiling, With Stars',
  tagline: 'ninety-nine pence a packet. they still work',
  twist: 'Join the dots. Every tenth light in a row draws a line, and a line is worth a wish.',
  order: 7.5,
  car: 'moth',
  palette: { sunDir: [0.5, 0.35, -0.8], sun: 0xc8ffd8, sunPower: 0.55, ambient: 1, fog: 0x050b1e, fogTint: 0.4, fogFar: 420, hazard: 0xff5a9a, edge: 0x9affc8, accent: 0xd8ffb0, road: 0x081020 },
  look: { exposure: 0.92, shadows: 0x1a4a9a, highlights: 0xe8ffe0, tint: 0.3, bloom: 0.85, contrast: 1.12, saturation: 1.05, vignette: 0.5, rays: 0.15 },
  sky: `float y=d.y,a=atan(d.x,-d.z);vec3 c=mix(vec3(.020,.055,.12),vec3(.006,.012,.045),smoothstep(-.1,.7,y));
    // Plaster, with a crack across it, and the Milky Way where the damp got in
    float cr=abs(y-.46-.10*sin(a*2.1)-.05*fbm(vec2(a*6.,2.)));c*=.86+.22*fbm(vec2(a*9.,y*14.));c*=1.-.5*smoothstep(.006,.0,cr);float mw=smoothstep(.34,.0,abs(y-.30-.22*sin(a+.6)));float n=fbm(vec3(d.xz*4.,y*4.));c+=mix(vec3(.10,.22,.42),vec3(.30,.20,.42),n)*mw*pow(n,1.6)*1.3;c+=stars(d,70.,.07)*vec3(.8,1.,.9)*2.2+stars(d.zxy,150.,.10)*.7*(1.+2.*mw);
    // Stick-on stars: five points, faintly green
    vec2 q=vec2(a*4.2,y*5.2);vec2 id=floor(q),f=fract(q)-.5-(h22(floor(q))-.5)*.5;float an=atan(f.y,f.x)+h21(id)*6.;float r=length(f);float k=cos(an*5.)*.5+.5;float st=smoothstep(.02,-.01,r-(.055+.06*k*k)*(.6+.6*h21(id+4.)));c+=vec3(.62,1.,.55)*st*step(.55,h21(id+9.))*smoothstep(-.02,.1,y)*(.75+.25*sin(uTime*1.3+h21(id)*30.))*1.3;return c;`,
  road: {
    halfWidth: 8, edge: 'void', thickness: 0.12,
    shape: { yaw: 0.85, yawLen: 520, pitch: 0.26, pitchLen: 380, bank: 1.4, features: { corkscrew: 0.5 } },
    surface: `vec2 p=o.r.xz;float n=fbm(p*vec2(.12,.05)+3.);o.alb=mix(vec3(.006,.012,.03),vec3(.02,.05,.10),n);o.rough=.05;o.metal=.35;
      // Dots, and the lines between them, drawn just before you get there
      vec2 cell=vec2(4.,7.);vec2 g=p/cell;vec2 id=floor(g);float best=0.;float ln=0.;vec2 here=(id+.5+(h22(id)-.5)*.6)*cell;float ah=p.y-uCar.z;float draw=smoothstep(95.,60.,ah);
      for(int i=0;i<4;i++){vec2 o2=i==0?vec2(0.,0.):i==1?vec2(1.,0.):i==2?vec2(0.,1.):vec2(-1.,1.);vec2 j=id+o2;vec2 q=(j+.5+(h22(j)-.5)*.6)*cell;best=max(best,smoothstep(.22,.05,length(p-q)));if(i>0&&h21(j*1.7+id)>.42){vec2 e=q-here,w=p-here;float t=sat(dot(w,e)/dot(e,e));ln=max(ln,smoothstep(.075,.025,length(w-e*t))*step(t,draw*1.05));}}
      o.emi=vec3(.62,1.,.70)*best*2.4+vec3(.35,.80,.85)*ln*.75*draw;o.emi+=vec3(.20,.55,.5)*.05;`,
  },
  physics: { gravity: 30, glide: 0.45, jump: 15 },
  music: { bpm: 84, root: 52, scale: 'lydian', pad: 'choir', bass: 'sub', lead: 'music-box', arp: 'glass', drums: 'half', density: 0.5, reverb: 0.85, chords: [0, 4, 1, 5] },
  spawn: { weights: { motes: 5, single: 2, pair: 2, ramp: 2, gate: 1.4, movers: 1.6, bridge: 1.6, gap: 1.2 } },
  captions: ['That one is a bear. That one is a different bear.', 'They came off on the ceiling of the next house as well.', 'Do not wish out loud.', 'It is only paint up there. It is only paint.'],
  pickup(e, g) {
    if (e.kind !== 'mote') return;
    const m = g.flip.mem;
    m['row'] = g.flip.t - (m['at'] ?? -9) < 1.6 ? (m['row'] ?? 0) + 1 : 1;
    m['at'] = g.flip.t;
    if ((m['row'] as number) % 10 === 0) {
      m['wish'] = g.flip.t;
      g.link(900);
      g.car.boost = Math.min(1, g.car.boost + 0.35);
      g.events.push({ type: 'cue', name: 'secret' });
    }
  },
  update(w) {
    const at = w.sim?.flip.mem['wish'];
    const t = at === undefined ? 9 : w.view.flipTime - at;
    w.mem.x = t < 1.6 ? 1 - t / 1.6 : 0;
  },
  build(w) {
    // The animals walk along with you, one kind per set
    SHAPES.forEach((sh, n) => {
      w.props({
        count: 5, loop: 900, fixed: true, blend: 'add', double: true,
        geo: (k) => {
          for (const [i, [x, y]] of sh.at.entries()) {
            k.poly('octa', i % 3 === 0 ? 0.34 : 0.24, { p: [x, y, 0], m: M.glow(1), s: [1, 1.5, 1] });
            k.poly('octa', i % 3 === 0 ? 0.34 : 0.24, { p: [x, y, 0], m: M.glow(1), s: [1.5, 1, 1], r: [0, 0, 0.785] });
          }
          for (const [i, j] of sh.join) {
            const [a, b] = [sh.at[i], sh.at[j]] as [[number, number], [number, number]];
            const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
            k.slab(len, 0.075, 0.075, 6, 1, 1, { p: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 0], r: [0, 0, Math.atan2(b[1] - a[1], b[0] - a[0])], m: M.glow(0.4) });
          }
        },
        place: (i, r) => ({ s: i * 180 + n * 45 + r.range(0, 20), x: ((i + n) % 2 ? 1 : -1) * r.range(30, 62), y: r.range(-10, 6), k: r.range(1.6, 3), yaw: ((i + n) % 2 ? -1 : 1) * r.range(0.35, 0.8) }),
        vert: n === 2
          ? 'p.y+=sin(uTime*.7+p.x*.28+sd.x*9.)*1.1;a.z+=sin(uTime*.35+sd.y*9.)*5.;'
          : 'float lg=smoothstep(4.6,0.,p.y);p.x+=sin(uTime*2.2+floor(p.x*.7)*2.1+sd.x*9.)*1.3*lg;p.y+=abs(sin(uTime*2.2+sd.x*9.))*.35*(1.-lg);if(p.x<-4.5)p.y+=sin(uTime*1.1+sd.y*9.)*.5;',
        frag: 'float tw=.7+.3*sin(uTime*3.+o.l.x*3.+o.l.y*5.);vec3 c=mix(vec3(.55,.95,1.),vec3(.75,1.,.62),o.sd.z);o.alb=vec3(0.);o.metal=0.;o.rough=1.;o.emi=c*(vM.z>.7?3.4*tw:.85+.5*smoothstep(.92,1.,fract((o.l.x+o.l.y)*.05-uTime*.25)))*(1.+2.5*uMem.x);o.fog=.55;',
      });
    });
    // Planets on strings, from a school project
    w.props({
      count: 26, loop: 780, geo: (k) => { k.ball(3, { c: 0xffffff, m: M.satin }, 30, 22); k.cyl(0.05, 0.05, 80, { p: [0, 43, 0], c: 0xd8dce6, m: M.matte }, 5); k.torus(4.6, 0.5, { r: [1.3, 0.2, 0], s: [1, 1, 0.12], c: 0xe8d8a8, m: M.matte }, 6, 44); },
      place: (_i, r) => ({ s: r.range(0, 780), x: r.sign() * r.range(16, 90), y: r.range(-14, 34), k: r.range(0.5, 2.3), yaw: r.range(0, 6) }),
      vert: 'if(length(position)>3.3&&abs(position.y)<3.&&sd.y<.55)p*=0.;a.y+=sin(uTime*.4+sd.x*9.)*1.2;', frag: 'if(length(o.l)<3.2){float b=fbm(vec2(o.l.y*1.6+fbm(o.l*1.1)*1.4,o.sd.x*9.));o.alb=mix(pal(o.sd.x)*.5+.12,pal(o.sd.x+.25)*.45+.2,b);o.alb*=.8+.35*vn(o.l*7.);o.rough=.7;}o.emi+=o.alb*.08;',
    });
    w.weather({ count: 520, size: 0.055, box: [80, 50, 120], vel: [0.1, -0.15, 0.1], color: 0xb0ffd0, power: 2, vert: 'size*=.5+.8*sin(uTime*2.+r.x*40.)*sin(uTime*2.+r.x*40.);' });
    const star = (r1: number, r2: number): [number, number][] => Array.from({ length: 10 }, (_, i) => { const a = (i / 10) * Math.PI * 2 + Math.PI / 2; const r = i % 2 ? r2 : r1; return [Math.cos(a) * r, Math.sin(a) * r]; });
    w.skin('mote', { geo: (k) => k.ext(star(0.5, 0.21), 0.14, 0.04, { m: M.glow(1) }), vert: 'p.xz=rot(uTime*2.6+b.y*6.)*p.xz;p.y+=.12*sin(uTime*4.+a.x*.3);', frag: 'o.alb=vec3(.7,1.,.6);o.emi=vec3(.62,1.,.52)*(1.6+.8*pow(max(dot(o.n,o.v),0.),4.));' });
    w.skin('block', { geo: (k) => { k.poly('ico', 1.35, { p: [0, 1.3, 0], c: 0x3a4664, m: M.matte }, 2); for (let i = 0; i < 7; i++) k.ball(0.3, { p: [Math.cos(i * 2.4) * 1.05, 1.3 + ((i * 0.37) % 1 - 0.5) * 1.8, Math.sin(i * 2.4) * 1.05], c: 0xff5a9a, m: M.glow(0.9) }, 8, 6); }, vert: 'if(aMat.z<.5)p+=n*(vn(position*1.7+b.y*9.)-.5)*.7;p.y-=1.3;p.xz=rot(uTime*.7+b.y*9.)*p.xz;p.y+=1.3+.15*sin(uTime*2.+b.y*6.);' });
    w.skin('tower', { geo: (k) => { k.lathe([[0.001, 8], [0.3, 6.8], [0.62, 4.6], [0.66, 1.8], [0.5, 1.0]], { c: 0xf2f4f8, m: M.gloss }, 22); k.torus(0.65, 0.08, { p: [0, 4.2, 0], r: [Math.PI / 2, 0, 0], c: 0xff5a9a, m: M.glow(2) }, 6, 26); for (let i = 0; i < 3; i++) k.at([0, 0, 0], [0, i * 2.094, 0], 1, (q) => q.ext([[0.5, 1.2], [1.4, 0], [1.4, 0.9], [0.6, 2.4]], 0.1, 0.02, { c: 0xff5a9a, m: M.gloss })); k.ball(0.3, { p: [0, 5.4, 0.5], c: 0x59d0ff, m: M.glow(1) }, 12, 8); } });
    w.skin('mover', { geo: (k) => { k.ext(star(1.5, 0.66), 0.5, 0.12, { p: [0, 1.6, 0], c: 0xff5a9a, m: M.glow(0.9) }); for (let i = 1; i < 7; i++) k.ball(0.34 - i * 0.045, { p: [-i * 0.75, 1.6 + i * 0.1, 0], c: 0xffb0d0, m: M.glow(1.4) }, 8, 6); }, vert: 'if(abs(p.x)<1.6&&aMat.z<1.){p.y-=1.6;p.xy=rot(uTime*3.)*p.xy;p.y+=1.6;}' });
    w.skin('bar', { geo: (k, hw) => { k.cyl(0.13, 0.13, hw * 2, { p: [0, 0.75, 0], r: [0, 0, Math.PI / 2], c: 0xff5a9a, m: M.glow(2) }, 8, 30); for (let x = -hw; x <= hw + 0.1; x += hw / 3) k.poly('octa', 0.42, { p: [x, 0.75, 0], c: 0xffd0e4, m: M.glow(3) }); }, vert: 'p.y+=sin(p.x*1.4+uTime*3.)*.10;' });
  },
});
