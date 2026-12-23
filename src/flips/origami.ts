import { M, triangle } from '../render/kit';
import { defineFlip } from './types';

const paper = (k: import('../render/kit').Kit, tris: number[][][], c: number): void => {
  for (const t of tris) k.add(triangle(t[0] as number[], t[1] as number[], t[2] as number[]), { c, m: M.matte });
};

export default defineFlip({
  id: 'origami',
  name: 'Paper Weather',
  tagline: 'handle with creases',
  twist: 'The world unfolds only as you arrive. Your plane glides for as long as you hold jump.',
  order: 8,
  car: 'paper',
  palette: { sunDir: [-0.45, 0.62, -0.6], sun: 0xfff6e2, sunPower: 1.75, ambient: 1, fog: 0xbfe6e4, fogTint: 0.3, fogFar: 430, hazard: 0xe4124e, edge: 0xfff2dc, accent: 0xff5a36, road: 0x24407e },
  look: { exposure: 0.76, shadows: 0x7aa8c8, highlights: 0xfff2dc, tint: 0.22, bloom: 0.25, grain: 1.2, saturation: 1.22, contrast: 1.12, vignette: 0.28, rays: 0.2 },
  sky: `float y=d.y,a=atan(d.x,-d.z);vec3 c=mix(vec3(.98,.86,.70),vec3(.30,.66,.74),smoothstep(-.02,.75,y));
    // Folded facets of sky
    vec2 q=vec2(a*2.6,y*3.4);vec2 i=floor(q),f=fract(q);float up=step(f.x+f.y,1.);float h=h21(i+up*17.);c*=.90+.16*h;c*=1.-.10*smoothstep(.03,.0,min(abs(f.x+f.y-1.)*.7,min(f.x,f.y)));
    // Paper sun with rays cut by hand
    vec3 u=normalize(cross(vec3(0,1,0),uSunDir)),v=cross(uSunDir,u);vec2 s=vec2(dot(d,u),dot(d,v));float an=atan(s.y,s.x)+uTime*.05,r=length(s);if(dot(d,uSunDir)>0.){
      float saw=abs(fract(an*2.546)-.5)*2.;c=mix(c,vec3(1.,.55,.25)*(.9+.2*step(.5,fract(an*2.546))),step(r,.20+.12*saw));c=mix(c,vec3(1.,.90,.72),step(r,.185));}
    // Paper clouds on strings
    for(int k=0;k<3;k++){float fk=float(k);float x=a*(1.4+fk*.5)+fk*2.1+uTime*.01*(fk+1.);float ci=floor(x);vec2 g=vec2(fract(x)-.5,(y-.26-fk*.13-h11(ci+fk)*.12)*3.2);
      float cl=min(min(length(g-vec2(-.13,0.))-.10,length(g-vec2(.12,0.))-.09),min(length(g-vec2(0.,.06))-.13,box2(g+vec2(0.,.05),vec2(.2,.05))));if(h11(ci*3.+fk)>.35){c=mix(c,vec3(.55,.68,.72),smoothstep(.03,.0,cl+.0)*.35);c=mix(c,vec3(1.02,.99,.94)-fk*.06,step(cl,0.));}}
    return c;`,
  road: {
    halfWidth: 8, edge: 'void', thickness: 0.12,
    shape: { yaw: 0.8, yawLen: 500, pitch: 0.2, pitchLen: 340, bank: 0.8 },
    // Pleated far away, ironed flat under the wheels.
    height: { js: () => 0, glsl: 'float d=p.y-uCar.z;float k=smoothstep(70.,240.,d);float z=abs(fract(p.y/20.)-.5)*2.;return (z*13.-4.)*k*k;' },
    surface: `vec2 p=o.r.xz;float c=abs(fract(p.y/10.)-.5)*2.;float g=vn(p*vec2(40.,40.))*.5+fbm(p*2.)*.5;o.alb=uRoadCol*(.86+.18*g);o.rough=.95;
      float cr=smoothstep(.035,.0,c)+smoothstep(.035,.0,1.-c);o.alb*=1.-.22*cr;o.n=normalize(vec3(0.,1.,(c>.5?1.:-1.)*.0+cr*.25));
      vec2 q=vec2(p.x,mod(p.y,40.)-20.);float dg=smoothstep(.05,.0,abs(abs(q.x)-abs(q.y)*.4));o.alb*=1.-.10*dg;
      float dash=smoothstep(.14,.10,abs(abs(p.x)-2.7))*step(.45,fract(p.y/5.));o.alb=mix(o.alb,vec3(.96,.92,.84),dash*.95);
      float print=smoothstep(.55,.52,abs(fract(p.x*.5)-.5)*2.+abs(fract(p.y*.25)-.5)*2.);o.alb=mix(o.alb,vec3(.96,.62,.22),print*step(6.2,abs(p.x))*.95);
      o.alb=mix(o.alb,vec3(.97,.94,.87),smoothstep(.45,.40,uHw-abs(p.x)));o.edge=0.;`,
  },
  physics: { gravity: 38, jump: 15.5, glide: 0.12, air: 0.95 },
  music: { bpm: 100, root: 52, scale: 'pentatonic', pad: 'reed', bass: 'pluck', lead: 'pluck', arp: 'music-box', drums: 'clock', density: 0.6, reverb: 0.35, chords: [0, 2, 4, 3] },
  spawn: { weights: { single: 2, pair: 2, gate: 2, gap: 2.4, ramp: 2, slalom: 2, hurdle: 1.6, motes: 2 } },
  bans: ['negative'],
  captions: ['Fold along the dotted line.', 'It is raining cranes.', 'Keep away from scissors. They are migrating.'],
  build(w) {
    w.terrain({
      width: 420, columns: 46, rows: 74, step: 9, flat: true, sink: -10,
      height: 'float a=abs(p.x);float d=p.y-uCar.z;float un=smoothstep(330.,120.,d);vec2 i=floor(p/18.);float h=h21(i)*22.*smoothstep(14.,110.,a)+smoothstep(60.,380.,a)*(60.*h21(i+7.)+20.);return (h*un)-11.;',
      surface: `vec2 p=o.r.xz;vec2 i=floor(p/18.);float h=h21(i+3.);vec3 c=h<.25?vec3(.13,.50,.48):h<.5?vec3(.90,.52,.30):h<.75?vec3(.95,.80,.52):vec3(.24,.36,.62);o.alb=c*(.9+.16*vn(p*3.));o.rough=.95;
        vec2 u=fract(p*.22)-.5;float pt=h21(i+11.);if(pt>.6)o.alb=mix(o.alb,vec3(.97,.93,.85),smoothstep(.2,.17,abs(length(u)-.28)-.02)*.8);else if(pt>.35)o.alb=mix(o.alb,vec3(.97,.93,.85),smoothstep(.08,.05,abs(u.x+.2*sin(p.y*.4)))*.8);`,
    });
    // Trees stand up as you approach
    w.props({
      count: 130, loop: 460, flat: true, double: true,
      geo: (k) => { k.cyl(0.3, 0.4, 3, { p: [0, 1.5, 0], c: 0x9a5a3c }, 4); for (let i = 0; i < 3; i++) k.cone(3.4 - i * 0.8, 4, { p: [0, 4 + i * 2.2, 0], c: [0x1f8f7a, 0x35a88a, 0x6cc49c][i] as number, r: [0, i * 0.4, 0] }, 6); },
      place: (_i, r) => ({ s: r.range(0, 460), x: r.sign() * r.range(11.5, 60), y: -6, k: r.range(0.8, 2), yaw: r.range(0, 6) }),
      vert: 'float un=smoothstep(200.,90.,a.x-uCar.z+sd.x*40.);float e=1.-un;p.yz=rot(-e*1.5)*p.yz;p.xz*=1.+e*.4;p.y*=mix(.25,1.,un);',
      frag: 'if(o.sd.x>.6)o.alb=o.alb.gbr*1.1;o.alb*=.95+.1*vn(o.l*6.);o.rough=.95;',
    });
    // Cranes
    w.props({
      count: 90, loop: 520, flat: true, double: true,
      geo: (k) => paper(k, [
        [[0, 0, -0.6], [0, 0.5, 0.2], [0.35, 0, 0.3]], [[0, 0, -0.6], [-0.35, 0, 0.3], [0, 0.5, 0.2]], [[0, 0.1, -0.5], [0, 1.1, -1.5], [0.1, 0.3, -0.3]], [[0, 1.1, -1.5], [0, 0.95, -2], [0.06, 1.0, -1.5]],
        [[0, 0.2, 0.3], [0, 1.3, 1.6], [0.1, 0.3, 0.2]], [[0.1, 0.35, -0.4], [2.3, 0.5, 0.1], [0.1, 0.35, 0.5]], [[-0.1, 0.35, -0.4], [-0.1, 0.35, 0.5], [-2.3, 0.5, 0.1]],
      ], 0xffffff),
      place: (_i, r) => ({ s: r.range(0, 520), x: r.range(-60, 60), y: r.range(7, 34), k: r.range(0.8, 2.4) }),
      vert: 'float t=uTime*(5.+sd.x*3.)+sd.y*20.;float w=max(abs(p.x)-.12,0.);p.y+=sin(t)*w*.75;a.y+=sin(uTime*.5+sd.z*9.)*8.;a.z+=cos(t)*.3;',
      frag: 'float h=o.sd.x*4.;o.alb=h<1.?vec3(.95,.24,.20):h<2.?vec3(.98,.95,.88):h<3.?vec3(.16,.30,.70):vec3(.98,.72,.22);o.rough=.95;o.alb*=.92+.16*step(.5,fract(o.l.x*2.+o.l.z*2.));',
    });
    // Mobile strings
    w.weather({ count: 190, size: 0.22, box: [70, 40, 90], vel: [1.6, -2.4, 0.4], color: 0xffffff, power: 1, vert: 'p.x+=sin(uTime*2.+r.x*30.)*1.4;', frag: 'float an=r.w*TAU+uTime*(2.+r.x*3.);vec2 p=rot(an)*q;p.y*=1.+2.5*abs(sin(uTime*3.+r.y*20.));float a=smoothstep(.02,-.02,max(abs(p.x)-.55,abs(p.y)-.35));vec3 c=r.x<.33?vec3(.95,.25,.2):r.x<.66?vec3(.97,.94,.86):vec3(.2,.35,.75);return vec4(c*a*.8,a);' });
    const bright = 'o.alb*=.93+.14*vn(o.l*5.);o.rough=.95;o.emi+=o.alb*.12;';
    w.skin('block', { flat: true, geo: (k) => { k.poly('octa', 1.5, { p: [0, 1.25, 0], s: [1, 0.86, 1], c: 0xe4124e }); k.poly('octa', 1.0, { p: [0, 1.25, 0], s: [1.5, 0.5, 1.5], r: [0, 0.78, 0], c: 0xffffff }); }, frag: bright, vert: 'float un=smoothstep(150.,70.,a.x-uCar.z);p.xz*=.3+.7*un;p.y*=.1+.9*un;p.xz=rot(uTime*.8+b.y*6.+(1.-un)*4.)*p.xz;' });
    w.skin('tower', { flat: true, geo: (k) => { for (let i = 0; i < 5; i++) k.cyl(0.85, 0.85, 1.6, { p: [0, 0.8 + i * 1.6, 0], r: [0, (i % 2) * 0.7, 0], c: i % 2 ? 0xffffff : 0xe4124e }, 4); }, frag: bright, vert: 'float un=smoothstep(170.,80.,a.x-uCar.z);p.y*=.04+.96*un;p.xz=rot(p.y*.12*sin(uTime))*p.xz;' });
    w.skin('bar', { flat: true, geo: (k, hw) => { const n = 12; for (let i = 0; i < n; i++) { const x = -hw + ((i + 0.5) * hw * 2) / n; k.ext([[-hw / n, 0], [0, 1.1], [hw / n, 0]], 0.3, 0, { p: [x, 0, 0], c: i % 2 ? 0xffffff : 0xe4124e }); } }, frag: bright, vert: 'float un=smoothstep(140.,70.,a.x-uCar.z);p.y*=un;' });
    w.skin('mote', { flat: true, geo: (k) => k.poly('tetra', 0.42, { c: 0xffffff, m: M.glow(0.6) }), vert: 'p.xz=rot(uTime*3.+b.y*6.)*p.xz;p.y+=.15*sin(uTime*4.+a.x*.3);', frag: 'o.alb=vec3(1.,.32,.16);o.emi=vec3(1.,.30,.12)*.75;' });
  },
});
