import { M } from '../render/kit';
import { isHazard } from '../sim/types';
import { defineFlip } from './types';

const EVERY = 4;

export default defineFlip({
  id: 'channel',
  name: 'Channel Zero',
  tagline: 'nothing is on, and it is winning',
  twist: 'Every four seconds the channel changes and everything far ahead swaps sides. Watch the countdown bars.',
  order: 35,
  car: 'telly',
  palette: { sunDir: [0.3, 0.6, -0.7], sun: 0xdfe8ff, sunPower: 1, ambient: 1, fog: 0x14141c, fogTint: 0.55, fogFar: 240, hazard: 0xff2ad0, edge: 0xffffff, accent: 0x2affea, road: 0x101014 },
  look: { shadows: 0x2a2a5a, highlights: 0xffffff, tint: 0.15, bloom: 0.55, saturation: 1.25, scan: 0.5, glitch: 0.35, aberration: 2.4, rays: 0 },
  skyLib: `vec3 prog(float ch,vec2 q){ch=mod(ch,6.);float t=uTime;
    if(ch<1.){float i=floor(clamp(q.x*.5+.5,0.,.999)*7.);vec3 c=i<1.?vec3(.8):i<2.?vec3(.8,.8,.05):i<3.?vec3(.05,.8,.8):i<4.?vec3(.05,.8,.05):i<5.?vec3(.8,.05,.8):i<6.?vec3(.8,.05,.05):vec3(.05,.05,.8);return q.y<-.35?c.bgr*.35:c;}
    if(ch<2.){float n=h21(floor(q*vec2(120.,90.))+floor(t*mix(24.,3.,uCalm)));return vec3(n)*.9;}
    if(ch<3.){float r=length(q);float s=sin(r*24.-t*5.);return mix(vec3(.95,.15,.10),vec3(.98,.92,.8),smoothstep(-.1,.1,s));}
    if(ch<4.){vec2 e=q-vec2(.3*sin(t*.9),.1);float f=smoothstep(.02,.0,length(e*vec2(1.,.8))-.42);float ey=smoothstep(.03,.0,length(vec2(abs(e.x)-.16,e.y-.1))-.06);float m=smoothstep(.02,.0,abs(length((e+vec2(0.,.08))*vec2(1.,1.5+sin(t*9.)))-.14)-.03)*step(e.y,-.05);return mix(vec3(.05,.35,.8),mix(vec3(1.,.72,.5),vec3(.08),max(ey,m)),f);}
    if(ch<5.){vec2 g=vec2(q.x*4.,q.y*4.+t);float w=step(.5,fract(g.x+floor(g.y)*.5));vec3 c=mix(vec3(.03,.35,.12),vec3(.10,.75,.25),w);float b=length(q-vec2(sin(t*2.3)*.7,abs(sin(t*4.))*.7-.4));return mix(c,vec3(1.,.95,.9),smoothstep(.14,.12,b));}
    float h=fbm(vec2(q.x*3.+t*.6,1.))*.7-.2;return mix(mix(vec3(1.,.6,.25),vec3(.25,.3,.75),q.y*.5+.5),vec3(.03,.02,.06),step(q.y,h));}`,
  sky: `float y=d.y,a=atan(d.x,-d.z);
    // A wall of sets, all showing something else; the middle one is on your channel
    vec2 q=vec2(a*2.2,(y-.06)*3.);float big=1.;vec2 cq=vec2(a/.62,(y-.42)/.36);if(max(abs(cq.x),abs(cq.y))<1.12){float bz=max(abs(cq.x),abs(cq.y));vec3 c=prog(uMem.x,cq)*1.25;c*=1.-.25*dot(cq,cq)*.5;return bz>1.?vec3(.05,.045,.05)+vec3(.2)*smoothstep(1.12,1.0,bz)*.2:c;}
    vec2 id=floor(q),f=(fract(q)-.5)*2.;float bz=max(abs(f.x),abs(f.y));vec3 c=prog(uMem.x+floor(h21(id)*6.)+floor(uTime*.4+h21(id+3.)*4.),f/.84)*.55*step(.18,h21(id+7.));c=mix(c,vec3(.035,.032,.04),smoothstep(.82,.86,bz));return c*smoothstep(-.12,.05,y);`,
  road: {
    halfWidth: 8.5, edge: 'rail', thickness: 0.8,
    shape: { yaw: 0.75, yawLen: 400, pitch: 0.2, pitchLen: 280, bank: 0.8 },
    lib: 'float bit(vec2 p,float ch){ch=mod(ch,4.);if(ch<1.)return step(.5,fract(p.y/6.));if(ch<2.)return step(.5,fract((p.x+p.y)/6.));if(ch<3.)return step(.5,fract(floor(p.x/3.)*.5+floor(p.y/3.)*.5));return step(.5,fract(length(vec2(p.x,mod(p.y,40.)-20.))*.22));}',
    surface: `vec2 p=o.r.xz;float ah=p.y-uCar.z;float sw=smoothstep(56.,60.,ah);float ch=uMem.x;float b=bit(p,ch);o.alb=mix(vec3(.018),vec3(.11,.11,.13),b);o.rough=.22;float n=h21(floor(p*6.)+floor(uTime*mix(20.,2.,uCalm)));o.emi=vec3(.10)*n*.35;
      // Beyond this line things may still swap
      float ln=smoothstep(.5,.0,abs(ah-58.));o.emi+=uAcc*ln*1.4*(.4+uMem.z);o.emi+=uAcc*.05*sw*step(.5,fract(p.y*.25-uTime));
      float left=uMem.y;float cnt=floor(left*4.);vec2 q=vec2(abs(p.x)-6.9,ah-22.);for(int i=0;i<4;i++){float fi=float(i);float bx=box2(q-vec2(0.,fi*4.),vec2(.8,1.4));o.emi+=mix(uHaz,uAcc,step(1.5,cnt))*smoothstep(.05,.0,bx)*step(fi,cnt)*1.1;}
      float d=smoothstep(.13,.08,abs(p.x))*step(.5,fract(p.y/8.));o.emi+=vec3(.9)*d*.6;`,
  },
  music: { bpm: 122, root: 44, scale: 'octatonic', pad: 'fm', bass: 'acid', lead: 'square', arp: 'fm', drums: 'industrial', density: 0.6, reverb: 0.2, chords: [0, 3, 1, 5] },
  spawn: { weights: { single: 3, wall: 3, pair: 2, gate: 2, slalom: 2, hurdle: 1.6, motes: 2, ramp: 1 }, spacing: 1.06 },
  bans: ['tape'],
  captions: ['We interrupt this dream to bring you this dream.', 'Please stand by. Please stand further by.', 'You are the weather today.'],
  tick(g) {
    const n = Math.floor(g.flip.t / EVERY);
    if (n !== (g.flip.mem['n'] ?? 0)) {
      g.flip.mem['n'] = n;
      const line = g.car.s + 58;
      for (const e of g.entities) if ((isHazard(e.kind) || e.kind === 'mote') && e.s > line) e.x = e.x0 = -e.x0;
      g.events.push({ type: 'cue', name: 'channel' });
    }
  },
  update(w, dt) {
    const t = w.view.flipTime;
    const n = Math.floor(t / EVERY);
    if (n !== w.mem.x) {
      w.mem.x = n;
      w.mem.z = 1;
    }
    w.mem.y = 1 - (t % EVERY) / EVERY;
    w.mem.z = Math.max(0, w.mem.z - dt * 1.6);
  },
  build(w) {
    w.terrain({ width: 160, columns: 40, sink: -1.2, height: 'return -3.;', surface: 'vec2 p=o.r.xz;float n=h21(floor(p*1.4)+floor(uTime*mix(16.,1.,uCalm)));o.alb=vec3(.02);o.emi=vec3(n*n*.10);o.rough=.3;' });
    // Heaps of televisions
    w.props({
      count: 230, loop: 460, lib: '',
      geo: (k) => { k.rbox(4.4, 3.6, 3.6, 0.35, { p: [0, 1.8, 0], c: 0x6a4a30, m: M.satin }, 3); k.box(3.3, 2.7, 0.1, { p: [-0.35, 1.9, 1.82], c: 0xffffff, m: M.glow(1) }); for (const y of [2.6, 1.9]) k.cyl(0.2, 0.2, 0.2, { p: [1.75, y, 1.85], r: [Math.PI / 2, 0, 0], c: 0xdfe4ee, m: M.chrome }, 12); for (const s of [-1, 1]) k.cyl(0.03, 0.03, 2.6, { p: [s * 0.7, 4.7, 0], r: [0, 0, -s * 0.5], c: 0xdfe4ee, m: M.chrome }, 5); },
      place: (_i, r) => { const row = r.int(0, 5); const side = r.sign(); return { s: r.range(0, 460), x: side * (12 + r.next() * 5 + row * 2.4), y: -3 + row * 3.5, k: r.range(0.8, 1.25), yaw: (side > 0 ? -1.25 : 1.25) + r.range(-0.4, 0.4) }; },
      vert: 'p.xy=rot((sd.x-.5)*.2)*p.xy;',
      frag: `if(vM.z>.5){vec2 q=vec2((o.l.x+.35)/1.65,(o.l.y-1.9)/1.35);float ch=mod(uMem.x+floor(o.sd.x*5.)+floor(uTime*.5+o.sd.y*4.),5.);vec3 c;float t=uTime+o.sd.z*9.;
        if(ch<1.)c=vec3(h21(floor(q*vec2(36.,28.))+floor(t*mix(20.,2.,uCalm))));else if(ch<2.){float i=floor((q.x*.5+.5)*7.);c=i<1.?vec3(.8):i<2.?vec3(.8,.8,0.):i<3.?vec3(0.,.8,.8):i<4.?vec3(0.,.8,0.):i<5.?vec3(.8,0.,.8):i<6.?vec3(.8,0.,0.):vec3(0.,0.,.8);}else if(ch<3.)c=mix(vec3(.9,.1,.1),vec3(.95,.9,.8),step(0.,sin(length(q)*12.-t*4.)));else if(ch<4.){vec2 e=vec2(abs(q.x)-.35,q.y);float ey=smoothstep(.05,.0,length(e)-.26);float pu=smoothstep(.05,.0,length(e-vec2(.08*sin(t),0.))-.10);c=mix(vec3(.02,.02,.05),vec3(.9),ey);c=mix(c,vec3(0.),pu);}else c=vec3(.02,.35,.12)*(1.+step(.5,fract(q.y*7.+t)));
        c*=1.-.35*dot(q,q)*.5;o.alb=vec3(.02);o.emi=c*1.15;}else if(o.metal<.5){o.alb=o.sd.x<.4?vec3(.24,.13,.07):o.sd.x<.7?vec3(.14,.14,.16):vec3(.55,.52,.44);}`,
    });
    w.weather({ count: 200, size: 0.05, box: [40, 20, 60], vel: [0, 0.6, 0], color: 0xffffff, power: 1.6, frag: 'float a=step(max(abs(q.x),abs(q.y)*3.),.8)*step(.5,h11(floor(uTime*9.)+r.x*90.));return vec4(uTint*a*.6,0.);' });
    const buzz = 'float g=floor(uTime*mix(14.,2.,uCalm));float row=floor(p.y*3.);p.x+=(h21(vec2(row,g+b.y*9.))-.5)*.5*step(.82,h21(vec2(g,row)));';
    const bars = 'float i=floor(fract(o.l.x*.55+o.sd.x)*4.);vec3 c=i<1.?vec3(1.,.16,.82):i<2.?vec3(.95):i<3.?vec3(.05,.05,.06):vec3(.16,1.,.92);o.alb=c;o.emi=c*.35*(.8+.4*step(.5,fract(o.l.y*9.-uTime*3.)));';
    w.skin('block', { geo: (k) => k.rbox(2.4, 2, 2, 0.1, { p: [0, 1.05, 0], c: 0xffffff }), vert: buzz, frag: bars });
    w.skin('tower', { geo: (k) => { for (let i = 0; i < 4; i++) k.rbox(1.9, 1.7, 1.7, 0.12, { p: [(i % 2) * 0.2, 0.9 + i * 1.85, 0], r: [0, i * 0.2, 0], c: 0xffffff }); }, vert: buzz, frag: bars });
    w.skin('wall', { geo: (k, hw) => k.slab(hw - 0.4, 4.4, 0.7, 10, 8, 1, { p: [0, 2.2, 0], c: 0xffffff }), vert: buzz, frag: bars });
    w.skin('bar', { geo: (k, hw) => k.slab(hw * 2, 0.8, 0.6, 30, 1, 1, { p: [0, 0.5, 0], c: 0xffffff }), vert: buzz, frag: bars });
  },
});
