import * as THREE from 'three';
import type { Rng } from '../core/rng';
import type { Hex } from '../flips/types';
import { rawMaterial, vertexHead, commonHead } from './materials';
import { colorOf, fakePosition, instanced, type World } from './world';

const BURST = 768;
const TRAIL = 36;
const TRAIL_STEP = 1.5;

/** Sparks, shock rings, speed lines and light trails. One of each per world. */
export class Fx {
  private p = new Float32Array(BURST * 4);
  private v = new Float32Array(BURST * 4);
  private c = new Float32Array(BURST * 4);
  private attrs: THREE.InstancedBufferAttribute[] = [];
  private head = 0;
  private dirty = false;
  private trail = Array.from({ length: TRAIL }, () => new THREE.Vector4(0, -50, 0, 0));
  private trailAt = -1e9;
  private rng: Rng;

  constructor(private w: World) {
    this.p.fill(-1e6);
    this.rng = w.rng.fork('fx');
  }

  build(): void {
    const w = this.w;
    w.job('fx bursts', () => {
      const geo = instanced(new THREE.PlaneGeometry(1, 1), BURST);
      for (const [name, data] of [['iP', this.p], ['iV', this.v], ['iC', this.c]] as const) {
        const a = new THREE.InstancedBufferAttribute(data, 4);
        a.setUsage(THREE.DynamicDrawUsage);
        geo.setAttribute(name, a);
        this.attrs.push(a);
      }
      const mat = rawMaterial(
        { ...w.mat, blend: 'add' },
        `${vertexHead(w.mat)}attribute vec4 iP;attribute vec4 iV;attribute vec4 iC;varying vec2 vQ;varying vec4 vK;
vec3 sim(float a){vec3 q=vec3(iP.x,iP.y,iP.z)+iV.xyz*a*(1.-.25*a/iV.w);q.y-=iC.w>0.?11.*a*a:0.;q.y=max(q.y,.06);return q;}
void main(){
  float a=uTime-iP.w,t=a/iV.w;
  vQ=position.xy*2.;vK=vec4(iC.rgb,1.-t);
  if(t<0.||t>1.){gl_Position=vec4(2.,2.,2.,1.);return;}
  if(iC.w<0.){ // flat shock ring
    float R=-iC.w*(1.-pow(1.-t,3.));
    vec3 r=vec3(iP.x+position.x*2.*R,iP.y+.1,iP.z+position.y*2.*R);
    vK.a=-(1.-t);
    gl_Position=projectionMatrix*viewMatrix*vec4(bend(r),1.);
    return;
  }
  vec4 A=viewMatrix*vec4(bend(sim(a)),1.),B=viewMatrix*vec4(bend(sim(max(a-.035,0.))),1.);
  vec2 d=A.xy-B.xy;float l=length(d);d=l>1e-4?d/l:vec2(0.,1.);
  float size=iC.w*(1.-t*t);
  A.xy+=d*position.y*(size+l)+vec2(-d.y,d.x)*position.x*size;
  vK.rgb*=smoothstep(.8,4.5,-A.z);
  gl_Position=projectionMatrix*A;
}`,
        `${commonHead(w.mat)}varying vec2 vQ;varying vec4 vK;
void main(){float r=length(vQ);
  if(vK.a<0.){float f=smoothstep(.12,.0,abs(r-.88));gl_FragColor=vec4(vK.rgb*f*-vK.a*1.4,0.);return;}
  float f=exp(-r*r*3.5)-.03;gl_FragColor=vec4(vK.rgb*max(f,0.)*(.4+vK.a*1.6),0.);}`,
      );
      w.addMesh(geo, mat, 50);
    });

    w.job('fx lines', () => {
      const n = Math.round(150 * Math.max(0.6, w.quality.density));
      const geo = instanced(new THREE.PlaneGeometry(1, 1), n);
      const a = new Float32Array(n * 4);
      const r = w.rng.fork('lines');
      const hw = w.def.road.halfWidth;
      const tube = w.def.road.edge === 'wrap';
      for (let i = 0; i < n; i++) {
        const side = r.sign();
        a.set([r.next() * 260, tube ? r.range(-hw, hw) : side * r.range(hw * 0.75, hw * 3.2), r.range(0.3, tube ? 5 : 11), r.next()], i * 4);
      }
      geo.setAttribute('iA', new THREE.InstancedBufferAttribute(a, 4));
      const mat = rawMaterial(
        { ...w.mat, blend: 'add' },
        `${vertexHead(w.mat)}attribute vec4 iA;varying vec2 vQ;varying float vK;
void main(){
  float s=iA.x+(floor((uCar.z-12.-iA.x)/260.)+1.)*260.;
  float k=sat((uDrive.x-48.)/64.)+uDrive.y*.45;
  float len=(2.+uDrive.x*.12)*(.5+iA.w);
  vec3 r=vec3(iA.y,iA.z+uCar.y*.6,s+position.y*len);
  vec4 v=viewMatrix*vec4(bend(r),1.);
  v.x+=position.x*(.018-v.z*.0009);
  vQ=position.xy*2.;vK=k*k*(1.-smoothstep(120.,240.,s-uCar.z))*(.3+.7*iA.w);
  gl_Position=projectionMatrix*v;
}`,
        `${commonHead(w.mat)}varying vec2 vQ;varying float vK;
void main(){float f=max(1.-vQ.y*vQ.y,0.)*max(1.-abs(vQ.x),0.);gl_FragColor=vec4(mix(uAcc,vec3(1.),.5)*f*vK*.75,0.);}`,
      );
      w.addMesh(geo, mat, 45);
    });

    w.job('fx trails', () => {
      const geo = new THREE.BufferGeometry();
      const a: number[] = [];
      const idx: number[] = [];
      for (const side of [-1, 1]) {
        const base = a.length / 3;
        for (let i = 0; i < TRAIL; i++) a.push(i, side, -1, i, side, 1);
        for (let i = 0; i < TRAIL - 1; i++) {
          const q = base + i * 2;
          idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2);
        }
      }
      geo.setAttribute('aT', new THREE.Float32BufferAttribute(a, 3));
      geo.setIndex(idx);
      fakePosition(geo, a.length / 3);
      const mat = rawMaterial(
        { ...w.mat, blend: 'add' },
        `${vertexHead(w.mat)}attribute vec3 aT;uniform vec4 uTrail[${TRAIL}];varying vec2 vQ;varying float vK;
void main(){
  vec4 h=uTrail[int(aT.x+.5)];float t=aT.x/${TRAIL - 1}.;
  float wide=(.05+.06*uDrive.y)*(1.-t);
  vec3 r=vec3(h.x+aT.y*.62+aT.z*wide,h.y+.55,h.z);
  vQ=vec2(aT.z,t);vK=h.w;
  vec4 v=viewMatrix*vec4(bend(r),1.);vK*=smoothstep(1.5,7.,-v.z);
  gl_Position=projectionMatrix*v;
}`,
        `${commonHead(w.mat)}varying vec2 vQ;varying float vK;
void main(){float f=max(1.-vQ.y,0.)*max(1.-vQ.x*vQ.x,0.);gl_FragColor=vec4(mix(vec3(1.,.08,.12),uAcc,uDrive.y)*f*vK*(.9+.7*uDrive.y),0.);}`,
        { uTrail: { value: this.trail } },
      );
      w.addMesh(geo, mat, 44);
    });
  }

  /** Emits `n` sparks in road space. */
  burst(n: number, x: number, y: number, s: number, o: { color: Hex; speed: number; up?: number; along?: number; life?: number; size?: number; power?: number; spread?: number }): void {
    const now = this.w.u['uTime']!.value as number;
    const c = colorOf(o.color, o.power ?? 3);
    const life = o.life ?? 0.6;
    const sp = o.spread ?? 0.3;
    for (let k = 0; k < n; k++) {
      const i = this.head * 4;
      this.head = (this.head + 1) % BURST;
      const a = this.rng.next() * 6.283;
      const z = this.rng.next() * 2 - 1;
      const q = Math.sqrt(1 - z * z) * o.speed * (0.35 + 0.65 * this.rng.next());
      this.p[i] = x + (this.rng.next() - 0.5) * sp;
      this.p[i + 1] = y + this.rng.next() * sp;
      this.p[i + 2] = s + (this.rng.next() - 0.5) * sp;
      this.p[i + 3] = now;
      this.v[i] = Math.cos(a) * q;
      this.v[i + 1] = Math.abs(z) * o.speed * 0.7 + (o.up ?? 0);
      this.v[i + 2] = Math.sin(a) * q + (o.along ?? 0);
      this.v[i + 3] = life * (0.5 + this.rng.next() * 0.7);
      this.c[i] = c.x;
      this.c[i + 1] = c.y;
      this.c[i + 2] = c.z;
      this.c[i + 3] = (o.size ?? 0.14) * (0.5 + this.rng.next());
    }
    this.dirty = true;
  }

  ring(x: number, y: number, s: number, radius: number, color: Hex, life = 0.5, power = 2): void {
    const i = this.head * 4;
    this.head = (this.head + 1) % BURST;
    const c = colorOf(color, power);
    this.p.set([x, y, s, this.w.u['uTime']!.value as number], i);
    this.v.set([0, 0, 0, life], i);
    this.c.set([c.x, c.y, c.z, -radius], i);
    this.dirty = true;
  }

  update(x: number, y: number, s: number, glow: number): void {
    if (this.dirty) {
      this.dirty = false;
      for (const a of this.attrs) a.needsUpdate = true;
    }
    if (s < this.trailAt - 5 || s > this.trailAt + 60) {
      this.trailAt = s;
      for (const t of this.trail) t.set(x, y, s, 0);
    }
    while (s - this.trailAt > TRAIL_STEP) {
      this.trailAt += TRAIL_STEP;
      const last = this.trail.pop() as THREE.Vector4;
      last.set(x, y, this.trailAt, glow);
      this.trail.splice(1, 0, last);
    }
    (this.trail[0] as THREE.Vector4).set(x, y, s - 1.7, glow);
  }

  clear(): void {
    for (let i = 3; i < this.p.length; i += 4) this.p[i] = -1e6;
    this.dirty = true;
    this.trailAt = -1e9;
  }
}
