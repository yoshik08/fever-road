import { M } from '../render/kit';
import { defineFlip } from './types';

export default defineFlip({
  id: 'horizon',
  name: 'Event Horizon, No Parking',
  tagline: 'light tried to leave, you can see the marks',
  twist: 'The hole hauls you to its side, harder each time it swallows. Rings of light above are your only shortcut.',
  order: 37,
  car: 'dreamer',
  palette: { sunDir: [-0.5, 0.34, -1], sun: 0xffb060, sunPower: 1.5, ambient: 0.8, fog: 0x050208, fogTint: 0.3, fogFar: 520, hazard: 0x46b8ff, edge: 0xffa04a, accent: 0xffc27a, road: 0x0a0608 },
  look: { shadows: 0x3a1a6a, highlights: 0xffdca8, tint: 0.24, bloom: 0.9, contrast: 1.2, saturation: 1.1, rays: 0.7, vignette: 0.5 },
  skyLib: `
#if QL==0
#define STEPS 34
#else
#define STEPS 56
#endif
vec3 hole(vec3 d){vec3 g=normalize(vec3(-.5,.34,-1.));vec3 u=normalize(cross(vec3(.25,1.,0.),g)),v=cross(g,u);
      vec3 ro=-g*14.;vec3 rd=d;vec3 col=vec3(0.);float dn=0.;vec3 p=ro;float hit=0.;
      // March a bent ray past a unit mass, collecting the disc
      for(int i=0;i<STEPS;i++){float r2=dot(p,p);float r=sqrt(r2);if(r<1.){hit=1.;break;}if(r>18.&&dot(p,rd)>0.)break;float h=clamp(r*.16,.05,1.2);vec3 a=-p/(r2*r)*1.7*(1.+1.6/r);vec3 np=p+rd*h;float s0=dot(p,v),s1=dot(np,v);
        if(s0*s1<0.){vec3 c=mix(p,np,s0/(s0-s1));float cr=length(c);if(cr>2.&&cr<7.6){float an=atan(dot(c,cross(v,u)),dot(c,u));float sp=1.8/sqrt(cr);float n=vn(vec2(an*3.+uTime*sp*2.2,cr*3.2))*.6+vn(vec2(an*9.+uTime*sp*5.,cr*9.))*.4;float br=smoothstep(2.,2.7,cr)*smoothstep(7.6,3.4,cr)*(.35+1.35*n);float dop=1.+.62*sin(an+1.57);vec3 k=mix(vec3(1.9,1.45,1.),vec3(1.5,.36,.08),smoothstep(2.2,6.2,cr));col+=k*br*dop*dop*(1.-dn);dn+=(1.-dn)*br*.55;}}
        rd=normalize(rd+a*h);p=np;}
      float st=(stars(rd,70.,.07)*1.7+stars(rd.yzx,130.,.06))*(1.-hit);vec3 nb=vec3(.10,.03,.16)*pow(fbm(rd*2.4),2.)*2.+vec3(.02,.05,.12)*fbm(rd*4.+3.);return col+(1.-dn)*(1.-hit)*(st*vec3(.9,.95,1.2)+nb*.55);}`,
  sky: 'return hole(d);',
  road: {
    halfWidth: 8.5, edge: 'void', thickness: 0.3,
    shape: { yaw: 0.7, yawLen: 560, pitch: 0.3, pitchLen: 420, bank: 1.3, features: { corkscrew: 0.8 } },
    surface: `vec2 p=o.r.xz;vec2 g=abs(fract(p/vec2(2.125,4.25))-.5);float grd=max(smoothstep(.47,.495,g.x),smoothstep(.485,.498,g.y));float pull=smoothstep(8.5,-8.5,p.x);o.alb=vec3(.010,.007,.012);o.rough=.08;o.metal=.5;
      vec2 q=p;q.x+=pull*pull*2.4*sin(p.y*.05-uTime);float st=smoothstep(.72,1.,vn(vec2(q.x*1.3,p.y*.03-uTime*.6)));o.emi=vec3(1.,.42,.10)*grd*(.22+.5*pull)+vec3(1.,.55,.18)*st*pull*.9;float ar=smoothstep(.2,.0,abs(fract((p.x+abs(mod(p.y,12.)-6.)*.6)*.18+uTime*.9)-.5)-.05);o.emi+=vec3(1.,.5,.15)*ar*(.06+.35*uMem.x);`,
  },
  physics: { gravity: 30, grip: 7.5, glide: 0.5 },
  music: { bpm: 78, root: 33, scale: 'phrygian', pad: 'saw', bass: 'sub', lead: 'brass', arp: 'fm', drums: 'half', density: 0.35, reverb: 0.95, chords: [0, 1, 5, 0] },
  spawn: { weights: { single: 3, pair: 2.4, slalom: 2, ramp: 3, movers: 2, gate: 1.6, gap: 1.6, motes: 2, rollers: 1.4 } },
  captions: ['It is not hungry. It is just very good at listening.', 'From outside, you stopped moving an hour ago.', 'Abandon all hope of a refund.'],
  tick(g) {
    const t = g.flip.t;
    const w = Math.pow(Math.max(0, Math.sin(t * 0.9)), 2);
    g.flip.mem['w'] = w;
    g.flip.force = -(9 + Math.min(t, 28) * 0.45) * (0.45 + 1.1 * w);
  },
  update(w) {
    w.mem.x = w.sim?.flip.mem['w'] ?? 0;
  },
  build(w) {
    // Debris streaming towards it
    w.props({
      count: 190, loop: 620, flat: true, geo: (k) => k.poly('ico', 1, { c: 0x4a4048, m: [0.2, 0.6, 0, 0] }, 1),
      place: (_i, r) => ({ s: r.range(0, 620), x: r.sign() * r.range(12, 130), y: r.range(-40, 40), k: 0.3 + Math.pow(r.next(), 3) * 6, yaw: r.range(0, 6) }),
      vert: 'p*=1.+.5*(h31(floor(position*3.)+sd.x*9.)-.5);p.xy=rot(uTime*(sd.y-.5)+sd.z*6.)*p.xy;p.x*=1.+uMem.x*.35;a.y-=mod(uTime*(3.+sd.x*6.)+sd.y*40.,40.)-20.;',
      frag: 'o.alb*=.6+.8*vn(o.l*3.);o.emi=vec3(1.,.40,.10)*pow(1.-max(dot(o.n,o.v),0.),3.)*.6;',
    });
    // Satellites and parking meters, equally lost
    w.props({
      count: 34, loop: 600,
      geo: (k) => { k.cyl(0.18, 0.22, 5, { p: [0, 0, 0], c: 0x8a8f98, m: M.metal }, 10); k.rbox(1.2, 1.7, 0.8, 0.3, { p: [0, 3.2, 0], c: 0x8a8f98, m: M.metal }, 3); k.dome(0.6, { p: [0, 4.05, 0], s: [1, 0.7, 0.66], c: 0xbfeaff, m: M.glass }, 16, 6); k.box(0.7, 0.4, 0.05, { p: [0, 3.4, 0.42], c: 0xff3a2a, m: M.glow(2.2) }); },
      place: (_i, r) => ({ s: r.range(0, 600), x: r.sign() * r.range(11.5, 40), y: r.range(-6, 18), k: r.range(0.7, 1.9), yaw: r.range(0, 6) }), vert: 'p.xy=rot(uTime*(sd.x-.5)*1.4+sd.y*6.)*p.xy;p.yz=rot(uTime*(sd.z-.5))*p.yz;',
    });
    w.weather({ count: 700, size: 0.06, box: [90, 60, 110], vel: [-16, 3, -4], color: 0xffa050, power: 2.2, stretch: 5 });
    w.skin('block', { flat: true, geo: (k) => { k.poly('ico', 1.35, { p: [0, 1.15, 0], c: 0x1a2430, m: M.metal }, 1); k.torus(1.75, 0.09, { p: [0, 1.15, 0], r: [1.2, 0.3, 0], c: 0x46b8ff, m: M.glow(2.4) }, 6, 34); }, vert: 'p.y-=1.15;p.xz=rot(uTime*1.6+b.y*9.)*p.xz;p.y+=1.15;' });
    w.skin('tower', { flat: true, geo: (k) => { k.cyl(0.35, 0.9, 7.6, { p: [0, 3.8, 0], c: 0x1a2430, m: M.metal }, 5); for (let i = 0; i < 4; i++) k.torus(1.05 - i * 0.14, 0.06, { p: [0, 1.2 + i * 1.7, 0], r: [1.4, i, 0], c: 0x46b8ff, m: M.glow(2.4) }, 5, 26); }, vert: 'p.xz=rot(uTime*1.2+b.y*9.)*p.xz;p.x-=p.y*p.y*.012*(1.+uMem.x);' });
  },
});
