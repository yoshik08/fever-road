import { M } from '../render/kit';
import { defineFlip } from './types';

export default defineFlip({
  id: 'fungus',
  name: 'Spore Cathedral',
  tagline: 'breathe out only',
  twist: 'Mushrooms are trampolines, one after another. A clean chain of bounces never touches the moss.',
  order: 19,
  car: 'nautilus',
  palette: { sunDir: [-0.3, 0.6, -0.7], sun: 0x7affd0, sunPower: 0.8, ambient: 1.1, fog: 0x04261f, fogTint: 0.45, fogFar: 210, hazard: 0xff3a6a, edge: 0x7dffb0, accent: 0xffb23a, road: 0x0a1a14 },
  look: { shadows: 0x0a5a5a, highlights: 0xffe6a0, tint: 0.3, bloom: 0.9, saturation: 1.15, rays: 0.5, vignette: 0.55 },
  sky: `float y=d.y,a=atan(d.x,-d.z);vec3 c=mix(vec3(.02,.17,.14),vec3(.004,.02,.035),smoothstep(-.05,.6,y));
    // Gills of a cap that covers the world
    vec2 q=d.xz/(max(y,.02)+.06);float r=length(q);float g=pow(.5+.5*sin(atan(q.y,q.x)*70.+sin(r*3.)*1.5),2.);c+=vec3(.03,.20,.16)*g*smoothstep(.10,.6,y)*smoothstep(9.,.4,r);c+=vec3(.9,.5,.12)*exp(-r*1.8)*smoothstep(.2,.8,y);
    c+=stars(d,46.,.06)*mix(vec3(.2,1.4,.9),vec3(1.6,.8,.2),h21(floor(d.xy*20.)))*(1.+sin(uTime*2.+d.x*60.));return c;`,
  road: {
    halfWidth: 8, edge: 'soft',
    shape: { yaw: 0.95, yawLen: 420, pitch: 0.26, pitchLen: 300, bank: 0.9 },
    surface: `vec2 p=o.r.xz;float n=fbm(p*.8);vec3 v=voro(p*.9);o.alb=mix(vec3(.02,.07,.05),vec3(.08,.20,.10),n);o.rough=.8;float my=smoothstep(.05,.0,abs(fbm(p*vec2(.35,.16)+3.)-.5))+smoothstep(.03,.0,abs(fbm(p*vec2(.7,.3)+9.)-.5))*.6;float run=.35+1.2*smoothstep(.75,1.,sin(p.y*.09-uTime*3.+n*4.));o.emi=mix(vec3(.05,.9,.55),vec3(1.,.55,.10),smoothstep(.4,.7,n))*my*run*.75;o.n=normalize(vec3((n-.5)*.6,1.,(v.x-.5)*.3));`,
  },
  physics: { gravity: 36, bounce: 0.18 },
  music: { bpm: 98, root: 49, scale: 'whole', pad: 'glass', bass: 'sub', lead: 'bell', arp: 'glass', drums: 'trap', density: 0.55, reverb: 0.75, chords: [0, 2, 1, 3] },
  spawn: { weights: { trampolines: 6, single: 2, pair: 2, slalom: 2, movers: 1, motes: 1.5, gate: 1.4 } },
  captions: ['The forest floor has noticed you.', 'It is all one mushroom. It has always been one mushroom.', 'Do not lick anything that glows. Anything else, use judgement.'],
  build(w) {
    w.terrain({
      width: 260, columns: 80, sink: -0.3,
      height: 'float a=abs(p.x);return fbm(p*.04)*10.*smoothstep(8.,50.,a)-2.+smoothstep(60.,240.,a)*40.*fbm(p*.012);',
      surface: 'vec2 p=o.r.xz;float n=fbm(p*.5);o.alb=mix(vec3(.01,.05,.04),vec3(.07,.20,.09),n);o.rough=.95;float my=smoothstep(.035,.0,abs(fbm(p*.13)-.5));o.emi=vec3(.05,.8,.5)*my*.5*(.4+.6*sin(uTime*2.+p.y*.05));vec2 id=floor(p*.6);vec2 f=fract(p*.6)-.5;o.emi+=pal(h21(id)*.3+.35)*smoothstep(.16,.02,length(f))*step(.86,h21(id+4.))*1.2;',
    });
    const shroom = (k: import('../render/kit').Kit): void => {
      k.lathe([[1.9, -1], [1.2, 0.6], [0.85, 3], [0.8, 8], [1.15, 11.5]], { c: 0xe8f0d8, m: [0, 0.5, 0.05, 0] }, 20);
      k.lathe([[0.001, 15.6], [2.4, 15.3], [5, 13.8], [6.4, 11.6], [6.5, 10.7], [6.1, 10.5]], { c: 0xffffff, m: [0, 0.22, 0, 0.12] }, 36);
      k.lathe([[6.1, 10.5], [3.6, 11.2], [1.1, 11.6]], { c: 0xffffff, m: M.glow(1) }, 36);
      k.torus(1.6, 0.22, { p: [0, 8.2, 0], r: [Math.PI / 2, 0, 0], c: 0xe8f0d8, m: M.matte }, 8, 22);
    };
    w.props({
      count: 120, loop: 520, double: true, geo: shroom,
      place: (_i, r) => ({ s: r.range(0, 520), x: r.sign() * (15 + Math.pow(r.next(), 1.6) * 90), y: -1.5, k: 0.35 + Math.pow(r.next(), 2.2) * 3, yaw: r.range(0, 6) }),
      vert: 'float b=sin(uTime*1.2+sd.x*9.);p.x+=p.y*p.y*(sd.y-.5)*.03;p.y*=1.+.02*b;if(position.y>10.)p.xz*=1.+.03*b+.04*uBeat.x;',
      frag: 'vec3 hue=o.sd.x<.4?vec3(.95,.22,.10):o.sd.x<.65?vec3(.10,.50,.62):o.sd.x<.85?vec3(.98,.62,.12):vec3(.55,.18,.62);if(vM.z>.5){float g=.5+.5*sin(atan(o.l.z,o.l.x)*58.);o.alb=vec3(0.);o.emi=mix(vec3(.05,.95,.65),vec3(1.,.72,.2),step(.55,o.sd.y))*(.12+.75*g)*(.7+.5*uBeat.x);}else if(o.l.y>10.4){vec2 q=vec2(atan(o.l.z,o.l.x)*2.6,o.l.y*.75);vec3 v=voro(q+o.sd.xy*9.);float sp=smoothstep(.34,.28,v.x);o.alb=mix(hue,vec3(.98,.94,.82),sp);o.emi=o.alb*.12;}',
    });
    w.weather({ count: 800, size: 0.1, box: [70, 34, 90], vel: [0.5, 1.1, 0.3], color: 0x9dffcf, power: 2, vert: 'p.x+=sin(uTime*.8+r.y*40.)*1.4;size*=.5+.8*r.w;', frag: 'float a=exp(-dot(q,q)*7.);vec3 c=mix(uTint,vec3(2.2,1.1,.3),step(.62,r.x));return vec4(c*a*(.5+.5*sin(uTime*3.+r.y*60.)),0.);' });
    w.skin('bounce', {
      geo: (k) => { k.lathe([[0.7, 0], [0.5, 0.35], [0.6, 0.6]], { c: 0xe8f0d8, m: M.matte }, 16); k.lathe([[0.001, 1.25], [1.1, 1.12], [2.1, 0.75], [2.35, 0.45], [2.2, 0.38]], { c: 0xffb23a, m: [0, 0.2, 0.2, 0.1] }, 30); k.lathe([[2.2, 0.38], [0.6, 0.6]], { c: 0x7dffb0, m: M.glow(1.4) }, 30); }, double: true,
      vert: 'p.y*=1.+.1*sin(uTime*6.+b.y*9.);', frag: 'if(vM.z<1.&&o.l.y>.42){vec3 v=voro(vec2(atan(o.l.z,o.l.x)*2.2,length(o.l.xz)*1.6));float s=smoothstep(.32,.26,v.x);o.alb=mix(vec3(1.,.50,.08),vec3(1.,.95,.8),s);o.emi=o.alb*.35;}',
    });
    w.skin('block', { geo: (k) => { k.ball(1.15, { p: [0, 1.05, 0], c: 0x3a0a1e, m: M.gloss }, 20, 14); for (let i = 0; i < 16; i++) { const y = 0.95 - (i / 15) * 1.5; const a = i * 2.4; const q = Math.sqrt(Math.max(0, 1 - y * y)); k.capsule(0.13, 0.55, { p: [Math.cos(a) * q * 1.35, 1.05 + y * 1.3, Math.sin(a) * q * 1.35], r: [Math.acos(y) * Math.sin(a), 0, -Math.acos(y) * Math.cos(a)], c: 0xff3a6a, m: M.glow(1.1) }, 4, 7); } }, vert: 'p+=n*.07*sin(uTime*5.+b.y*9.);' });
    w.skin('tower', { geo: (k) => { k.lathe([[0.9, 0], [0.55, 1], [0.42, 5]], { c: 0xe8d0d8, m: M.matte }, 14); for (let i = 0; i < 5; i++) k.lathe([[0.001, 0.4], [0.9, 0.22], [1.15, 0]], { p: [0.4 * Math.cos(i * 2.2), 1.6 + i * 1.25, 0.4 * Math.sin(i * 2.2)], r: [0.2, i, 0.1], s: 1.1 - i * 0.12, c: 0xff3a6a, m: M.glow(0.8) }, 18); }, double: true });
  },
});
