import { M } from '../render/kit';
import { defineFlip } from './types';

export default defineFlip({
  id: 'hen',
  name: 'Egg Situation',
  tagline: 'they were not counted beforehand',
  twist: 'Hens the size of churches lay eggs downhill at you. Boost through a cracked one: the yolk is slippery but fast.',
  order: 34,
  car: 'egg',
  palette: { sunDir: [0.4, 0.55, -0.75], sun: 0xfff2c8, sunPower: 1.6, ambient: 0.9, fog: 0x9adfe0, fogTint: 0.3, fogFar: 400, hazard: 0xe8242c, edge: 0xffffff, accent: 0xffa51f, road: 0xb8803a },
  look: { exposure: 0.66, contrast: 1.24, shadows: 0x3a9ab0, highlights: 0xfff4c8, tint: 0.26, bloom: 0.3, saturation: 1.35, vignette: 0.25, rays: 0.4 },
  sky: `float y=d.y,a=atan(d.x,-d.z);vec3 c=mix(vec3(.52,.86,.80),vec3(.03,.36,.52),smoothstep(-.02,.7,y));
    // A fried sun
    float s=acos(clamp(dot(d,uSunDir),-1.,1.));vec3 u=normalize(cross(vec3(0,1,0),uSunDir)),v=cross(uSunDir,u);float an=atan(dot(d,v),dot(d,u));float wh=.27+.045*sin(an*3.+uTime*.2)+.03*sin(an*5.-1.)+.012*sin(an*11.);c=mix(c,vec3(1.3,1.28,1.2),smoothstep(wh,wh-.012,s));c=mix(c,vec3(1.,.72,.35),smoothstep(.02,.0,abs(s-wh+.012))*.35);c=mix(c,vec3(1.7,.88,.06),smoothstep(.125,.118,s));c+=vec3(.9)*smoothstep(.03,.0,length(vec2(dot(d,u)+.04,dot(d,v)-.05)));
    vec2 q=vec2(a*2.6+uTime*.012,y*4.);vec2 id=floor(q),f=(fract(q)-.5)+(h22(id)-.5)*.3;float eg=length(f*vec2(1.3,1.6-f.y*.8))-.16;if(h21(id+9.)>.5&&s>.4)c=mix(c,vec3(1.15,1.1,1.),smoothstep(.02,-.01,eg)*step(.1,y));return c;`,
  road: {
    halfWidth: 9, edge: 'soft', thickness: 0.4,
    shape: { yaw: 0.8, yawLen: 480, pitch: 0.16, pitchLen: 320, bank: 0.7, slope: 0.07 },
    surface: `vec2 p=o.r.xz;float g=vn(p*5.)*.5+vn(p*17.)*.5;float st=smoothstep(.70,.9,vn(vec2(p.x*9.+p.y*1.5,p.y*1.2))*.6+vn(vec2(p.x*2.-p.y*3.,p.y*7.))*.5);o.alb=mix(vec3(.42,.24,.10),vec3(.68,.44,.18),g);o.alb=mix(o.alb,vec3(.98,.82,.34),st*.8);o.rough=.95;float rut=exp(-pow((abs(p.x)-2.2)*1.3,2.));o.alb*=1.-.3*rut;
      vec2 c=vec2(mod(floor(p.y/38.),3.)*4.-4.+2.*h11(floor(p.y/38.)),mod(p.y,38.)-19.);vec2 e=vec2(p.x-c.x,c.y);float r=length(e*vec2(1.,.6))+.35*sin(atan(e.y,e.x)*4.)+.2*sin(atan(e.y,e.x)*7.);float on=step(.45,h11(floor(p.y/38.)+7.));o.alb=mix(o.alb,vec3(.97,.96,.92),smoothstep(3.1,2.9,r)*on);o.rough=mix(o.rough,.12,smoothstep(3.1,2.9,r)*on);float yk=smoothstep(1.25,1.15,length(e*vec2(1.,.6)));o.alb=mix(o.alb,vec3(1.,.55,.02),yk*on);o.emi=vec3(1.,.5,.02)*yk*on*.35;`,
  },
  music: { bpm: 136, root: 50, scale: 'major', pad: 'reed', bass: 'pluck', lead: 'reed', arp: 'pluck', drums: 'shuffle', density: 0.75, swing: 0.32, reverb: 0.2, chords: [0, 3, 4, 0] },
  spawn: { weights: { rollers: 6, single: 2, pair: 2, hurdle: 1.8, movers: 2, slalom: 1.2, motes: 2, ramp: 1.2 }, spacing: 0.95 },
  captions: ['Which came first. You did, briefly.', 'The one on the left knows what you did.', 'Free range. Extremely free. Extremely ranged.'],
  build(w) {
    w.terrain({
      width: 440, columns: 90, sink: -0.4,
      height: 'float a=abs(p.x);return -.5+fbm(p*.010)*34.*smoothstep(12.,120.,a)*(1.)-4.*smoothstep(12.,40.,a);',
      surface: 'vec2 p=o.r.xz;vec2 fd=floor(p/vec2(48.,64.));float h=h21(fd);float rw=.5+.5*sin((h<.5?p.x:p.y)*1.7);vec3 c=h<.3?vec3(.96,.76,.20):h<.55?vec3(.45,.68,.18):h<.8?vec3(.80,.50,.20):vec3(.28,.52,.20);o.alb=c*(.72+.34*rw)*(.9+.2*vn(p*2.));o.rough=1.;vec2 e=abs(fract(p/vec2(48.,64.))-.5);o.alb=mix(o.alb,vec3(.16,.36,.10),step(.485,max(e.x,e.y)));',
    });
    const hen = (k: import('../render/kit').Kit, body: number): void => {
      k.loft([{ z: 7.4, w: 0.5, y0: 9.6, y1: 13.6 }, { z: 5.6, w: 2.4, y0: 6.4, y1: 12.4 }, { z: 1.5, w: 4.3, y0: 3.6, y1: 11.6 }, { z: -2.6, w: 3.9, y0: 3.8, y1: 12.2 }, { z: -4.8, w: 2.3, y0: 6, y1: 15 }, { z: -5.6, w: 1.4, y0: 9, y1: 16 }], { c: body, m: M.matte }, 26, 6);
      k.ball(1.9, { p: [0, 16.2, -5.3], c: body, m: M.matte }, 20, 14);
      k.cone(0.62, 1.7, { p: [0, 15.9, -7.6], r: [-Math.PI / 2, 0, 0], c: 0xffa51f, m: M.satin }, 10);
      for (let i = 0; i < 4; i++) k.ball(0.75, { p: [0, 18.0 - Math.abs(i - 1.2) * 0.35, -6.2 + i * 0.75], s: [0.45, 1.2, 0.8], c: 0xe8242c, m: M.satin }, 10, 8);
      k.ball(0.55, { p: [0, 14.6, -6.9], s: [0.7, 1.5, 0.7], c: 0xe8242c, m: M.satin }, 10, 8);
      for (const s of [-1, 1]) {
        k.ball(0.36, { p: [s * 1.45, 16.6, -6.3], c: 0x0a0a0a, m: M.gloss }, 12, 8);
        k.ball(0.6, { p: [s * 1.25, 16.6, -6.2], c: 0xffd23b, m: M.satin }, 12, 8);
        k.ball(3.4, { p: [s * 3.5, 8.4, 1.6], s: [0.34, 0.75, 1.25], c: body, m: M.matte }, 16, 12);
        k.cyl(0.26, 0.26, 5, { p: [s * 1.7, 2, 0], c: 0xffa51f, m: M.satin }, 8);
        for (let j = -1; j <= 1; j++) k.capsule(0.2, 1.8, { p: [s * 1.7 + j * 0.8, 0.1, -0.9], r: [Math.PI / 2, 0, -j * 0.5], c: 0xffa51f, m: M.satin }, 3, 6);
      }
    };
    w.props({
      count: 34, loop: 640, fixed: true, geo: (k) => hen(k, 0xffffff),
      place: (_i, r) => { const side = r.sign(); return { s: r.range(0, 640), x: side * r.range(20, 105), y: -3, k: r.range(0.55, 2.1), yaw: r.range(-1, 1) + (side > 0 ? 1 : -1) }; },
      vert: 'float t=uTime*(1.1+sd.x)+sd.y*20.;float peck=smoothstep(.55,.95,sin(t));if(p.y>11.5&&p.z<-3.){vec2 q=vec2(p.z+4.,p.y-11.);q=rot(peck*1.5)*q;p.z=q.x-4.;p.y=q.y+11.;p.z+=sin(t*5.)*.25*(1.-peck);}if(abs(p.x)>3.6)p.y+=sin(uTime*14.+sd.z*9.)*.4*step(.75,sin(t*.7+2.));',
      frag: 'if(o.alb.b>.9){vec3 c=o.sd.x<.45?vec3(.98,.95,.88):o.sd.x<.75?vec3(.72,.30,.10):vec3(.16,.14,.18);vec2 q=vec2(atan(o.l.x,o.l.y-8.)*5.,o.l.z*.9);q.x+=mod(floor(q.y),2.)*.5;vec2 f=fract(q)-.5;float fe=smoothstep(.5,.15,length(f+vec2(0.,.2)));o.alb=c*(.72+.36*fe);}',
    });
    // Barns with their doors open in surprise
    w.props({
      count: 14, loop: 660, geo: (k) => { k.box(12, 8, 15, { p: [0, 4, 0], c: 0xb52a22, m: M.matte }); k.ext([[-7, 0], [-5, 3.4], [0, 6], [5, 3.4], [7, 0]], 16, 0, { p: [0, 8, 0], c: 0x4a4e58, m: M.matte }); k.box(5, 6, 0.3, { p: [0, 3, 7.6], c: 0x120808 }); for (const s of [-1, 1]) { k.box(0.4, 7, 0.4, { p: [s * 2.8, 3.4, 7.7], c: 0xffffff }); k.cyl(0.9, 0.9, 0.3, { p: [s * 2.4, 9.6, 8], r: [Math.PI / 2, 0, 0], c: 0xffd87a, m: M.glow(1) }, 18); } },
      place: (_i, r) => ({ s: r.range(0, 660), x: r.sign() * r.range(34, 110), y: -3, k: r.range(0.8, 1.5), yaw: r.range(0, 6) }), frag: 'if(o.alb.r>.4&&o.alb.g<.1)o.alb*=.75+.4*step(.12,fract(o.l.x*.8+o.l.z*.8));',
    });
    w.weather({ count: 260, size: 0.26, box: [60, 30, 80], vel: [1, -1.2, 0.4], color: 0xffffff, power: 1, vert: 'p.x+=sin(uTime*1.6+r.x*40.)*1.6;', frag: 'vec2 p=rot(sin(uTime*1.6+r.x*40.)*.9+r.w*6.)*q;float a=smoothstep(.02,-.05,length(p*vec2(3.2,1.))-.85);float qu=smoothstep(.05,.02,abs(p.x));vec3 c=mix(vec3(1.,.98,.93),vec3(.75),qu);return vec4(c*a*.8,a*.95);' });
    const speck = 'if(o.alb.r>.8&&vM.z<.1){float s=smoothstep(.72,.8,vn(o.l*7.+o.sd.x*9.));o.alb=mix(o.alb,vec3(.55,.30,.16),s*.7);}';
    w.skin('roller', { geo: (k) => { k.lathe([[0.001, -1.7], [0.8, -1.45], [1.28, -0.7], [1.36, 0], [1.1, 0.9], [0.6, 1.6], [0.001, 1.9]], { p: [0, 1.4, 0], r: [0, 0, Math.PI / 2], c: 0xfff2e0, m: M.satin }, 26); for (let i = 0; i < 7; i++) k.box(0.5, 0.07, 0.07, { p: [-1 + i * 0.34, 1.4 + 1.35 * Math.cos(i * 0.12) + (i % 2) * 0.1, 0.1], r: [0, 0, (i % 2 ? 1 : -1) * 0.7], c: 0xe8242c, m: M.glow(1.4) }); }, vert: 'p.y-=1.4;p.yz=rot(-uTime*8.)*p.yz;n.yz=rot(-uTime*8.)*n.yz;p.y+=1.4+.12*abs(sin(uTime*8.));', frag: speck });
    w.skin('block', { geo: (k) => { for (let i = 0; i < 9; i++) k.torus(1.25 - (i % 3) * 0.08, 0.16, { p: [0, 0.18 + Math.floor(i / 3) * 0.24, 0], r: [Math.PI / 2 + 0.08 * ((i % 3) - 1), i, 0], c: i % 2 ? 0xd9a441 : 0xb8803a, m: M.matte }, 6, 26); for (const [x, z] of [[-0.5, 0], [0.5, 0.2], [0, -0.5]] as const) k.ball(0.62, { p: [x, 1.15, z], s: [0.85, 1.15, 0.85], c: 0xfff2e0, m: M.satin }, 16, 12); k.box(0.7, 0.09, 0.09, { p: [0.4, 1.3, 0.72], r: [0, 0, 0.5], c: 0xe8242c, m: M.glow(2) }); }, frag: speck });
    w.skin('mover', { geo: (k) => k.at([0, 0, 0], [0, 0, 0], 0.13, (q) => hen(q, 0xffd23b)), yaw: () => -Math.PI / 2, vert: 'float t=uTime*16.;p.y+=abs(sin(t))*.22;if(position.y>1.6)p.z+=sin(t)*.12;' });
    w.skin('tower', { geo: (k) => { k.cyl(0.13, 0.13, 7.4, { p: [0, 3.7, 0], c: 0x8a5a2a, m: M.matte }, 8); k.box(3, 0.16, 0.16, { p: [0, 5.2, 0], c: 0x8a5a2a, m: M.matte }); k.rbox(1.3, 1.8, 0.6, 0.2, { p: [0, 4.5, 0], c: 0xe8242c, m: M.matte }); k.ball(0.55, { p: [0, 6.1, 0], c: 0xf2dcaa, m: M.matte }, 14, 10); k.cone(0.75, 0.9, { p: [0, 6.8, 0], c: 0xd9a441, m: M.matte }, 14); for (const s of [-1, 1]) k.ball(0.1, { p: [s * 0.2, 6.2, 0.5], c: 0xe8242c, m: M.glow(2.5) }, 8, 6); }, vert: 'p.x+=sin(uTime*2.+b.y*9.)*.05*p.y;' });
    w.skin('bar', { geo: (k, hw) => { for (const y of [0.35, 0.8]) k.box(hw * 2, 0.16, 0.12, { p: [0, y, 0], c: 0xffffff, m: M.satin }); for (let x = -hw + 0.3; x <= hw; x += 2.2) k.box(0.24, 1.05, 0.24, { p: [x, 0.52, 0], c: 0xe8242c, m: M.glow(0.5) }); } });
  },
});
