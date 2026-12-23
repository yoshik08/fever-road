import { M } from '../render/kit';
import { defineFlip } from './types';

/** The face of the wave, from trough (left) to lip (right). Mirrored in GLSL. */
const face = (x: number, s: number, t: number): number => {
  const u = Math.max(0, (x + 10) / 20);
  return 6.2 * u * u + 0.45 * Math.sin(s * 0.06 + t * 1.5);
};

export default defineFlip({
  id: 'tide',
  name: 'Surfing the Afternoon',
  tagline: 'the light came in and nobody closed the blinds',
  twist: 'You ride the face of a wave of sunlight. It always slides you down; the higher you hold, the faster you go.',
  order: 33,
  car: 'board',
  palette: { sunDir: [0.75, 0.4, -0.7], sun: 0xffc27a, sunPower: 1.3, ambient: 0.8, fog: 0xc24a3a, fogTint: 0.25, fogFar: 400, hazard: 0x3af0ff, edge: 0xffe6a0, accent: 0xffe6a0, road: 0xc8402a },
  look: { exposure: 0.84, shadows: 0x5a1a8a, highlights: 0xffe6a8, tint: 0.3, bloom: 0.55, saturation: 1.18, contrast: 1.2, vignette: 0.45, rays: 0.8 },
  sky: `float y=d.y,a=atan(d.x,-d.z);vec3 c=mix(vec3(.95,.38,.18),vec3(.05,.24,.38),smoothstep(-.02,.42,y));c=mix(c,vec3(.015,.05,.16),smoothstep(.35,.95,y));float s=acos(clamp(dot(d,uSunDir),-1.,1.));c+=vec3(1.7,1.2,.5)*smoothstep(.15,.145,s)+vec3(1.,.42,.12)*exp(-s*3.2)*.5;float an=atan(dot(d,cross(uSunDir,vec3(0,1,0))),d.y-uSunDir.y);c+=vec3(1.,.75,.3)*step(.5,fract(an*1.9+uTime*.04))*smoothstep(1.4,.15,s)*.12;
    vec2 q=vec2(a*3.+uTime*.02,y*8.);if(y>.02&&y<.6){float cl=fbm(q);c=mix(c,vec3(1.1,.45,.30),smoothstep(.55,.75,cl)*smoothstep(.02,.12,y)*smoothstep(.6,.2,y)*.8);}return c;`,
  road: {
    halfWidth: 10, edge: 'soft',
    shape: { yaw: 0.7, yawLen: 600, pitch: 0.08, pitchLen: 400, bank: 0 },
    height: { js: face, glsl: 'float u=max(0.,(p.x+10.)/20.);return 6.2*u*u+.45*sin(p.y*.06+uFt*1.5);' },
    surface: `vec2 p=o.r.xz;float u=(p.x+10.)/20.;vec2 q=vec2(p.x*.5+uTime*1.8,p.y*.10+p.x*.05);float n=fbm(q),m=fbm(q*2.4+n*2.);o.alb=mix(vec3(.10,.015,.17),vec3(.62,.09,.10),smoothstep(.0,.55,u+.25*(n-.5)));o.alb=mix(o.alb,vec3(1.,.55,.10),smoothstep(.5,1.,u+.3*(n-.5)));o.rough=.06;o.metal=.2;o.n=normalize(vec3((m-.5)*.7,1.,(n-.5)*.5));
      float ln=smoothstep(.07,.0,abs(fract(q.x*.55+n*1.4)-.5)-.0);o.emi=mix(vec3(.75,.12,.35),vec3(1.,.62,.15),u)*ln*.45*(.3+u);float foam=smoothstep(.62,.82,m*.6+u*.52);o.alb=mix(o.alb,vec3(1.,.97,.88),foam);o.rough=mix(o.rough,.8,foam);
      float d=p.x-uCar.x;float ah=uCar.z-p.y;float wk=smoothstep(.5,.0,abs(d+ah*.10))*step(0.,ah)*exp(-ah*.05);o.alb=mix(o.alb,vec3(1.),wk);o.edge=.25;`,
  },
  physics: { grip: 4.6, steer: 27, gravity: 36 },
  music: { bpm: 114, root: 52, scale: 'mixolydian', pad: 'glass', bass: 'pluck', lead: 'pluck', arp: 'pluck', drums: 'shuffle', density: 0.6, swing: 0.12, reverb: 0.45, chords: [0, 6, 3, 0] },
  spawn: { weights: { single: 4, pair: 2.4, slalom: 2.4, movers: 2, motes: 3, ramp: 2, hurdle: 1, rollers: 1.4 }, spacing: 1.02 },
  captions: ['Four in the afternoon, forever, at last.', 'The dog says lean.', 'Warm patches on the floor of the world.'],
  tick(g) {
    const c = g.car;
    const u = Math.max(0, (c.x + 10) / 20);
    if (c.grounded) g.flip.force = -30 * u;
    g.flip.push = 0.86 + 0.5 * u;
  },
  build(w) {
    w.terrain({
      width: 330, columns: 110, sink: -0.6,
      height: 'float r=p.x-9.;if(p.x<0.){return -.8+sin(p.x*.08+uTime)*1.2*smoothstep(-10.,-40.,p.x)+fbm(p*.05+uTime*.1)*2.;}float c=smoothstep(0.,34.,r);return 6.+c*46.+fbm(vec2(p.x*.05-uTime*.3,p.y*.02))*10.*c+6.*c*sin(p.y*.02+uTime*.3);',
      surface: 'vec2 p=o.r.xz;float h=sat(o.r.y/56.);float n=fbm(vec2(p.x*.10-uTime*.7+o.r.y*.06,p.y*.025));float st=smoothstep(.05,.0,abs(fract(n*5.+h*2.)-.5)-.06);o.alb=mix(vec3(.55,.08,.10),vec3(1.,.52,.10),h+.3*n);o.alb=mix(o.alb,vec3(1.,.86,.60),st*.45+smoothstep(.78,.98,h+.25*n));o.rough=.08;o.metal=.2;o.emi=vec3(1.,.42,.06)*(.06+.42*h*h);if(p.x<0.){o.alb=mix(vec3(.01,.13,.22),vec3(.20,.03,.20),smoothstep(-90.,-6.,p.x));o.emi=vec3(0.);}',
    });
    // The lip: a sheet of light curling right over the road
    w.props({
      count: 34, loop: 680, fixed: true, bendy: true, double: true,
      geo: (k) => k.slab(1, 1, 20.4, 30, 1, 4, { p: [0, 0, 0], c: 0xffffff, m: [0.15, 0.08, 0, 0] }),
      place: (i) => ({ s: i * 20, x: 0, y: 0 }),
      vert: 'float t=position.x+.5;float br=.5+.5*sin(a.x*.012+uTime*.25);float ed=t*(.72+.28*br);float an=-.35+ed*2.75;float R=33.+3.*sin(a.x*.03-position.z*.03+uTime*.6);vec2 c=vec2(2.,24.);p=vec3(c.x+cos(an)*R*1.05,c.y+sin(an)*R,p.z);p.y+=position.y*.8*(1.-t);n=vec3(-cos(an),-sin(an),0.);p.y-=t*t*3.*vn(vec2((a.x-position.z)*.25,uTime*1.5));u=vec4(t,an,a.x-position.z,0.);',
      frag: 'float f=fbm(vec2(o.u.z*.05,o.u.x*7.-uTime*1.3));float st=smoothstep(.07,.0,abs(fract(f*4.+o.u.x*2.)-.5)-.05);o.alb=mix(vec3(.50,.06,.10),vec3(1.,.50,.08),o.u.x+.25*f);o.alb=mix(o.alb,vec3(1.,.90,.70),smoothstep(.80,.97,o.u.x+.12*f)+st*.35);o.emi=vec3(1.,.40,.06)*(.12+.30*o.u.x)+vec3(1.,.7,.3)*st*.14;',
    });
    // Spray from the lip
    w.weather({ count: 620, size: 0.12, box: [70, 34, 90], vel: [-9, 3, 4], color: 0xfff0b0, power: 1.4, stretch: 2.4, vert: 'size*=.5+r.w;' });
    // Things left on the windowsill, enormous and afloat
    w.props({
      count: 44, loop: 620,
      geo: (k) => { k.lathe([[0.001, 0], [2.6, 0.1], [3, 1.4], [2.9, 4.6], [3.3, 5], [3.1, 5.2], [2.6, 4.4], [2.5, 0.8]], { c: 0xffffff, m: M.gloss }, 28); k.torus(1.5, 0.36, { p: [3.4, 2.7, 0], c: 0xffffff, m: M.gloss }, 8, 22); k.cyl(2.6, 2.6, 0.1, { p: [0, 4.2, 0], c: 0x5a2a12, m: M.gloss }, 26); },
      place: (_i, r) => ({ s: r.range(0, 620), x: -r.range(15, 110), y: 0, k: r.range(0.6, 1.7), yaw: r.range(0, 6) }),
      vert: 'a.z+=sin(uTime*.9+sd.x*9.)*1.2-1.;p.xy=rot(sin(uTime*.7+sd.y*9.)*.35)*p.xy;p.yz=rot(cos(uTime*.6+sd.z*9.)*.25)*p.yz;',
      frag: 'if(o.alb.r>.9){vec3 c=o.sd.x<.3?vec3(.95,.30,.20):o.sd.x<.6?vec3(.10,.52,.62):o.sd.x<.8?vec3(.98,.94,.86):vec3(.42,.30,.75);float b=step(abs(o.l.y-2.6),.5);o.alb=mix(c,vec3(1.,.96,.88),b*step(o.sd.y,.6));}',
    });
    w.props({
      count: 34, loop: 600, double: true,
      geo: (k) => { k.loft([{ z: 6, w: 0.3, y0: 0.4, y1: 1.4 }, { z: 3, w: 2, y0: -0.4, y1: 1.6, n: 3 }, { z: -3, w: 2, y0: -0.4, y1: 1.6, n: 3 }, { z: -6, w: 0.3, y0: 0.6, y1: 2 }], { c: 0xffffff, m: M.matte }, 18, 5); k.ext([[0, 0], [5, 0.4], [0, 9]], 0.05, 0, { p: [0, 1.6, 0.4], r: [0, Math.PI / 2, 0], c: 0xffffff, m: M.matte }); k.cyl(0.08, 0.08, 10, { p: [0, 6, 0.4], c: 0x8a5a2a }, 6); },
      place: (_i, r) => ({ s: r.range(0, 600), x: -r.range(18, 130), y: 0.5, k: r.range(0.6, 1.4), yaw: r.range(0, 6) }),
      vert: 'a.z+=sin(uTime+sd.x*9.)*.9;p.xy=rot(sin(uTime*.8+sd.y*9.)*.16)*p.xy;', frag: 'if(o.alb.b>.9&&o.l.y>1.65)o.alb=mix(vec3(.98,.95,.88),pal(o.sd.x)*.7+.2,step(.5,fract(o.l.y*.4)));',
    });
    w.skin('block', { geo: (k) => { k.lathe([[0.001, 0], [0.8, 0.2], [1.2, 0.9], [0.95, 1.5], [0.35, 1.9], [0.001, 2]], { c: 0xffffff, m: M.gloss }, 24); k.torus(1.2, 0.14, { p: [0, 0.9, 0], r: [Math.PI / 2, 0, 0], c: 0x3a2ad0, m: M.glow(1.6) }, 8, 30); k.ball(0.22, { p: [0, 2.1, 0], c: 0x3a2ad0, m: M.glow(2.6) }, 12, 8); }, frag: 'if(vM.z<.1)o.alb=mix(vec3(.23,.16,.85),vec3(1.),step(.5,fract(atan(o.l.z,o.l.x)*.955)));', vert: 'p.xy=rot(sin(uTime*2.+b.y*9.)*.22)*p.xy;' });
    w.skin('tower', { geo: (k) => { k.cyl(0.3, 0.3, 8, { p: [0, 4, 0], c: 0xffffff, m: M.gloss }, 14); for (let i = 0; i < 7; i++) k.cyl(0.315, 0.315, 0.55, { p: [0, 0.6 + i * 1.15, 0], c: 0x3a2ad0, m: M.glow(0.7) }, 14); k.dome(2.0, { p: [0, 7.2, 0], s: [1, 0.5, 1], c: 0x3a2ad0, m: M.satin }, 16, 5); }, double: true, frag: 'if(o.l.y>7.2)o.alb=mix(vec3(.23,.16,.85),vec3(1.),step(.5,fract(atan(o.l.z,o.l.x)*1.27)));', vert: 'p.xy=rot(.16*sin(uTime+b.y*9.))*p.xy;' });
    w.skin('roller', { geo: (k) => k.ball(1.6, { p: [0, 1.6, 0], c: 0xffffff, m: M.gloss }, 26, 18), vert: 'p.y-=1.6;p.yz=rot(-uTime*7.)*p.yz;n.yz=rot(-uTime*7.)*n.yz;p.y+=1.6;', frag: 'vec3 l=o.l-vec3(0.,1.6,0.);float s=floor((atan(l.z,l.x)/TAU+.5)*6.);o.alb=mod(s,2.)<.5?vec3(1.):s<2.?vec3(.23,.16,.85):s<4.?vec3(.95,.25,.18):vec3(1.,.80,.10);' });
  },
});
