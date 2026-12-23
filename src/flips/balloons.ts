import { M, petal } from '../render/kit';
import { defineFlip } from './types';

export default defineFlip({
  id: 'balloons',
  name: 'Borrowed Altitude',
  tagline: 'return it in the condition you found it',
  twist: 'Planks hang from balloons with sky between them. Hold jump to hang in the air; updraughts lift you.',
  order: 23,
  car: 'umbrella',
  palette: { sunDir: [-0.55, 0.3, -0.8], sun: 0xffe2b0, sunPower: 1.8, ambient: 0.8, fog: 0x4a86d8, fogTint: 0.3, fogFar: 560, hazard: 0xff2a6a, edge: 0xffffff, accent: 0xffd23b, road: 0x1f6a72 },
  look: { exposure: 0.76, shadows: 0x2a5ad8, highlights: 0xfff2d0, tint: 0.26, bloom: 0.35, saturation: 1.3, contrast: 1.2, vignette: 0.35, rays: 0.7 },
  sky: `float y=d.y,a=atan(d.x,-d.z);vec3 c=mix(vec3(.42,.72,.98),vec3(.02,.12,.50),smoothstep(-.08,.55,y));c=mix(c,vec3(.10,.32,.70),smoothstep(0.,-.35,y));float s=max(dot(d,uSunDir),0.);c+=vec3(1.4,.8,.4)*(pow(s,14.)*.35+smoothstep(.9965,.9972,s)*1.6);
    // Two decks of cloud, one of them underfoot
    vec2 q=d.xz/(abs(y)+.10);float n=fbm(q*(y<0.?.8:.5)+uTime*.02);float m=fbm(q*2.1+n*2.);float cl=smoothstep(.42,.72,n*.65+m*.45);vec3 cc=mix(vec3(.50,.56,.78),vec3(1.25,1.12,.98),smoothstep(.4,.8,m));return mix(c,cc,cl*(y<0.?.95:.55)*smoothstep(.02,.16,abs(y)));`,
  road: {
    halfWidth: 7, edge: 'void', thickness: 0.35,
    shape: { yaw: 0.8, yawLen: 500, pitch: 0.26, pitchLen: 320, bank: 0.6 },
    height: { js: (x, s, t) => 0.35 * Math.sin(s * 0.09 + t * 1.6) + 0.02 * x * Math.sin(s * 0.05 + t), glsl: 'return .35*sin(p.y*.09+uFt*1.6)+.02*p.x*sin(p.y*.05+uFt);' },
    surface: `vec2 p=o.r.xz;float b=p.y/1.3;float id=floor(b),f=fract(b);float g=fbm(vec2(p.x*.35+h11(id)*9.,p.y*3.));o.alb=mix(vec3(.02,.14,.17),vec3(.10,.42,.44),g*.7+.3*h11(id));o.alb=mix(o.alb,vec3(.42,.22,.10),smoothstep(.60,.78,g));float gap=smoothstep(.05,.0,min(f,1.-f));o.alb*=1.-.75*gap;o.rough=.7;o.n=normalize(vec3(0.,1.,(f-.5)*.25));
      float rope=smoothstep(.16,.10,abs(abs(p.x)-5.6));o.alb=mix(o.alb,vec3(.95,.86,.66)*(.7+.3*step(.5,fract(p.y*3.+p.x*3.))),rope);float nail=smoothstep(.09,.06,length(vec2(abs(p.x)-4.6,(f-.5)*1.3)));o.alb=mix(o.alb,vec3(.2),nail);
      float pt=step(.72,h11(id+7.));o.alb=mix(o.alb,mix(vec3(.95,.28,.16),vec3(1.,.72,.16),step(.86,h11(id+7.))),pt*.65*step(.3,g));o.edge=.6;`,
  },
  physics: { gravity: 30, jump: 14.5, glide: 0.09, air: 0.95 },
  music: { bpm: 108, root: 57, scale: 'lydian', pad: 'reed', bass: 'pluck', lead: 'bell', arp: 'glass', drums: 'shuffle', density: 0.5, swing: 0.15, reverb: 0.55, chords: [0, 1, 4, 3] },
  spawn: { weights: { gap: 4, trampolines: 2.6, single: 2, pair: 2, slalom: 1.6, hurdle: 1.6, motes: 1.6, bridge: 1.6 }, spacing: 1.05 },
  captions: ['Please do not look for the ground. It is shy.', 'All balloons are one balloon with commitments.', 'The rope is fine. The rope says it is fine.'],
  build(w) {
    // The balloons that carry the road
    w.props({
      count: 60, loop: 600, double: true,
      geo: (k) => {
        for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; k.add(petal(6.5, Math.PI / 6, 7, 0.05), { r: [0, a, 0], c: i % 2 ? 0xffffff : 0xff0000, m: M.satin }); }
        k.lathe([[6.5, 0], [6, -2.4], [4.2, -5.4], [2.2, -7.6], [1.6, -8.4]], { c: 0xff0000, m: M.satin }, 24);
        k.rbox(2.2, 1.7, 2.2, 0.2, { p: [0, -12.4, 0], c: 0xb87a3c, m: M.matte });
        for (let i = 0; i < 4; i++) k.cyl(0.05, 0.05, 4, { p: [Math.cos(i * 1.57 + 0.78) * 1.4, -10, Math.sin(i * 1.57 + 0.78) * 1.4], c: 0x6a4020 }, 5);
        k.cone(0.5, 1.6, { p: [0, -9.6, 0], c: 0xffc04a, m: M.glow(4) }, 10);
      },
      place: (_i, r) => ({ s: r.range(0, 600), x: r.sign() * (15 + Math.pow(r.next(), 1.4) * 130), y: r.range(-34, 44), k: r.range(0.6, 2.3), yaw: r.range(0, 6) }),
      vert: 'a.z+=sin(uTime*.5+sd.x*9.)*2.4;p.x+=sin(uTime*.7+sd.y*9.)*(8.-p.y)*.03;',
      frag: `if(o.alb.r>.98&&o.alb.g<.02||o.alb.b>.98){float i=floor(o.sd.x*6.);vec3 c=i<1.?vec3(.95,.12,.20):i<2.?vec3(1.,.55,.06):i<3.?vec3(.05,.50,.62):i<4.?vec3(.95,.88,.74):i<5.?vec3(.26,.10,.66):vec3(1.,.32,.12);float w0=step(.5,o.alb.b);o.alb=mix(c,vec3(.98,.94,.86),w0);float z=step(abs(fract(o.l.y*.22+abs(fract(atan(o.l.z,o.l.x)*1.9)-.5)*.6)-.5),.13);o.alb=mix(o.alb,c*.6+.1,z*step(.5,o.sd.y));o.emi=o.alb*vec3(1.,.6,.3)*smoothstep(3.,-8.,o.l.y)*.55;}`,
    });
    // Ropes up from the deck
    w.props({
      count: 44, loop: 440, fixed: true, geo: (k) => { k.cyl(0.07, 0.07, 26, { p: [0, 13, 0], c: 0xf2dcb0, m: M.matte }, 5, 8); k.torus(0.3, 0.1, { p: [0, 0.2, 0], c: 0xffc04a, m: M.gold }, 6, 14); },
      place: (i) => ({ s: Math.floor(i / 2) * 20, x: i % 2 ? 6.7 : -6.7, y: 0 }), vert: 'float h=p.y*.04;p.x+=sign(a.y)*h*h*9.+sin(uTime*1.3+a.x*.1+p.y*.2)*.25*h;',
    });
    // Islands of cloud
    w.props({
      count: 46, loop: 700,
      geo: (k) => { for (let i = 0; i < 8; i++) k.ball(3 + (i % 3) * 1.4, { p: [Math.cos(i * 2.4) * (3 + i * 0.7), Math.sin(i * 1.7) * 0.9, Math.sin(i * 2.4) * (2.4 + i * 0.5)], c: 0xffffff, m: M.matte }, 14, 10); },
      place: (_i, r) => ({ s: r.range(0, 700), x: r.sign() * r.range(20, 150), y: r.range(-44, -8), k: r.range(0.9, 3.4), yaw: r.range(0, 6) }),
      vert: 'p+=n*(vn(position*.6+uTime*.15)-.5)*1.4;', frag: 'o.alb=mix(vec3(.42,.52,.80),vec3(1.,.97,.92),smoothstep(-.5,.7,o.n.y));o.emi=vec3(1.,.70,.40)*pow(1.-max(dot(o.n,o.v),0.),2.5)*.35;o.rough=1.;',
    });
    w.weather({ count: 140, size: 0.4, box: [90, 50, 110], vel: [3.4, 0.8, 0.6], color: 0xffffff, power: 1, vert: 'p.y+=sin(uTime*2.+r.x*50.)*.5;', frag: 'float f=.3+.3*sin(uTime*9.+r.x*50.);float w0=abs(q.y-f*abs(q.x)*1.4+.1);float a=smoothstep(.14,.06,w0)*step(abs(q.x),.9);return vec4(vec3(.98,.96,.94)*a*.9,a);' });
    w.skin('bounce', { geo: (k) => { k.cyl(1.9, 1.5, 0.3, { p: [0, 0.15, 0], c: 0xffffff, m: M.gloss }, 26); for (let i = 0; i < 5; i++) k.torus(1.2 + i * 0.22, 0.05, { p: [0, 0.9 + i * 1.1, 0], r: [Math.PI / 2, 0, 0], c: 0xffffff, m: M.glow(1.3) }, 5, 30); }, vert: 'if(p.y>.5){float h=mod(p.y-.5+uTime*4.,5.5);p.y=.5+h;p.xz*=.8+.1*h;p.xz=rot(uTime*3.+h)*p.xz;}' });
    w.skin('block', { geo: (k) => { for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; k.add(petal(1.25, Math.PI / 5, 1.3, 0.05), { p: [0, 1.35, 0], r: [0, a, 0], c: i % 2 ? 0xffffff : 0xff2a6a, m: M.gloss }); k.add(petal(1.25, Math.PI / 5, 1.2, 0.05), { p: [0, 1.35, 0], r: [Math.PI, a, 0], c: i % 2 ? 0xffffff : 0xff2a6a, m: M.gloss }); } k.cone(0.5, 0.7, { p: [0, 0.3, 0], c: 0x5a0a2a, m: M.metal }, 8); }, double: true, vert: 'p.y+=.12*sin(uTime*3.+b.y*9.);p.xz=rot(uTime+b.y*6.)*p.xz;' });
    w.skin('tower', { geo: (k) => { k.cyl(0.3, 0.35, 8, { p: [0, 4, 0], c: 0xf7f0e2, m: M.gloss }, 14); for (let i = 0; i < 5; i++) k.torus(0.36, 0.15, { p: [0, 0.8 + i * 1.7, 0], r: [Math.PI / 2, 0.2, 0], c: 0xff2a6a, m: M.glow(0.8) }, 8, 20); k.ext([[0, 0.7], [2, 0.3], [0, -0.1]], 0.05, 0, { p: [0.2, 7.3, 0], c: 0xff2a6a, m: M.satin }); }, vert: 'if(position.x>.5)p.z+=sin(uTime*8.-p.x*3.)*.3*p.x;' });
  },
});
