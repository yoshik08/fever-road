import { damp } from '../core/math';
import { M } from '../render/kit';
import type { Sim } from '../sim/sim';
import { metres, trail } from '../sim/spawner';
import { defineFlip } from './types';

export default defineFlip({
  id: 'bossalarm',
  name: 'The Alarm Clock',
  tagline: 'it wants you up. it has always wanted you up',
  twist: 'It rings: jump the rings. Hit the red snooze buttons to shut it up, five times.',
  kind: 'boss',
  order: 100,
  duration: [44, 50],
  car: 'bed',
  palette: { sunDir: [0.1, 0.5, -1], sun: 0xffe8c8, sunPower: 1.5, ambient: 1, fog: 0x1a0526, fogTint: 0.4, fogFar: 340, hazard: 0xffc21a, edge: 0xff3a4a, accent: 0xff2a3a, road: 0x140a12 },
  look: { shadows: 0x3a0a6a, highlights: 0xffe0a0, tint: 0.3, bloom: 0.55, contrast: 1.2, aberration: 2, rays: 0 },
  sky: `float y=d.y,a=atan(d.x,-d.z);float r=length(vec2(a,y-.26));float an=atan(y-.26,a);float ray=step(.5,fract(an*1.9099+uTime*.12));vec3 c=mix(vec3(.05,.01,.09),vec3(.13,.02,.16),ray)*smoothstep(2.6,.3,r)*1.4;c+=vec3(.30,.03,.10)*exp(-r*2.2)*(.4+uMem.y);
    float ring=fract(r*2.4-uTime*.9);c+=vec3(1.,.62,.2)*smoothstep(.06,.0,abs(ring-.5))*exp(-r*1.8)*(.15+.6*uMem.y);
    // Digital times nobody asked for
    vec2 q=vec2(a*5.,y*8.);vec2 id=floor(q),f=fract(q)-.5;float s=0.;for(int i=0;i<4;i++){vec2 g=f-vec2((float(i)-1.5)*.2+(i>1?.04:-.04),0.);float v=h11(id.x*7.+id.y*3.+float(i)+floor(uTime*.5));float k=0.;k=max(k,step(.2,v)*smoothstep(.012,.0,box2(g-vec2(0.,.15),vec2(.055,.012))));k=max(k,step(.3,fract(v*7.))*smoothstep(.012,.0,box2(g,vec2(.055,.012))));k=max(k,step(.2,fract(v*3.))*smoothstep(.012,.0,box2(g+vec2(0.,.15),vec2(.055,.012))));k=max(k,step(.2,fract(v*5.))*smoothstep(.012,.0,box2(g-vec2(.07,.075),vec2(.012,.05))));k=max(k,step(.2,fract(v*11.))*smoothstep(.012,.0,box2(g-vec2(-.07,-.075),vec2(.012,.05))));k=max(k,step(.4,fract(v*13.))*smoothstep(.012,.0,box2(g-vec2(-.07,.075),vec2(.012,.05))));k=max(k,step(.1,fract(v*17.))*smoothstep(.012,.0,box2(g-vec2(.07,-.075),vec2(.012,.05))));s=max(s,k);}
    c+=vec3(1.6,.15,.1)*s*step(.55,h21(id))*step(.3,y)*.8;return c;`,
  road: {
    halfWidth: 9, edge: 'rail', thickness: 1,
    shape: { yaw: 0.45, yawLen: 620, pitch: 0.12, pitchLen: 420, bank: 0.8 },
    surface: `vec2 p=o.r.xz;float ah=p.y-uCar.z;o.alb=uRoadCol*(.8+.5*vn(p*6.));o.rough=.14;float ck=step(.5,fract(floor(p.x/3.)*.5+floor(p.y/3.)*.5));o.alb=mix(o.alb,vec3(.10,.015,.03),ck);float sh=smoothstep(.10,.0,abs(fract(ah*.035-uTime*1.5)-.5));o.emi=vec3(1.,.25,.1)*sh*.4*(.3+uMem.y);float t=smoothstep(.10,.05,abs(fract(p.y/4.)-.5)*4.)*step(uHw-(mod(floor(p.y/4.),5.)<.5?3.:1.8),abs(p.x));o.emi+=vec3(1.,.8,.5)*t*.6;`,
  },
  physics: { boost: 1.35 },
  music: { bpm: 156, root: 38, scale: 'harmonic', pad: 'brass', bass: 'saw', lead: 'bell', arp: 'square', drums: 'break', density: 0.7, reverb: 0.25, chords: [0, 1, 0, 4] },
  spawn: {
    custom: (g: Sim, s: number) => {
      const r = g.flip.rng;
      const lim = g.flip.def.road.halfWidth - 2;
      const n = (g.flip.mem['row'] = (g.flip.mem['row'] ?? 0) + 1);
      if (n % 4 === 0) {
        const b = g.spawn('ring', s, r.range(-lim, lim) * 0.9, 0);
        b.tag = 9;
        b.h = 2.4;
        trail(g, s - 26, b.x, 4);
        if (r.chance(0.6)) g.spawn('block', s - 3, b.x + (b.x > 0 ? -4.6 : 4.6));
        return metres(g, 1.15);
      }
      if (r.chance(0.55)) {
        const k = r.int(1, 2);
        for (let i = 0; i < k; i++) g.spawn('bar', s + i * 30, 0).vs = -24;
        return metres(g, 0.7 + k * 0.55);
      }
      for (let i = 0; i < 3; i++) g.spawn('roller', s + i * 15, r.range(-lim, lim)).vs = -r.range(12, 22);
      return metres(g, 1.15);
    },
  },
  captions: ['Seven. It is seven. IT IS SEVEN.', 'Five more minutes, you say, with your whole car.', 'It learned this from your father.'],
  start(g) {
    g.summon(5);
  },
  pickup(e, g) {
    if (e.kind === 'ring' && e.tag === 9) {
      g.hurtBoss();
      g.flip.mem['hurt'] = g.flip.t;
    }
  },
  tick(g) {
    const m = g.flip.mem;
    const beat = Math.floor(g.flip.t / 1.6);
    if (beat !== m['ring'] && g.bossHp > 0) {
      m['ring'] = beat;
      if (g.flip.t > 2.5) g.events.push({ type: 'cue', name: 'ringing' });
    }
  },
  update(w, dt) {
    const g = w.sim;
    const body = w.refs['body'];
    if (!g || !body) return;
    const m = g.flip.mem;
    const t = w.view.flipTime;
    const since = t - (m['hurt'] ?? -9);
    const dead = g.bossHp <= 0 && g.bossMax > 0;
    w.mem.y = damp(w.mem.y, (t / 1.6) % 1 < 0.35 && !dead ? 1 : 0, 14, dt);
    w.mem.z = since < 0.8 ? 1 - since / 0.8 : 0;
    w.mem.w = damp(w.mem.w, dead ? 1 : 0, 1.2, dt);
    const angry = 1 - g.bossHp / Math.max(1, g.bossMax);
    const s = w.view.s + 78 - Math.min(t, 1.8) * 6 + w.mem.w * 90;
    w.pin(body, Math.sin(t * 0.7) * 5, 9 + Math.sin(t * 1.3) * 1.6 - w.mem.w * 40 + w.mem.z * 4, s, 1.35 + angry * 0.25, Math.sin(t * 0.9) * 0.3 + Math.sin(w.mem.z * 12) * w.mem.z * 0.6, w.mem.w * 2.4, Math.sin(t * 1.9) * 0.12);
  },
  build(w) {
    w.object({
      ready: (m) => (w.refs['body'] = m),
      geo: (k) => {
        k.cyl(9, 9, 5, { r: [Math.PI / 2, 0, 0], c: 0xd81e2c, m: M.paint }, 44);
        k.torus(9, 0.9, { p: [0, 0, 2.5], c: 0xffd36a, m: M.gold }, 12, 56);
        k.disc(8.4, { p: [0, 0, 2.62], c: 0xfff4dc, m: M.glow(0.7) }, 44);
        for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; k.box(i % 3 ? 0.35 : 0.7, i % 3 ? 1 : 1.7, 0.2, { p: [Math.sin(a) * 7.2, Math.cos(a) * 7.2, 2.75], r: [0, 0, -a], c: 0x1a0a10 }); }
        for (const s of [-1, 1]) {
          k.dome(3.6, { p: [s * 5.6, 8.8, 0], r: [0, 0, -s * 0.6], c: 0xffd36a, m: M.gold }, 26, 10);
          k.ball(0.6, { p: [s * 7.7, 12, 0], c: 0xffd36a, m: M.gold }, 12, 8);
          k.cyl(0.5, 0.8, 4.4, { p: [s * 5.4, -9, 0], r: [0, 0, s * 0.45], c: 0xffd36a, m: M.gold }, 12);
          // Eyes on the dial
          k.ball(1.7, { p: [s * 2.8, 2.1, 2.7], s: [1, 1.15, 0.35], c: 0xffffff, m: M.glow(1) }, 20, 14);
          k.ball(0.75, { p: [s * 2.6, 1.8, 3.3], s: [1, 1, 0.4], c: 0x1a0a10, m: M.gloss }, 14, 10);
          k.rbox(3.6, 0.8, 0.5, 0.2, { p: [s * 2.9, 4.4, 3.0], r: [0, 0, s * 0.42], c: 0x1a0a10, m: M.gloss });
        }
        k.capsule(0.7, 3.4, { p: [0, 10.6, 0], c: 0xc8ccd6, m: M.chrome }, 6, 12);
        k.ball(3, { p: [0, -3.2, 2.5], s: [1.25, 0.7, 0.2], c: 0x2a0408, m: [0, 0.8, 0, 0.001] }, 24, 14);
        for (let i = 0; i < 7; i++) k.cone(0.4, 1.1, { p: [-2.7 + i * 0.9, -1.7 - Math.abs(i - 3) * 0.12, 3.0], r: [Math.PI, 0, 0], c: 0xffffff, m: M.glow(0.8) }, 8);
      },
      vert: 'float rg=uMem.y;if(p.y>9.&&abs(p.x)<1.)p.x+=sin(uTime*70.)*2.*rg*(1.-uCalm*.8);if(aMat.w>.0005&&aMat.w<.002){p.y=-3.2+(p.y+3.2)*(.35+1.2*rg);vM.w=0.;}p.x+=sin(uTime*60.)*.25*rg*(1.-uCalm);p*=1.+.06*rg;p*=1.-.25*uMem.z*sin(uMem.z*20.);',
      frag: 'o.emi+=vec3(1.,.2,.1)*uMem.z*1.5;o.fog=.35;',
    });
    w.terrain({ width: 340, columns: 60, sink: -3, height: 'float a=abs(p.x);return -14.+smoothstep(30.,340.,a)*60.;', surface: 'vec2 p=o.r.xz;vec2 q=fract(p/18.)-.5;float r=length(q);float an=atan(q.y,q.x);float g=smoothstep(.02,.0,abs(r-.38))+smoothstep(.03,.0,abs(fract(an*1.9099)-.5))*step(.30,r)*step(r,.36);o.alb=vec3(.04,.012,.06);o.rough=.3;o.emi=vec3(1.,.3,.12)*g*.35*(.4+uMem.y);' });
    // Pillars of stacked minutes
    w.props({ count: 60, loop: 600, geo: (k) => { for (let i = 0; i < 6; i++) { k.cyl(2.2, 2.2, 3.4, { p: [0, i * 4, 0], c: 0x3a0a18, m: M.gloss }, 22); k.torus(2.25, 0.16, { p: [0, i * 4 + 1.9, 0], r: [Math.PI / 2, 0, 0], c: 0xffc21a, m: M.glow(1.4) }, 6, 28); } }, place: (_i, r) => ({ s: r.range(0, 600), x: r.sign() * r.range(16, 90), y: -14, k: r.range(0.8, 2), yaw: r.range(0, 6) }), vert: 'float i=floor((p.y+1.8)/4.);p.xz=rot(uTime*(.5+i*.2)*(mod(i,2.)*2.-1.))*p.xz;p.x+=sin(uTime+i+sd.x*9.)*.5;' });
    w.weather({ count: 260, size: 0.1, box: [70, 40, 100], vel: [0, 2, 0], color: 0xffa040, power: 2 });
    w.skin('ring', {
      // Snooze
      geo: (k) => { k.cyl(2.3, 2.5, 0.35, { p: [0, 0.18, 0], c: 0x1a1a22, m: M.gloss }, 34); k.cyl(1.9, 1.9, 0.5, { p: [0, 0.5, 0], c: 0xff2a3a, m: M.glow(1.5) }, 34); k.torus(2.1, 0.08, { p: [0, 0.4, 0], r: [Math.PI / 2, 0, 0], c: 0xffffff, m: M.glow(2) }, 6, 40); for (let i = 0; i < 3; i++) k.torus(1.6 - i * 0.35, 0.05, { p: [0, 1.6 + i * 0.9, 0], r: [Math.PI / 2, 0, 0], c: 0xff2a3a, m: M.glow(2.4) }, 5, 30); },
      vert: 'if(p.y>1.2){p.y+=.3*sin(uTime*5.+p.y);p.xz=rot(uTime*2.)*p.xz;}else p.y*=1.+.2*sin(uTime*7.);',
    });
    w.skin('bar', { geo: (k, hw) => { for (const [r, y] of [[0.16, 0.75], [0.08, 0.35], [0.08, 1.05]] as const) k.cyl(r, r, hw * 2, { p: [0, y, 0], r: [0, 0, Math.PI / 2], c: 0xffc21a, m: M.glow(2.4) }, 8, 40); }, vert: 'p.y+=sin(p.x*3.-uTime*30.*(1.-uCalm*.7))*.16;p.z+=p.x*p.x*.03;' });
    w.skin('roller', { geo: (k) => { k.lathe([[0.001, 2.9], [0.4, 2.8], [0.8, 2.2], [1.1, 1.2], [1.6, 0.4], [1.65, 0.2], [1.3, 0.2]], { c: 0xffc21a, m: M.gold }, 26); k.ball(0.4, { p: [0, 0.3, 0], c: 0xff3a1a, m: M.glow(1.6) }, 12, 8); k.torus(0.32, 0.1, { p: [0, 3.0, 0], c: 0xffc21a, m: M.gold }, 6, 16); }, double: true, vert: 'p.xy=rot(sin(uTime*14.+b.y*9.)*.45)*p.xy;p.y+=.25*abs(sin(uTime*14.+b.y*9.));' });
  },
});
