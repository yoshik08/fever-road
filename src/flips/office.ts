import { M } from '../render/kit';
import { defineFlip } from './types';

export default defineFlip({
  id: 'office',
  name: 'Department of Elsewhere',
  tagline: 'your form has been rejected by the building',
  twist: 'Stamps fall in triplicate. The red circle on the floor is where the next one lands.',
  order: 13,
  car: 'chair',
  palette: { sunDir: [-0.2, 1, -0.4], sun: 0xb8dcd0, sunPower: 0.3, ambient: 0.75, fog: 0x0a1416, fogTint: 0.6, fogFar: 230, hazard: 0xff2a38, edge: 0x3aa0ff, accent: 0x7affb8, road: 0x3a4644 },
  look: { exposure: 1, shadows: 0x1a5a5a, highlights: 0xe0ffe8, tint: 0.34, bloom: 0.78, saturation: 1.05, contrast: 1.2, grain: 1.1, vignette: 0.6, rays: 0 },
  sky: `float y=d.y;if(y>0.){vec2 q=d.xz/(y+.03)*1.1;vec2 f=fract(q),id=floor(q);vec3 c=vec3(.050,.068,.066)*(.92+.1*h21(id));float g=min(min(f.x,1.-f.x),min(f.y,1.-f.y));c*=smoothstep(.0,.035,g)*.35+.65;float dots=smoothstep(.09,.05,length(fract(q*9.)-.5)-.0);c*=1.-.18*dots;
    if(h21(id)>.88){float pan=smoothstep(.06,.09,g);float dead=step(.93,h21(id+3.));c=mix(c,vec3(2.1,2.15,1.8)*mix(1.,.3+.7*step(.4,h11(floor(uTime*11.))),dead*(1.-uCalm)),pan);}return mix(c,vec3(.030,.055,.055),smoothstep(.22,.02,y));}return vec3(.020,.032,.032);`,
  road: {
    halfWidth: 8, edge: 'soft', thickness: 0.2,
    shape: { yaw: 0.5, yawLen: 340, pitch: 0.1, pitchLen: 300, bank: 0.3 },
    surface: `vec2 p=o.r.xz;vec2 id=floor(p/2.);float g=vn(p*22.)*.6+vn(p*7.)*.4;o.alb=uRoadCol*(.72+.4*g)*(.92+.14*mod(id.x+id.y,2.));o.rough=.95;
      // Dotted line: sign here, and here, and here
      float dl=smoothstep(.09,.05,abs(abs(p.x)-2.7))*step(.45,fract(p.y*.8));o.alb=mix(o.alb,vec3(.95,.93,.82),dl);
      vec2 q=vec2(p.x,mod(p.y,60.)-30.);float bx=abs(box2(q,vec2(1.9,4.4)));o.alb=mix(o.alb,vec3(.95,.93,.82),smoothstep(.12,.06,bx));float x=min(abs(q.x*2.2-q.y),abs(q.x*2.2+q.y));o.alb=mix(o.alb,vec3(.12,.25,.75),smoothstep(.35,.2,x)*step(abs(q.y),3.4)*step(.4,h11(floor(p.y/60.))));o.edge=.5;`,
  },
  music: { bpm: 120, root: 45, scale: 'mixolydian', pad: 'organ', bass: 'square', lead: 'square', arp: 'keys', drums: 'march', density: 0.55, tone: 5000, reverb: 0.2, chords: [0, 6, 3, 0] },
  spawn: { weights: { slams: 5, single: 2, wall: 2, gate: 2, hurdle: 1.8, motes: 2, movers: 1.6, pads: 1.4 } },
  captions: ['Your call is important to the ceiling.', 'Please take a number. The number is seven. It is always seven.', 'This meeting could have been a dream.'],
  build(w) {
    w.terrain({ width: 260, columns: 40, sink: -0.3, height: 'return -.35;', surface: 'vec2 p=o.r.xz;vec2 id=floor(p/2.);o.alb=vec3(.30,.34,.27)*(.75+.35*vn(p*14.))*(.9+.2*mod(id.x+id.y,2.));o.rough=1.;' });
    // Cubicles to the vanishing point
    w.props({
      count: 260, loop: 540, fixed: true,
      geo: (k) => { const c = 0x8f9a86; k.box(7, 3.4, 0.24, { p: [0, 1.7, -3.5], c, m: M.matte }); k.box(0.24, 3.4, 7, { p: [-3.5, 1.7, 0], c, m: M.matte }); k.box(7.2, 0.12, 0.34, { p: [0, 3.44, -3.5], c: 0xd8dccc, m: M.metal }); k.box(0.34, 0.12, 7.2, { p: [-3.5, 3.44, 0], c: 0xd8dccc, m: M.metal }); k.box(5.4, 0.18, 2.2, { p: [0.2, 1.9, -2.2], c: 0xd9c9a4, m: M.satin }); k.rbox(1.5, 1.2, 1.2, 0.12, { p: [0.4, 2.7, -2.5], c: 0xd6d0b8, m: M.satin }); k.box(1.15, 0.8, 0.06, { p: [0.4, 2.75, -1.88], c: 0x9fffb0, m: M.glow(2.6) }); k.box(0.7, 0.5, 0.9, { p: [-1.7, 2.2, -2.2], c: 0xfaf8ec, m: M.matte }); },
      place: (i) => { const row = Math.floor(i / 10); const col = i % 10; const side = col < 5 ? -1 : 1; return { s: row * 20.8, x: side * (16 + (col % 5) * 8.6), y: -0.35, yaw: side < 0 ? Math.PI / 2 : -Math.PI / 2 }; },
      frag: 'if(vM.z>1.){float l=step(.4,h21(vec2(floor(o.l.y*14.),floor(o.sd.x*50.+uTime*1.5))))*step(abs(o.l.x-.4),.5*h11(floor(o.l.y*14.)+floor(o.sd.y*40.)));o.emi=mix(vec3(.05,.25,.12),vec3(.5,1.5,.7),l*step(.4,fract(o.l.y*14.)))*step(.2,o.sd.z);}',
    });
    // Filing cabinets grown into towers
    w.props({
      count: 34, loop: 600,
      geo: (k) => { k.slab(3.4, 30, 3.4, 1, 1, 1, { p: [0, 15, 0], c: 0x6f7b74, m: [0.6, 0.4, 0, 0] }); },
      place: (_i, r) => ({ s: r.range(0, 600), x: r.sign() * r.range(12, 60), y: -0.4, k: r.range(0.7, 1.6) }),
      vert: 'p.x+=sin(uTime*.5+sd.x*9.)*p.y*p.y*.0012;p.xz=rot(floor(p.y/7.)*.0)*p.xz;',
      frag: 'if(abs(o.n.z)>.5||abs(o.n.x)>.5){float v=fract(o.l.y/2.2);float x=abs(o.n.z)>.5?o.l.x:o.l.z;float gap=smoothstep(.05,.02,min(v,1.-v));o.alb*=1.-.6*gap;float hd=step(abs(x),.55)*step(abs(v-.42),.06);o.alb=mix(o.alb,vec3(.85),hd);o.metal=mix(o.metal,1.,hd);float lb=step(abs(x),.7)*step(abs(v-.72),.1);o.alb=mix(o.alb,vec3(.95,.92,.8),lb);}',
    });
    // Paper storm
    w.weather({ count: 420, size: 0.42, box: [54, 26, 70], vel: [2, -1.6, 0.5], color: 0xffffff, power: 1, vert: 'p.x+=sin(uTime*1.7+r.x*40.)*2.;p.y+=sin(uTime*2.3+r.y*40.)*.8;', frag: 'float a0=r.w*TAU+uTime*(1.+r.x*3.);vec2 p=rot(a0)*q;p.x/=max(abs(cos(uTime*2.+r.y*20.)),.12);float b=max(abs(p.x)-.52,abs(p.y)-.72);float a=smoothstep(.03,-.03,b);float ln=step(.5,fract(p.y*5.5))*step(abs(p.x),.38)*step(abs(p.y),.55);vec3 c=mix(vec3(.92,.91,.82),vec3(.35,.4,.55),ln*.6);return vec4(c*a*.34,a);' });
    w.skin('slam', { geo: (k) => { k.rbox(3.3, 0.5, 3.3, 0.12, { p: [0, 0.25, 0], c: 0xd81e2c, m: M.glow(0.35) }); k.rbox(3.0, 0.9, 3.0, 0.3, { p: [0, 0.9, 0], c: 0x4a2a16, m: M.gloss }, 3); k.lathe([[0.9, 1.3], [0.5, 1.9], [0.42, 2.8], [0.95, 3.7], [0.95, 4.2], [0.001, 4.7]], { c: 0x4a2a16, m: M.gloss }, 24); } });
    w.skin('block', { geo: (k) => { k.rbox(2.3, 1.1, 1.8, 0.1, { p: [0, 0.6, 0], c: 0xd6d0b8, m: M.satin }); for (let i = 0; i < 6; i++) k.box(1.7, 0.13, 1.2, { p: [(i % 2) * 0.12, 1.25 + i * 0.14, 0], r: [0, (i % 3) * 0.1 - 0.1, 0], c: i % 3 ? 0xfaf8ec : 0xffd2d2, m: M.matte }); k.box(1.9, 0.14, 0.05, { p: [0, 0.75, 0.93], c: 0xd81e2c, m: M.glow(2) }); } });
    w.skin('wall', { geo: (k, hw) => { const n = Math.floor(hw / 1.9); for (let i = 0; i < n; i++) { const x = -hw / 2 + ((i + 0.5) * hw) / n; const h = 3.4 + ((i * 7) % 3) * 0.6; k.rbox(hw / n - 0.08, h, 1.4, 0.06, { p: [x, h / 2, 0], c: 0x6f7b74, m: [0.5, 0.4, 0, 0] }); for (let j = 0; j < 3; j++) k.box(0.5, 0.1, 0.1, { p: [x, 0.7 + j * 1.05, 0.74], c: 0xd81e2c, m: M.glow(1.3) }); } } });
    w.skin('bar', { geo: (k, hw) => { for (const y of [0.85]) k.capsule(0.13, hw * 2, { p: [0, y, 0], r: [0, 0, Math.PI / 2], c: 0xd81e2c, m: M.matte }, 4, 10); for (let i = 0; i <= 4; i++) { const x = -hw + 0.4 + (i * (hw * 2 - 0.8)) / 4; k.cyl(0.09, 0.09, 1, { p: [x, 0.5, 0], c: 0xffd98a, m: M.gold }, 10); k.cyl(0.35, 0.4, 0.08, { p: [x, 0.04, 0], c: 0xffd98a, m: M.gold }, 18); k.ball(0.15, { p: [x, 1.05, 0], c: 0xffd98a, m: M.gold }, 10, 8); } }, vert: 'if(aMat.x<.1)p.y-=.22*abs(sin(p.x*.9));' });
    w.skin('tower', { geo: (k) => { k.cyl(0.5, 0.75, 1.5, { p: [0, 0.75, 0], c: 0xd6d0b8, m: M.satin }, 18); k.cyl(0.62, 0.62, 2.1, { p: [0, 2.6, 0], c: 0x8fd8ff, m: [0.2, 0.03, 0.2, 0.2] }, 20); k.cyl(0.16, 0.16, 3.2, { p: [0, 5, 0], c: 0xd81e2c, m: M.glow(1) }, 8); k.cone(0.7, 1.2, { p: [0, 7.2, 0], r: [Math.PI, 0, 0], c: 0xd81e2c, m: M.glow(1.4) }, 14); } });
  },
});
