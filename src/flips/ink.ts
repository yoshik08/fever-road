import { M } from '../render/kit';
import { defineFlip } from './types';

export default defineFlip({
  id: 'ink',
  name: 'Unfinished Painting',
  tagline: 'the artist has gone for lunch',
  twist: 'The road is being painted a moment before you reach it. You see only as far as the brush.',
  order: 22,
  car: 'pen',
  palette: { sunDir: [0.4, 0.5, -0.8], sun: 0xfff8ea, sunPower: 0.7, ambient: 1, fog: 0xe9e1d0, fogTint: 0.8, fogFar: 230, hazard: 0xd21f1a, edge: 0x1a1714, accent: 0xd21f1a, road: 0x2a2622 },
  look: { exposure: 0.8, shadows: 0xbab09a, highlights: 0xfff8ea, tint: 0.18, bloom: 0.08, saturation: 1.05, contrast: 1.12, grain: 1.6, vignette: 0.3, aberration: 0.3, rays: 0 },
  skyLib: 'float brush(vec2 q){return fbm(vec2(q.x*1.2,q.y*14.));}',
  sky: `float y=d.y,a=atan(d.x,-d.z);float pap=.93+.05*fbm(d*40.)+.03*fbm(d*9.);vec3 c=vec3(.93,.89,.79)*pap;
    // Mountains as single strokes, paler with distance
    for(int i=0;i<4;i++){float f=float(i);if(y>.56-f*.075)continue;float h=.36-f*.075+ .16*(fbm(vec2(a*(1.3+f*.7)+f*7.,f))-.5)*2.+.03*fbm(vec2(a*14.,f*3.));float e=h-y;if(e<=0.)continue;float w=smoothstep(0.,.015,e)*(smoothstep(.34,.0,e)*.75+.05);w*=.55+.65*brush(vec2(a*3.+f*5.,y*2.));c=mix(c,vec3(.10,.10,.13)+(3.-f)*.13,clamp(w*(.35+f*.17),0.,1.));}
    vec3 u=normalize(cross(vec3(0,1,0),uSunDir)),v=cross(uSunDir,u);vec2 s=vec2(dot(d,u),dot(d,v));if(dot(d,uSunDir)>0.&&length(s)<.135){float r=length(s)+.012*fbm(s*22.);c=mix(c,vec3(.80,.10,.06),smoothstep(.135,.125,r)*(.80+.25*fbm(vec2(s.x*4.,s.y*38.))));}
    // Birds, two strokes each
    vec2 b=vec2(a*6.-uTime*.12,y*8.);vec2 id=floor(b);vec2 f=(fract(b)-.5)*2.;float fl=.35+.2*sin(uTime*5.+h21(id)*30.);float wg=abs(f.y-fl*abs(f.x)+.2)*3.;c=mix(c,vec3(.08),smoothstep(.16,.05,wg)*step(abs(f.x),.5)*step(.86,h21(id+5.))*step(.22,y)*step(y,.8));return c;`,
  road: {
    halfWidth: 8, edge: 'soft', thickness: 0.05,
    shape: { yaw: 0.95, yawLen: 420, pitch: 0.18, pitchLen: 320, bank: 0.8 },
    surface: `vec2 p=o.r.xz;float ah=p.y-uCar.z;float n=fbm(vec2(p.x*2.6,p.y*.05));float front=84.+uDrive.x*.35+9.*n+4.*sin(p.x*.7);float wet=smoothstep(front,front-16.,ah);if(ah>front+1.+8.*vn(vec2(p.x*7.,p.y*.4)))discard;
      float dry=smoothstep(.30,.62,fbm(vec2(p.x*3.4,p.y*.035))+.22*(1.-abs(p.x)/uHw));o.alb=mix(vec3(.86,.82,.73),vec3(.055,.05,.05),.30+.70*dry);o.rough=mix(.95,.25,(1.-wet)*.9);
      float e=uHw-abs(p.x);o.alb=mix(o.alb,vec3(.03),smoothstep(.9,.35,e+.5*(vn(vec2(p.y*.6,2.))-.5))*smoothstep(-.2,.2,e));float sp=smoothstep(.10,.06,length(fract(p*.33+h22(floor(p*.33)))-.5)-.10*h21(floor(p*.33)))*step(.86,h21(floor(p*.33)+3.));o.alb=mix(o.alb,vec3(.04),sp);
      float d=smoothstep(.20,.12,abs(p.x+.08*sin(p.y*2.)))*step(.45,fract(p.y/8.))*step(.25,vn(vec2(p.x*16.,p.y*.9)));o.alb=mix(o.alb,vec3(.80,.10,.06),d);o.edge=0.;o.fog=.35;`,
  },
  music: { bpm: 66, root: 50, scale: 'hirajoshi', pad: 'reed', bass: 'pluck', lead: 'pluck', arp: 'pluck', drums: 'taiko', density: 0.45, reverb: 0.7, chords: [0, 3, 1, 4] },
  spawn: { weights: { single: 3, pair: 3, gate: 2, slalom: 2.4, hurdle: 2, motes: 2, ramp: 1.4, wall: 1.4 }, spacing: 1.06 },
  bans: ['negative', 'comic', 'noir'],
  captions: ['He says he will add the rest of the world later.', 'Signed in the corner: you.', 'Do not smudge.'],
  build(w) {
    w.terrain({
      width: 240, columns: 70, sink: -0.15,
      height: 'float a=abs(p.x);return -.35+fbm(p*.02)*26.*smoothstep(16.,130.,a);',
      surface: 'vec2 p=o.r.xz;float n=fbm(vec2(p.x*.09,p.y*.05)+fbm(p*.03)*2.);o.alb=vec3(.91,.87,.77)*(.94+.08*vn(p*8.));float st=smoothstep(.55,.72,n)*smoothstep(1.,.80,o.u.x+.04*n);o.alb=mix(o.alb,vec3(.16,.16,.18),st*.8);float ct=smoothstep(.10,.03,abs(fract(o.r.y*.26+n*.4)-.5))*smoothstep(4.,10.,o.r.y);o.alb=mix(o.alb,vec3(.2),ct*.55);o.rough=1.;o.metal=0.;',
    });
    const ink = 'float nv=max(dot(normalize(o.n),o.v),0.);float br=fbm(vec2(o.l.x*1.6+o.l.z,o.l.y*.7)*1.7+o.sd.xy*9.);o.rough=1.;o.metal=0.;';
    // Pines, one breath each
    w.props({
      count: 150, loop: 440, double: true,
      geo: (k) => { k.tube([[0, -1, 0], [0.4, 3, 0], [-0.3, 6, 0.2], [0.5, 10, 0], [0.2, 13, 0]], 0.24, { c: 0x111111 }, 20, 6); for (let i = 0; i < 9; i++) { const a = i * 2.4; const y = 4.4 + i * 1.02; const r = 3 - i * 0.24; k.ball(1, { p: [Math.cos(a) * r * 0.62, y, Math.sin(a) * r * 0.62], s: [r * 0.62, 0.34, r * 0.5], c: 0x111111 }, 10, 6); } },
      place: (_i, r) => ({ s: r.range(0, 440), x: r.sign() * r.range(11, 70), y: -0.5, k: r.range(0.5, 1.6), yaw: r.range(0, 6) }),
      vert: 'float ap=smoothstep(170.,90.,a.x-uCar.z+sd.x*40.);p*=vec3(mix(.2,1.,ap),ap,mix(.2,1.,ap));p.x+=sin(uTime*.9+sd.x*9.+p.y*.2)*p.y*.02;p.xz*=1.+.12*vn(position*3.);',
      frag: `${ink}o.alb=mix(vec3(.05,.05,.06),vec3(.42,.42,.42),smoothstep(.45,.75,br));o.emi=vec3(.55,.53,.48)*smoothstep(.55,.15,nv)*.22;`,
    });
    // Rocks standing in unpainted water
    w.props({
      count: 46, loop: 560, geo: (k) => k.poly('ico', 4, { c: 0x111111 }, 3),
      place: (_i, r) => ({ s: r.range(0, 560), x: r.sign() * r.range(16, 100), y: -1, k: r.range(0.6, 3), yaw: r.range(0, 6) }),
      vert: 'float q=fbm(normalize(position)*2.+sd.x*9.);p*=.55+.9*q;p.y*=1.7;n=normalize(n+(q-.5));',
      frag: `${ink}float lit=dot(o.n,normalize(vec3(.4,.8,.3)));o.alb=mix(vec3(.06),vec3(.88,.84,.75),smoothstep(-.1,.75,lit+.6*(br-.5)));`,
    });
    // Blossom
    w.weather({ count: 420, size: 0.17, box: [60, 30, 80], vel: [2.6, -1.5, 0.4], color: 0xffffff, power: 1, vert: 'p.x+=sin(uTime*1.4+r.x*40.)*1.3;', frag: 'vec2 p=rot(r.w*6.+uTime*(1.+r.x))*q;p.y*=1.3+abs(sin(uTime*2.+r.y*20.))*2.;float a=smoothstep(.62,.45,length(p));vec3 c=mix(vec3(.80,.10,.08),vec3(.92,.50,.46),step(.35,r.y));return vec4(c*a*.85,a*.95);' });
    const red = 'float br=fbm(o.l*1.9+o.sd.x*9.);float nv=max(dot(normalize(o.n),o.v),0.);o.alb=mix(vec3(.04,.035,.04),vec3(.22,.20,.20),smoothstep(.5,.8,br));o.rough=.5;o.emi=vec3(.85,.06,.03)*smoothstep(.62,.12,nv)*.85;';
    w.skin('block', { geo: (k) => { k.poly('ico', 1.35, { p: [0, 1.15, 0], c: 0x111111 }, 3); for (let i = 0; i < 9; i++) k.ball(0.16 + (i % 3) * 0.09, { p: [Math.cos(i * 2.4) * (1.5 + (i % 2) * 0.5), 0.1 + (i % 4) * 0.55, Math.sin(i * 2.4) * 1.4], c: 0x111111 }, 8, 6); }, vert: 'p+=n*(vn(position*2.+b.y*9.+uTime*.6)-.4)*.55;', frag: red });
    w.skin('tower', { geo: (k) => k.tube([[0, 0, 0], [0.25, 2, 0.1], [-0.2, 4, 0], [0.2, 6, -0.1], [0, 8, 0]], 0.62, { c: 0x111111 }, 40, 12), vert: 'p.xz*=1.15-.09*p.y+.2*vn(vec2(p.y*2.,b.y*9.));', frag: red });
    w.skin('bar', { geo: (k, hw) => k.tube([[-hw, 0.55, 0], [-hw / 2, 0.7, 0], [0, 0.45, 0], [hw / 2, 0.7, 0], [hw, 0.5, 0]], 0.36, { c: 0x111111 }, 60, 10), vert: 'p.y+=(vn(vec2(p.x*1.6,b.y*9.))-.5)*.4;', frag: red });
    w.skin('wall', { geo: (k, hw) => k.slab(hw - 0.4, 4.4, 0.8, 16, 8, 1, { p: [0, 2.2, 0], c: 0x111111 }), vert: 'float e=fbm(vec2(p.x*.8+b.y*9.,p.y*.8));p.y*=.75+.5*e;p.z+=(e-.5)*.8;p.x*=1.+.06*sin(p.y*3.);', frag: red });
    w.skin('mote', { geo: (k) => { for (let i = 0; i < 5; i++) k.ball(0.2, { p: [Math.cos(i * 1.257) * 0.24, Math.sin(i * 1.257) * 0.24, 0], s: [1, 1, 0.35], c: 0xffffff, m: M.glow(0.4) }, 10, 6); k.ball(0.1, { p: [0, 0, 0.06], c: 0xffd23b, m: M.glow(1) }, 8, 6); }, vert: 'p.xy=rot(uTime*2.+b.y*6.)*p.xy;p.y+=.2;', frag: 'if(o.alb.b>.9){o.alb=vec3(.86,.12,.14);o.emi=vec3(.75,.08,.09)*.7;}' });
  },
});
