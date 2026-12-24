import * as THREE from 'three';
import type { World } from './world';

/** What a smooth road knows about the things on it. One set for all worlds, because only one of them is on screen. */
export const MIRROR_UNIFORMS = {
  uMirror: { value: null } as THREE.IUniform<THREE.Texture | null>,
  /** 1 / size of the picture, strength, sharpest to softest copy. */
  uMirrorP: { value: new THREE.Vector4(1, 1, 0, 5) },
};

const P = new THREE.Vector3();
const N = new THREE.Vector3();
const C = new THREE.Vector3();
const Q = new THREE.Quaternion();
const FLIPPED = new THREE.Matrix4().makeScale(-1, 1, 1);

/**
 * The road as a mirror. Everything that stands on it is drawn once more, upside down under the road, into a small picture of its own, and
 * the road looks that picture up where it is being drawn itself. Because every shape is bent along the road by its shader, the image bends
 * with it, over hills and through loops. The shading stays that of the thing above: only the eye is moved below the road for it.
 */
export class Mirror {
  private target: THREE.WebGLRenderTarget;
  private scene = new THREE.Scene();

  /** `share` is the size of the picture, as a share of the real one. */
  constructor(private share: number) {
    this.target = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter });
    this.scene.matrixWorldAutoUpdate = false;
  }

  setSize(w: number, h: number): void {
    this.target.setSize(Math.max(1, Math.round(w * this.share)), Math.max(1, Math.round(h * this.share)));
    MIRROR_UNIFORMS.uMirrorP.value.set(1 / w, 1 / h, 0, 5);
  }

  draw(r: THREE.WebGLRenderer, w: World, camera: THREE.Camera): void {
    const u = MIRROR_UNIFORMS;
    const strength = (w.def.road.mirror ?? 1) * (w.u['uCalm']!.value > 0 ? 0.5 : 1);
    u.uMirrorP.value.z = strength;
    if (strength <= 0 || w.mirrored.length === 0) return;
    const list: THREE.Object3D[] = this.scene.children;
    list.length = 0;
    for (const { mesh, twin } of w.mirrored) {
      if (!mesh.visible) continue;
      // Upside down, front is back. Only the car stands where its matrix says; everybody else finds the way alone.
      twin.matrixWorld.copy(mesh === w.car ? mesh.matrix : FLIPPED);
      list.push(twin);
    }
    // The plane of the road under the car, for the car, and the eye on the other side of it.
    const v = w.view;
    w.at(v.x, v.y - v.height, v.s, P, Q);
    N.set(0, 1, 0).applyQuaternion(Q);
    const d = -N.dot(P);
    (w.u['uGlass']!.value as THREE.Matrix4).set(
      1 - 2 * N.x * N.x, -2 * N.x * N.y, -2 * N.x * N.z, -2 * d * N.x,
      -2 * N.x * N.y, 1 - 2 * N.y * N.y, -2 * N.y * N.z, -2 * d * N.y,
      -2 * N.x * N.z, -2 * N.y * N.z, 1 - 2 * N.z * N.z, -2 * d * N.z,
      0, 0, 0, 1,
    );
    const eye = w.u['uCam']!.value as THREE.Vector3;
    C.copy(eye);
    eye.addScaledVector(N, -2 * (eye.dot(N) + d));
    const flip = w.u['uFlip'] as THREE.IUniform<number>;
    flip.value = -1;
    u.uMirror.value = null;
    const old = r.getRenderTarget();
    const alpha = r.getClearAlpha();
    r.setRenderTarget(this.target);
    r.setClearAlpha(0);
    r.clear(true, true, false);
    r.render(this.scene, camera);
    r.setClearAlpha(alpha);
    r.setRenderTarget(old);
    list.length = 0;
    flip.value = 1;
    eye.copy(C);
    u.uMirror.value = this.target.texture;
  }

  dispose(): void {
    MIRROR_UNIFORMS.uMirror.value = null;
    MIRROR_UNIFORMS.uMirrorP.value.z = 0;
    this.target.dispose();
  }
}
