import { M } from '../render/kit';
import { defineFlip } from './types';

export default defineFlip({
  id: 'gears',
  name: "God's Wristwatch",
  tagline: 'water resistant to thirty dreams',
  twist: 'The road is three conveyor belts. Left races, right crawls, and the cross-belts shove you sideways.',
  order: 24,
  car: 'windup',
  palette: { sunDir: [0.5, 0.6, -0.6], sun: 0xffd9a0, sunPower: 1.7, ambient: 0.75, fog: 0x0c2a30, fogTint: 0.45, fogFar: 280, hazard: 0xff3a1a, edge: 0xffc45a, accent: 0x4af0d0, road: 0x20262a },
  look: { exposure: 0.84, shadows: 0x0a5a6a, highlights: 0xffdca0, tint: 0.4, bloom: 0.55, contrast: 1.2, rays: 0.5 },
  skyLib: `float gear(vec2 p,float R,float n,float a){float r=length(p),g=atan(p.y,p.x)+a;float t=R+R*.09*clamp(sin(g*n)*2.6,-1.,1.);float d=smoothstep(.012,.0,r-t);float sp=step(.5,fract(g*.7958));d*=1.-smoothstep(.0,.012,r-R*.32)*smoothstep(.0,.012,R*.78-r)*sp;return d;}`,
  sky: `float y=d.y;vec3 c=mix(vec3(.04,.17,.19),vec3(.01,.03,.05),smoothstep(-.1,.7,y));vec2 q=vec2(atan(d.x,-d.z),y*1.25);float t=uTime*.18;
    // Works turning behind works
    vec3 br=vec3(.62,.38,.14);float k=gear(q-vec2(-.9,.62),.52,30.,t);c=mix(c,br*.30,k);k=gear(q-vec2(.18,.85),.44,26.,-t*1.18);c=mix(c,br*.42,k);k=gear(q-vec2(1.05,.45),.40,24.,t*1.3);c=mix(c,br*.36,k);k=gear(q-vec2(-.35,.28),.24,16.,-t*2.1);c=mix(c,br*.6,k);k=gear(q-vec2(.62,.18),.19,14.,t*2.7);c=mix(c,br*.75,k);k=gear(q-vec2(-1.9,.4),.45,26.,-t);c=mix(c,br*.35,k);k=gear(q-vec2(2.1,.5),.5,28.,t);c=mix(c,br*.35,k);
    float jw=smoothstep(.05,.03,length(q-vec2(.18,.85)))+smoothstep(.045,.03,length(q-vec2(-.9,.62)));c+=vec3(1.8,.12,.2)*jw;c+=vec3(.25,.18,.08)*exp(-abs(y)*9.);return c;`,
  road: {
    halfWidth: 9, edge: 'rail', thickness: 1.2,
    shape: { yaw: 0.8, yawLen: 460, pitch: 0.24, pitchLen: 320, bank: 0.7 },
    surface: `vec2 p=o.r.xz;float ln=floor((p.x+9.)/6.);float sp=ln<1.?1.:ln<2.?.35:-.55;float cross_=step(mod(p.y,130.),22.)*step(60.,p.y);float side=mod(floor(p.y/130.),2.)<.5?1.:-1.;
      vec2 q=vec2(mod(p.x+9.,6.)-3.,p.y-uTime*26.*sp);float rib=smoothstep(.12,.0,abs(fract(q.y/1.1)-.5)-.34);float gr=vn(p*9.);o.alb=vec3(.055,.06,.065)*(.8+.5*gr);o.n=normalize(vec3(0.,1.,(rib-.5)*.5));o.rough=.42;
      float ch=smoothstep(.10,.0,abs(fract((q.y*sign(sp)-abs(q.x)*1.1)/11.)-.5)-.07)*step(abs(q.x),2.3);vec3 lc=ln<1.?vec3(.2,1.,.75):ln<2.?vec3(1.,.72,.25):vec3(1.,.25,.12);o.alb=mix(o.alb,lc*.6,ch);o.emi=lc*ch*.55;
      if(cross_>.5){vec2 c2=vec2(p.x-side*uTime*22.,mod(p.y,130.)-11.);float r2=smoothstep(.12,.0,abs(fract(c2.x/1.1)-.5)-.34);o.alb=vec3(.05,.055,.06);o.n=normalize(vec3((r2-.5)*.5,1.,0.));float c3=smoothstep(.10,.0,abs(fract((c2.x*side-abs(c2.y)*.7)/9.)-.5)-.08)*step(abs(c2.y),8.);o.alb=mix(o.alb,uAcc*.6,c3);o.emi=uAcc*c3*.8;}
      float fr=max(smoothstep(.30,.24,abs(abs(q.x)-3.)),max(smoothstep(.3,.2,abs(mod(p.y,130.)-22.)),smoothstep(.3,.2,mod(p.y,130.)))*step(60.,p.y));o.alb=mix(o.alb,vec3(.78,.50,.20),fr);o.metal=fr;o.rough=mix(o.rough,.22,fr);o.emi*=1.-fr;`,
  },
  music: { bpm: 116, root: 47, scale: 'harmonic', pad: 'organ', bass: 'fm', lead: 'bell', arp: 'music-box', drums: 'clock', density: 0.65, reverb: 0.35, chords: [0, 3, 4, 2] },
  spawn: { weights: { single: 3, pair: 3, movers: 2, slalom: 2.4, gate: 2, slams: 2, hurdle: 1.6, motes: 2, pads: 1 } },
  captions: ['He checks it every few million years.', 'You are between the tick and the other one.', 'Do not oil the angels.'],
  tick(g) {
    const c = g.car;
    if (!c.grounded) return;
    const m = ((c.s % 130) + 130) % 130;
    if (c.s > 60 && m < 22) g.flip.force = (Math.floor(c.s / 130) % 2 ? -1 : 1) * 62;
    else g.flip.push = c.x < -3 ? 1.24 : c.x > 3 ? 0.8 : 1;
  },
  build(w) {
    const gear = (k: import('../render/kit').Kit, r: number, n: number, d: number): void => {
      const pts: [number, number][] = [];
      for (let i = 0; i < n; i++) for (const [da, dr] of [[-0.3, 0], [-0.16, 0.13], [0.16, 0.13], [0.3, 0]] as const) {
        const a = ((i + da) / n) * Math.PI * 2;
        pts.push([Math.cos(a) * r * (1 + dr), Math.sin(a) * r * (1 + dr)]);
      }
      k.ext(pts, d, 0.04 * r, { m: M.gold });
      k.torus(r * 0.62, r * 0.07, { p: [0, 0, d / 2], m: M.gold }, 8, 40);
      for (let i = 0; i < 6; i++) k.box(r * 0.1, r * 0.62, d * 1.15, { p: [Math.cos(i * 1.047 + 1.57) * r * 0.42, Math.sin(i * 1.047 + 1.57) * r * 0.42, 0], r: [0, 0, i * 1.047], m: M.metal });
      k.cyl(r * 0.18, r * 0.18, d * 1.7, { r: [Math.PI / 2, 0, 0], c: 0xff2040, m: [0.3, 0.05, 0.5, 0.2] }, 22);
    };
    w.terrain({ width: 260, columns: 50, sink: -6, height: 'return -14.+sin(p.x*.1)*2.;', surface: 'vec2 p=o.r.xz;float r=length(vec2(mod(p.x,60.)-30.,mod(p.y,60.)-30.));o.alb=vec3(.42,.26,.11)*(.75+.35*sin(r*5.));o.metal=1.;o.rough=.32;' });
    for (const [n, count, up] of [[14, 46, 0], [22, 20, 1]] as const) {
      w.props({
        count, loop: 620, geo: (k) => gear(k, 7, n, 1.8),
        place: (_i, r) => ({ s: r.range(0, 620), x: r.sign() * r.range(16, 80), y: up ? r.range(16, 50) : r.range(-12, 16), k: r.range(0.6, up ? 3.4 : 1.8), yaw: up ? r.range(-0.4, 0.4) : r.pick([0, 1.57, 0.6]) }),
        vert: 'float t=uTime*(sd.x>.5?1.:-1.)*(1.6/a.w);t=mix(t,floor(t*4.)/4.+smoothstep(.0,.35,fract(t*4.))*.25,step(.5,sd.y));p.xy=rot(t)*p.xy;n.xy=rot(t)*n.xy;',
        frag: 'if(o.emi.r<.01){vec3 c=o.sd.z<.45?vec3(.92,.60,.24):o.sd.z<.75?vec3(.80,.40,.24):vec3(.62,.66,.70);o.alb=c*(.8+.25*vn(o.l*4.));}',
      });
    }
    // Pistons
    w.props({
      count: 40, loop: 640, geo: (k) => { k.cyl(1.7, 1.7, 14, { p: [0, 0, 0], c: 0x3a4448, m: M.metal }, 20); for (let i = 0; i < 4; i++) k.torus(1.8, 0.22, { p: [0, -6 + i * 4, 0], r: [Math.PI / 2, 0, 0], c: 0xffc45a, m: M.gold }, 8, 24); k.cyl(0.8, 0.8, 16, { p: [0, 12, 0], c: 0xe6ebf5, m: M.chrome }, 16); k.cyl(2.2, 2.2, 1.6, { p: [0, 20, 0], c: 0xffc45a, m: M.gold }, 20); },
      place: (_i, r) => ({ s: r.range(0, 640), x: r.sign() * r.range(12.5, 34), y: r.range(-16, -8), k: r.range(0.7, 1.3) }), vert: 'if(position.y>7.5)p.y-=4.+4.*sin(uTime*(2.+sd.x*2.)+sd.y*9.);',
    });
    w.weather({ count: 200, size: 0.07, box: [50, 26, 70], vel: [0.4, 1.4, 0], color: 0xffc070, power: 2 });
    w.skin('block', { geo: (k) => k.at([0, 1.35, 0], [0, 0, 0], 1, (q) => gear(q, 1.15, 10, 0.8)), vert: 'p.y-=1.35;float t=uTime*2.4*(b.y>.5?1.:-1.);p.xy=rot(t)*p.xy;n.xy=rot(t)*n.xy;p.y+=1.35;', frag: 'o.alb=vec3(1.,.36,.20);' });
    w.skin('tower', { geo: (k) => { k.cyl(0.5, 0.5, 8, { p: [0, 4, 0], c: 0xe6ebf5, m: M.chrome }, 16); for (let i = 0; i < 16; i++) k.torus(0.72, 0.13, { p: [0, 0.5 + i * 0.47, 0], r: [Math.PI / 2 + 0.16, 0, 0], c: 0xff3a1a, m: M.metal }, 6, 20); }, vert: 'p.y*=.85+.15*sin(uTime*7.+b.y*9.);' });
    w.skin('slam', { geo: (k) => { k.cyl(1.75, 1.75, 1.4, { p: [0, 0.7, 0], c: 0xff3a1a, m: M.metal }, 26); k.torus(1.76, 0.1, { p: [0, 0.25, 0], r: [Math.PI / 2, 0, 0], c: 0xff3a1a, m: M.glow(2) }, 6, 32); k.cyl(0.7, 0.7, 16, { p: [0, 9, 0], c: 0xe6ebf5, m: M.chrome }, 16); } });
    w.skin('bar', { geo: (k, hw) => { k.cyl(0.4, 0.4, hw * 2, { p: [0, 0.5, 0], r: [0, 0, Math.PI / 2], c: 0xe6ebf5, m: M.chrome }, 14); for (let x = -hw + 0.4; x < hw; x += 0.5) k.torus(0.42, 0.07, { p: [x, 0.5, 0], r: [0, Math.PI / 2 + 0.25, 0], c: 0xff3a1a, m: M.metal }, 5, 16); }, vert: 'vec2 q=vec2(p.y-.5,p.z);q=rot(uTime*6.)*q;p.y=q.x+.5;p.z=q.y;' });
  },
});
