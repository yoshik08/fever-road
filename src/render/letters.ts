import * as THREE from 'three';
import { glyphOf } from '../ui/type';

/**
 * The game's own lettering, stuffed. Every glyph of the road alphabet is a centre line; here a sausage of cloth is pulled
 * along it. A word is one draw call, and each of its letters can hang, swing and hop by itself.
 */

type P2 = [number, number];
interface Glyph {
  width: number;
  pos: Float32Array;
  nor: Float32Array;
  /** Way along the seam, and side of it, -1..1. */
  tex: Float32Array;
  idx: Uint16Array;
}

const RING = 12;
const CAP = 4;

/** Reads the few path commands the alphabet uses into lines of points. */
function lines(path: string): { pts: P2[]; closed: boolean }[] {
  const out: { pts: P2[]; closed: boolean }[] = [];
  let cur: P2[] = [];
  let x = 0;
  let y = 0;
  let qx = 0;
  let qy = 0;
  const go = (nx: number, ny: number): void => {
    x = nx;
    y = ny;
    cur.push([x, y]);
  };
  const quad = (cx: number, cy: number, ex: number, ey: number): void => {
    const [sx, sy] = [x, y];
    for (let i = 1; i <= 12; i++) {
      const t = i / 12;
      const u = 1 - t;
      go(u * u * sx + 2 * u * t * cx + t * t * ex, u * u * sy + 2 * u * t * cy + t * t * ey);
    }
    qx = cx;
    qy = cy;
  };
  for (const m of path.matchAll(/([MLHVQTZ])([^MLHVQTZ]*)/g)) {
    const n = (m[2]?.match(/-?(?:\d+\.?\d*|\.\d+)/g) ?? []).map(Number);
    const at = (i: number): number => n[i] ?? 0;
    switch (m[1]) {
      case 'M':
        if (cur.length > 1) out.push({ pts: cur, closed: false });
        cur = [];
        go(at(0), at(1));
        break;
      case 'L':
        for (let i = 0; i < n.length; i += 2) go(at(i), at(i + 1));
        break;
      case 'H':
        go(at(0), y);
        break;
      case 'V':
        go(x, at(0));
        break;
      case 'Q':
        for (let i = 0; i < n.length; i += 4) quad(at(i), at(i + 1), at(i + 2), at(i + 3));
        break;
      case 'T':
        for (let i = 0; i < n.length; i += 2) quad(2 * x - qx, 2 * y - qy, at(i), at(i + 1));
        break;
      default:
        if (cur.length > 1) out.push({ pts: cur, closed: true });
        cur = [];
    }
    if (m[1] !== 'Q' && m[1] !== 'T') {
      qx = x;
      qy = y;
    }
  }
  if (cur.length > 1) out.push({ pts: cur, closed: false });
  return out;
}

/** Even steps along a line whose corners have been worn round. */
function walk(pts: P2[], closed: boolean, step: number): P2[] {
  let p = pts.filter((q, i) => i === 0 || Math.hypot(q[0] - (pts[i - 1] as P2)[0], q[1] - (pts[i - 1] as P2)[1]) > 1e-4);
  const mix = (a: P2, b: P2, t: number): P2 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  // Only sharp corners are cut; a curve is already round.
  for (let pass = 0; pass < 3; pass++) {
    const q: P2[] = [p[0] as P2];
    for (let i = 1; i < p.length - 1; i++) {
      const [a, b, c] = [p[i - 1] as P2, p[i] as P2, p[i + 1] as P2];
      const la = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const lc = Math.hypot(c[0] - b[0], c[1] - b[1]);
      const dot = ((b[0] - a[0]) * (c[0] - b[0]) + (b[1] - a[1]) * (c[1] - b[1])) / Math.max(la * lc, 1e-6);
      if (dot > 0.93) q.push(b);
      else q.push(mix(b, a, Math.min(0.42, 1.1 / la)), mix(b, c, Math.min(0.42, 1.1 / lc)));
    }
    q.push(p[p.length - 1] as P2);
    p = q;
  }
  let total = 0;
  const at = [0];
  for (let i = 1; i < p.length; i++) at.push((total += Math.hypot((p[i] as P2)[0] - (p[i - 1] as P2)[0], (p[i] as P2)[1] - (p[i - 1] as P2)[1])));
  const n = Math.max(1, Math.round(total / step));
  const out: P2[] = [];
  let k = 0;
  for (let i = 0; i <= n - (closed ? 1 : 0); i++) {
    const d = (i / n) * total;
    while (k < p.length - 2 && (at[k + 1] as number) < d) k++;
    const span = Math.max((at[k + 1] as number) - (at[k] as number), 1e-6);
    out.push(mix(p[k] as P2, p[k + 1] as P2, Math.min(1, (d - (at[k] as number)) / span)));
  }
  return out;
}

const cache = new Map<string, Glyph>();

/** One letter as cloth, hanging from the middle of its top edge. `r` is half the thickness, in tenths of its height. */
function stuffed(ch: string, r: number): Glyph {
  const key = `${ch}|${r}`;
  const had = cache.get(key);
  if (had) return had;
  const [width, path] = glyphOf(ch);
  const pos: number[] = [];
  const nor: number[] = [];
  const tex: number[] = [];
  const idx: number[] = [];
  let arc = 0;
  const lens = 0.86;
  for (const { pts, closed } of lines(path)) {
    const p = walk(pts, closed, Math.max(0.42, r * 0.46));
    const n = p.length;
    const first = pos.length / 3;
    const ring = (c: P2, t: P2, rad: number, ahead: number, slope: number): void => {
      for (let j = 0; j < RING; j++) {
        const a = (j / RING) * Math.PI * 2;
        const ca = Math.cos(a);
        const sa = Math.sin(a);
        pos.push(c[0] - width / 2 - t[1] * ca * rad + t[0] * ahead, -c[1] + (-t[0]) * -ca * rad * -1 - t[1] * ahead, sa * rad * lens);
        const nx = -t[1] * ca * (1 - slope) + t[0] * slope;
        const ny = -t[0] * ca * (1 - slope) - t[1] * slope;
        const nz = (sa * (1 - Math.abs(slope))) / lens;
        const l = Math.hypot(nx, ny, nz) || 1;
        nor.push(nx / l, ny / l, nz / l);
        tex.push(arc, sa >= 0 ? ca : Math.sign(ca) * (2 - Math.abs(ca)));
      }
    };
    const dir = (i: number): P2 => {
      const a = p[closed ? (i + n - 1) % n : Math.max(0, i - 1)] as P2;
      const b = p[closed ? (i + 1) % n : Math.min(n - 1, i + 1)] as P2;
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      return [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
    };
    let rows = 0;
    const start = dir(0);
    if (!closed) for (let k = 0; k < CAP; k++) {
      const a = (1 - k / CAP) * (Math.PI / 2);
      ring(p[0] as P2, start, Math.max(0.001, Math.cos(a) * r), -Math.sin(a) * r, -Math.sin(a));
      rows++;
    }
    for (let i = 0; i < n + (closed ? 1 : 0); i++) {
      if (i > 0) {
        const [a, b] = [p[i - 1] as P2, p[i % n] as P2];
        arc += Math.hypot(b[0] - a[0], b[1] - a[1]);
      }
      ring(p[i % n] as P2, dir(i % n), r, 0, 0);
      rows++;
    }
    if (!closed) for (let k = 1; k <= CAP; k++) {
      const a = (k / CAP) * (Math.PI / 2);
      ring(p[n - 1] as P2, dir(n - 1), Math.max(0.001, Math.cos(a) * r), Math.sin(a) * r, Math.sin(a));
      rows++;
    }
    for (let i = 0; i < rows - 1; i++) for (let j = 0; j < RING; j++) {
      const a = first + i * RING + j;
      const b = first + i * RING + ((j + 1) % RING);
      idx.push(a, a + RING, b, b, a + RING, b + RING);
    }
    arc += 2.7;
  }
  // Whichever way the line was drawn, the outside has to face out.
  const v = (i: number): THREE.Vector3 => new THREE.Vector3(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]);
  let votes = 0;
  for (let i = 0; i < idx.length; i += 33) {
    const [a, b, c] = [idx[i] as number, idx[i + 1] as number, idx[i + 2] as number];
    const f = v(b).sub(v(a)).cross(v(c).sub(v(a)));
    votes += Math.sign(f.x * (nor[a * 3] as number) + f.y * (nor[a * 3 + 1] as number) + f.z * (nor[a * 3 + 2] as number));
  }
  if (votes < 0) for (let i = 0; i < idx.length; i += 3) [idx[i + 1], idx[i + 2]] = [idx[i + 2] as number, idx[i + 1] as number];
  const g: Glyph = { width, pos: new Float32Array(pos), nor: new Float32Array(nor), tex: new Float32Array(tex), idx: new Uint16Array(idx) };
  cache.set(key, g);
  return g;
}

export const LETTERS = 26;

/** Where a letter goes, for whoever moves it: x, y of the hook, roll, size, then turn, squash, colour heat, fade. */
export interface Hang {
  x: number;
  y: number;
  roll: number;
  size: number;
  turn: number;
  squash: number;
  heat: number;
}

/** A word made of stuffed letters. */
export class Word {
  readonly mesh: THREE.Mesh;
  readonly hang: Hang[] = Array.from({ length: LETTERS }, () => ({ x: 0, y: 0, roll: 0, size: 1, turn: 0, squash: 1, heat: 0 }));
  /** Middle of every letter, from the left edge of the word, at full size. */
  readonly xs: number[] = [];
  text = '';
  /** Letters without the gaps. */
  count = 0;
  width = 0;
  private g = new THREE.BufferGeometry();
  private room = 0;
  private G = Array.from({ length: LETTERS }, () => new THREE.Vector4());
  private H = Array.from({ length: LETTERS }, () => new THREE.Vector4());

  /** `k` is the height of a letter; `r` half its thickness in tenths of that. */
  constructor(material: (u: Record<string, THREE.IUniform>) => THREE.ShaderMaterial, readonly k: number, private r: number, private mono = false) {
    this.mesh = new THREE.Mesh(this.g, material({ uG: { value: this.G }, uH: { value: this.H }, uSize: { value: k / 10 } }));
    this.mesh.frustumCulled = false;
  }

  /** Returns the letters that are new, by index. */
  set(text: string): number[] {
    if (text === this.text) return [];
    const before = this.text.replaceAll(' ', '');
    this.text = text;
    const list = [...text.toUpperCase()];
    const track = this.r * 2 + 0.55;
    const got: { g: Glyph; ch: string }[] = [];
    this.xs.length = 0;
    let x = this.r;
    for (const ch of list) {
      if (ch === ' ') {
        x += this.mono ? 3 : 4.4;
        continue;
      }
      if (got.length >= LETTERS) break;
      const g = stuffed(ch, this.r);
      const cell = this.mono && /\d/.test(ch) ? 7 : g.width;
      this.xs.push(((x + cell / 2) * this.k) / 10);
      x += cell + track;
      got.push({ g, ch });
    }
    this.count = got.length;
    this.width = (Math.max(0, x - track + this.r) * this.k) / 10;
    let nv = 0;
    let ni = 0;
    for (const { g } of got) {
      nv += g.pos.length / 3;
      ni += g.idx.length;
    }
    // Twice everything: the second skin is the dark outline.
    this.grow(nv * 2, ni * 2);
    const P = this.g.getAttribute('position') as THREE.BufferAttribute;
    const N = this.g.getAttribute('normal') as THREE.BufferAttribute;
    const T = this.g.getAttribute('aTex') as THREE.BufferAttribute;
    const I = this.g.index as THREE.BufferAttribute;
    const [pa, na, ta, ia] = [P.array as Float32Array, N.array as Float32Array, T.array as Float32Array, I.array as Uint16Array];
    let v = 0;
    let q = 0;
    for (const hull of [0, 1]) got.forEach(({ g }, at) => {
      const n = g.pos.length / 3;
      pa.set(g.pos, v * 3);
      na.set(g.nor, v * 3);
      for (let i = 0; i < n; i++) {
        const o = (v + i) * 4;
        ta[o] = g.tex[i * 2] as number;
        ta[o + 1] = g.tex[i * 2 + 1] as number;
        ta[o + 2] = at;
        ta[o + 3] = hull;
      }
      for (let i = 0; i < g.idx.length; i += 3) {
        ia[q++] = (g.idx[i] as number) + v;
        ia[q++] = (g.idx[i + (hull ? 2 : 1)] as number) + v;
        ia[q++] = (g.idx[i + (hull ? 1 : 2)] as number) + v;
      }
      v += n;
    });
    for (const a of [P, N, T, I]) {
      a.clearUpdateRanges();
      a.addUpdateRange(0, (a === I ? ni * 2 : nv * 2) * a.itemSize);
      a.needsUpdate = true;
    }
    this.g.setDrawRange(0, ni * 2);
    // Compared from the right, because numbers grow on the left.
    const now = got.map((c) => c.ch).join('');
    return got.map((_, i) => i).filter((i) => now[i] !== before[before.length - now.length + i]);
  }

  private grow(verts: number, index: number): void {
    if (verts <= this.room && this.g.index && index <= this.g.index.count) return;
    this.room = Math.ceil(verts * 1.3);
    this.g.dispose();
    const dyn = (n: number): THREE.BufferAttribute => new THREE.BufferAttribute(new Float32Array(this.room * n), n).setUsage(THREE.DynamicDrawUsage);
    this.g.setAttribute('position', dyn(3));
    this.g.setAttribute('normal', dyn(3));
    this.g.setAttribute('aTex', dyn(4));
    const n = Math.ceil(index * 1.3);
    this.g.setIndex(new THREE.BufferAttribute(this.room > 65535 ? new Uint32Array(n) : new Uint16Array(n), 1).setUsage(THREE.DynamicDrawUsage));
  }

  /** Lays the letters out in a row from `x`, hooks at `y`. */
  row(x: number, y: number, size = 1): void {
    for (let i = 0; i < this.count; i++) {
      const h = this.hang[i] as Hang;
      h.x = x + (this.xs[i] as number) * size;
      h.y = y;
      h.size = size;
      h.roll = h.turn = h.heat = 0;
      h.squash = 1;
    }
  }

  push(): void {
    for (let i = 0; i < this.count; i++) {
      const h = this.hang[i] as Hang;
      (this.G[i] as THREE.Vector4).set(h.x, h.y, h.roll, h.size);
      (this.H[i] as THREE.Vector4).set(h.turn, h.squash, h.heat, 0);
    }
  }

  dispose(): void {
    this.g.dispose();
    (this.mesh.material as THREE.Material).dispose();
  }
}
