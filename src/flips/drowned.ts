import { M } from '../render/kit';
import { defineFlip } from './types';

export default defineFlip({
  id: 'drowned',
  name: 'The Drowned District',
  tagline: 'property prices have never been lower',
  twist: 'You can swim: every tap of jump is a stroke. Currents push sideways, whales pass overhead.',
  order: 6,
  car: 'angler',
  palette: { sunDir: [0.2, 0.9, -0.4], sun: 0x9af5ff, sunPower: 1.25, ambient: 1.05, fog: 0x04465c, fogTint: 0.35, fogFar: 170, hazard: 0xff5a1f, edge: 0x7dffcf, accent: 0x8effea, road: 0x0a2630 },
  look: { shadows: 0x0a6a90, highlights: 0xb8fff0, tint: 0.4, wave: 0.55, bloom: 0.75, rays: 1.1, saturation: 1.1 },
  sky: `float y=d.y;vec3 c=mix(vec3(.004,.10,.15),vec3(.03,.42,.52),smoothstep(-.3,.6,y));vec2 q=d.xz/(abs(y)+.18);
    float w=0.;vec2 p=q*2.2;for(int i=0;i<3;i++){p+=vec2(sin(p.y*1.7+uTime*.5),cos(p.x*1.5-uTime*.4))*.5;w+=abs(sin(p.x+p.y))/3.;}
    float ca=pow(1.-w,3.);c+=vec3(.5,1.3,1.2)*ca*smoothstep(.12,.9,y)*2.2;c+=vec3(.6,1.2,1.1)*pow(max(dot(d,uSunDir),0.),18.)*1.8;
    c+=vec3(.1,.5,.5)*smoothstep(.55,.9,vn(vec2(atan(d.x,-d.z)*8.,uTime*.12)))*smoothstep(-.1,.5,y)*smoothstep(1.,.3,y)*.35;return c;`,
  road: {
    halfWidth: 8.5, edge: 'soft', thickness: 0.6,
    shape: { yaw: 0.75, yawLen: 500, pitch: 0.18, pitchLen: 360, bank: 0.6 },
    lib: `float caus(vec2 p){float w=0.;for(int i=0;i<3;i++){p+=vec2(sin(p.y*1.7+uTime*.9),cos(p.x*1.5-uTime*.8))*.5;w+=abs(sin(p.x+p.y))/3.;}return pow(1.-w,3.);}`,
    surface: `vec2 p=o.r.xz;float g=fbm(p*.5);float sand=smoothstep(.42,.62,fbm(p*vec2(.12,.05)+3.)+smoothstep(4.,9.,abs(p.x))*.25);
      vec2 br=vec2(p.x/1.6+step(.5,fract(p.y/2.4))*.5,p.y/1.2);vec2 bf=fract(br);float grout=max(smoothstep(.93,.98,bf.x),smoothstep(.9,.97,bf.y));
      vec3 cob=vec3(.05,.12,.14)*(.6+.8*h21(floor(br)));cob=mix(cob,vec3(.01,.03,.04),grout);o.alb=mix(cob,vec3(.50,.44,.30)*(.6+.5*g),sand);
      o.rough=mix(.35,.9,sand);o.emi=vec3(.25,.85,.75)*caus(p*.32)*.38;
      float m=smoothstep(.12,.06,abs(abs(p.x)-.4))*step(.4,fract(p.y/9.));o.emi+=vec3(.4,1.,.75)*m*.5*(1.-sand);`,
  },
  physics: { gravity: 19, jump: 10.5, airJumps: 99, grip: 4.2, air: 1, glide: 0.6, speed: 0.92 },
  music: { bpm: 76, root: 47, scale: 'dorian', pad: 'choir', bass: 'sub', lead: 'bell', arp: 'glass', drums: 'half', density: 0.4, tone: 5200, reverb: 0.85, chords: [0, 3, 5, 4] },
  spawn: { weights: { single: 2, pair: 2.5, gate: 2, movers: 2.4, slalom: 2, motes: 2.5, ramp: 1, hurdle: 1.6, wall: 1.6 } },
  captions: ['Mind the gap between the platform and the plankton.', 'The whales commute too.', 'Holding your breath is optional here.'],
  tick(g) {
    const t = g.flip.t;
    g.flip.force = Math.sin(t * 0.55 + g.flip.plan.seed % 6) * 13 * (g.car.grounded ? 0.55 : 1.25);
  },
  update(w) {
    w.mem.x = Math.sin((w.view.flipTime * 0.55) + (w.plan.seed % 6));
  },
  build(w) {
    w.terrain({
      width: 260, columns: 80, sink: -0.3,
      lib: `float caus(vec2 p){float w=0.;for(int i=0;i<3;i++){p+=vec2(sin(p.y*1.7+uTime*.9),cos(p.x*1.5-uTime*.8))*.5;w+=abs(sin(p.x+p.y))/3.;}return pow(1.-w,3.);}`,
      height: 'float a=abs(p.x);return fbm(p*.03)*7.-3.2+smoothstep(70.,240.,a)*30.*fbm(p*.008+2.);',
      surface: 'vec2 p=o.r.xz;float g=fbm(p*.4);o.alb=mix(vec3(.42,.38,.26),vec3(.05,.22,.18),smoothstep(.45,.65,fbm(p*.05)))*(.5+.8*g);o.alb*=.8+.3*sin(p.y*1.6+sin(p.x*.6)*2.+g*4.);o.emi=vec3(.2,.7,.6)*caus(p*.2)*.3;o.rough=.95;',
    });
    // Tower blocks with the lights still on
    w.props({
      count: 64, loop: 640,
      geo: (k) => { k.slab(10, 46, 10, 2, 10, 2, { p: [0, 20, 0], c: 0x2b4a4c, m: M.matte }); k.box(11, 1, 11, { p: [0, 43.4, 0], c: 0x35595a }); k.cyl(0.2, 0.2, 9, { p: [2, 48, 1], c: 0x35595a }, 6); for (let i = 0; i < 5; i++) k.box(10.8, 0.35, 10.8, { p: [0, 5 + i * 8, 0], c: 0x203a3c }); },
      place: (i, r) => { const side = i % 2 ? 1 : -1; const near = r.chance(0.45); return { s: r.range(0, 640), x: side * (near ? r.range(20, 30) : r.range(36, 105)), y: -5, k: r.range(0.45, 1.15), yaw: r.range(-0.2, 0.2) }; },
      vert: 'float l=(sd.x-.5)*.22;p.x+=p.y*l;p.y*=.7+.6*sd.y;',
      frag: `vec2 q=vec2(abs(o.n.x)>.5?o.l.z:o.l.x,o.l.y);vec2 g=q/vec2(1.7,2.4);vec2 id=floor(g),f=fract(g);float win=step(.2,f.x)*step(f.x,.8)*step(.22,f.y)*step(f.y,.82)*step(abs(o.n.y),.5);
        float on=step(.62,h21(id+floor(o.sd.x*77.)));vec3 wc=mix(vec3(1.,.72,.25),vec3(.3,1.,.8),step(.75,h21(id+3.)));o.alb*=.6+.7*fbm(q*.4);o.alb=mix(o.alb,vec3(.02,.05,.05),win);o.rough=mix(.9,.1,win);
        o.emi=wc*win*on*(1.1+.5*sin(uTime*2.+h21(id)*40.)*(1.-uCalm));float alg=smoothstep(.5,.75,fbm(q*.16+o.sd.y*9.));o.alb=mix(o.alb,vec3(.03,.25,.14),alg*.7);`,
    });
    // Kelp
    w.props({
      count: 190, loop: 420, double: true,
      geo: (k) => { for (let i = 0; i < 3; i++) k.plane(0.7, 15, { p: [Math.cos(i * 2.1) * 0.5, 7.5, Math.sin(i * 2.1) * 0.5], r: [0, i * 1.05, 0], c: 0x1f7a4a, m: M.satin }, 1, 14); },
      place: (_i, r) => ({ s: r.range(0, 420), x: r.sign() * r.range(10.5, 44), y: -2, k: r.range(0.35, 1.25), yaw: r.range(0, 6) }),
      vert: 'float h=p.y*.12;p.x+=(sin(uTime*1.1+p.y*.4+a.x*.05+sd.x*6.)*.9+uMem.x*2.2)*h*h;p.z+=cos(uTime*.9+p.y*.35+sd.y*6.)*.7*h*h;p.xz+=vec2(sin(p.y*2.2),cos(p.y*2.))*.18;u.x=p.y;',
      frag: 'o.alb=mix(vec3(.02,.16,.10),vec3(.30,.62,.16),sat(o.u.x*.07));o.emi=o.alb*.25;',
    });
    // Whales
    w.props({
      count: 5, loop: 760, fixed: true,
      geo: (k) => {
        k.loft([{ z: -11, w: 0.4, y0: 1.4, y1: 2.4 }, { z: -9.6, w: 2.5, y0: 0.1, y1: 3.2 }, { z: -5, w: 3.7, y0: -1.7, y1: 4 }, { z: 0, w: 3.4, y0: -1.5, y1: 3.9 }, { z: 6, w: 1.7, y0: 0.3, y1: 3 }, { z: 10.5, w: 0.5, y0: 1.5, y1: 2.3 }], { c: 0x274d63, m: [0.1, 0.3, 0, 0.15] }, 28, 6);
        for (const s of [-1, 1]) {
          k.ext([[0, 0], [5.6, -1.2], [6, -2.4], [3, -2.6], [0, -1.8]], 0.4, 0.12, { p: [s * 3, -0.4, -4], r: [-Math.PI / 2 + 0.2, 0, 0], s: [s, 1, 1], c: 0x1f4155, m: M.satin });
          k.ext([[0, 0.6], [3.6, 2.4], [4, 1.2], [2.2, -0.4], [0, -0.7]], 0.4, 0.12, { p: [0, 1.9, 11], r: [Math.PI / 2, 0, 0], s: [s, 1, 1], c: 0x1f4155, m: M.satin });
          k.ball(0.22, { p: [s * 3.0, 0.9, -8], c: 0xfff0c0, m: M.glow(2) }, 10, 8);
        }
      },
      place: (i, r) => ({ s: i * 150, x: r.range(-26, 26), y: r.range(24, 38), k: r.range(1.1, 2.2), yaw: r.range(-0.35, 0.35) }),
      vert: 'float t=uTime*.9+sd.x*6.;p.y+=sin(t-p.z*.16)*(.4+max(p.z+4.,0.)*.16);p.y+=abs(p.x)>3.6&&p.z<2.?sin(t)*(abs(p.x)-3.4)*.45:0.;a.z+=sin(uTime*.25+sd.y*6.)*4.;',
      frag: 'float belly=smoothstep(.3,-.6,o.n.y);o.alb=mix(o.alb,vec3(.62,.74,.74),belly*.8);o.alb*=1.-.35*belly*step(.5,fract(o.l.x*1.6));o.alb*=.8+.4*fbm(o.l*.7);o.emi=vec3(.1,.45,.45)*.12;',
    });
    // Commuting fish
    w.props({
      count: 260, loop: 380,
      geo: (k) => { k.loft([{ z: -0.7, w: 0.05, y0: -0.05, y1: 0.08 }, { z: -0.3, w: 0.13, y0: -0.24, y1: 0.24 }, { z: 0.3, w: 0.1, y0: -0.16, y1: 0.16 }, { z: 0.62, w: 0.03, y0: -0.05, y1: 0.05 }], { m: M.pearl }, 10, 3); k.ext([[0, 0], [0.4, 0.3], [0.32, 0], [0.4, -0.3]], 0.03, 0, { p: [0, 0, 0.55], r: [0, -Math.PI / 2, 0], m: M.pearl }); },
      place: (_i, r) => ({ s: r.range(0, 380), x: r.range(-34, 34), y: r.range(3, 20), k: r.range(0.7, 1.9) }),
      vert: 'float g=floor(sd.x*9.);a.x+=0.;a.y=(h11(g)-.5)*56.+sin(uTime*.6+g+a.x*.05)*4.+(sd.y-.5)*6.;a.z=4.+h11(g+7.)*13.+(sd.z-.5)*4.;p.x+=sin(uTime*11.+p.z*4.+sd.x*30.)*.14*(p.z+.7);u.x=g;',
      frag: 'vec3 c=pal(h11(o.u.x)*.6+.05);o.alb=c;o.emi=c*.35;',
    });
    w.weather({ count: 420, size: 0.17, box: [60, 34, 80], vel: [0, 2.6, 0], color: 0xbffff2, power: 0.9, frag: 'float l=length(q);float a=smoothstep(.95,.86,l)*smoothstep(.55,.92,l)+smoothstep(.22,.1,length(q-vec2(-.35,.38)));return vec4(uTint*a*.75,a*.08);' });
    w.skin('block', {
      // Sea mines
      geo: (k) => { k.ball(1.05, { p: [0, 1.35, 0], c: 0x1a1f24, m: M.metal }, 22, 16); for (let i = 0; i < 14; i++) { const y = 1 - (i / 13) * 2; const a = i * 2.4; const q = Math.sqrt(1 - y * y); k.cyl(0.09, 0.13, 0.42, { p: [Math.cos(a) * q * 1.2, 1.35 + y * 1.2, Math.sin(a) * q * 1.2], r: [Math.acos(y) * Math.sin(a), 0, -Math.acos(y) * Math.cos(a)], c: 0xff5a1f, m: M.glow(1.5) }, 8); } k.cyl(0.05, 0.05, 1, { p: [0, 0.2, 0], c: 0x555c66, m: M.metal }, 6); },
      vert: 'p.y+=.14*sin(uTime*2.+b.y*9.)*step(.6,position.y);p.x+=.1*sin(uTime*1.4+b.y*5.)*p.y;',
    });
    w.skin('tower', { geo: (k) => { k.cyl(0.5, 0.95, 8, { p: [0, 4, 0], c: 0x8a3a2a, m: M.matte }, 9, 8); for (let i = 0; i < 9; i++) { const a = i * 2.4; k.cone(0.4, 1.5, { p: [Math.cos(a) * 0.9, 1 + i * 0.8, Math.sin(a) * 0.9], r: [Math.sin(a) * 1.1, 0, -Math.cos(a) * 1.1], c: 0xff5a1f, m: M.glow(0.7) }, 7); } }, vert: 'p.xz*=1.+.12*sin(p.y*2.+b.y*9.);' });
    w.skin('bar', { geo: (k, hw) => { k.capsule(0.42, hw * 2 - 1, { p: [0, 0.5, 0], r: [0, 0, Math.PI / 2], c: 0x3f8f5a, m: M.satin }, 6, 14); for (let x = -hw + 1; x < hw; x += 1.5) k.ball(0.55, { p: [x, 0.5, 0], c: 0x57c779, m: M.gloss }, 12, 8); k.capsule(0.12, hw * 2 - 1, { p: [0, 1.0, 0], r: [0, 0, Math.PI / 2], c: 0xff5a1f, m: M.glow(1.8) }, 4, 8); }, vert: 'p.y+=.12*sin(p.x*1.6+uTime*3.);' });
  },
});
