import * as THREE from 'three';
import { clamp, damp, mod } from '../core/math';
import { Rng } from '../core/rng';
import type { Flip, Hex, Vec3 } from '../flips/types';
import type { FlipPlan } from '../sim/director';
import type { Sim } from '../sim/sim';
import { isHazard, KINDS, type Kind } from '../sim/types';
import { buildCar, type CarId } from './cars';
import { Fx } from './fx';
import { kit, Kit, M, speck } from './kit';
import {
  entityMaterial, LAMPS, objectMaterial, OCCLUDERS, PLANKS, propMaterial, roadMaterial, skyMaterial, stageMaterial, terrainMaterial, weatherMaterial,
  type Blend, type MatOptions, type Uniforms,
} from './materials';
import { Path } from './path';
import { Puppet, type Skeleton } from './puppet';
import { invite, type Guest } from './visitors';
import type { Quality } from './quality';
import { MIRROR_UNIFORMS } from './mirror';
import { caster, SHADE_UNIFORMS, type Caster } from './shade';

export const v3 = (x = 0, y = 0, z = 0): THREE.IUniform<THREE.Vector3> => ({ value: new THREE.Vector3(x, y, z) });
export const v4 = (x = 0, y = 0, z = 0, w = 0): THREE.IUniform<THREE.Vector4> => ({ value: new THREE.Vector4(x, y, z, w) });
/** The size of the picture, for everything that has to do with points: see `uView` in glsl.ts. One for all worlds. */
export const VIEW: THREE.IUniform<THREE.Vector4> = v4(1920, 1080, 1, 118);
export const colorOf = (hex: Hex, k = 1): THREE.Vector3 => {
  const c = new THREE.Color(hex);
  return new THREE.Vector3(c.r * k, c.g * k, c.b * k);
};

export interface PropSpec {
  geo: (k: Kit) => void;
  count: number;
  /** Metres of road over which the pattern repeats. */
  loop?: number;
  behind?: number;
  /** Fills one instance: s inside [0, loop), x, y, scale, yaw. */
  place: (i: number, r: Rng) => { s: number; x: number; y?: number; k?: number; yaw?: number };
  /** GLSL: `inout vec3 p, n; inout vec4 a (s, x, y, scale); vec4 sd; inout vec4 u`. */
  vert?: string;
  /** GLSL: `inout Surf o`. */
  frag?: string;
  lib?: string;
  blend?: Blend;
  double?: boolean;
  flat?: boolean;
  uniforms?: Uniforms;
  order?: number;
  /** Two sets with the same seed and `place` land on the same spots. */
  seed?: string;
  /** Bend every vertex with the road instead of planting the object stiffly. For long shapes. */
  bendy?: boolean;
  /** The vertex shader places it itself, so it must not fade in and out with its slot on the road. */
  steady?: boolean;
  /** Keep the count on every quality level, for things that carry the composition. */
  fixed?: boolean;
  /** Throws a shadow. On by default for solid things that stand; off for what surrounds the road or gives light. */
  cast?: boolean;
}

export interface SkinSpec {
  geo: (k: Kit, halfWidth: number) => void;
  vert?: string;
  frag?: string;
  lib?: string;
  flat?: boolean;
  blend?: Blend;
  double?: boolean;
  uniforms?: Uniforms;
  /** Y rotation per entity from its seed. */
  yaw?: (seed: number, tag: number) => number;
  /** Throws a shadow. By default everything that hurts, and ramps. */
  cast?: boolean;
}

export interface WeatherSpec {
  count: number;
  size: number;
  box: Vec3;
  vel: Vec3;
  color: Hex;
  /** Streak length factor; 0 is a round sprite. */
  stretch?: number;
  vert?: string;
  /** Returns premultiplied vec4 from `vec2 q` in -1..1 and `vec4 r`. */
  frag?: string;
  lib?: string;
  power?: number;
}

export interface StageSpec {
  geo: (k: Kit) => void;
  vert?: string;
  frag?: string;
  lib?: string;
  blend?: Blend;
  double?: boolean;
  flat?: boolean;
  uniforms?: Uniforms;
  order?: number;
  /** Where it stands: x, y, z, then yaw. */
  at?: readonly [number, number, number, number?];
}

export interface TerrainSpec {
  /** GLSL body of `float land(vec2 p)`. */
  height: string;
  surface: string;
  lib?: string;
  width?: number;
  columns?: number;
  rows?: number;
  step?: number;
  /** Height of the ground right under the road. */
  sink?: number;
  flat?: boolean;
  blend?: Blend;
}

interface Batch {
  kind: Kind;
  mesh: THREE.Mesh;
  geo: THREE.InstancedBufferGeometry;
  a: THREE.InstancedBufferAttribute;
  b: THREE.InstancedBufferAttribute;
  cap: number;
  n: number;
  yaw?: (seed: number, tag: number) => number;
}

const CAP: Partial<Record<Kind, number>> = { mote: 180, block: 90, tower: 48, ring: 40 };
/** Triangles from which on a set of scenery is drawn only once a picture. */
const CROWD = 90000;
const QUAD = new THREE.PlaneGeometry(1, 1);

/** What the frame loop knows about the car, interpolated between two simulation steps. */
export interface View {
  s: number;
  x: number;
  y: number;
  height: number;
  speed: number;
  boost: number;
  steer: number;
  fever: number;
  flipTime: number;
  beat: readonly [number, number, number, number];
}

/**
 * Everything one flip owns on the GPU. Creation is a queue of small jobs so the next dream can be
 * assembled while the current one is still running.
 */
/** What a shell leaves behind for the dream it was made for. */
export type Stock = Map<string, THREE.BufferGeometry | HTMLCanvasElement>;

export class World {
  readonly scene = new THREE.Scene();
  readonly path: Path;
  readonly u: Uniforms;
  readonly rng: Rng;
  readonly fx: Fx;
  /** Free values readable in every shader of this flip as `uMem`. */
  readonly mem: THREE.Vector4;
  curl: number;
  /** Seconds since this world became visible. */
  age = 0;
  car!: THREE.Mesh;
  carId: CarId;
  readonly carUniforms: { parts: THREE.IUniform<THREE.Vector4>; morph: THREE.IUniform<number>; ghost: THREE.IUniform<number> };
  view: View = { s: 0, x: 0, y: 0, height: 0, speed: 40, boost: 0, steer: 0, fever: 0, flipTime: 0, beat: [0, 0, 0, 0] };
  jobs: { name: string; run: () => void }[] = [];
  /** Extra uniforms for the road surface. Fill in `build`. */
  roadUniforms: Uniforms = {};
  /** Extra uniforms for the sky. */
  skyUniforms: Uniforms = {};
  textures: THREE.Texture[] = [];
  /** Meshes a flip wants to move by hand. */
  refs: Record<string, THREE.Mesh | undefined> = {};
  drawables: THREE.Mesh[] = [];
  env: THREE.WebGLCubeRenderTarget;
  sky!: THREE.Mesh;
  private cube: THREE.CubeCamera;
  private envScene = new THREE.Scene();
  private envFace = 0;
  private batches = new Map<Kind, Batch>();
  private skins = new Map<Kind, SkinSpec>();
  private decal!: Batch;
  private offsets: { u: THREE.IUniform<THREE.Vector3>; box: Vec3 }[] = [];
  private disposed = false;
  ready = false;
  /** Waiting to be thrown away; nobody should spend work on it any more. */
  dropped = false;
  /** Shaders still being linked. Deleting one of those stalls the driver, so disposal waits. */
  compiling = 0;
  /** Per-frame work added by decorations. */
  extras: ((dt: number) => void)[] = [];
  /** Everything the sun throws a shadow of. */
  casters: Caster[] = [];
  /** Everything a smooth road shows. */
  mirrored: Caster[] = [];
  guest: Guest | null = null;
  /** The running simulation, for flips whose look follows their own rules. */
  sim: Sim | null = null;
  readonly mat: MatOptions;
  /** Actors of a film set, by name. */
  cast: Record<string, Puppet> = {};

  constructor(
    readonly def: Flip,
    readonly plan: FlipPlan,
    readonly quality: Quality,
    calm: boolean,
    costume: CarId | null,
    haunted = false,
    guest?: string,
    /** Only built for what goes into `stock`: shapes, pictures and shaders. See `pantry.ts`. */
    readonly shell = false,
    /** Shapes and pictures by what they are for. A shell fills it, the dream itself empties it. */
    private stock: Stock | null = null,
  ) {
    this.rng = new Rng(plan.seed).fork('visual');
    this.path = new Path(def.road.shape, plan.seed);
    this.curl = def.road.curl ?? 0;
    this.carId = costume ?? def.car;
    this.env = new THREE.WebGLCubeRenderTarget(quality.env, {
      type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false,
    });
    this.cube = new THREE.CubeCamera(0.1, 10, this.env);
    // three.js turns the six cameras only in its own `update`, which is never called here. Without this all of them look straight ahead.
    this.cube.coordinateSystem = THREE.WebGLCoordinateSystem;
    this.cube.updateCoordinateSystem();
    const p = def.palette;
    const sun = new THREE.Vector3(...p.sunDir).normalize();
    const holes = Array.from({ length: 6 }, () => new THREE.Vector4(1, -1, 0, 0));
    this.u = {
      uTime: { value: 0 }, uFt: { value: 0 }, uCar: v4(), uDrive: v4(), uBeat: v4(), uCam: v3(), uCurl: { value: this.curl },
      uHw: { value: def.road.halfWidth }, uWrap: { value: def.road.edge === 'wrap' ? 1 : 0 }, uCalm: { value: calm ? 1 : 0 }, uMem: v4(),
      uHaz: { value: colorOf(p.hazard) }, uEdge: { value: colorOf(p.edge) }, uAcc: { value: colorOf(p.accent) }, uRoadCol: { value: colorOf(p.road) },
      uPath: { value: this.path.texture }, uPathInfo: { value: this.path.info },
      uSunDir: { value: sun }, uSun: { value: colorOf(p.sun, p.sunPower ?? 1.6) }, uAmb: { value: p.ambient ?? 1 }, uFog: { value: colorOf(p.fog) },
      uFogP: { value: new THREE.Vector2(1 / p.fogFar, p.fogTint ?? 0.25) }, uEnv: { value: this.env.texture }, uHoles: { value: holes },
      uGround: v4(0, 1, 0.9, 1), uFlip: { value: 1 }, uView: VIEW, uGlass: { value: new THREE.Matrix4() },
    };
    this.mem = this.u['uMem']!.value as THREE.Vector4;
    const shade = quality.shade > 0 && def.kind !== 'scene' && (p.shade ?? 1) > 0;
    if (shade) Object.assign(this.u, SHADE_UNIFORMS);
    this.glass = quality.glass > 0 && def.kind !== 'scene' && !def.road.none && (def.road.mirror ?? 1) > 0;
    this.mat = { uniforms: this.u, level: quality.level, shade, roadY: def.road.height ? def.road.height.glsl : 'return 0.;' };
    this.carUniforms = { parts: v4(), morph: { value: 1 }, ghost: { value: 0 } };
    this.fx = new Fx(this);

    const stage = def.kind === 'scene';
    this.job('sky', () => this.buildSky());
    if (!def.road.none) this.job('road', () => this.buildRoad());
    def.build(this);
    if (stage) {
      if (!def.road.none) this.fx.build();
      return;
    }
    if (def.kind === 'normal') invite(this, guest);
    if (haunted) this.job('ghost', () => this.buildGhost());
    this.job('car', () => this.buildCar());
    for (const kind of KINDS) this.job(`skin ${kind}`, () => this.buildBatch(kind));
    this.job('decals', () => this.buildDecals());
    this.fx.build();
  }

  job(name: string, run: () => void): void {
    this.jobs.push({ name, run });
  }

  private counted = new Map<string, number>();

  /**
   * A shape: from the store if somebody has made it already, which on a phone saves a tenth of a second in the middle of a drive. It is asked
   * for by name (`props`, `skin tower`, `ghost`) and the how manieth of these it is, so something extra in the dream never shifts the rest.
   */
  private made(what: string, shape: (k: Kit) => void, parts = false): THREE.BufferGeometry {
    const nth = this.counted.get(what) ?? 0;
    this.counted.set(what, nth + 1);
    const n = `${what} ${nth}`;
    const have = this.shell ? undefined : (this.stock?.get(n) as THREE.BufferGeometry | undefined);
    if (have) {
      this.stock?.delete(n);
      return have;
    }
    const k = kit();
    shape(k);
    const g = k.build(parts);
    if (!this.shell) return g;
    this.stock?.set(n, g);
    return speck();
  }

  /** Adds a mesh that will be compiled and warmed before the flip. */
  addMesh(geo: THREE.BufferGeometry, mat: THREE.Material, order = 0): THREE.Mesh {
    const m = new THREE.Mesh(geo, mat);
    m.frustumCulled = false;
    m.matrixAutoUpdate = false;
    m.renderOrder = order;
    this.scene.add(m);
    this.drawables.push(m);
    return m;
  }

  /** The road shows what stands on it. */
  private glass: boolean;

  /** From now on the sun sees it, too, and so does the road. */
  private throws(m: THREE.Mesh, shadow = true, image = true): void {
    if (this.shell) return;
    if (shadow && this.mat.shade) this.casters.push(caster(m));
    if (!image || !this.glass) return;
    const twin = new THREE.Mesh(m.geometry, m.material);
    twin.frustumCulled = twin.matrixAutoUpdate = twin.matrixWorldAutoUpdate = false;
    twin.renderOrder = m.renderOrder;
    this.mirrored.push({ mesh: m, twin });
  }

  // ---------------------------------------------------------------- authoring API for flips

  /** Repeating scenery. */
  props(spec: PropSpec): void {
    this.job('props', () => {
      const base = this.made('props', spec.geo);
      const count = this.shell ? 1 : Math.max(1, Math.round(spec.count * (spec.fixed ? 1 : this.quality.density)));
      const loop = spec.loop ?? 640;
      const a = new Float32Array(count * 4);
      const b = new Float32Array(count * 4);
      const r = this.rng.fork(spec.seed ?? `props${this.drawables.length}`);
      const spots = Array.from({ length: count }, (_, i) => {
        const o = spec.place(i, r);
        return [mod(o.s, loop), o.x, o.y ?? 0, o.k ?? 1, o.yaw ?? 0, r.next(), r.next(), r.next()] as const;
      });
      // Near before far, so that what is hidden is mostly not painted first. The loop cuts the line at one place, no more. Glass keeps its order.
      if ((spec.blend ?? 'opaque') === 'opaque') spots.sort((p, q) => p[0] - q[0]);
      spots.forEach((p, i) => {
        a.set(p.slice(0, 4), i * 4);
        b.set(p.slice(4), i * 4);
      });
      const geo = instanced(base, count);
      geo.setAttribute('iA', new THREE.InstancedBufferAttribute(a, 4));
      geo.setAttribute('iB', new THREE.InstancedBufferAttribute(b, 4));
      const mat = propMaterial(
        { ...this.mat, blend: spec.blend ?? 'opaque', double: spec.double ?? false, flat: spec.flat ?? false, bendy: spec.bendy ?? false, steady: spec.steady ?? false },
        spec.vert ?? '', spec.frag ?? '', spec.lib ?? '',
        { uLoop: { value: new THREE.Vector2(loop, spec.behind ?? 40) }, ...spec.uniforms },
      );
      const m = this.addMesh(geo, mat, spec.order ?? ((spec.blend ?? 'opaque') === 'opaque' ? 0 : 20));
      // A thousand clapping hands three times over are more than a phone can carry, and far from the road nobody misses their shadows.
      const light = (count * (base.index?.count ?? 0)) / 3 < CROWD;
      this.throws(m, spec.cast ?? ((spec.blend ?? 'opaque') === 'opaque' && !spec.bendy && light), light && this.quality.sights);
    });
  }

  terrain(spec: TerrainSpec): void {
    this.job('terrain', () => {
      const cols = this.shell ? 1 : Math.round((spec.columns ?? 84) * (this.quality.level === 0 ? 0.6 : 1));
      const step = spec.step ?? 5;
      const rows = this.shell ? 1 : (spec.rows ?? 132);
      const grid = new Float32Array((cols + 1) * (rows + 1) * 2);
      let n = 0;
      for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) {
        grid[n++] = (i / cols) * 2 - 1;
        grid[n++] = j - 8;
      }
      const idx: number[] = [];
      for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
        const q = j * (cols + 1) + i;
        idx.push(q, q + 1, q + cols + 1, q + 1, q + cols + 2, q + cols + 1);
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('aGrid', new THREE.BufferAttribute(grid, 2));
      geo.setIndex(idx);
      fakePosition(geo, (cols + 1) * (rows + 1));
      const mat = terrainMaterial(
        { ...this.mat, flat: spec.flat ?? false, blend: spec.blend ?? 'opaque' }, spec.height, spec.surface, spec.lib ?? '',
        { uStep: { value: new THREE.Vector3(step, spec.width ?? 420, spec.sink ?? -0.5) } },
      );
      this.addMesh(geo, mat, (spec.blend ?? 'opaque') === 'opaque' ? 5 : 15);
    });
  }

  weather(spec: WeatherSpec): void {
    this.job('weather', () => {
      const count = Math.max(8, Math.round(spec.count * this.quality.density));
      const pts = new Float32Array(count * 4);
      const r = this.rng.fork(`weather${this.drawables.length}`);
      for (let i = 0; i < pts.length; i++) pts[i] = r.next();
      const geo = instanced(QUAD.clone(), count);
      geo.setAttribute('iP', new THREE.InstancedBufferAttribute(pts, 4));
      const off = v3();
      this.offsets.push({ u: off, box: spec.box });
      const mat = weatherMaterial(
        this.mat,
        {
          size: spec.size, stretch: spec.stretch ?? 0, vert: spec.vert ?? '', lib: spec.lib ?? '',
          frag: spec.frag ?? 'float d=exp(-dot(q,q)*4.)-.02;return vec4(uTint*max(d,0.),0.);',
        },
        { uBox: v3(...spec.box), uVel: v3(...spec.vel), uOff: off, uFlow: this.flow, uTint: { value: colorOf(spec.color, spec.power ?? 1.5) } },
      );
      this.addMesh(geo, mat, 40);
    });
  }
  private flow = v3();
  /** Boost as the road sees it: a flame, not a switch. */
  private glow: THREE.IUniform<number> = { value: 0 };
  ghost: THREE.Mesh | null = null;

  /** Overrides how one kind of thing on the road looks. */
  skin(kind: Kind, spec: SkinSpec): void {
    this.skins.set(kind, spec);
  }

  /** Paints a small picture with canvas code: lettering, signs, labels. */
  texture(width: number, height: number, draw: (c: CanvasRenderingContext2D) => void, repeat = false): THREE.IUniform<THREE.Texture> {
    const n = `picture ${this.textures.length}`;
    const have = this.shell ? undefined : (this.stock?.get(n) as HTMLCanvasElement | undefined);
    const canvas = have ?? document.createElement('canvas');
    if (!have) {
      canvas.width = width;
      canvas.height = height;
    }
    const t = new THREE.CanvasTexture(canvas);
    t.anisotropy = 8;
    t.wrapS = t.wrapT = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
    this.textures.push(t);
    if (have) {
      this.stock?.delete(n);
      t.needsUpdate = true;
      return { value: t };
    }
    this.job('texture', () => {
      // Drawn by the CPU. The browser's GPU path compiles shaders of its own on first use, a tenth of a second in the middle of a drive.
      draw(canvas.getContext('2d', { willReadFrequently: true }) as CanvasRenderingContext2D);
      if (this.shell) this.stock?.set(n, canvas);
      t.needsUpdate = true;
    });
    return { value: t };
  }

  /** A single free-standing mesh with its own matrix. */
  object(spec: { geo: (k: Kit) => void; vert?: string; frag?: string; lib?: string; blend?: Blend; double?: boolean; flat?: boolean; uniforms?: Uniforms; order?: number; cast?: boolean; /** Who this is, if it is not in this dream every time. */ tag?: string; ready?: (m: THREE.Mesh) => void }): void {
    this.job('object', () => {
      const shape = this.made(`object ${spec.tag ?? ''}`, spec.geo);
      const mat = objectMaterial(
        { ...this.mat, blend: spec.blend ?? 'opaque', double: spec.double ?? false, flat: spec.flat ?? false }, false,
        spec.vert ?? '', spec.frag ?? '', spec.lib ?? '', spec.uniforms ?? {},
      );
      const m = this.addMesh(shape, mat, spec.order ?? 0);
      this.throws(m, spec.cast ?? (spec.blend ?? 'opaque') === 'opaque', false);
      spec.ready?.(m);
    });
  }

  // ---------------------------------------------------------------- film sets

  /** Lamps and shadows, only for worlds that have something to light with them. */
  private rig(): void {
    if (this.u['uLampP']) return;
    const list = (n: number): THREE.IUniform<THREE.Vector4[]> => ({ value: Array.from({ length: n }, () => new THREE.Vector4(0, 0, 0, 0)) });
    Object.assign(this.u, { uLampP: list(LAMPS), uLampC: list(LAMPS), uLampD: list(LAMPS), uOcc: list(OCCLUDERS) });
  }

  /** Something on a film set, lit by its lamps. */
  prop(name: string, spec: StageSpec): void {
    this.rig();
    this.job(`prop ${name}`, () => {
      const shape = this.made(`prop ${name}`, spec.geo);
      const mat = stageMaterial(
        { ...this.mat, blend: spec.blend ?? 'opaque', double: spec.double ?? false, flat: spec.flat ?? false }, false,
        spec.vert ?? '', spec.frag ?? '', spec.lib ?? '', spec.uniforms ?? {},
      );
      const m = this.addMesh(shape, mat, spec.order ?? ((spec.blend ?? 'opaque') === 'opaque' ? 0 : 20));
      this.refs[name] = m;
      m.name = name;
      const [x, y, z, yaw] = spec.at ?? [0, 0, 0, 0];
      this.place(name, x, y, z, yaw ?? 0);
    });
  }

  puppet(name: string, bones: Skeleton, spec: StageSpec): Puppet {
    this.rig();
    const p = (this.cast[name] = new Puppet(bones));
    this.job(`puppet ${name}`, () => {
      const shape = this.made(`puppet ${name}`, spec.geo);
      const mat = stageMaterial({ ...this.mat, double: spec.double ?? false }, true, spec.vert ?? '', spec.frag ?? '', spec.lib ?? '', { uBones: p.uniform, ...spec.uniforms });
      p.mesh = this.addMesh(shape, mat, spec.order ?? 0);
      p.mesh.name = name;
    });
    return p;
  }

  /** Moves a prop in world space. Sets use straight roads, so z is minus the distance from the camera car. */
  place(name: string, x: number, y: number, z: number, yaw = 0, pitch = 0, roll = 0, scale: number | readonly [number, number, number] = 1): void {
    const m = this.refs[name];
    if (!m) return;
    TMP_Q.setFromEuler(TMP_E.set(pitch, yaw, roll, 'YXZ'));
    if (typeof scale === 'number') TMP_S.set(scale, scale, scale);
    else TMP_S.set(...scale);
    m.matrix.compose(TMP_P.set(x, y, z), TMP_Q, TMP_S);
    m.matrixWorldNeedsUpdate = true;
  }

  show(name: string, on: boolean): void {
    const m = this.refs[name] ?? this.cast[name]?.mesh;
    if (m) m.visible = on;
  }

  /** Lamp `i`: position, colour times strength, reach, and for spots a direction and half angle. */
  lamp(i: number, pos: readonly [number, number, number] | THREE.Vector3, color: Hex, power: number, range: number, spot?: { dir: readonly [number, number, number]; angle: number }, soft = 0.12): void {
    const at = <T,>(k: string): T => (this.u[k]!.value as T[])[i] as T;
    const p = Array.isArray(pos) ? pos : [(pos as THREE.Vector3).x, (pos as THREE.Vector3).y, (pos as THREE.Vector3).z];
    at<THREE.Vector4>('uLampP').set(p[0] as number, p[1] as number, p[2] as number, power > 0 ? range : 0);
    const c = colorOf(color, power);
    at<THREE.Vector4>('uLampC').set(c.x, c.y, c.z, soft);
    const d = at<THREE.Vector4>('uLampD');
    if (spot) {
      const n = Math.hypot(...spot.dir) || 1;
      d.set(spot.dir[0] / n, spot.dir[1] / n, spot.dir[2] / n, Math.cos(spot.angle));
    } else d.set(0, -1, 0, -2);
  }

  /** Sphere `i` that casts soft shadows. Radius 0 switches it off. */
  shadow(i: number, x: number, y: number, z: number, r: number): void {
    ((this.u['uOcc']!.value as THREE.Vector4[])[i] as THREE.Vector4).set(x, y, z, r);
  }

  // ---------------------------------------------------------------- built-in parts

  private buildSky(): void {
    const mat = skyMaterial(this.mat, this.def.sky, this.def.skyLib ?? '', this.skyUniforms);
    const geo = new THREE.SphereGeometry(5, 32, 20);
    this.sky = this.addMesh(geo, mat, 10);
    // The reflection probe shares geometry and material; only the scene differs.
    const probe = new THREE.Mesh(geo, mat);
    probe.frustumCulled = false;
    this.envScene.add(probe);
  }

  private buildRoad(): void {
    const road = this.def.road;
    const wide = road.edge === 'wrap' || Math.abs(road.curl ?? 0) > 0.02;
    const across = wide ? 72 : 28;
    const th = road.thickness ?? 0.7;
    const prof: number[][] = [];
    for (let i = 0; i <= across; i++) prof.push([(i / across) * 2 - 1, 0, 0, 1]);
    const strips: number[][][] = [prof];
    if (road.edge !== 'wrap') {
      strips.push([[1, 0, 1, 0], [1, -th, 1, 0]], [[-1, -th, -1, 0], [-1, 0, -1, 0]], [[1, -th, 0, -1], [0, -th * 1.25, 0, -1], [-1, -th, 0, -1]]);
    }
    const rows = 252;
    const step = 2.5;
    const aProf: number[] = [];
    const aRow: number[] = [];
    const idx: number[] = [];
    for (const strip of strips) {
      const base = aRow.length;
      const w = strip.length;
      for (let j = 0; j <= rows; j++) for (const p of strip) {
        aProf.push(...p);
        aRow.push(j - 14);
      }
      for (let j = 0; j < rows; j++) for (let i = 0; i < w - 1; i++) {
        const q = base + j * w + i;
        idx.push(q, q + 1, q + w, q + 1, q + w + 1, q + w);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('aProf', new THREE.Float32BufferAttribute(aProf, 4));
    geo.setAttribute('aRow', new THREE.Float32BufferAttribute(aRow, 1));
    geo.setIndex(aRow.length > 65535 ? new THREE.Uint32BufferAttribute(idx, 1) : new THREE.Uint16BufferAttribute(idx, 1));
    fakePosition(geo, aRow.length);
    this.addMesh(geo, roadMaterial({ ...this.mat, mirror: this.glass }, road.surface, road.lib ?? '', { uStep: { value: new THREE.Vector2(step, 0) }, uGlow: this.glow, ...(this.glass ? MIRROR_UNIFORMS : {}), ...this.roadUniforms }), 2);
  }

  private buildCar(): void {
    const { geo, vert, frag } = buildCar(this.carId, (shape) => this.made('car', shape, true));
    const mat = objectMaterial({ ...this.mat, double: true }, true, vert ?? '', frag ?? '', '', {
      uParts: this.carUniforms.parts, uMorph: this.carUniforms.morph, uGhost: this.carUniforms.ghost,
    });
    this.car = this.addMesh(geo, mat, -5);
    this.throws(this.car);
    this.echo = [0, 1, 2].map(() => {
      const m = objectMaterial({ ...this.mat, blend: 'add' }, true, vert ?? '', 'float nv=abs(dot(normalize(o.n),o.v));o.alb=vec3(0.);o.metal=0.;o.rough=1.;o.irid=0.;o.emi=mix(vec3(.24,.13,1.),vec3(.55,.86,1.),pow(1.-nv,2.))*(pow(1.-nv,1.6)*2.2+.10)*uFade;', 'uniform float uFade;', {
        uParts: this.carUniforms.parts, uMorph: { value: 1 }, uGhost: { value: 0 }, uFade: { value: 0 },
      });
      const mesh = this.addMesh(geo, m, 31);
      mesh.visible = false;
      return { mesh, x: 0, y: 0, s: 0, on: false };
    });
  }
  private echo: { mesh: THREE.Mesh; x: number; y: number; s: number; on: boolean }[] = [];

  /** Copies of the car that stay behind when it slips. `t` seconds after the slip began. */
  echoes(t: number, m: { x: number; y: number; s: number }): void {
    this.echo.forEach((e, i) => {
      const from = i * 0.045;
      if (t < 0.02) e.on = false;
      if (!e.on && t >= from && t < 0.2) Object.assign(e, { x: m.x, y: m.y, s: m.s, on: true });
      const f = 1 - (t - from) / 0.55;
      e.mesh.visible = e.on && f > 0 && t < 1;
      if (!e.mesh.visible) return;
      this.pin(e.mesh, e.x, e.y, e.s, 1 + (1 - f) * 0.12);
      ((e.mesh.material as THREE.ShaderMaterial).uniforms['uFade'] as THREE.IUniform<number>).value = f * f;
    });
  }

  /** Swaps the car of a finished world. Menus only: the new shader may take a frame. */
  setCar(id: CarId): void {
    if (id === this.carId || !this.car) return;
    this.carId = id;
    for (const e of this.echo) {
      this.scene.remove(e.mesh);
      this.drawables.splice(this.drawables.indexOf(e.mesh), 1);
      (e.mesh.material as THREE.Material).dispose();
    }
    this.casters = this.casters.filter((c) => {
      if (c.mesh === this.car) (c.twin.material as THREE.Material).dispose();
      return c.mesh !== this.car;
    });
    this.mirrored = this.mirrored.filter((c) => c.mesh !== this.car);
    for (const old of [this.car, this.ghost]) {
      if (!old) continue;
      this.scene.remove(old);
      this.drawables.splice(this.drawables.indexOf(old), 1);
      old.geometry.dispose();
      (old.material as THREE.Material).dispose();
    }
    this.buildCar();
    if (this.ghost) this.buildGhost();
  }

  /** The other you: same car, made of outline. */
  private buildGhost(): void {
    const { geo, vert } = buildCar(this.carId, (shape) => this.made('ghost', shape, true));
    const mat = objectMaterial({ ...this.mat, blend: 'add' }, true, vert ?? '', 'float nv=abs(dot(normalize(o.n),o.v));float l=.6+.4*step(.4,fract(o.w.y*5.-uTime*2.));o.alb=vec3(0.);o.metal=0.;o.rough=1.;o.irid=0.;o.emi=vec3(.45,.85,1.1)*(pow(1.-nv,2.)*1.1+.05)*l;', '', {
      uParts: this.carUniforms.parts, uMorph: { value: 1 }, uGhost: { value: 0 },
    });
    this.ghost = this.addMesh(geo, mat, 30);
  }

  private buildBatch(kind: Kind): void {
    const spec = this.skins.get(kind) ?? fallbackSkin(kind, this.skins);
    const cap = CAP[kind] ?? 28;
    const geo = instanced(this.made(`skin ${kind}`, (k) => spec.geo(k, this.def.road.halfWidth)), cap);
    const a = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4);
    const b = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4);
    a.setUsage(THREE.DynamicDrawUsage);
    b.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('iA', a);
    geo.setAttribute('iB', b);
    const mat = entityMaterial(
      { ...this.mat, blend: spec.blend ?? 'opaque', double: spec.double ?? false, flat: spec.flat ?? false }, kind === 'memory' ? 'planks' : isHazard(kind),
      spec.vert ?? '', spec.frag ?? '', spec.lib ?? '', { uLoop: { value: new THREE.Vector2(1, 0) }, ...spec.uniforms },
    );
    const mesh = this.addMesh(geo, mat, (spec.blend ?? 'opaque') === 'opaque' ? -2 : 22);
    this.throws(mesh, spec.cast ?? ((spec.blend ?? 'opaque') === 'opaque' && (isHazard(kind) || kind === 'ramp' || kind === 'bounce' || kind === 'memory')));
    this.batches.set(kind, { kind, mesh, geo, a, b, cap, n: 0, ...(spec.yaw ? { yaw: spec.yaw } : {}) });
  }

  /** Footprints: a dark contact patch, a hot outline and a warning streak towards the car. */
  private buildDecals(): void {
    const cap = 220;
    const geo = instanced(new THREE.PlaneGeometry(2, 2, 4, 4).rotateX(-Math.PI / 2), cap);
    const n = 25;
    geo.setAttribute('aCol', new THREE.BufferAttribute(new Float32Array(n * 3).fill(1), 3));
    geo.setAttribute('aMat', new THREE.BufferAttribute(new Float32Array(n * 4), 4));
    const a = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4);
    const b = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4);
    a.setUsage(THREE.DynamicDrawUsage);
    b.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('iA', a);
    geo.setAttribute('iB', b);
    const mat = entityMaterial(
      { ...this.mat, blend: 'alpha' }, false,
      // a.w carries the half width here, b = half depth, streak length, -1, lift.
      `float hw=a.w;a.w=0.;float back=b.y;p.x*=hw+.5;p.z=p.z*(b.x+.5+back*.5)+back*.5;p.y=.045;u=vec4(p.x,p.z,hw,b.x);p/=max(b.x,1e-3);`,
      `float w=o.u.z,d=o.u.w;vec2 q=o.u.xy;float back=o.sd.x,lift=o.sd.z;
       float e=box2(q,vec2(w,d));
       float dark=exp(-max(e,0.)*(3./(1.+lift*.6)))*(.75/(1.+lift*.25));
       float rim=smoothstep(.16,.03,abs(e));
       float t=sat((q.y-d)/max(back,.01));
       float streak=step(d,q.y)*step(abs(q.x),w)*(1.-t)*(.35+.65*smoothstep(.35,.5,fract((q.y-abs(q.x)*.55)*.42+uTime*1.6)));
       vec3 hot=uHaz*(rim*1.7+streak*.55);
       o.alb=vec3(0.);o.metal=0.;o.rough=1.;o.emi=hot;o.fog=.9;o.alpha=sat(dark+rim*.8+streak*.22);`,
      '', { uLoop: { value: new THREE.Vector2(1, 0) } },
    );
    mat.polygonOffset = true;
    mat.polygonOffsetFactor = -2;
    mat.polygonOffsetUnits = -2;
    const mesh = this.addMesh(geo, mat, 12);
    this.decal = { kind: 'block', mesh, geo, a, b, cap, n: 0 };
  }

  // ---------------------------------------------------------------- per frame

  /** Copies the simulation's entities into instance buffers. */
  syncEntities(g: Sim): void {
    this.sim = g;
    for (const b of this.batches.values()) b.n = 0;
    const d = this.decal;
    if (!d) return;
    d.n = 0;
    const now = g.time;
    for (const e of g.entities) {
      const b = this.batches.get(e.kind);
      if (!b) continue;
      const age = e.hit < 0 ? -1 : now - e.hit;
      if (age > 1) continue;
      if (b.n >= b.cap) this.grow(b);
      const i = b.n++;
      b.a.setXYZW(i, e.s, e.x, e.y, b.yaw ? b.yaw(e.seed, e.tag) : 0);
      b.b.setXYZW(i, 1, e.seed, age, e.tag);
      if (isHazard(e.kind) && age < 0) {
        if (d.n >= d.cap) this.grow(d);
        const j = d.n++;
        const lift = Math.max(0, e.y);
        d.a.setXYZW(j, e.s, e.x, 0, e.w * 0.92);
        d.b.setXYZW(j, e.d * 0.9, e.kind === 'bar' ? 5 : 9, -1, lift);
      }
    }
    for (const b of this.batches.values()) this.flush(b);
    this.flush(d);
    const holes = this.u['uHoles']!.value as THREE.Vector4[];
    for (let i = 0; i < 6; i++) {
      const h = g.holes[i];
      if (h) (holes[i] as THREE.Vector4).set(h.s0, h.s1, h.x, h.w);
      else (holes[i] as THREE.Vector4).set(1, -1, 0, 0);
    }
  }

  /** More of one kind than anybody expected. What cannot be seen can still hurt, so nothing is ever left out. */
  private grow(b: Batch): void {
    b.cap *= 2;
    for (const k of ['a', 'b'] as const) {
      const more = new THREE.InstancedBufferAttribute(new Float32Array(b.cap * 4), 4).setUsage(THREE.DynamicDrawUsage) as THREE.InstancedBufferAttribute;
      (more.array as Float32Array).set(b[k].array as Float32Array);
      b[k] = more;
      b.geo.setAttribute(k === 'a' ? 'iA' : 'iB', more);
    }
    // three.js remembers how many copies the old lists had room for.
    delete (b.geo as { _maxInstanceCount?: number })._maxInstanceCount;
  }

  private flush(b: Batch): void {
    b.geo.instanceCount = b.n;
    b.mesh.visible = b.n > 0;
    if (b.n === 0) return;
    b.a.clearUpdateRanges();
    b.b.clearUpdateRanges();
    b.a.addUpdateRange(0, b.n * 4);
    b.b.addUpdateRange(0, b.n * 4);
    b.a.needsUpdate = true;
    b.b.needsUpdate = true;
  }

  /** Moves the whole world to where the car is. Call before placing the camera. */
  follow(view: View, time: number, dt: number): void {
    this.view = view;
    this.age += dt;
    this.path.update(view.s);
    const u = this.u;
    u['uTime']!.value = time;
    u['uFt']!.value = view.flipTime;
    u['uCurl']!.value = this.curl;
    (u['uCar']!.value as THREE.Vector4).set(view.x, view.y, view.s, view.height);
    (u['uDrive']!.value as THREE.Vector4).set(view.speed, view.boost, view.steer, view.fever);
    (u['uBeat']!.value as THREE.Vector4).set(...view.beat);
    this.glow.value = damp(this.glow.value, view.boost, 7, dt);
    const lift = Math.max(view.height, 0);
    (u['uGround']!.value as THREE.Vector4).set(view.x, 1.6 / (1 + lift * 0.35), 0.92 / (1 + lift * 0.28), 1 + lift * 0.12);
    const o = this.path.origin;
    for (const f of this.offsets) f.u.value.set(mod(o.x, f.box[0]), mod(o.y, f.box[1]), mod(o.z, f.box[2]));
    TMP_Q.identity();
    this.path.frame(view.s, TMP_P, TMP_Q);
    this.flow.value.set(0, 0, view.speed).applyQuaternion(TMP_Q);
    this.def.update(this, dt);
    for (const f of this.extras) f(dt);
  }

  setCamera(pos: THREE.Vector3): void {
    (this.u['uCam']!.value as THREE.Vector3).copy(pos);
  }

  /**
   * Refreshes one face of the reflection probe, so moving skies move in the paint. Every face also makes the blurred copies of all
   * six again, which on weak graphics costs as much as the world itself. So it keeps its own pace, whatever the frame rate.
   */
  probe(renderer: THREE.WebGLRenderer, now = false): void {
    if (!this.sky) return;
    const t = performance.now();
    if (!now && t - this.probed < this.quality.mirror) return;
    this.probed = t;
    const old = renderer.getRenderTarget();
    const face = this.envFace;
    this.envFace = (face + 1) % 6;
    // While a dream is being woven all six come one after the other, and only the last needs the blurred copies.
    this.env.texture.mipmapsAutoUpdate = !now || face === 5;
    renderer.setRenderTarget(this.env, face);
    renderer.render(this.envScene, this.cube.children[face] as THREE.Camera);
    renderer.setRenderTarget(old);
  }
  private probed = 0;

  /** World position of a road-space point, for camera, sound and flips. */
  at(x: number, y: number, s: number, out = new THREE.Vector3(), q = TMP_Q): THREE.Vector3 {
    this.path.toWorld(x, y, s, this.curl, out, q);
    return out;
  }

  /** Parks a free-standing object in road space. */
  pin(m: THREE.Mesh, x: number, y: number, s: number, scale = 1, yaw = 0, pitch = 0, roll = 0): void {
    this.path.toWorld(x, y, s, this.curl, TMP_P, TMP_Q);
    TMP_Q.multiply(TMP_Q2.setFromEuler(TMP_E.set(pitch, yaw, roll, 'YXZ')));
    m.matrix.compose(TMP_P, TMP_Q, TMP_S.set(scale, scale, scale));
    m.matrixWorldNeedsUpdate = true;
  }

  /** Back to the first metre, for a new run on the bed or another try at the same dream. */
  rewind(seed: number): void {
    this.path.reset(this.def.road.shape, seed);
    this.age = 0;
    this.mem.set(0, 0, 0, 0);
    this.curl = this.def.road.curl ?? 0;
    if (this.guest) this.guest.announced = false;
    this.carUniforms.morph.value = 1;
    this.fx.clear();
  }

  /** Throws the shell away and hands over what was wanted from it. A shader lives as long as one material that uses it. */
  shed(): THREE.Material[] {
    const kept = this.drawables.map((m) => m.material as THREE.Material);
    for (const m of this.drawables) m.material = HUSK;
    this.dispose();
    return kept;
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.jobs.length = 0;
    for (const m of this.drawables) {
      m.geometry.dispose();
      (m.material as THREE.Material).dispose();
    }
    for (const c of this.casters) (c.twin.material as THREE.Material).dispose();
    this.casters.length = this.mirrored.length = 0;
    this.scene.clear();
    this.envScene.clear();
    this.drawables.length = 0;
    this.batches.clear();
    for (const t of this.textures) t.dispose();
    this.path.dispose();
    this.env.dispose();
  }
}

const HUSK = new THREE.MeshBasicMaterial();
const TMP_P = new THREE.Vector3();
const TMP_Q = new THREE.Quaternion();
const TMP_Q2 = new THREE.Quaternion();
const TMP_E = new THREE.Euler();
const TMP_S = new THREE.Vector3();

export function instanced(base: THREE.BufferGeometry, count: number): THREE.InstancedBufferGeometry {
  const g = new THREE.InstancedBufferGeometry();
  g.setIndex(base.index);
  for (const name of Object.keys(base.attributes)) g.setAttribute(name, base.getAttribute(name));
  g.instanceCount = count;
  return g;
}

/** three.js derives draw ranges from `position`, which these shader-built meshes do not have. */
export function fakePosition(geo: THREE.BufferGeometry, count: number): void {
  geo.setAttribute('position', new THREE.BufferAttribute(new Uint8Array(count * 3), 3));
}

// ------------------------------------------------------------------ default looks

function fallbackSkin(kind: Kind, own: Map<Kind, SkinSpec>): SkinSpec {
  if (kind === 'mover' || kind === 'roller' || kind === 'slam') {
    const base = own.get('block');
    if (base) return base;
  }
  return DEFAULT_SKINS[kind];
}

const chevrons = `float v=fract((o.l.z*.32+abs(o.l.x)*.28)-uTime*1.8);`;

const DEFAULT_SKINS: Record<Kind, SkinSpec> = {
  block: { geo: (k) => k.poly('dodeca', 1.35, { c: 0x22262e, m: M.gloss, p: [0, 1.1, 0], flat: true }) },
  bar: {
    geo: (k, hw) => {
      k.rbox(hw * 2, 0.5, 0.6, 0.2, { c: 0x22262e, m: M.gloss, p: [0, 0.65, 0] });
      for (let x = -hw + 1; x < hw; x += 3) k.box(0.3, 0.6, 0.3, { c: 0x111318, p: [x, 0.3, 0] });
    },
  },
  tower: { geo: (k) => k.cyl(0.7, 1, 8, { c: 0x22262e, m: M.gloss, p: [0, 4, 0] }, 7) },
  wall: { geo: (k, hw) => k.rbox(hw, 4.6, 1.2, 0.2, { c: 0x22262e, m: M.gloss, p: [0, 2.3, 0] }) },
  mover: { geo: (k) => k.poly('ico', 1.4, { c: 0x22262e, m: M.gloss, p: [0, 1.2, 0], flat: true }) },
  roller: { geo: (k) => k.ball(1.6, { c: 0x22262e, m: M.gloss, p: [0, 1.6, 0] }) },
  slam: { geo: (k) => k.rbox(3.2, 3, 3.2, 0.3, { c: 0x22262e, m: M.gloss, p: [0, 1.5, 0] }) },
  mote: {
    geo: (k) => k.poly('octa', 0.34, { m: M.glow(2.4), flat: true }),
    vert: 'p.xz=rot(uTime*3.+b.y*6.)*p.xz;p.y+=.15*sin(uTime*4.+a.x*.3);',
    frag: 'o.alb=uAcc;o.emi=(uAcc*1.15+.06)*(1.+.4*uBeat.x)+.5*pow(max(dot(o.n,o.v),0.),6.);',
  },
  shard: {
    geo: (k) => {
      k.poly('octa', 0.8, { s: [0.62, 1.5, 0.62], m: M.oil, flat: true });
      k.torus(1.25, 0.05, { r: [Math.PI / 2, 0, 0], m: M.glow(3) });
    },
    vert: 'float t=uTime*2.2;if(aMat.z<1.)p.xz=rot(t)*p.xz;else p.yz=rot(t*.7)*p.yz;p.y+=1.1+.25*sin(uTime*3.);',
    frag: 'if(vM.z<1.){vec3 f=pal(o.l.y*.5+uTime*.4+dot(o.n,o.v));o.alb=f;o.emi=f*(1.2+1.6*pow(1.-sat(dot(o.n,o.v)),2.));}else o.emi=vec3(2.6);',
  },
  ring: {
    geo: (k) => {
      k.torus(2.6, 0.16, { m: M.glow(2), p: [0, 1.2, 0] }, 8, 48);
      k.torus(2.95, 0.05, { m: M.glow(1), p: [0, 1.2, 0] }, 6, 48);
    },
    vert: 'p.y-=1.2;p.xy=rot(uTime*1.5+b.y*6.)*p.xy;p.y+=1.2;',
    frag: 'float a=atan(o.l.y-1.2,o.l.x);o.alb=uAcc;o.emi=mix(uAcc,vec3(1.),.25)*(1.2+1.6*step(.5,fract(a*1.273+uTime*.6)));',
  },
  pad: {
    geo: (k) => k.slab(3.6, 0.1, 6, 1, 1, 6, { p: [0, 0.07, 0] }),
    frag: `${chevrons}o.alb=vec3(.02);o.emi=(uAcc*2.2+.2)*smoothstep(.45,.55,v)*step(.5,o.n.y);`,
  },
  ramp: {
    geo: (k) => k.ext([[-3, 0], [3, 1.5], [3, 1.35], [2.6, 0]], 5.6, 0.04, { r: [0, Math.PI / 2, 0], c: 0x15171d, m: M.gloss }),
    frag: `${chevrons}o.emi=(uAcc*2.4+.15)*smoothstep(.45,.55,v)*smoothstep(.3,.7,o.n.y)*step(abs(o.l.x),2.5);`,
  },
  bounce: {
    geo: (k) => {
      k.torus(1.9, 0.26, { r: [Math.PI / 2, 0, 0], p: [0, 0.5, 0], c: 0x181a20, m: M.gloss });
      k.disc(1.75, { r: [-Math.PI / 2, 0, 0], p: [0, 0.5, 0], m: M.glow(1) }, 32);
    },
    frag: 'if(vM.z>.5){float d=length(o.l.xz);o.alb=uAcc;o.emi=uAcc*(1.+1.8*step(.5,fract(d*1.1-uTime*1.6)));}',
  },
  // The one thing every dream has in common: a window with the light on.
  memory: {
    geo: (k) => {
      const f = { c: 0xf2e6cf, m: M.gloss };
      const dark = { c: 0x8a1c18, m: M.gloss };
      // Everything is cut along one grid, 0.41 wide and split at `PLANKS.split`, because that is how it comes apart in the shader.
      const G = PLANKS.wide;
      for (const s of [-1, 1]) for (const [y, h] of [[0.93, 1.88], [2.67, 1.48]] as const) k.rbox(0.24, h, 0.34, 0.05, { ...f, p: [s * 1.2, y, 0] });
      for (let i = -3; i <= 3; i++) k.rbox(G - 0.008, 0.26, 0.4, 0.03, { ...f, p: [i * G, 3.46, 0] });
      k.rbox(2.9, 0.12, 0.8, 0.05, { ...f, p: [0, 0.06, 0.12] });
      for (let i = -2; i <= 2; i++) for (const [y, h] of Math.abs(i) === 2 ? [[1.0, 1.76], [2.6, 1.34]] : [[0.99, 1.74], [3.12, 0.3]]) k.rbox(G - 0.014, h as number, 0.14, 0.03, { p: [i * G, y as number, 0], c: 0xc42a22, m: M.gloss }, 2);
      for (const y of [1.98, 2.93]) for (let i = -1; i <= 1; i++) k.rbox(G - 0.008, 0.1, 0.2, 0.03, { ...dark, p: [i * G, y, 0] }, 2);
      k.rbox(0.09, 0.92, 0.18, 0.03, { ...dark, p: [0, 2.46, 0] }, 2);
      k.plane(1.2, 1.0, { p: [0, 2.45, 0.01], m: M.glow(1) });
      k.ball(0.09, { p: [0.82, 1.5, 0.16], c: 0xffd76a, m: M.gold }, 14, 10);
      k.rbox(0.34, 0.09, 0.05, 0.02, { p: [0, 1.3, 0.09], c: 0xffd76a, m: M.gold }, 2);
      k.cyl(0.16, 1.5, 60, { p: [0, 31, 0], m: M.glow(0.5) }, 14, 1, true);
    },
    double: true,
    vert: `if(position.y<4.){p*=${PLANKS.size};p.xz=rot(sin(uTime*.9)*.14)*p.xz;}else p.xz*=1.7;`,
    frag: `o.fog=.12;if(vM.z>.7){vec2 q=(o.l.xy-vec2(0.,2.45))*2.1;float cu=smoothstep(.75,1.2,abs(q.x)+.07*sin(q.y*9.));vec3 warm=mix(vec3(2.4,1.35,.42),vec3(1.5,.42,.16),cu);
      // Somebody is sitting inside, reading aloud
      float hd=smoothstep(.02,.0,length((q-vec2(.42,-.28))*vec2(1.,.9))-.27);float bd=smoothstep(.03,.0,length((q-vec2(.5,-1.25))*vec2(1.,.75))-.55);warm=mix(warm,vec3(.16,.05,.03),max(hd,bd)*.85);o.alb=vec3(0.);o.emi=warm*(1.05+.12*sin(uTime*7.)*(1.-uCalm));}
      else if(vM.z>.3){float h=sat((o.l.y-4.)/52.);if(fract(gl_FragCoord.x*.5+gl_FragCoord.y*.25)>(1.-h)*.62)discard;o.alb=vec3(0.);o.emi=vec3(1.9,1.0,.28)*(1.-h);}
      else{o.emi=o.alb*.26;float gap=smoothstep(.045,.0,abs(abs(o.l.x)-1.05))*step(abs(o.l.y-1.7),1.62)*step(o.sd.y,0.);o.emi+=vec3(2.2,1.1,.34)*gap;if(o.sd.y>=0.)o.emi+=o.alb*.5*(1.-sat(o.sd.y*3.));}`,
  },
  door: {
    geo: (k) => {
      k.box(0.35, 4.8, 0.4, { p: [-1.75, 2.4, 0], c: 0xf4efe4, m: M.satin });
      k.box(0.35, 4.8, 0.4, { p: [1.75, 2.4, 0], c: 0xf4efe4, m: M.satin });
      k.box(3.9, 0.4, 0.5, { p: [0, 4.9, 0], c: 0xf4efe4, m: M.satin });
      k.plane(3.2, 4.7, { p: [0, 2.4, 0], m: M.glow(1) }, 1, 1);
      k.at([-1.6, 2.4, 0], [0, 1.9, 0], 1, (q) => {
        q.rbox(3.1, 4.6, 0.12, 0.05, { p: [1.55, 0, 0], c: 0xd4342c, m: M.gloss });
        q.ball(0.13, { p: [2.8, 0, 0.12], c: 0xffd76a, m: M.gold });
      });
    },
    frag: `if(vM.z>.5){vec2 q=(o.l.xy-vec2(0.,2.4))*vec2(1.,.7);float r=length(q);float a=atan(q.y,q.x);
      float s=fbm(vec2(a*1.6+uTime*.7+4./(r+.4),r*2.-uTime*2.2));o.alb=vec3(0.);o.emi=pal(s+uTime*.15)*(1.+3.*smoothstep(.45,.8,s))+vec3(1.6)*exp(-r*2.4);}
      else o.emi+=o.alb*.25;`,
  },
};

export const clampAbs = (v: number, m: number): number => clamp(v, -m, m);
