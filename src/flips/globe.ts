import { M } from '../render/kit';
import { defineFlip } from './types';

const SHAKE = 6;

export default defineFlip({
  id: 'globe',
  name: 'Souvenir',
  tagline: 'a gift from somewhere you have not been',
  twist: 'You are inside a snow globe and someone keeps shaking it. When the bell rings, everything leaves the ground.',
  order: 36,
  car: 'sled',
  palette: { sunDir: [0.4, 0.6, -0.7], sun: 0xffe0b0, sunPower: 1.2, ambient: 1, fog: 0x3a6a9a, fogTint: 0.35, fogFar: 230, hazard: 0xe01f30, edge: 0xffe08a, accent: 0x5affc0, road: 0x8a3a3a },
  look: { exposure: 0.86, shadows: 0x2a5ab0, highlights: 0xfff0d0, tint: 0.3, bloom: 0.55, fisheye: 0.24, saturation: 1.2, vignette: 0.6, rays: 0.3 },
  sky: `float y=d.y,a=atan(d.x,-d.z);
    // A living room beyond the glass, bent and out of reach
    vec2 q=vec2(a*(1.-.25*y*y),y);vec3 c=mix(vec3(.30,.16,.09),vec3(.12,.05,.05),smoothstep(0.,.9,y));float tr=q.y-.05;float tx=abs(q.x-.85);float tree=step(tx,(.80-tr)*.34*(1.+.18*step(.5,fract(tr*6.))))*step(0.,tr)*step(tr,.8);c=mix(c,vec3(.02,.12,.06),tree);vec2 l=vec2(q.x*26.,q.y*26.);float li=smoothstep(.35,.1,length(fract(l)-.5))*tree*step(.6,h21(floor(l)));c+=pal(h21(floor(l)+3.))*li*2.4*(.6+.4*sin(uTime*3.+h21(floor(l))*30.));
    float fp=box2(q-vec2(-.9,.22),vec2(.24,.2));c=mix(c,vec3(.4,.38,.36),smoothstep(.09,.08,fp));c=mix(c,vec3(.02),smoothstep(.01,.0,fp));if(fp<.01){float fl=fbm(vec2(q.x*12.,q.y*9.-uTime*1.8));c+=vec3(2.4,.9,.15)*smoothstep(.01,-.05,fp)*smoothstep(.35,.0,q.y-.03-fl*.2)*(.5+fl);}
    // Whoever is holding it
    vec2 e=q-vec2(.04*sin(uTime*.3),.74);float hd=length(e*vec2(.75,1.))-.30;c=mix(c,vec3(.55,.32,.22)*(1.-hd*-.6),smoothstep(.02,.0,hd)*.9);for(int i=-1;i<=1;i+=2){vec2 z=e-vec2(float(i)*.15,.02);float bl=step(.05,fract(uTime*.21));c=mix(c,vec3(.95),smoothstep(.012,.0,length(z*vec2(1.,mix(9.,1.35,bl)))-.065));c=mix(c,vec3(.12,.28,.35),smoothstep(.012,.0,length(z-vec2(uMem.y*.02,-.012))-.032)*bl);}
    float fr=pow(1.-abs(d.y),5.)*.0;float gl=smoothstep(.02,.0,abs(length(vec2(a+.55,y-.62))-.34))*smoothstep(.2,.9,y)*step(a,-.5);c+=vec3(.9)*gl*.8;c+=vec3(.35,.55,.8)*smoothstep(.0,.25,abs(y-.0))*.10;return c;`,
  road: {
    halfWidth: 8, edge: 'soft', thickness: 0.5,
    shape: { yaw: 0.9, yawLen: 360, pitch: 0.12, pitchLen: 260, bank: 0.5 },
    surface: `vec2 p=o.r.xz;vec2 q=p/vec2(1.5,.8);q.x+=mod(floor(q.y),2.)*.5;vec2 id=floor(q),f=fract(q);float h=h21(id);o.alb=mix(vec3(.36,.10,.09),vec3(.62,.24,.18),h);float gp=smoothstep(.09,.03,min(min(f.x,1.-f.x)*1.6,min(f.y,1.-f.y)));o.alb=mix(o.alb,vec3(.85,.88,.92),gp*.8);o.rough=.55;float sn=smoothstep(.50,.66,fbm(p*.3)+smoothstep(4.5,8.,abs(p.x))*.4);o.alb=mix(o.alb,vec3(.93,.96,1.),sn);o.rough=mix(o.rough,.9,sn);o.emi=vec3(.6,.8,1.)*step(.985,h21(floor(p*8.)))*sn*.5;`,
  },
  physics: { grip: 6 },
  music: { bpm: 110, root: 60, scale: 'major', pad: 'music-box', bass: 'pluck', lead: 'music-box', arp: 'bell', drums: 'waltz', density: 0.8, reverb: 0.5, chords: [0, 3, 4, 5] },
  spawn: { weights: { single: 3, pair: 3, hurdle: 2, gate: 2, movers: 2, slalom: 2, motes: 2.4, ramp: 1 } },
  captions: ['It says GREETINGS on the base. You can feel it.', 'Water, glycerine, glitter, you.', 'He bought it at an airport.'],
  tick(g) {
    const n = Math.floor((g.flip.t + 2) / SHAKE);
    const u = (g.flip.t + 2) % SHAKE;
    if (n !== g.flip.mem['n'] && n > 0) {
      g.flip.mem['n'] = n;
      g.flip.mem['dir'] = g.flip.dice.sign();
      g.events.push({ type: 'cue', name: 'shake' });
      if (g.car.grounded && !g.car.ride) g.launch(15);
    }
    if (n > 0 && u < 1.1) g.flip.force = Math.sin(u * 22) * 46 * (1.1 - u) * (g.flip.mem['dir'] ?? 1);
  },
  update(w) {
    const u = (w.view.flipTime + 2) % SHAKE;
    const on = w.view.flipTime + 2 > SHAKE ? 1 : 0;
    w.mem.x = on * Math.max(0, 1 - u / 2.6);
    w.mem.y = Math.sin(u * 22) * w.mem.x;
  },
  build(w) {
    w.terrain({ width: 240, columns: 70, sink: -0.3, height: 'float a=abs(p.x);return -.4+fbm(p*.035)*7.*smoothstep(10.,40.,a)+smoothstep(80.,200.,a)*60.;', surface: 'vec2 p=o.r.xz;o.alb=vec3(.90,.94,1.)*(.86+.16*fbm(p*.2));o.rough=.9;o.emi=vec3(.7,.9,1.)*step(.99,h21(floor(p*5.)))*(.5+.5*sin(uTime*4.+p.x*3.))*.8;' });
    // Toy town
    w.props({
      count: 84, loop: 480,
      geo: (k) => { k.box(5, 5, 5, { p: [0, 2.5, 0], c: 0xffffff, m: M.gloss }); k.ext([[-3.4, 0], [3.4, 0], [0, 4]], 5.8, 0.1, { p: [0, 5, 0], c: 0xf6fbff, m: M.satin }); for (const x of [-1.3, 1.3]) for (const y of [1.5, 3.6]) k.box(1.1, 1.2, 0.1, { p: [x, y, 2.52], c: 0xffd07a, m: M.glow(1.8) }); k.box(0.8, 2.4, 0.8, { p: [1.6, 7.6, 0], c: 0xb0423a, m: M.gloss }); k.box(1.2, 2, 0.12, { p: [0, 0.9, 2.54], c: 0x2a7a4a, m: M.gloss }); k.capsule(0.28, 5, { p: [0, 5.05, 2.7], r: [0, 0, Math.PI / 2], c: 0xf6fbff, m: M.satin }, 4, 8); },
      place: (_i, r) => { const side = r.sign(); return { s: r.range(0, 480), x: side * (15 + Math.pow(r.next(), 1.4) * 60), y: -0.5, k: r.range(0.8, 1.7), yaw: (side > 0 ? -1 : 1) * (Math.PI / 2 + r.range(-0.6, 0.6)) }; },
      vert: 'float hop=uMem.x*max(0.,sin(uTime*11.+sd.x*20.));p.y*=1.+.18*hop;a.z+=hop*1.6;p.x+=uMem.y*p.y*.10;',
      frag: 'if(o.alb.b>.99&&o.l.y<5.){vec3 c=o.sd.x<.25?vec3(.80,.16,.14):o.sd.x<.5?vec3(.96,.72,.24):o.sd.x<.75?vec3(.16,.45,.62):vec3(.30,.56,.34);o.alb=c;}',
    });
    w.props({
      count: 120, loop: 460,
      geo: (k) => { k.cyl(0.3, 0.4, 1.4, { p: [0, 0.6, 0], c: 0x7a4a24, m: M.gloss }, 8); for (let i = 0; i < 4; i++) { k.cone(2.3 - i * 0.48, 2.2, { p: [0, 2 + i * 1.3, 0], c: 0x1a7a48, m: M.satin }, 14); k.cone(1.5 - i * 0.32, 0.9, { p: [0, 2.68 + i * 1.3, 0], c: 0xf6fbff, m: M.satin }, 14); } k.ball(0.32, { p: [0, 7.3, 0], c: 0xffd23b, m: M.glow(3) }, 10, 8); },
      place: (_i, r) => ({ s: r.range(0, 460), x: r.sign() * r.range(10.5, 60), y: -0.5, k: r.range(0.6, 1.8) }),
      vert: 'p.x+=uMem.y*p.y*.22;a.z+=uMem.x*max(0.,sin(uTime*13.+sd.x*20.))*.9;',
    });
    // Flakes with six arms, and glitter
    w.weather({ count: 1100, size: 0.17, box: [54, 30, 70], vel: [0.4, -2.2, 0], color: 0xffffff, power: 1, vert: 'float k=uMem.x;p.x+=sin(uTime*(1.+6.*k)+r.y*40.)*(.8+7.*k);p.y+=cos(uTime*(1.+5.*k)+r.x*40.)*(.4+7.*k);p.z+=sin(uTime*4.*k+r.z*40.)*5.*k;', frag: 'if(r.x>.75){float g=step(.6,fract(uTime*2.+r.y*9.));float a=smoothstep(.5,.1,length(q));return vec4(pal(r.y)*a*g*2.,a*.3);}float an=atan(q.y,q.x)+r.w*6.+uTime*(r.y-.5)*2.;float l=length(q);float arm=pow(abs(cos(an*3.)),14.);float a=smoothstep(.95,.2,l)*max(arm,smoothstep(.35,.1,l));return vec4(vec3(.95,.98,1.)*a*.95,a*.9);' });
    w.skin('block', { geo: (k) => { k.ball(0.95, { p: [0, 0.8, 0], c: 0xf6fbff, m: M.satin }, 20, 14); k.ball(0.62, { p: [0, 2.0, 0], c: 0xf6fbff, m: M.satin }, 18, 12); k.cone(0.12, 0.7, { p: [0, 2.0, 0.85], r: [Math.PI / 2, 0, 0], c: 0xff8a1f, m: M.satin }, 8); for (const s of [-1, 1]) k.ball(0.09, { p: [s * 0.22, 2.2, 0.55], c: 0x111111, m: M.gloss }, 8, 6); k.torus(0.6, 0.15, { p: [0, 1.5, 0], r: [Math.PI / 2, 0, 0], c: 0xe01f30, m: M.glow(0.9) }, 8, 22); k.cyl(0.42, 0.42, 0.6, { p: [0, 2.8, 0], c: 0x16181f, m: M.gloss }, 18); k.cyl(0.68, 0.68, 0.07, { p: [0, 2.52, 0], c: 0x16181f, m: M.gloss }, 18); }, vert: 'p.xy=rot(sin(uTime*3.+b.y*9.)*.08+uMem.y*.3)*p.xy;p.y+=uMem.x*max(0.,sin(uTime*12.+b.y*9.));' });
    w.skin('tower', { geo: (k) => { k.tube([[0, 0, 0], [0, 5.6, 0], [0.3, 6.8, 0], [1.1, 7.3, 0], [1.8, 6.7, 0], [1.9, 5.8, 0]], 0.42, { c: 0xffffff, m: M.gloss }, 60, 14); }, frag: 'float s=step(.5,fract(o.l.y*.55+atan(o.l.z,o.l.x)*.159));o.alb=mix(vec3(1.),vec3(.88,.06,.12),s);o.emi=vec3(.88,.06,.12)*s*.25;' });
    w.skin('bar', { geo: (k, hw) => { k.capsule(0.4, hw * 2 - 0.8, { p: [0, 0.5, 0], r: [0, 0, Math.PI / 2], c: 0xffffff, m: M.gloss }, 6, 16); }, frag: 'float s=step(.5,fract(o.l.x*.6+atan(o.l.z,o.l.y-.5)*.159));o.alb=mix(vec3(1.),vec3(.88,.06,.12),s);o.emi=vec3(.88,.06,.12)*s*.3;' });
    w.skin('mover', { geo: (k) => { k.cyl(0.55, 0.7, 1.5, { p: [0, 0.95, 0], c: 0xe01f30, m: M.gloss }, 18); k.ball(0.5, { p: [0, 2.05, 0], c: 0xf2c8a0, m: M.gloss }, 16, 12); k.cyl(0.42, 0.5, 0.9, { p: [0, 2.75, 0], c: 0x16181f, m: M.matte }, 18); for (const s of [-1, 1]) { k.capsule(0.15, 0.8, { p: [s * 0.72, 1.1, 0], c: 0xe01f30, m: M.gloss }, 4, 8); k.ball(0.07, { p: [s * 0.17, 2.12, 0.46], c: 0x111111 }, 6, 5); k.ball(0.11, { p: [s * 0.26, 1.96, 0.42], c: 0xff8a8a }, 8, 6); k.box(0.3, 0.3, 0.5, { p: [s * 0.25, 0.15, 0.1], c: 0x16181f, m: M.gloss }); } for (let i = 0; i < 3; i++) k.ball(0.09, { p: [0, 0.7 + i * 0.35, 0.62], c: 0xffd23b, m: M.glow(1.6) }, 8, 6); }, vert: 'float t=uTime*8.;p.xy=rot(sin(t)*.12)*p.xy;p.y+=abs(sin(t))*.12;' });
  },
});
