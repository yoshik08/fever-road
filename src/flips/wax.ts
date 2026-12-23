import { M } from '../render/kit';
import { defineFlip } from './types';

/** Half width of the wax that is still solid. Mirrored in GLSL as `solidW`. */
const solid = (s: number): number => 6.1 + 2.0 * Math.sin(s * 0.031 + 1) * Math.sin(s * 0.0117) - Math.min(2.2, s * 0.0007);

export default defineFlip({
  id: 'wax',
  name: 'Candle Continent',
  tagline: 'please do not touch the scenery, or do',
  twist: 'The road is melting from its edges inwards. Wade into the bright wax and it drags you down.',
  order: 7,
  car: 'teapot',
  palette: { sunDir: [0.25, 0.32, -1], sun: 0xff4a1c, sunPower: 1.15, ambient: 0.62, fog: 0x4a0a12, fogTint: 0.35, fogFar: 330, hazard: 0x35e8ff, edge: 0xffd070, accent: 0xffb03a, road: 0x7a1c12 },
  look: { exposure: 0.72, shadows: 0x5a1a6a, highlights: 0xffd9a0, tint: 0.26, melt: 0.8, wave: 0.2, bloom: 0.55, rays: 0.7, contrast: 1.25, saturation: 1.05 },
  sky: `float y=d.y,a=atan(d.x,-d.z);float dr=vn(vec2(a*7.,1.))*.5+vn(vec2(a*21.,4.))*.25;float yy=y+dr*.35*(.6+.4*sin(uTime*.2+a*4.));
    vec3 c=mix(vec3(.80,.17,.05),vec3(.24,.02,.07),smoothstep(-.05,.30,yy));c=mix(c,vec3(.035,.008,.055),smoothstep(.22,.8,yy));
    float m=acos(clamp(dot(d,uSunDir),-1.,1.));vec3 u=normalize(cross(vec3(0,1,0),uSunDir)),v=cross(uSunDir,u);vec2 q=vec2(dot(d,u),dot(d,v));
    float R=.26;float run=0.;if(dot(d,uSunDir)>0.&&abs(q.x)<.28&&q.y<.01&&q.y>-.61)for(int i=0;i<6;i++){float x=(h11(float(i)+3.)-.5)*.42;float l=.12+.42*h11(float(i)*7.)*(.7+.3*sin(uTime*.35+float(i)));float w=.018+.016*h11(float(i)+9.);
      float t=sat(-(q.y)/l);run=max(run,smoothstep(w,w*.5,abs(q.x-x)*(1.-.3*smoothstep(.8,1.,t)))*step(-l,q.y)*step(q.y,0.));run=max(run,smoothstep(w*1.7,w*1.3,length(q-vec2(x,-l))));}
    float disc=max(smoothstep(R,R-.012,length(q)),run)*step(0.,dot(d,uSunDir));
    c=mix(c,mix(vec3(1.9,.62,.14),vec3(1.7,.16,.05),smoothstep(.14,-.3,q.y)),disc);c+=vec3(1.,.18,.05)*exp(-m*3.6)*.45;return c;`,
  road: {
    halfWidth: 9, edge: 'soft', thickness: 2.2,
    shape: { yaw: 0.8, yawLen: 460, pitch: 0.24, pitchLen: 320, bank: 0.7 },
    lib: 'float solidW(float s){return 6.1+2.*sin(s*.031+1.)*sin(s*.0117)-min(2.2,s*.0007);}',
    surface: `vec2 p=o.r.xz;float e=solidW(p.y)-abs(p.x)+(fbm(p*.5)-.5)*1.1;float hot=smoothstep(.35,-.5,e);
      float n=fbm(p*.35+vec2(0.,uTime*.05));float fl=fbm(vec2(p.x*.8+uTime*.3*sign(p.x),p.y*.22)+n*2.);
      o.alb=mix(mix(vec3(.07,.012,.03),vec3(.17,.03,.05),n),vec3(1.,.34,.05),hot);o.rough=mix(.24,.06,hot);
      o.n=normalize(vec3((fl-.5)*.9*(.35+hot),1.,(n-.5)*.7*(.35+hot)));o.emi=vec3(1.3,.32,.03)*hot*(.45+1.1*pow(fl,2.));
      o.emi+=uEdge*smoothstep(.28,.05,abs(e))*1.5;o.edge=0.;
      float wick=smoothstep(.14,.07,abs(p.x+.5*sin(p.y*.06)));o.alb=mix(o.alb,vec3(.95,.86,.7),wick*step(.35,fract(p.y/7.)));o.emi+=vec3(.6,.4,.2)*wick*step(.35,fract(p.y/7.))*.6;`,
  },
  physics: { gravity: 46, grip: 7.5 },
  music: { bpm: 88, root: 40, scale: 'hirajoshi', pad: 'organ', bass: 'sub', lead: 'reed', arp: 'pluck', drums: 'taiko', density: 0.45, tone: 7000, reverb: 0.55, chords: [0, 2, 1, 0] },
  spawn: { weights: { single: 3, slams: 3, slalom: 2, hurdle: 2, motes: 2, ramp: 1.4, pads: 1.2, bridge: 1.4 } },
  captions: ['It is not hot. Everything else is just very soft.', 'Lick the road. Do not lick the road.', 'The birthday was cancelled.'],
  tick(g, dt) {
    const over = Math.abs(g.car.x) - solid(g.car.s);
    const m = g.flip.mem;
    const sinking = over > 0 && g.car.grounded;
    m['sink'] = Math.max(0, Math.min(1, (m['sink'] ?? 0) + (sinking ? 1.6 : -2.4) * dt));
    if (sinking) {
      g.flip.push = 0.72;
      g.flip.force = -Math.sign(g.car.x) * 9;
    }
  },
  build(w) {
    w.terrain({
      width: 420, columns: 100, sink: -2.4,
      lib: 'float drip(vec2 p){return pow(vn(vec2(p.x*.09,p.y*.09)),2.);}',
      height: `float a=abs(p.x);float h=fbm(p*vec2(.016,.012))*64.-22.;h=max(h,-5.5);h*=smoothstep(8.,90.,a);h-=drip(p*3.)*6.*smoothstep(12.,60.,a);return h-1.5;`,
      surface: `vec2 p=o.r.xz;float y=o.r.y;float lava=smoothstep(-4.4,-6.2,y);float n=fbm(vec2(p.x*.06,p.y*.06)+vec2(0.,-y*.12));float st=vn(vec2(p.x*.4+p.y*.4,y*.05+uTime*.05));
        o.alb=mix(vec3(.22,.03,.06),vec3(.62,.16,.10),smoothstep(.35,.7,n));o.alb=mix(o.alb,vec3(.80,.62,.46),smoothstep(.6,.75,st)*.6);o.rough=.22;
        o.emi=vec3(1.,.22,.05)*pow(1.-max(dot(o.n,o.v),0.),2.5)*.55+o.alb*vec3(1.,.4,.2)*.10;if(lava>0.){float fl=fbm(p*.08+uTime*.12);o.emi+=mix(vec3(1.4,.28,.02),vec3(2.4,1.,.2),smoothstep(.5,.7,fl))*lava;}`,
    });
    // Candles like cathedrals
    w.props({
      count: 58, loop: 660,
      geo: (k) => {
        k.lathe([[4.8, -6], [4.2, 0], [3.4, 2], [3.1, 8], [3.0, 20], [3.15, 23], [2.6, 23.6], [1.2, 22.6], [0.001, 22.2]], { c: 0xf6dcc0, m: [0, 0.2, 0, 0] }, 30);
        for (let i = 0; i < 11; i++) { const a = i * 1.9; const l = 4 + ((i * 7) % 9); k.capsule(0.5 + (i % 3) * 0.14, l, { p: [Math.cos(a) * 3.05, 22.6 - l / 2, Math.sin(a) * 3.05], c: 0xf2cfae, m: [0, 0.2, 0, 0] }, 5, 10); }
        k.cyl(0.13, 0.13, 2.4, { p: [0, 23.4, 0], c: 0x1a0c08 }, 7);
        k.lathe([[0.001, 24], [0.9, 25], [0.75, 26.4], [0.3, 28], [0.001, 29.6]], { c: 0xffc04a, m: M.glow(6) }, 16);
      },
      place: (_i, r) => ({ s: r.range(0, 660), x: r.sign() * (17 + Math.pow(r.next(), 1.5) * 90), y: r.range(-9, 0), k: r.range(0.45, 1.6), yaw: r.range(0, 6) }),
      vert: 'float dr=smoothstep(4.,22.,p.y);p.x+=sin(sd.x*20.+p.y*.13)*dr*1.7;p.z+=cos(sd.y*20.+p.y*.11)*dr*1.7;if(p.y>23.8){float h=p.y-24.;p.x+=sin(uTime*9.+sd.x*30.+h)*.12*h;p.xz*=1.+.12*sin(uTime*17.+sd.y*9.);}',
      frag: 'if(vM.z<.1){float g=smoothstep(10.,24.,o.l.y);vec3 t=mix(vec3(.95,.8,.62),mix(vec3(.75,.12,.10),vec3(.85,.42,.12),o.sd.y),step(.45,o.sd.x));o.alb=t;o.emi=t*vec3(1.,.38,.12)*g*g*.85;}else o.emi=mix(vec3(4.,1.1,.12),vec3(5.,3.4,1.4),smoothstep(28.,24.5,o.l.y));',
    });
    w.weather({ count: 420, size: 0.11, box: [80, 44, 110], vel: [1.2, 3.2, 0], color: 0xff8a2a, power: 3, vert: 'p.x+=sin(uTime*1.7+r.x*40.)*.8;size*=.6+.6*sin(uTime*5.+r.y*50.);' });
    w.skin('slam', {
      // Drips let go of the sky
      geo: (k) => { k.lathe([[0.001, 0], [1.1, 0.35], [1.62, 1.2], [1.3, 2.4], [0.6, 4], [0.24, 7], [0.16, 16]], { c: 0x35e8ff, m: [0, 0.08, 0.14, 0.2] }, 24); },
      vert: 'p.xz*=1.+.06*sin(p.y*3.-uTime*7.);',
    });
    w.skin('block', { geo: (k) => { k.lathe([[1.55, 0], [1.3, 0.25], [1.0, 0.7], [0.95, 1.7], [0.7, 1.85], [0.001, 1.7]], { c: 0xf6dcc0, m: M.gloss }, 24); for (let i = 0; i < 6; i++) k.capsule(0.17, 0.8, { p: [Math.cos(i * 1.05) * 0.96, 1.25, Math.sin(i * 1.05) * 0.96], c: 0xf6dcc0, m: M.gloss }, 4, 8); k.lathe([[0.001, 1.9], [0.32, 2.25], [0.2, 2.8], [0.001, 3.3]], { c: 0x35e8ff, m: M.glow(3) }, 12); }, vert: 'if(p.y>1.88)p.x+=sin(uTime*11.+b.y*9.)*(p.y-1.9)*.18;' });
    w.skin('tower', { geo: (k) => { k.lathe([[1.3, 0], [0.85, 0.6], [0.7, 3], [0.66, 6.6], [0.001, 6.5]], { c: 0xc9241a, m: M.gloss }, 20); k.lathe([[0.001, 6.6], [0.45, 7.1], [0.3, 7.9], [0.001, 8.8]], { c: 0x35e8ff, m: M.glow(3) }, 12); }, vert: 'p.x+=sin(p.y*.7+b.y*9.)*.22*p.y*.2;if(p.y>6.55)p.x+=sin(uTime*11.)*(p.y-6.6)*.12;' });
    w.skin('bar', { geo: (k, hw) => { k.capsule(0.45, hw * 2 - 1, { p: [0, 0.42, 0], r: [0, 0, Math.PI / 2], c: 0xf6dcc0, m: M.gloss }, 6, 18); for (let x = -hw + 1.2; x < hw; x += 2.2) k.lathe([[0.001, 0.8], [0.2, 1.0], [0.12, 1.4], [0.001, 1.75]], { p: [x, 0, 0], c: 0x35e8ff, m: M.glow(2.6) }, 10); } });
  },
});
