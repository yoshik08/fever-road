import { M } from '../render/kit';
import { defineFlip } from './types';

export default defineFlip({
  id: 'ice',
  name: 'The Lake Remembers',
  tagline: 'there is another you, exactly one ice thickness down',
  twist: 'Almost no grip. Sliding sideways makes you faster, so drift on purpose.',
  order: 25,
  car: 'sled',
  palette: { sunDir: [-0.35, 0.28, -0.9], sun: 0xbfe8ff, sunPower: 0.9, ambient: 1.15, fog: 0x0c2446, fogTint: 0.3, fogFar: 380, hazard: 0xff5a2a, edge: 0xc8f4ff, accent: 0xff7ad8, road: 0x0a2238 },
  look: { shadows: 0x1a4ab0, highlights: 0xd8fff6, tint: 0.3, bloom: 0.7, saturation: 1.15, rays: 0.3 },
  sky: `float y=d.y,a=atan(d.x,-d.z);vec3 c=mix(vec3(.05,.16,.28),vec3(.004,.010,.04),smoothstep(-.02,.5,y));c+=(stars(d,80.,.08)+stars(d.zxy,150.,.06)*.6)*vec3(.9,1.,1.3)*1.6*smoothstep(-.02,.2,y);
    // Three curtains of light
    for(int i=0;i<3;i++){float f=float(i);float w=sin(a*(1.6+f*.7)+f*2.1+uTime*.10)*.16+.10*sin(a*(4.+f)-uTime*.17);float b=.20+f*.17+w;float h=y-b;if(h<=0.)continue;float ray=.45+.55*vn(vec2(a*(30.+f*9.)+uTime*.5,f*3.))*(.7+.5*vn(vec2(a*80.,uTime*.9)));float v=smoothstep(0.,.03,h)*exp(-h*(4.6+f))*ray;c+=mix(vec3(.08,1.25,.62),vec3(.75,.22,1.25),smoothstep(.0,.34,h+f*.05))*v*1.05*(1.+.4*uBeat.x);}
    float m=acos(clamp(dot(d,uSunDir),-1.,1.));if(m<.052)c+=vec3(1.3,1.4,1.5)*smoothstep(.052,.049,m)*(.75+.35*fbm(d*30.));c+=vec3(.2,.35,.5)*smoothstep(.02,.0,abs(m-.20))*.35+vec3(.2,.3,.4)*exp(-m*7.)*.5;return c;`,
  road: {
    halfWidth: 10, edge: 'soft', thickness: 0.4,
    shape: { yaw: 0.9, yawLen: 520, pitch: 0.08, pitchLen: 400, bank: 0.3 },
    surface: `vec2 p=o.r.xz;float n=fbm(p*.22);vec3 v=voro(p*.16+n*.5);vec3 v2=voro(p*.55+9.);float cr=smoothstep(.05,.0,v.y)+smoothstep(.03,.0,v2.y)*.45;o.alb=mix(vec3(.01,.05,.09),vec3(.06,.20,.28),n);o.rough=.035+.10*smoothstep(.5,.8,n);
      o.emi=vec3(.45,.85,1.)*cr*.24;o.n=normalize(vec3((n-.5)*.03,1.,(vn(p*.3)-.5)*.03));
      // Something large keeps pace underneath
      vec2 w=vec2(p.x-6.*sin(uTime*.23),p.y-uCar.z-26.-9.*sin(uTime*.31));w=rot(.25*sin(uTime*.2))*w;float bd=length(vec2(w.x/2.4,w.y/9.))-1.;float tl=length(vec2(w.x/(2.8*smoothstep(-15.,-11.,-w.y-24.)+.2),(w.y+11.5)/1.5))-1.;float wh=smoothstep(.25,-.2,min(bd,tl));o.alb*=1.-.85*wh;o.emi*=1.-.5*wh;float ey=smoothstep(.3,.1,length(vec2(abs(w.x)-1.6,w.y-5.6)));o.emi+=vec3(1.,.8,.4)*ey*.8;
      float sn=smoothstep(.52,.75,fbm(p*vec2(.25,.08)+5.)+smoothstep(7.,11.,abs(p.x))*.4);o.alb=mix(o.alb,vec3(.82,.90,.97),sn);o.rough=mix(o.rough,.9,sn);o.emi*=1.-sn;
      float d=abs(p.x-uCar.x);float tr=smoothstep(.10,.02,abs(d-.72))*step(p.y,uCar.z)*exp((p.y-uCar.z)*.03);o.alb=mix(o.alb,vec3(.8,.95,1.),tr*.8);`,
  },
  physics: { grip: 1.7, steer: 27, air: 0.8 },
  music: { bpm: 86, root: 54, scale: 'lydian', pad: 'glass', bass: 'sub', lead: 'bell', arp: 'glass', drums: 'half', density: 0.4, reverb: 0.85, chords: [0, 4, 1, 5] },
  spawn: { weights: { single: 3, pair: 2.4, slalom: 3, gate: 1.4, ramp: 1.6, motes: 3, hurdle: 1.4, pads: 1.6 }, spacing: 1.2 },
  bans: ['butter'],
  captions: ['Do not look down. He is shy.', 'The ice says your name with an accent.', 'Every star up there is also down here, being careful.'],
  tick(g, dt) {
    const c = g.car;
    if (!c.grounded) return;
    const slip = Math.abs(c.vx);
    if (slip > 11) {
      g.shove(dt * (slip - 9) * 0.9);
      if ((g.flip.mem['n'] = (g.flip.mem['n'] ?? 0) + 1) % 10 === 0) g.events.push({ type: 'cue', name: 'skid', x: c.x, s: c.s });
    }
  },
  build(w) {
    w.terrain({
      width: 420, columns: 90, sink: -0.3,
      height: 'float a=abs(p.x);float r=1.-abs(fbm(p*.012)*2.-1.);return -.25+smoothstep(26.,170.,a)*(r*r*95.-12.)+vn(p*.2)*.4*smoothstep(12.,20.,a);',
      surface: 'vec2 p=o.r.xz;float st=smoothstep(.55,.8,o.u.x);float n=fbm(p*.09);o.alb=mix(vec3(.05,.12,.20),vec3(.72,.84,.95),st*smoothstep(.25,.5,n+st*.3));o.rough=mix(.25,.85,st);vec2 q=p*3.;o.emi=vec3(.7,.9,1.)*step(.992,h21(floor(q)))*(.5+.5*sin(uTime*3.+p.x))*.8;',
    });
    // Frozen breakers and spires
    w.props({
      count: 120, loop: 560, flat: true,
      geo: (k) => { k.cyl(0.1, 1.5, 11, { p: [0, 5, 0], r: [0, 0, 0.1], c: 0x9fe4ff, m: [0.35, 0.04, 0.1, 0.35] }, 6); k.cyl(0.1, 1.0, 7, { p: [1.4, 3, 0.5], r: [0.2, 0, -0.35], c: 0x9fe4ff, m: [0.35, 0.04, 0.1, 0.35] }, 5); k.cyl(0.1, 0.9, 5.4, { p: [-1.2, 2.3, -0.4], r: [-0.2, 0, 0.45], c: 0x9fe4ff, m: [0.35, 0.04, 0.1, 0.35] }, 5); },
      place: (_i, r) => ({ s: r.range(0, 560), x: r.sign() * (13 + Math.pow(r.next(), 1.5) * 90), y: -0.8, k: r.range(0.5, 2.4), yaw: r.range(0, 6) }),
      frag: 'float d=smoothstep(9.,0.,o.l.y);o.alb=mix(vec3(.55,.90,1.),vec3(.05,.25,.45),d);o.emi=mix(vec3(.10,.55,.42),vec3(.42,.16,.62),o.sd.x)*(.16+.5*pow(1.-max(dot(o.n,o.v),0.),2.));',
    });
    // Lanterns hung from nothing
    w.props({
      count: 40, loop: 520, geo: (k) => { k.lathe([[0.5, 0], [0.75, 0.5], [0.75, 1.4], [0.5, 1.9]], { c: 0xffb060, m: M.glow(2.2) }, 8); k.cone(0.9, 0.6, { p: [0, 2.2, 0], c: 0x141a26, m: M.metal }, 8); k.cyl(0.7, 0.6, 0.2, { p: [0, -0.1, 0], c: 0x141a26, m: M.metal }, 8); k.cyl(0.02, 0.02, 30, { p: [0, 17, 0], c: 0x4a5a70 }, 4); },
      place: (_i, r) => ({ s: r.range(0, 520), x: r.sign() * r.range(11, 26), y: r.range(3, 9), k: r.range(0.7, 1.2) }), vert: 'float h=max(0.,20.-p.y)*.05;p.x+=sin(uTime*1.1+sd.x*9.)*h*.6;',
    });
    w.weather({ count: 700, size: 0.08, box: [60, 30, 80], vel: [1.6, -2.2, 0.5], color: 0xe8f6ff, power: 1.2, vert: 'p.x+=sin(uTime+r.x*40.)*.8;' });
    w.skin('block', { flat: true, geo: (k) => { k.poly('ico', 1.35, { p: [0, 1.05, 0], c: 0xff7a4a, m: [0.3, 0.05, 0.25, 0.25] }, 1); k.poly('octa', 0.7, { p: [0, 1.05, 0], c: 0xffd0a0, m: M.glow(2.5) }); }, vert: 'p*=1.+.18*(h31(floor(position*4.))-.5);' });
    w.skin('tower', { flat: true, geo: (k) => { k.cyl(0.05, 1.0, 8, { p: [0, 4, 0], c: 0xff7a4a, m: [0.3, 0.05, 0.3, 0.25] }, 6); k.cyl(0.05, 0.6, 4, { p: [0.7, 2, 0], r: [0, 0, -0.3], c: 0xff7a4a, m: [0.3, 0.05, 0.3, 0.25] }, 5); } });
    w.skin('bar', { flat: true, geo: (k, hw) => { for (let i = 0; i < 18; i++) { const x = -hw + ((i + 0.5) * hw * 2) / 18; k.cyl(0.05, 0.42, 0.8 + (i % 3) * 0.22, { p: [x, 0.4, 0], r: [0.1 * ((i % 5) - 2), 0, 0.12 * ((i % 4) - 1.5)], c: 0xff7a4a, m: [0.3, 0.05, 0.4, 0.25] }, 5); } } });
  },
});
