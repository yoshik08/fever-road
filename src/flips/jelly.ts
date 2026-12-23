import { M } from '../render/kit';
import { defineFlip } from './types';

export default defineFlip({
  id: 'jelly',
  name: 'Medusa Drift',
  tagline: 'a ribbon, a galaxy, several opinions about gravity',
  twist: 'Weak gravity, no railings. Jellyfish on the road are trampolines; hold jump to drift.',
  order: 1,
  car: 'rocket',
  palette: { sunDir: [-0.5, 0.4, -0.8], sun: 0x9a7bff, sunPower: 1.3, ambient: 1.3, fog: 0x1a0a4a, fogFar: 420, hazard: 0xff3a2e, edge: 0x59ffe0, accent: 0xff6bf0, road: 0x120a30 },
  look: { shadows: 0x4038ff, highlights: 0xffc4f4, tint: 0.3, bloom: 0.75, rays: 0.3 },
  skyLib: `vec3 neb(vec3 d){float a=fbm(d*2.1+vec3(0.,uTime*.01,3.));float b=fbm(d*4.3+a*2.2);float c=fbm(d*3.+9.+b);
    vec3 col=mix(vec3(.02,.01,.07),vec3(.45,.05,.62),smoothstep(.38,.72,a));col=mix(col,vec3(.03,.55,.75),smoothstep(.45,.8,b)*.75);col+=vec3(1.,.35,.5)*pow(smoothstep(.5,.85,c),2.)*.8;return col*smoothstep(.2,.65,a);}`,
  sky: `vec3 c=neb(d)+vec3(.006,.004,.02);
    c+=stars(d,70.,.07)*vec3(1.,.9,1.2)*2.+stars(d.yzx,150.,.06)*vec3(.7,.9,1.3);
    // A spiral galaxy, tilted, slowly turning
    vec3 g=normalize(vec3(.42,.5,-.8));vec3 u=normalize(cross(vec3(0,1,0),g)),v=cross(g,u);vec2 q=vec2(dot(d,u),dot(d,v)*2.1);
    if(dot(d,g)>0.){float r=length(q),a=atan(q.y,q.x);float arm=pow(.5+.5*cos(2.*a-9.*log(r+.04)+uTime*.25),3.);
      float n=fbm(q*14.);c+=(mix(vec3(1.2,.8,.5),vec3(.5,.4,1.3),smoothstep(0.,.35,r))*arm*(.4+n)*exp(-r*5.5)*2.2+vec3(1.6,1.2,.9)*exp(-r*22.)*1.6);}
    return c;`,
  road: {
    halfWidth: 7.5, edge: 'void', thickness: 0.25,
    shape: { yaw: 0.9, yawLen: 520, pitch: 0.34, pitchLen: 380, bank: 1.7, features: { corkscrew: 1.1, loop: 0.7 } },
    surface: `vec2 p=o.r.xz;float n=fbm(vec2(p.x*.25+sin(p.y*.05)*2.,p.y*.05-uTime*.25));float n2=fbm(vec2(p.x*.8,p.y*.16+uTime*.5)+n*3.);
      o.alb=mix(vec3(.02,.01,.07),vec3(.12,.03,.3),n);o.rough=.07;o.irid=.55;o.metal=.35;
      o.emi=mix(vec3(.25,.02,.5),vec3(.0,.5,.55),n2)*pow(n,2.)*1.1;
      o.emi+=uEdge*smoothstep(.06,.0,abs(fract(p.x/2.5+.5*sin(p.y*.02))-.5)-.46)*.0;
      float st=smoothstep(.985,1.,h21(floor(p*vec2(3.,3.))));o.emi+=st*vec3(1.6,1.4,2.);
      o.n=normalize(vec3((n2-.5)*.25,1.,(n-.5)*.25));o.edge=1.4;`,
  },
  physics: { gravity: 21, jump: 13.5, glide: 0.35, grip: 6.5, air: 0.85 },
  music: { bpm: 92, root: 50, scale: 'lydian', pad: 'glass', bass: 'sub', lead: 'bell', arp: 'glass', drums: 'half', density: 0.5, reverb: 0.75, chords: [0, 1, 4, 2] },
  spawn: { weights: { single: 2, pair: 2, trampolines: 4, slalom: 1.5, ramp: 1.5, motes: 2, gate: 1.5, gap: 1.2 }, spacing: 1.15 },
  captions: ['They have no brains. They seem happy.', 'Somewhere below: also up.'],
  build(w) {
    const bell = (k: import('../render/kit').Kit): void => {
      k.lathe([[0.001, 2.1], [0.7, 1.95], [1.35, 1.5], [1.7, 0.8], [1.78, 0.2], [1.6, -0.12], [1.35, 0.1], [0.9, 0.35], [0.001, 0.5]], { m: [0.2, 0.1, 0.35, 1] }, 28);
    };
    const swim = 'float t=uTime*1.6+sd.x*20.;float pu=.5+.5*sin(t);u.x=pu;if(p.y<.3)p.xz*=1.+pu*.28;else p.y*=1.-pu*.12;';
    // Bells: glossy shells lit from inside
    w.props({
      count: 70, loop: 700, seed: 'bells', geo: (k) => { bell(k); k.ball(0.55, { p: [0, 0.75, 0], s: [1, 0.8, 1], m: M.glow(2) }); },
      place: (_i, r) => ({ s: r.range(0, 700), x: r.sign() * r.range(16, 150), y: r.range(-60, 70), k: r.range(1.6, 7.5), yaw: r.range(0, 6) }),
      vert: `${swim}a.z+=sin(uTime*.4+sd.y*9.)*6.+pu*1.5;`,
      frag: 'vec3 c=pal(o.sd.y*.45+.55);float rim=pow(1.-abs(dot(o.n,o.v)),1.8);o.alb=c*.35;o.emi=c*(rim*1.5+.12+.35*o.u.x*step(1.,vM.z));if(vM.z>1.)o.emi+=c*(1.+1.6*uBeat.x);o.fog=.8;',
    });
    // Tentacles, additive ribbons
    w.props({
      count: 70, loop: 700, seed: 'bells', blend: 'add',
      geo: (k) => { for (let i = 0; i < 9; i++) { const a = (i / 9) * 6.283; k.plane(0.16, 7.5, { p: [Math.cos(a) * 1.15, -3.7, Math.sin(a) * 1.15], r: [0, -a, 0] }, 1, 14); } },
      place: (_i, r) => ({ s: r.range(0, 700), x: r.sign() * r.range(16, 150), y: r.range(-60, 70), k: r.range(1.6, 7.5), yaw: r.range(0, 6) }),
      vert: `${swim}float h=-min(p.y,0.);p.x+=sin(h*.9-uTime*2.4+p.z*2.)*h*.13;p.z+=cos(h*.8-uTime*2.1+p.x)*h*.12;u.y=h;a.z+=sin(uTime*.4+sd.y*9.)*6.+pu*1.5;`,
      frag: 'vec3 c=pal(o.sd.y*.45+.55);o.alb=vec3(0.);o.metal=0.;o.rough=1.;o.emi=c*exp(-o.u.y*.28)*(.55+.8*smoothstep(.8,1.,sin(o.u.y*1.4-uTime*5.)));',
    });
    // Asteroid crumbs
    w.props({
      count: 90, loop: 520, flat: true, geo: (k) => k.poly('ico', 1, { c: 0x3a2a66, m: [0.4, 0.4, 0, 0.4] }, 1),
      place: (_i, r) => ({ s: r.range(0, 520), x: r.sign() * r.range(12, 90), y: r.range(-26, 26), k: r.range(0.3, 2.4), yaw: r.range(0, 6) }),
      vert: 'p*=1.+.35*(vn(position*2.3+sd.x*9.)-.5);p.xy=rot(uTime*.4*(sd.y-.5))*p.xy;',
    });
    w.weather({ count: 700, size: 0.16, box: [120, 80, 140], vel: [0, 0.4, 0], color: 0xbfa8ff, power: 2, frag: 'float a=exp(-dot(q,q)*9.);vec3 c=mix(uTint,vec3(.2,1.6,1.7),step(.6,r.w));return vec4(c*a,0.);' });
    w.skin('bounce', {
      geo: (k) => k.at([0, 0.1, 0], [0, 0, 0], 1.15, bell),
      vert: 'float pu=.5+.5*sin(uTime*5.+b.y*9.);p.y*=.62+.12*pu;p.xz*=1.1-.08*pu;u.x=pu;',
      frag: 'float rim=pow(1.-abs(dot(o.n,o.v)),1.5);o.alb=uAcc*.4;o.emi=uAcc*(rim*2.+.35)+uEdge*smoothstep(.1,.0,abs(fract(length(o.l.xz)*1.4-uTime*1.4)-.5)-.1)*.8;',
    });
    w.skin('block', {
      flat: true,
      geo: (k) => { k.poly('ico', 1.35, { p: [0, 1.25, 0], c: 0x2a1238, m: M.oil }); for (let i = 0; i < 12; i++) { const a = i * 2.4; const y = 1 - (i / 11) * 2; const q = Math.sqrt(1 - y * y); k.cone(0.2, 1.1, { p: [Math.cos(a) * q * 1.5, 1.25 + y * 1.5, Math.sin(a) * q * 1.5], r: [Math.acos(y) * Math.sin(a), 0, -Math.acos(y) * Math.cos(a)], c: 0xff3a2e, m: M.glow(0.9) }, 6); } },
      vert: 'p.y-=1.25;p.xy=rot(uTime*1.2+b.y*6.)*p.xy;p.y+=1.25;',
    });
    w.skin('tower', {
      geo: (k) => k.lathe([[0.001, 8], [0.4, 6.4], [0.95, 3], [0.7, 1], [0.9, 0]], { c: 0x2a1238, m: M.oil }, 7),
      vert: 'p.xz=rot(p.y*.5+uTime)*p.xz;', flat: true,
    });
  },
});
