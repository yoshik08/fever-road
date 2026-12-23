import { M } from '../render/kit';
import { defineFlip } from './types';

export default defineFlip({
  id: 'suburb',
  name: 'Cul-de-sac Forever',
  tagline: 'the neighbours are above you now',
  twist: 'The street curls up into a ring, so the road ahead hangs overhead. Sprinklers throw you across lawns.',
  order: 20,
  car: 'mower',
  palette: { sunDir: [0.25, 0.75, -0.55], sun: 0xfff4d0, sunPower: 1.6, ambient: 0.85, fog: 0xa8dcf0, fogTint: 0.3, fogFar: 620, hazard: 0xff3b1f, edge: 0xffffff, accent: 0xffd21f, road: 0x4a5262 },
  look: { exposure: 0.74, shadows: 0x4a8ac8, highlights: 0xfff2c8, tint: 0.24, bloom: 0.3, saturation: 1.35, vignette: 0.25, rays: 0.4 },
  sky: `float y=d.y,a=atan(d.x,-d.z);vec3 c=mix(vec3(.72,.92,.98),vec3(.10,.45,.85),smoothstep(-.1,.8,y));vec2 q=vec2(a*2.4+uTime*.01,y*4.2);vec2 id=floor(q);vec2 f=fract(q)-.5;f+=(h22(id)-.5)*.35;float cl=min(length(f*vec2(1.,1.4))-.16,min(length((f-vec2(.16,-.03))*vec2(1.,1.4))-.11,length((f+vec2(.17,.04))*vec2(1.,1.4))-.12));if(h21(id+2.)>.35)c=mix(c,vec3(1.5),smoothstep(.02,-.03,cl));
    float s=acos(clamp(dot(d,uSunDir),-1.,1.));c+=vec3(1.5,1.3,.8)*smoothstep(.09,.085,s)*1.4;float ry=abs(fract(atan(dot(d,normalize(cross(uSunDir,vec3(0,1,0)))),d.y-uSunDir.y)*2.546+uTime*.06)-.5);c+=vec3(1.,.85,.3)*smoothstep(.17,.165,s)*step(.10,s)*step(ry,.22)*.8;return c;`,
  road: {
    halfWidth: 8, edge: 'soft', thickness: 0.4,
    shape: { yaw: 0.10, yawLen: 700, pitch: 0, pitchLen: 300, bank: 0, curve: 1 / 260 },
    surface: `vec2 p=o.r.xz;float g=vn(p*13.);o.alb=uRoadCol*(.82+.3*g);o.rough=.75;float kerb=smoothstep(1.5,1.4,uHw-abs(p.x));o.alb=mix(o.alb,vec3(.78,.76,.70)*(.9+.15*step(.5,fract(p.y*.25))),kerb);float d=smoothstep(.13,.08,abs(p.x))*step(.45,fract(p.y/9.));o.alb=mix(o.alb,vec3(1.,.85,.15),d);
      // Hopscotch, chalked
      vec2 q=vec2(p.x-3.6,mod(p.y,90.)-45.);float cell=abs(fract(q.y/2.)-.5)*2.;float hc=max(smoothstep(.9,.97,cell),smoothstep(.09,.04,abs(abs(q.x)-1.)))*step(abs(q.x),1.05)*step(abs(q.y),8.);o.alb=mix(o.alb,vec3(.95,.75,.85),hc*.8*step(.35,vn(p*9.)));o.edge=.12;`,
  },
  music: { bpm: 118, root: 55, scale: 'major', pad: 'reed', bass: 'pluck', lead: 'keys', arp: 'keys', drums: 'shuffle', density: 0.65, swing: 0.25, reverb: 0.25, chords: [0, 5, 3, 4] },
  spawn: { weights: { trampolines: 2.4, single: 3, pair: 2.4, gate: 2, movers: 2, hurdle: 2, motes: 2, slalom: 1.6, rollers: 1.6 } },
  captions: ['Bin day is every day and also never.', 'You have lived here before. In that one. And that one.', 'The Hendersons are on the ceiling again.'],
  build(w) {
    w.terrain({
      width: 130, columns: 50, sink: -0.25,
      height: 'float a=abs(p.x);return -.3+smoothstep(70.,130.,a)*18.;',
      surface: 'vec2 p=o.r.xz;float a=abs(p.x);float st=step(.5,fract((p.x+p.y*.0)*.22));float g=vn(p*9.);o.alb=mix(vec3(.16,.46,.08),vec3(.28,.62,.12),st)*(.8+.35*g);float lot=mod(p.y,34.);float dr=step(abs(lot-26.),2.4)*step(a,24.);o.alb=mix(o.alb,vec3(.62,.60,.56)*(.9+.2*g),dr);float hedge=step(abs(lot-1.),.6)*step(12.,a);o.alb=mix(o.alb,vec3(.05,.22,.05),hedge);float fl=step(.985,h21(floor(p*2.)));o.alb=mix(o.alb,pal(h21(floor(p*2.)+5.)),fl);o.rough=.95;',
    });
    // One house, repeated until it stops meaning anything
    w.props({
      count: 44, loop: 748, fixed: true, behind: 60,
      geo: (k) => {
        k.box(12, 6, 10, { p: [0, 3, 0], c: 0xffffff, m: M.matte });
        k.ext([[-7, 0], [7, 0], [0, 4.6]], 11, 0, { p: [0, 6, 0], c: 0x8a2f24, m: M.matte });
        k.box(5, 4.4, 8, { p: [8, 2.2, 0.6], c: 0xffffff, m: M.matte });
        k.box(4.2, 3.4, 0.2, { p: [8, 1.7, 4.65], c: 0xf0f0ea, m: M.satin });
        k.ext([[-3.2, 0], [3.2, 0], [0, 2]], 8.6, 0, { p: [8, 4.4, 0.6], c: 0x8a2f24, m: M.matte });
        k.box(1.5, 3, 0.2, { p: [-0.4, 1.5, 5.05], c: 0xd8342a, m: M.gloss });
        for (const x of [-3.8, 3.2]) k.box(2.4, 2, 0.16, { p: [x, 3, 5.05], c: 0xffe9a0, m: M.glow(0.6) });
        k.box(1.2, 3.4, 1.2, { p: [-3.6, 9.4, -1], c: 0xa8584a, m: M.matte });
        for (let i = -10; i <= 10; i++) if (Math.abs(i - 7) > 2) k.box(0.3, 1.3, 0.1, { p: [i * 1.1, 0.65, 13], c: 0xffffff, m: M.matte });
        k.box(12, 0.14, 0.08, { p: [-5.4, 0.8, 12.95], c: 0xffffff, m: M.matte });
        k.cyl(0.6, 0.7, 5, { p: [-9, 2.5, 6], c: 0x7a4a24, m: M.matte }, 8);
        for (const [x, y, z, r] of [[-9, 6.6, 6, 2.8], [-7.6, 7.6, 6.6, 1.9], [-10.4, 7.4, 5.4, 2]] as const) k.ball(r, { p: [x, y, z], c: 0x3f9a34, m: M.matte }, 14, 10);
      },
      place: (i) => ({ s: Math.floor(i / 2) * 34 + 17, x: i % 2 ? 27 : -27, y: -0.3, yaw: i % 2 ? -Math.PI / 2 : Math.PI / 2 }),
      frag: 'if(o.alb.r>.98&&o.alb.b>.98&&o.l.z<12.&&o.l.y<11.){vec3 c=o.sd.x<.25?vec3(.98,.72,.72):o.sd.x<.5?vec3(.62,.86,.90):o.sd.x<.75?vec3(.99,.90,.58):vec3(.74,.88,.66);o.alb=c*(.9+.1*step(.2,fract(o.l.y*1.6)));}',
    });
    // Flamingos on patrol
    w.props({
      count: 90, loop: 600,
      geo: (k) => { k.ball(0.5, { p: [0, 1.7, 0], s: [0.7, 0.75, 1.15], c: 0xff5f9a, m: M.gloss }, 14, 10); k.tube([[0, 1.8, -0.4], [0, 2.5, -0.75], [0, 2.9, -0.4], [0, 2.75, -0.75]], 0.09, { c: 0xff5f9a, m: M.gloss }, 16, 7); k.cone(0.09, 0.35, { p: [0, 2.62, -0.95], r: [-1.9, 0, 0], c: 0x1a1a1a, m: M.gloss }, 8); for (const s of [-1, 1]) k.cyl(0.03, 0.03, 1.4, { p: [s * 0.14, 0.7, 0], c: 0x999999, m: M.metal }, 5); },
      place: (_i, r) => ({ s: r.range(0, 600), x: r.sign() * r.range(10, 18), y: -0.3, k: r.range(0.8, 1.3), yaw: r.range(0, 6) }),
      vert: 'float t=uTime*6.+sd.x*30.;if(p.y>2.3)p.z+=sin(t)*.12;p.x+=sin(t*.5)*.05*p.y;',
    });
    w.weather({ count: 160, size: 0.14, box: [70, 24, 90], vel: [2, 0.6, 0.6], color: 0xffffff, power: 0.9, vert: 'p.y+=sin(uTime*9.+r.x*50.)*.12;', frag: 'float w0=abs(sin(uTime*11.+r.x*50.))*.8+.15;vec2 p=q;p.x/=w0;float a=smoothstep(.55,.45,length(p-vec2(sign(p.x)*.42,.1)))+smoothstep(.4,.3,length(p-vec2(sign(p.x)*.32,-.35)));a=min(a,1.);vec3 c=r.x<.5?vec3(1.,.75,.1):vec3(.95,.95,1.);return vec4(c*a*.8,a);' });
    w.skin('bounce', { geo: (k) => { k.cyl(0.3, 0.45, 0.5, { p: [0, 0.25, 0], c: 0xffd21f, m: M.gold }, 14); for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2; k.tube([[0, 0.5, 0], [Math.cos(a) * 0.9, 1.7, Math.sin(a) * 0.9], [Math.cos(a) * 1.9, 0.3, Math.sin(a) * 1.9]], 0.035, { c: 0xbfeaff, m: M.glow(1.2) }, 12, 5); } k.torus(1.95, 0.09, { p: [0, 0.1, 0], r: [Math.PI / 2, 0, 0], c: 0x59c8ff, m: M.glow(1.6) }, 6, 34); }, vert: 'p.xz=rot(uTime*4.)*p.xz;p.y*=1.+.2*sin(uTime*8.);' });
    w.skin('block', { geo: (k) => { k.rbox(1.6, 1.9, 1.5, 0.12, { p: [0, 1.05, 0], c: 0xff3b1f, m: M.gloss }); k.rbox(1.8, 0.18, 1.75, 0.08, { p: [0, 2.05, 0.05], r: [0.1, 0, 0], c: 0xc02410, m: M.gloss }); k.box(1.2, 0.12, 0.1, { p: [0, 1.5, 0.8], c: 0xffe14a, m: M.glow(1.2) }); for (const s of [-1, 1]) k.cyl(0.25, 0.25, 0.2, { p: [s * 0.75, 0.25, -0.65], r: [0, 0, Math.PI / 2], c: 0x111111, m: M.rubber }, 14); }, vert: 'if(p.y>1.95){float f=.25+.25*sin(uTime*7.+b.y*9.);p.y+=(p.z+.8)*f;}' });
    w.skin('mover', { geo: (k) => { k.rbox(0.7, 0.7, 1.9, 0.3, { p: [0, 1.25, 0], c: 0xd8963a, m: M.matte }, 3); k.rbox(0.62, 0.62, 0.7, 0.25, { p: [0, 1.75, -1.1], c: 0xd8963a, m: M.matte }, 3); k.rbox(0.34, 0.3, 0.5, 0.12, { p: [0, 1.6, -1.55], c: 0xf6e2c0, m: M.matte }); for (const s of [-1, 1]) { k.box(0.1, 0.5, 0.28, { p: [s * 0.34, 1.9, -1.0], c: 0x7a4a1a, m: M.matte }); for (const z of [-0.7, 0.7]) k.capsule(0.12, 0.7, { p: [s * 0.24, 0.5, z], c: 0xd8963a, m: M.matte }, 4, 8); } k.capsule(0.08, 0.6, { p: [0, 1.75, 1.05], r: [0.8, 0, 0], c: 0xd8963a, m: M.matte }, 4, 8); k.torus(0.36, 0.08, { p: [0, 1.55, -0.85], r: [0.3, 0, 0], c: 0xff3b1f, m: M.glow(1.8) }, 6, 18); }, yaw: () => Math.PI / 2, vert: 'float t=uTime*13.;if(position.y<.95){p.z+=sin(t+position.z*2.)*.35*(.95-position.y);}p.y+=abs(sin(t))*.14;' });
    w.skin('tower', { geo: (k) => { k.cyl(0.14, 0.18, 6.6, { p: [0, 3.3, 0], c: 0x8a9098, m: M.metal }, 10); k.cyl(1.05, 1.05, 0.12, { p: [0, 5.9, 0.1], r: [Math.PI / 2, 0.39, 0], c: 0xff3b1f, m: M.glow(0.7) }, 8); k.box(1.3, 0.24, 0.1, { p: [0, 5.9, 0.2], c: 0xffffff, m: M.glow(0.6) }); k.cyl(0.7, 0.8, 0.3, { p: [0, 0.15, 0], c: 0xff3b1f, m: M.satin }, 14); } });
    w.skin('bar', { geo: (k, hw) => { for (let x = -hw + 0.3; x < hw; x += 0.62) k.ext([[-0.22, 0], [-0.22, 0.75], [0, 1.0], [0.22, 0.75], [0.22, 0]], 0.12, 0.02, { p: [x, 0, 0], c: 0xffffff, m: M.satin }); for (const y of [0.3, 0.62]) k.box(hw * 2, 0.12, 0.1, { p: [0, y, -0.12], c: 0xff3b1f, m: M.glow(0.8) }); } });
  },
});
