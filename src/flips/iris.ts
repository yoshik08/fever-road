import { smooth } from '../core/math';
import { M } from '../render/kit';
import { defineFlip } from './types';

export default defineFlip({
  id: 'iris',
  name: 'The Chrome Stare',
  tagline: 'it was not looking at anything else anyway',
  twist: 'The eye drags you towards whatever it looks at. When it blinks, you are free.',
  order: 2,
  car: 'toaster',
  palette: { sunDir: [0, 0.42, -0.9], sun: 0xffffff, sunPower: 0.9, ambient: 0.9, fog: 0x8a94ad, fogFar: 460, hazard: 0xff1a1a, edge: 0xffffff, accent: 0xff2a50, road: 0x050506 },
  look: { shadows: 0x8090c0, highlights: 0xffffff, tint: 0.2, saturation: 1.05, contrast: 1.24, rays: 0.2 },
  skyLib: `vec3 eye(vec3 d){
    vec3 g=normalize(vec3(0.,.44,-1.));vec3 u=normalize(cross(vec3(0,1,0),g)),v=cross(g,u);
    vec3 bg=mix(vec3(.62,.66,.75),vec3(.10,.11,.16),smoothstep(-.05,.9,d.y));bg*=.7+.3*fbm(d*3.+uTime*.03);
    if(dot(d,g)<.05)return bg;
    vec2 q=vec2(dot(d,u),dot(d,v))/.66;float open=uMem.x;
    float lidU=.62*open*(1.-q.x*q.x*.85)-.02,lidD=-.52*open*(1.-q.x*q.x*.85)+.02;
    float in_=smoothstep(.0,.03,lidU-q.y)*smoothstep(.0,.03,q.y-lidD)*step(abs(q.x),1.08);
    // Lids are folded metal skin
    float fold=abs(q.y>0.?q.y-lidU:lidD-q.y);vec3 lid=bg*(.55+.6*smoothstep(0.,.5,fold))+vec3(.5,.1,.1)*exp(-fold*26.)*.9;
    lid*=1.-.45*smoothstep(.02,.0,abs(fold-.12)-.004);
    float lash=smoothstep(.02,.0,abs(fract(atan(q.x,abs(q.y)+.35)*9.)-.5)-.06)*smoothstep(.34,.02,fold)*step(0.,q.y);lid*=1.-lash*.85;
    if(in_<=0.)return lid;
    vec2 look=vec2(uMem.y*.20,-.12+uMem.z*.05);vec2 e=q-look;float r=length(e),a=atan(e.y,e.x);
    float vein=0.;if(r>.385&&length(q)>.35)vein=smoothstep(.60,.64,fbm(vec2(a*3.,r*5.)+fbm(e*7.)))*smoothstep(.35,1.,length(q));
    vec3 ball=mix(vec3(.95,.93,.92),vec3(.75,.12,.12),vein*.85)*(1.15-.55*dot(q,q));
    vec3 ir=vec3(0.);if(r<.40){float fib=fbm(vec2(a*14.,r*3.-uTime*.05))*.6+fbm(vec2(a*42.,r*7.))*.5;
    ir=mix(vec3(1.,.42,.06),vec3(.75,.03,.12),smoothstep(.10,.38,r))*(.35+1.3*fib);ir+=vec3(1.4,.9,.25)*smoothstep(.05,.0,abs(r-.17-.02*fib))*.8;
    ir*=smoothstep(.40,.33,r);}float iris=smoothstep(.40,.385,r);
    float pu=.105+.035*uBeat.x*(1.-uCalm)+.03*uDrive.y+.05*uMem.w;float pupil=smoothstep(pu+.012,pu,r*(1.+.05*sin(a*2.)));
    vec3 c=mix(ball,ir,iris);c=mix(c,vec3(.002),pupil);c+=vec3(2.6)*smoothstep(.055,.03,length(e-vec2(-.11,.13)))+vec3(1.)*smoothstep(.03,.01,length(e-vec2(.09,-.10)));
    c*=smoothstep(.0,.16,lidU-q.y)*.65+.35;
    return mix(lid,c,in_);}`,
  // It is behind you as well. Whatever is made of chrome looks at you with it.
  sky: 'd.z=-abs(d.z);return eye(d)*1.05;',
  road: {
    halfWidth: 8.5, edge: 'rail', thickness: 0.5,
    shape: { yaw: 0.6, yawLen: 560, pitch: 0.2, pitchLen: 340, bank: 1.2 },
    surface: `vec2 p=o.r.xz;o.alb=vec3(.012);o.rough=.05;o.metal=.4;
      float g=max(line(fract(p.x/2.125)-.5,.012),line(fract(p.y/8.5)-.5,.004));o.emi=vec3(.5)*g*.35;
      // Where the gaze lands
      float d=p.x-uMem.y*uHw*.72;float beam=exp(-d*d*.32)*smoothstep(.35,.9,uMem.x);float ah=p.y-uCar.z;
      o.emi+=vec3(1.,.04,.10)*beam*(.32+.5*smoothstep(.45,.5,fract(ah*.08-uTime*1.5)))*smoothstep(-10.,10.,ah);
      o.n=normalize(vec3(sin(p.x*1.7+p.y*.13)*.012,1.,cos(p.y*.4)*.012));`,
  },
  physics: { grip: 8 },
  music: { bpm: 118, root: 41, scale: 'phrygian', pad: 'choir', bass: 'acid', lead: 'fm', arp: 'square', drums: 'industrial', density: 0.45, reverb: 0.35, chords: [0, 0, 1, 0] },
  spawn: { weights: { single: 2, pair: 3, gate: 2.5, slalom: 2, movers: 2.4, hurdle: 1.8, motes: 1.5, ramp: 1 } },
  captions: ['Do not make eye contact. Too late.', 'It blinks when it is bored of you.', 'Everything here reflects badly on you.'],
  start(g) {
    g.flip.mem['next'] = 3.2;
  },
  tick(g) {
    const m = g.flip.mem;
    const t = g.flip.t;
    // Blink every few seconds, then pick a new place to stare.
    if (t > (m['next'] ?? 0) + 0.5) {
      m['next'] = t + g.flip.dice.range(2.6, 4.2);
      m['to'] = g.flip.dice.range(-1, 1);
    }
    const until = (m['next'] ?? 0) - t;
    const open = until > 0 ? smooth(0, 0.18, until) * smooth(0, 0.3, 4.6 - until) : smooth(0.3, 0.5, -until);
    m['open'] = until > 0 && until < 0.18 ? smooth(0, 0.18, until) : until <= 0 ? smooth(0.22, 0.5, -until) : 1;
    m['gaze'] = (m['gaze'] ?? 0) + ((m['to'] ?? 0) - (m['gaze'] ?? 0)) * 0.03;
    const dx = (m['gaze'] ?? 0) * g.flip.def.road.halfWidth * 0.72 - g.car.x;
    g.flip.force = Math.max(-26, Math.min(26, dx * 7)) * (open > 0.4 ? 1 : 0);
  },
  update(w) {
    const g = w.sim;
    if (!g) return;
    const m = g.flip.mem;
    w.mem.set(m['open'] ?? 1, m['gaze'] ?? 0, Math.sin(w.age * 0.7), Math.min(1, g.stats.crashes * 0.3));
  },
  build(w) {
    w.terrain({
      width: 420, columns: 100, sink: -0.7,
      height: `float a=abs(p.x);float k=smoothstep(9.,70.,a);float h=sin(p.x*.05+sin(p.y*.021)*2.)*cos(p.y*.043)*8.+sin(p.y*.09+p.x*.02)*3.;return h*k-1.+smoothstep(140.,420.,a)*46.*(.5+.5*sin(p.y*.012+p.x*.01));`,
      surface: 'o.alb=vec3(.93,.94,.97);o.metal=1.;o.rough=.045;vec2 p=o.r.xz;o.n=normalize(o.n+vec3(sin(p.x*.9+p.y*.4),0.,cos(p.y*.7-p.x*.3))*.018);',
    });
    w.props({
      count: 54, loop: 620, geo: (k) => k.ball(1, { c: 0xf4f6ff, m: M.chrome }, 34, 24),
      place: (_i, r) => ({ s: r.range(0, 620), x: r.sign() * r.range(13, 90), y: r.range(1, 34), k: Math.pow(r.next(), 2) * 8 + 0.6 }),
      vert: 'a.z+=sin(uTime*(.5+sd.x)+sd.y*9.)*2.;p*=1.+.10*sin(p.y*4.+uTime*2.+sd.z*9.);',
    });
    // Mirrored obelisks that turn to follow you
    w.props({
      count: 34, loop: 680, flat: true,
      geo: (k) => { k.cyl(0.5, 1.6, 22, { p: [0, 11, 0], c: 0xe8ecf6, m: M.chrome }, 4); k.cone(0.72, 2, { p: [0, 23, 0], c: 0xff2a50, m: M.glow(1.4) }, 4); },
      place: (i, r) => ({ s: i * 20, x: (i % 2 ? 1 : -1) * r.range(17, 40), y: -4, k: r.range(0.6, 1.5), yaw: r.range(0, 6) }),
      vert: 'float c=.35*sin(a.x*.04);p.xz=rot(p.y*.09+uTime*.3)*p.xz;p.x+=c*p.y*p.y*.02;',
    });
    w.weather({ count: 160, size: 0.09, box: [70, 30, 90], vel: [0, -1.2, 0], color: 0xffffff, power: 1.2 });
    w.skin('block', {
      // Little eyes that watch the car go by
      geo: (k) => { k.ball(1.3, { p: [0, 1.35, 0], c: 0xffffff, m: M.gloss }, 28, 20); k.torus(1.36, 0.1, { p: [0, 1.35, 0], r: [0, 0, 0], c: 0xe8ecf6, m: M.chrome }, 8, 34); },
      frag: `if(vM.x<.5){vec3 q=normalize(o.l-vec3(0.,1.35,0.));vec3 f=normalize(vec3((uCar.x-o.r.x)*.12,.12,1.));float a=acos(clamp(dot(q,f),-1.,1.));
        o.alb=mix(vec3(.95,.9,.9),vec3(.8,.1,.1),smoothstep(.62,.7,fbm(q*6.))*smoothstep(.6,1.4,a));o.alb=mix(o.alb,vec3(1.,.30,.05)*(.5+fbm(vec2(atan(q.y,q.x)*7.,a*6.))),smoothstep(.62,.58,a));o.alb=mix(o.alb,vec3(.0),smoothstep(.3,.27,a));o.rough=.06;o.emi=vec3(1.,.2,.05)*smoothstep(.62,.5,a)*smoothstep(.27,.33,a)*.5;}`,
    });
    w.skin('tower', { flat: true, geo: (k) => k.cyl(0.35, 1.1, 8, { p: [0, 4, 0], c: 0xe8ecf6, m: M.chrome }, 3), vert: 'p.xz=rot(p.y*.3+uTime*1.4)*p.xz;' });
    w.skin('bar', { geo: (k, hw) => { for (let i = 0; i < 9; i++) k.cone(0.34, 1.2, { p: [-hw + ((i + 0.5) * hw * 2) / 9, 0.6, 0], c: 0xe8ecf6, m: M.chrome }, 12); k.cyl(0.12, 0.12, hw * 2, { p: [0, 0.4, 0], r: [0, 0, Math.PI / 2], c: 0xff1a1a, m: M.glow(1.6) }); } });
  },
});
