import type * as THREE from 'three';
import { capsuleHalf, Kit, M, petal, SPIN, triangle, type Mat } from './kit';

export type EngineVoice = 'motor' | 'cart' | 'jet' | 'squeak' | 'hum' | 'clockwork' | 'bubble' | 'paper' | 'organ' | 'purr';

export interface CarForm {
  name: string;
  line: string;
  voice: EngineVoice;
  geo: (k: Kit) => void;
  vert?: string;
  frag?: string;
}

const PI = Math.PI;
const H = PI / 2;

/** Wheel with visible spokes, spinning around its own axle. */
function wheel(k: Kit, x: number, y: number, z: number, r: number, w: number, steer: boolean, rim = 0xd8dce6, tyre = 0x101116, glow = 0): void {
  const spin: [number, number, number, number] = [x, y, z, steer ? SPIN.steer : SPIN.wheel];
  k.cyl(r, r, w, { p: [x, y, z], r: [0, 0, H], c: tyre, m: M.rubber, spin }, 22);
  const out = Math.sign(x) * (w / 2 + 0.005);
  k.cyl(r * 0.68, r * 0.68, 0.03, { p: [x + out, y, z], r: [0, 0, H], c: 0x1a1c22, m: M.metal, spin }, 20);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * PI * 2;
    k.box(0.05, r * 0.62, r * 0.17, { p: [x + out, y + Math.cos(a) * r * 0.33, z + Math.sin(a) * r * 0.33], r: [a, 0, 0], c: rim, m: M.chrome, spin });
  }
  if (glow) k.torus(r * 0.74, 0.025, { p: [x + out, y, z], r: [0, H, 0], c: glow, m: M.glow(2.2), spin }, 6, 26);
}

function wheels(k: Kit, x: number, zf: number, zr: number, r = 0.38, w = 0.3, glow = 0, rim = 0xd8dce6): void {
  for (const s of [-1, 1]) {
    wheel(k, s * x, r, zf, r, w, true, rim, 0x101116, glow);
    wheel(k, s * x, r, zr, r, w, false, rim, 0x101116, glow);
  }
}

function lights(k: Kit, w: number, y: number, zf: number, zr: number, tail = 0xff1830): void {
  for (const s of [-1, 1]) k.rbox(0.34, 0.09, 0.06, 0.03, { p: [s * w, y, zf], c: 0xfff4d8, m: M.glow(5) });
  k.rbox(w * 2 + 0.3, 0.07, 0.06, 0.03, { p: [0, y + 0.08, zr], c: tail, m: M.glow(5) });
}

const LEATHER: Mat = [0, 0.38, 0, 0.06];

export const CARS = {
  dreamer: {
    name: 'The Dreamer', line: 'You have never owned this car. You know where the dent is.', voice: 'motor',
    geo: (k) => {
      const paint = 0xff3d1f;
      k.loft([
        { z: 2.16, w: 0.78, y0: 0.42, y1: 0.8, n: 5 }, { z: 1.95, w: 0.93, y0: 0.27, y1: 0.89, n: 4.4 }, { z: 1.25, w: 0.99, y0: 0.2, y1: 0.9, n: 4 },
        { z: 0.2, w: 0.92, y0: 0.18, y1: 0.76, n: 4 }, { z: -0.95, w: 0.95, y0: 0.18, y1: 0.7, n: 4 }, { z: -1.8, w: 0.86, y0: 0.2, y1: 0.55, n: 4 },
        { z: -2.2, w: 0.66, y0: 0.24, y1: 0.4, n: 4 },
      ], { c: paint, m: M.pearl }, 32, 5);
      k.loft([
        { z: 1.6, w: 0.42, y0: 0.7, y1: 0.86 }, { z: 0.9, w: 0.62, y0: 0.6, y1: 1.18, n: 3 }, { z: 0.15, w: 0.66, y0: 0.6, y1: 1.24, n: 3 },
        { z: -0.6, w: 0.6, y0: 0.6, y1: 0.98, n: 2.8 }, { z: -1.15, w: 0.45, y0: 0.55, y1: 0.68 },
      ], { c: 0x0a0c14, m: M.glass }, 26, 5);
      k.box(0.1, 0.03, 1.7, { p: [0, 1.225, 0.42], c: 0xffc24a, m: M.gold });
      for (const s of [-1, 1]) {
        k.rbox(0.09, 0.12, 2.1, 0.04, { p: [s * 0.95, 0.24, -0.02], c: 0x15161c, m: M.gloss });
        k.box(0.03, 0.03, 1.9, { p: [s * 1.0, 0.18, -0.02], c: 0xff7a3a, m: M.glow(2.5) });
        k.rbox(0.05, 0.36, 0.3, 0.02, { p: [s * 0.62, 1.02, 1.9], r: [0.3, 0, 0], c: 0x15161c, m: M.gloss });
        k.cyl(0.12, 0.15, 0.2, { p: [s * 0.32, 0.4, 2.16], r: [H, 0, 0], c: 0x20222a, m: M.chrome }, 16);
        k.disc(0.1, { p: [s * 0.32, 0.4, 2.27], c: 0xffa050, m: M.glow(4) }, 16);
        k.rbox(0.2, 0.08, 0.22, 0.04, { p: [s * 0.86, 0.86, -0.45], c: paint, m: M.pearl });
      }
      k.rbox(1.75, 0.05, 0.42, 0.02, { p: [0, 1.2, 1.98], r: [0.12, 0, 0], c: paint, m: M.pearl });
      wheels(k, 0.9, -1.32, 1.3, 0.4, 0.32, 0xff7a3a);
      lights(k, 0.6, 0.5, -2.06, 2.13);
    },
  },
  cart: {
    name: 'Shopping Trolley', line: 'One wheel has opinions.', voice: 'cart',
    geo: (k) => {
      const wire: Mat = [1, 0.12, 0, 0];
      const c = 0xdfe6ee;
      const at = (t: number, y: number): [number, number] => [0.62 + y * 0.22 + t * 0, 0];
      const zf = (y: number): number => -1.35 - y * 0.42;
      for (let i = 0; i <= 5; i++) {
        const y = 0.75 + i * 0.17;
        const w = at(0, i * 0.17)[0];
        k.tube([[-w, y, 1.25], [w, y, 1.25], [w * 0.86, y, zf(i * 0.17)], [-w * 0.86, y, zf(i * 0.17)]].map((p) => p as [number, number, number]), 0.022, { c, m: wire }, 40, 6, true);
      }
      for (let i = 0; i < 9; i++) {
        const z = 1.2 - i * 0.3;
        for (const s of [-1, 1]) k.cyl(0.018, 0.018, 0.92, { p: [s * 0.73, 1.18, z], r: [0, 0, -s * 0.2], c, m: wire }, 6);
      }
      for (let i = -3; i <= 3; i++) {
        k.cyl(0.018, 0.018, 0.9, { p: [i * 0.2, 1.18, 1.26], c, m: wire }, 6);
        k.cyl(0.018, 0.018, 0.9, { p: [i * 0.17, 1.18, -1.52], r: [0.38, 0, 0], c, m: wire }, 6);
        k.cyl(0.018, 0.018, 2.6, { p: [i * 0.19, 0.75, -0.06], r: [H, 0, 0], c, m: wire }, 6);
      }
      k.capsule(0.075, 1.5, { p: [0, 1.72, 1.42], r: [0, 0, H], c: 0xff2f5e, m: M.gloss });
      for (const s of [-1, 1]) {
        k.tube([[s * 0.62, 0.4, 1.15], [s * 0.66, 0.8, 1.2], [s * 0.74, 1.7, 1.42]], 0.045, { c, m: M.chrome });
        k.tube([[s * 0.62, 0.4, 1.15], [s * 0.6, 0.34, 0], [s * 0.5, 0.4, -1.3], [s * 0.5, 0.75, -1.3]], 0.04, { c, m: M.chrome });
        wheel(k, s * 0.62, 0.22, 1.15, 0.22, 0.14, false, 0xffffff, 0x33363f);
        wheel(k, s * 0.5, 0.22, -1.25, 0.22, 0.14, true, 0xffffff, 0x33363f);
      }
      // Tonight's groceries
      k.rbox(0.5, 0.75, 0.34, 0.03, { p: [-0.28, 1.25, 0.6], r: [0, 0.3, 0.1], c: 0xffb300, m: M.satin });
      k.rbox(0.44, 0.62, 0.3, 0.03, { p: [0.3, 1.2, 0.2], r: [0.1, -0.4, -0.12], c: 0x1f9dff, m: M.satin });
      k.cyl(0.2, 0.2, 0.55, { p: [0.1, 1.1, -0.45], r: [0.2, 0, 0.3], c: 0xe8243c, m: M.gloss }, 18);
      k.ball(0.32, { p: [-0.25, 1.1, -0.35], c: 0x3aa13a, m: M.satin });
      k.capsule(0.09, 0.9, { p: [0.36, 1.6, 0.75], r: [0.4, 0, -0.3], c: 0xe6b36a, m: M.matte });
      k.rbox(1.1, 0.06, 0.05, 0.02, { p: [0, 0.68, 1.3], c: 0xff1830, m: M.glow(5) });
      for (const s of [-1, 1]) k.ball(0.09, { p: [s * 0.45, 0.95, -1.62], c: 0xfff4d8, m: M.glow(5) });
    },
  },
  sofa: {
    name: 'The Sofa', line: 'Top speed: nap.', voice: 'purr',
    geo: (k) => {
      const c = 0x7a1f3d;
      const t: Mat = LEATHER;
      k.rbox(2.3, 0.5, 1.9, 0.16, { p: [0, 0.62, 0.1], c, m: t }, 4);
      k.rbox(2.3, 1.0, 0.5, 0.2, { p: [0, 1.15, 0.95], r: [-0.12, 0, 0], c, m: t }, 4);
      for (const s of [-1, 1]) {
        k.rbox(0.42, 0.72, 1.95, 0.2, { p: [s * 1.08, 0.86, 0.1], c, m: t }, 4);
        k.cyl(0.2, 0.2, 0.06, { p: [s * 1.08, 1.02, -0.9], r: [H, 0, 0], c: 0xd6a04a, m: M.gold }, 20);
        k.rbox(0.9, 0.26, 1.25, 0.12, { p: [s * 0.45, 0.95, -0.12], c: 0x93284b, m: t }, 4);
        k.rbox(0.88, 0.72, 0.28, 0.13, { p: [s * 0.45, 1.3, 0.66], r: [-0.18, 0, 0], c: 0x93284b, m: t }, 4);
        k.cyl(0.05, 0.08, 0.3, { p: [s * 0.95, 0.22, 0.85], c: 0xd6a04a, m: M.gold });
        k.cone(0.16, 0.7, { p: [s * 0.6, 0.45, 1.4], r: [H, 0, 0], c: 0xff7a2a, m: M.glow(4) });
      }
      k.rbox(0.46, 0.46, 0.18, 0.08, { p: [-0.6, 1.3, 0.35], r: [-0.4, 0.3, 0.35], c: 0xffc247, m: M.matte }, 3);
      k.rbox(0.42, 0.42, 0.17, 0.08, { p: [0.62, 1.26, 0.35], r: [-0.4, -0.2, -0.2], c: 0x2ec4b6, m: M.matte }, 3);
      wheels(k, 0.95, -0.75, 0.9, 0.27, 0.22);
      k.rbox(1.7, 0.07, 0.05, 0.02, { p: [0, 0.62, 1.24], c: 0xff1830, m: M.glow(5) });
      // Reading lamp doubles as the headlight
      k.tube([[1.1, 1.1, 0.8], [1.2, 2.0, 0.7], [0.95, 2.35, 0.1]], 0.03, { c: 0xd6a04a, m: M.gold });
      k.cyl(0.1, 0.3, 0.32, { p: [0.92, 2.25, -0.05], r: [0.7, 0, 0], c: 0xffdf9a, m: M.glow(1.8) }, 18, 1, true);
    },
  },
  duck: {
    name: 'Rubber Duck', line: 'Unsinkable. Unthinkable.', voice: 'squeak',
    geo: (k) => {
      const y = 0xffc400;
      k.loft([
        { z: 1.75, w: 0.12, y0: 1.15, y1: 1.4 }, { z: 1.3, w: 0.62, y0: 0.45, y1: 1.25 }, { z: 0.5, w: 1.0, y0: 0.05, y1: 1.12 }, { z: -0.5, w: 1.02, y0: 0.02, y1: 1.12 },
        { z: -1.2, w: 0.72, y0: 0.18, y1: 1.05 }, { z: -1.55, w: 0.2, y0: 0.45, y1: 0.8 },
      ], { c: y, m: M.gloss }, 28, 6);
      k.ball(0.68, { p: [0, 1.65, -0.72], c: y, m: M.gloss }, 28, 20);
      k.loft([{ z: -1.2, w: 0.34, y0: 1.45, y1: 1.66 }, { z: -1.5, w: 0.36, y0: 1.45, y1: 1.6 }, { z: -1.72, w: 0.24, y0: 1.5, y1: 1.6 }], { c: 0xff5a1a, m: M.gloss }, 18, 4);
      for (const s of [-1, 1]) {
        k.ball(0.11, { p: [s * 0.36, 1.82, -1.24], c: 0x0a0a0a, m: M.gloss });
        k.ball(0.04, { p: [s * 0.38, 1.87, -1.33], c: 0xffffff, m: M.glow(3) }, 8, 6);
        k.ball(0.5, { p: [s * 0.88, 0.8, 0.2], s: [0.3, 0.6, 1.2], c: 0xffb000, m: M.gloss, spin: [s * 0.88, 0.8, 0.2, SPIN.flap] });
      }
      k.torus(0.92, 0.07, { p: [0, 0.38, 0.1], r: [H, 0, 0], s: [1.08, 1.45, 1], c: 0xff2b3a, m: M.glow(1.3) }, 8, 40);
    },
  },
  rocket: {
    name: 'Rocket', line: 'It is, in fact, rocket science.', voice: 'jet',
    geo: (k) => {
      k.lathe([[0.001, 2.6], [0.22, 2.25], [0.46, 1.5], [0.56, 0.6], [0.56, -0.6], [0.44, -1.5], [0.36, -1.75]], { p: [0, 0.85, 0], r: [-H, 0, 0], c: 0xf2f4f8, m: M.gloss }, 28);
      k.lathe([[0.001, 2.62], [0.23, 2.26], [0.38, 1.8]], { p: [0, 0.85, 0], r: [-H, 0, 0], s: 1.012, c: 0xff2d55, m: M.paint }, 28);
      k.cyl(0.575, 0.575, 0.2, { p: [0, 0.85, 0.1], r: [H, 0, 0], c: 0xff2d55, m: M.paint }, 28);
      k.lathe([[0.28, 0.1], [0.36, 0], [0.5, -0.5]], { p: [0, 0.85, 1.65], r: [-H, 0, 0], c: 0x4a4f5c, m: M.metal }, 24);
      k.cone(0.4, 1.9, { p: [0, 0.85, 2.85], r: [H, 0, 0], c: 0xff8a2a, m: M.glow(5) }, 18, 4);
      k.cone(0.2, 1.1, { p: [0, 0.85, 2.5], r: [H, 0, 0], c: 0xcfe8ff, m: M.glow(9) }, 14);
      for (let i = 0; i < 4; i++) {
        const a = PI / 4 + i * H;
        k.at([0, 0.85, 0], [0, 0, a], 1, (q) => q.ext([[0.5, 0], [1.15, -0.95], [1.15, -1.45], [0.42, -1.05]], 0.09, 0.02, { r: [-H, 0, 0], p: [0, 0, 0.3], c: 0xff2d55, m: M.paint }));
      }
      k.ball(0.3, { p: [0, 1.28, -0.75], s: [0.85, 0.75, 1.3], c: 0x59d0ff, m: M.glass });
      k.torus(0.3, 0.04, { p: [0, 1.27, -0.75], r: [H, 0, 0], s: [0.85, 1.3, 1], c: 0xd8dce6, m: M.chrome });
    },
    vert: 'if(aMat.z>1.5)p.z+=(p.z-1.9)*(uParts.w*1.4+.25*sin(uTime*40.+p.x*9.));',
  },
  pill: {
    name: 'Capsule', line: 'Take one. Then the road takes you.', voice: 'hum',
    geo: (k) => {
      k.add(capsuleHalf(), { p: [0, 0.8, 0], r: [H, 0, 0], c: 0xfafafa, m: M.gloss });
      k.add(capsuleHalf(), { p: [0, 0.8, 0], r: [-H, 0, 0], c: 0xff1744, m: M.gloss });
      k.torus(0.79, 0.035, { p: [0, 0.8, 0], c: 0xffd1dc, m: M.glow(2) }, 8, 40);
      for (const s of [-1, 1]) wheel(k, s * 0.72, 0.3, 0.95, 0.3, 0.16, false), wheel(k, s * 0.72, 0.3, -0.95, 0.3, 0.16, true);
      k.rbox(0.8, 0.07, 0.05, 0.02, { p: [0, 0.98, 1.72], c: 0xff1830, m: M.glow(6) });
    },
  },
  chair: {
    name: 'Office Chair', line: 'Ergonomic until the first corner.', voice: 'cart',
    geo: (k) => {
      const dark = 0x23262f;
      k.rbox(1.35, 0.24, 1.3, 0.1, { p: [0, 1.0, 0], c: 0x2f5bff, m: M.matte }, 4);
      k.rbox(1.2, 1.35, 0.2, 0.1, { p: [0, 1.85, 0.72], r: [-0.14, 0, 0], c: 0x2f5bff, m: M.matte }, 4);
      k.rbox(0.8, 0.34, 0.16, 0.07, { p: [0, 2.72, 0.88], r: [-0.14, 0, 0], c: 0x2f5bff, m: M.matte }, 4);
      k.box(0.12, 0.9, 0.08, { p: [0, 1.4, 0.88], c: dark, m: M.gloss });
      k.cyl(0.09, 0.13, 0.6, { p: [0, 0.62, 0], c: 0xc8ccd6, m: M.chrome });
      for (const s of [-1, 1]) {
        k.tube([[s * 0.62, 0.98, 0.4], [s * 0.82, 1.2, 0.35], [s * 0.82, 1.42, 0.1]], 0.05, { c: dark, m: M.gloss });
        k.rbox(0.16, 0.09, 0.8, 0.04, { p: [s * 0.82, 1.45, 0], c: dark, m: M.rubber });
        // Fire extinguishers, obviously
        k.capsule(0.15, 0.6, { p: [s * 0.42, 0.72, 0.85], r: [H, 0, 0], c: 0xff2222, m: M.gloss });
        k.cone(0.13, 0.6, { p: [s * 0.42, 0.72, 1.6], r: [H, 0, 0], c: 0xe8f4ff, m: M.glow(3) });
      }
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * PI * 2 + 0.3;
        const x = Math.sin(a) * 0.82;
        const z = Math.cos(a) * 0.82;
        k.tube([[0, 0.36, 0], [x * 0.6, 0.34, z * 0.6], [x, 0.26, z]], 0.06, { c: dark, m: M.gloss }, 8, 6);
        k.cyl(0.13, 0.13, 0.12, { p: [x, 0.13, z], r: [0, 0, H], c: 0x0d0e12, m: M.rubber, spin: [x, 0.13, z, SPIN.wheel] }, 14);
      }
      k.rbox(0.9, 0.06, 0.04, 0.02, { p: [0, 1.28, 0.86], c: 0xff1830, m: M.glow(5) });
    },
  },
  paper: {
    name: 'Paper Plane', line: 'Folded from a letter you never sent.', voice: 'paper',
    geo: (k) => {
      const c = 0xfffaf0;
      const m: Mat = [0, 0.8, 0.05, 0];
      const tri = (a: number[], b: number[], d: number[], col = c): void => {
        k.add(triangle(a, b, d), { c: col, m });
      };
      const nose = [0, 0.7, -2.5];
      const tail = [0, 0.42, 1.7];
      for (const s of [-1, 1]) {
        tri(nose, [s * 1.6, 1.0, 1.7], [s * 0.12, 0.82, 1.7]);
        tri(nose, [s * 1.6, 1.0, 1.7], [s * 0.85, 1.06, 1.7], 0xe9e2ff);
        tri(nose, [s * 0.12, 0.82, 1.7], tail, 0xd8d2ea);
        k.box(0.04, 0.02, 1.4, { p: [s * 0.8, 0.96, 1.0], r: [0, s * 0.35, 0], c: 0x4a6cff, m: M.glow(0.8) });
      }
      k.box(1.5, 0.03, 0.03, { p: [0, 0.98, 1.7], c: 0xff2a3c, m: M.glow(4) });
    },
    vert: 'float w=abs(p.x);p.y+=w*w*.12*sin(uTime*7.+p.z)+w*uParts.y*sign(p.x)*.2;',
  },
  tub: {
    name: 'Clawfoot Tub', line: 'Bubbles are load-bearing.', voice: 'bubble',
    geo: (k) => {
      k.lathe([[0.001, 0.32], [0.55, 0.34], [0.78, 0.6], [0.88, 1.05], [1.0, 1.12], [1.0, 1.2], [0.86, 1.18], [0.76, 0.95]], { s: [1, 1, 1.75], c: 0xfdfdff, m: M.gloss }, 32);
      k.torus(0.98, 0.07, { p: [0, 1.17, 0], r: [H, 0, 0], s: [1, 1.74, 1], c: 0xffd98a, m: M.gold }, 10, 44);
      for (const x of [-0.62, 0.62]) for (const z of [-1.05, 1.05]) {
        k.tube([[x * 0.9, 0.55, z * 0.95], [x * 1.15, 0.34, z * 1.05], [x * 1.05, 0.1, z * 1.12]], 0.08, { c: 0xffd98a, m: M.gold, spin: [x * 0.9, 0.55, z, SPIN.legs] }, 10, 8);
        k.ball(0.12, { p: [x * 1.05, 0.1, z * 1.14], c: 0xffd98a, m: M.gold, spin: [x * 0.9, 0.55, z, SPIN.legs] }, 12, 8);
      }
      for (let i = 0; i < 26; i++) {
        const a = i * 2.4;
        const q = Math.sqrt(i / 26);
        k.ball(0.17 + ((i * 7) % 5) * 0.035, { p: [Math.cos(a) * q * 0.72, 1.14 + (1 - q) * 0.22, Math.sin(a) * q * 1.32], c: 0xe8f6ff, m: [0.1, 0.05, 0.12, 0.7] }, 12, 8);
      }
      k.tube([[0, 1.1, -1.7], [0, 1.75, -1.72], [0, 1.85, -1.4], [0, 1.65, -1.25]], 0.08, { c: 0xffd98a, m: M.gold });
      k.ball(0.17, { p: [0.3, 1.42, 0.7], c: 0xffc400, m: M.gloss });
      k.ball(0.1, { p: [0.3, 1.62, 0.62], c: 0xffc400, m: M.gloss });
      k.rbox(1.0, 0.07, 0.05, 0.02, { p: [0, 0.9, 1.62], c: 0xff1830, m: M.glow(5) });
    },
  },
  ball: {
    name: 'Pinball', line: 'You are not driving. You are being played.', voice: 'hum',
    geo: (k) => {
      k.ball(0.92, { p: [0, 0.92, 0], c: 0xf4f6ff, m: M.chrome, spin: [0, 0.92, 0, SPIN.wheel] }, 36, 26);
      for (const a of [0, H]) k.torus(0.925, 0.03, { p: [0, 0.92, 0], r: [0, a, 0], c: 0xff3d8a, m: M.glow(2.4), spin: [0, 0.92, 0, SPIN.wheel] }, 6, 48);
      k.torus(1.12, 0.03, { p: [0, 0.1, 0], r: [H, 0, 0], c: 0xffe066, m: M.glow(2), spin: [0, 0, 0, SPIN.twirl] }, 6, 40, PI * 1.6);
    },
  },
  angler: {
    name: 'Anglerfish', line: 'The headlight is also the bait.', voice: 'bubble',
    geo: (k) => {
      k.loft([
        { z: 2.0, w: 0.08, y0: 0.72, y1: 0.98 }, { z: 1.3, w: 0.4, y0: 0.48, y1: 1.2 }, { z: 0.3, w: 0.95, y0: 0.12, y1: 1.62 }, { z: -0.7, w: 1.08, y0: 0.05, y1: 1.6 },
        { z: -1.4, w: 0.92, y0: 0.18, y1: 1.3 }, { z: -1.7, w: 0.7, y0: 0.35, y1: 1.05 },
      ], { c: 0x1c4a6e, m: [0.3, 0.3, 0, 0.45] }, 28, 6);
      k.ball(0.72, { p: [0, 0.68, -1.35], s: [1.1, 0.52, 0.6], c: 0x05070c, m: M.rubber });
      for (let i = 0; i < 9; i++) {
        const x = -0.66 + i * 0.165;
        k.cone(0.06, 0.34, { p: [x, 0.92, -1.72 + Math.abs(x) * 0.35], r: [PI, 0, 0], c: 0xf6ffe8, m: M.glow(0.7) }, 6);
        k.cone(0.06, 0.3, { p: [x + 0.06, 0.42, -1.72 + Math.abs(x) * 0.35], c: 0xf6ffe8, m: M.glow(0.7) }, 6);
      }
      for (const s of [-1, 1]) {
        k.ball(0.2, { p: [s * 0.76, 1.26, -1.0], c: 0xeaffb0, m: M.glow(1.6) });
        k.ball(0.1, { p: [s * 0.84, 1.3, -1.12], c: 0x05070c, m: M.gloss });
        k.ext([[0, 0.3], [0.95, 0.65], [1.0, 0], [0.85, -0.45], [0, -0.3]], 0.07, 0.02, { p: [s * 0.9, 0.7, 0.2], r: [H, 0, 0], s: [s, 1, 1], c: 0x2ed3c6, m: [0.2, 0.3, 0.35, 0.6], spin: [s * 0.9, 0.7, 0.2, SPIN.flap] });
      }
      k.ext([[0, 0.1], [0.75, 0.75], [0.6, 0], [0.75, -0.75], [0, -0.1]], 0.07, 0.02, { p: [0, 0.86, 1.85], r: [0, -H, 0], c: 0x2ed3c6, m: [0.2, 0.3, 0.5, 0.6], spin: [0, 0.86, 1.85, SPIN.sway] });
      k.tube([[0, 1.55, -0.6], [0, 2.35, -1.0], [0, 2.35, -1.9], [0, 1.95, -2.3]], 0.045, { c: 0x1c4a6e, m: M.satin });
      k.ball(0.2, { p: [0, 1.86, -2.32], c: 0xaaffee, m: M.glow(7) });
      k.box(0.05, 0.4, 0.05, { p: [0, 0.86, 1.78], c: 0xff1830, m: M.glow(5) });
    },
  },
  piano: {
    name: 'Baby Grand', line: 'Well-tempered. The road is not.', voice: 'organ',
    geo: (k) => {
      const c = 0x0c0c11;
      k.ext([[-1.0, -1.35], [1.0, -1.35], [1.0, 0.1], [0.85, 0.9], [0.35, 1.35], [0.1, 1.95], [-0.45, 2.15], [-0.95, 1.9], [-1.0, 1.2]], 0.42, 0.03, { r: [H, 0, 0], p: [0, 0.95, 0], c, m: M.gloss });
      k.at([-0.98, 1.2, 0], [0, 0, 0.62], 1, (q) =>
        q.ext([[0, -0.9], [2.0, -0.9], [2.0, 0.1], [1.85, 0.9], [1.35, 1.35], [1.1, 1.95], [0.55, 2.15], [0.05, 1.9], [0, 1.2]], 0.06, 0.02, { r: [H, 0, 0], p: [0, 0, 0], c, m: M.gloss }));
      k.rbox(1.9, 0.12, 0.42, 0.03, { p: [0, 1.06, -1.5], c, m: M.gloss });
      for (let i = 0; i < 15; i++) k.box(0.112, 0.05, 0.36, { p: [-0.84 + i * 0.12, 1.15, -1.52], c: 0xfffff4, m: M.glow(0.5) });
      for (let i = 0; i < 14; i++) if (![2, 6, 9, 13].includes(i)) k.box(0.06, 0.06, 0.22, { p: [-0.78 + i * 0.12, 1.2, -1.45], c: 0x050507, m: M.gloss });
      k.box(1.7, 0.02, 2.4, { p: [0, 1.17, 0.2], s: [0.86, 1, 0.8], c: 0xd6a04a, m: M.gold });
      k.cyl(0.03, 0.03, 1.1, { p: [0.72, 1.6, 0.0], r: [0, 0, 0.18], c: 0xd6a04a, m: M.gold }, 8);
      for (const [x, z] of [[-0.82, -1.1], [0.82, -1.1], [0, 1.7]] as const) {
        k.lathe([[0.07, 0.3], [0.13, 0.5], [0.08, 0.75], [0.12, 0.8]], { p: [x, 0, z], c, m: M.gloss }, 14);
        wheel(k, x || 0.001, 0.2, z, 0.2, 0.12, z < 0, 0xffd98a);
      }
      k.rbox(1.1, 0.07, 0.05, 0.02, { p: [-0.2, 0.85, 2.0], c: 0xff1830, m: M.glow(5) });
    },
  },
  toaster: {
    name: 'Toaster', line: 'Setting: nine.', voice: 'hum',
    geo: (k) => {
      k.rbox(1.55, 1.25, 2.3, 0.32, { p: [0, 0.92, 0], c: 0xe8ecf4, m: M.chrome }, 5);
      k.rbox(1.62, 0.22, 2.36, 0.1, { p: [0, 0.38, 0], c: 0x1b1d24, m: M.gloss });
      for (const s of [-1, 1]) {
        k.box(0.26, 0.05, 1.7, { p: [s * 0.34, 1.54, 0], c: 0xff5a1a, m: M.glow(3.4) });
        k.at([s * 0.34, 1.62, 0], [0, 0, 0], 1, (q) => {
          q.rbox(0.18, 0.95, 1.25, 0.08, { c: 0xd98e3f, m: M.matte, spin: [0, 0, s, SPIN.bob] }, 3);
          q.rbox(0.19, 0.72, 1.0, 0.06, { c: 0xffd894, m: M.matte, spin: [0, 0, s, SPIN.bob] }, 3);
        });
      }
      k.rbox(0.12, 0.14, 0.4, 0.05, { p: [0, 1.1, 1.25], r: [0, H, 0], c: 0x111, m: M.gloss });
      k.rbox(1.1, 0.07, 0.05, 0.02, { p: [0, 0.72, 1.18], c: 0xff1830, m: M.glow(5) });
      for (const s of [-1, 1]) k.cyl(0.13, 0.13, 0.05, { p: [s * 0.42, 0.95, -1.16], r: [H, 0, 0], c: 0xfff4d8, m: M.glow(4) }, 16);
      wheels(k, 0.82, -0.78, 0.78, 0.28, 0.2);
    },
  },
  bed: {
    name: 'The Bed', line: 'You never actually left it.', voice: 'purr',
    geo: (k) => {
      const wood = 0x5b2f1c;
      k.rbox(2.0, 0.3, 3.3, 0.08, { p: [0, 0.6, 0], c: wood, m: M.gloss });
      k.rbox(1.9, 0.36, 3.15, 0.16, { p: [0, 0.86, 0], c: 0xfaf6ee, m: M.matte }, 4);
      k.slab(2.06, 0.16, 2.2, 8, 1, 10, { p: [0, 1.06, -0.45], c: 0x3a49d6, m: M.matte });
      for (let i = 0; i < 5; i++) for (let j = 0; j < 4; j++) if ((i + j) % 2) k.box(0.36, 0.02, 0.44, { p: [-0.76 + i * 0.38, 1.15, 0.35 - j * 0.5], c: 0xffd35c, m: M.matte });
      for (const s of [-1, 1]) {
        k.rbox(0.8, 0.28, 0.52, 0.14, { p: [s * 0.46, 1.16, 1.2], r: [0.25, 0, s * 0.05], c: 0xffffff, m: M.matte }, 4);
        k.lathe([[0.09, 0.3], [0.09, 1.95], [0.05, 2.0], [0.13, 2.1], [0.1, 2.22], [0.001, 2.26]], { p: [s * 0.98, 0, 1.66], c: wood, m: M.gloss }, 14);
        k.lathe([[0.08, 0.3], [0.08, 1.3], [0.12, 1.42], [0.001, 1.52]], { p: [s * 0.98, 0, -1.66], c: wood, m: M.gloss }, 14);
        k.cone(0.12, 0.5, { p: [s * 0.55, 0.55, 1.95], r: [H, 0, 0], c: 0xff8a2a, m: M.glow(4) });
      }
      for (let i = -3; i <= 3; i++) k.cyl(0.035, 0.035, 0.9, { p: [i * 0.26, 1.4, 1.66], c: 0xd6a04a, m: M.gold }, 8);
      k.rbox(2.0, 0.12, 0.1, 0.05, { p: [0, 1.88, 1.66], c: wood, m: M.gloss });
      k.rbox(1.5, 0.07, 0.05, 0.02, { p: [0, 0.6, 1.7], c: 0xff1830, m: M.glow(5) });
      for (const s of [-1, 1]) k.ball(0.12, { p: [s * 0.7, 0.7, -1.7], c: 0xfff4d8, m: M.glow(5) });
      wheels(k, 0.92, -1.25, 1.25, 0.32, 0.22, 0, 0xffd98a);
    },
    vert: 'if(aCol.b>.4&&p.y>.95&&p.z<.8){p.y+=sin(p.z*5.+uTime*11.)*.05*(1.+uParts.w)+abs(p.x)*-.05;}',
  },
  teapot: {
    name: 'Walking Teapot', line: 'Short, stout, and doing two hundred.', voice: 'clockwork',
    geo: (k) => {
      const c = 0xf4efe6;
      const m: Mat = [0, 0.1, 0, 0.12];
      k.lathe([[0.001, 0.62], [0.55, 0.66], [0.95, 1.05], [1.0, 1.4], [0.82, 1.8], [0.55, 1.98], [0.5, 2.02]], { c, m }, 30);
      k.lathe([[0.55, 2.0], [0.42, 2.14], [0.12, 2.24], [0.1, 2.32], [0.16, 2.42], [0.001, 2.5]], { c: 0x2f6bff, m, spin: [0, 2, 0, SPIN.bob] }, 26);
      k.torus(0.985, 0.05, { p: [0, 1.32, 0], r: [H, 0, 0], c: 0x2f6bff, m }, 8, 44);
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * PI * 2;
        k.ball(0.09, { p: [Math.cos(a) * 0.97, 1.55, Math.sin(a) * 0.97], s: [1, 1, 1], c: i % 2 ? 0xff3d6e : 0x2f6bff, m }, 10, 8);
      }
      k.tube([[0, 1.1, -0.85], [0, 1.25, -1.35], [0, 1.75, -1.6], [0, 2.0, -1.95]], 0.17, { c, m }, 20, 12);
      k.tube([[0, 1.75, 0.75], [0, 1.9, 1.35], [0, 1.3, 1.6], [0, 0.95, 0.9]], 0.1, { c: 0x2f6bff, m }, 24, 10);
      for (const s of [-1, 1]) for (let i = 0; i < 3; i++) {
        const z = -0.6 + i * 0.6;
        const spin: [number, number, number, number] = [s * 0.55, 0.85, z, SPIN.legs];
        k.tube([[s * 0.55, 0.85, z], [s * 1.05, 0.95, z], [s * 1.22, 0.45, z], [s * 1.25, 0.05, z]], 0.055, { c: 0xd6a04a, m: M.gold, spin }, 14, 7);
        k.ball(0.11, { p: [s * 1.25, 0.08, z - 0.05], s: [0.8, 0.6, 1.4], c: 0x15161c, m: M.gloss, spin }, 10, 8);
      }
      k.torus(0.62, 0.035, { p: [0, 1.5, 0.72], r: [0.3, 0, 0], c: 0xff1830, m: M.glow(4) }, 6, 30, PI);
    },
  },
  voxel: {
    name: 'Low-Res Racer', line: 'Rendered in the past tense.', voice: 'organ',
    geo: (k) => {
      const map = ['..RRRRRR..', '.RRRRRRRR.', '.RYRRRRYR.', '.RRKKKKRR.', '.RKCCCCKR.', '.RKCCCCKR.', '.RRKKKKRR.', '.RRWWWWRR.', '.RRRRRRRR.', '.RPRRRRPR.', '..RRRRRR..'];
      const col: Record<string, number> = { R: 0xe8203c, Y: 0xfff29a, K: 0x15161c, C: 0x59d0ff, W: 0xffffff, P: 0xff1030 };
      map.forEach((row, j) => [...row].forEach((ch, i) => {
        if (ch === '.') return;
        const x = (i - 4.5) * 0.2;
        const z = (j - 5) * 0.4;
        const top = 'KCW'.includes(ch) ? 0.4 : 0;
        const glow = ch === 'Y' || ch === 'P' ? M.glow(4) : M.satin;
        k.box(0.19, 0.4, 0.38, { p: [x, 0.5, z], c: col[ch] ?? 0xffffff, m: glow });
        if (top) k.box(0.19, 0.36, 0.38, { p: [x, 0.9, z], c: col[ch] ?? 0xffffff, m: M.satin });
      }));
      for (const x of [-0.85, 0.85]) for (const z of [-1.3, 1.3]) k.box(0.3, 0.52, 0.56, { p: [x, 0.28, z], c: 0x0c0d11, m: M.rubber, spin: [x, 0.28, z, SPIN.wheel] });
    },
  },
  slipper: {
    name: 'Lost Slipper', line: 'The other one is ahead of you. Always.', voice: 'purr',
    geo: (k) => {
      k.loft([
        { z: 1.75, w: 0.55, y0: 0.1, y1: 0.3, n: 3 }, { z: 1.0, w: 0.72, y0: 0.08, y1: 0.34, n: 3 }, { z: 0, w: 0.62, y0: 0.08, y1: 0.36, n: 3 }, { z: -1.0, w: 0.8, y0: 0.08, y1: 0.4, n: 3 },
        { z: -1.75, w: 0.6, y0: 0.1, y1: 0.34, n: 3 },
      ], { c: 0xc9a27a, m: M.matte }, 24, 5);
      k.loft([
        { z: 0.35, w: 0.78, y0: 0.2, y1: 1.22, n: 2.3 }, { z: -0.4, w: 0.86, y0: 0.16, y1: 1.2, n: 2.3 }, { z: -1.2, w: 0.84, y0: 0.14, y1: 0.95, n: 2.4 }, { z: -1.85, w: 0.5, y0: 0.18, y1: 0.6 },
      ], { c: 0xff6fae, m: M.matte }, 26, 6);
      for (let i = 0; i < 26; i++) {
        const a = (i / 26) * PI;
        k.ball(0.15 + (i % 3) * 0.03, { p: [Math.cos(a) * 0.8, 0.3 + Math.sin(a) * 0.95, 0.42], c: 0xfff3f8, m: M.matte }, 8, 6);
      }
      k.ball(0.3, { p: [0, 1.28, -0.75], c: 0xfff3f8, m: M.matte }, 14, 10);
      for (const s of [-1, 1]) {
        k.ball(0.09, { p: [s * 0.32, 0.92, -1.45], c: 0x111111, m: M.gloss });
        k.loft([{ z: 0.12, w: 0.14, y0: 0, y1: 0.1 }, { z: -0.12, w: 0.14, y0: 0, y1: 0.1 }], { p: [s * 0.32, 1.25, -0.5], c: 0xff6fae, m: M.matte }, 10, 2);
        k.cone(0.13, 0.95, { p: [s * 0.32, 1.55, -0.45], r: [-0.4, 0, -s * 0.25], c: 0xff6fae, m: M.matte, spin: [s * 0.32, 1.2, -0.45, SPIN.sway] }, 12);
        k.cone(0.13, 0.6, { p: [s * 0.3, 0.3, 2.05], r: [H, 0, 0], c: 0xffa0d0, m: M.glow(4) });
      }
      k.rbox(0.9, 0.06, 0.05, 0.02, { p: [0, 0.3, 1.76], c: 0xff1830, m: M.glow(5) });
    },
  },
  moth: {
    name: 'Moth', line: 'It only wants to be near the light.', voice: 'paper',
    geo: (k) => {
      k.loft([{ z: 1.5, w: 0.1, y0: 0.6, y1: 0.8 }, { z: 0.8, w: 0.36, y0: 0.4, y1: 0.98 }, { z: -0.2, w: 0.42, y0: 0.38, y1: 1.12 }, { z: -0.9, w: 0.34, y0: 0.5, y1: 1.08 }, { z: -1.25, w: 0.18, y0: 0.6, y1: 0.95 }], { c: 0xd9c3a0, m: M.matte }, 20, 5);
      for (const s of [-1, 1]) {
        const spin: [number, number, number, number] = [s * 0.3, 0.9, 0, SPIN.flap];
        k.ext([[0, 0.5], [1.1, 1.15], [2.1, 1.0], [2.0, 0.2], [1.1, -0.15], [0, -0.2]], 0.04, 0.01, { p: [s * 0.3, 0.92, -0.1], r: [-H, 0, 0], s: [s, 1, 1], c: 0xe9d3b0, m: [0, 0.7, 0.15, 0.35], spin });
        k.ext([[0, 0.1], [1.2, 0.1], [1.5, -0.7], [0.9, -1.35], [0.2, -0.8]], 0.04, 0.01, { p: [s * 0.25, 0.86, 0.1], r: [-H, 0, 0], s: [s, 1, 1], c: 0xb58a63, m: [0, 0.7, 0.1, 0.35], spin });
        k.disc(0.22, { p: [s * 1.6, 0.96, -0.75], r: [-H, 0, 0], c: 0xff7a2a, m: M.glow(2), spin }, 20);
        k.disc(0.11, { p: [s * 1.6, 0.975, -0.75], r: [-H, 0, 0], c: 0x1a0d08, m: M.matte, spin }, 16);
        k.ball(0.14, { p: [s * 0.2, 0.92, -1.2], c: 0xff3a2a, m: M.glow(2.5) });
        k.tube([[s * 0.1, 1.0, -1.2], [s * 0.4, 1.4, -1.5], [s * 0.75, 1.5, -1.7]], 0.025, { c: 0xe9d3b0, m: M.matte }, 10, 5);
        for (let i = 0; i < 6; i++) k.box(0.2, 0.015, 0.02, { p: [s * (0.3 + i * 0.08), 1.3 + i * 0.03, -1.42 - i * 0.05], r: [0, 0, s * 0.8], c: 0xe9d3b0, m: M.matte });
      }
      k.box(0.12, 0.05, 0.3, { p: [0, 0.7, 1.5], c: 0xff1830, m: M.glow(5) });
    },
  },
  nautilus: {
    name: 'Snail, Turbocharged', line: 'Home is where the boost is.', voice: 'jet',
    geo: (k) => {
      k.loft([{ z: 2.0, w: 0.2, y0: 0.02, y1: 0.16 }, { z: 1.0, w: 0.62, y0: 0.02, y1: 0.5 }, { z: -0.6, w: 0.66, y0: 0.02, y1: 0.62 }, { z: -1.5, w: 0.5, y0: 0.06, y1: 0.86 }, { z: -2.0, w: 0.34, y0: 0.35, y1: 0.95 }], { c: 0x9be15d, m: [0, 0.18, 0, 0.35] }, 22, 6);
      // Shell: a shrinking spiral of rings
      for (let i = 0; i < 34; i++) {
        const t = i / 34;
        const a = t * PI * 4.6 - 0.6;
        const R = 0.86 * Math.pow(1 - t, 0.9);
        const r = 0.52 * Math.pow(1 - t, 0.95) + 0.05;
        k.ball(r, { p: [t * 0.12, 1.12 + Math.sin(a) * R, 0.35 - Math.cos(a) * R], s: [1.15, 1, 1], c: i % 4 < 2 ? 0xff5470 : 0xffd166, m: M.pearl }, 14, 10);
      }
      for (const s of [-1, 1]) {
        k.tube([[s * 0.18, 0.85, -1.75], [s * 0.3, 1.3, -1.95], [s * 0.36, 1.6, -2.1]], 0.05, { c: 0x9be15d, m: M.gloss, spin: [s * 0.18, 0.85, -1.75, SPIN.sway] }, 10, 7);
        k.ball(0.12, { p: [s * 0.36, 1.64, -2.12], c: 0xffffff, m: M.glow(1.6), spin: [s * 0.18, 0.85, -1.75, SPIN.sway] }, 12, 8);
        k.cyl(0.2, 0.26, 0.9, { p: [s * 0.72, 0.62, 0.9], r: [H, 0, 0], c: 0xc8ccd6, m: M.chrome }, 16);
        k.cone(0.2, 1.2, { p: [s * 0.72, 0.62, 1.9], r: [H, 0, 0], c: 0x59d0ff, m: M.glow(5) }, 12, 3);
      }
    },
    vert: 'if(aMat.z>3.)p.z+=(p.z-1.3)*(uParts.w*1.2+.2*sin(uTime*44.));if(p.y<.6&&aCol.g>.6)p.y*=1.+.18*sin(p.z*4.-uParts.x*.6);',
  },
  umbrella: {
    name: 'Umbrella', line: 'Also works the other way up.', voice: 'paper',
    geo: (k) => {
      const col = [0xff2f4e, 0xfff2dc];
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * PI * 2;
        const g = petal(1.75, PI / 4, 0.62);
        k.add(g, { p: [0, 1.75, 0], r: [0, a, 0], c: col[i % 2], m: [0, 0.4, 0, 0.15] });
        k.tube([[0, 2.36, 0], [Math.cos(a) * 1.0, 2.14, -Math.sin(a) * 1.0], [Math.cos(a) * 1.72, 1.74, -Math.sin(a) * 1.72]], 0.02, { c: 0xe6ebf5, m: M.chrome }, 8, 5);
      }
      k.cyl(0.045, 0.045, 1.9, { p: [0, 1.45, 0], c: 0xe6ebf5, m: M.chrome }, 10);
      k.cone(0.06, 0.32, { p: [0, 2.5, 0], c: 0xe6ebf5, m: M.chrome }, 10);
      k.tube([[0, 0.6, 0], [0, 0.22, 0], [0, 0.1, 0.22], [0, 0.3, 0.42]], 0.075, { c: 0x7a3a1a, m: M.gloss }, 18, 10);
      k.rbox(1.0, 0.1, 1.5, 0.05, { p: [0, 0.5, 0], c: 0x23262f, m: M.gloss });
      for (const s of [-1, 1]) {
        wheel(k, s * 0.6, 0.28, -0.55, 0.28, 0.14, true, 0xffd98a);
        wheel(k, s * 0.6, 0.28, 0.6, 0.28, 0.14, false, 0xffd98a);
      }
      k.rbox(0.8, 0.06, 0.05, 0.02, { p: [0, 0.58, 0.78], c: 0xff1830, m: M.glow(5) });
    },
    vert: 'if(p.y>1.7){float q=length(p.xz);p.y+=sin(uTime*13.+atan(p.z,p.x)*4.)*.03*q+uParts.z*q*.14;}',
  },
  mower: {
    name: 'Ride-On Mower', line: 'The neighbours have started a petition.', voice: 'motor',
    geo: (k) => {
      const red = 0xe3261c;
      k.loft([{ z: -1.9, w: 0.42, y0: 0.55, y1: 1.0, n: 4 }, { z: -1.6, w: 0.5, y0: 0.5, y1: 1.12, n: 4 }, { z: -0.6, w: 0.52, y0: 0.5, y1: 1.2, n: 4 }, { z: -0.35, w: 0.46, y0: 0.5, y1: 1.15, n: 4 }], { c: red, m: M.paint }, 24, 4);
      k.rbox(2.1, 0.22, 1.3, 0.1, { p: [0, 0.32, -0.25], c: 0xf5c518, m: M.paint });
      k.rbox(1.3, 0.16, 1.7, 0.06, { p: [0, 0.6, 0.75], c: red, m: M.paint });
      k.rbox(0.9, 0.2, 0.75, 0.09, { p: [0, 0.98, 0.95], c: 0x15161c, m: LEATHER });
      k.rbox(0.9, 0.7, 0.18, 0.09, { p: [0, 1.35, 1.32], r: [-0.15, 0, 0], c: 0x15161c, m: LEATHER });
      k.torus(0.3, 0.045, { p: [0, 1.5, 0.05], r: [-0.9, 0, 0], c: 0x15161c, m: M.rubber });
      k.cyl(0.04, 0.05, 0.6, { p: [0, 1.25, -0.12], r: [0.5, 0, 0], c: 0x333843, m: M.metal }, 8);
      k.cyl(0.07, 0.07, 0.7, { p: [0.36, 1.4, -1.0], c: 0xc8ccd6, m: M.chrome }, 12);
      k.rbox(1.5, 0.75, 0.9, 0.2, { p: [0, 0.95, 1.95], c: 0x2f7d3a, m: M.matte }, 3);
      for (const s of [-1, 1]) {
        wheel(k, s * 0.62, 0.32, -1.35, 0.32, 0.24, true, 0xf5c518);
        wheel(k, s * 0.82, 0.52, 0.85, 0.52, 0.42, false, 0xf5c518);
        k.cyl(0.12, 0.12, 0.05, { p: [s * 0.25, 0.86, -1.92], r: [H, 0, 0], c: 0xfff4d8, m: M.glow(5) }, 16);
        k.box(0.3, 0.12, 0.05, { p: [s * 0.5, 0.95, 2.42], c: 0xff1830, m: M.glow(5) });
      }
    },
  },
  pen: {
    name: 'Fountain Pen', line: 'Mightier than the guard rail.', voice: 'paper',
    geo: (k) => {
      k.lathe([[0.001, -2.0], [0.3, -1.98], [0.42, -1.6], [0.46, 0.2], [0.42, 0.9], [0.34, 1.1], [0.001, 1.1]], { p: [0, 0.75, 0], r: [-H, 0, 0], c: 0x12131a, m: M.gloss }, 28);
      k.cyl(0.475, 0.475, 0.16, { p: [0, 0.75, -0.25], r: [H, 0, 0], c: 0xffd36a, m: M.gold }, 28);
      k.cyl(0.45, 0.45, 0.07, { p: [0, 0.75, 1.5], r: [H, 0, 0], c: 0xffd36a, m: M.gold }, 28);
      k.ext([[-0.3, 0], [-0.33, 0.45], [0, 1.45], [0.33, 0.45], [0.3, 0]], 0.09, 0.03, { r: [-H, 0, 0], p: [0, 0.75, -1.05], c: 0xffd36a, m: M.gold });
      k.cyl(0.08, 0.08, 0.13, { p: [0, 0.78, -1.5], c: 0x0a0a0c }, 14);
      k.box(0.02, 0.12, 0.85, { p: [0, 0.76, -1.98], c: 0x0a0a0c });
      k.rbox(0.13, 0.09, 1.5, 0.04, { p: [0, 1.25, 0.95], c: 0xffd36a, m: M.gold });
      k.ball(0.1, { p: [0, 1.22, 0.25], c: 0xffd36a, m: M.gold });
      k.disc(0.27, { p: [0, 0.75, 2.02], c: 0xff1830, m: M.glow(4) }, 20);
      for (const s of [-1, 1]) {
        wheel(k, s * 0.56, 0.3, -0.75, 0.3, 0.14, true, 0xffd36a);
        wheel(k, s * 0.56, 0.3, 1.2, 0.3, 0.14, false, 0xffd36a);
      }
    },
  },
  windup: {
    name: 'Wind-Up Beetle', line: 'Fully wound. Emotionally too.', voice: 'clockwork',
    geo: (k) => {
      const c = 0x1fa88e;
      k.loft([{ z: 1.75, w: 0.4, y0: 0.35, y1: 0.7 }, { z: 1.1, w: 0.95, y0: 0.22, y1: 1.2 }, { z: 0, w: 1.06, y0: 0.2, y1: 1.42 }, { z: -0.95, w: 0.86, y0: 0.24, y1: 1.12 }, { z: -1.2, w: 0.6, y0: 0.3, y1: 0.9 }], { c, m: M.oil }, 28, 6);
      k.ball(0.55, { p: [0, 0.68, -1.45], s: [1.1, 0.8, 0.9], c: 0x15323a, m: M.pearl }, 20, 14);
      k.box(0.04, 0.05, 2.5, { p: [0, 1.33, 0.3], r: [0.12, 0, 0], c: 0xffd36a, m: M.gold });
      for (let i = 0; i < 10; i++) k.ball(0.045, { p: [(i % 2 ? 1 : -1) * (0.5 + 0.3 * Math.sin(i)), 1.1, -0.6 + i * 0.22], c: 0xffd36a, m: M.gold }, 8, 6);
      const key: [number, number, number, number] = [0, 0.9, 1.9, SPIN.prop];
      k.cyl(0.06, 0.06, 0.7, { p: [0, 0.9, 1.9], r: [H, 0, 0], c: 0xffd36a, m: M.gold, spin: key }, 10);
      for (const s of [-1, 1]) {
        k.torus(0.3, 0.08, { p: [s * 0.36, 0.9, 2.2], c: 0xffd36a, m: M.gold, spin: key }, 8, 22);
        k.ball(0.15, { p: [s * 0.32, 0.86, -1.82], c: 0xfff4d8, m: M.glow(4) }, 12, 8);
        k.tube([[s * 0.15, 0.95, -1.7], [s * 0.4, 1.5, -2.1], [s * 0.75, 1.55, -2.45]], 0.028, { c: 0xffd36a, m: M.gold, spin: [s * 0.15, 0.95, -1.7, SPIN.sway] }, 10, 5);
        k.box(0.32, 0.1, 0.06, { p: [s * 0.55, 0.6, 1.62], c: 0xff1830, m: M.glow(5) });
        for (let i = 0; i < 3; i++) {
          const z = -0.75 + i * 0.75;
          k.tube([[s * 0.8, 0.5, z], [s * 1.25, 0.7, z], [s * 1.45, 0.04, z]], 0.05, { c: 0xffd36a, m: M.gold, spin: [s * 0.8, 0.5, z, SPIN.legs] }, 10, 6);
        }
      }
    },
  },
  sled: {
    name: 'Night Sled', line: 'Pulled by something polite.', voice: 'purr',
    geo: (k) => {
      const w = 0xb5202c;
      for (const s of [-1, 1]) {
        k.tube([[s * 0.72, 0.08, 1.9], [s * 0.72, 0.06, 0], [s * 0.72, 0.08, -1.5], [s * 0.72, 0.45, -2.15], [s * 0.72, 0.85, -2.05], [s * 0.72, 0.85, -1.8]], 0.07, { c: 0xffd36a, m: M.gold }, 30, 8);
        for (const z of [-1.1, 0, 1.1]) k.cyl(0.05, 0.05, 0.6, { p: [s * 0.66, 0.36, z], c: 0xffd36a, m: M.gold }, 8);
        k.loft([{ z: 1.7, w: 0.05, y0: 0.62, y1: 1.7 }, { z: 0.8, w: 0.06, y0: 0.62, y1: 1.05 }, { z: -0.6, w: 0.06, y0: 0.62, y1: 1.0 }, { z: -1.6, w: 0.05, y0: 0.62, y1: 1.5 }], { p: [s * 0.8, 0, 0], c: w, m: M.paint }, 10, 5);
        k.ball(0.2, { p: [s * 0.8, 1.85, 1.6], c: 0xffd9a0, m: M.glow(4) });
        k.ball(0.16, { p: [s * 0.8, 1.62, -1.62], c: 0xffd9a0, m: M.glow(4) });
      }
      k.rbox(1.6, 0.12, 3.2, 0.05, { p: [0, 0.66, 0], c: w, m: M.paint });
      k.rbox(1.5, 0.34, 0.9, 0.14, { p: [0, 0.9, 0.9], c: 0xf6efe4, m: M.matte }, 4);
      k.rbox(1.5, 0.95, 0.3, 0.14, { p: [0, 1.25, 1.42], r: [-0.18, 0, 0], c: 0xf6efe4, m: M.matte }, 4);
      k.rbox(0.62, 0.52, 0.62, 0.05, { p: [-0.3, 0.98, -0.5], r: [0, 0.3, 0], c: 0x2a7de1, m: M.satin });
      k.box(0.12, 0.54, 0.64, { p: [-0.3, 0.98, -0.5], r: [0, 0.3, 0], c: 0xffd36a, m: M.gold });
      k.rbox(1.2, 0.07, 0.05, 0.02, { p: [0, 0.68, 1.7], c: 0xff1830, m: M.glow(5) });
    },
  },
  skate: {
    name: 'Roller Skate', line: 'Size forty-four hundred.', voice: 'cart',
    geo: (k) => {
      const c = 0xfff3e2;
      k.loft([{ z: 1.7, w: 0.52, y0: 0.62, y1: 1.05, n: 3 }, { z: 1.0, w: 0.6, y0: 0.58, y1: 1.2, n: 3 }, { z: -0.2, w: 0.58, y0: 0.58, y1: 1.2, n: 2.8 }, { z: -1.2, w: 0.66, y0: 0.58, y1: 1.0, n: 2.8 }, { z: -1.8, w: 0.4, y0: 0.62, y1: 0.86 }], { c, m: M.gloss }, 24, 5);
      k.loft([{ z: 0.62, w: 0.44, y0: -0.5, y1: 0.5, n: 2.6 }, { z: 0, w: 0.52, y0: -0.56, y1: 0.56, n: 2.6 }, { z: -1.4, w: 0.56, y0: -0.6, y1: 0.6, n: 2.6 }], { p: [0, 1.1, 0.95], r: [H + 0.06, 0, 0], c, m: M.gloss }, 24, 4);
      k.torus(0.56, 0.09, { p: [0, 2.46, 0.92], r: [H, 0, 0], s: [1, 1.05, 1], c: 0xff7a1a, m: M.matte }, 8, 26);
      for (const [i, col] of [0xff3d2e, 0xff9a1f, 0xffd93b].entries()) for (const s of [-1, 1]) k.box(0.03, 0.12, 1.5, { p: [s * 0.62, 0.78 + i * 0.14, -0.1], r: [0.1, 0, 0], c: col, m: M.gloss });
      for (let i = 0; i < 5; i++) k.capsule(0.035, 0.5, { p: [0, 1.22 + i * 0.2, 0.12 - i * 0.03 - (i === 0 ? 0.2 : 0)], r: [0, 0, H], c: 0xff3d2e, m: M.matte }, 4, 8);
      k.rbox(0.9, 0.14, 3.2, 0.05, { p: [0, 0.54, 0], c: 0xb5202c, m: M.gloss });
      for (const s of [-1, 1]) for (const z of [-1.1, 1.1]) wheel(k, s * 0.52, 0.3, z, 0.3, 0.32, z < 0, 0xfff3e2, 0xff7a1a);
      k.cyl(0.2, 0.24, 0.3, { p: [0, 0.38, -1.75], r: [0.6, 0, 0], c: 0xff3d2e, m: M.rubber });
      k.rbox(0.8, 0.08, 0.05, 0.02, { p: [0, 0.72, 1.72], c: 0xff1830, m: M.glow(5) });
    },
  },
  anvil: {
    name: 'Anvil', line: 'Aerodynamics: declined.', voice: 'hum',
    geo: (k) => {
      const m: Mat = [1, 0.34, 0, 0.12];
      const c = 0x5a6474;
      k.ext([[-1.0, 0], [1.0, 0], [0.9, 0.3], [0.45, 0.55], [0.42, 0.85], [0.85, 1.1], [0.85, 1.55], [-0.85, 1.55], [-0.85, 1.1], [-0.42, 0.85], [-0.45, 0.55], [-0.9, 0.3]], 1.5, 0.06, { c, m });
      k.lathe([[0.4, 0], [0.34, 0.7], [0.2, 1.3], [0.001, 1.7]], { p: [0, 1.32, -0.7], r: [-H, 0, 0], s: [1.6, 1, 0.55], c, m }, 22);
      k.rbox(1.5, 0.42, 0.9, 0.05, { p: [0, 1.33, 1.05], c, m });
      k.rbox(1.0, 0.07, 0.05, 0.02, { p: [0, 1.36, 1.52], c: 0xff1830, m: M.glow(5) });
      for (const s of [-1, 1]) {
        k.ext([[0, 0], [0.9, 0.5], [1.15, 0.2], [0.9, -0.1], [0, -0.25]], 0.05, 0.02, { p: [s * 0.8, 1.2, 0.3], r: [0.3, 0, 0], s: [s, 1, 1], c: 0xfff6e4, m: M.matte, spin: [s * 0.8, 1.2, 0.3, SPIN.flap] });
        k.ball(0.09, { p: [s * 0.3, 1.5, -0.9], c: 0xffffff, m: M.glow(1.5) }, 10, 8);
      }
    },
  },
  suitcase: {
    name: 'Unclaimed Suitcase', line: 'Contents: unknown. Humming: yes.', voice: 'cart',
    geo: (k) => {
      k.rbox(1.7, 1.15, 2.6, 0.2, { p: [0, 0.98, 0], c: 0xa35a2a, m: LEATHER }, 4);
      for (const z of [-0.75, 0.75]) k.rbox(1.76, 1.2, 0.2, 0.08, { p: [0, 0.98, z], c: 0x5b2c14, m: LEATHER });
      k.rbox(1.74, 0.05, 2.64, 0.02, { p: [0, 1.05, 0], c: 0xffd36a, m: M.gold });
      k.tube([[-0.35, 1.52, 0], [-0.3, 1.78, 0], [0.3, 1.78, 0], [0.35, 1.52, 0]], 0.06, { c: 0x5b2c14, m: LEATHER }, 20, 8);
      const st: [number, number, number, number, number][] = [[-0.5, 1.57, -0.35, 0xff4a3a, 0.3], [0.45, 1.57, 0.3, 0x2ec4b6, 0.5], [-0.35, 1.57, 0.95, 0xffd23b, -0.4], [0.5, 1.57, -1.0, 0xf6efe4, 0.1]];
      for (const [x, y, z, c, r] of st) k.cyl(0.24, 0.24, 0.02, { p: [x, y, z], r: [0, r, 0], c, m: M.satin }, 18);
      for (const s of [-1, 1]) {
        k.box(0.03, 0.5, 0.7, { p: [s * 0.86, 0.95, 0.1], r: [0, 0, s * 0.02], c: s > 0 ? 0xffd23b : 0xff6fae, m: M.satin });
        wheel(k, s * 0.66, 0.24, -1.0, 0.24, 0.16, true);
        wheel(k, s * 0.66, 0.24, 1.0, 0.24, 0.16, false);
        k.ball(0.1, { p: [s * 0.55, 0.9, -1.32], c: 0xfff4d8, m: M.glow(5) });
      }
      k.rbox(1.2, 0.08, 0.05, 0.02, { p: [0, 0.75, 1.31], c: 0xff1830, m: M.glow(5) });
    },
  },
  gramophone: {
    name: 'Gramophone', line: 'Drives in the key of the road.', voice: 'organ',
    geo: (k) => {
      k.rbox(1.5, 0.6, 1.8, 0.08, { p: [0, 0.72, 0], c: 0x5b2c14, m: M.gloss });
      k.rbox(1.62, 0.1, 1.92, 0.04, { p: [0, 1.02, 0], c: 0x7a3f1f, m: M.gloss });
      k.cyl(0.68, 0.68, 0.05, { p: [0, 1.1, 0], c: 0x0b0b10, m: [0.3, 0.12, 0, 0.35], spin: [0, 0, 0, SPIN.twirl] }, 34);
      k.cyl(0.2, 0.2, 0.06, { p: [0, 1.11, 0], c: 0xff3d2e, m: M.satin, spin: [0, 0, 0, SPIN.twirl] }, 20);
      k.box(0.1, 0.065, 0.04, { p: [0.1, 1.115, 0], c: 0xffffff, spin: [0, 0, 0, SPIN.twirl] });
      k.tube([[0.4, 1.16, -0.3], [0.62, 1.3, 0.2], [0.55, 1.7, 0.75], [0.1, 2.0, 0.7]], 0.07, { c: 0xffd36a, m: M.gold }, 20, 8);
      const horn: [number, number][] = [[0.07, 0], [0.12, 0.4], [0.24, 0.8], [0.5, 1.15], [0.98, 1.38], [1.05, 1.36], [0.95, 1.3], [0.45, 1.08], [0.16, 0.7]];
      k.lathe(horn, { p: [0.05, 2.0, 0.65], r: [1.05, 0, 0], c: 0xffb52e, m: M.gold }, 12);
      for (const s of [-1, 1]) {
        wheel(k, s * 0.86, 0.34, -0.72, 0.34, 0.2, true, 0xffd36a);
        wheel(k, s * 0.86, 0.34, 0.72, 0.34, 0.2, false, 0xffd36a);
        k.ball(0.1, { p: [s * 0.5, 0.75, -0.94], c: 0xfff4d8, m: M.glow(5) });
      }
      k.rbox(1.1, 0.08, 0.05, 0.02, { p: [0, 0.6, 0.93], c: 0xff1830, m: M.glow(5) });
    },
    vert: 'if(aCol.r>.9&&p.y>2.1){float b=uBeat.x*.12;p+=normalize(p-vec3(0.,2.3,.9))*b;}',
  },
  board: {
    name: 'Surfboard, Occupied', line: 'The dog has better balance than you.', voice: 'bubble',
    geo: (k) => {
      k.loft([{ z: 2.1, w: 0.24, y0: 0.3, y1: 0.42 }, { z: 1.4, w: 0.62, y0: 0.24, y1: 0.42 }, { z: 0, w: 0.78, y0: 0.2, y1: 0.4 }, { z: -1.5, w: 0.6, y0: 0.26, y1: 0.44 }, { z: -2.4, w: 0.08, y0: 0.62, y1: 0.7 }], { c: 0xfff6e2, m: M.gloss }, 24, 6);
      k.box(0.16, 0.03, 3.4, { p: [0, 0.42, -0.1], c: 0xff4a2e, m: M.gloss });
      for (const s of [-1, 1]) k.box(0.09, 0.03, 2.8, { p: [s * 0.3, 0.415, 0], c: 0x19b8c9, m: M.gloss });
      for (const x of [-0.3, 0, 0.3]) k.ext([[0, 0], [0.45, 0], [0.55, -0.4]], 0.04, 0.01, { p: [x, 0.24, 1.3], r: [0, -H, 0], c: 0xff4a2e, m: M.gloss });
      // The dog
      const f = 0xc98a4a;
      k.loft([{ z: 0.6, w: 0.2, y0: 0.85, y1: 1.25 }, { z: 0.2, w: 0.34, y0: 0.72, y1: 1.36 }, { z: -0.35, w: 0.32, y0: 0.78, y1: 1.42 }, { z: -0.6, w: 0.22, y0: 1.0, y1: 1.5 }], { c: f, m: M.matte }, 18, 5);
      k.ball(0.34, { p: [0, 1.7, -0.68], s: [1, 0.92, 1.05], c: f, m: M.matte }, 18, 14);
      k.ball(0.17, { p: [0, 1.6, -1.0], s: [1, 0.8, 1.2], c: 0xf3dcb8, m: M.matte }, 12, 10);
      k.ball(0.07, { p: [0, 1.68, -1.2], c: 0x111111, m: M.gloss }, 10, 8);
      k.rbox(0.62, 0.16, 0.1, 0.05, { p: [0, 1.8, -0.98], c: 0x111318, m: M.gloss });
      for (const s of [-1, 1]) {
        k.ext([[0, 0], [0.28, -0.1], [0.22, -0.52], [0.04, -0.4]], 0.05, 0.02, { p: [s * 0.24, 1.88, -0.62], s: [s, 1, 1], c: 0x7a4a22, m: M.matte, spin: [s * 0.24, 1.88, -0.62, SPIN.flap] });
        for (const z of [-0.42, 0.42]) k.capsule(0.09, 0.42, { p: [s * 0.24, 0.62, z], c: f, m: M.matte }, 4, 10);
      }
      k.capsule(0.05, 0.4, { p: [0, 1.35, 0.72], r: [0.8, 0, 0], c: f, m: M.matte, spin: [0, 1.2, 0.6, SPIN.sway] }, 4, 8);
      k.torus(0.26, 0.05, { p: [0, 1.42, -0.55], r: [1.1, 0, 0], c: 0xff1830, m: M.glow(2.5) }, 8, 20);
    },
  },
  egg: {
    name: 'Eggcup', line: 'Came first.', voice: 'squeak',
    geo: (k) => {
      k.lathe([[0.001, 0.34], [0.62, 0.34], [0.66, 0.42], [0.3, 0.52], [0.24, 0.66], [0.55, 0.86], [0.84, 1.2], [0.86, 1.42], [0.8, 1.42], [0.5, 1.0]], { c: 0x2f8fff, m: M.gloss }, 28);
      for (let i = 0; i < 10; i++) k.ball(0.07, { p: [Math.cos((i / 10) * PI * 2) * 0.82, 1.18, Math.sin((i / 10) * PI * 2) * 0.82], c: 0xffffff, m: M.gloss }, 8, 6);
      k.lathe([[0.001, 0.95], [0.5, 1.05], [0.74, 1.4], [0.72, 1.75], [0.62, 2.05]], { c: 0xffe9d2, m: M.satin }, 28);
      k.ball(0.58, { p: [0, 2.0, 0], s: [1, 0.72, 1], c: 0xffa51f, m: [0, 0.08, 0.25, 0] }, 22, 14);
      k.at([0.15, 2.55, 0.15], [0.35, 0, -0.4], 1, (q) => q.lathe([[0.62, 0], [0.5, 0.35], [0.26, 0.62], [0.001, 0.72]], { c: 0xffe9d2, m: M.satin, spin: [0, 0, 0, SPIN.bob] }, 28));
      for (const s of [-1, 1]) {
        k.rbox(0.18, 0.18, 1.8, 0.05, { p: [s * 0.16, 1.9, -0.05], r: [0.95, s * 0.25, 0], c: 0xe0a552, m: M.matte });
        wheel(k, s * 0.62, 0.26, -0.5, 0.26, 0.16, true, 0xffffff);
        wheel(k, s * 0.62, 0.26, 0.5, 0.26, 0.16, false, 0xffffff);
      }
      k.torus(0.87, 0.035, { p: [0, 1.42, 0], r: [H, 0, 0], c: 0xff1830, m: M.glow(3) }, 6, 34);
    },
  },
  telly: {
    name: 'Portable Telly', line: 'You are on every channel.', voice: 'hum',
    geo: (k) => {
      k.rbox(1.9, 1.5, 1.4, 0.22, { p: [0, 1.15, 0], c: 0xff7a2a, m: M.gloss }, 4);
      k.rbox(1.6, 1.2, 0.3, 0.2, { p: [0, 1.17, 0.66], c: 0x1b1d24, m: M.gloss }, 4);
      k.loft([{ z: -0.62, w: 0.66, y0: 0.72, y1: 1.62, n: 4 }, { z: -0.82, w: 0.55, y0: 0.82, y1: 1.52, n: 4 }], { c: 0x8fe8ff, m: M.glow(1.6) }, 24, 3);
      for (const s of [-1, 1]) {
        k.cyl(0.022, 0.022, 1.5, { p: [s * 0.42, 2.5, 0.1], r: [0.1, 0, -s * 0.55], c: 0xe6ebf5, m: M.chrome }, 6);
        k.ball(0.06, { p: [s * 0.8, 3.12, 0.16], c: 0xff1830, m: M.glow(5) }, 8, 6);
        for (const z of [-0.45, 0.5]) k.tube([[s * 0.6, 0.5, z], [s * 0.85, 0.3, z], [s * 0.95, 0.08, z]], 0.06, { c: 0xe6ebf5, m: M.chrome, spin: [s * 0.6, 0.5, z, SPIN.legs] }, 8, 7);
      }
      for (let i = 0; i < 5; i++) k.box(0.9, 0.04, 0.03, { p: [0, 0.8 + i * 0.13, 0.83], c: 0x3a3f4c });
      k.plane(1.1, 0.42, { p: [0, 1.5, 0.83], c: 0x9fffb0, m: M.glow(1) });
      k.rbox(1.1, 0.06, 0.05, 0.02, { p: [0, 0.66, 0.84], c: 0xff1830, m: M.glow(5) });
    },
    frag: 'if(vM.z>.9&&vM.z<1.7){float n=h21(floor(o.l.xy*24.)+floor(uTime*mix(24.,4.,uCalm)));o.emi*=.5+n*.9;}',
  },
  goose: {
    name: 'Goose', line: 'Not a vehicle. Do not tell it that.', voice: 'squeak',
    geo: (k) => {
      const w = 0xf8f4ec;
      k.loft([{ z: 1.9, w: 0.12, y0: 1.1, y1: 1.35 }, { z: 1.2, w: 0.6, y0: 0.65, y1: 1.4 }, { z: 0.2, w: 0.92, y0: 0.42, y1: 1.5 }, { z: -0.8, w: 0.72, y0: 0.55, y1: 1.4 }, { z: -1.2, w: 0.34, y0: 0.85, y1: 1.35 }], { c: w, m: M.matte }, 24, 6);
      k.tube([[0, 1.15, -0.9], [0, 1.6, -1.35], [0, 2.3, -1.3], [0, 2.75, -1.45]], 0.2, { c: w, m: M.matte, spin: [0, 1.1, -0.9, SPIN.sway] }, 18, 12);
      k.ball(0.32, { p: [0, 2.85, -1.5], c: w, m: M.matte, spin: [0, 1.1, -0.9, SPIN.sway] }, 16, 12);
      k.cone(0.17, 0.6, { p: [0, 2.8, -1.98], r: [-H, 0, 0], c: 0xff8a1f, m: M.gloss, spin: [0, 1.1, -0.9, SPIN.sway] }, 10);
      for (const s of [-1, 1]) {
        k.ball(0.06, { p: [s * 0.24, 2.94, -1.62], c: 0x0a0a0a, m: M.gloss, spin: [0, 1.1, -0.9, SPIN.sway] }, 8, 6);
        k.ext([[0, 0.5], [1.0, 0.7], [1.7, 0.1], [1.2, -0.5], [0, -0.6]], 0.08, 0.02, { p: [s * 0.8, 1.2, 0.2], r: [-H, 0, 0], s: [s, 1, 1], c: 0xe4dfd4, m: M.matte, spin: [s * 0.8, 1.2, 0.2, SPIN.flap] });
        const leg: [number, number, number, number] = [s * 0.32, 0.6, 0.1, SPIN.legs];
        k.cyl(0.06, 0.06, 0.62, { p: [s * 0.32, 0.34, 0.1], c: 0xff8a1f, m: M.gloss, spin: leg }, 8);
        k.ext([[0, 0], [0.24, 0.42], [0, 0.34], [-0.24, 0.42]], 0.05, 0.01, { p: [s * 0.32, 0.05, 0.2], r: [-H, 0, 0], c: 0xff8a1f, m: M.gloss, spin: leg });
      }
      k.box(0.5, 0.06, 0.05, { p: [0, 1.22, 1.72], c: 0xff1830, m: M.glow(5) });
    },
  },
} satisfies Record<string, CarForm>;

export type CarId = keyof typeof CARS;
export const CAR_IDS = Object.keys(CARS) as CarId[];

export function buildCar(id: CarId, made: (shape: (k: Kit) => void) => THREE.BufferGeometry): { geo: THREE.BufferGeometry; vert?: string; frag?: string } {
  const form: CarForm = CARS[id];
  return { geo: made((k) => form.geo(k)), ...(form.vert ? { vert: form.vert } : {}), ...(form.frag ? { frag: form.frag } : {}) };
}
