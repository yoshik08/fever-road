import { DRIFT } from './illusions';
import { M } from '../render/kit';
import { defineFlip } from './types';

export default defineFlip({
  id: 'opart',
  name: 'Nothing Is Moving',
  tagline: 'it is printed on. look away from it',
  twist: 'The wheels stand still. The hills are flat. The only thing moving out here is you, and only red is real.',
  order: 7.2,
  car: 'pill',
  palette: { sunDir: [-0.3, 0.75, 0.4], sun: 0xfff0dc, sunPower: 1.05, ambient: 0.95, fog: 0x4a2a9a, fogTint: 0.45, fogFar: 420, hazard: 0xff1a2e, edge: 0xffd23a, accent: 0xff7a1a, road: 0x0c0a16 },
  look: { exposure: 0.88, shadows: 0x3a2aa0, highlights: 0xfff0d8, tint: 0.14, bloom: 0.3, contrast: 1.08, saturation: 1.15, aberration: 0.2, grain: 0.4, rays: 0, vignette: 0.35 },
  skyLib: DRIFT,
  sky: `float y=d.y,a=atan(d.x,-d.z);vec3 c=mix(vec3(1.,.46,.20),vec3(.42,.10,.55),smoothstep(-.02,.28,y));c=mix(c,vec3(.07,.05,.34),smoothstep(.22,.8,y));
    // A sun made of rings that are all the same grey-orange, and do not look it
    float s=length(vec2(a,y-.10));c=mix(c,mix(vec3(1.2,.82,.30),vec3(.95,.38,.14),step(.5,fract(s*26.))),smoothstep(.262,.258,s)*(1.-.4*uCalm));
    float soft=uCalm*.6;
    for(int i=0;i<9;i++){float f=float(i);float side=mod(f,2.)*2.-1.;vec2 o=vec2(side*(.42+.27*floor(f*.5)),.20+.20*mod(f*.618+.2,1.)+.05*f*.4);float R=.15+.10*mod(f*.37,1.);vec4 q=drift((vec2(a,y)-o)/R*vec2(cos(o.y*.8),1.),18.+4.*mod(f,3.),soft);c=mix(c*(1.-.25*smoothstep(1.12,1.,length((vec2(a,y)-o-vec2(.008,-.012))/R))),q.rgb,q.a);}
    return c;`,
  road: {
    halfWidth: 8.5, edge: 'soft', thickness: 0.5,
    shape: { yaw: 0.6, yawLen: 480, pitch: 0.2, pitchLen: 340, bank: 0.8 },
    surface: `vec2 p=o.r.xz;o.alb=vec3(.014,.012,.026);o.rough=.22;
      // Cafe wall: the lines between the tiles are parallel. Measure them.
      float side=abs(p.x)-6.3;if(side>0.&&side<2.1){float row=floor(side/.7);float t=step(.5,fract(p.y/3.4+row*.23+step(1.5,row)*-.46));vec3 q=mix(vec3(.035,.03,.10),mix(vec3(.80,.76,.70),vec3(.45),uCalm),t);float m=smoothstep(.05,.03,abs(fract(side/.7+.5)-.5)*.7);o.alb=mix(q,vec3(.30,.28,.32),m);o.rough=.5;}
      float dash=line(p.x,.09)*step(fract(p.y/9.),.5);o.emi+=vec3(1.,.82,.45)*dash*.9;`,
  },
  music: { bpm: 122, root: 45, scale: 'whole', pad: 'glass', bass: 'acid', lead: 'square', arp: 'glass', drums: 'four', density: 0.6, reverb: 0.35, chords: [0, 2, 4, 1] },
  spawn: { weights: { single: 3, pair: 3, slalom: 2.6, gate: 2, movers: 2, hurdle: 1.6, motes: 2, ramp: 1.4, wall: 1.2 } },
  captions: ['It stops when you look at it. It has always just stopped.', 'The lines are straight. You are the one who is wavy.', 'Do not trust anything that is not red.', 'Somebody chose this carpet.'],
  build(w) {
    w.terrain({
      width: 340, columns: 90, sink: -0.6,
      height: 'float a=abs(p.x);float k=smoothstep(10.,60.,a);return -1.+k*(6.*sin(p.y*.021+p.x*.02)*sin(p.x*.05)+smoothstep(60.,330.,a)*52.*(.55+.45*sin(p.y*.012+sign(p.x)*1.3)));',
      surface: `vec2 p=o.r.xz;o.rough=.7;float zone=p.y/230.;float z=mod(floor(zone),3.);float far=smoothstep(40.,260.,length(o.w-uCam));
        vec3 lo=vec3(.055,.03,.24),hi=vec3(.93,.84,.72);float m;
        if(z<.5){ // Riley: one wave after another, a little out of step
          float ph=p.x*.34+2.3*sin(p.y*.055+1.7*sin(p.x*.03))+1.1*sin(p.y*.021);m=smoothstep(-.12,.12,sin(ph*3.1));hi=mix(vec3(.94,.80,.66),vec3(1.,.42,.36),.5+.5*sin(p.y*.02+p.x*.03));lo=mix(lo,vec3(.03,.16,.30),.5+.5*sin(p.x*.05));
        }else if(z<1.5){ // Vasarely: a flat board that swells
          vec2 g=p/38.;vec2 id=floor(g+.5);vec2 c=(g-id)*2.2;float r=length(c);vec2 q=r<1.?c*(asin(min(r,.999))/max(r,.001))*.636:c;vec2 t=step(.5,fract((q/2.2+id)*6.));m=abs(t.x-t.y);
          float up=sqrt(max(1.-r*r,0.));hi=mix(vec3(.90,.58,.30),vec3(1.,.92,.70),up);lo=mix(vec3(.10,.03,.30),vec3(.05,.20,.66),up);if(h21(id)>.5){hi=mix(vec3(.34,.62,.70),vec3(.75,1.,.92),up);lo=mix(vec3(.10,.03,.30),vec3(.60,.05,.42),up);}
        }else{ // Ouchi: two chequers at right angles, one floats over the other
          vec2 g=p/44.;float in_=smoothstep(1.,.96,length((g-floor(g+.5))*2.5));vec2 t0=step(.5,fract(p/vec2(9.,2.2))),t1=step(.5,fract(p/vec2(2.2,9.)));m=mix(abs(t0.x-t0.y),abs(t1.x-t1.y),in_);hi=mix(vec3(.88,.82,.90),vec3(1.,.78,.34),in_);
        }
        // Far away it would only shimmer, and in calm mode it only whispers
        float k=(1.-.8*far)*(1.-.62*uCalm);m=mix(.5,m,k);o.alb=mix(lo,hi,m);o.alb*=.82+.18*smoothstep(.0,.03,min(fract(zone),1.-fract(zone)));`,
    });
    // Printed wheels on sticks. Not one of them turns.
    w.props({
      count: 64, loop: 640, double: true, lib: DRIFT,
      geo: (k) => { k.disc(3.4, { p: [0, 6.2, 0.12], c: 0xffffff, m: M.satin }, 44); k.cyl(3.5, 3.5, 0.2, { p: [0, 6.2, 0], r: [Math.PI / 2, 0, 0], c: 0x120c26, m: M.satin }, 44); k.cyl(0.13, 0.18, 6, { p: [0, 1, -0.1], c: 0xffd23a, m: M.gloss }, 10); },
      place: (i, r) => ({ s: i * 10, x: (i % 2 ? 1 : -1) * r.range(13.5, 40), y: -1.6, k: r.range(0.7, 1.7), yaw: (i % 2 ? -1 : 1) * r.range(0.15, 0.5) }),
      frag: 'if(vC.r>.9&&vC.b>.9){vec4 q=drift((o.l.xy-vec2(0.,6.2))/3.4,16.+4.*floor(o.sd.x*3.),uCalm*.6);o.alb=q.rgb;o.emi=q.rgb*.12;o.rough=.6;}',
    });
    // Balls whose stripes carry on from the hills behind them
    w.props({
      count: 26, loop: 700, geo: (k) => k.ball(1, { c: 0xffffff, m: M.gloss }, 36, 26),
      place: (_i, r) => ({ s: r.range(0, 700), x: r.sign() * r.range(20, 95), y: r.range(2, 26), k: r.range(2, 8), yaw: r.range(0, 6) }),
      vert: 'a.z+=sin(uTime*.4+sd.x*9.)*1.6;', frag: 'float m=smoothstep(-.12,.12,sin(o.l.y*(14.+10.*o.sd.y)+2.6*sin(o.l.x*3.+o.sd.z*6.)*(1.-abs(o.l.y))));m=mix(.5,m,1.-.6*uCalm);vec3 h=o.sd.x<.4?vec3(1.,.46,.14):o.sd.x<.7?vec3(.94,.84,.70):vec3(.20,.78,.80);o.alb=mix(vec3(.06,.03,.26),h,m);o.rough=.18;',
    });
    const spiral = 'float a=atan(o.l.z,o.l.x),y=o.l.y;float m=smoothstep(-.1,.1,sin(a*3.+y*5.5));o.alb=mix(vec3(.98,.05,.09),vec3(1.,.90,.84),m*.92);o.emi=vec3(1.,.04,.06)*(.18+.5*(1.-m));o.rough=.2;';
    w.skin('block', { geo: (k) => k.ball(1.32, { p: [0, 1.32, 0], c: 0xff1a2e, m: M.gloss }, 30, 22), frag: spiral });
    // Without these two a wall and a barrier would be the bare block that every dream starts from.
    w.skin('wall', { geo: (k, hw) => k.rbox(hw, 4.6, 1.2, 0.35, { c: 0xff1a2e, m: M.gloss, p: [0, 2.3, 0] }, 4), frag: spiral });
    w.skin('bar', { geo: (k, hw) => { k.capsule(0.42, hw * 2 - 0.84, { r: [0, 0, Math.PI / 2], p: [0, 0.62, 0], c: 0xff1a2e, m: M.gloss }, 6, 18); }, frag: spiral });
    w.skin('tower', { geo: (k) => k.lathe([[0.9, 0], [0.55, 1.2], [0.8, 2.6], [0.5, 4.2], [0.72, 5.6], [0.4, 7], [0.01, 7.8]], { c: 0xff1a2e, m: M.gloss }, 26), frag: spiral });
    w.skin('mover', { geo: (k) => k.torus(1.05, 0.46, { p: [0, 1.5, 0], c: 0xff1a2e, m: M.gloss }, 16, 36), vert: 'p.y-=1.5;p.xz=rot(uTime*2.+b.y*9.)*p.xz;p.y+=1.5;', frag: spiral });
  },
});
