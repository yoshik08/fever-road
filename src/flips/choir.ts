import { M } from '../render/kit';
import type { Sim } from '../sim/sim';
import { metres, run } from '../sim/spawner';
import { defineFlip } from './types';

export default defineFlip({
  id: 'choir',
  name: 'Choir of Stone',
  tagline: 'they have been holding this note for nine thousand years',
  twist: 'Each head sings a ring of sound down the road. Jump the ring. Nobody asked you to sing along.',
  order: 32,
  car: 'gramophone',
  palette: { sunDir: [-0.6, 0.24, -0.8], sun: 0xff8a4a, sunPower: 1.3, ambient: 0.85, fog: 0x1e3452, fogTint: 0.4, fogFar: 320, hazard: 0xffa01a, edge: 0xbfe8ff, accent: 0x7ae0ff, road: 0x3a4048 },
  look: { exposure: 0.92, shadows: 0x2a5ab0, highlights: 0xffd0a0, tint: 0.36, bloom: 0.8, saturation: 1.12, contrast: 1.16, vignette: 0.5, rays: 0.9 },
  sky: `float y=d.y,a=atan(d.x,-d.z);vec3 c=mix(vec3(.92,.34,.18),vec3(.10,.17,.36),smoothstep(-.02,.24,y));c=mix(c,vec3(.012,.030,.095),smoothstep(.18,.8,y));c+=stars(d,75.,.06)*1.6*smoothstep(.2,.6,y);float s=acos(clamp(dot(d,uSunDir),-1.,1.));c+=vec3(1.6,.95,.45)*smoothstep(.07,.065,s)+vec3(1.,.5,.2)*exp(-s*3.5)*.55;
    // Sound made visible: rings opening from the horizon
    float r=length(vec2(a*1.1,y-.02));for(int i=0;i<4;i++){float t=fract(uTime*.13+float(i)*.25);c+=vec3(.55,.85,1.)*smoothstep(.022,.0,abs(r-t*1.8))*(1.-t)*.5*(.6+.6*uBeat.x);}
    if(y>=.45)return c;float cl=fbm(vec2(a*3.+uTime*.008,y*13.));return mix(c,vec3(.85,.34,.26),smoothstep(.55,.8,cl)*smoothstep(.45,.08,y)*.6);`,
  road: {
    halfWidth: 8.5, edge: 'soft', thickness: 0.8,
    shape: { yaw: 0.8, yawLen: 520, pitch: 0.2, pitchLen: 340, bank: 0.7 },
    surface: `vec2 p=o.r.xz;vec2 q=p/vec2(2.8,3.6);q.x+=step(1.,mod(q.y,2.))*.5;vec2 id=floor(q),f=fract(q);float h=h21(id);float g=fbm(p*1.3);o.alb=uRoadCol*(.65+.7*h*.6+.5*g);float gap=smoothstep(.05,.0,min(min(f.x,1.-f.x)*1.2,min(f.y,1.-f.y)));o.alb=mix(o.alb,vec3(.10,.20,.10),gap*.8);o.rough=.85;o.n=normalize(vec3((g-.5)*.5,1.,(h-.5)*.12));
      // Carved note signs
      vec2 e=(f-.5)*vec2(2.8,3.6);float sp=abs(length(e)-.55-.09*atan(e.y,e.x));float cv=smoothstep(.09,.04,sp)*step(.80,h21(id+6.));o.alb*=1.-.4*cv;o.emi=uAcc*cv*(.35+1.4*uBeat.x);`,
  },
  music: { bpm: 90, root: 41, scale: 'phrygian', pad: 'choir', bass: 'choir', lead: 'choir', arp: 'bell', drums: 'taiko', density: 0.35, reverb: 0.9, chords: [0, 1, 0, 6] },
  spawn: {
    custom: (g: Sim, s: number) => {
      const r = g.flip.rng;
      if (r.chance(0.42)) {
        // A ring rolls towards the car
        const n = r.int(1, 2);
        for (let i = 0; i < n; i++) {
          const e = g.spawn('bar', s + i * 26, 0);
          e.vs = -20;
          e.tag = 1;
        }
        return metres(g, 0.55 + n * 0.55);
      }
      return run(g, r.pick(['single', 'pair', 'slalom', 'motes', 'gate', 'ramp', 'rollers'] as const), s) + metres(g, r.range(1, 1.3));
    },
  },
  captions: ['The third one from the left is flat.', 'They only know one word and it is your name.', 'Please do not clap between epochs.'],
  build(w) {
    w.terrain({
      width: 440, columns: 90, sink: -0.6,
      height: 'float a=abs(p.x);return fbm(p*.012)*40.*smoothstep(12.,120.,a)-3.+smoothstep(180.,440.,a)*60.*fbm(p*.006);',
      surface: 'vec2 p=o.r.xz;float n=fbm(p*.06);o.alb=mix(vec3(.10,.20,.16),vec3(.26,.34,.24),n);float wv=sin(p.y*.12+p.x*.05-uTime*2.)*.5+.5;o.alb*=.8+.3*wv*vn(p*vec2(2.,.5));o.alb=mix(o.alb,vec3(.36,.34,.33),smoothstep(.93,.80,o.u.x));o.rough=1.;',
    });
    const face = (k: import('../render/kit').Kit): void => {
      const c = 0x8a8f94;
      k.loft([{ z: 4.4, w: 3.0, y0: 2, y1: 17, n: 3 }, { z: 2, w: 4.6, y0: 0, y1: 20, n: 3 }, { z: -1.6, w: 4.6, y0: 0, y1: 20.4, n: 3.2 }, { z: -3.8, w: 3.8, y0: 0.5, y1: 19, n: 3.4 }], { c, m: M.matte }, 28, 5);
      k.rbox(8, 2.2, 2.4, 0.7, { p: [0, 15, -3.7], r: [0.12, 0, 0], c, m: M.matte }, 3);
      k.loft([{ z: -3.4, w: 1.4, y0: 8.4, y1: 14.6, n: 3 }, { z: -4.6, w: 1.2, y0: 8.2, y1: 13, n: 3 }, { z: -5.6, w: 0.9, y0: 8.2, y1: 10.4, n: 3 }], { c, m: M.matte }, 18, 4);
      for (const s of [-1, 1]) { k.ball(1.25, { p: [s * 2.1, 12.7, -3.5], s: [1.2, 0.75, 0.5], c: 0x0c0f14, m: M.matte }, 14, 10); k.ball(0.36, { p: [s * 2.1, 12.6, -4.0], c: 0x7ae0ff, m: M.glow(2.2) }, 10, 8); k.rbox(0.8, 4.4, 1.8, 0.3, { p: [s * 4.7, 11.5, 0], c, m: M.matte }); k.torus(1.0, 0.24, { p: [s * 1.6, 9.2, -4.2], r: [0, 0, 0], s: [0.5, 0.5, 1], c, m: M.matte }, 6, 16); }
      k.ball(2, { p: [0, 5.6, -3.8], s: [1, 1, 0.5], c: 0x08090d, m: [0, 0.9, 0, 0.001] }, 22, 16);
      k.torus(2.1, 0.5, { p: [0, 5.6, -4.05], c, m: [0, 0.85, 0, 0.001] }, 8, 26);
    };
    w.props({
      count: 44, loop: 616, fixed: true, geo: face,
      place: (i, r) => { const side = i % 2 ? 1 : -1; const far = r.chance(0.3); return { s: Math.floor(i / 2) * 28 + r.range(-4, 4), x: side * (far ? r.range(46, 90) : r.range(19, 25)), y: -3, k: far ? r.range(1.6, 2.6) : r.range(0.75, 1.1), yaw: side * -0.95 + Math.PI }; },
      vert: 'float sing=pow(.5+.5*sin(uTime*1.5+sd.x*9.),.6)*(.6+.5*uBeat.x);if(aMat.w>.0005){vec3 q=p-vec3(0.,5.6,-3.8);q.y*=.25+1.0*sing;q.x*=1.1-.25*sing;p=q+vec3(0.,5.6,-3.8);vM.w=0.;if(length(position-vec3(0.,5.6,-3.8))<2.6&&aMat.y>.88)vM.z=.001+sing;}p.y+=.25*sin(uTime*1.5+sd.x*9.);u.x=sing;',
      frag: 'if(vM.z>.0005&&vM.z<1.7&&o.alb.r<.1){float r=length((o.l-vec3(0.,5.6,-4.2))*vec3(.5,.5,.2));o.alb=vec3(0.);o.emi=mix(vec3(3.2,1.5,.45),vec3(.9,.16,.04),sat(r))*vM.z*(.8+.3*vn(vec2(o.l.x*2.,o.l.y*2.-uTime*3.)));}else if(o.emi.r+o.emi.b<.01&&o.alb.r>.2){float n=fbm(o.l*.9);float m=smoothstep(.5,.7,fbm(o.l*.35+o.sd.x*9.)+.25*o.n.y);o.alb=mix(vec3(.28,.29,.31),vec3(.60,.57,.52),n);o.alb=mix(o.alb,vec3(.20,.34,.12),m*.8);float cr=smoothstep(.03,.0,abs(fbm(o.l*.6+5.)-.5));o.alb*=1.-.5*cr;}',
    });
    w.weather({ count: 160, size: 0.3, box: [80, 40, 100], vel: [2.2, 0.6, 0], color: 0xffffff, power: 1, frag: 'float f=.3+.25*sin(uTime*7.+r.x*50.);float w0=abs(q.y-f*abs(q.x)*1.4+.1);float a=smoothstep(.13,.05,w0)*step(abs(q.x),.9);return vec4(vec3(.95,.92,.88)*a*.7,a*.8);' });
    w.skin('bar', { geo: (k, hw) => { for (const [r, y] of [[0.14, 0.7], [0.09, 0.4], [0.09, 1.0]] as const) k.cyl(r, r, hw * 2, { p: [0, y, 0], r: [0, 0, Math.PI / 2], c: 0xffa01a, m: M.glow(2) }, 8, 40); }, vert: 'p.y+=sin(p.x*2.2-uTime*16.)*.14;p.z+=(p.x*p.x)*.018;' });
    w.skin('block', { geo: (k) => { k.rbox(2.3, 1.9, 2, 0.35, { p: [0, 0.95, 0], c: 0x8a8f94, m: M.matte }, 3); k.rbox(1.9, 0.4, 0.4, 0.12, { p: [0, 1.5, 0.95], c: 0x8a8f94, m: M.matte }); for (const s of [-1, 1]) k.ball(0.2, { p: [s * 0.5, 1.25, 1.0], c: 0xffa01a, m: M.glow(2.4) }, 10, 8); k.ball(0.36, { p: [0, 0.6, 0.95], s: [1, 1, 0.4], c: 0x08090d }, 14, 10); }, frag: 'if(vM.z<.1&&o.alb.r>.2)o.alb*=.7+.6*fbm(o.l*2.);' });
    w.skin('tower', { geo: (k) => { for (let i = 0; i < 5; i++) { k.rbox(1.7 - (i % 2) * 0.2, 1.5, 1.6, 0.3, { p: [0, 0.78 + i * 1.55, 0], r: [0, i * 0.2, 0], c: 0x8a8f94, m: M.matte }, 2); k.ball(0.17, { p: [-0.32, 1.0 + i * 1.55, 0.8], c: 0xffa01a, m: M.glow(2) }, 8, 6); k.ball(0.17, { p: [0.32, 1.0 + i * 1.55, 0.8], c: 0xffa01a, m: M.glow(2) }, 8, 6); } }, frag: 'if(vM.z<.1)o.alb*=.7+.6*fbm(o.l*2.);' });
    w.skin('roller', { flat: true, geo: (k) => k.poly('ico', 1.65, { p: [0, 1.6, 0], c: 0x8a8f94, m: M.matte }, 2), vert: 'p.y-=1.6;p*=.9+.2*h31(floor(position*2.));p.yz=rot(-uTime*8.)*p.yz;p.y+=1.6;', frag: 'o.alb*=.7+.6*fbm(o.l*2.);' });
  },
});
