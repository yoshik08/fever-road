import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export type V3 = readonly [number, number, number];
/** metal, rough, emissive, iridescence */
export type Mat = readonly [number, number, number, number];

export const M = {
  matte: [0, 0.85, 0, 0] as Mat,
  satin: [0, 0.45, 0, 0] as Mat,
  gloss: [0, 0.16, 0, 0] as Mat,
  paint: [0.25, 0.14, 0, 0.12] as Mat,
  pearl: [0.35, 0.18, 0, 0.6] as Mat,
  chrome: [1, 0.04, 0, 0] as Mat,
  metal: [1, 0.35, 0, 0] as Mat,
  gold: [1, 0.2, 0, 0.05] as Mat,
  rubber: [0, 0.92, 0, 0] as Mat,
  glass: [0.6, 0.03, 0, 0.25] as Mat,
  oil: [0.9, 0.12, 0, 1] as Mat,
  glow: (e = 2): Mat => [0, 0.6, e, 0],
};

export interface Part {
  p?: V3;
  r?: V3;
  s?: V3 | number;
  c?: number;
  m?: Mat;
  /** Animated part: pivot and type. See SPIN. */
  spin?: [number, number, number, number];
  /** Keep faceted normals. */
  flat?: boolean;
  /** Puppets only: the bone this part hangs on, or two bones that blend along an axis. */
  bone?: number | Joint;
}

/** Blends from bone `a` to bone `b` around the plane where `axis` equals `at`. */
export interface Joint {
  a: number;
  b: number;
  at: number;
  soft?: number;
  axis?: 0 | 1 | 2;
  /** -1 when `b` lies towards smaller values. */
  dir?: 1 | -1;
}

/** Part animation types used by the car vertex shader. */
export const SPIN = { wheel: 1, steer: 2, flap: 3, prop: 4, bob: 5, legs: 6, sway: 7, twirl: 8 } as const;

const tmpM = new THREE.Matrix4();
const tmpQ = new THREE.Quaternion();
const tmpE = new THREE.Euler();
const tmpC = new THREE.Color();

/** One lofted cross-section: half width, bottom, top, squareness (2 = ellipse, 6 = box). */
export interface Section {
  z: number;
  w: number;
  y0: number;
  y1: number;
  n?: number;
  x?: number;
}

/**
 * Rounded boxes, extrusions and polyhedra give every triangle three corners of its own. Corners that agree to the last bit become one,
 * so the card moves each of them once instead of up to six times. Returns the new number of every corner, counted by first appearance.
 */
function weld(p: Float32Array, n: Float32Array): Uint32Array {
  const P = new Int32Array(p.buffer, p.byteOffset, p.length);
  const N = new Int32Array(n.buffer, n.byteOffset, n.length);
  const count = p.length / 3;
  let size = 64;
  while (size < count * 2) size *= 2;
  // Slots hold the first corner with these numbers, plus one.
  const table = new Uint32Array(size);
  const at = new Uint32Array(count);
  let kept = 0;
  for (let i = 0; i < count; i++) {
    const a = i * 3;
    let h = 0;
    for (let k = 0; k < 3; k++) {
      h = Math.imul(h ^ (P[a + k] as number), 0x9e3779b1);
      h = Math.imul(h ^ (h >>> 15) ^ (N[a + k] as number), 0x85ebca6b);
      h ^= h >>> 13;
    }
    let slot = h & (size - 1);
    for (;;) {
      const seen = table[slot] as number;
      if (seen === 0) {
        table[slot] = i + 1;
        at[i] = kept++;
        break;
      }
      const b = (seen - 1) * 3;
      if (P[a] === P[b] && P[a + 1] === P[b + 1] && P[a + 2] === P[b + 2] && N[a] === N[b] && N[a + 1] === N[b + 1] && N[a + 2] === N[b + 2]) {
        at[i] = at[seen - 1] as number;
        break;
      }
      slot = (slot + 1) & (size - 1);
    }
  }
  return at;
}

/**
 * Builds one merged geometry out of many coloured, material-tagged parts, so a whole prop or a whole
 * car is a single draw call.
 */
export class Kit {
  private pos: number[] = [];
  private nor: number[] = [];
  private col: number[] = [];
  private mat: number[] = [];
  private spin: number[] = [];
  private bone: number[] = [];
  private boned = false;
  private idx: number[] = [];
  private stack: THREE.Matrix4[] = [new THREE.Matrix4()];
  private defaults: Part = {};

  /** Defaults for parts that follow. */
  with(d: Part): this {
    this.defaults = d;
    return this;
  }

  /** Runs `fn` with every part transformed. */
  at(p: V3, r: V3, s: number | V3, fn: (k: this) => void): this {
    const top = this.stack[this.stack.length - 1] as THREE.Matrix4;
    const sc = typeof s === 'number' ? new THREE.Vector3(s, s, s) : new THREE.Vector3(...s);
    const m = new THREE.Matrix4().compose(new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), sc);
    this.stack.push(top.clone().multiply(m));
    fn(this);
    this.stack.pop();
    return this;
  }

  add(source: THREE.BufferGeometry, opt: Part = {}): this {
    const o = { ...this.defaults, ...opt };
    let g = source;
    if (o.flat && g.index) {
      g = g.toNonIndexed();
      source.dispose();
      g.computeVertexNormals();
    }
    const s = o.s ?? 1;
    const p = o.p ?? [0, 0, 0];
    const r = o.r ?? [0, 0, 0];
    tmpQ.setFromEuler(tmpE.set(r[0], r[1], r[2]));
    tmpM.compose(
      new THREE.Vector3(p[0], p[1], p[2]),
      tmpQ,
      typeof s === 'number' ? new THREE.Vector3(s, s, s) : new THREE.Vector3(s[0], s[1], s[2]),
    );
    const world = (this.stack[this.stack.length - 1] as THREE.Matrix4).clone().multiply(tmpM);
    g.applyMatrix4(world);
    const base = this.pos.length / 3;
    const P = g.getAttribute('position') as THREE.BufferAttribute;
    const N = g.getAttribute('normal') as THREE.BufferAttribute;
    const own = g.getAttribute('color') as THREE.BufferAttribute | undefined;
    tmpC.set(o.c ?? 0xffffff);
    const m = o.m ?? M.satin;
    const pivot = o.spin;
    let pv = new THREE.Vector3();
    if (pivot) pv = pv.set(pivot[0], pivot[1], pivot[2]).applyMatrix4(this.stack[this.stack.length - 1] as THREE.Matrix4);
    const I = g.index;
    const at = !I && !own ? weld(P.array as Float32Array, N.array as Float32Array) : null;
    let kept = 0;
    for (let i = 0; i < P.count; i++) {
      if (at) {
        if (at[i] !== kept) continue;
        kept++;
      }
      this.pos.push(P.getX(i), P.getY(i), P.getZ(i));
      this.nor.push(N.getX(i), N.getY(i), N.getZ(i));
      if (own) this.col.push(own.getX(i) * tmpC.r, own.getY(i) * tmpC.g, own.getZ(i) * tmpC.b);
      else this.col.push(tmpC.r, tmpC.g, tmpC.b);
      this.mat.push(m[0], m[1], m[2], m[3]);
      this.spin.push(pv.x, pv.y, pv.z, pivot ? pivot[3] : 0);
      if (o.bone === undefined) this.bone.push(0, 0, 0);
      else if (typeof o.bone === 'number') this.bone.push(o.bone, o.bone, 0);
      else {
        const j = o.bone;
        const v = [P.getX(i), P.getY(i), P.getZ(i)][j.axis ?? 1] as number;
        const t = Math.min(1, Math.max(0, ((v - j.at) * (j.dir ?? 1)) / (2 * (j.soft ?? 0.06)) + 0.5));
        this.bone.push(j.a, j.b, t * t * (3 - 2 * t));
      }
    }
    if (o.bone !== undefined) this.boned = true;
    const flip = world.determinant() < 0;
    const count = I ? I.count : P.count;
    const corner = (i: number): number => base + (I ? I.getX(i) : at ? (at[i] as number) : i);
    for (let i = 0; i < count; i += 3) {
      const a = corner(i);
      const b = corner(i + 1);
      const c = corner(i + 2);
      if (flip) this.idx.push(a, c, b);
      else this.idx.push(a, b, c);
    }
    g.dispose();
    return this;
  }

  box(w: number, h: number, d: number, o?: Part): this {
    return this.add(new THREE.BoxGeometry(w, h, d), o);
  }
  /** Box with segments, for vertex shaders that bend it. */
  slab(w: number, h: number, d: number, sw: number, sh: number, sd: number, o?: Part): this {
    return this.add(new THREE.BoxGeometry(w, h, d, sw, sh, sd), o);
  }
  rbox(w: number, h: number, d: number, radius: number, o?: Part, seg = 2): this {
    return this.add(new RoundedBoxGeometry(w, h, d, seg, Math.min(radius, w / 2, h / 2, d / 2) * 0.999), o);
  }
  ball(r: number, o?: Part, ws = 18, hs = 12): this {
    return this.add(new THREE.SphereGeometry(r, ws, hs), o);
  }
  dome(r: number, o?: Part, ws = 20, hs = 8, arc = Math.PI / 2): this {
    return this.add(new THREE.SphereGeometry(r, ws, hs, 0, Math.PI * 2, 0, arc), o);
  }
  cyl(rt: number, rb: number, h: number, o?: Part, seg = 18, hs = 1, open = false): this {
    return this.add(new THREE.CylinderGeometry(rt, rb, h, seg, hs, open), o);
  }
  cone(r: number, h: number, o?: Part, seg = 16, hs = 1): this {
    return this.add(new THREE.CylinderGeometry(0, r, h, seg, hs), o);
  }
  torus(R: number, r: number, o?: Part, rs = 10, ts = 28, arc = Math.PI * 2): this {
    return this.add(new THREE.TorusGeometry(R, r, rs, ts, arc), o);
  }
  capsule(r: number, len: number, o?: Part, cs = 6, rs = 14): this {
    return this.add(new THREE.CapsuleGeometry(r, len, cs, rs), o);
  }
  poly(kind: 'tetra' | 'octa' | 'ico' | 'dodeca', r: number, o?: Part, detail = 0): this {
    const g =
      kind === 'tetra' ? new THREE.TetrahedronGeometry(r, detail)
      : kind === 'octa' ? new THREE.OctahedronGeometry(r, detail)
      : kind === 'ico' ? new THREE.IcosahedronGeometry(r, detail)
      : new THREE.DodecahedronGeometry(r, detail);
    return this.add(g, o);
  }
  plane(w: number, h: number, o?: Part, sw = 1, sh = 1): this {
    return this.add(new THREE.PlaneGeometry(w, h, sw, sh), o);
  }
  disc(r: number, o?: Part, seg = 24): this {
    return this.add(new THREE.CircleGeometry(r, seg), o);
  }
  /** Points are [radius, y]. */
  lathe(pts: readonly (readonly [number, number])[], o?: Part, seg = 24): this {
    return this.add(new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), seg), o);
  }
  /** Extrudes a 2D outline (x, y) through z, centred, with an optional bevel. */
  ext(pts: readonly (readonly [number, number])[], depth: number, bevel = 0, o?: Part, curveSegments = 6): this {
    const shape = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
    const g = new THREE.ExtrudeGeometry(shape, {
      depth: Math.max(depth - bevel * 2, 0.001), bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 2, curveSegments,
    });
    g.translate(0, 0, -Math.max(depth - bevel * 2, 0.001) / 2);
    return this.add(g, o);
  }
  tube(pts: readonly V3[], r: number, o?: Part, seg = 32, rs = 8, closed = false): this {
    const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), closed);
    return this.add(new THREE.TubeGeometry(curve, seg, r, rs, closed), o);
  }
  /** Smooth hull through superellipse sections: cars, boats, animals. */
  loft(sections: readonly Section[], o?: Part, ring = 24, steps = 4): this {
    const pos: number[] = [];
    const idx: number[] = [];
    const rows: Section[] = [];
    const cat = (a: number, b: number, c: number, d: number, t: number): number =>
      0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
    for (let i = 0; i < sections.length - 1; i++) {
      const at = (k: number): Section => sections[Math.max(0, Math.min(sections.length - 1, k))] as Section;
      const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
      for (let j = 0; j < steps; j++) {
        const t = j / steps;
        rows.push({
          z: cat(a.z, b.z, c.z, d.z, t), w: Math.max(0.001, cat(a.w, b.w, c.w, d.w, t)), y0: cat(a.y0, b.y0, c.y0, d.y0, t),
          y1: cat(a.y1, b.y1, c.y1, d.y1, t), n: cat(a.n ?? 2.4, b.n ?? 2.4, c.n ?? 2.4, d.n ?? 2.4, t), x: cat(a.x ?? 0, b.x ?? 0, c.x ?? 0, d.x ?? 0, t),
        });
      }
    }
    rows.push(sections[sections.length - 1] as Section);
    for (const r of rows) {
      const e = 2 / (r.n ?? 2.4);
      const cy = (r.y0 + r.y1) / 2;
      const hy = (r.y1 - r.y0) / 2;
      for (let k = 0; k < ring; k++) {
        const a = (k / ring) * Math.PI * 2;
        const cs = Math.cos(a);
        const sn = Math.sin(a);
        pos.push((r.x ?? 0) + Math.sign(cs) * Math.pow(Math.abs(cs), e) * r.w, cy + Math.sign(sn) * Math.pow(Math.abs(sn), e) * hy, r.z);
      }
    }
    for (let i = 0; i < rows.length - 1; i++) {
      for (let k = 0; k < ring; k++) {
        const a = i * ring + k;
        const b = i * ring + ((k + 1) % ring);
        const c = a + ring;
        const d = b + ring;
        idx.push(a, c, b, b, c, d);
      }
    }
    // End caps
    for (const [row, dir] of [[0, 1], [rows.length - 1, -1]] as const) {
      const r = rows[row] as Section;
      const center = pos.length / 3;
      pos.push(r.x ?? 0, (r.y0 + r.y1) / 2, r.z);
      for (let k = 0; k < ring; k++) {
        const a = row * ring + k;
        const b = row * ring + ((k + 1) % ring);
        if (dir > 0) idx.push(center, a, b);
        else idx.push(center, b, a);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    // Sections may run front-to-back or back-to-front; keep the outside facing out either way.
    const first = sections[0] as Section;
    const last = sections[sections.length - 1] as Section;
    if (last.z > first.z) {
      for (let i = 0; i < idx.length; i += 3) {
        const t = idx[i + 1] as number;
        idx[i + 1] = idx[i + 2] as number;
        idx[i + 2] = t;
      }
      g.setIndex(idx);
    }
    g.computeVertexNormals();
    return this.add(g, o);
  }

  build(withSpin = false): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('aCol', new THREE.Float32BufferAttribute(this.col, 3));
    g.setAttribute('aMat', new THREE.Float32BufferAttribute(this.mat, 4));
    if (withSpin) g.setAttribute('aSpin', new THREE.Float32BufferAttribute(this.spin, 4));
    if (this.boned) g.setAttribute('aBone', new THREE.Float32BufferAttribute(this.bone, 3));
    const verts = this.pos.length / 3;
    g.setIndex(verts > 65535 ? new THREE.Uint32BufferAttribute(this.idx, 1) : new THREE.Uint16BufferAttribute(this.idx, 1));
    return g;
  }
}

export const kit = (): Kit => new Kit();

/** A triangle without a size. It has a normal, because three.js writes into every shader whether there is one. */
export const speck = (): THREE.BufferGeometry => new THREE.BufferGeometry()
  .setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(9), 3)).setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(9), 3)).setIndex([0, 1, 2]);

/** Double-sided triangle with a flat normal. */
export function triangle(a: readonly number[], b: readonly number[], c: readonly number[]): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...b, ...c], 3));
  g.setIndex([0, 1, 2]);
  g.computeVertexNormals();
  return g;
}

/** Half a capsule along +y, open at y = 0. */
export function capsuleHalf(r = 0.78, len = 0.95): THREE.BufferGeometry {
  const pts: THREE.Vector2[] = [new THREE.Vector2(r, 0)];
  for (let i = 0; i <= 10; i++) {
    const a = (i / 10) * (Math.PI / 2);
    pts.push(new THREE.Vector2(Math.max(Math.cos(a) * r, 0.0001), len + Math.sin(a) * r));
  }
  return new THREE.LatheGeometry(pts, 30);
}

/** Outline of an n-pointed star. */
export function star(n: number, r1: number, r2: number): [number, number][] {
  return Array.from({ length: n * 2 }, (_, i) => {
    const a = (i / (n * 2)) * Math.PI * 2 + Math.PI / 2;
    const r = i % 2 ? r2 : r1;
    return [Math.cos(a) * r, Math.sin(a) * r];
  });
}

/** One gore of a dome, `arc` radians wide, sagging towards the rim: umbrellas, balloons, tents. */
export function petal(r: number, arc: number, height: number, sag = 0.16): THREE.BufferGeometry {
  const pos: number[] = [];
  const idx: number[] = [];
  const n = 8;
  const m = 6;
  for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) {
    const t = i / n;
    const u = (j / m - 0.5) * 2;
    const a = u * arc * 0.5;
    const q = Math.sin(t * Math.PI * 0.5) * r;
    // Fabric pulls in between the ribs.
    const pull = 1 - sag * t * t * (1 - u * u);
    pos.push(Math.cos(a) * q * pull, Math.cos(t * Math.PI * 0.5) * height, Math.sin(a) * q * pull);
  }
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
    const a = i * (m + 1) + j;
    idx.push(a, a + 1, a + m + 1, a + 1, a + m + 2, a + m + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** Open cylinder along z with an elliptic section, normals facing in. */
export function tunnel(rx: number, ry: number, ring: number, rows: number, depth = 8): THREE.BufferGeometry {
  const pos: number[] = [];
  const nor: number[] = [];
  const idx: number[] = [];
  for (let j = 0; j <= rows; j++) for (let i = 0; i <= ring; i++) {
    const a = (i / ring) * Math.PI * 2;
    pos.push(Math.cos(a) * rx, Math.sin(a) * ry, depth / 2 - (j / rows) * depth);
    nor.push(-Math.cos(a), -Math.sin(a), 0);
  }
  for (let j = 0; j < rows; j++) for (let i = 0; i < ring; i++) {
    const q = j * (ring + 1) + i;
    idx.push(q, q + ring + 1, q + 1, q + 1, q + ring + 1, q + ring + 2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setIndex(idx);
  return g;
}
