import { M } from '../render/kit';
import { defineFlip } from './types';

export default defineFlip({
  id: 'fall',
  name: 'The Long Fall',
  tagline: 'floor eleven thousand, going down',
  twist: 'The road is the front of a skyscraper and you are falling down it. Faster and faster. Push off to float.',
  order: 29,
  car: 'anvil',
  palette: { sunDir: [0.6, 0.35, -0.6], sun: 0x8aa8ff, sunPower: 0.7, ambient: 0.9, fog: 0x0a1440, fogTint: 0.4, fogFar: 300, hazard: 0xff3a2e, edge: 0x4af0ff, accent: 0xfff27a, road: 0x10162c },
  look: { shadows: 0x2a3ac8, highlights: 0xffdcb0, tint: 0.3, bloom: 0.8, saturation: 1.2, contrast: 1.2, vignette: 0.55, rays: 0 },
  sky: `float a=atan(d.x,d.y),r=acos(clamp(-d.y,-1.,1.));float up=d.y;vec3 c=mix(vec3(.42,.10,.34),vec3(.012,.016,.07),smoothstep(-.75,.5,up));c+=stars(d,70.,.06)*smoothstep(.0,.6,up)*1.6;
    // Streets at the bottom that never get closer
    if(d.y<-.35){vec2 q=d.xz/-d.y;vec2 g=abs(fract(q*4.)-.5);float st=smoothstep(.10,.07,min(g.x,g.y));vec3 bl=vec3(.02,.025,.06);bl+=mix(vec3(1.4,.75,.25),vec3(.3,.8,1.4),step(.8,h21(floor(q*4.+.5))))*step(.72,h21(floor(q*52.)))*.8;float car=step(.6,fract((q.x+q.y)*11.+uTime*.9))*st;vec3 s=mix(bl,vec3(.05,.03,.06),st)+vec3(1.6,.7,.2)*car*.9;c=mix(c,s,smoothstep(-.35,-.6,d.y)*.85);}
    float cl=fbm(d.xz/(abs(d.y)+.3)*2.+uTime*vec2(.0,.05));return mix(c,vec3(.30,.16,.38),smoothstep(.55,.8,cl)*.45);`,
  road: {
    halfWidth: 9, edge: 'soft', thickness: 0.3,
    shape: { yaw: 0.12, yawLen: 500, pitch: 0.06, pitchLen: 360, bank: 0, slope: -1.36 },
    surface: `vec2 p=o.r.xz;vec2 c=vec2(3.,4.2);vec2 q=p/c;vec2 id=floor(q),f=fract(q);float win=step(.09,f.x)*step(f.x,.91)*step(.16,f.y)*step(f.y,.90);float h=h21(id);
      o.alb=mix(uRoadCol*(.8+.4*vn(p*3.)),vec3(.01,.02,.05),win);o.rough=mix(.6,.04,win);o.metal=win*.5;
      // People inside, not surprised
      vec2 g=(f-vec2(.5,.16))*c;float lane=smoothstep(4.6,5.2,abs(p.x));float on=step(mix(.93,.55,lane),h)*win;vec3 room=mix(vec3(1.,.70,.32),vec3(.55,.80,1.),step(.82,h));float per=step(.70,h21(id+9.))*(smoothstep(.02,-.02,length(g-vec2(.4*sin(uTime+h*9.),2.0))-.27)+step(abs(g.x-.4*sin(uTime+h*9.)),.33)*step(g.y,1.72));float bld=step(.5,fract(f.y*9.))*step(h21(id+4.),.2);o.emi=room*on*(1.-min(per,1.)*.93)*(1.-bld*.75)*.62;
      // Tracks of the window cleaner's lift mark the way down
      float tr=smoothstep(.16,.10,abs(abs(p.x)-4.8));o.emi+=uEdge*tr*(.55+.9*step(.5,fract(p.y/9.+uTime*1.5)));float ar=smoothstep(.1,.0,abs(fract((p.y-abs(p.x)*1.2)/14.-uTime*1.2)-.5)-.05)*step(abs(p.x),2.2);o.emi+=uEdge*ar*.28;
      float fl=step(.975,fract(p.y/42.));o.alb=mix(o.alb,vec3(.5,.42,.2),fl);o.emi*=1.-fl;o.edge=.7;`,
  },
  physics: { gravity: 15, jump: 11, speed: 1.12, grip: 6, air: 1.1 },
  music: { bpm: 160, root: 45, scale: 'minor', pad: 'saw', bass: 'saw', lead: 'brass', arp: 'square', drums: 'break', density: 0.5, reverb: 0.4, chords: [0, 5, 2, 6] },
  spawn: { weights: { single: 3, pair: 3, gate: 2, slalom: 2, movers: 2, motes: 2.4, wall: 1.6, ramp: 1.6 }, spacing: 1.06 },
  bans: ['flipped', 'moon'],
  captions: ['The pavement has rescheduled.', 'You wave. Someone on 9,406 waves back.', 'It is not the fall. It is the commute.'],
  tick(g) {
    g.flip.push = 1 + Math.min(0.4, g.flip.t * 0.016);
  },
  build(w) {
    // Neighbouring towers, all pointing down
    w.props({
      count: 70, loop: 640,
      geo: (k) => k.slab(16, 16, 90, 1, 1, 6, { p: [0, 0, 0], c: 0x1a2348, m: [0.3, 0.2, 0, 0] }),
      place: (_i, r) => ({ s: r.range(0, 640), x: r.sign() * r.range(24, 130), y: r.range(-20, 40), k: r.range(0.7, 1.6) }),
      frag: 'vec2 q=vec2(abs(o.n.x)>.5?o.l.y:o.l.x,o.l.z);vec2 g=q/vec2(2.2,3.2);vec2 id=floor(g),f=fract(g);float win=step(.16,f.x)*step(.22,f.y)*step(abs(o.n.z),.5);float h=h21(id+floor(o.sd.x*70.));vec3 b=o.sd.y<.3?vec3(.10,.04,.09):o.sd.y<.6?vec3(.05,.07,.15):vec3(.07,.06,.10);o.alb=mix(b,vec3(.01,.015,.04),win);float sg=step(.72,o.sd.w)*step(abs(abs(o.n.x)-1.),.3)*step(abs(q.x),2.4)*step(abs(q.y-12.),16.);vec3 nc=o.sd.z<.33?vec3(1.6,.12,.5):o.sd.z<.66?vec3(.1,1.1,1.5):vec3(1.6,.9,.1);o.rough=mix(.8,.08,win);o.emi=mix(vec3(1.,.70,.32),vec3(.6,.85,1.),step(.85,h))*win*step(.80,h)*.75*(1.-sg)+nc*sg*step(.25,fract(q.y*.31))*(.7+.3*sin(uTime*5.+o.sd.x*40.)*(1.-uCalm));',
    });
    // Things that are also falling
    w.props({
      count: 80, loop: 420, double: true,
      geo: (k) => { k.rbox(1.1, 0.12, 1.1, 0.04, { p: [0, 0.6, 0], c: 0xffffff, m: M.satin }); k.rbox(1.1, 1.1, 0.12, 0.04, { p: [0, 1.15, 0.5], c: 0xffffff, m: M.satin }); for (const x of [-0.45, 0.45]) for (const z of [-0.45, 0.45]) k.cyl(0.05, 0.05, 0.6, { p: [x, 0.3, z], c: 0xffffff, m: M.satin }, 6); },
      place: (_i, r) => ({ s: r.range(0, 420), x: r.range(-26, 26), y: r.range(5, 26), k: r.range(0.8, 2) }),
      vert: 'float t=uTime*(.8+sd.x*1.5)+sd.y*20.;p.xy=rot(t)*p.xy;p.yz=rot(t*.7)*p.yz;a.x+=sin(uTime*.4+sd.z*9.)*12.;', frag: 'o.alb=pal(o.sd.x)*.6+.2;o.emi=o.alb*.22;',
    });
    // Laundry between the buildings
    w.props({
      count: 26, loop: 560, double: true, bendy: true,
      geo: (k) => { k.cyl(0.05, 0.05, 60, { r: [0, 0, Math.PI / 2], c: 0xffffff }, 5, 30); for (let i = 0; i < 12; i++) k.plane(2.4, 3, { p: [-26 + i * 4.7, 0, -1.6], r: [Math.PI / 2, 0, 0], c: 0xffffff, m: M.matte }, 4, 6); },
      place: (_i, r) => ({ s: r.range(0, 560), x: r.range(-6, 6), y: r.range(12, 30), yaw: r.range(-0.2, 0.2) }),
      vert: 'p.y-=(1.-p.x*p.x/900.)*3.;if(p.z<-.05){p.y+=sin(p.z*2.+uTime*9.+p.x)*.45*-p.z*.5;}', frag: 'float i=floor((o.l.x+28.)/4.7);vec3 c=pal(h11(i+o.sd.x*30.));if(o.l.z<-.05)o.alb=mix(c*.7+.2,vec3(.96),step(.5,fract(o.l.x*1.2))*step(.5,h11(i+4.)));',
    });
    w.weather({ count: 420, size: 0.05, box: [50, 90, 50], vel: [0, 20, 0], color: 0xffffff, power: 0.9, stretch: 3 });
    w.skin('block', { geo: (k) => { k.rbox(2.6, 1.6, 2, 0.12, { p: [0, 0.9, 0], c: 0xdfe4ee, m: M.metal }); k.cyl(0.62, 0.62, 0.14, { p: [0, 1.75, 0], c: 0xff2e2e, m: M.glow(1.1) }, 24); for (let i = 0; i < 4; i++) k.box(0.22, 0.05, 1.05, { p: [0, 1.84, 0], r: [0, i * 0.785, 0], c: 0x22262e, m: M.metal }); for (let i = 0; i < 5; i++) k.box(2.3, 0.09, 0.05, { p: [0, 0.4 + i * 0.24, 1.02], c: 0x8a94a8, m: M.metal }); } });
    w.skin('bar', { geo: (k, hw) => { k.box(hw * 2, 0.2, 1.4, { p: [0, 0.7, 0], c: 0xc8903a, m: M.matte }); for (const y of [0.95]) k.capsule(0.07, hw * 2, { p: [0, y, 0.6], r: [0, 0, Math.PI / 2], c: 0xff2e2e, m: M.glow(1.6) }, 4, 8); for (const s of [-1, 0, 1]) k.cyl(0.06, 0.06, 16, { p: [s * (hw - 0.8), 0.8, -8], r: [Math.PI / 2, 0, 0], c: 0x22262e }, 6); } });
    w.skin('tower', { geo: (k) => { k.cyl(0.22, 0.3, 7, { p: [0, 3.5, 0], c: 0xdfe4ee, m: M.metal }, 10); k.ext([[0, -0.2], [2.4, 0.4], [2.2, 1.3], [0, 1.6]], 0.08, 0.02, { p: [0.1, 5, 0], c: 0xff2e2e, m: M.satin }); k.ball(0.3, { p: [0, 7.1, 0], c: 0xff2e2e, m: M.glow(2) }, 12, 8); }, vert: 'if(position.x>.35)p.z+=sin(p.x*3.-uTime*10.)*.3*p.x;' });
    w.skin('wall', { geo: (k, hw) => { k.rbox(hw - 0.4, 3.6, 0.5, 0.1, { p: [0, 2.4, 0], c: 0x1a1d28, m: M.metal }); k.rbox(hw - 0.9, 3.1, 0.2, 0.08, { p: [0, 2.4, 0.22], c: 0xff2e2e, m: M.glow(0.7) }); for (const s of [-1, 1]) k.box(0.3, 1, 0.3, { p: [s * (hw / 2 - 1), 0.4, 0], c: 0x1a1d28, m: M.metal }); }, frag: 'if(vM.z>.5){vec2 q=o.l.xy-vec2(0.,2.4);float a=smoothstep(.1,.0,max(abs(q.x)*1.2+q.y*.8,-q.y)-1.);o.emi=mix(vec3(1.,.06,.06),vec3(1.8,1.7,1.4),a)*(.7+.4*step(.5,fract(uTime*1.5))*(1.-uCalm));}' });
  },
});
