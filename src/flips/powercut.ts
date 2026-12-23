import { M } from '../render/kit';
import { defineFlip } from './types';

export default defineFlip({
  id: 'powercut',
  name: 'Power Cut',
  tagline: 'something in here has better night vision',
  twist: 'Only your headlights are real. Boost to burn them brighter; the eyes close when the light finds them.',
  order: 28,
  car: 'telly',
  palette: { sunDir: [0.2, 0.8, -0.5], sun: 0x5a78c8, sunPower: 0.16, ambient: 0.5, fog: 0x010103, fogTint: 0.7, fogFar: 150, hazard: 0xff4a1a, edge: 0x5a6a9a, accent: 0xfff0b8, road: 0x0c0d12 },
  look: { exposure: 1.15, shadows: 0x2a3a8a, highlights: 0xfff0c8, tint: 0.28, bloom: 0.95, vignette: 0.8, grain: 1.8, saturation: 1, rays: 0 },
  sky: `float y=d.y;vec3 c=mix(vec3(.010,.013,.03),vec3(.002,.002,.008),smoothstep(0.,.5,y));vec2 q=vec2(atan(d.x,-d.z)*7.,y*9.);vec2 id=floor(q);vec2 f=fract(q)-.5;float h=h21(id);
    // Eyes. Some belong to the same thing
    if(h>.62&&y>.02){float bl=step(.06,fract(uTime*(.10+.12*h)+h*9.));vec2 e=f-(h22(id)-.5)*.4;e.x=abs(e.x)-.085;float o_=max(.0,bl);float s=length(e*vec2(1.,1.+.8*h)/vec2(1.,max(o_,.02)));float ey=smoothstep(.055,.04,s);float pu=smoothstep(.03,.02,length(vec2(e.x*2.6,e.y)));vec3 ec=mix(vec3(1.,.72,.12),vec3(.3,1.,.45),step(.8,h));c+=ec*(ey-pu*ey)*o_*.85;}
    float li=max(0.,sin(uTime*.37))*max(0.,sin(uTime*1.9))*(1.-uCalm);if(li>.3)c+=vec3(.05,.07,.16)*pow(li,18.)*fbm(d*3.);return c;`,
  road: {
    halfWidth: 8, edge: 'rail', thickness: 0.5,
    shape: { yaw: 1.05, yawLen: 380, pitch: 0.24, pitchLen: 280, bank: 0.7 },
    lib: `float beam(vec2 p){float a=p.y-uCar.z;float L=46.+58.*uDrive.y;float x=abs(p.x-uCar.x-uDrive.z*a*.10);float w=1.6+a*.17;return smoothstep(w,w*.35,x)*smoothstep(-1.,3.,a)*exp(-pow(max(a,0.)/L,2.))*(1.15-.5*smoothstep(0.,.5,abs(x/w-.42)));}`,
    surface: `vec2 p=o.r.xz;float g=vn(p*8.)*.5+vn(p*23.)*.5;o.alb=uRoadCol*(.8+.6*g);o.rough=.45;float d=smoothstep(.12,.07,abs(p.x))*step(.5,fract(p.y/10.));o.alb=mix(o.alb,vec3(.8,.75,.55),d);float cr=smoothstep(.02,.0,abs(fbm(p*.5)-.5));o.alb*=1.-.6*cr;float b=beam(p);o.emi=(o.alb*4.+.03)*vec3(1.25,1.1,.75)*b*(1.+.8*uDrive.y);o.edge=.35+.9*b;`,
  },
  music: { bpm: 70, root: 37, scale: 'locrian', pad: 'choir', bass: 'sub', lead: 'music-box', arp: 'glass', drums: 'heart', density: 0.3, tone: 3400, reverb: 0.9, chords: [0, 1, 0, 4] },
  spawn: { weights: { single: 3, pair: 2.6, slalom: 2.4, movers: 2, hurdle: 1.6, motes: 3, wall: 1.4, pads: 1.4 }, spacing: 1.12 },
  bans: ['noir', 'negative', 'late'],
  captions: ['Someone is counting you.', 'It was the wind. The wind apologises.', 'The fuse box is in the other dream.'],
  build(w) {
    const beam = `float beam(vec3 r){float a=r.z-uCar.z;float L=46.+58.*uDrive.y;float x=length(vec2(r.x-uCar.x-uDrive.z*a*.10,(r.y-1.2)*.8));float w=2.2+a*.24;return smoothstep(w,w*.25,x)*smoothstep(-1.,4.,a)*exp(-pow(max(a,0.)/L,2.));}`;
    const lit = 'o.emi+=o.alb*vec3(1.3,1.1,.75)*beam(o.r)*3.2*(.35+.65*max(dot(o.n,o.v),0.));';
    w.terrain({ width: 160, columns: 60, sink: -0.3, lib: beam, height: 'float a=abs(p.x);return -.4+fbm(p*.06)*5.*smoothstep(9.,30.,a);', surface: `vec2 p=o.r.xz;float n=fbm(p*.7);o.alb=mix(vec3(.02,.03,.03),vec3(.09,.10,.07),n);o.rough=1.;${lit}` });
    // Bare trees with too many fingers
    w.props({
      count: 210, loop: 400, lib: beam,
      geo: (k) => {
        k.tube([[0, -1, 0], [0.3, 3, 0], [-0.2, 6, 0.2], [0.4, 9, 0]], 0.42, { c: 0x6a5a4a, m: M.matte }, 14, 7);
        for (let i = 0; i < 7; i++) { const a = i * 2.4; const y = 4 + i * 0.75; const x = Math.cos(a); const z = Math.sin(a); k.tube([[0, y, 0], [x * 1.6, y + 1.2, z * 1.6], [x * 2.6, y + 1.0, z * 2.6], [x * 3.4, y + 2.2, z * 3.4]], 0.13, { c: 0x6a5a4a, m: M.matte }, 7, 4); for (const q of [-0.5, 0.5]) k.tube([[x * 2.6, y + 1.0, z * 2.6], [x * 3.2 - z * q, y + 0.7, z * 3.2 + x * q], [x * 3.7 - z * q * 1.6, y - 0.1, z * 3.7 + x * q * 1.6]], 0.07, { c: 0x6a5a4a, m: M.matte }, 4, 3); }
      },
      place: (_i, r) => ({ s: r.range(0, 400), x: r.sign() * (10 + Math.pow(r.next(), 1.5) * 50), y: -0.6, k: r.range(0.7, 1.7), yaw: r.range(0, 6) }),
      vert: 'float lean=smoothstep(60.,10.,a.x-uCar.z)*.05;p.x-=sign(a.y)*p.y*p.y*lean*.25;p.x+=sin(uTime*.7+sd.x*9.+p.y*.3)*.05*p.y;', frag: lit,
    });
    // Pairs of eyes in the undergrowth
    w.props({
      count: 260, loop: 360, lib: beam,
      geo: (k) => { for (const s of [-1, 1]) k.ball(0.2, { p: [s * 0.32, 0, 0], c: 0xffffff, m: M.glow(1) }, 12, 8); },
      place: (_i, r) => ({ s: r.range(0, 360), x: r.sign() * r.range(9.5, 42), y: r.range(0.4, 9), k: r.range(0.6, 2.2) }),
      vert: 'vec3 c=vec3(a.y,a.z,a.x);float b=beam(c);float bl=step(.07,fract(uTime*(.12+.2*sd.x)+sd.y));float op=(1.-smoothstep(.02,.16,b))*bl;p.y*=max(op,.04);u.x=op;u.y=atan(uCar.x-a.y,a.x-uCar.z);p.y+=.1*sin(uTime+sd.z*9.);',
      frag: 'vec3 c=o.sd.z<.55?vec3(1.,.68,.10):o.sd.z<.8?vec3(.35,1.,.40):vec3(1.,.20,.12);vec2 q=vec2(abs(o.l.x)-.32,o.l.y)-vec2(sign(o.l.x)*clamp(o.u.y,-.6,.6)*.12,0.);float pu=smoothstep(.10,.06,length(q*vec2(2.4,1.)));o.alb=vec3(0.);o.emi=c*(1.-pu)*o.u.x*1.8;o.fog=.4;',
    });
    w.weather({ count: 320, size: 0.1, box: [44, 18, 70], vel: [0.5, 0.1, 0.2], color: 0xffe8a0, power: 1, vert: 'p.x+=sin(uTime*2.+r.x*60.)*.7;p.y+=sin(uTime*2.7+r.y*60.)*.5;vec3 q=p-uCam;', frag: 'float w0=.4+.6*abs(sin(uTime*24.+r.x*60.));vec2 p=q;p.x/=w0;float a=smoothstep(.8,.3,length(p));return vec4(uTint*a*.35,a*.1);' });
    const hz = (s: string): string => `${s}${lit}`;
    w.skin('block', { lib: beam, geo: (k) => { k.ball(1.2, { p: [0, 1.0, 0], s: [1.1, 1, 0.9], c: 0x1a1a22, m: M.satin }, 22, 16); for (const s of [-1, 1]) { k.cone(0.4, 0.9, { p: [s * 0.65, 2.05, 0], r: [0, 0, -s * 0.3], c: 0x1a1a22, m: M.satin }, 10); k.ball(0.3, { p: [s * 0.45, 1.25, 0.85], c: 0xffc02a, m: M.glow(2.4) }, 14, 10); k.ball(0.13, { p: [s * 0.45, 1.25, 1.1], s: [0.5, 1.4, 1], c: 0x050505, m: M.gloss }, 10, 8); } }, vert: 'p.y*=1.+.04*sin(uTime*3.+b.y*9.);', frag: hz('') });
    w.skin('tower', { lib: beam, geo: (k) => { k.tube([[0, 0, 0], [0.3, 2.4, 0], [-0.3, 4.8, 0.1], [0.1, 7.6, 0]], 0.5, { c: 0x5a4a3c, m: M.matte }, 18, 8); for (let i = 0; i < 4; i++) k.ball(0.22, { p: [0.3 - (i % 2) * 0.35, 1.6 + i * 1.5, 0.45], c: 0xffc02a, m: M.glow(2.2) }, 10, 8); }, frag: hz('') });
    w.skin('mover', { lib: beam, geo: (k) => { k.ball(0.55, { p: [0, 1.5, 0], c: 0x1a1a22, m: M.satin }, 16, 12); for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2 + 0.2; const x = Math.cos(a); const z = Math.sin(a); k.tube([[x * 0.4, 1.5, z * 0.4], [x * 1.1, 2.3, z * 1.1], [x * 1.7, 0.05, z * 1.7]], 0.07, { c: 0x1a1a22, m: M.satin }, 10, 5); } for (let i = 0; i < 6; i++) k.ball(0.1, { p: [-0.25 + (i % 3) * 0.25, 1.55 + Math.floor(i / 3) * 0.2, 0.5], c: 0xff4a1a, m: M.glow(3) }, 8, 6); }, vert: 'if(length(position.xz)>.9)p.y+=.25*abs(sin(uTime*11.+atan(position.z,position.x)*2.));', frag: hz('') });
    w.skin('mote', { geo: (k) => { k.ball(0.2, { m: M.glow(3) }, 10, 8); k.torus(0.4, 0.03, { r: [1.2, 0, 0], m: M.glow(1.5) }, 5, 20); }, vert: 'p.xz=rot(uTime*2.+b.y*6.)*p.xz;p.y+=.25*sin(uTime*2.+a.x*.3);', frag: 'o.alb=uAcc;o.emi=uAcc*1.6;' });
  },
});
