import { KEEPSAKES } from '../keepsakes';
import * as THREE from 'three';
import { defineFlip } from '../flips/types';
import { CARS } from '../render/cars';
import { M, type Kit, type Mat } from '../render/kit';
import { lull, strings, type Lull, type Strings } from '../render/lull';
import type { World } from '../render/world';
import { expression, person, ROBIN_IN_BED, WREN, type Actor } from './cast';
import { ease, wob } from './film';
import { bed } from './things';

/**
 * Wren's spare room. The bed stands along the back wall, his head to the right, her chair next to it. Everything the
 * dreams are made of is in here somewhere. The title screen, the scenes between the nights and the ending share it.
 */
export interface Room {
  robin: Actor;
  wren: Actor;
  lull: Lull;
  strings: Strings;
  /** 0 deep night, 1 sun on the bed. */
  dawn: THREE.IUniform<number>;
}
const rooms = new WeakMap<World, Room>();
export const roomOf = (w: World): Room => rooms.get(w) as Room;

export const BED: readonly [number, number] = [0.35, -0.72];
/** Where his head lies. */
export const HEAD: readonly [number, number, number] = [1.1, 0.84, -0.72];
const CLOTHS: Mat = [0, 0.95, 0, 0];

/** Quilt over a sleeping body: squares, seams, and the shape of him underneath. */
function blanket(): THREE.BufferGeometry {
  const NX = 74;
  const NZ = 60;
  const g = new THREE.PlaneGeometry(1, 1, NX, NZ);
  const p = g.getAttribute('position') as THREE.BufferAttribute;
  const col = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i) + 0.5; // feet to chest
    const v = p.getY(i) + 0.5; // wall side to room side
    const x = -1.0 + u * 1.34;
    const across = (v - 0.5) * 1.78;
    const over = Math.max(0, Math.abs(across) - 0.55);
    // Two legs under one quilt, wider and higher where the chest is, and a tent over the toes
    const k = Math.min(1, Math.max(0, (u - 0.5) / 0.35));
    const lump = 1 / (1 + Math.pow(Math.abs(across) / (0.215 + 0.05 * k), 5));
    const groove = 0.03 * Math.exp(-(across * across) / 0.002) * (1 - k);
    const toes = 0.12 * Math.exp(-((x + 0.9) ** 2) / 0.005) * Math.exp(-((Math.abs(across) - 0.1) ** 2) / 0.012);
    let y = 0.645 + lump * (0.225 + 0.075 * k) - groove * lump + toes;
    y += (Math.sin(x * 21 + across * 9) * 0.006 + Math.sin(x * 9 - across * 26) * 0.007) * (1 - lump * 0.4) + Math.sin(x * 5.3 + across * 3) * 0.008;
    if (u < 0.05) y -= (0.05 - u) * 4;
    // The sides fall over the edge of the mattress in folds
    const drop = Math.min(over, 0.36);
    const z = Math.sign(across) * (Math.min(Math.abs(across), 0.55) + (over > 0 ? 0.035 + Math.sin(x * 26) * 0.018 * Math.min(1, over * 8) : 0));
    y -= over > 0 ? drop * 1.0 + 0.02 * Math.min(1, over * 20) : 0;
    p.setXYZ(i, x + BED[0], y, z + BED[1]);
    col.set([u, v, 0], i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  // The plane was built facing +z with y up; laid flat its winding has to be turned.
  const idx = g.index as THREE.BufferAttribute;
  for (let i = 0; i < idx.count; i += 3) {
    const a = idx.getX(i + 1);
    idx.setX(i + 1, idx.getX(i + 2));
    idx.setX(i + 2, a);
  }
  g.computeVertexNormals();
  return g;
}

function armchair(k: Kit): void {
  const c = 0x5c6b4a;
  k.rbox(0.72, 0.2, 0.68, 0.08, { p: [0, 0.36, 0.02], c, m: CLOTHS }, 4);
  k.rbox(0.56, 0.13, 0.56, 0.06, { p: [0, 0.47, 0.06], c: 0x6b7a55, m: CLOTHS }, 4);
  k.rbox(0.74, 0.74, 0.2, 0.1, { p: [0, 0.75, -0.3], r: [-0.16, 0, 0], c, m: CLOTHS }, 5);
  for (const s of [-1, 1]) {
    k.rbox(0.17, 0.32, 0.66, 0.08, { p: [s * 0.37, 0.52, 0.0], c, m: CLOTHS }, 4);
    k.capsule(0.095, 0.44, { p: [s * 0.37, 0.66, 0.02], r: [Math.PI / 2, 0, 0], c, m: CLOTHS }, 6, 14);
    k.rbox(0.13, 0.4, 0.17, 0.06, { p: [s * 0.32, 0.95, -0.28], r: [-0.16, s * -0.4, 0], c, m: CLOTHS }, 4);
    for (const z of [-0.26, 0.28]) k.cyl(0.025, 0.018, 0.26, { p: [s * 0.29, 0.13, z], c: 0x4a2a16, m: M.gloss }, 10);
  }
}

function furniture(k: Kit): void {
  const wood = { c: 0x6a4026, m: M.satin };
  // Nightstand and what has gathered on it in five nights
  k.at([1.78, 0, -1.02], [0, 0, 0], 1, (q) => {
    q.rbox(0.46, 0.5, 0.4, 0.02, { ...wood, p: [0, 0.3, 0] });
    q.rbox(0.5, 0.03, 0.44, 0.012, { ...wood, p: [0, 0.565, 0] });
    for (const y of [0.2, 0.41]) q.rbox(0.38, 0.17, 0.02, 0.01, { c: 0x7a4c2e, m: M.satin, p: [0, y, 0.205] }), q.ball(0.014, { c: 0xd8b45a, m: M.gold, p: [0, y, 0.225] }, 10, 8);
    for (const x of [-1, 1]) for (const z of [-1, 1]) q.cyl(0.016, 0.012, 0.1, { ...wood, p: [x * 0.19, 0.03, z * 0.16] }, 8);
    q.lathe([[0.001, 0.58], [0.075, 0.585], [0.08, 0.6], [0.03, 0.63], [0.026, 0.7], [0.05, 0.75], [0.026, 0.82], [0.012, 0.9]], { c: 0x3f6a72, m: M.gloss, p: [0.06, 0, -0.06] }, 22);
    // Glass of water, thermometer, pills, clock at ten to two
    q.lathe([[0.001, 0.585], [0.028, 0.585], [0.033, 0.7], [0.031, 0.7], [0.027, 0.595]], { c: 0xbfe2ea, m: [0.2, 0.04, 0, 0], p: [-0.15, 0, 0.08] }, 18);
    q.capsule(0.006, 0.11, { c: 0xf2f2f2, m: M.gloss, p: [-0.04, 0.59, 0.14], r: [Math.PI / 2, 0, 0.9] }, 4, 8);
    q.rbox(0.05, 0.07, 0.03, 0.006, { c: 0xd8583a, m: M.satin, p: [-0.19, 0.615, -0.08] });
    q.at([-0.03, 0.64, 0.1], [0, -0.35, 0], 1, (c) => {
      c.cyl(0.05, 0.05, 0.03, { r: [Math.PI / 2, 0, 0], c: 0xb03a30, m: M.paint }, 24);
      c.disc(0.043, { p: [0, 0, 0.0165], c: 0xf6efe0, m: M.satin }, 24);
      c.box(0.004, 0.024, 0.003, { p: [-0.009, 0.007, 0.019], r: [0, 0, 1.03], c: 0x1a0c08 });
      c.box(0.003, 0.034, 0.003, { p: [0.0, 0.0, 0.019], c: 0x1a0c08 }), c.box(0.003, 0.034, 0.003, { p: [-0.012, 0.01, 0.019], r: [0, 0, 1.2], c: 0x1a0c08 });
      for (const s of [-1, 1]) c.dome(0.02, { p: [s * 0.028, 0.055, 0], r: [0, 0, s * -0.5], c: 0xd8b45a, m: M.gold }, 12, 6);
    });
  });
  // The long shelf over the bed, for what Wren finds
  k.rbox(2.12, 0.035, 0.24, 0.01, { ...wood, p: [1.44, 2.06, -1.26] });
  for (const x of [0.5, 1.44, 2.38]) k.box(0.03, 0.13, 0.19, { ...wood, p: [x, 1.985, -1.27] });
  // Shelf over his feet
  k.rbox(1.5, 0.035, 0.24, 0.01, { ...wood, p: [-1.75, 1.5, -1.25] });
  for (const x of [-2.3, -1.2]) k.box(0.03, 0.14, 0.2, { ...wood, p: [x, 1.42, -1.26] });
  for (let i = 0; i < 7; i++) k.rbox(0.035 + (i % 3) * 0.01, 0.2 + (i % 4) * 0.018, 0.15, 0.005, { p: [-2.42 + i * 0.052, 1.62 + (i % 4) * 0.009, -1.27], r: [0, 0, i === 6 ? -0.16 : 0], c: [0x7a2f2a, 0x2a4a6a, 0xc98a22, 0x3a5a44, 0x6a3a5a, 0xd8c8a0, 0x24303a][i] as number, m: M.satin });
  // Chest of drawers, basin, cloth
  k.rbox(0.9, 0.78, 0.44, 0.02, { ...wood, p: [-2.35, 0.42, -1.12] });
  for (const y of [0.22, 0.44, 0.66]) k.rbox(0.8, 0.18, 0.02, 0.01, { c: 0x7a4c2e, m: M.satin, p: [-2.35, y, -0.895] });
  k.lathe([[0.001, 0.81], [0.08, 0.815], [0.17, 0.9], [0.165, 0.9], [0.075, 0.83]], { c: 0xf2efe6, m: M.gloss, p: [-2.15, 0, -1.1] }, 24);
  k.rbox(0.2, 0.02, 0.12, 0.008, { c: 0x9fc0cc, m: CLOTHS, p: [-2.0, 0.905, -1.05], r: [0, 0.3, -0.35] });
  // Rug
  k.cyl(1.15, 1.15, 0.012, { p: [0.35, 0.006, 0.75], s: [1.35, 1, 0.8], c: 0x7a3a34, m: CLOTHS }, 44);
  k.torus(1.06, 0.02, { p: [0.35, 0.013, 0.75], r: [Math.PI / 2, 0, 0], s: [1.35, 0.8, 0.3], c: 0xe8d4a8, m: CLOTHS }, 6, 60);
  k.torus(0.8, 0.02, { p: [0.35, 0.013, 0.75], r: [Math.PI / 2, 0, 0], s: [1.35, 0.8, 0.3], c: 0x2a4a5a, m: CLOTHS }, 6, 60);
  // His boots, side by side, where she put them
  for (const x of [0, 0.13]) k.loft([{ z: -0.07, w: 0.036, y0: 0.0, y1: 0.16, n: 3 }, { z: 0, w: 0.042, y0: 0, y1: 0.13, n: 3 }, { z: 0.09, w: 0.046, y0: 0, y1: 0.07, n: 3 }, { z: 0.16, w: 0.03, y0: 0.005, y1: 0.045 }], { p: [-0.62 + x, 0.012, 0.12], r: [0, 0.12, 0], c: 0x7a3a20, m: M.gloss }, 16, 4);
  // Picture frames
  for (const [x, y, w, h, c] of [[1.35, 1.72, 0.34, 0.44, 0x4a6a7a], [1.78, 1.55, 0.26, 0.2, 0xc98a4a], [1.8, 1.84, 0.22, 0.26, 0x7a4a5a]] as const) {
    k.rbox(w + 0.05, h + 0.05, 0.025, 0.008, { ...wood, p: [x, y, -1.385] });
    k.box(w, h, 0.004, { p: [x, y, -1.37], c, m: M.satin });
    k.ball(Math.min(w, h) * 0.2, { p: [x - w * 0.12, y, -1.372], s: [1, 1.2, 0.1], c: 0xf0d8b0, m: M.satin }, 14, 10);
    k.ball(Math.min(w, h) * 0.16, { p: [x + w * 0.16, y - h * 0.05, -1.372], s: [1, 1.2, 0.1], c: 0xe8b88a, m: M.satin }, 14, 10);
  }
}

/** Which keepsakes are there, and when they arrived by the clock of the room. A new one drops in; `null` has not been seen yet. */
const arrived = new Map<string, number | null>();
export const shelf = {
  /** Only the bedroom behind the menus shows a toy arriving. Films are about something else. */
  live: false,
  onLand: (): void => {},
  /** `fresh` ones will fall into place the next time somebody looks. */
  put(ids: readonly string[], fresh = false): void {
    for (const id of ids) if (!arrived.has(id)) arrived.set(id, fresh ? null : -1e9);
  },
};

/** Height over its place, `age` seconds after it was let go. */
const drop = (age: number): number => (age < 0.32 ? Math.max(0, 0.5 - 4.9 * age * age) : 0.085 * Math.exp(-(age - 0.32) * 5) * Math.abs(Math.sin((age - 0.32) * 13)));

function setShelf(w: World, t: number): void {
  let wait = 0;
  for (const k of KEEPSAKES) {
    const name = `toy-${k.id}`;
    let at = arrived.get(k.id);
    if (at === null && shelf.live) arrived.set(k.id, (at = t + 0.7 + wait++ * 0.45));
    // Films have a clock of their own, far behind this one: what has arrived once is simply there.
    const age = at === undefined || at === null ? -1 : t < at - 8 ? 1e9 : t - at;
    w.show(name, age >= 0);
    if (age < 0) continue;
    const [x, y, z, size, yaw] = k.at;
    const before = landed.get(k.id) ?? false;
    if (!before && age > 0.32) {
      landed.set(k.id, true);
      if (age < 0.6) shelf.onLand();
    }
    w.place(name, x, y + (age < 3 ? drop(age) : 0), z, yaw + (age < 0.32 ? (0.32 - age) * 5 : 0), 0, 0, size);
  }
}
const landed = new Map<string, boolean>();

export const ROOM = defineFlip({
  id: 'film-room', name: '', tagline: '', twist: '', kind: 'scene', order: 902, car: 'dreamer',
  palette: { sunDir: [-0.55, 0.5, 0.65], sun: 0x8fa6c8, sunPower: 0.10, ambient: 0.55, fog: 0x0c0a10, fogTint: 0.9, fogFar: 40, hazard: 0xffffff, edge: 0xffffff, accent: 0xffc070, road: 0x05040a },
  look: { exposure: 1.02, shadows: 0x3a4a78, highlights: 0xffe0b4, tint: 0.24, bloom: 0.62, contrast: 1.08, saturation: 1.02, vignette: 0.5, grain: 0.7, rays: 0, aberration: 0.35 },
  sky: 'float y=d.y;vec3 c=mix(vec3(.10,.075,.06),vec3(.16,.13,.11),smoothstep(-.6,.8,y));c+=vec3(.55,.33,.15)*pow(max(dot(d,normalize(vec3(.75,.18,-.6))),0.),5.)*.9;c+=vec3(.16,.22,.38)*pow(max(dot(d,normalize(vec3(-.3,.25,-1.))),0.),10.)*(1.+uMem.w*3.);return c*(1.+uMem.w*1.3);',
  road: { halfWidth: 2, edge: 'soft', none: true, shape: { yaw: 0, yawLen: 600, pitch: 0, pitchLen: 400, bank: 0 }, surface: '' },
  music: { bpm: 60, root: 41, scale: 'major', pad: 'pad', bass: 'sub', lead: 'keys', drums: 'none' },
  build(w) {
    const dawn = { value: 0 };
    const lib = 'uniform float uDawn;';
    const uniforms = { uDawn: dawn };
    w.prop('shell', {
      lib, uniforms,
      geo: (k) => {
        k.box(6.4, 0.1, 4.6, { p: [-0.3, -0.05, 0.8], c: 0x8a5c38, m: M.satin });
        // Back wall around the window (x -0.95..0.15, y 1.15..2.2)
        const wall = { c: 0xb9a88a, m: M.matte };
        const box = (x0: number, x1: number, y0: number, y1: number): void => void k.box(x1 - x0, y1 - y0, 0.12, { ...wall, p: [(x0 + x1) / 2, (y0 + y1) / 2, -1.46] });
        box(-3.5, -0.95, 0, 2.7);
        box(0.15, 2.9, 0, 2.7);
        box(-0.95, 0.15, 0, 1.15);
        box(-0.95, 0.15, 2.2, 2.7);
        k.box(0.12, 2.7, 4.6, { ...wall, p: [2.6, 1.35, 0.8] });
        k.box(0.12, 2.7, 4.6, { ...wall, p: [-3.4, 1.35, 0.8] });
        k.box(6.4, 0.1, 4.6, { p: [-0.3, 2.72, 0.8], c: 0xe8e0d0, m: [0, 0.9, 0, 0.003] });
        k.box(6.2, 0.13, 0.03, { p: [-0.4, 0.065, -1.385], c: 0xe8dcc4, m: M.satin });
      },
      frag: `vec3 l=o.l;o.irid=0.;
        if(l.y<0.01){float b=floor(l.z*7.5);float g=fbm(vec2(l.x*1.4+b*7.,l.z*60.))*.5+fbm(vec2(l.x*9.+b*3.,l.z*140.))*.35;float gap=smoothstep(.012,.0,abs(fract(l.z*7.5)-.5)-.488);float bt=smoothstep(.004,.0,abs(fract(l.x*.55+h11(b)*3.)-.5)-.0);o.alb*=(.55+.75*g)*(.86+.28*h11(b+3.));o.alb*=1.-.75*smoothstep(.49,.5,abs(fract(l.z*7.5)-.5));o.rough=.32+.2*g;}
        else if(vM.w>.001){ // The ceiling needs painting. She started the week he stopped calling.
          float e=l.x+.6+.35*fbm(vec2(l.z*1.3,2.))+.10*sin(l.z*9.);float old=smoothstep(-.02,.02,e);o.alb=mix(vec3(.80,.79,.74),vec3(.50,.45,.38)*(.8+.3*fbm(l.xz*2.)),old);o.alb*=1.-.10*smoothstep(.02,.0,abs(e))*1.;}
        else if(abs(o.n.z)>.5&&l.y>.13||abs(o.n.x)>.5){ // wallpaper
          float a=abs(o.n.z)>.5?l.x:l.z;vec2 q=vec2(a/.19,l.y/.25);q.x+=mod(floor(q.y),2.)*.5;vec2 f=fract(q)-.5;float an=atan(f.y,f.x),r=length(f);float pet=smoothstep(.02,.0,r-.20-.07*cos(an*5.));float dot_=smoothstep(.02,.0,r-.07);
          o.alb=mix(vec3(.30,.36,.33),vec3(.38,.44,.40),step(.5,fract(a/.19)));o.alb=mix(o.alb,vec3(.62,.52,.36),pet*.55);o.alb=mix(o.alb,vec3(.66,.36,.26),dot_*.7);o.alb*=.86+.2*vn(l.xy*14.);o.rough=.9;
          if(l.y>2.28)o.alb=vec3(.72,.67,.56);o.alb*=1.-.4*smoothstep(.02,.0,abs(l.y-2.28));}`,
    });
    // Night, rain, a street lamp; later, morning
    w.prop('outside', {
      lib, uniforms, geo: (k) => k.plane(2.6, 2.0, { p: [-0.4, 1.7, -1.75], m: M.glow(1) }),
      frag: `vec2 q=o.l.xy-vec2(-.4,1.7);float t=uTime;vec3 n=mix(vec3(.030,.045,.085),vec3(.012,.018,.040),smoothstep(-.6,.7,q.y));float cl=fbm(vec2(q.x*2.+t*.02,q.y*3.));n+=vec3(.05,.06,.09)*smoothstep(.5,.9,cl);
        float mo=length(q-vec2(-.18,.36));n+=vec3(.75,.80,.95)*smoothstep(.075,.068,mo)+vec3(.12,.15,.25)*exp(-mo*5.);
        vec3 d=mix(vec3(1.15,.62,.30),vec3(.30,.46,.72),smoothstep(-.5,.7,q.y));d+=vec3(1.5,.85,.3)*exp(-length(q-vec2(.1,-.35))*5.);d=mix(d,vec3(1.0,.70,.55),smoothstep(.55,.85,cl)*.6);
        float hill=smoothstep(.01,-.01,q.y+.42-.12*sin(q.x*2.3+1.)-.05*sin(q.x*7.));n=mix(n,vec3(.006,.010,.012),hill);d=mix(d,vec3(.22,.34,.16),hill);
        o.alb=vec3(0.);o.emi=mix(n,d,uDawn);o.fog=0.;`,
    });
    w.prop('window', {
      lib, uniforms,
      geo: (k) => {
        const f = { c: 0xe8dcc4, m: M.satin };
        for (const x of [-0.95, -0.4, 0.15]) k.box(0.05, 1.1, 0.08, { ...f, p: [x, 1.675, -1.42] });
        for (const y of [1.15, 1.72, 2.2]) k.box(1.14, 0.05, 0.08, { ...f, p: [-0.4, y, -1.42] });
        k.rbox(1.3, 0.04, 0.2, 0.01, { ...f, p: [-0.4, 1.12, -1.34] });
        k.cyl(0.016, 0.016, 1.8, { p: [-0.4, 2.32, -1.3], r: [0, 0, Math.PI / 2], c: 0xc8a050, m: M.gold }, 10);
        for (const s of [-1, 1]) k.slab(0.36, 1.32, 0.03, 26, 8, 1, { p: [-0.4 + s * 0.72, 1.66, -1.3], c: 0xa8482e, m: [0, 0.95, 0, 0.003] });
      },
      vert: 'if(aMat.w>.001){float s=sign(p.x+.4);p.z+=sin(p.x*62.)*.028*(.6+.4*smoothstep(2.3,1.,p.y));p.x+=s*.02*sin(p.y*5.+uTime*.7)+sin(uTime*.6+p.y*2.)*.006*smoothstep(2.2,1.,p.y);n=normalize(vec3(-cos(p.x*62.)*1.3,0.,1.));}',
      frag: 'o.irid=0.;if(vM.w>.001){float w=.5+.5*sin(o.l.x*62.);o.alb*=(.55+.6*w)*(.9+.15*vn(o.l.xy*80.));o.emi+=o.alb*vec3(1.,.7,.4)*uDawn*.9*w;}',
    });
    w.prop('furniture', { geo: furniture, frag: 'o.alb*=.8+.35*fbm(vec3(o.l.x*5.,o.l.y*38.,o.l.z*5.));if(vM.y>.9)o.alb*=.8+.35*vn(o.l*70.);' });
    w.prop('shade', { lib, uniforms: { ...uniforms }, double: true, geo: (k) => { k.cyl(0.075, 0.135, 0.17, { p: [1.84, 1.0, -1.08], c: 0xffd9a0, m: M.glow(1) }, 30, 1, true); k.ball(0.03, { p: [1.84, 0.98, -1.08], c: 0xfff0d0, m: M.glow(6) }, 12, 8); }, frag: 'o.emi*=mix(1.5,.35,uDawn)*(.75+.5*smoothstep(1.09,.93,o.l.y))*(1.+.03*sin(uTime*9.)*(1.-uCalm));' });
    w.prop('bed', { geo: bed, at: [BED[0], 0, BED[1], -Math.PI / 2], frag: 'float fab=step(.8,vM.y);o.alb*=fab>.5?.86+.2*vn(o.l*50.):.75+.4*vn(o.l*vec3(3.,30.,3.));if(fab>.5)o.n=normalize(o.n+(vec3(vn(o.l*11.),vn(o.l*11.+4.),vn(o.l*11.+8.))-.5)*.35);' });
    w.prop('blanket', {
      double: true, geo: (k) => k.add(blanket(), { m: CLOTHS }),
      // The same quilt he drives over every night
      frag: `vec2 p=vec2(o.l.x,o.l.z)/.2;if(abs(o.n.y)<.45)p.y+=o.l.y/.2;vec2 id=floor(p);vec2 q=fract(p)-.5;float h=h21(id+7.),h2=h21(id+31.);vec3 a=pal(h*.32+.78)*.55+.12,b=pal(h*.32+.9+h2*.2)*.32;
        vec2 u=q*22.;float pt;if(h2<.25)pt=step(.5,fract(u.x*.32));else if(h2<.5)pt=step(.5,fract((u.x+u.y)*.24));else if(h2<.75)pt=smoothstep(.55,.45,length(fract(u*.24)-.5)*2.);else pt=step(.5,fract(floor(u.x*.24)*.5+floor(u.y*.24)*.5));
        o.alb=mix(a,b,pt)*.62;float seam=min(.5-abs(q.x),.5-abs(q.y))*22.;o.alb*=.5+.5*smoothstep(0.,1.6,seam);float along=abs(q.x)>abs(q.y)?p.y*22.:p.x*22.;o.alb=mix(o.alb,vec3(.9,.75,.55),smoothstep(.22,.1,abs(seam-1.3))*step(.42,fract(along*.35))*.7);
        o.n=normalize(o.n+vec3(q.x*smoothstep(3.,0.,seam)*2.2,0.,q.y*smoothstep(3.,0.,seam)*2.2)+(vec3(vn(o.l*26.),0.,vn(o.l*26.+7.))-.5)*.35);o.rough=.95;o.alb*=.9+.14*vn(o.l*140.);`,
    });
    // Nan's scarf. Four metres, never cast off.
    w.prop('scarf', {
      double: true, geo: (k) => k.slab(1.9, 0.02, 0.2, 60, 1, 6, { c: 0xffffff, m: CLOTHS }),
      vert: 'float s=p.x+.95;float t=s/1.9;vec3 q=vec3(.20-t*.14+.05*sin(t*7.),0.,-1.28+t*1.12);q.y=.645+.262/(1.+pow(abs(q.z+.72)/.235,5.))+.022+.004*sin(s*40.);float over=max(0.,q.z+.17);if(q.z>-.17){q.y=.655-over*2.6;q.z=-.17+.045;}q.y=max(q.y,.03);q.x+=p.z*1.;q.y+=p.y;u.x=s;p=q;n=vec3(0.,1.,.25);',
      frag: 'float s=o.u.x;float st=mod(floor(s*8.),4.);vec3 c=st<1.?vec3(.52,.06,.06):st<2.?vec3(.80,.70,.52):st<3.?vec3(.05,.14,.24):vec3(.08,.26,.14);vec2 k=vec2(o.l.z*70.,s*60.);k.x+=mod(floor(k.y),2.)*.5;float v=abs(fract(k.x)-.5);float kn=smoothstep(.5,.1,abs(fract(k.y+v*1.2)-.5));o.alb=c*(.5+.65*kn);o.rough=1.;o.n=normalize(o.n+vec3((fract(k.x)-.5)*.8,0.,(fract(k.y)-.5)*.5));',
    });
    w.prop('chair', { geo: armchair, at: [1.72, 0, 0.42, -2.2], frag: 'if(vM.y>.9){vec2 q=o.l.xy*9.+o.l.zy*5.;float f=smoothstep(.12,.05,length(fract(q)-.5)-.12);o.alb=mix(o.alb,o.alb*1.5,f*.35)*(.82+.3*vn(o.l*90.));}' });
    w.prop('book', { geo: (k) => { for (const s of [-1, 1]) { k.rbox(0.15, 0.012, 0.21, 0.004, { p: [s * 0.072, 0, 0], r: [0, 0, s * 0.2], c: 0x7a2f2a, m: M.satin }); k.rbox(0.138, 0.018, 0.195, 0.004, { p: [s * 0.07, 0.014, 0], r: [0, 0, s * 0.2], c: 0xf2e8d2, m: M.matte }); } }, frag: 'if(o.alb.b>.6){float ln=step(.5,fract(o.l.z*62.))*step(abs(abs(o.l.x)-.07),.052)*step(abs(o.l.z),.082)*step(.25,h21(floor(vec2(o.l.x*160.,o.l.z*62.))));o.alb*=1.-.55*ln;}' });
    for (const k of KEEPSAKES) w.prop(`toy-${k.id}`, { geo: (g) => CARS[k.id].geo(g), at: [k.at[0], k.at[1], k.at[2], k.at[4]], double: true, frag: 'o.emi*=.25;o.irid*=.4;' });
    // Paper planes on threads, and dust in the lamplight
    w.prop('planes', {
      double: true, geo: (k) => { for (const [x, y, z, r] of [[-1.1, 2.15, -0.5, 0.6], [-1.9, 2.3, 0.1, 2.2], [0.75, 2.28, -0.2, 4.0]] as const) { k.cyl(0.0012, 0.0012, 2.7 - y, { p: [x, (2.7 + y) / 2, z], c: 0xe8e0d0 }, 4); k.at([x, y, z], [0.15, r, 0.1], 0.13, (q) => { for (const s of [-1, 1]) q.ext([[0, -1], [0.75 * s, 0.8], [0, 0.55]], 0.02, 0, { r: [-Math.PI / 2, 0, s * 0.12], c: 0xfffaf0, m: M.matte }); }); } },
      vert: 'float hh=2.7-p.y;p.x+=sin(uTime*.7+floor(p.x*2.))*.02*hh;p.z+=cos(uTime*.55+floor(p.x*2.))*.02*hh;',
    });
    w.weather({ count: 130, size: 0.0045, box: [4, 2.6, 3.4], vel: [0.03, 0.02, 0.02], color: 0xffd9a0, power: 0.55 });
    w.prop('shaft', { blend: 'add', double: true, lib, uniforms, geo: (k) => { for (let i = 0; i < 4; i++) k.plane(0.42, 3.4, { p: [-0.62 + (i % 2) * 0.5, 0.95 + Math.floor(i / 2) * 0.4, 0.1], r: [-1.05, 0.28, 0] }); }, frag: 'float a=smoothstep(.0,.25,.21-abs(fract((o.l.x+.83)*2.)-.5)*.42);o.alb=vec3(0.);o.metal=0.;o.rough=1.;o.emi=vec3(1.,.72,.42)*uDawn*.10*smoothstep(1.7,-.6,length(o.l.xz));o.fog=0.;' });
    rooms.set(w, { robin: person(w, 'robin', ROBIN_IN_BED), wren: person(w, 'wren', WREN), lull: lull(w), strings: strings(w, 1.1), dawn });
  },
});

export interface RoomState {
  /** Strings still tied, in the order hands, ears, voice, eyes. */
  tied: readonly [boolean, boolean, boolean, boolean];
  /** How present the Lull is, 0 gone .. 1. */
  lull: number;
  hurt: number;
  dawn: number;
  /** Hands on the wheel that is not there, 1, or resting on the quilt, 0. */
  wheel: number;
  /** Robin: lids 1 shut, head turned towards her, mouth. */
  lids: number;
  turn: number;
  mouth: number;
  /** Wren: where she looks, 0 book, 1 him; leaning over; mouth; lids. */
  care: number;
  lean: number;
  talk: number;
  doze: number;
  fever: number;
  smile: number;
}

export const asleep = (nights = 0): RoomState => ({
  tied: [nights < 1, nights < 2, nights < 3, nights < 4], lull: Math.max(0, 1 - nights * 0.14), hurt: nights * 0.2, dawn: 0, wheel: nights < 1 ? 1 : 0.0,
  lids: 1.02, turn: nights < 2 ? 0 : 0.6, mouth: 0.05, care: 0, lean: 0, talk: 0, doze: 0, fever: 1 - nights * 0.17, smile: 0,
});

const A = new THREE.Vector3();
const B = new THREE.Vector3();

/** Puts everybody in the room into place for one moment. `cut` 0..1 is how far the string of that index has snapped. */
export function pose(w: World, t: number, s: RoomState, cut: readonly number[] = [], calm = false): Room {
  const r = roomOf(w);
  r.dawn.value = s.dawn;
  w.mem.w = s.dawn;
  w.show('shaft', s.dawn > 0.02);
  // ---- Robin
  const P = r.robin.puppet;
  P.rest();
  const breath = Math.sin(t * 1.25);
  P.turn('chest', -0.03 + breath * 0.012).size('chest', 1, 1, 1 + breath * 0.012);
  P.turn('neck', 0.22, s.turn * 0.35).turn('head', 0.14, s.turn * 0.55, s.turn * 0.12);
  const steer = Math.sin(t * 0.6) * 0.16 + Math.sin(t * 1.43) * 0.07;
  const k = s.wheel;
  P.turn('armL', -0.58 * k - 0.2 * (1 - k) - steer * 0.3 * k, 0, 0.22 + 0.04 * k).turn('armR', -0.58 * k - 0.2 * (1 - k) + steer * 0.3 * k, 0, -0.22 - 0.04 * k);
  P.turn('foreL', -0.66 * k - 0.42 * (1 - k), 0, 0.1 * k - 0.62 * (1 - k)).turn('foreR', -0.66 * k - 0.42 * (1 - k), 0, -0.1 * k + 0.62 * (1 - k));
  P.turn('handL', 0.25 * k + 0.35 * (1 - k), 0, 0.45 * k).turn('handR', 0.25 * k + 0.35 * (1 - k), 0, -0.45 * k).turn('fingL', 0, 0, 1.2 * k + 0.25 * (1 - k)).turn('fingR', 0, 0, -1.2 * k - 0.25 * (1 - k));
  P.turn('legL', 0, 0, 0.02).turn('legR', 0, 0, -0.02);
  expression(r.robin, s.lids, s.mouth, s.smile * 0.5 - 0.15 * s.fever, s.smile);
  r.robin.face.set(s.turn * 0.4, 0.1, s.fever, s.fever);
  P.stand(HEAD[0] - 1.69, 0.785, HEAD[2], -Math.PI / 2, -Math.PI / 2, 0, 1).pose();

  // ---- Wren in her chair
  const W = r.wren.puppet;
  W.rest();
  const wb = Math.sin(t * 1.05 + 1);
  W.turn('legL', -1.45, 0.14).turn('legR', -1.45, -0.05).turn('shinL', 1.45).turn('shinR', 1.5);
  W.turn('spine', 0.1 + s.lean * 0.42 - s.doze * 0.12, s.lean * 0.2).turn('chest', 0.08 + s.lean * 0.18 + wb * 0.012);
  W.turn('neck', 0.18 - s.care * 0.12 - s.doze * 0.14, 0, s.doze * 0.12).turn('head', 0.42 * (1 - s.care) * (1 - s.doze) + 0.1 * s.care + s.doze * 0.06 + Math.sin(t * 0.8) * 0.02, s.care * 0.42 + (1 - s.care) * Math.sin(t * 0.5) * 0.05, s.doze * 0.3);
  const reach = s.lean;
  W.turn('armL', -0.62 - reach * 0.55, 0, 0.1).turn('armR', -0.62 + reach * 0.1, 0, -0.1).turn('foreL', -1.12 + reach * 0.75, -0.42 * (1 - reach)).turn('foreR', -1.12, 0.42);
  W.turn('handL', 0.1, 0, -0.5 * (1 - reach)).turn('handR', 0.1, 0, 0.5).turn('fingL', 0, 0, 0.7 * (1 - reach * 0.7)).turn('fingR', 0, 0, -0.7);
  const blink = Math.max(0, 1 - Math.abs((t % 3.7) - 1.2) * 9, 1 - Math.abs((t % 5.3) - 4.1) * 9);
  expression(r.wren, Math.max(0.14 + (1 - s.care) * 0.42, blink, s.doze * 1.02), s.talk * (0.35 + 0.35 * Math.abs(Math.sin(t * 9.3) * Math.sin(t * 5.1))), s.care * 0.5 - s.doze * 0.2, 0.25 + s.smile * 0.6);
  r.wren.face.set(0, s.care > 0.5 ? -0.05 : -0.45, 0.12, 0);
  W.stand(1.60, -0.36, 0.34, -2.2, 0, 0, 0.96).pose();
  const lap = W.at('handR', 0.13, 0.02, 0.1, A);
  w.place('book', lap.x + 0.02, lap.y + 0.02 - reach * 0.05, lap.z, -2.2, 0.62, 0);

  setShelf(w, t);

  // ---- light
  const flick = 1 + 0.02 * Math.sin(t * 9) + 0.015 * Math.sin(t * 23);
  const night = 1 - s.dawn;
  w.lamp(0, [1.84, 1.03, -1.02], 0xffb468, 1.9 * flick * (0.25 + 0.75 * night), 5.5, undefined, 0.09);
  w.lamp(1, [-0.5, 2.3, -2.6], s.dawn > 0.02 ? 0xffc890 : 0x86a4e0, 5 * night + 11 * s.dawn, 9, { dir: [0.22, -0.52, 1], angle: 0.6 }, 0.2);
  w.lamp(2, [-0.4, 1.4, 3.2], 0xb8a890, 0.55 + 0.9 * s.dawn, 7);
  // Shadows: heads, bodies, the chair
  const spot = (i: number, v: THREE.Vector3, rad: number): void => w.shadow(i, v.x, v.y, v.z, rad);
  spot(0, P.at('head', 0, 0.19, 0, A), 0.17);
  spot(1, P.at('chest', 0, 0.1, 0, A), 0.17);
  spot(2, P.at('handL', 0, -0.03, 0, A), 0.05);
  spot(3, P.at('handR', 0, -0.03, 0, A), 0.05);
  spot(4, W.at('head', 0, 0.18, 0, A), 0.19);
  spot(5, W.at('chest', 0, 0.05, 0, A), 0.2);
  spot(6, W.at('hips', 0, 0, 0.15, A), 0.22);
  spot(7, W.at('shinL', 0, 0, 0, A), 0.09);
  w.shadow(8, 1.95, 0.62, 0.62, 0.32);
  w.shadow(9, 1.78, 0.32, -1.02, 0.27);
  w.shadow(10, 0.1, 0.22, -0.72, 0.42);
  w.shadow(11, 0.85, 0.22, -0.72, 0.42);

  // ---- the Lull, over the bed
  const L = r.lull;
  const here = s.lull;
  L.show(here > 0.01);
  if (here > 0.01) {
    const x = -0.95 - (1 - here) * 0.5;
    const y = 1.86 + wob(t * 0.5, 3) * 0.03 + (1 - here) * 0.12;
    const z = -0.62 + wob(t * 0.4, 5) * 0.03;
    L.solid = Math.min(1, here * 2.4);
    L.open = 0.24 + 0.1 * Math.sin(t * 0.4);
    L.glow = 0.55;
    L.mouth = 0;
    L.hurt = s.hurt;
    L.look.set(0.5, -0.8);
    L.flow.set(0.05 + wob(t * 0.4, 1) * 0.3, 0.35, -0.2);
    L.place(x, y, z, 0.36 * (0.72 + 0.28 * here), 0.95, 0.42, -0.12 + wob(t * 0.35, 7) * 0.05);
    const tug = (i: number): number => Math.sin(t * (0.9 + i * 0.13) + i) * 0.03;
    L.hand(0, 0.28 + tug(0), 1.70 + tug(1) * 0.8, -0.42, 0.2, [Math.PI - 0.5, 0.9, 0.25], 0.55, 0.7);
    L.hand(1, 0.72 + tug(2), 1.76 + tug(3) * 0.8, -0.80, 0.2, [Math.PI - 0.35, 0.5, -0.2], 0.55, 0.7);
    w.lamp(3, [x + 0.55, y - 0.15, z + 0.45], 0x6a5cff, 0.55 * here, 2.6);
  } else w.lamp(3, [0, 0, 0], 0, 0, 0);
  w.lamp(4, [0.35, 1.5, -0.2], 0x6a5cff, Math.max(0, ...cut.map((c) => (c > 0 ? Math.exp(-c * 5) : 0))) * 3, 3);

  const S = r.strings;
  const joints: readonly (readonly [string, readonly [number, number, number], 0 | 1, string])[] = [
    ['handL', [0, -0.03, 0.02], 0, 'b3'], ['handR', [0, -0.03, 0.02], 0, 'c3'], ['head', [0.165, 0.17, 0], 1, 'a3'], ['head', [-0.165, 0.17, 0], 1, 'b3'], ['mouth', [0, 0, 0.004], 1, 'c3'], ['lidL', [0, 0.01, 0.036], 1, 'd3'], ['lidR', [0, 0.01, 0.036], 0, 'd3'],
  ];
  const group = [0, 0, 1, 1, 2, 3, 3];
  joints.forEach(([j, o, side, finger], i) => {
    const g = group[i] as number;
    const c = cut[g] ?? 0;
    if (here < 0.02 || (!s.tied[g] && c <= 0) || c >= 1) return S.off(i);
    const a = L.hands[side].at(finger, 0, 0.18, 0, A);
    const b = P.at(j, o[0], o[1], o[2], B);
    S.set(i, a, b, 0.012, (0.0012 + (c > 0 ? 0.02 * (1 - c) : 0)) * (calm ? 0.3 : 1), 0.42 + (c > 0 ? 2.2 * Math.exp(-c * 4) : 0), c);
  });
  return r;
}

/** Camera framings that more than one scene uses. */
export const FRAMES = {
  wide: [[-0.35, 1.42, 3.35], [0.05, 0.98, -0.6], 42],
  title: [[-0.3, 1.34, 3.35], [-0.42, 1.1, -0.6], 46],
  face: [[0.86, 1.24, 0.14], [1.03, 0.9, -0.72], 27],
  hands: [[0.1, 1.42, 0.35], [0.62, 1.0, -0.72], 28],
  wren: [[0.72, 1.12, -0.12], [1.55, 1.02, 0.3], 32],
} as const;
void ease;
