import { M } from '../render/kit';
import { defineFlip } from './types';

/** Where every dream starts: a highway over your own unmade bed. Stays in memory, so a restart is instant. */
export default defineFlip({
  id: 'home',
  name: 'Falling Asleep',
  tagline: 'the bed is larger than you remember',
  twist: 'The one place that never changes. Enjoy it while it lasts.',
  kind: 'home',
  order: 0,
  car: 'dreamer',
  palette: {
    sunDir: [0.34, 0.2, -1], sun: 0xffb27a, sunPower: 1.5, ambient: 1.15, fog: 0x3a1c5e, fogTint: 0.15, fogFar: 330, hazard: 0xff2456, edge: 0xffa24a, accent: 0x5ad7ff, road: 0x14131f,
  },
  look: { shadows: 0x5a4cff, highlights: 0xffb083, tint: 0.32, rays: 0.75 },
  skyLib: `float moon(vec3 d){return dot(normalize(d),uSunDir);}`,
  sky: `
    float y=d.y;vec3 c=mix(vec3(.95,.16,.22),vec3(.30,.05,.38),smoothstep(-.02,.16,y));
    c=mix(c,vec3(.035,.022,.13),smoothstep(.08,.55,y));c=mix(c,vec3(.006,.006,.035),smoothstep(.4,1.,y));
    float m=dot(d,uSunDir);c+=vec3(1.,.42,.2)*(pow(max(m,0.),9.)*.32+pow(max(m,0.),60.)*.45);
    // A moon with a sleeping face
    float r=acos(clamp(m,-1.,1.));float R=.17;
    if(r<R*1.05){vec3 u=normalize(cross(vec3(0,1,0),uSunDir)),v=cross(uSunDir,u);vec2 q=vec2(dot(d,u),dot(d,v))/R;
      float cr=fbm(q*2.6+3.)*.6+.4*smoothstep(.5,.2,voro(q*2.4).x);float disc=smoothstep(1.,.97,length(q));
      vec3 mc=mix(vec3(1.5,1.02,.72),vec3(1.,.55,.42),cr*.8);
      float br=.5+.5*sin(uTime*.5);
      for(int i=-1;i<=1;i+=2){vec2 e=q-vec2(float(i)*.36,.14);e.y+=e.x*e.x*1.3;mc*=1.-.75*smoothstep(.045,.02,abs(e.y))*step(abs(e.x),.2);}
      vec2 mo=q-vec2(0.,-.36);mc*=1.-.7*smoothstep(.03,.01,abs(length(mo*vec2(1.,1.1))-(.07+.035*br)));
      c=mix(c,mc*1.05,disc);}
    float st=stars(d,90.,.05)+stars(d.zxy,170.,.04)*.6;c+=st*smoothstep(.05,.4,y)*vec3(.9,.95,1.3)*(1.4+.5*sin(uTime*3.+d.x*90.));
    float a=atan(d.x,-d.z);if(y>-.02&&y<.42){float cu=fbm(vec2(a*2.2+uTime*.012,y*9.));float cl=smoothstep(.52,.8,cu)*smoothstep(-.02,.1,y)*smoothstep(.42,.12,y);
    c=mix(c,mix(vec3(.5,.08,.24),vec3(1.5,.55,.3),smoothstep(.62,.85,cu)),cl*.62);}
    if(y>.20&&y<.70){float au=smoothstep(.12,.0,abs(y-.42-.09*sin(a*3.+uTime*.12)-.05*vn(vec2(a*7.,uTime*.2))));au*=.4+.6*vn(vec2(a*26.,uTime*.35));
    c+=mix(vec3(.05,.9,.6),vec3(.5,.2,1.),smoothstep(.35,.6,y))*au*.34*(1.+.5*uBeat.x);}
    return c;`,
  road: {
    halfWidth: 9, edge: 'rail', thickness: 0.8,
    shape: { yaw: 0.75, yawLen: 620, pitch: 0.13, pitchLen: 420, bank: 1.1 },
    surface: `
      vec2 p=o.r.xz;float g=vn(p*vec2(9.,9.))*.5+vn(p*vec2(31.,23.))*.5;
      float wet=smoothstep(.42,.66,fbm(p*vec2(.16,.07)));
      o.alb=uRoadCol*(.75+.7*g);o.rough=mix(.42+.2*g,.07,wet);
      o.n=normalize(vec3((g-.5)*.16*(1.-wet)+wet*.02*sin(p.y*3.+uTime*4.),1.,(vn(p*17.+9.)-.5)*.16*(1.-wet)));
      float d1=abs(abs(p.x)-3.);float dash=smoothstep(.02,.0,abs(fract(p.y/12.)-.5)-.2);
      float m=smoothstep(.12,.07,d1)*dash;o.alb=mix(o.alb,vec3(.9),m);o.emi+=vec3(1.,.86,.66)*m*(.55+.6*uBeat.x);
      // Your pulse runs down the middle
      float hb=p.y*.12-uTime*2.2;float w=exp(-pow((fract(hb*.25)-.5)*14.,2.));float y=p.x-w*sin((fract(hb*.25)-.5)*44.)*1.6;
      o.emi+=vec3(1.,.12,.2)*smoothstep(.09,.0,abs(y))*.7*(.35+w);`,
  },
  music: { bpm: 104, root: 45, scale: 'dorian', pad: 'choir', bass: 'sub', lead: 'glass', arp: 'pluck', drums: 'half', density: 0.4, reverb: 0.5, chords: [0, 5, 3, 4] },
  spawn: { weights: { single: 1.6, pair: 0.8, ramp: 2, motes: 3.4, pads: 1.2 }, spacing: 1.7 },
  captions: ['You are asleep. This is allowed.', 'The road was here before you closed your eyes.', 'Do not read the signs. They are reading you.'],
  build(w) {
    w.terrain({
      width: 460, columns: 96,
      lib: `float quilt(vec2 p){vec2 q=fract(p/22.)-.5;float seam=min(.5-abs(q.x),.5-abs(q.y));return 1.-exp(-seam*9.);}`,
      height: `float a=abs(p.x);float h=fbm(p*vec2(.011,.0085)+4.)*46.-12.;h*=smoothstep(8.,150.,a);h+=smoothstep(120.,420.,a)*38.*vn(p*.006);
        return h+quilt(p)*3.1*smoothstep(6.,26.,a)-1.6;`,
      surface: `
        vec2 p=o.r.xz;vec2 id=floor(p/22.);vec2 q=fract(p/22.)-.5;float h=h21(id),h2=h21(id+31.);
        vec3 a=pal(h*.32+.78)*.55+.12,b=pal(h*.32+.9+h2*.2)*.32;
        vec2 u=q*22.;float pt;if(h2<.25)pt=step(.5,fract(u.x*.32));else if(h2<.5)pt=step(.5,fract((u.x+u.y)*.24));else if(h2<.75)pt=smoothstep(.55,.45,length(fract(u*.24)-.5)*2.);else pt=step(.5,fract(floor(u.x*.24)*.5+floor(u.y*.24)*.5));
        o.alb=mix(a,b,pt)*.8;float seam=min(.5-abs(q.x),.5-abs(q.y))*22.;
        o.alb*=.35+.65*smoothstep(0.,1.4,seam);
        float along=abs(q.x)>abs(q.y)?p.y:p.x;o.emi+=vec3(1.,.62,.3)*smoothstep(.12,.04,abs(seam-.9))*step(.42,fract(along*.7))*.5;
        o.rough=.9;o.emi+=o.alb*pow(1.-max(dot(o.n,o.v),0.),3.)*.5;`,
    });
    // Bowing street lamps
    w.props({
      count: 26, loop: 676, fixed: true,
      geo: (k) => {
        k.tube([[0, 0, 0], [0, 6, 0], [0.4, 10, 0], [2.4, 12.4, 0], [5, 11.6, 0], [5.6, 10.6, 0]], 0.17, { c: 0x1a1830, m: M.gloss }, 26, 8);
        k.cyl(0.5, 0.65, 0.5, { p: [0, 0.2, 0], c: 0x1a1830, m: M.gloss });
        k.dome(0.95, { p: [5.65, 9.9, 0], c: 0x1a1830, m: M.gloss });
        k.ball(0.55, { p: [5.65, 9.8, 0], c: 0xffc27a, m: M.glow(7) });
        k.cone(3.6, 9.6, { p: [5.65, 4.9, 0], c: 0xffa95c, m: M.glow(0.0) }, 24, 1);
      },
      place: (i) => ({ s: i * 26, x: i % 2 ? 10.6 : -10.6, y: -0.3, yaw: i % 2 ? Math.PI : 0 }),
      vert: 'float bow=sin(uTime*.6+a.x*.05)*.05;p.x+=bow*p.y*p.y*.06;if(aMat.z<.5&&position.y<9.7&&position.x>1.9)p*=0.;',
    });
    // Light cones, separately so they can add
    w.props({
      count: 26, loop: 676, fixed: true, blend: 'add',
      geo: (k) => k.cyl(0.7, 4.2, 9.8, { p: [5.65, 4.9, 0] }, 24, 1, true),
      place: (i) => ({ s: i * 26, x: i % 2 ? 10.6 : -10.6, y: -0.3, yaw: i % 2 ? Math.PI : 0 }),
      frag: 'float nv=abs(dot(o.n,o.v));o.alb=vec3(0.);o.metal=0.;o.rough=1.;o.emi=vec3(1.,.62,.28)*pow(nv,2.)*.34*smoothstep(0.,10.,o.l.y);o.alpha=1.;',
    });
    // Pillow mountains
    w.props({
      count: 26, loop: 900,
      geo: (k) => k.loft([{ z: 10, w: 9, y0: 2, y1: 4, n: 3 }, { z: 6, w: 13, y0: 0, y1: 9, n: 2.6 }, { z: -6, w: 13, y0: 0, y1: 9, n: 2.6 }, { z: -10, w: 9, y0: 2, y1: 4, n: 3 }], { c: 0xf6e9ff, m: M.matte }, 28, 5),
      place: (_i, r) => ({ s: r.range(0, 900), x: r.sign() * r.range(60, 260), y: r.range(4, 26), k: r.range(1.4, 4.2), yaw: r.range(0, 6.28) }),
      vert: 'float t=a.x*.02;float c0=cos(sd.y*.9),s0=sin(sd.y*.9);p.xy=mat2(c0,s0,-s0,c0)*p.xy;p.y+=sin(uTime*.5+sd.x*6.)*.6;',
      frag: 'float st=smoothstep(.5,.0,abs(o.l.y-4.5));o.alb=mix(vec3(.62,.5,.75),vec3(.9,.45,.5),o.sd.x);o.alb*=1.-.35*st;o.alb*=.8+.2*step(.5,fract(o.l.x*.35));o.rough=.95;',
    });
    // Sheep-shaped clouds of thought
    w.weather({ count: 260, size: 0.13, box: [90, 40, 120], vel: [1.2, 0.5, 0.8], color: 0xffd9a0, power: 2.4, vert: 'size*=.6+.4*sin(uTime*2.+r.x*40.);' });
    w.skin('block', {
      // Alarm clocks, face down
      geo: (k) => {
        k.cyl(1.25, 1.25, 0.9, { p: [0, 1.35, 0], r: [Math.PI / 2, 0, 0], c: 0x2a0f22, m: M.gloss }, 28);
        k.torus(1.25, 0.13, { p: [0, 1.35, 0.45], c: 0xffc27a, m: M.gold }, 8, 32);
        k.disc(1.12, { p: [0, 1.35, 0.5], c: 0xfff0dc, m: M.glow(0.55) }, 32);
        k.box(0.1, 0.8, 0.06, { p: [0, 1.7, 0.56], c: 0x2a0f22 });
        k.box(0.6, 0.1, 0.06, { p: [0.26, 1.35, 0.56], c: 0xff2456, m: M.glow(1.5) });
        for (const s of [-1, 1]) {
          k.dome(0.52, { p: [s * 0.72, 2.45, 0], r: [0, 0, -s * 0.6], c: 0xffc27a, m: M.gold });
          k.cyl(0.09, 0.13, 0.5, { p: [s * 0.7, 0.25, 0], r: [0, 0, s * 0.4], c: 0xffc27a, m: M.gold });
        }
      },
      vert: 'float t=uTime*30.+b.y*9.;p.x+=sin(t)*.035*(1.-uCalm);p.xy=rot(sin(t*.5)*.03)*p.xy;',
    });
    w.skin('tower', {
      geo: (k) => {
        k.lathe([[0.9, 0], [0.95, 0.25], [0.35, 0.6], [0.3, 1.2], [0.42, 1.5], [0.24, 1.9], [0.24, 5.4], [0.45, 5.7], [0.2, 6]], { c: 0x3a1030, m: M.gloss }, 22);
        k.cyl(0.75, 1.5, 2, { p: [0, 7, 0], c: 0xffb070, m: M.glow(1.2) }, 26, 1, true);
        k.torus(1.5, 0.06, { p: [0, 6, 0], r: [Math.PI / 2, 0, 0], c: 0xff2456, m: M.glow(2) }, 6, 30);
      },
    });
    w.skin('bar', {
      geo: (k, hw) => {
        k.capsule(0.34, hw * 2 - 0.8, { p: [0, 0.55, 0], r: [0, 0, Math.PI / 2], c: 0xf4e2ff, m: M.matte }, 6, 16);
        for (let x = -hw + 0.8; x < hw; x += 1.3) k.torus(0.36, 0.06, { p: [x, 0.55, 0], r: [0, Math.PI / 2, 0], c: 0xff2456, m: M.glow(1.4) }, 6, 18);
      },
    });
  },
});
