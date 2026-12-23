import { M } from '../render/kit';
import { defineFlip } from './types';

export default defineFlip({
  id: 'pinball',
  name: 'Tilt',
  tagline: 'insert coin to continue being',
  twist: 'Nothing hurts here. Everything flings. Bounce off as much as you can.',
  order: 17,
  car: 'ball',
  bumpers: true,
  palette: { sunDir: [0.3, 0.7, -0.6], sun: 0xfff2d0, sunPower: 1.2, ambient: 0.9, fog: 0x0a1440, fogTint: 0.4, fogFar: 280, hazard: 0xff2f3e, edge: 0xffe23b, accent: 0x2fd6ff, road: 0x0c2a7a },
  look: { shadows: 0x2a3aff, highlights: 0xffe8a0, tint: 0.22, bloom: 0.8, saturation: 1.3, aberration: 1.6, rays: 0.2 },
  sky: `float y=d.y,a=atan(d.x,-d.z);vec3 c=mix(vec3(.10,.05,.30),vec3(.01,.01,.06),smoothstep(0.,.8,y));
    // Backglass: rays, bulbs, a very large score
    float ray=step(.5,fract(a*3.8197+uTime*.05));c+=mix(vec3(.50,.04,.10),vec3(.55,.32,.02),ray)*smoothstep(.75,.05,y)*smoothstep(-.02,.03,y)*.8;
    vec2 q=vec2((a+1.2)*7.,(y-.36)*7.);if(abs(a)<.85&&q.y>0.&&q.y<2.){float i=floor(q.x);float v=floor(mod(uTime*3.*pow(2.,7.-mod(i,12.)*.6),10.));vec2 g=vec2(fract(q.x)-.5,q.y*.5-.5);float s=0.;
      float A=v==1.||v==4.?0.:1.,B=v==5.||v==6.?0.:1.,C=v==2.?0.:1.,D=v==1.||v==4.||v==7.?0.:1.,E=v==0.||v==2.||v==6.||v==8.?1.:0.,F=v==1.||v==2.||v==3.||v==7.?0.:1.,G=v==0.||v==1.||v==7.?0.:1.;
      s=max(s,A*smoothstep(.02,.0,box2(g-vec2(0.,.36),vec2(.2,.035))));s=max(s,G*smoothstep(.02,.0,box2(g,vec2(.2,.035))));s=max(s,D*smoothstep(.02,.0,box2(g+vec2(0.,.36),vec2(.2,.035))));
      s=max(s,B*smoothstep(.02,.0,box2(g-vec2(.25,.18),vec2(.045,.13))));s=max(s,C*smoothstep(.02,.0,box2(g-vec2(.25,-.18),vec2(.045,.13))));s=max(s,F*smoothstep(.02,.0,box2(g-vec2(-.25,.18),vec2(.045,.13))));s=max(s,E*smoothstep(.02,.0,box2(g-vec2(-.25,-.18),vec2(.045,.13))));
      c=mix(c*.12,vec3(2.4,.55,.08),s);}
    vec2 b=vec2(a*14.,0.);float bl=smoothstep(.30,.1,length(vec2(fract(b.x)-.5,(y-.06)*9.)));c+=vec3(1.6,1.2,.5)*bl*(.35+.65*step(.5,fract(floor(b.x)*.5+uTime*mix(1.5,.3,uCalm))));return c;`,
  road: {
    halfWidth: 10, edge: 'rail', thickness: 1.4,
    shape: { yaw: 0.7, yawLen: 420, pitch: 0.18, pitchLen: 380, bank: 0.9, slope: 0.1 },
    surface: `vec2 p=o.r.xz;float k=floor(p.y/70.);vec2 q=vec2(p.x,mod(p.y,70.)-35.);o.alb=mix(uRoadCol,vec3(.02,.06,.24),smoothstep(6.,10.,abs(p.x)));o.rough=.06;
      // Inserts light up in chase patterns
      float st=1e3;float an=atan(q.x,q.y);float r=length(q);float star=r-(6.4+2.2*cos(an*5.));float ring=abs(r-9.6)-.18;o.alb=mix(o.alb,vec3(.95,.70,.05),smoothstep(.1,.0,star));o.alb=mix(o.alb,vec3(.85,.08,.12),smoothstep(.1,.0,star+1.));o.alb=mix(o.alb,vec3(.95),smoothstep(.06,.0,ring));
      vec2 g=vec2(abs(p.x)-7.4,mod(p.y,5.)-2.5);float ar=max(abs(g.x)*1.4+g.y,-g.y)-.9;float on=step(.55,fract(p.y/20.-uTime*1.8));vec3 lc=mod(k,2.)<.5?vec3(1.,.75,.05):vec3(.1,.9,1.);o.alb=mix(o.alb,lc*.4,smoothstep(.06,.0,ar));o.emi+=lc*smoothstep(.06,.0,ar)*mix(.1,1.9,on);
      float dots=smoothstep(.34,.28,length(vec2(mod(an*1.5915+.5,1.)-.5,(r-8.)*.5)));o.emi+=vec3(1.,.95,.7)*dots*step(r,9.)*step(7.,r)*step(.5,fract(an*.8+uTime*.8))*1.1;`,
  },
  physics: { gravity: 50, grip: 7 },
  music: { bpm: 150, root: 52, scale: 'blues', pad: 'square', bass: 'square', lead: 'square', arp: 'bell', drums: 'break', density: 0.8, reverb: 0.15, chords: [0, 0, 3, 4] },
  spawn: { weights: { single: 4, pair: 4, gate: 3, slalom: 3, movers: 2, ramp: 1.6, pads: 2, motes: 1.4 }, spacing: 0.62 },
  captions: ['Multiball is a state of mind.', 'Someone is nudging the table.', 'High score held by: MUM.'],
  build(w) {
    w.terrain({
      width: 200, columns: 46, sink: -1.4,
      height: 'float a=abs(p.x)-uHw;return -1.4+smoothstep(0.,5.,a)*3.2+smoothstep(30.,140.,a)*26.;',
      surface: 'vec2 p=o.r.xz;float a=abs(p.x)-uHw;vec2 g=fract(p/9.)-.5;vec2 id=floor(p/9.);float z=abs(fract(p.y*.09+abs(p.x)*.05)-.5)*2.;o.alb=mix(vec3(.04,.02,.22),vec3(.60,.03,.22),step(.5,z));o.alb=mix(o.alb,vec3(.98,.75,.08),step(abs(z-.5),.06));o.rough=.12;float bulb=smoothstep(.09,.07,length(g));vec3 bc=pal(h21(id));o.emi=bc*bulb*(.3+1.8*step(.5,fract(h21(id+3.)+uTime*.7)))+uEdge*smoothstep(.14,.05,abs(a-5.1))*1.4;',
    });
    // Giant pop bumpers off to the sides
    w.props({
      count: 40, loop: 600,
      geo: (k) => { k.cyl(5.2, 5.6, 2, { p: [0, 1, 0], c: 0xf6f6ff, m: M.gloss }, 36); k.cyl(3.6, 3.6, 5, { p: [0, 3.4, 0], c: 0xffe23b, m: M.glow(0.7) }, 32); k.cyl(6, 5, 1.7, { p: [0, 6.4, 0], c: 0xff2f3e, m: M.gloss }, 36); k.cyl(4.2, 4.2, 0.2, { p: [0, 7.35, 0], c: 0xfff6d8, m: M.glow(1.2) }, 32); k.torus(5.2, 0.3, { p: [0, 2.3, 0], r: [Math.PI / 2, 0, 0], c: 0xe8edf5, m: M.chrome }, 8, 44); },
      place: (_i, r) => ({ s: r.range(0, 600), x: r.sign() * r.range(22, 95), y: 1.5, k: r.range(0.8, 2.2) }),
      vert: 'float hit=pow(max(0.,sin(uTime*2.+sd.x*40.)),12.);if(p.y>5.4)p.y-=hit*1.4;u.x=hit;',
      frag: 'if(vM.z>.5){o.emi*=.6+3.*o.u.x;if(o.l.y>7.){float r=length(o.l.xz);float a=atan(o.l.x,o.l.z);o.alb=mix(vec3(1.,.95,.8),vec3(.9,.1,.15),step(r,2.4+.8*cos(a*5.)));o.emi=o.alb*(.5+1.6*o.u.x);}}else if(o.l.y>5.4){vec3 c=o.sd.y<.4?vec3(.9,.06,.12):o.sd.y<.7?vec3(.05,.35,.95):vec3(.06,.65,.30);o.alb=c;}',
    });
    // Wire ramps looping overhead
    w.props({
      count: 9, loop: 720, fixed: true, bendy: true,
      geo: (k) => { for (const s of [-1, 1]) for (const y of [0, 1.7]) k.tube([[-16, 2 + y, s * 1.2], [-13, 12 + y, s * 1.2], [0, 17 + y, s * 1.2], [13, 12 + y, s * 1.2], [16, 2 + y, s * 1.2]], 0.16, { c: 0xe8edf5, m: M.chrome }, 60, 8); for (let i = 0; i <= 12; i++) { const a = Math.PI * (i / 12); k.torus(1.45, 0.1, { p: [-Math.cos(a) * 14.6, 4 + Math.sin(a) * 13.6, 0], r: [0, Math.PI / 2, 0], c: 0xff2f3e, m: M.glow(1) }, 6, 18); } },
      place: (i) => ({ s: i * 80, x: 0, y: 0 }),
    });
    w.weather({ count: 200, size: 0.1, box: [60, 30, 90], vel: [0, 1, 0], color: 0xfff0a0, power: 2 });
    w.skin('block', {
      geo: (k) => { k.cyl(1.35, 1.5, 0.4, { p: [0, 0.2, 0], c: 0xf6f6ff, m: M.gloss }, 26); k.cyl(0.95, 0.95, 1.2, { p: [0, 0.95, 0], c: 0xffe23b, m: M.glow(1.1) }, 24); k.cyl(1.55, 1.25, 0.45, { p: [0, 1.75, 0], c: 0xff2f3e, m: M.gloss }, 28); k.cyl(1.0, 1.0, 0.06, { p: [0, 2.0, 0], c: 0xffffff, m: M.glow(1.4) }, 24); },
      vert: `float hit=.5+.5*sin(uTime*9.+b.y*40.);if(p.y>1.45)p.y-=.18*hit;u.x=hit;`, frag: 'if(vM.z>.5)o.emi*=.6+.9*o.u.x;',
    });
    w.skin('tower', { geo: (k) => { k.cyl(0.6, 0.6, 3.4, { p: [0, 1.7, 0], c: 0xf6f6ff, m: M.gloss }, 20); for (let i = 0; i < 4; i++) k.torus(0.72, 0.17, { p: [0, 0.6 + i * 0.75, 0], r: [Math.PI / 2, 0, 0], c: i % 2 ? 0xffe23b : 0xff2f3e, m: M.glow(1.1) }, 8, 24); k.dome(0.85, { p: [0, 3.4, 0], c: 0xff2f3e, m: M.gloss }, 20, 8); } });
    w.skin('ramp', { geo: (k) => { k.at([-1.6, 0, 0], [0, 0.35, 0], 1, (q) => q.loft([{ z: 2.6, w: 0.7, y0: 0, y1: 0.9 }, { z: -2.4, w: 0.4, y0: 0, y1: 1.1 }], { c: 0xffe23b, m: M.gloss }, 16, 4)); k.at([1.6, 0, 0], [0, -0.35, 0], 1, (q) => q.loft([{ z: 2.6, w: 0.7, y0: 0, y1: 0.9 }, { z: -2.4, w: 0.4, y0: 0, y1: 1.1 }], { c: 0xffe23b, m: M.gloss }, 16, 4)); k.box(3.4, 0.12, 4, { p: [0, 0.35, 0], r: [0.14, 0, 0], c: 0x2fd6ff, m: M.glow(1.2) }); }, vert: 'if(abs(position.x)>1.)p.y+=.35*abs(sin(uTime*6.));' });
  },
});
