import { damp } from '../core/math';
import { M, type Kit } from '../render/kit';
import { defineFlip } from './types';

const BONE = 0xe9dcc0;

/** Everything of the old lady but the jaw. Head at -z, about fourteen metres long. */
function skeleton(k: Kit): void {
  const c = { c: BONE, m: M.satin };
  const spine: [number, number, number][] = [[0, 5.6, -4.6], [0, 5.3, -3], [0, 4.9, -1], [0, 4.7, 1], [0, 4.6, 3], [0, 4.5, 5.5], [0, 4.6, 8], [0, 5.0, 10.5]];
  k.tube(spine, 0.17, c, 60, 8);
  for (let i = 0; i < 26; i++) {
    const t = i / 25;
    const z = -4.6 + t * 15;
    const y = 5.6 - 1.15 * Math.sin(Math.min(1, t * 1.4) * 1.4) + Math.max(0, t - 0.6) * 1.6;
    k.rbox(0.44 * (1 - t * 0.75), 0.5 * (1 - t * 0.6), 0.32, 0.1, { ...c, p: [0, y, z] });
    k.cone(0.09, 0.7 * (1 - t * 0.7), { ...c, p: [0, y + 0.5 * (1 - t * 0.6), z + 0.1], r: [0.5, 0, 0] }, 6);
  }
  for (const s of [-1, 1]) {
    for (let i = 0; i < 8; i++) {
      const z = -2.6 + i * 0.62;
      const b = Math.sin(((i + 1.2) / 9.5) * Math.PI);
      k.tube([[0, 5, z], [s * 1.2 * b, 4.6, z + 0.1], [s * 1.35 * b, 3.4, z + 0.2], [s * 0.5 * b, 2.5, z + 0.25]], 0.08, c, 16, 6);
    }
    // Hips, and arms that never were much use
    k.ext([[-0.9, 0], [-0.2, 0.9], [0.9, 0.5], [0.6, -0.5], [-0.3, -0.4]], 0.16, 0.05, { ...c, p: [s * 0.55, 4.7, 2.8], r: [0, Math.PI / 2, 0] });
    k.tube([[s * 0.8, 3.6, -2.4], [s * 0.9, 2.9, -2.9], [s * 0.85, 2.6, -3.5]], 0.08, c, 10, 6);
    for (const o of [-0.1, 0.1]) k.cone(0.05, 0.4, { ...c, p: [s * 0.85 + o, 2.5, -3.75], r: [-1.7, 0, 0] }, 6);
  }
}

function leg(k: Kit, s: number): void {
  const c = { c: BONE, m: M.satin };
  k.lathe([[0.2, 0], [0.13, 0.3], [0.12, 1.5], [0.2, 1.8]], { ...c, p: [s * 0.8, 4.4, 2.8], r: [Math.PI - 0.55, 0, 0] }, 10);
  k.lathe([[0.17, 0], [0.1, 0.3], [0.09, 1.6], [0.15, 1.9]], { ...c, p: [s * 0.8, 2.85, 1.9], r: [Math.PI + 0.7, 0, 0] }, 10);
  k.lathe([[0.13, 0], [0.09, 0.3], [0.1, 1.1], [0.12, 1.3]], { ...c, p: [s * 0.8, 1.4, 3.05], r: [Math.PI - 0.35, 0, 0] }, 10);
  for (const x of [-0.32, 0, 0.32]) k.tube([[s * 0.8, 0.22, 2.6], [s * 0.8 + x * 0.8, 0.2, 2.1], [s * 0.8 + x * 1.5, 0.06, 1.5]], 0.075, c, 8, 6);
}

export default defineFlip({
  id: 'bones',
  name: 'Please Do Not Feed the Exhibits',
  tagline: 'the museum closes at five. it is ten to two',
  twist: 'She has been extinct for a long time and she is starving. She comes in rushes: hold the boost to stay ahead, hammer it to get away.',
  order: 6.5,
  car: 'cart',
  palette: { sunDir: [0.35, 0.7, -0.5], sun: 0xc8dcff, sunPower: 1.25, ambient: 0.85, fog: 0x141c2a, fogTint: 0.45, fogFar: 210, hazard: 0xffa21f, edge: 0xe8c88a, accent: 0xffd08a, road: 0x3a3f4a },
  look: { exposure: 0.9, shadows: 0x2a4a8a, highlights: 0xffe6c0, tint: 0.34, bloom: 0.5, contrast: 1.2, saturation: 0.98, vignette: 0.55, rays: 0.6 },
  sky: `float y=d.y,a=atan(d.x,-d.z);vec3 c=mix(vec3(.07,.09,.13),vec3(.03,.04,.07),smoothstep(0.,.6,y));
    // A glass roof with the moon behind it
    if(y>.12){vec2 q=d.xz/y*1.4;vec2 f=abs(fract(q)-.5);float bar=smoothstep(.46,.48,max(f.x,f.y));vec3 n=mix(vec3(.10,.16,.30),vec3(.03,.05,.12),y);float m=acos(clamp(dot(d,uSunDir),-1.,1.));n+=vec3(1.4,1.6,2.)*smoothstep(.11,.10,m)+vec3(.35,.45,.7)*exp(-m*4.);n+=stars(d,90.,.05);c=mix(n,vec3(.015,.018,.025),bar);}return c;`,
  road: {
    halfWidth: 9, edge: 'rail', thickness: 0.3,
    shape: { yaw: 0.6, yawLen: 480, pitch: 0.09, pitchLen: 360, bank: 0.6 },
    surface: `vec2 p=o.r.xz;vec2 g=p/3.;vec2 id=floor(g);vec2 f=fract(g);float ck=mod(id.x+id.y,2.);float mv=fbm(p*.7+h22(id)*7.);float ve=smoothstep(.04,.0,abs(fract(mv*3.)-.5)-.02);vec3 dark=vec3(.035,.045,.06),lite=vec3(.55,.53,.49);o.alb=mix(dark,lite,ck)*(.8+.35*mv);o.alb=mix(o.alb,ck>.5?vec3(.32,.31,.32):vec3(.22,.24,.27),ve*.5);
      float gr=smoothstep(.0,.012,min(min(f.x,1.-f.x),min(f.y,1.-f.y)));o.alb*=.4+.6*gr;o.rough=mix(.5,.09,gr);
      // Her shadow comes first
      float sh=smoothstep(3.6,1.4,abs(p.x-uCar.x*.6))*smoothstep(34.,6.,p.y-uCar.z)*uMem.x;o.alb*=1.-.75*sh;o.emi*=1.-.6*sh;`,
  },
  physics: { boost: 1.55 },
  music: { bpm: 122, root: 38, scale: 'phrygian', pad: 'choir', bass: 'fm', lead: 'reed', arp: 'pluck', drums: 'taiko', density: 0.5, reverb: 0.65, chords: [0, 1, 3, 1] },
  spawn: { weights: { single: 2.2, pair: 2.4, gate: 2.2, slalom: 2, hurdle: 2, motes: 2.6, pads: 1.8, ramp: 1.4, wall: 1.4 } },
  captions: ['Running is not permitted in the galleries.', 'She was the largest thing in the county, twice.', 'The label says EXTINCT. Somebody has added a question mark.', 'The gift shop is also this way.'],
  start(g) {
    // She is already there when he looks round.
    g.flip.mem['gap'] = 0.16;
  },
  tick(g, dt) {
    // 1 is a safe lead, 0 is teeth.
    const m = g.flip.mem;
    const c = g.car;
    const t = g.flip.t;
    const pace = c.speed / g.flip.nominal;
    // She comes in rushes. Between them holding the boost is enough; in a rush only quick hands get him away.
    const rush = Math.max(0, Math.sin((t - 6) * 0.78)) ** 2;
    m['rush'] = t < 5 ? 0 : rush;
    // She changes sides while she is out of sight.
    if ((m['gap'] ?? 1) > 0.7) m['side'] = Math.floor(t / 8.06) % 2 ? 1 : -1;
    const gain = t < 5 ? 0.1 + Math.max(0, pace - 1) * 0.3 : Math.max(-0.27, (pace - 1.42 - 2 * rush) * 0.36);
    m['gap'] = Math.min(1, Math.max(t < 5 ? 0.12 : 0, (m['gap'] ?? 1) + gain * dt));
    const step = Math.floor(t * 2.3);
    if (step !== m['step']) {
      m['step'] = step;
      if ((m['gap'] ?? 1) < 0.62) g.events.push({ type: 'cue', name: 'thud', x: c.x, s: c.s - 8, y: 0 });
    }
    if ((m['gap'] ?? 1) <= 0 && c.invuln <= 0 && g.delirium <= 0) {
      m['gap'] = 1;
      m['bite'] = t;
      c.invuln = 2.4;
      c.speed *= 0.75;
      g.events.push({ type: 'cue', name: 'bite' });
      g.hurt();
    }
  },
  update(w, dt) {
    const g = w.sim;
    const [body, skull, jaw, l, r] = ['body', 'skull', 'jaw', 'legL', 'legR'].map((n) => w.refs[n]);
    if (!g || !body || !skull || !jaw || !l || !r) return;
    const gap = g.flip.mem['gap'] ?? 1;
    const since = w.view.flipTime - (g.flip.mem['bite'] ?? -9);
    w.mem.x = damp(w.mem.x, 1 - gap, 3, dt);
    const t = w.view.flipTime;
    const run = t * 7.2;
    // Out of sight most of the time. When she catches up she comes past the camera on one side, and leans in.
    const near = 1 - gap;
    const reach = near < 0.45 ? 0 : (near - 0.45) / 0.55;
    const snap = since < 0.35 ? 1 - since / 0.35 : 0;
    const side = g.flip.mem['side'] ?? -1;
    const bob = Math.abs(Math.sin(run)) * 0.5;
    const k = 1.5;
    const hs = w.view.s - 20 + near * near * 27 + Math.sin(t * 1.7) * 0.8;
    const x = w.view.x * (0.35 + 0.35 * reach) + side * (8.6 - 3.6 * reach - 2.4 * snap) + Math.sin(t * 0.9) * 0.5;
    const s = hs - 8.2;
    w.pin(body, x + side * 0.8, bob - 0.4, s, k, 0, 0.06, Math.sin(run) * 0.04);
    w.pin(l, x, -0.3, s, k, 0, Math.sin(run) * 0.5, 0);
    w.pin(r, x, -0.3, s, k, 0, -Math.sin(run) * 0.5, 0);
    const lean = reach;
    const hy = 7.2 + bob - lean * 2.2 - snap * 1.4;
    const yaw = side * (0.12 + 0.55 * lean) + Math.sin(t * 1.3) * 0.08;
    w.pin(skull, x, hy, hs, k * 1.25, yaw, -0.12 - lean * 0.12, 0);
    w.pin(jaw, x, hy, hs, k * 1.25, yaw, -0.12 - lean * 0.12 + (0.15 + 0.45 * lean + 0.1 * Math.sin(t * 5)) * (1 - snap), 0);
  },
  build(w) {
    const bone = 'o.alb*=.7+.5*fbm(o.l*2.2);o.alb=mix(o.alb,vec3(.25,.17,.09),smoothstep(.55,.8,fbm(o.l*4.+3.))*.5);o.fog=.4;';
    const add = (name: string, geo: (k: Kit) => void): void => w.object({ geo, frag: bone, ready: (m) => (w.refs[name] = m) });
    add('body', skeleton);
    add('legL', (k) => leg(k, 1));
    add('legR', (k) => leg(k, -1));
    const teeth = (k: Kit, y: number, up: number): void => { for (let i = 0; i < 9; i++) for (const s of [-1, 1]) k.cone(0.06, 0.34 + (i % 3) * 0.08, { p: [s * (0.24 + i * 0.022), y, -2.15 + i * 0.2], r: [up > 0 ? 0 : Math.PI, 0, 0], c: 0xfff6e0, m: M.gloss }, 6); };
    add('skull', (k) => {
      const c = { c: BONE, m: M.satin };
      k.loft([{ z: 0.5, w: 0.3, y0: 0.0, y1: 0.7 }, { z: 0, w: 0.52, y0: 0.05, y1: 0.95 }, { z: -0.6, w: 0.5, y0: 0.05, y1: 0.95 }, { z: -1.4, w: 0.38, y0: 0.02, y1: 0.66 }, { z: -2.2, w: 0.28, y0: 0.04, y1: 0.44 }, { z: -2.45, w: 0.14, y0: 0.1, y1: 0.32 }], c, 20, 5);
      for (const s of [-1, 1]) { k.ball(0.24, { p: [s * 0.45, 0.62, -0.42], c: 0x060403, m: M.matte }, 14, 10); k.ball(0.07, { p: [s * 0.55, 0.62, -0.46], c: 0xffa21f, m: M.glow(5) }, 8, 6); k.ball(0.2, { p: [s * 0.36, 0.45, -1.15], s: [0.6, 1, 1.4], c: 0x060403, m: M.matte }, 10, 8); k.rbox(0.2, 0.14, 0.7, 0.06, { ...c, p: [s * 0.42, 0.92, -0.45] }); }
      teeth(k, -0.12, -1);
    });
    add('jaw', (k) => { k.loft([{ z: 0.3, w: 0.36, y0: -0.3, y1: 0.0 }, { z: -0.6, w: 0.36, y0: -0.42, y1: -0.16 }, { z: -1.5, w: 0.27, y0: -0.42, y1: -0.22 }, { z: -2.3, w: 0.15, y0: -0.36, y1: -0.22 }], { c: BONE, m: M.satin }, 18, 5); teeth(k, -0.12, 1); });
    // Columns, arches, a gallery on both sides
    w.props({
      count: 60, loop: 480, fixed: true,
      geo: (k) => { const c = { c: 0xb8b0a0, m: M.matte }; k.lathe([[1.5, 0], [1.5, 0.6], [1.15, 0.9], [1.0, 1.4], [0.92, 12.5], [1.05, 13], [1.5, 13.6], [1.6, 14.2]], { ...c }, 22); k.torus(7.6, 0.75, { ...c, p: [7.6, 14.4, 0], s: [1, 1.1, 1] }, 8, 26, Math.PI); k.box(17, 1.2, 2.2, { ...c, p: [7.6, 23.4, 0] }); },
      place: (i) => ({ s: Math.floor(i / 2) * 16, x: i % 2 ? 14 : -14, y: -0.4, yaw: Math.PI / 2 }),
      frag: 'if(o.l.y<13.&&o.l.y>1.4&&abs(o.l.x)<1.2){float an=atan(o.l.z,o.l.x);o.alb*=.72+.28*smoothstep(-.6,.6,cos(an*18.));}o.alb*=.75+.35*fbm(o.l*.9);',
    });
    // Glass cases with the light still on
    w.props({
      count: 64, loop: 448,
      geo: (k) => { k.rbox(3.4, 1.4, 2.4, 0.1, { p: [0, 0.7, 0], c: 0x2a1c14, m: M.gloss }); for (const x of [-1.6, 1.6]) for (const z of [-1.1, 1.1]) k.box(0.09, 2.8, 0.09, { p: [x, 2.8, z], c: 0xe8c88a, m: M.gold }); k.box(3.4, 0.12, 2.4, { p: [0, 4.24, 0], c: 0xe8c88a, m: M.gold }); k.box(2.8, 0.05, 1.8, { p: [0, 4.16, 0], c: 0xfff0d0, m: M.glow(2.6) }); k.torus(0.62, 0.26, { p: [-0.6, 2.2, 0], r: [0.4, 0.6, 0], c: 0xc98a4a, m: M.satin }, 10, 24); for (let i = 0; i < 14; i++) k.ball(0.34 * (1 - i / 16), { p: [0.7 + Math.cos(i * 0.62) * 0.55 * (1 - i / 16), 1.75 + i * 0.05, Math.sin(i * 0.62) * 0.55 * (1 - i / 16)], c: i % 2 ? 0xd8b48a : 0xf0d8b4, m: M.pearl }, 10, 8); },
      place: (i, r) => ({ s: Math.floor(i / 2) * 14 + 7, x: (i % 2 ? 1 : -1) * r.range(18, 27), y: -0.4, k: r.range(0.95, 1.5), yaw: r.pick([0, 1.57]) }),
    });
    // Paintings that follow you round the room
    w.props({
      count: 46, loop: 460, geo: (k) => { k.rbox(6.4, 8, 0.4, 0.14, { c: 0xd8a84a, m: M.gold }); k.box(5.2, 6.8, 0.46, { c: 0xffffff, m: M.satin }); },
      place: (i, r) => ({ s: Math.floor(i / 2) * 20 + 8, x: i % 2 ? 31 : -31, y: r.range(7, 10), k: r.range(0.8, 1.2), yaw: i % 2 ? -Math.PI / 2 : Math.PI / 2 }),
      frag: `if(vM.x<.5){vec2 q=o.l.xy/vec2(2.6,3.4);vec3 bg=pal(o.sd.x*.4+.55)*.14+.03;o.alb=bg*(.6+.8*fbm(q*3.+o.sd.xy*9.));float hd=length((q-vec2(0.,.25))*vec2(1.25,1.));float bd=length((q-vec2(0.,-.95))*vec2(.75,1.));vec3 sk=vec3(.62,.44,.32);o.alb=mix(o.alb,pal(o.sd.y)*.2+.05,smoothstep(.62,.58,bd));o.alb=mix(o.alb,sk,smoothstep(.36,.33,hd));o.alb=mix(o.alb,pal(o.sd.z*.3)*.12,smoothstep(.40,.37,length((q-vec2(0.,.42))*vec2(1.15,1.4)))*step(.38,q.y));
        float lk=clamp((uCar.z-o.r.z)*.05*sign(o.l.x+9.),-1.,1.);for(int i=-1;i<=1;i+=2){vec2 e=q-vec2(float(i)*.12,.27);float w=smoothstep(.065,.055,length(e*vec2(1.,1.5)));float pu=smoothstep(.03,.022,length(e-vec2(lk*.028,0.)));o.alb=mix(o.alb,mix(vec3(.9),vec3(.02),pu),w);}o.alb=mix(o.alb,vec3(.35,.08,.07),smoothstep(.016,.006,abs(q.y-.06-.02*cos(q.x*22.)))*step(abs(q.x),.10));o.rough=.35;}`,
    });
    w.terrain({ width: 70, columns: 30, sink: -0.35, height: 'return -.4+smoothstep(30.,33.,abs(p.x))*26.;', surface: 'vec2 p=o.r.xz;if(abs(p.x)<30.){vec2 g=floor(p/3.);o.alb=mix(vec3(.10,.07,.05),vec3(.16,.11,.07),mod(g.x+g.y,2.))*(.7+.5*fbm(p*vec2(.5,2.)));o.rough=.3;}else{o.alb=vec3(.16,.05,.06)*(.7+.4*vn(vec2(p.y*2.,o.r.y*2.)));o.rough=.95;}' });
    // Moonlight in bars
    w.props({ count: 24, loop: 480, fixed: true, blend: 'add', double: true, geo: (k) => k.slab(5.5, 46, 0.05, 1, 1, 1, { p: [0, 20, 0], r: [0, 0, 0.42] }), place: (i) => ({ s: i * 20, x: i % 2 ? 6 : -3, y: -0.4, yaw: 0.35 }), frag: 'float e=smoothstep(2.75,1.2,abs(o.l.x*cos(.42)+(o.l.y-20.)*sin(.42)));o.alb=vec3(0.);o.metal=0.;o.rough=1.;o.emi=vec3(.42,.56,.95)*.055*e*smoothstep(0.,14.,o.l.y);' });
    w.weather({ count: 240, size: 0.035, box: [44, 26, 70], vel: [0.12, 0.05, 0.1], color: 0xd8e4ff, power: 0.8 });
    w.skin('block', { geo: (k) => { k.rbox(2.2, 1.0, 2.0, 0.08, { p: [0, 0.5, 0], c: 0x5a5248, m: M.matte }); k.loft([{ z: 0.7, w: 0.2, y0: 1.0, y1: 1.5 }, { z: 0.2, w: 0.55, y0: 1.0, y1: 2.0 }, { z: -0.4, w: 0.46, y0: 1.0, y1: 1.85 }, { z: -0.85, w: 0.2, y0: 1.05, y1: 1.5 }], { c: BONE, m: M.satin }, 16, 4); for (const s of [-1, 1]) { k.ball(0.17, { p: [s * 0.3, 1.58, -0.62], c: 0x060403 }, 10, 8); k.tube([[s * 0.4, 1.75, 0], [s * 0.95, 2.1, -0.4], [s * 1.0, 2.5, -0.9]], 0.09, { c: BONE, m: M.satin }, 10, 7); } k.box(1.6, 0.2, 0.05, { p: [0, 0.55, 1.02], c: 0xffa21f, m: M.glow(1.4) }); } });
    w.skin('tower', { geo: (k) => { k.cyl(0.95, 1.05, 0.8, { p: [0, 0.4, 0], c: 0x5a5248, m: M.matte }, 18); k.lathe([[0.5, 0.8], [0.42, 2], [0.6, 3.4], [0.75, 4.6], [0.5, 5.3], [0.25, 5.6]], { c: 0xd8d4cc, m: M.satin }, 18); k.ball(0.46, { p: [0, 6.1, 0], s: [0.85, 1.1, 0.95], c: 0xd8d4cc, m: M.satin }, 18, 14); k.torus(1.05, 0.07, { p: [0, 0.8, 0], r: [Math.PI / 2, 0, 0], c: 0xffa21f, m: M.glow(2) }, 6, 26); } });
    w.skin('bar', { geo: (k, hw) => { for (let i = 0; i <= 5; i++) { const x = -hw + 0.4 + (i * (hw * 2 - 0.8)) / 5; k.lathe([[0.36, 0], [0.36, 0.08], [0.08, 0.16], [0.07, 0.92], [0.15, 1.0], [0.001, 1.1]], { p: [x, 0, 0], c: 0xe8c88a, m: M.gold }, 14); if (i < 5) { const n = (hw * 2 - 0.8) / 5; k.tube([[x, 0.86, 0], [x + n * 0.5, 0.52, 0], [x + n, 0.86, 0]], 0.09, { c: 0xffa21f, m: M.glow(1.1) }, 14, 7); } } } });
    w.skin('wall', { geo: (k, hw) => { k.rbox(hw - 0.3, 4.4, 0.4, 0.1, { p: [0, 2.2, 0], c: 0xd8a84a, m: M.gold }); k.box(hw - 1.1, 3.6, 0.5, { p: [0, 2.2, 0], c: 0x20140e, m: M.satin }); k.box(hw - 0.3, 0.12, 0.5, { p: [0, 0.2, 0], c: 0xffa21f, m: M.glow(2) }); }, frag: 'if(o.alb.r<.1&&abs(o.n.z)>.4){float n=fbm(o.l.xy*1.3+o.sd.x*9.);o.alb=pal(n*.8+o.sd.x)*.35*smoothstep(.2,.8,n);}' });
  },
});
