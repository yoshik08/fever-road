import { M } from '../render/kit';
import { defineFlip } from './types';

/** How much of the scarf is left, as a half width. Mirrored in GLSL. */
const left = (s: number): number => 9 - Math.min(3.6, Math.max(0, (s - 120) * 0.0021)) - 0.9 * Math.max(0, Math.sin(s * 0.043)) ** 6;

export default defineFlip({
  id: 'knit',
  name: 'Nan Dimension',
  tagline: 'one more row and then bed',
  twist: 'The scarf is unravelling from both edges. It gets narrower the longer you drive on it.',
  order: 16,
  car: 'slipper',
  palette: { sunDir: [-0.4, 0.55, -0.7], sun: 0xffe6c0, sunPower: 1.25, ambient: 0.85, fog: 0x27406a, fogTint: 0.35, fogFar: 300, hazard: 0xffe14a, edge: 0xfff2dc, accent: 0xff6a5a, road: 0xb3202a },
  look: { exposure: 0.8, shadows: 0x3a4a9a, highlights: 0xffe8c8, tint: 0.28, bloom: 0.3, saturation: 1.2, grain: 1, rays: 0.2 },
  skyLib: `vec3 knitC(vec2 q,vec3 a,vec3 b){vec2 g=vec2(fract(q.x)-.5,fract(q.y+abs(fract(q.x)-.5)*1.1));float st=smoothstep(.5,.25,abs(g.y-.5))*(.55+.45*cos((abs(g.x)-.25)*9.));return mix(a*.45,b,st);}`,
  sky: `float y=d.y,a=atan(d.x,-d.z);vec2 q=vec2(a*26.,y*30.);vec2 id=floor(q);vec3 base=mix(vec3(.10,.20,.42),vec3(.03,.06,.17),smoothstep(0.,.8,y));float fl=step(.965,h21(id));
    // Jacquard deer and stars
    vec2 c=vec2(mod(id.x,24.)-12.,id.y-9.);float star=step(abs(c.x)+abs(c.y),4.)*step(.5,mod(abs(c.x)*abs(c.y)+1.,2.));float band=step(abs(id.y-3.),1.)*step(1.,mod(id.x+id.y,3.));vec3 k=mix(base,vec3(.92,.90,.82),max(max(fl*step(12.,id.y),star),band));k=mix(k,vec3(.75,.12,.14),step(abs(id.y-0.),.5)+step(abs(id.y-6.),.5));
    float m=length(vec2(id.x-14.,id.y-18.));k=mix(k,vec3(1.,.86,.45),step(m,5.2));return knitC(q,k,k*1.25)*1.1;`,
  road: {
    halfWidth: 9, edge: 'void', thickness: 0.6,
    shape: { yaw: 0.9, yawLen: 480, pitch: 0.28, pitchLen: 300, bank: 1.2 },
    solid: (x, s) => Math.abs(x) < left(s) + 0.3,
    height: { js: (x, s) => 0.5 * Math.sin(s * 0.05) * Math.sin(x * 0.22 + s * 0.013), glsl: 'return .5*sin(p.y*.05)*sin(p.x*.22+p.y*.013);' },
    lib: `float leftW(float s){return 9.-min(3.6,max(0.,(s-120.)*.0021))-.9*pow(max(0.,sin(s*.043)),6.);}`,
    surface: `vec2 p=o.r.xz;float lw=leftW(p.y);float e=lw-abs(p.x);float ln=floor(p.y*1.8);if(e<(h11(ln)-.5)*.9-.05)discard;
      vec2 q=vec2(p.x*1.8,p.y*1.8);vec2 id=floor(vec2(q.x,q.y));vec2 g=vec2(fract(q.x)-.5,fract(q.y+abs(fract(q.x)-.5)*1.1));float st=smoothstep(.5,.2,abs(g.y-.5))*(.5+.5*cos((abs(g.x)-.25)*9.));
      float my=mod(id.y,36.);vec3 c=my<8.?vec3(.72,.05,.08):my<12.?vec3(.95,.90,.78):my<20.?vec3(.08,.32,.24):my<24.?vec3(.95,.90,.78):vec3(.10,.16,.40);float pt=my<8.?step(3.,mod(id.x+my,6.))*step(mod(id.x-my,6.),2.):my>=12.&&my<20.?step(abs(mod(id.x,10.)-5.)+abs(my-16.),2.5):my>=24.?step(abs(mod(id.x,12.)-6.),abs(my-30.)*.8)*step(abs(my-30.),4.):0.;c=mix(c,vec3(.98,.82,.35),pt*.9);
      o.alb=c*(.38+.8*st);o.rough=1.;o.n=normalize(vec3((g.x)*.9*(1.-st),1.,(g.y-.5)*.9));o.emi=c*.05;o.emi+=uEdge*smoothstep(.75,.2,e)*.55;o.edge=0.;`,
  },
  music: { bpm: 72, root: 53, scale: 'major', pad: 'reed', bass: 'pluck', lead: 'music-box', arp: 'pluck', drums: 'waltz', density: 0.6, reverb: 0.4, chords: [0, 5, 3, 4] },
  spawn: { weights: { rollers: 3, slalom: 2.4, single: 2.4, pair: 2, hurdle: 2, motes: 2, ramp: 1.6, trampolines: 1 }, spacing: 1.05 },
  captions: ['Mind the needles. She is not looking.', 'She has made you a road. You have to say thank you.', 'It is itchy but it is made with love.'],
  build(w) {
    const wool = (k: import('../render/kit').Kit, r: number, c: number, m = M.matte): void => {
      k.ball(r * 0.97, { c, m }, 22, 16);
      for (let i = 0; i < 9; i++) k.torus(r * 0.99, r * 0.07, { r: [i * 0.7, i * 1.3, i * 0.4], c, m }, 6, 34);
    };
    // Planets of yarn
    w.props({
      count: 64, loop: 640, geo: (k) => wool(k, 4, 0xffffff),
      place: (_i, r) => ({ s: r.range(0, 640), x: r.sign() * r.range(16, 120), y: r.range(-34, 30), k: r.range(0.5, 3), yaw: r.range(0, 6) }),
      vert: 'p.xy=rot(uTime*.3*(sd.x-.5)+sd.y*6.)*p.xy;a.z+=sin(uTime*.5+sd.z*9.)*2.;',
      frag: 'vec3 c=o.sd.x<.2?vec3(.80,.10,.12):o.sd.x<.4?vec3(.12,.45,.36):o.sd.x<.6?vec3(.96,.76,.25):o.sd.x<.8?vec3(.93,.88,.76):vec3(.88,.42,.55);float th=sin(dot(o.l,vec3(3.,9.,2.))*3.+sin(o.l.x*4.)*2.);o.alb=c*(.72+.35*th*th);o.rough=1.;',
    });
    // Needles as big as bridges
    w.props({
      count: 16, loop: 640,
      geo: (k) => { k.cyl(1, 1, 90, { c: 0xe9c08a, m: M.gloss }, 16); k.cone(1, 5, { p: [0, 47.5, 0], c: 0xe9c08a, m: M.gloss }, 16); k.ball(2.2, { p: [0, -46, 0], c: 0xff6a5a, m: M.gloss }, 18, 12); },
      place: (_i, r) => ({ s: r.range(0, 640), x: r.sign() * r.range(24, 70), y: r.range(-10, 6), k: r.range(0.6, 1.4), yaw: r.range(0, 6) }),
      vert: 'float an=.9+sd.x*.6+sin(uTime*2.+sd.y*9.)*.05;p.xy=rot(an)*p.xy;n.xy=rot(an)*n.xy;',
    });
    // Loose threads trailing off the road
    w.props({
      count: 130, loop: 420, geo: (k) => k.cyl(0.13, 0.13, 26, { r: [0, 0, Math.PI / 2], p: [13, 0, 0] }, 6, 40),
      place: (i, r) => ({ s: r.range(0, 420), x: i % 2 ? 7.4 : -7.4, y: 0, yaw: i % 2 ? 0 : Math.PI, k: r.range(0.6, 1.2) }),
      vert: 'float h=p.x*.1;p.y+=-h*h*3.2+sin(p.x*.9+uTime*3.+sd.x*20.)*h*1.1;p.z+=cos(p.x*.7+uTime*2.2+sd.y*20.)*h*1.6;',
      frag: 'o.alb=o.sd.x<.33?vec3(.75,.06,.09):o.sd.x<.66?vec3(.95,.9,.78):vec3(.10,.34,.26);o.alb*=.7+.4*sin(o.l.x*14.+atan(o.l.y,o.l.z)*2.);o.rough=1.;o.emi=o.alb*.12;',
    });
    w.weather({ count: 340, size: 0.16, box: [80, 44, 100], vel: [0.6, -1.8, 0], color: 0xffffff, power: 0.9, frag: 'float a=smoothstep(1.,.1,length(q)*(1.+.35*sin(atan(q.y,q.x)*7.)));return vec4(uTint*a*.55,a*.4);' });
    w.skin('roller', { geo: (k) => k.at([0, 1.6, 0], [0, 0, 0], 1, (q) => wool(q, 1.55, 0xffe14a)), vert: 'p.y-=1.6;p.yz=rot(-uTime*8.)*p.yz;n.yz=rot(-uTime*8.)*n.yz;p.y+=1.6;', frag: 'o.alb*=.75+.35*pow(sin(dot(o.l,vec3(2.,8.,3.))*3.),2.);' });
    w.skin('block', { geo: (k) => { k.at([0, 1.05, 0], [0, 0, 0], 1, (q) => wool(q, 1.05, 0xffe14a)); for (const s of [-1, 1]) { k.cyl(0.07, 0.07, 2.6, { p: [s * 0.3, 1.9, 0], r: [0.2, 0, -s * 0.5], c: 0xf6efe4, m: M.gloss }, 8); k.ball(0.17, { p: [s * 0.95, 3.0, 0.25], c: 0xff6a5a, m: M.glow(0.8) }, 10, 8); } } });
    w.skin('tower', { geo: (k) => { k.cyl(0.28, 0.28, 7, { p: [0, 3.6, 0], c: 0xf6efe4, m: M.gloss }, 12); k.cone(0.28, 1, { p: [0, 7.6, 0], c: 0xf6efe4, m: M.gloss }, 12); for (let i = 0; i < 6; i++) k.torus(0.42, 0.16, { p: [0, 0.5 + i * 0.42, 0], r: [Math.PI / 2, i * 0.2, 0], c: 0xffe14a, m: M.matte }, 8, 18); } });
    w.skin('bar', { geo: (k, hw) => { k.cyl(0.2, 0.2, hw * 2, { p: [0, 0.75, 0], r: [0, 0, Math.PI / 2], c: 0xf6efe4, m: M.gloss }, 10); for (let x = -hw + 0.3; x < hw; x += 0.52) k.torus(0.32, 0.11, { p: [x, 0.7, 0], r: [0, Math.PI / 2, 0.2], c: Math.round((x + hw) / 0.52) % 4 ? 0xffe14a : 0xff6a5a, m: M.matte }, 6, 14); } });
  },
});
