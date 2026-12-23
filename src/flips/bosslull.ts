import * as THREE from 'three';
import { clamp, damp } from '../core/math';
import { M } from '../render/kit';
import { lull, type Lull } from '../render/lull';
import type { World } from '../render/world';
import type { Sim } from '../sim/sim';
import { metres, trail } from '../sim/spawner';
import { defineFlip } from './types';

const actors = new WeakMap<World, Lull>();
const P = new THREE.Vector3();
const Q = new THREE.Quaternion();
const E = new THREE.Euler();

/** The end of the fifth night. No more disguises: this is what has been pulling all along. */
export default defineFlip({
  id: 'bosslull',
  name: 'The Lull',
  tagline: 'it only ever wanted it to be quiet',
  twist: 'Drive through the lit windows. Every one is something she said, and it hits. Jump the strings, mind the hands.',
  kind: 'boss',
  story: true,
  order: 104,
  duration: [60, 70],
  car: 'dreamer',
  palette: { sunDir: [0.1, 0.75, -0.65], sun: 0xb8c2ff, sunPower: 0.9, ambient: 0.95, fog: 0x05030f, fogTint: 0.55, fogFar: 260, hazard: 0x8f7bff, edge: 0x7a6cff, accent: 0xffc46a, road: 0x0c0a18 },
  look: { shadows: 0x3a2ad0, highlights: 0xffe9d0, tint: 0.28, bloom: 0.8, contrast: 1.16, saturation: 1.05, vignette: 0.55, rays: 0.4, aberration: 1.2 },
  sky: `float up=d.y;vec3 c=mix(vec3(.003,.002,.012),vec3(.020,.015,.075),smoothstep(-.5,1.,up));vec3 z=normalize(vec3(.1,.75,-.65));float r=acos(clamp(dot(d,z),-1.,1.));float a=atan(d.x,-d.z);
    // The way up. It widens with every hit.
    float R=.05+.42*uMem.z;float w=r+(.035*sin(a*9.+uTime*1.7)+.02*sin(a*23.-uTime*2.9))*R*2.;vec3 day=mix(vec3(.62,.70,1.),vec3(1.5,1.05,.62),uMem.z);c+=day*smoothstep(R,R*.5,w)*1.3+day*exp(-max(w-R,0.)*5.)*(.10+.30*uMem.z);
    float ray=pow(vn(vec2(atan(d.x-z.x,d.y-z.y)*7.,uTime*.25)),2.6);c+=day*ray*smoothstep(1.7,.1,r)*(.10+.30*uMem.z);
    float s=fbm(vec2(a*2.2-uTime*.05,up*3.+uTime*.12));c+=vec3(.12,.07,.50)*pow(s,3.)*.8*(1.-.6*uMem.z);return c+vec3(.30,.20,1.)*uMem.y*.25*smoothstep(.9,.0,abs(up));`,
  road: {
    halfWidth: 9, edge: 'rail', thickness: 0.4,
    shape: { yaw: 0.32, yawLen: 700, pitch: 0.10, pitchLen: 480, bank: 0.7 },
    // A ribbon of its veil at first. The quilt comes through as it loses hold.
    surface: `vec2 p=o.r.xz;float fr=vn(vec2(p.x*3.,p.y*.35));float th=smoothstep(.06,.0,abs(fract(p.x*.55+.25*sin(p.y*.05+uTime*.4))-.5)-.02);o.alb=mix(uRoadCol*.7,vec3(.05,.035,.14),fr);o.rough=.22+.2*fr;o.n=normalize(vec3((vn(p*vec2(2.2,.25))-.5)*.5,1.,(vn(p*vec2(1.,.4)+7.)-.5)*.3));
      float run=fract(p.y*.02-uTime*.9);o.emi=mix(vec3(.16,.09,.9),vec3(.45,.75,1.),smoothstep(.7,1.,run))*th*(.10+.9*smoothstep(.55,1.,run))*.8;
      vec2 id=floor(p/6.);vec2 q=fract(p/6.)-.5;float h=h21(id),h2=h21(id+31.);vec3 a=pal(h*.32+.78)*.4+.08,b=pal(h*.32+.9+h2*.2)*.25;vec2 u=q*22.;float pt=h2<.25?step(.5,fract(u.x*.32)):h2<.5?step(.5,fract((u.x+u.y)*.24)):h2<.75?smoothstep(.55,.45,length(fract(u*.24)-.5)*2.):step(.5,fract(floor(u.x*.24)*.5+floor(u.y*.24)*.5));
      float seam=min(.5-abs(q.x),.5-abs(q.y))*22.;vec3 qu=mix(a,b,pt)*(.45+.55*smoothstep(0.,1.4,seam));float on=smoothstep(1.02-uMem.z*1.1,.80-uMem.z*1.1,fbm(p*.09+3.));o.alb=mix(o.alb,qu,on);o.rough=mix(o.rough,.9,on);o.emi*=1.-on;
      float m=smoothstep(.12,.07,abs(abs(p.x)-3.))*step(.5,fract(p.y/9.));o.emi+=uAcc*m*.25;`,
  },
  music: { bpm: 128, root: 36, scale: 'phrygian', pad: 'choir', bass: 'saw', lead: 'glass', arp: 'fm', drums: 'taiko', density: 0.6, reverb: 0.7, chords: [0, 1, 5, 4] },
  spawn: {
    custom: (g: Sim, s: number) => {
      const r = g.flip.rng;
      const m = g.flip.mem;
      const lim = g.flip.def.road.halfWidth - 2;
      const n = (m['row'] = (m['row'] ?? 0) + 1);
      // It gets less careful the more it hurts.
      const fury = 1 - g.bossHp / Math.max(1, g.bossMax);
      if (n % 4 === 0) {
        const w = g.spawn('ring', s, r.range(-lim, lim) * 0.85, 0);
        w.tag = 9;
        w.h = 3.6;
        w.w = 2.1;
        trail(g, s - 30, w.x, 5);
        if (fury > 0.3 && r.chance(0.7)) g.spawn('slam', s - 9, clamp(w.x + r.sign() * 4.6, -lim, lim)).phase = r.range(0, 6.28);
        return metres(g, 1.1);
      }
      const roll = r.next();
      if (roll < 0.34) {
        // Strings across the road, one after the other
        const k = 1 + Math.round(fury * 2 * r.next());
        for (let i = 0; i < k; i++) g.spawn('bar', s + i * metres(g, 0.62), 0);
        return metres(g, 0.62 * (k - 1) + 0.95);
      }
      if (roll < 0.66) {
        const k = r.int(2, 3);
        for (let i = 0; i < k; i++) {
          const e = g.spawn('slam', s + i * metres(g, 0.42), r.range(-lim, lim));
          e.phase = r.range(0, 6.28);
          e.freq = 2.3 + fury * 1.1;
        }
        return metres(g, 0.42 * (k - 1) + 0.9);
      }
      if (roll < 0.86) {
        const side = r.sign();
        const hw = g.flip.def.road.halfWidth;
        g.spawn('wall', s, side * hw * 0.5);
        g.spawn('wall', s + metres(g, 0.85), -side * hw * 0.5);
        return metres(g, 1.7);
      }
      const e = g.spawn('mover', s, 0);
      e.amp = lim * 0.9;
      e.freq = 1.2 + fury;
      e.phase = r.range(0, 6.28);
      return metres(g, 0.95);
    },
  },
  captions: [],
  start(g) {
    g.summon(7);
  },
  pickup(e, g) {
    if (e.kind !== 'ring' || e.tag !== 9) return;
    // The window flies the rest of the way by itself.
    g.flip.mem['fly'] = g.flip.t + 0.5;
  },
  tick(g) {
    const m = g.flip.mem;
    if ((m['fly'] ?? -1) > 0 && g.flip.t >= (m['fly'] as number)) {
      m['fly'] = -1;
      m['hurt'] = g.flip.t;
      g.hurtBoss();
    }
    // It breathes in, and everything leans towards it.
    const pull = Math.sin(g.flip.t * 0.55);
    if (g.bossHp > 0) g.flip.force = pull * Math.abs(pull) * (6 + 9 * (1 - g.bossHp / Math.max(1, g.bossMax)));
  },
  update(w, dt) {
    const g = w.sim;
    const L = actors.get(w);
    if (!g || !L) return;
    const m = g.flip.mem;
    const t = w.view.flipTime;
    const since = t - (m['hurt'] ?? -9);
    const dead = g.bossHp <= 0 && g.bossMax > 0;
    const beaten = 1 - g.bossHp / Math.max(1, g.bossMax);
    w.mem.y = since < 0.9 ? 1 - since / 0.9 : 0;
    w.mem.z = damp(w.mem.z, beaten, 1.6, dt);
    w.mem.w = damp(w.mem.w, dead ? 1 : 0, 0.7, dt);
    const gone = w.mem.w;
    const near = 74 - Math.min(t, 2) * 8 - beaten * 8 + gone * 40;
    const sway = Math.sin(t * 0.5) * 7;
    const y = 12 + Math.sin(t * 0.8) * 1.8 + w.mem.y * 5 - gone * 16;
    const at = (x: number, h: number, s: number): THREE.Vector3 => {
      w.at(x, h, w.view.s + s, P, Q);
      E.setFromQuaternion(Q, 'YXZ');
      return P;
    };
    at(sway, y, near);
    const recoil = Math.sin(w.mem.y * 22) * w.mem.y;
    L.open = dead ? Math.max(0, 1 - gone * 3) : clamp(t * 1.2 - 0.6, 0, 1) * (1 - 0.7 * w.mem.y);
    L.glow = 0.9 + w.mem.y * 1.4 + beaten * 0.4;
    L.mouth = clamp(Math.sin(g.flip.t * 0.55) * 1.4 - 0.35, 0, 0.8) * (dead ? 0 : 1);
    L.hurt = Math.min(1, beaten * 0.9 + w.mem.y * 0.4);
    L.solid = 1 - gone;
    L.look.set(clamp((w.view.x - sway) * 0.08, -1, 1), -0.5);
    L.flow.set(Math.sin(t * 0.7) * 0.6, 0.6, 0.25 + w.mem.y);
    L.place(P.x, P.y, P.z, 10.5 * (1 - gone * 0.4), E.y + recoil * 0.4, E.x + 0.16 + w.mem.y * 0.3, E.z + Math.sin(t * 0.6) * 0.08 + recoil * 0.2);
    w.lamp(1, [P.x, P.y - 2, P.z + 11], 0x6a5cff, 90 + w.mem.y * 260, 60);
    // Two hands on either side of the road, working the strings
    for (const side of [0, 1] as const) {
      const o = side ? 1 : -1;
      const work = Math.sin(t * 1.7 + side * 2.4);
      const h = at(o * (17 + work * 2) + sway * 0.4, 7.5 + work * 2.6 - gone * 20, near - 16);
      L.hand(side, h.x, h.y, h.z, 7.5, [0.35 + E.x, E.y + o * -0.5, o * -0.25 + E.z], 0.45 + 0.3 * work, 0.9);
    }
    const c = at(w.view.x, 5, 6);
    w.lamp(0, [c.x, c.y, c.z], 0xffd9a0, 5, 40);
    const k = at(-20, 26, near - 26);
    w.lamp(2, [k.x, k.y, k.z], 0xb8c2ff, 260, 90);
    // The window on its way from the car to the face
    const shot = w.refs['shot'];
    const left = (m['fly'] ?? -1) - t;
    if (shot) {
      shot.visible = left > 0;
      if (left > 0) {
        const u = 1 - left / 0.5;
        w.pin(shot, w.view.x * (1 - u) + sway * u, 2 + (y - 2) * u + Math.sin(u * Math.PI) * 5, w.view.s + 4 + (near - 8) * u, 1.2 + u * 1.6, u * 9, 0, u * 2);
      }
    }
  },
  build(w) {
    actors.set(w, lull(w));
    const frame = { c: 0x5a3416, m: M.gloss };
    const window = (k: import('../render/kit').Kit): void => {
      for (const s of [-1, 1]) k.rbox(0.2, 3.1, 0.3, 0.06, { ...frame, p: [s * 1.2, 1.75, 0] });
      for (const y of [0.25, 3.25]) k.rbox(2.6, 0.2, 0.34, 0.06, { ...frame, p: [0, y, 0] });
      k.box(0.1, 2.9, 0.16, { ...frame, p: [0, 1.75, 0] });
      k.box(2.3, 0.1, 0.16, { ...frame, p: [0, 1.75, 0] });
      k.plane(2.3, 2.9, { p: [0, 1.75, 0], m: M.glow(1) });
    };
    const lit = 'if(vM.z>.7){vec2 q=o.l.xy-vec2(0.,1.75);float cu=smoothstep(.55,1.1,abs(q.x)+.07*sin(q.y*9.));o.alb=vec3(0.);o.emi=mix(vec3(2.6,1.45,.45),vec3(1.5,.42,.16),cu)*1.15;}';
    w.object({ geo: window, double: true, frag: `${lit}o.fog=.1;`, ready: (m) => { m.visible = false; w.refs['shot'] = m; } });
    w.skin('ring', { geo: (k) => { window(k); k.cyl(0.16, 1.4, 40, { p: [0, 21, 0], m: M.glow(0.5) }, 14, 1, true); }, double: true, vert: 'if(position.y<4.){p*=1.3;p.xz=rot(sin(uTime*1.1)*.25)*p.xz;}p.y+=.12*sin(uTime*2.+b.y*6.);', frag: `o.fog=.12;if(vM.z>.3&&vM.z<.7){float h=sat((o.l.y-4.)/36.);if(fract(gl_FragCoord.x*.5+gl_FragCoord.y*.25)>(1.-h)*.6)discard;o.alb=vec3(0.);o.emi=vec3(1.9,1.,.28)*(1.-h);}${lit}` });
    // Strings
    w.skin('bar', { geo: (k, hw) => { for (const [r, y] of [[0.07, 0.82], [0.045, 0.5], [0.045, 0.2]] as const) k.cyl(r, r, hw * 2, { p: [0, y, 0], r: [0, 0, Math.PI / 2], c: 0xb8b0ff, m: M.glow(3) }, 7, 40); for (const s of [-1, 1]) k.lathe([[0.3, 0], [0.18, 0.4], [0.1, 1.2], [0.2, 1.5], [0.001, 1.6]], { p: [s * hw, 0, 0], c: 0xd9d4e6, m: M.gloss }, 14); }, vert: 'float md=1.-pow(abs(p.x)/uHw,2.);if(aMat.z>1.){p.y+=sin(uTime*60.*(1.-uCalm*.8)+p.x*2.)*.05*md;p.z+=cos(uTime*51.*(1.-uCalm*.8)+p.x*3.)*.07*md;}' });
    // A fist, coming down
    const porcelain = 'if(vM.z<.5){float n=fbm(o.l*2.);o.alb=mix(vec3(.72,.70,.80),vec3(.90,.88,.93),n);o.rough=.18;vec3 v=voro(o.l.xy*1.7+o.l.z);float cr=smoothstep(.05,.01,v.y)*step(.5,vn(o.l*1.6));o.alb*=1.-.6*cr;o.emi+=vec3(.3,.2,1.)*cr*(.4+3.*uMem.z);}';
    w.skin('slam', { geo: (k) => { const c = { c: 0xd9d4e6, m: M.gloss }; k.rbox(2.6, 1.9, 2.3, 0.6, { ...c, p: [0, 1.3, 0] }, 5); for (let i = 0; i < 4; i++) { k.capsule(0.36, 1.0, { ...c, p: [-0.98 + i * 0.65, 0.95, 1.05], r: [0.1, 0, 0] }, 6, 12); k.ball(0.4, { ...c, p: [-0.98 + i * 0.65, 1.95, 0.95] }, 14, 10); } k.capsule(0.36, 1.1, { ...c, p: [0.2, 0.75, 1.5], r: [0, 0, 1.35] }, 6, 12); k.cyl(0.72, 0.85, 9, { ...c, p: [0, 6.4, -0.2] }, 18); k.torus(0.92, 0.12, { p: [0, 2.45, -0.1], r: [Math.PI / 2, 0, 0], c: 0x8f7bff, m: M.glow(2.4) }, 8, 30); for (let i = 0; i < 9; i++) k.box(0.4, 2.6, 0.05, { p: [Math.cos(i * 0.7) * 0.86, 4.6 - (i % 3) * 0.4, Math.sin(i * 0.7) * 0.86 - 0.2], r: [0, -i * 0.7 + 1.57, 0], c: 0x0d0a1e, m: M.satin }); }, frag: `if(o.alb.b>.5)${porcelain}` });
    // Its veil, drawn across half the road
    w.skin('wall', { double: true, geo: (k, hw) => { for (let i = 0; i < 9; i++) k.slab(hw / 8, 5.2, 0.05, 2, 12, 1, { p: [-hw / 2 + ((i + 0.5) * hw) / 9, 2.6, (i % 2) * 0.25], c: 0x0d0a1e, m: M.satin }); }, vert: 'float h=p.y/5.;p.z+=sin(uTime*3.+p.x*2.+p.y*1.3+b.y*9.)*.4*(1.-h*.6);p.x+=sin(uTime*2.1+p.y*1.7+floor(p.x*2.)*2.)*.16*(1.-h);', frag: 'float st=vn(vec2(o.l.x*4.,o.l.y*3.));if(o.l.y<.5*st)discard;float ed=smoothstep(.10,.0,abs(fract(o.l.x*1.0)-.5)-.40);o.alb=mix(vec3(.012,.008,.03),vec3(.06,.04,.16),st);o.emi=mix(vec3(.10,.06,.7),vec3(.3,.5,1.2),o.l.y*.2)*(.10+.5*ed);' });
    // Little faces that go from side to side
    w.skin('mover', { geo: (k) => { k.ball(1.25, { p: [0, 1.5, 0], s: [0.8, 1.12, 0.45], c: 0xd9d4e6, m: M.gloss }, 30, 22); }, vert: 'p.xy=rot(sin(uTime*2.+b.y*9.)*.2)*p.xy;p.y+=.2*sin(uTime*3.+b.y*6.);', frag: `if(o.l.z>0.){vec2 q=vec2(o.l.x/1.,(o.l.y-1.5)/1.4);vec2 e=vec2(abs(q.x)-.32,q.y-.08);float k=sat(1.-e.x*e.x/.035);float in_=smoothstep(.0,.02,.12*sqrt(k)-abs(e.y));float r=length(e);${porcelain}o.alb=mix(o.alb,vec3(.01),in_);o.emi=mix(o.emi,mix(vec3(.25,.14,1.),vec3(.6,.9,1.),.5+.5*sin(r*60.-uTime*8.))*2.2,in_*smoothstep(.13,.11,r));}` });
    // Everything she told him, hanging in the dark
    w.props({
      count: 90, loop: 560, double: true, geo: window,
      place: (_i, r) => ({ s: r.range(0, 560), x: r.sign() * r.range(16, 95), y: r.range(-22, 40), k: r.range(0.7, 2.6), yaw: r.range(-0.8, 0.8) }),
      vert: 'p.y-=1.75;p.xy=rot((sd.x-.5)*1.4+sin(uTime*.5+sd.y*9.)*.2)*p.xy;p.y+=1.75;a.z+=sin(uTime*.4+sd.z*9.)*2.;', frag: `${lit}if(vM.z>.7)o.emi*=.18+.95*step(1.-uMem.z*.95-.05,o.sd.y);`,
    });
    w.props({
      count: 40, loop: 520, blend: 'add', double: true, bendy: true, geo: (k) => k.cyl(0.05, 0.05, 90, { p: [0, 45, 0] }, 5, 12, true),
      place: (_i, r) => ({ s: r.range(0, 520), x: r.sign() * r.range(10.5, 60), y: -14, yaw: 0 }),
      vert: 'p.x+=sin(p.y*.12+uTime*1.3+sd.x*9.)*.5;p*=1.-step(sd.y,uMem.z*.9);', frag: 'float run=fract(o.l.y*.03-uTime*.6+o.sd.x);o.alb=vec3(0.);o.metal=0.;o.rough=1.;o.emi=mix(vec3(.2,.12,1.),vec3(.5,.85,1.),run)*(.15+smoothstep(.8,1.,run))*.9;',
    });
    w.terrain({ width: 300, columns: 60, sink: -2, height: 'float a=abs(p.x);return -13.+6.*sin(p.x*.05+uTime*.3)*sin(p.y*.03)+smoothstep(60.,300.,a)*40.;', surface: 'vec2 p=o.r.xz;float n=fbm(vec2(p.x*.05,p.y*.02)+uTime*.03);float l=smoothstep(.05,.0,abs(fract(n*7.)-.5)-.02);o.alb=vec3(.012,.009,.035);o.rough=.3;o.emi=mix(vec3(.12,.07,.7),vec3(.9,.5,.2),uMem.z)*l*.28;' });
    w.weather({ count: 300, size: 0.07, box: [70, 40, 90], vel: [0, 3, 0], color: 0xa9b4ff, power: 1.6, stretch: 1.6 });
  },
});
