import * as THREE from 'three';
import { M, type Kit, type Mat } from '../render/kit';

/** The real things: his car, her house, the bed. Sizes in metres. Cars point at -z like everywhere else in the game. */

const RUST = 0xb5442a;
const GLASS: Mat = [0.5, 0.05, 0, 0];

/** An old hatchback with one good wing. 3.7 m long, driver on the right. */
export function hatchback(k: Kit): void {
  const paint: Mat = [0.15, 0.22, 0, 0];
  const trim = { c: 0x14151a, m: M.satin };
  k.loft([
    { z: -1.9, w: 0.6, y0: 0.4, y1: 0.62, n: 5 }, { z: -1.84, w: 0.71, y0: 0.32, y1: 0.7, n: 5.5 }, { z: -1.4, w: 0.755, y0: 0.27, y1: 0.8, n: 6 }, { z: -0.8, w: 0.775, y0: 0.25, y1: 0.88, n: 6.5 },
    { z: 0.2, w: 0.785, y0: 0.24, y1: 0.9, n: 7 }, { z: 1.2, w: 0.78, y0: 0.25, y1: 0.91, n: 7 }, { z: 1.7, w: 0.75, y0: 0.3, y1: 0.9, n: 6 }, { z: 1.84, w: 0.68, y0: 0.38, y1: 0.82, n: 5 },
  ], { c: RUST, m: paint }, 36, 5);
  k.loft([
    { z: -0.86, w: 0.6, y0: 0.82, y1: 0.89, n: 5 }, { z: -0.62, w: 0.63, y0: 0.82, y1: 1.08, n: 5 }, { z: -0.26, w: 0.63, y0: 0.82, y1: 1.36, n: 5 }, { z: 0.0, w: 0.625, y0: 0.82, y1: 1.395, n: 5 }, { z: 1.0, w: 0.62, y0: 0.82, y1: 1.385, n: 5 },
    { z: 1.42, w: 0.61, y0: 0.82, y1: 1.28, n: 5 }, { z: 1.72, w: 0.6, y0: 0.82, y1: 0.94, n: 5 },
  ], { c: 0x06080c, m: GLASS }, 32, 5);
  k.loft([
    { z: -0.32, w: 0.56, y0: 1.33, y1: 1.36, n: 5 }, { z: -0.2, w: 0.615, y0: 1.345, y1: 1.405, n: 6 }, { z: 0.4, w: 0.625, y0: 1.35, y1: 1.43, n: 6 }, { z: 1.1, w: 0.615, y0: 1.33, y1: 1.41, n: 6 }, { z: 1.34, w: 0.57, y0: 1.29, y1: 1.33, n: 5 },
  ], { c: RUST, m: paint }, 30, 4);
  for (const s of [-1, 1]) {
    k.tube([[s * 0.66, 0.9, -0.84], [s * 0.625, 1.14, -0.52], [s * 0.6, 1.365, -0.2]], 0.024, { c: RUST, m: paint }, 14, 8);
    k.tube([[s * 0.635, 0.88, 0.36], [s * 0.605, 1.37, 0.33]], 0.03, { c: RUST, m: paint }, 6, 8);
    k.tube([[s * 0.64, 0.88, 1.66], [s * 0.61, 1.12, 1.52], [s * 0.585, 1.33, 1.28]], 0.045, { c: RUST, m: paint }, 12, 8);
    k.rbox(0.09, 0.09, 0.14, 0.03, { p: [s * 0.8, 0.98, -0.56], c: 0x14151a, m: M.gloss });
    k.box(0.012, 0.012, 1.5, { ...trim, p: [s * 0.787, 0.6, 0.05] });
    k.box(0.01, 0.5, 0.01, { ...trim, p: [s * 0.787, 0.62, 0.36] });
    k.rbox(0.02, 0.025, 0.12, 0.01, { p: [s * 0.795, 0.76, 0.22], c: 0xc8ccd6, m: M.chrome });
    // Arches
    for (const z of [-1.2, 1.18]) k.torus(0.335, 0.03, { ...trim, p: [s * 0.765, 0.3, z], r: [0, Math.PI / 2, 0] }, 8, 22, Math.PI);
    k.cyl(0.125, 0.125, 0.06, { p: [s * 0.5, 0.575, -1.86], r: [Math.PI / 2, 0, 0], c: 0xfff0cf, m: M.glow(6) }, 26);
    k.torus(0.13, 0.016, { p: [s * 0.5, 0.575, -1.885], c: 0xc8ccd6, m: M.chrome }, 8, 28);
    k.rbox(0.13, 0.055, 0.03, 0.012, { p: [s * 0.5, 0.4, -1.88], c: 0xff8a1f, m: M.glow(0.9) });
    k.rbox(0.13, 0.22, 0.04, 0.02, { p: [s * 0.6, 0.66, 1.83], c: 0xff1a22, m: M.glow(3.4) });
  }
  k.rbox(1.42, 0.13, 0.12, 0.04, { p: [0, 0.36, -1.9], c: 0x1b1c22, m: M.rubber });
  k.rbox(1.42, 0.14, 0.12, 0.04, { p: [0, 0.36, 1.86], c: 0x1b1c22, m: M.rubber });
  for (let i = 0; i < 4; i++) k.box(0.68, 0.016, 0.02, { p: [0, 0.52 + i * 0.036, -1.895], c: 0x0b0c10, m: M.gloss });
  k.rbox(0.44, 0.1, 0.015, 0.006, { p: [0, 0.36, 1.925], c: 0xf0c83a, m: M.satin });
  k.rbox(0.44, 0.1, 0.015, 0.006, { p: [0, 0.36, -1.965], c: 0xf0ede2, m: M.satin });
  // The dent. He knows where it is.
  k.ball(0.09, { p: [-0.775, 0.52, 1.5], s: [0.12, 1, 1.4], c: 0x3a1a12, m: M.matte }, 12, 8);
  k.cyl(0.03, 0.03, 0.14, { p: [0.42, 0.27, 1.93], r: [Math.PI / 2, 0, 0], c: 0x55585f, m: M.metal }, 10);
  k.cyl(0.006, 0.004, 0.62, { p: [-0.5, 1.66, 0.1], r: [0.5, 0, 0], c: 0x20222a, m: M.metal }, 5);
}

export const WHEELS: readonly [number, number][] = [[-0.7, -1.2], [0.7, -1.2], [-0.7, 1.18], [0.7, 1.18]];
export function hatchbackWheels(k: Kit): void {
  for (const [x, z] of WHEELS) {
    const o = Math.sign(x);
    k.cyl(0.29, 0.29, 0.17, { p: [x, 0.29, z], r: [0, 0, Math.PI / 2], c: 0x0d0e11, m: M.rubber }, 26);
    k.cyl(0.17, 0.19, 0.02, { p: [x + o * 0.088, 0.29, z], r: [0, 0, Math.PI / 2], c: 0x9aa0aa, m: M.metal }, 22);
    for (let i = 0; i < 6; i++) k.cyl(0.026, 0.026, 0.02, { p: [x + o * 0.098, 0.29 + Math.cos(i * 1.047) * 0.11, z + Math.sin(i * 1.047) * 0.11], r: [0, 0, Math.PI / 2], c: 0x15161a }, 8);
  }
}
/** `uSpin` radians, `uSteer` for the front pair. */
export const WHEEL_V = 'vec3 c=vec3(sign(p.x)*.7,.29,p.z>0.?1.18:-1.2);vec3 q=p-c;q.yz=rot(-uSpin)*q.yz;n.yz=rot(-uSpin)*n.yz;if(p.z<0.){q.xz=rot(uSteer)*q.xz;n.xz=rot(uSteer)*n.xz;}p=c+q;';

/** What the camera sees from inside. Same car, only the parts around the driver. */
export function cockpit(k: Kit): void {
  const dark = { c: 0x17191f, m: M.satin };
  k.loft([{ z: -0.95, w: 0.68, y0: 0.6, y1: 0.86, n: 5 }, { z: -0.72, w: 0.68, y0: 0.52, y1: 0.92, n: 5 }, { z: -0.56, w: 0.67, y0: 0.56, y1: 0.88, n: 5 }, { z: -0.5, w: 0.66, y0: 0.62, y1: 0.8, n: 5 }], { ...dark }, 30, 5);
  k.rbox(0.42, 0.15, 0.2, 0.05, { ...dark, p: [0.36, 0.93, -0.66] }, 4);
  for (const x of [0.27, 0.44]) {
    k.cyl(0.058, 0.058, 0.01, { p: [x, 0.93, -0.558], r: [Math.PI / 2, 0, 0], c: 0x0a2a20, m: M.glow(0.7) }, 26);
    k.box(0.004, 0.044, 0.004, { p: [x + 0.008, 0.945, -0.55], r: [0, 0, -0.6], c: 0xff5a2a, m: M.glow(2.6) });
  }
  // Vents, heater sliders, radio
  for (const x of [-0.5, -0.02]) for (let i = 0; i < 4; i++) k.box(0.13, 0.007, 0.012, { p: [x, 0.8 + i * 0.018, -0.497], c: 0x08090c });
  k.rbox(0.2, 0.06, 0.02, 0.008, { p: [-0.02, 0.72, -0.49], c: 0x0b0c10, m: M.gloss });
  k.box(0.09, 0.018, 0.004, { p: [-0.04, 0.728, -0.478], c: 0xffa040, m: M.glow(1.6) });
  k.cyl(0.013, 0.013, 0.02, { p: [0.055, 0.72, -0.478], r: [Math.PI / 2, 0, 0], c: 0xc8ccd6, m: M.chrome }, 12);
  // Column and stalks
  k.cyl(0.03, 0.035, 0.24, { ...dark, p: [0.36, 0.85, -0.44], r: [1.18, 0, 0] });
  // Frame around the windscreen, roof, doors
  for (const s of [-1, 1]) {
    k.tube([[s * 0.69, 0.86, -0.9], [s * 0.655, 1.1, -0.6], [s * 0.62, 1.34, -0.28], [s * 0.6, 1.375, -0.1]], 0.03, { ...dark }, 20, 8);
    k.tube([[s * 0.655, 0.86, 0.38], [s * 0.61, 1.36, 0.34]], 0.038, { ...dark }, 6, 8);
    k.box(0.04, 0.62, 1.3, { p: [s * 0.735, 0.58, -0.24], c: 0x2a2c34, m: M.satin });
    k.rbox(0.06, 0.05, 0.5, 0.02, { p: [s * 0.7, 0.72, -0.06], c: 0x101116, m: M.rubber });
  }
  k.box(1.24, 0.03, 1.5, { p: [0, 1.395, 0.55], c: 0x4a4640, m: M.matte });
  k.box(1.24, 0.05, 0.12, { p: [0, 1.37, -0.17], c: 0x3a3732, m: M.matte });
  k.rbox(0.2, 0.06, 0.03, 0.015, { p: [0, 1.29, -0.3], c: 0x101116, m: M.gloss });
  k.box(0.18, 0.045, 0.004, { p: [0, 1.29, -0.283], c: 0x3a4658, m: M.chrome });
  // Seats
  for (const x of [-0.36, 0.36]) {
    k.rbox(0.5, 0.16, 0.52, 0.06, { p: [x, 0.36, 0.16], r: [0.1, 0, 0], c: 0x4a3a2c, m: M.matte }, 4);
    k.rbox(0.48, 0.68, 0.15, 0.06, { p: [x, 0.73, 0.5], r: [0.2, 0, 0], c: 0x4a3a2c, m: M.matte }, 4);
    k.rbox(0.25, 0.17, 0.09, 0.04, { p: [x, 1.16, 0.6], r: [0.2, 0, 0], c: 0x4a3a2c, m: M.matte }, 4);
  }
  // A paper plane has been hanging from the mirror for years
  k.cyl(0.0014, 0.0014, 0.1, { p: [0, 1.21, -0.3], c: 0xf0ede2 }, 4);
  k.at([0, 1.15, -0.3], [0.3, 0.8, 0.1], 0.045, (q) => {
    for (const s of [-1, 1]) q.ext([[0, -1], [0.75 * s, 0.8], [0, 0.55]], 0.03, 0, { r: [-Math.PI / 2, 0, 0], c: 0xfffaf0, m: M.matte });
  });
}

export function steeringWheel(k: Kit): void {
  k.torus(0.175, 0.0145, { c: 0x0c0d11, m: M.rubber }, 12, 44);
  k.cyl(0.05, 0.055, 0.03, { r: [Math.PI / 2, 0, 0], c: 0x14151a, m: M.satin }, 20);
  for (const a of [0.25, Math.PI - 0.25, -Math.PI / 2]) k.at([0, 0, 0], [0, 0, a], 1, (q) => q.rbox(0.15, 0.026, 0.012, 0.005, { p: [0.1, 0, 0], c: 0x14151a, m: M.satin }));
}

/** A small house with the light on. The door is a prop of its own so that it can open. Front faces +z. */
export function house(k: Kit): void {
  const wall = { c: 0xb9aa98, m: M.matte };
  const wood = { c: 0x3a2214, m: M.satin };
  const [W, H, D] = [7.4, 5.2, 6];
  // Front wall around the door (x 1.1..2.1) and the window (x -2.7..-0.9)
  const wallBox = (x0: number, x1: number, y0: number, y1: number): void => void k.box(x1 - x0, y1 - y0, 0.24, { ...wall, p: [(x0 + x1) / 2, (y0 + y1) / 2, 0] });
  wallBox(-W / 2, -2.7, 0, H);
  wallBox(-0.9, 1.1, 0, H);
  wallBox(2.1, W / 2, 0, H);
  wallBox(-2.7, -0.9, 0, 0.95);
  wallBox(-2.7, -0.9, 2.35, H);
  wallBox(1.1, 2.1, 2.12, H);
  for (const s of [-1, 1]) k.box(0.24, H, D, { ...wall, p: [s * (W / 2 - 0.12), H / 2, -D / 2] });
  k.box(W, H, 0.2, { ...wall, p: [0, H / 2, -D] });
  k.ext([[-W / 2 - 0.4, 0], [W / 2 + 0.4, 0], [0, 2.9]], D + 0.8, 0.05, { p: [0, H - 0.05, -D / 2], c: 0x3c2a2c, m: M.matte });
  for (let i = 0; i < 9; i++) for (const s of [-1, 1]) k.box(4.75, 0.05, 0.03, { p: [s * 1.98, H + 1.4, 0.38 - i * 0.82], r: [0, 0, s * -0.64], c: 0x241719, m: M.matte });
  k.box(0.7, 1.7, 0.7, { p: [2.3, H + 2.2, -2], c: 0x7a4a3c, m: M.matte });
  k.cyl(0.13, 0.16, 0.34, { p: [2.3, H + 3.2, -2], c: 0x5a3a30, m: M.matte }, 12);
  // Upstairs, dark
  for (const x of [-1.8, 1.7]) {
    k.box(1.2, 1.2, 0.06, { p: [x, 3.8, 0.12], c: 0x05070c, m: GLASS });
    for (const o of [-0.62, 0, 0.62]) k.box(0.07, 1.3, 0.1, { ...wood, p: [x + o, 3.8, 0.15] });
    for (const o of [-0.62, 0.62]) k.box(1.3, 0.07, 0.1, { ...wood, p: [x, 3.8 + o, 0.15] });
  }
  // The window. It has been on every night.
  for (const x of [-2.74, -1.8, -0.86]) k.box(0.08, 1.5, 0.14, { ...wood, p: [x, 1.65, 0.12] });
  for (const y of [0.94, 1.8, 2.36]) k.box(1.96, 0.08, 0.14, { ...wood, p: [-1.8, y, 0.12] });
  k.box(2.1, 0.07, 0.3, { ...wood, p: [-1.8, 0.9, 0.2] });
  // Door frame, step, porch
  for (const x of [1.07, 2.13]) k.box(0.1, 2.2, 0.2, { ...wood, p: [x, 1.1, 0.08] });
  k.box(1.16, 0.1, 0.2, { ...wood, p: [1.6, 2.16, 0.08] });
  k.box(1.5, 0.14, 0.7, { p: [1.6, 0.07, 0.45], c: 0x77736c, m: M.matte });
  k.box(1.7, 0.08, 1, { p: [1.6, 2.5, 0.5], r: [0.12, 0, 0], c: 0x3c2a2c, m: M.matte });
  for (const x of [0.85, 2.35]) k.box(0.08, 2.5, 0.08, { ...wood, p: [x, 1.25, 0.88] });
  // Milk bottles, a pot, boots
  for (const [x, z] of [[0.98, 0.35], [1.0, 0.5]] as const) k.lathe([[0.001, 0.14], [0.04, 0.14], [0.04, 0.3], [0.018, 0.36], [0.02, 0.39]], { p: [x - 0.28, 0, z], c: 0xe8ecec, m: M.gloss }, 12);
  k.lathe([[0.001, 0], [0.15, 0], [0.2, 0.32], [0.17, 0.32]], { p: [2.75, 0, 0.5], c: 0x8a4a30, m: M.matte }, 16);
  for (let i = 0; i < 12; i++) k.ball(0.1, { p: [2.75 + Math.cos(i * 2.4) * 0.14, 0.42 + (i % 4) * 0.07, 0.5 + Math.sin(i * 2.4) * 0.14], c: 0x24402a, m: M.matte }, 8, 6);
  // Inside: a hallway, so the open door leads somewhere
  k.box(3.4, 0.05, D - 0.3, { p: [1.8, 0.03, -D / 2], c: 0x8a5a34, m: M.satin });
  k.box(0.1, H, D - 0.3, { p: [0.4, H / 2, -D / 2], c: 0xd8b078, m: M.matte });
  k.box(2.4, 2.8, 0.1, { p: [1.6, 1.4, -2.8], c: 0xd8b078, m: M.matte });
  k.rbox(0.5, 0.6, 0.04, 0.02, { p: [1.3, 1.55, -2.72], c: 0x5a3416, m: M.gloss });
  for (let i = 0; i < 4; i++) k.capsule(0.09, 0.5, { p: [0.55, 1.4 - (i % 2) * 0.08, -1 - i * 0.22], c: [0x7a2f2a, 0x2a4a6a, 0xc98a22, 0x3a4a34][i] as number, m: M.matte }, 5, 10);
}

/** Hinge at x = 0, opens inwards. */
export function frontDoor(k: Kit): void {
  k.box(0.98, 2.08, 0.06, { p: [0.49, 1.04, 0], c: 0x8a2a22, m: M.gloss });
  for (const [x, y, w, h] of [[0.28, 0.55, 0.3, 0.7], [0.7, 0.55, 0.3, 0.7], [0.28, 1.45, 0.3, 0.8], [0.7, 1.45, 0.3, 0.8]] as const) k.rbox(w, h, 0.03, 0.01, { p: [x, y, 0.025], c: 0x7a231c, m: M.gloss });
  k.ball(0.035, { p: [0.89, 1.02, 0.07], c: 0xffd36a, m: M.gold }, 14, 10);
  k.box(0.2, 0.05, 0.02, { p: [0.49, 1.0, 0.04], c: 0xffd36a, m: M.gold });
}

/** Her spare bed. Head at -z, 2 m long, mattress top at 0.62. */
export function bed(k: Kit): void {
  const wood = 0x6a3a20;
  k.rbox(1.1, 0.16, 2.06, 0.04, { p: [0, 0.36, 0], c: wood, m: M.satin });
  k.rbox(1.04, 0.24, 1.98, 0.09, { p: [0, 0.5, 0], c: 0xe9e2d4, m: M.matte }, 4);
  for (const s of [-1, 1]) {
    k.lathe([[0.035, 0], [0.045, 0.1], [0.036, 0.4], [0.042, 0.9], [0.03, 1.12], [0.055, 1.17], [0.05, 1.24], [0.001, 1.28]], { p: [s * 0.54, 0, -1.03], c: wood, m: M.satin }, 14);
    k.lathe([[0.035, 0], [0.045, 0.1], [0.036, 0.4], [0.03, 0.68], [0.05, 0.72], [0.001, 0.78]], { p: [s * 0.54, 0, 1.03], c: wood, m: M.satin }, 14);
  }
  k.rbox(1.06, 0.09, 0.05, 0.02, { p: [0, 1.08, -1.03], c: wood, m: M.satin });
  k.rbox(1.06, 0.07, 0.045, 0.02, { p: [0, 0.74, -1.03], c: wood, m: M.satin });
  for (let i = -3; i <= 3; i++) k.cyl(0.014, 0.014, 0.32, { p: [i * 0.14, 0.91, -1.03], c: wood, m: M.satin }, 8);
  k.rbox(1.06, 0.3, 0.045, 0.02, { p: [0, 0.48, 1.03], c: wood, m: M.satin });
  k.rbox(0.68, 0.17, 0.42, 0.08, { p: [0, 0.69, -0.76], r: [0.16, 0, 0], c: 0xf4efe6, m: M.matte }, 5);
}

/** Paves a disc with grass, gravel or whatever the shader makes of it. */
export function ground(k: Kit, w: number, d: number, c: number): void {
  k.add(new THREE.PlaneGeometry(w, d, 1, 1).rotateX(-Math.PI / 2), { c, m: M.matte });
}
