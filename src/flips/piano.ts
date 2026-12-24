import { clamp } from '../core/math';
import { M } from '../render/kit';
import { defineFlip } from './types';

const KEYS = 14;
const HW = 9.8;

export default defineFlip({
  id: 'piano',
  name: 'Nocturne in Asphalt',
  tagline: 'the road has perfect pitch, unlike you',
  twist: 'Every lane is a key. Each new note you drive over is worth points, so weave a melody between the hammers.',
  order: 4,
  car: 'piano',
  palette: { sunDir: [0.4, 0.7, -0.5], sun: 0xffe2b0, sunPower: 1.5, ambient: 1, fog: 0x1c0a18, fogFar: 330, hazard: 0xff2a3a, edge: 0xffc867, accent: 0xffd98a, road: 0xf4ecdc },
  look: { shadows: 0x6a2040, highlights: 0xffe6b8, tint: 0.35, bloom: 0.7, saturation: 1.1 },
  sky: `float a=atan(d.x,-d.z),y=d.y;vec3 c=mix(vec3(.16,.02,.045),vec3(.015,.004,.02),smoothstep(-.1,.7,y));
    // Velvet curtains
    float f=sin(a*34.+sin(y*5.)*1.2)*.5+.5;float cu=smoothstep(.55,.95,abs(sin(a*.5))+.16*sin(y*6.));c+=vec3(.42,.02,.05)*pow(f,2.)*cu*.6;
    // Staff lines swirl overhead with notes riding on them
    float w=y-.34-.13*sin(a*2.+uTime*.16)-.05*sin(a*5.-uTime*.23);
    for(int i=0;i<5;i++){float l=abs(w-float(i)*.034);c+=vec3(1.,.72,.36)*smoothstep(.0035,.0008,l)*.95;}
    vec2 g=vec2(a*9.-uTime*.35,w/.017);vec2 id=floor(g);float h=h11(id.x+3.);float row=floor(h*9.);vec2 q=vec2(fract(g.x)-.5,(g.y-row)*.36);
    float head=smoothstep(.21,.17,length(rot(-.4)*q*vec2(1.,1.5)));float stem=smoothstep(.03,.015,abs(q.x-.17))*step(0.,q.y)*step(q.y,1.3);
    c=mix(c,vec3(1.8,1.25,.6)*(1.+uBeat.x),max(head,stem)*step(.35,h));
    // Chandelier sparkle
    c+=stars(d,60.,.05)*vec3(1.8,1.3,.7)*smoothstep(.2,.7,y);return c;`,
  road: {
    halfWidth: HW, edge: 'rail', thickness: 1.6,
    shape: { yaw: 0.65, yawLen: 520, pitch: 0.22, pitchLen: 300, bank: 0.9 },
    surface: `vec2 p=o.r.xz;float k=(p.x+uHw)/1.4;float id=floor(k),f=fract(k)-.5;float gap=smoothstep(.47,.495,abs(f));
      float oct=mod(id,7.);float black=0.;float seg=mod(p.y,46.);
      float kb=floor(k+.5);float ob=mod(kb,7.);float has=(ob==0.||ob==3.)?0.:1.;float bx=abs(k-kb);
      black=has*smoothstep(.29,.27,bx)*smoothstep(0.,.25,seg-15.)*step(kb,13.5)*step(.5,kb);
      float lit=(id==uMem.x?1.:0.)*uMem.y+(id==uMem.z?1.:0.)*uMem.w;float near=smoothstep(60.,0.,abs(p.y-uCar.z-14.));
      vec3 hue=pal(id/14.+.05);
      o.alb=mix(vec3(.88,.82,.70),vec3(.02),max(gap,smoothstep(.12,.0,seg)));o.rough=.12;
      o.emi=hue*lit*near*(1.-black)*1.15;
      o.alb=mix(o.alb,vec3(.012),black);o.rough=mix(o.rough,.05,black);
      float bev=smoothstep(.20,.28,bx)*black;o.n=normalize(vec3(sign(k-kb)*bev*.9,1.,0.));o.emi+=vec3(1.,.7,.3)*bev*.10;
      float ripple=smoothstep(.9,.0,abs(length(vec2(p.x-uCar.x,p.y-uCar.z))-(1.-uMem.y)*26.))*uMem.y;o.emi+=hue*ripple*.5*(1.-black);`,
  },
  music: { bpm: 84, root: 48, scale: 'harmonic', pad: 'keys', bass: 'keys', lead: 'keys', arp: 'keys', drums: 'waltz', density: 0.7, reverb: 0.6, chords: [0, 3, 4, 0] },
  spawn: { weights: { slams: 4, single: 2, pair: 2, slalom: 2, gate: 1.5, hurdle: 1.8, motes: 2, ramp: 1 } },
  captions: ['Somebody in row four is weeping.', 'Forte. FORTE.', 'You have been practising this in your sleep.'],
  tick(g, dt) {
    const m = g.flip.mem;
    const lane = clamp(Math.floor((g.car.x + HW) / 1.4), 0, KEYS - 1);
    m['a'] = Math.max(0.35, (m['a'] ?? 0) - dt * 1.4);
    m['b'] = Math.max(0, (m['b'] ?? 0) - dt * 1.8);
    if (g.car.grounded && lane !== m['lane']) {
      m['old'] = m['lane'] ?? -1;
      m['b'] = m['a'];
      m['lane'] = lane;
      m['a'] = 1;
      // A melody pays, a trill does not: a key is worth something again once three others have been.
      if (![m['p1'], m['p2'], m['p3']].includes(lane)) {
        [m['p3'], m['p2'], m['p1']] = [m['p2'] ?? -1, m['p1'] ?? -1, lane];
        g.score += 15 * g.multiplier;
        g.heat(0.012);
      }
      g.events.push({ type: 'note', lane });
    }
  },
  update(w) {
    const m = w.sim?.flip.mem;
    if (m) w.mem.set(m['lane'] ?? 7, m['a'] ?? 0, m['old'] ?? -1, m['b'] ?? 0);
  },
  build(w) {
    // The case of an endless instrument
    w.terrain({
      width: 260, columns: 60, sink: -2.2,
      height: 'float a=abs(p.x)-uHw;return -2.2+smoothstep(3.,16.,a)*5.+smoothstep(40.,200.,a)*30.*(.6+.4*sin(p.y*.02+p.x*.03));',
      surface: `vec2 p=o.r.xz;float g=fbm(vec2(p.x*.10+2.*fbm(p*.03),p.y*.012));o.alb=mix(vec3(.05,.012,.008),vec3(.22,.06,.025),smoothstep(.3,.7,fract(g*7.)));o.rough=.13;
        float a=abs(p.x)-uHw;o.emi+=uEdge*smoothstep(.12,.05,abs(a-5.2))*1.2;`,
    });
    // Metronomes keeping entirely different time
    w.props({
      count: 28, loop: 700, fixed: true,
      geo: (k) => { k.cyl(1.3, 4, 13, { p: [0, 6.5, 0], c: 0x3a120a, m: M.gloss }, 4); k.box(0.28, 13, 0.28, { p: [0, 9, 3], c: 0xffd98a, m: M.gold }); k.rbox(1.3, 1.5, 0.7, 0.2, { p: [0, 12.4, 3], c: 0xffd98a, m: M.gold }); k.box(3.4, 0.12, 0.1, { p: [0, 2.4, 2.72], c: 0xffd98a, m: M.glow(0.8) }); },
      place: (i, r) => ({ s: i * 25, x: (i % 2 ? 1 : -1) * r.range(18, 34), y: 1.5, k: r.range(0.9, 1.9), yaw: i % 2 ? -0.7 : 0.7 }),
      vert: 'if(position.z>2.6&&position.y>2.45){float t=uTime*(2.2+sd.x*2.)+sd.y*6.;vec2 q=vec2(p.x,p.y-2.6);q=rot(sin(t)*.5)*q;p.x=q.x;p.y=q.y+2.6;}',
    });
    // Grand strings stretched over the hall
    w.props({
      count: 46, loop: 690, geo: (k) => k.cyl(0.06, 0.06, 150, { r: [0, 0, 1.15], c: 0xffd98a, m: M.gold }, 6, 30),
      place: (_i, r) => ({ s: r.range(0, 690), x: r.range(-20, 20), y: r.range(24, 52), yaw: r.range(-0.4, 0.4) }),
      vert: 'float hit=uBeat.x*step(.5,fract(sd.x*5.+floor(uTime*2.)*.37));p.y+=sin(p.x*.18+uTime*46.*(1.-uCalm*.8))*hit*.9;u.x=hit;',
      frag: 'o.emi=vec3(1.,.7,.3)*o.u.x*1.5;',
    });
    w.weather({ count: 300, size: 0.1, box: [80, 40, 110], vel: [0.4, 0.5, 0], color: 0xffcf8a, power: 1.6 });
    w.skin('slam', {
      geo: (k) => { k.rbox(3.1, 1.7, 3.1, 0.7, { p: [0, 0.9, 0], c: 0xf7efe2, m: M.matte }, 4); k.rbox(2.2, 1.0, 2.6, 0.2, { p: [0, 2.1, 0], c: 0x6b1f12, m: M.gloss }); k.cyl(0.24, 0.24, 14, { p: [0, 9.5, 0], c: 0xd8a45a, m: M.gloss }, 10); k.torus(1.75, 0.07, { p: [0, 0.35, 0], r: [Math.PI / 2, 0, 0], c: 0xff2a3a, m: M.glow(2) }, 6, 28); },
    });
    w.skin('block', { geo: (k) => { k.cyl(0.5, 1.3, 2.1, { p: [0, 1.05, 0], c: 0x3a120a, m: M.gloss }, 4); k.box(0.12, 1.9, 0.12, { p: [0, 1.6, 0.8], c: 0xffd98a, m: M.gold }); k.box(0.4, 0.4, 0.2, { p: [0, 2.2, 0.8], c: 0xff2a3a, m: M.glow(1.6) }); }, vert: 'if(position.z>.65){vec2 q=vec2(p.x,p.y-.4);q=rot(sin(uTime*5.+b.y*9.)*.45)*q;p.x=q.x;p.y=q.y+.4;}' });
    w.skin('tower', { geo: (k) => { k.cyl(0.22, 0.28, 2.6, { p: [0, 1.3, 0], c: 0xdfe4ee, m: M.chrome }, 12); k.tube([[-0.75, 8, 0], [-0.75, 4, 0], [-0.5, 2.9, 0], [0, 2.5, 0], [0.5, 2.9, 0], [0.75, 4, 0], [0.75, 8, 0]], 0.26, { c: 0xdfe4ee, m: M.chrome }, 40, 10); k.ball(0.5, { p: [0, 0.3, 0], c: 0xff2a3a, m: M.glow(1.2) }); }, vert: 'float h=max(p.y-3.,0.);p.x+=sin(uTime*70.)*.02*h*(1.-uCalm);' });
    w.skin('bar', { geo: (k, hw) => { k.rbox(hw * 2, 0.55, 0.9, 0.24, { p: [0, 0.5, 0], c: 0xc22336, m: M.matte }, 3); k.box(hw * 2, 0.1, 0.95, { p: [0, 0.84, 0], c: 0xffd98a, m: M.gold }); } });
  },
});
