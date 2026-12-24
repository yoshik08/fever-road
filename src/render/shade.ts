import * as THREE from 'three';
import type { World } from './world';

/** Metres of road in shadow: from a little behind the car to here in front of it. */
const REACH = 60;
const AHEAD = 44;
/** Things this far towards the sun still throw their shadow into the picture. */
const DEEP = 140;

/** What every lit shader knows about the shadows. One set for all worlds, because only one of them is on screen. */
export const SHADE_UNIFORMS = {
  uShade: { value: null } as THREE.IUniform<THREE.DepthTexture | null>,
  uShadeM: { value: new THREE.Matrix4() },
  /** Points across, 1 / points across, strength, metres per point. */
  uShadeP: { value: new THREE.Vector4(1, 1, 0, 0.05) },
};

/** Things that throw a shadow, each with a twin that is drawn from where the sun stands. */
export interface Caster {
  mesh: THREE.Mesh;
  twin: THREE.Mesh;
}

/**
 * The same shape and the same shaders, so the graphics driver has nothing new to translate, only without colours. Every world bends its
 * things in the vertex shader; that way their shadows bend with them, and whatever a shader cuts out of a leaf is missing in its shadow too.
 */
export function caster(mesh: THREE.Mesh): Caster {
  const m = mesh.material as THREE.ShaderMaterial;
  const d = new THREE.ShaderMaterial({ vertexShader: m.vertexShader, fragmentShader: m.fragmentShader, defines: m.defines, side: m.side, toneMapped: false });
  d.uniforms = m.uniforms;
  d.colorWrite = false;
  const twin = new THREE.Mesh(mesh.geometry, d);
  twin.frustumCulled = false;
  twin.matrixAutoUpdate = twin.matrixWorldAutoUpdate = false;
  return { mesh, twin };
}

const depth = (size: number): THREE.DepthTexture => {
  const t = new THREE.DepthTexture(size, size, THREE.UnsignedIntType);
  t.compareFunction = THREE.LessEqualCompare;
  t.minFilter = t.magFilter = THREE.LinearFilter;
  // Without this three.js hands over a picture without a depth, and the driver silently refuses to draw anything.
  t.needsUpdate = true;
  return t;
};

const L = new THREE.Vector3();
const X = new THREE.Vector3();
const Y = new THREE.Vector3();
const C = new THREE.Vector3();
const P = new THREE.Vector3();
const Q = new THREE.Quaternion();
const UP = new THREE.Vector3();
const SKYWARD = new THREE.Vector3(0, 1, 0);
const TO_UV = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);

/** Real shadows of whatever stands on or beside the road, thrown by the light every dream has anyway. */
export class Shade {
  private target: THREE.WebGLRenderTarget;
  private map: THREE.DepthTexture;
  /** Nobody may read the picture that is being drawn, not even a shader that does not look. */
  private blank = depth(1);
  private cam = new THREE.OrthographicCamera();
  private scene = new THREE.Scene();

  constructor(private size: number) {
    this.map = depth(size);
    this.target = new THREE.WebGLRenderTarget(size, size, { depthTexture: this.map, format: THREE.RedFormat });
    this.scene.matrixWorldAutoUpdate = false;
    this.cam.matrixAutoUpdate = false;
    SHADE_UNIFORMS.uShade.value = this.blank;
  }

  /** Before the picture itself. A dream without a sun, a film and the bedroom go without. */
  draw(r: THREE.WebGLRenderer, w: World): void {
    const u = SHADE_UNIFORMS;
    // Calm mode: what passes overhead at speed must not flicker on the road.
    const strength = (w.def.palette.shade ?? 0.85) * (w.u['uCalm']!.value > 0 ? 0.55 : 1);
    const list = w.casters.filter((c) => c.mesh.visible);
    if (strength <= 0 || list.length === 0) {
      u.uShadeP.value.z = 0;
      return;
    }
    const v = w.view;
    w.at(0, 0, v.s + AHEAD, C);
    w.at(v.x, v.y, v.s, P, Q);
    L.copy(w.u['uSunDir']!.value as THREE.Vector3);
    UP.copy(SKYWARD).applyQuaternion(Q);
    if (UP.y > 0.6) {
      // A sun on the horizon throws shadows without an end. This one never sinks quite so far.
      UP.copy(SKYWARD);
      L.y = Math.max(L.y, Math.hypot(L.x, L.z) * 0.2);
    } else {
      // In rings, loops and drops the road turns over while the sun stays where it is. There the shadows come along with the road.
      const up = L.dot(UP);
      L.addScaledVector(UP, Math.max(up, 0.35) - up);
    }
    L.normalize();
    X.copy(UP).cross(L);
    if (X.lengthSq() < 1e-4) X.set(1, 0, 0);
    X.normalize();
    Y.crossVectors(L, X);
    const high = L.dot(UP);
    const [hx, hy] = [REACH, REACH * Math.min(1, high * 1.05) + 16 * Math.sqrt(1 - Math.min(1, high * high))];
    // In loops and drops the road ahead may be far above or below. The car stays in the picture whatever happens.
    const [px, py] = [(2 * hx) / this.size, (2 * hy) / this.size];
    const near = (c: number, p: number, h: number): number => Math.min(p + h * 0.66, Math.max(p - h * 0.66, c));
    const o = w.path.origin;
    // The points of the map are nailed to the ground, not to the car. Otherwise every edge would crawl.
    const snap = (at: number, home: number, px_: number): number => Math.round((at + home) / px_) * px_ - home;
    const x = snap(near(C.dot(X), P.dot(X), hx), o.dot(X), px);
    const y = snap(near(C.dot(Y), P.dot(Y), hy), o.dot(Y), py);
    const z = P.dot(L);
    const c = this.cam;
    c.matrixWorld.makeBasis(X, Y, L).setPosition(C.set(0, 0, 0).addScaledVector(X, x).addScaledVector(Y, y).addScaledVector(L, z + DEEP));
    c.matrixWorldInverse.copy(c.matrixWorld).invert();
    if (c.right !== hx || c.top !== hy) {
      [c.left, c.right, c.top, c.bottom, c.near, c.far] = [-hx, hx, hy, -hy, 0, DEEP * 2];
      c.updateProjectionMatrix();
    }
    u.uShadeM.value.multiplyMatrices(TO_UV, c.projectionMatrix).multiply(c.matrixWorldInverse);
    u.uShadeP.value.set(this.size, 1 / this.size, strength, Math.max(px, py));
    const twins: THREE.Object3D[] = this.scene.children;
    twins.length = 0;
    for (const { mesh, twin } of list) {
      twin.matrixWorld.copy(mesh.matrix);
      twins.push(twin);
    }
    const old = r.getRenderTarget();
    u.uShade.value = this.blank;
    r.setRenderTarget(this.target);
    // The chain of picture effects has switched the automatic one off.
    r.clear(true, true, false);
    r.render(this.scene, c);
    r.setRenderTarget(old);
    twins.length = 0;
    u.uShade.value = this.map;
  }

  dispose(): void {
    SHADE_UNIFORMS.uShade.value = null;
    SHADE_UNIFORMS.uShadeP.value.z = 0;
    this.target.dispose();
    this.map.dispose();
    this.blank.dispose();
  }
}
