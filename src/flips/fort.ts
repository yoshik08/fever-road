import { M } from '../render/kit';
import { defineFlip } from './types';

/** Shadow animals made by two hands and a torch: rabbit, dog, bird. `q` in metres, returns coverage. */
const PUPPETS = `
float el(vec2 q,vec2 c,vec2 r,float a){q=rot(a)*(q-c);return length(q/r)-1.;}
float pup(vec2 q,float k){float d=9.;float t=uTime;
  if(k<.34){d=min(el(q,vec2(0.,0.),vec2(1.15,.95),0.),el(q,vec2(1.25,.55),vec2(.72,.62),.2));float w=.18*sin(t*3.1);d=min(d,min(el(q,vec2(1.05,1.75),vec2(.24,.85),.25+w),el(q,vec2(1.55,1.7),vec2(.22,.8),-.15-w)));d=min(d,el(q,vec2(-1.2,.1),vec2(.34,.34),0.));d=max(d,-(length((q-vec2(1.45,.66))*vec2(1.,1.))-.09)*9.);}
  else if(k<.67){float m=.16+.16*sin(t*4.);d=min(el(q,vec2(-.4,.2),vec2(1.1,.8),0.),el(q,vec2(.9,.42),vec2(.95,.34),m));d=min(d,el(q,vec2(.8,-.05),vec2(.75,.24),-m));d=min(d,min(el(q,vec2(-.6,1.05),vec2(.24,.62),.3),el(q,vec2(-.05,1.05),vec2(.2,.5),-.1)));d=max(d,-(length(q-vec2(.05,.5))-.10)*9.);}
  else{float f=.7*sin(t*5.);d=el(q,vec2(0.),vec2(.95,.30),.1);d=min(d,el(q,vec2(1.0,.22),vec2(.32,.27),0.));d=min(d,min(el(vec2(q.x,q.y-abs(q.x+.1)*f*.5),vec2(-.1,.55),vec2(.55,.85),.4+f*.5),el(q,vec2(-1.1,-.02),vec2(.5,.16),-.25)));}
  return smoothstep(.10,-.10,d);}
`;

export default defineFlip({
  id: 'fort',
  name: 'Fort Blanket',
  tagline: 'population: you, a torch, everything',
  twist: 'The floor is lava, everybody knows that. Bounce from cushion to cushion: every second in the air pays.',
  order: 1.5,
  car: 'slipper',
  palette: { sunDir: [0.25, 0.75, -0.6], sun: 0xffcf8a, sunPower: 1.15, ambient: 0.95, fog: 0x5a2412, fogTint: 0.4, fogFar: 190, hazard: 0x3a7bff, edge: 0xff7a1a, accent: 0xffd76a, road: 0x7a2f2a },
  look: { exposure: 0.86, shadows: 0x7a2a4a, highlights: 0xffe0a8, tint: 0.3, bloom: 0.6, saturation: 1.1, contrast: 1.12, rays: 0.3 },
  sky: 'float y=d.y;vec3 c=mix(vec3(.30,.10,.05),vec3(.07,.025,.05),smoothstep(0.,.8,y));c+=vec3(1.,.55,.2)*pow(max(dot(d,uSunDir),0.),10.)*1.3;c+=vec3(.8,.3,.08)*smoothstep(.12,-.12,y)*.5;return c;',
  road: {
    halfWidth: 8, edge: 'soft', thickness: 0.35,
    shape: { yaw: 0.55, yawLen: 420, pitch: 0.10, pitchLen: 300, bank: 0.5 },
    // The good rug, fringe and all
    surface: `vec2 p=o.r.xz;float pile=vn(p*34.)*.6+vn(p*vec2(9.,60.))*.4;vec2 q=vec2(abs(p.x),mod(p.y,18.)-9.);float dia=abs(q.x*1.1)+abs(q.y)-5.2;vec3 c=uRoadCol;c=mix(c,vec3(.72,.52,.26),smoothstep(.10,.0,abs(dia)-.18));c=mix(c,vec3(.10,.18,.30),smoothstep(.05,-.05,dia+1.2));c=mix(c,vec3(.80,.62,.36),smoothstep(.06,-.06,length(q-vec2(0.,0.))-.9));
      float st=mod(floor(p.y/1.2),2.);float bd=smoothstep(6.0,6.1,q.x);c=mix(c,mix(vec3(.10,.18,.30),vec3(.76,.58,.34),st),bd);c=mix(c,vec3(.84,.74,.56)*(.6+.6*step(.5,fract(p.y*3.))),smoothstep(7.4,7.5,q.x));
      o.alb=c*(.62+.6*pile);o.rough=1.;o.n=normalize(vec3((pile-.5)*.5,1.,(vn(p*31.+7.)-.5)*.5));o.edge=.55;`,
  },
  physics: { gravity: 34, bounce: 0.12, jump: 15.5 },
  music: { bpm: 112, root: 48, scale: 'mixolydian', pad: 'reed', bass: 'pluck', lead: 'music-box', arp: 'keys', drums: 'shuffle', density: 0.6, swing: 0.25, reverb: 0.3, chords: [0, 3, 4, 0] },
  spawn: { weights: { trampolines: 4, single: 2, pair: 2, hurdle: 1.6, ramp: 1.8, motes: 2, slalom: 1.6, wall: 1.2 } },
  captions: ['Password.', 'No grown-ups past the broom.', 'It is much bigger on the inside. That was the idea.', 'Somebody has made the rabbit again.'],
  tick(g, dt) {
    // Off the floor everything counts.
    if (!g.car.grounded) g.score += dt * 160 * g.multiplier;
  },
  build(w) {
    // Sheets over chairs, one after the other
    w.props({
      count: 58, loop: 464, fixed: true, double: true, geo: (k) => k.slab(2, 0.03, 8.4, 44, 1, 8, { m: M.matte }), lib: PUPPETS,
      place: (i) => ({ s: i * 8, x: 0, y: -0.6 }),
      vert: `float t=p.x,z=p.z/8.4;float pole=.5+.5*cos(z*TAU);float at=abs(t);float hh=12.5+1.6*(sd.x-.5);float Y=hh*(1.-pow(at,1.55))-(1.-at)*1.9*(1.-pole)+sin(t*17.+sd.y*9.)*.12*(1.-pole)+.10*sin(uTime*.8+t*5.+a.x*.1);
        float dy=-hh*1.55*pow(max(at,.02),.55)*sign(t)/16.;p=vec3(t*16.,Y,p.z*1.02);n=normalize(vec3(-dy,1.,sin(z*TAU)*.35*(1.-at)))*-1.;u=vec4(t,z,hh,pole);`,
      frag: `float t=o.u.x,z=o.u.y;float h=o.sd.x,h2=o.sd.y;vec2 q=vec2(t*16.,z*8.4);vec3 a=pal(h*.7+.02)*.35+.42,b=pal(h*.7+.35)*.35+.25;float pt;
        if(h2<.22)pt=step(.5,fract(q.x*.5));else if(h2<.42)pt=max(step(.5,fract(q.x*.6)),step(.5,fract(q.y*.6)))*.6+min(step(.5,fract(q.x*.6)),step(.5,fract(q.y*.6)))*.4;else if(h2<.62)pt=smoothstep(.34,.30,length(fract(q*.42)-.5));else if(h2<.8){vec2 f=fract(q*.36)-.5;float an=atan(f.y,f.x);pt=smoothstep(.02,-.02,length(f)-.18-.09*cos(an*5.));}else pt=step(.93,fract(q.x*.45+q.y*.45));
        o.alb=mix(a,b,pt)*.8;o.rough=.95;float fold=.8+.2*sin(t*62.+h*20.)*(1.-o.u.w);o.alb*=fold;
        // Light comes through the cloth from the lamp outside
        float lamp=exp(-pow((t-.35)*2.4,2.))*.8+exp(-pow((t+.55)*3.,2.))*.35;o.emi=o.alb*vec3(1.,.66,.34)*(.16+lamp*.75)*(.9+.1*uBeat.x);
        // Somebody's hands
        float sidez=t<0.?0.:1.;float who=h21(vec2(floor(h*97.),sidez));if(who>.52){vec2 pq=vec2((z)*8.4,(abs(t)-.60)*-14.);float gl=exp(-dot(pq,pq)*.045);float s=pup(pq*vec2(sidez>.5?1.:-1.,1.)*.95,fract(who*7.3));o.emi+=vec3(1.,.82,.52)*gl*.55;o.emi*=1.-.90*s;o.alb*=1.-.6*s;}
        o.emi*=1.-.5*smoothstep(.485,.5,abs(z));`,
    });
    // Fairy lights along the ridge and down the sides
    w.props({
      count: 300, loop: 400, fixed: true, geo: (k) => { k.ball(0.17, { m: M.glow(1) }, 10, 8); k.cyl(0.07, 0.09, 0.16, { p: [0, 0.2, 0], c: 0x1a1410, m: M.satin }, 8); },
      place: (i) => { const line = i % 3; const s = Math.floor(i / 3) * 4; const sag = Math.abs(((s / 16) % 1) - 0.5) * 2; return { s, x: [0, -8.8, 8.8][line] as number, y: [9.4, 6.2, 6.2][line] as number + sag * 1.5, k: 1 }; },
      vert: 'a.z+=sin(uTime*1.1+a.x*.2)*.12;', frag: 'if(vM.z>.5){vec3 c=pal(floor(o.sd.x*5.)*.2+.04)*.7+.3;float on=.55+.45*step(.4,fract(o.sd.y+uTime*.35))+.5*uBeat.x;o.alb=c;o.emi=c*c*3.4*on;}',
    });
    // Chairs holding it all up
    w.props({
      count: 58, loop: 464, fixed: true,
      geo: (k) => { const c = { c: 0x8a5a34, m: M.satin }; for (const x of [-0.9, 0.9]) { k.cyl(0.12, 0.1, 7.6, { ...c, p: [x, 3.8, -0.9] }, 9); k.cyl(0.1, 0.09, 3.6, { ...c, p: [x, 1.8, 0.9] }, 9); } k.rbox(2.3, 0.26, 2.2, 0.1, { ...c, p: [0, 3.7, 0] }); for (const y of [5, 6, 7]) k.rbox(1.9, 0.42, 0.14, 0.06, { ...c, p: [0, y, -0.9] }); k.rbox(2, 0.3, 1.9, 0.14, { p: [0, 3.96, 0], c: 0x3a5a7a, m: M.matte }, 3); },
      place: (i) => ({ s: Math.floor(i / 2) * 16 + 4, x: i % 2 ? 11.2 : -11.2, y: -0.8, k: 1.05, yaw: i % 2 ? -Math.PI / 2 : Math.PI / 2 }), frag: 'o.alb*=.75+.4*fbm(vec3(o.l.x*3.,o.l.y*.6,o.l.z*3.)*3.);',
    });
    // An audience of toys
    w.props({
      count: 40, loop: 440,
      geo: (k) => { const f = 0xb98048; k.ball(1.5, { p: [0, 1.5, 0], s: [1, 1.05, 0.9], c: f, m: M.matte }, 20, 14); k.ball(1.15, { p: [0, 3.5, 0.1], c: f, m: M.matte }, 20, 14); k.ball(0.5, { p: [0, 3.2, 1.05], s: [1.1, 0.8, 0.8], c: 0xe6c69a, m: M.matte }, 14, 10); k.ball(0.15, { p: [0, 3.4, 1.42], c: 0x1a0f0a, m: M.gloss }, 8, 6); k.ball(1, { p: [0, 1.4, 0.75], s: [0.9, 1, 0.6], c: 0xe6c69a, m: M.matte }, 14, 10); for (const s of [-1, 1]) { k.ball(0.42, { p: [s * 0.86, 4.4, 0], s: [1, 1, 0.5], c: f, m: M.matte }, 12, 9); k.ball(0.13, { p: [s * 0.4, 3.75, 1.0], c: 0x1a0f0a, m: M.gloss }, 10, 8); k.capsule(0.42, 1.0, { p: [s * 1.45, 2, 0.4], r: [0.5, 0, s * 0.8], c: f, m: M.matte }, 6, 12); k.capsule(0.5, 0.9, { p: [s * 0.8, 0.5, 1.3], r: [1.4, 0, s * -0.25], c: f, m: M.matte }, 6, 12); } k.torus(0.92, 0.14, { p: [0, 2.6, 0.1], r: [1.5, 0, 0], c: 0xd8322c, m: M.satin }, 8, 24); },
      place: (i, r) => ({ s: r.range(0, 440), x: (i % 2 ? 1 : -1) * r.range(12.5, 15), y: -1, k: r.range(0.75, 1.25), yaw: (i % 2 ? -1 : 1) * r.range(1.1, 1.9) }),
      vert: 'if(p.y>2.7){p.xz=rot(sin(uTime*1.3+sd.x*9.)*.35)*p.xz;}p.y*=1.+.03*sin(uTime*3.+sd.y*9.)+.03*uBeat.x;', frag: 'o.alb=mix(o.alb,o.alb.bgr*vec3(.9,.8,1.2),step(.6,o.sd.z))*(.7+.5*vn(o.l*9.));',
    });
    w.terrain({ width: 60, columns: 40, sink: -0.6, height: 'return -.8+.12*sin(p.x*.6+uTime*.7)*sin(p.y*.4-uTime*.5);', surface: 'vec2 p=o.r.xz;float n=fbm(p*.28+vec2(uTime*.10,-uTime*.06));vec3 v=voro(p*.22+n*1.2);float cr=smoothstep(.16,.02,v.y);o.alb=vec3(.10,.03,.02);o.rough=.8;o.emi=mix(vec3(.35,.05,.01),vec3(2.4,.75,.10),cr)*(.35+.9*n+.25*uBeat.x);' });
    w.weather({ count: 160, size: 0.05, box: [40, 16, 70], vel: [0.2, 0.3, 0.1], color: 0xffd9a0, power: 1 });
    w.skin('bounce', { geo: (k) => { k.rbox(4.2, 0.9, 4.2, 0.42, { p: [0, 0.45, 0], c: 0xffffff, m: M.matte }, 5); k.ball(0.18, { p: [0, 0.9, 0], c: 0xffd76a, m: M.gold }, 10, 8); }, vert: 'p.y*=1.+.10*sin(uTime*5.+b.y*9.);p.xz*=1.-.05*sin(uTime*5.+b.y*9.);', frag: 'vec3 c=pal(floor(o.sd.x*6.)*.17+.03)*.55+.35;float s=step(.5,fract((o.l.x+o.l.z)*.7));o.alb=mix(c,c*.6,s*.7)*(1.-.5*exp(-length(o.l.xz)*1.6));o.emi=o.alb*.35+uAcc*.25*smoothstep(.12,.0,abs(max(abs(o.l.x),abs(o.l.z))-1.95));' });
    w.skin('block', { geo: (k) => { for (const [y, r, c] of [[0.62, 0.2, 0xd8322c], [1.86, -0.35, 0x2a7de1]] as const) k.at([0, y, 0], [0, r, 0], 1, (q) => { q.rbox(1.24, 1.24, 1.24, 0.12, { c, m: M.satin }, 3); for (const s of [-1, 1]) { q.rbox(0.8, 0.8, 0.06, 0.05, { p: [0, 0, s * 0.62], c: 0xfff3dc, m: M.satin }); q.rbox(0.5, 0.14, 0.05, 0.02, { p: [0, 0.18, s * 0.66], c, m: M.satin }); q.rbox(0.14, 0.5, 0.05, 0.02, { p: [s * 0.1, -0.02, s * 0.66], c, m: M.satin }); } }); } });
    w.skin('tower', { geo: (k) => { k.cyl(0.52, 0.52, 4.4, { p: [0, 2.6, 0], c: 0x2a7de1, m: M.gloss }, 22); k.cyl(0.95, 0.52, 1.5, { p: [0, 5.5, 0], c: 0x14202e, m: M.gloss }, 24); k.cyl(0.9, 0.9, 0.12, { p: [0, 6.3, 0], c: 0xfff0c8, m: M.glow(4) }, 24); k.rbox(0.3, 0.7, 0.2, 0.08, { p: [0, 3.2, 0.5], c: 0xd8322c, m: M.gloss }); k.cyl(0.56, 0.6, 0.5, { p: [0, 0.25, 0], c: 0x14202e, m: M.gloss }, 22); } });
    w.skin('bar', { geo: (k, hw) => { k.cyl(0.14, 0.14, hw * 2, { p: [0, 0.78, 0], r: [0, 0, Math.PI / 2], c: 0xc98a4a, m: M.satin }, 12); k.rbox(1.1, 1.1, 0.5, 0.1, { p: [-hw + 1.2, 0.62, 0], c: 0x2a7de1, m: M.satin }); for (let i = 0; i < 9; i++) k.cyl(0.05, 0.07, 1.0, { p: [-hw + 0.2 - (i % 3) * 0.12, 0.6 + (i - 4) * 0.09, 0], r: [0, 0, 1.57 + (i - 4) * 0.08], c: 0xe6c46a, m: M.matte }, 5); for (const x of [-hw * 0.5, hw * 0.5]) k.rbox(1.4, 0.62, 1.0, 0.24, { p: [x, 0.31, 0], c: 0x3a4a9a, m: M.matte }, 3); } });
    w.skin('wall', { geo: (k, hw) => { const n = Math.round(hw / 2); for (let i = 0; i < n; i++) for (let j = 0; j < 4; j++) k.rbox(hw / n - 0.06, 1.12, 1.3, 0.34, { p: [-hw / 2 + ((i + 0.5) * hw) / n, 0.58 + j * 1.1, (j % 2) * 0.12], r: [0, 0, ((i + j) % 3 - 1) * 0.05], c: [0x3a4a9a, 0x2a7de1, 0x5a3a8a, 0x2a5a7a][(i + j * 3) % 4] as number, m: M.matte }, 4); } });
  },
});
