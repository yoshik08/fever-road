import * as THREE from 'three';
import { M, type Kit, type Mat, type V3 } from '../render/kit';
import { boneIndex, type Skeleton } from '../render/puppet';
import type { World } from '../render/world';

/**
 * The people. Dolls of about real size, modelled in one relaxed pose, facing +z. Faces are partly painted by the
 * shader, so eyes can look around and cheeks can burn without a single extra bone.
 */

export const HUMAN: Skeleton = [
  ['hips', null, 0, 0.9, 0], ['spine', 'hips', 0, 1.0, 0], ['chest', 'spine', 0, 1.2, 0], ['neck', 'chest', 0, 1.42, 0], ['head', 'neck', 0, 1.5, 0],
  ['lidL', 'head', 0.074, 1.685, 0.122], ['lidR', 'head', -0.074, 1.685, 0.122], ['brows', 'head', 0, 1.75, 0.16], ['mouth', 'head', 0, 1.5925, 0.162],
  ['armL', 'chest', 0.195, 1.36, 0], ['foreL', 'armL', 0.245, 1.1, 0], ['handL', 'foreL', 0.28, 0.86, 0], ['fingL', 'handL', 0.288, 0.775, 0],
  ['armR', 'chest', -0.195, 1.36, 0], ['foreR', 'armR', -0.245, 1.1, 0], ['handR', 'foreR', -0.28, 0.86, 0], ['fingR', 'handR', -0.288, 0.775, 0],
  ['legL', 'hips', 0.1, 0.88, 0], ['shinL', 'legL', 0.105, 0.47, 0], ['legR', 'hips', -0.1, 0.88, 0], ['shinR', 'legR', -0.105, 0.47, 0], ['hair', 'head', 0, 1.72, -0.1],
];
const b = (n: string): number => boneIndex(HUMAN, n);

/** Painted parts are marked in the iridescence slot, far too small to shine. */
const EYE: Mat = [0, 0.08, 0, 0.002];
const SKIN: Mat = [0, 0.52, 0, 0.004];
const CLOTH: Mat = [0, 0.9, 0, 0.006];
const HAIR: Mat = [0, 0.42, 0, 0.008];

export interface Looks {
  skin: number;
  hair: number;
  top: number;
  under: number;
  legs: number;
  shoes: number;
  style: 'tousled' | 'bun';
  /** Short sleeves, no jacket. */
  light?: boolean;
  glasses?: boolean;
  skirt?: boolean;
  /** Hat, long coat, and a face that is not one. */
  mask?: boolean;
  /** A long coat, done up. */
  coat?: number;
}

export const ROBIN: Looks = { skin: 0xe8ab86, hair: 0x5a2a16, top: 0x1f4d5c, under: 0xe9dfd0, legs: 0x26304a, shoes: 0x7a3a20, style: 'tousled' };
export const ROBIN_IN_BED: Looks = { ...ROBIN, top: 0x9fb6c6, light: true };
export const WREN: Looks = { skin: 0xedb794, hair: 0x7a3218, top: 0xc98a22, under: 0xf3ead8, legs: 0x3a3350, shoes: 0x6a3a5a, style: 'bun', glasses: true };

/** Always had a tie on, even in the garden. */
export const DAD: Looks = { skin: 0xdca081, hair: 0xa8a49c, top: 0x5c4a36, under: 0xd8ccb8, legs: 0x35322f, shoes: 0x2a1a12, style: 'tousled' };
/** Lull, of Lull & Sons. */
export const MAN: Looks = { skin: 0xb4b0c0, hair: 0x0c0a12, top: 0x191720, under: 0x24212c, legs: 0x121016, shoes: 0x0a090c, style: 'tousled', mask: true };

function coat(k: Kit, c: number): void {
  k.lathe([[0.2, 1.3], [0.2, 1.12], [0.2, 0.98], [0.226, 0.8], [0.268, 0.52], [0.284, 0.42], [0.272, 0.42], [0.2, 0.9]], { s: [1, 1, 0.84], c, m: CLOTH, bone: { a: b('hips'), b: b('chest'), at: 1.1, soft: 0.1 } }, 30);
  for (let i = 0; i < 4; i++) k.ball(0.016, { p: [0.03, 1.24 - i * 0.13, 0.172 + i * 0.006], s: [1, 1, 0.5], c: 0x1a1410, m: M.gloss, bone: b(i < 2 ? 'chest' : 'hips') }, 12, 8);
  for (const x of [-1, 1]) k.rbox(0.1, 0.02, 0.02, 0.006, { p: [x * 0.13, 0.86, 0.18], r: [0, x * 0.4, x * 0.2], c: 0x20283c, m: CLOTH, bone: b('hips') });
  k.torus(0.1, 0.04, { p: [0, 1.46, 0], r: [Math.PI / 2 - 0.1, 0, 0], s: [1, 1, 1.4], c: 0xa8382e, m: CLOTH, bone: b('chest') }, 12, 28);
}
/** Dressed to go out, at ten to two in the morning. */
export const WREN_OUT: Looks = { skin: 0xedb794, hair: 0x7a3218, top: 0x34466a, under: 0x34466a, legs: 0x3a3350, shoes: 0x6a3a5a, style: 'bun', glasses: true, coat: 0x34466a };

function disguise(k: Kit): void {
  const H = b('head');
  k.add(new THREE.SphereGeometry(1, 40, 30), { p: [0, 1.668, 0.066], s: [0.139, 0.186, 0.158], c: 0xe9e5f1, m: [0, 0.18, 0, 0], bone: H });
  for (const x of [-1, 1]) k.torus(0.03, 0.0046, { p: [x * 0.056, 1.69, 0.2165], r: [0.06, x * 0.5, Math.PI], c: 0x1b1230, m: M.matte, bone: H }, 6, 20, Math.PI);
  k.torus(0.022, 0.0036, { p: [0, 1.582, 0.2105], r: [0.42, 0, 0.5], c: 0x4a2a5a, m: M.matte, bone: H }, 6, 14, Math.PI - 1);
  k.lathe([[0.001, 1.8], [0.3, 1.792], [0.306, 1.806], [0.2, 1.83], [0.192, 1.97], [0.16, 2.02], [0.001, 2.0]], { p: [0, 0, -0.01], c: 0x0d0b12, m: M.matte, bone: H }, 36);
  k.lathe([[0.2, 1.84], [0.203, 1.885]], { p: [0, 0, -0.01], c: 0x2a2440, m: M.satin, bone: H }, 36);
  k.lathe([[0.185, 1.02], [0.21, 0.84], [0.245, 0.55], [0.272, 0.32], [0.26, 0.32], [0.2, 0.9]], { s: [1, 1, 0.82], c: 0x191720, m: CLOTH, bone: b('hips') }, 30);
  k.torus(0.092, 0.03, { p: [0, 1.47, -0.01], r: [Math.PI / 2 - 0.15, 0, 0], s: [1.1, 1, 1.7], c: 0x14121a, m: CLOTH, bone: b('chest') }, 10, 26);
}

/** A lock of hair lying along the skull. `d` points out of the head, `flow` is where its tip goes. */
function lock(k: Kit, d: THREE.Vector3, flow: THREE.Vector3, len: number, wide: number, c: number, R = 0.182): void {
  const n = d.clone().normalize();
  const f = flow.clone().addScaledVector(n, -flow.dot(n)).normalize();
  const x = new THREE.Vector3().crossVectors(n, f);
  const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, n, f));
  const e = new THREE.Euler().setFromQuaternion(q);
  k.at([n.x * R * 0.95, 1.695 + n.y * R * 1.08, n.z * R * 0.99], [e.x, e.y, e.z], 1, (s) =>
    s.loft([{ z: -len * 0.45, w: wide * 0.2, y0: -0.02, y1: -0.008 }, { z: -len * 0.1, w: wide, y0: -0.02, y1: 0.018 }, { z: len * 0.35, w: wide * 0.7, y0: -0.022, y1: 0.013 }, { z: len * 0.64, w: 0.004, y0: -0.024, y1: -0.016 }], { c, m: HAIR, bone: b('hair') }, 9, 3));
}

const sm = (a: number, b: number, v: number): number => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Skull, jaw, brow, nose and lips pushed out of one ball, so that light runs over the face without a seam. */
function skull(soft: number): THREE.BufferGeometry {
  const g = new THREE.SphereGeometry(1, 84, 64);
  const p = g.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i);
    const y = p.getY(i);
    let z = p.getZ(i);
    const front = sm(0.1, 0.6, z);
    x *= 1 - (0.27 + 0.05 * soft) * sm(-0.1, -1.0, y) * (0.6 + 0.4 * front) + 0.03 * sm(-0.1, 0.5, y);
    // Rounder at the back, flatter where the face is
    z = z > 0 ? Math.pow(z, 0.86) * 0.95 : z * 1.06 * (1 - 0.18 * sm(-0.1, -0.9, y));
    const X = Math.abs(x);
    const f = (cx: number, cy: number, sx: number, sy: number): number => Math.exp(-((X - cx) ** 2) / (sx * sx) - (y - cy) ** 2 / (sy * sy));
    const ridge = sm(0.12, -0.04, y) * sm(-0.36, -0.27, y);
    z += front * (
      Math.exp(-(X * X) / 0.0085) * ridge * (0.05 + 0.2 * sm(0.06, -0.25, y)) + 0.07 * f(0.085, -0.265, 0.055, 0.05)
      - 0.085 * f(0.46, -0.03, 0.19, 0.12) + 0.035 * f(0.4, 0.2, 0.3, 0.07) + 0.05 * f(0.52, -0.3, 0.2, 0.15)
      + 0.05 * f(0.05, -0.455, 0.12, 0.033) + 0.055 * f(0, -0.545, 0.12, 0.036) - 0.035 * f(0, -0.502, 0.2, 0.016) - 0.03 * f(0, -0.64, 0.16, 0.05) + 0.075 * f(0, -0.8, 0.2, 0.13));
    p.setXYZ(i, x * 0.163, 1.69 + y * 0.194, z * 0.178);
  }
  g.computeVertexNormals();
  return g;
}

/** Hair right on the skull, so that no gap between two locks shows skin. The face stays free. */
function cap(style: Looks['style']): THREE.BufferGeometry {
  const g = new THREE.SphereGeometry(1, 56, 40);
  const p = g.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const y = p.getY(i);
    const z = p.getZ(i);
    const line = style === 'bun' ? 0.52 - 0.14 * x * x : 0.42 + 0.08 * Math.sin(x * 9);
    const face = sm(line + 0.06, line - 0.06, y - (z < 0.45 ? (0.45 - z) * 1.6 : 0)) * sm(-0.12, 0.02, z);
    const nape = sm(-0.38, -0.55, y);
    const out = 1 - 0.13 * Math.max(face, nape) + 0.008 * Math.sin(Math.atan2(x, z) * 34 + y * 5);
    p.setXYZ(i, x * 0.172 * out * (1 - 0.1 * sm(-0.1, -0.8, y)), 1.692 + y * 0.204 * out, z * (z > 0 ? 0.178 : 0.196) * out);
  }
  g.computeVertexNormals();
  return g;
}

function head(k: Kit, l: Looks): void {
  const H = b('head');
  const s = { c: l.skin, m: SKIN, bone: H };
  k.add(skull(l.style === 'bun' ? 1 : 0), s);
  k.add(cap(l.style), { c: l.hair, m: HAIR, bone: H });
  for (const x of [-1, 1]) {
    k.ball(0.036, { ...s, p: [x * 0.163, 1.668, -0.012], s: [0.42, 1.1, 0.8] }, 14, 10);
    k.ball(0.0335, { p: [x * 0.074, 1.685, 0.122], c: 0xffffff, m: EYE, bone: H }, 24, 18);
    k.at([x * 0.074, 1.685, 0.122], [Math.PI + 0.42, 0, 0], 1, (q) => q.dome(0.0368, { c: l.skin, m: SKIN, bone: H }, 20, 8, Math.PI * 0.5));
    const lid = x > 0 ? b('lidL') : b('lidR');
    // Upper lid: a cap that swings down over the eye. The lashes sit on its rim.
    k.at([x * 0.074, 1.685, 0.122], [-0.55, 0, 0], 1, (q) => {
      q.dome(0.0385, { c: l.skin, m: SKIN, bone: lid }, 24, 9, Math.PI * 0.5);
      q.torus(0.0388, 0.0026, { r: [-Math.PI / 2, 0, Math.PI], c: 0x24100a, m: HAIR, bone: lid }, 6, 22, Math.PI);
    });
    k.at([x * 0.077, 1.742, 0.146], [0.1, x * 0.34, x * -0.1], 1, (q) => q.loft([{ z: -0.034, w: 0.002, y0: -0.004, y1: 0.002 }, { z: -0.016, w: 0.0075, y0: -0.006, y1: 0.008 }, { z: 0.014, w: 0.0065, y0: -0.004, y1: 0.009 }, { z: 0.036, w: 0.002, y0: -0.007, y1: 0.0 }], { r: [0, Math.PI / 2, 0], c: l.hair, m: HAIR, bone: b('brows') }, 10, 4));
  }
  k.ball(0.02, { p: [0, 1.5925, 0.162], s: [1, 0.09, 0.42], c: 0x3a1210, m: M.matte, bone: b('mouth') }, 18, 12);
  k.cyl(0.054, 0.064, 0.14, { p: [0, 1.48, -0.012], c: l.skin, m: SKIN, bone: { a: b('neck'), b: H, at: 1.5, soft: 0.04 } }, 18, 4);

  const c = l.hair;
  const up = new THREE.Vector3(0, 1, 0);
  if (l.mask) {
    // Nothing under the hat
  } else if (l.style === 'tousled') {
    let i = 0;
    for (let ring = 0; ring < 6; ring++) {
      const n = [1, 7, 11, 13, 12, 9][ring] as number;
      const tilt = [0, 0.4, 0.78, 1.12, 1.46, 1.78][ring] as number;
      for (let j = 0; j < n; j++, i++) {
        const a = (j / n) * Math.PI * 2 + ring * 0.37;
        const d = new THREE.Vector3(Math.sin(a) * Math.sin(tilt), Math.cos(tilt), Math.cos(a) * Math.sin(tilt) - 0.12);
        // Keep the face free: only the fringe comes over the forehead.
        if (d.z > 0.62 && d.y < 0.5) continue;
        if (d.z > 0.15 && d.y < 0.05) continue;
        const wob = Math.sin(i * 12.9) * 0.9;
        const flow = new THREE.Vector3(d.x * 0.6 + 0.5 + wob * 0.6, -0.6 - tilt * 0.3, d.z * 0.9 + 0.35 + Math.cos(i * 7.7) * 0.5);
        lock(k, d, flow, 0.12 + 0.04 * Math.abs(Math.sin(i * 3.1)), 0.036, c, 0.178 + 0.012 * Math.abs(Math.sin(i * 5.3)));
      }
    }
  } else {
    for (let ring = 0; ring < 6; ring++) {
      const n = [1, 8, 12, 14, 13, 10][ring] as number;
      const tilt = [0, 0.38, 0.75, 1.1, 1.45, 1.8][ring] as number;
      for (let j = 0; j < n; j++) {
        const a = (j / n) * Math.PI * 2 + ring * 0.23;
        const d = new THREE.Vector3(Math.sin(a) * Math.sin(tilt), Math.cos(tilt), Math.cos(a) * Math.sin(tilt) - 0.1);
        if (d.z > 0.55 && d.y < 0.55) continue;
        if (d.z > 0.2 && d.y < 0.1) continue;
        // Everything is pulled back to the bun.
        lock(k, d, new THREE.Vector3(-d.x * 0.7, 0.35 - d.y * 0.4, -1.1), 0.15, 0.036, c, 0.176);
      }
    }
    for (let i = 0; i < 16; i++) {
      const a = i * 2.39996;
      const y = 1 - (i / 15) * 2;
      const r = Math.sqrt(Math.max(0, 1 - y * y));
      k.ball(0.034, { p: [Math.cos(a) * r * 0.05, 1.83 + y * 0.045, -0.13 + Math.sin(a) * r * 0.05], s: [1, 0.8, 1], c, m: HAIR, bone: b('hair') }, 10, 8);
    }
    for (const x of [-1, 1]) {
      k.tube([[x * 0.1, 1.83, 0.115], [x * 0.155, 1.76, 0.115], [x * 0.168, 1.66, 0.085], [x * 0.155, 1.56, 0.08], [x * 0.165, 1.51, 0.095]], 0.0085, { c, m: HAIR, bone: b('hair') }, 18, 6);
      k.tube([[x * 0.03, 1.868, 0.09], [x * 0.1, 1.835, 0.135], [x * 0.146, 1.76, 0.105]], 0.02, { c, m: HAIR, bone: b('hair') }, 14, 8);
    }
    k.at([0, 1.84, -0.13], [0.5, 0, 0.7], 1, (q) => q.cyl(0.005, 0.007, 0.24, { c: 0x3a6aa8, m: M.gloss, bone: b('hair') }, 6));
  }
  void up;
  if (l.glasses) {
    for (const x of [-1, 1]) {
      k.torus(0.046, 0.0042, { p: [x * 0.074, 1.682, 0.176], r: [0, x * 0.16, 0], c: 0x2a1a12, m: M.gloss, bone: H }, 8, 30);
      k.cyl(0.0032, 0.0032, 0.17, { p: [x * 0.143, 1.69, 0.085], r: [Math.PI / 2, 0, x * -0.22], c: 0x2a1a12, m: M.gloss, bone: H }, 6);
    }
    k.tube([[-0.03, 1.688, 0.184], [0, 1.695, 0.19], [0.03, 1.688, 0.184]], 0.0036, { c: 0x2a1a12, m: M.gloss, bone: H }, 8, 6);
  }
}

function body(k: Kit, l: Looks): void {
  const top = { c: l.top, m: CLOTH };
  const skin = { c: l.skin, m: SKIN };
  const torso = { a: b('spine'), b: b('chest'), at: 1.14, soft: 0.14 };
  if (l.light) {
    k.lathe([[0.001, 0.86], [0.13, 0.865], [0.158, 0.92], [0.15, 1.05], [0.155, 1.2], [0.172, 1.32], [0.15, 1.4], [0.085, 1.445], [0.066, 1.45], [0.001, 1.45]], { ...top, s: [1, 1, 0.68], bone: torso }, 28);
    k.torus(0.07, 0.009, { p: [0, 1.446, 0.0], r: [Math.PI / 2, 0, 0], s: [1, 0.85, 1], c: 0x7f97a8, m: CLOTH, bone: b('chest') }, 8, 24);
  } else {
    k.lathe([[0.001, 0.84], [0.165, 0.845], [0.18, 0.87], [0.172, 0.93], [0.178, 1.05], [0.182, 1.2], [0.2, 1.32], [0.176, 1.4], [0.105, 1.452], [0.07, 1.47], [0.001, 1.47]], { ...top, s: [1, 1, 0.74], bone: torso }, 30);
    // Hem, zip, hood
    k.torus(0.172, 0.017, { p: [0, 0.862, 0], r: [Math.PI / 2, 0, 0], s: [1, 0.76, 1], c: l.under, m: CLOTH, bone: b('spine') }, 8, 30);
    k.box(0.01, 0.5, 0.012, { p: [0, 1.12, 0.137], c: 0xb8b2a0, m: M.satin, bone: torso });
    k.at([0, 1.44, -0.03], [0.32, 0, 0], 1, (q) => q.torus(0.096, 0.036, { r: [Math.PI / 2, 0, 0], s: [1, 0.95, 1.15], c: l.under, m: CLOTH, bone: b('chest') }, 12, 28));
    for (const x of [-1, 1]) k.rbox(0.09, 0.012, 0.012, 0.005, { p: [x * 0.1, 1.0, 0.128], r: [0, x * 0.45, x * 0.5], c: 0x10252c, m: CLOTH, bone: b('spine') });
  }
  k.ball(0.15, { p: [0, 0.89, 0], s: [1.02, 0.72, 0.8], c: l.legs, m: CLOTH, bone: b('hips') }, 24, 16);
  for (const x of [-1, 1]) {
    const S = x > 0 ? 'L' : 'R';
    const [arm, fore, hand, fing, leg, shin] = [b(`arm${S}`), b(`fore${S}`), b(`hand${S}`), b(`fing${S}`), b(`leg${S}`), b(`shin${S}`)];
    const elbow = { a: arm, b: fore, at: 1.1, soft: 0.05, dir: -1 as const };
    k.ball(l.light ? 0.062 : 0.074, { ...top, p: [x * 0.186, 1.355, 0], bone: { a: b('chest'), b: arm, at: x * 0.17, soft: 0.05, axis: 0, dir: x > 0 ? 1 : -1 } }, 18, 14);
    if (l.light) {
      k.tube([[x * 0.19, 1.37, 0], [x * 0.215, 1.27, 0], [x * 0.228, 1.19, 0]], 0.056, { ...top, bone: arm }, 14, 16);
      k.tube([[x * 0.2, 1.33, 0], [x * 0.245, 1.1, 0], [x * 0.262, 0.98, 0], [x * 0.28, 0.865, 0]], 0.037, { ...skin, bone: elbow }, 30, 16);
    } else {
      k.tube([[x * 0.188, 1.37, 0], [x * 0.228, 1.2, 0], [x * 0.246, 1.09, 0], [x * 0.264, 0.98, 0], [x * 0.276, 0.895, 0]], 0.053, { ...top, bone: elbow }, 34, 16);
      k.torus(0.046, 0.012, { p: [x * 0.277, 0.893, 0], r: [Math.PI / 2, x * -0.12, 0], c: l.under, m: CLOTH, bone: fore }, 8, 18);
      k.cyl(0.03, 0.03, 0.06, { ...skin, p: [x * 0.279, 0.875, 0], bone: hand }, 12);
    }
    // Hands: palm, thumb, four fingers on one knuckle
    k.rbox(0.03, 0.086, 0.074, 0.014, { ...skin, p: [x * 0.285, 0.822, 0.0], bone: { a: fore, b: hand, at: 0.862, soft: 0.02, dir: -1 } }, 4);
    k.at([x * 0.281, 0.826, 0.036], [0.55, 0, x * 0.1], 1, (q) => q.capsule(0.0125, 0.045, { ...skin, p: [0, -0.012, 0.006], bone: hand }, 5, 10));
    for (let i = 0; i < 4; i++) k.capsule(0.0112, [0.05, 0.058, 0.055, 0.042][i] as number, { ...skin, p: [x * 0.289, 0.747 + ([0.004, 0, 0.002, 0.01][i] as number), 0.027 - i * 0.0185], bone: { a: hand, b: fing, at: 0.775, soft: 0.012, dir: -1 } }, 5, 10);
    const knee = { a: leg, b: shin, at: 0.47, soft: 0.06, dir: -1 as const };
    k.tube([[x * 0.086, 0.9, 0], [x * 0.1, 0.7, 0.004], [x * 0.105, 0.47, 0.006], [x * 0.106, 0.28, -0.002], [x * 0.106, 0.1, 0]], 0.069, { c: l.legs, m: CLOTH, bone: knee }, 34, 18);
    k.loft([{ z: -0.07, w: 0.038, y0: 0.005, y1: 0.095, n: 3 }, { z: -0.01, w: 0.046, y0: 0.0, y1: 0.12, n: 2.8 }, { z: 0.08, w: 0.05, y0: 0, y1: 0.075, n: 2.8 }, { z: 0.155, w: 0.042, y0: 0.004, y1: 0.052, n: 2.6 }, { z: 0.18, w: 0.02, y0: 0.012, y1: 0.036 }], { p: [x * 0.108, 0, 0], c: l.shoes, m: M.gloss, bone: shin }, 18, 5);
  }
}

/** Cheeks, eyes, weave. `uFace`: gaze x, gaze y, fever 0..1, sweat 0..1. */
const FLESH = /* glsl */ `
  float tag=vM.w;o.irid=0.;
  if(tag>.001&&tag<.003){ // eye
    vec3 c=vec3(sign(o.l.x)*.074,1.685,.122);vec3 d=normalize(o.l-c);vec2 g=d.xy-uFace.xy*.5-vec2(-.06*sign(o.l.x),0.);float r=length(g);
    vec3 iris=mix(uIris*.4,uIris*1.7,smoothstep(.20,.46,r+.05*sin(atan(g.y,g.x)*18.)))*(1.-.6*smoothstep(.44,.52,r));
    vec3 e=mix(iris,vec3(.86,.82,.78),smoothstep(.50,.55,r));e=mix(vec3(.010),e,smoothstep(.22,.26,r));o.emi+=vec3(.85,.9,1.)*smoothstep(.10,.06,length(d.xy-vec2(.20,.26)))*.8;
    e*=mix(.55,1.,smoothstep(.95,.2,length(d.xy)));o.alb=e;o.rough=.08;
  }else if(tag>.003&&tag<.005){ // skin
    vec3 l=o.l;float ck=exp(-pow(length((vec2(abs(l.x),l.y)-vec2(.088,1.632))*vec2(1.,1.25))*21.,2.))*step(.05,l.z);
    float tip=exp(-pow(length(l-vec3(0.,1.648,.2))*26.,2.));
    float eye=exp(-pow(length((vec2(abs(l.x),l.y)-vec2(.074,1.672))*vec2(1.,1.5))*24.,2.))*step(.05,l.z);
    vec3 hot=vec3(1.,.42,.36);o.alb*=mix(vec3(1.),hot,sat(ck*(.28+.62*uFace.z)+tip*(.18+.35*uFace.z)));o.alb*=mix(vec3(1.),vec3(.78,.58,.62),eye*(.16+.5*uFace.z));
    vec2 lp=vec2(l.x,l.y-1.592);float lips=smoothstep(1.15,.75,length(lp/vec2(.0235-.05*abs(lp.y),.0125)))*step(.12,l.z);o.alb=mix(o.alb,o.alb*vec3(.86,.42,.40),lips*.8);
    o.alb*=.96+.08*vn(l*60.);
    float sw=smoothstep(.80,.9,vn(l*vec3(150.,96.,150.)))*uFace.w*step(1.5,l.y);o.rough=mix(mix(.6,.46,uFace.z),.05,sw);o.n=normalize(o.n+.5*sw*(vec3(vn(l*300.),vn(l*300.+7.),vn(l*300.+13.))-.5));
  }else if(tag>.005&&tag<.007){ // cloth
    vec3 l=o.l;float w=sin(l.y*620.)*sin((l.x+l.z)*620.);o.alb*=.9+.12*w*uWeave+.16*(fbm(l*9.)-.5);o.emi=vec3(0.);
    float rib=abs(sin(atan(l.x,l.z)*26.));o.alb*=1.-uKnit*.32*smoothstep(.35,.0,rib)*step(.86,l.y);o.n=normalize(o.n+(vec3(vn(l*42.),vn(l*42.+3.),vn(l*42.+9.))-.5)*.35);o.rough=.92;
    o.emi+=o.alb*pow(1.-max(dot(o.n,o.v),0.),3.)*.18*uAmb;
  }else if(tag>.007&&tag<.009){ // hair
    o.alb*=.72+.5*vn(vec3(o.l.x*90.,o.l.y*22.,o.l.z*60.));o.rough=.46;
  }
  o.alb=mix(o.alb,o.alb*.52,uWet);o.rough=mix(o.rough,o.rough*.45,uWet);`;

export interface Actor {
  puppet: import('../render/puppet').Puppet;
  /** gaze x, gaze y, fever, sweat */
  face: THREE.Vector4;
  wet: THREE.IUniform<number>;
}

/** Puts a person on the set. */
export function person(w: World, name: string, l: Looks): Actor {
  const face = new THREE.Vector4(0, 0, 0, 0);
  const wet = { value: 0 };
  const iris = l.style === 'bun' ? new THREE.Vector3(0.16, 0.3, 0.2) : new THREE.Vector3(0.24, 0.13, 0.06);
  const puppet = w.puppet(name, HUMAN, {
    geo: (k) => {
      head(k, l);
      body(k, l);
      if (l.mask) disguise(k);
      if (l.coat !== undefined) coat(k, l.coat);
    },
    lib: 'uniform vec4 uFace;uniform float uWet;uniform vec3 uIris;uniform float uWeave;uniform float uKnit;',
    frag: FLESH,
    uniforms: { uFace: { value: face }, uWet: wet, uIris: { value: iris }, uWeave: { value: l.style === 'bun' && l.coat === undefined ? 0 : 1 }, uKnit: { value: l.style === 'bun' && l.coat === undefined ? 1 : 0 } },
  });
  return { puppet, face, wet };
}

/** Lids: 0 wide open, 1 shut. The mouth: how far open, 0..1. */
export function expression(a: Actor, lids: number, mouth = 0, brows = 0, smile = 0): void {
  const swing = 0.06 + Math.min(1.12, lids) * 1.05;
  a.puppet.turn('lidL', swing).turn('lidR', swing);
  a.puppet.size('mouth', 1 - mouth * 0.3 + smile * 0.4, 1 + mouth * 6.5, 1).move('mouth', 0, smile * 0.002 - mouth * 0.002, Math.min(1, mouth * 4) * 0.0085);
  a.puppet.move('brows', 0, brows * 0.014, 0).turn('brows', -brows * 0.05);
}

/** One step cycle; `t` in steps, `lean` forwards, `tired` makes it a stagger. */
export function walk(a: Actor, t: number, lean = 0.05, tired = 0): void {
  const p = a.puppet;
  const s = Math.sin(t * Math.PI);
  const c = Math.cos(t * Math.PI);
  const reach = 0.52 - tired * 0.18;
  p.turn('legL', -s * reach).turn('legR', s * reach);
  p.turn('shinL', Math.max(0, c) * 0.85 + 0.08).turn('shinR', Math.max(0, -c) * 0.85 + 0.08);
  p.turn('armL', s * 0.42 * (1 - tired * 0.6), 0, 0.1).turn('armR', -s * 0.42 * (1 - tired * 0.6), 0, -0.1);
  p.turn('foreL', -0.35 - Math.max(0, -s) * 0.3).turn('foreR', -0.35 - Math.max(0, s) * 0.3);
  p.move('hips', c * 0.012 * (1 + tired * 3), -0.02 + Math.abs(c) * 0.025 - tired * 0.02, 0);
  p.turn('hips', 0, s * 0.1, c * 0.05 * (1 + tired));
  p.turn('spine', lean + tired * 0.12, -s * 0.1, -c * 0.05 - Math.sin(t * 0.7) * tired * 0.12);
  p.turn('chest', lean * 0.6 + tired * 0.14, -s * 0.12, 0).turn('neck', tired * 0.25).turn('head', tired * 0.12, 0, Math.sin(t * 0.9) * tired * 0.12);
}

/** On a chair, seat at 0.46. `nod` drops the head, `reach` puts the hands on the table. */
export function sit(a: Actor, x: number, z: number, yaw: number, nod = 0, reach = 0, turn = 0): void {
  const p = a.puppet;
  p.turn('legL', -1.5, 0.1).turn('legR', -1.5, -0.1).turn('shinL', 1.5).turn('shinR', 1.46);
  p.turn('spine', 0.04 + nod * 0.14).turn('chest', nod * 0.12).turn('neck', nod * 0.24).turn('head', nod * 0.34, turn, nod * 0.06);
  p.turn('armL', -0.42 - reach * 0.62, 0, 0.1).turn('armR', -0.42 - reach * 0.62, 0, -0.1).turn('foreL', -0.95 + reach * 0.25, -0.25).turn('foreR', -0.95 + reach * 0.25, 0.25);
  p.turn('fingL', 0, 0, 0.3).turn('fingR', 0, 0, -0.3);
  p.stand(x, -0.4, z, yaw);
}

/** On his feet, arms hanging, the way people stand when they do not know what to do. */
export function stand(a: Actor, x: number, z: number, yaw: number, nod = 0, turn = 0, breath = 0): void {
  const p = a.puppet;
  p.turn('armL', 0.04, 0, 0.09).turn('armR', 0.02, 0, -0.09).turn('foreL', -0.16).turn('foreR', -0.2).turn('fingL', 0, 0, 0.35).turn('fingR', 0, 0, -0.35);
  p.turn('spine', 0.02 + nod * 0.08).turn('chest', nod * 0.1 + breath * 0.02).turn('neck', nod * 0.2).turn('head', nod * 0.35, turn);
  p.stand(x, 0, z, yaw);
}

/** One arm up to a door, a blanket or the wall of a van; `hit` 0..1 is the knuckles landing. */
export function knock(a: Actor, hit: number, up = 1): void {
  a.puppet.turn('armR', -1.32 * up, 0, -0.16).turn('foreR', -0.95 * up + hit * 0.34).turn('handR', 0.1).turn('fingR', 0, 0, -1.4 * up);
}

/** Behind the wheel: hands at ten to two. `wheel` turns it. */
export function drive(a: Actor, wheel: number, droop: number): void {
  const p = a.puppet;
  p.turn('legL', -1.42, 0.08).turn('legR', -1.42, -0.08).turn('shinL', 1.25).turn('shinR', 1.18);
  p.turn('spine', -0.08 + droop * 0.16).turn('chest', 0.02 + droop * 0.1, 0, wheel * 0.05);
  p.turn('neck', 0.04 + droop * 0.28).turn('head', droop * 0.36, 0, wheel * 0.08 + droop * 0.16);
  p.turn('armL', -0.98 - wheel * 0.26, 0, 0.12).turn('armR', -0.98 + wheel * 0.26, 0, -0.12);
  p.turn('foreL', -0.62, -0.2).turn('foreR', -0.62, 0.2);
  p.turn('handL', 0.3, 0.2, 0.5).turn('handR', 0.3, -0.2, -0.5).turn('fingL', 0, 0, 1.25).turn('fingR', 0, 0, -1.25);
}

export type { V3 };
