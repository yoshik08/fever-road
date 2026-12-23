import * as THREE from 'three';
import { BONES } from './materials';

/** Name, parent and resting place of every joint, parents first. All in the space the puppet was modelled in. */
export type Skeleton = readonly (readonly [name: string, parent: string | null, x: number, y: number, z: number])[];

interface Bone {
  parent: number;
  rest: THREE.Vector3;
  rot: THREE.Euler;
  off: THREE.Vector3;
  size: THREE.Vector3;
}

const Q = new THREE.Quaternion();
const V = new THREE.Vector3();
const A = new THREE.Matrix4();
const B = new THREE.Matrix4();

/** Index of a bone, for `Part.bone`. */
export const boneIndex = (s: Skeleton, name: string): number => {
  const i = s.findIndex((b) => b[0] === name);
  if (i < 0) throw new Error(`no bone ${name}`);
  return i;
};

/** A doll on strings: one mesh, a few joints, posed from scratch every frame so that any moment of a film can be shown on its own. */
export class Puppet {
  readonly uniform: THREE.IUniform<Float32Array> = { value: new Float32Array(BONES * 16) };
  mesh: THREE.Mesh | null = null;
  readonly root = new THREE.Matrix4();
  private bones: Bone[];
  private index = new Map<string, number>();
  private world: THREE.Matrix4[];

  constructor(readonly skeleton: Skeleton) {
    if (skeleton.length > BONES) throw new Error(`too many bones: ${skeleton.length}`);
    skeleton.forEach((b, i) => this.index.set(b[0], i));
    this.bones = skeleton.map(([, parent, x, y, z]) => ({
      parent: parent === null ? -1 : (this.index.get(parent) as number), rest: new THREE.Vector3(x, y, z), rot: new THREE.Euler(0, 0, 0, 'YXZ'), off: new THREE.Vector3(), size: new THREE.Vector3(1, 1, 1),
    }));
    this.world = skeleton.map(() => new THREE.Matrix4());
    for (let i = 0; i < BONES; i++) this.uniform.value.set(A.identity().elements, i * 16);
  }

  /** Back to the resting pose. */
  rest(): this {
    for (const b of this.bones) {
      b.rot.set(0, 0, 0);
      b.off.set(0, 0, 0);
      b.size.set(1, 1, 1);
    }
    return this;
  }

  private bone(name: string): Bone {
    return this.bones[this.index.get(name) ?? 0] as Bone;
  }

  /** Pitch, yaw, roll in radians. */
  turn(name: string, x: number, y = 0, z = 0): this {
    this.bone(name).rot.set(x, y, z);
    return this;
  }

  move(name: string, x: number, y: number, z: number): this {
    this.bone(name).off.set(x, y, z);
    return this;
  }

  size(name: string, x: number, y = x, z = x): this {
    this.bone(name).size.set(x, y, z);
    return this;
  }

  stand(x: number, y: number, z: number, yaw = 0, pitch = 0, roll = 0, scale = 1): this {
    Q.setFromEuler(E.set(pitch, yaw, roll));
    this.root.compose(V.set(x, y, z), Q, S.set(scale, scale, scale));
    return this;
  }

  /** Where a joint, or a point relative to it, is in the world. Call after `pose`. */
  at(name: string, x = 0, y = 0, z = 0, out = new THREE.Vector3()): THREE.Vector3 {
    const i = this.index.get(name) ?? 0;
    const b = this.bones[i] as Bone;
    return out.set(b.rest.x + x, b.rest.y + y, b.rest.z + z).applyMatrix4(this.world[i] as THREE.Matrix4).applyMatrix4(this.root);
  }

  /** Applies everything set since `rest`. */
  pose(): this {
    for (let i = 0; i < this.bones.length; i++) {
      const b = this.bones[i] as Bone;
      A.compose(V.copy(b.rest).add(b.off), Q.setFromEuler(b.rot), b.size);
      A.multiply(B.makeTranslation(-b.rest.x, -b.rest.y, -b.rest.z));
      const m = this.world[i] as THREE.Matrix4;
      if (b.parent < 0) m.copy(A);
      else m.multiplyMatrices(this.world[b.parent] as THREE.Matrix4, A);
      this.uniform.value.set(m.elements, i * 16);
    }
    if (this.mesh) {
      this.mesh.matrix.copy(this.root);
      this.mesh.matrixWorldNeedsUpdate = true;
    }
    return this;
  }
}

const E = new THREE.Euler(0, 0, 0, 'YXZ');
const S = new THREE.Vector3();
