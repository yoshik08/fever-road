import * as THREE from 'three';
import type { Rng } from '../core/rng';
import type { Hex } from '../flips/types';
import { rawMaterial, vertexHead, commonHead } from './materials';
import { fakePosition, instanced, type World } from './world';

const BURST = 768;
/** Numbers per spark: place and birth, speed and life, colour and size, and four to make a matrix of it. */
const PER = 16;
const TRAIL = 36;
const TRAIL_STEP = 1.5;
const INK = new THREE.Color();

/** Sparks, shock rings, speed lines and light trails. One of each per world. */
export class Fx {
  private sparks = new THREE.InstancedBufferAttribute(new Float32Array(BURST * PER), PER).setUsage(THREE.DynamicDrawUsage) as THREE.InstancedBufferAttribute;
  private burning: THREE.Mesh | null = null;
  private streaks: THREE.Mesh | null = null;
  /** Next free place, and how many have been taken since the last spark went out. */
  private head = 0;
  private lit = 0;
  /** When the last one goes out. */
  private until = -1e9;
  /** x, y, s and strength, newest first. */
  private trail = new Float32Array(TRAIL * 4);
  private trailAt = -1e9;
  private rng: Rng;

  constructor(private w: World) {
    this.rng = w.rng.fork('fx');
  }

  build(): void {
    const w = this.w;
    w.job('fx bursts', () => {
      const geo = instanced(new THREE.PlaneGeometry(1, 1), BURST);
      geo.setAttribute('iS', this.sparks);
      const mat = rawMaterial(
        { ...w.mat, blend: 'add' },
        `${vertexHead(w.mat)}attribute mat4 iS;varying vec2 vQ;varying vec4 vK;
#define iP iS[0]
#define iV iS[1]
#define iC iS[2]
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
      this.burning = w.addMesh(geo, mat, 50);
      this.burning.visible = false;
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
      this.streaks = w.addMesh(geo, mat, 45);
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
    const k = o.power ?? 3;
    const life = o.life ?? 0.6;
    const sp = o.spread ?? 0.3;
    const r = this.rng;
    INK.set(o.color);
    for (let j = 0; j < n; j++) {
      const a = r.next() * 6.283;
      const z = r.next() * 2 - 1;
      const q = Math.sqrt(1 - z * z) * o.speed * (0.35 + 0.65 * r.next());
      const px = x + (r.next() - 0.5) * sp;
      const py = y + r.next() * sp;
      const ps = s + (r.next() - 0.5) * sp;
      const last = life * (0.5 + r.next() * 0.7);
      this.spark(px, py, ps, Math.cos(a) * q, Math.abs(z) * o.speed * 0.7 + (o.up ?? 0), Math.sin(a) * q + (o.along ?? 0), last, k, (o.size ?? 0.14) * (0.5 + r.next()));
    }
  }

  ring(x: number, y: number, s: number, radius: number, color: Hex, life = 0.5, power = 2): void {
    INK.set(color);
    this.spark(x, y, s, 0, 0, 0, life, power, -radius);
  }

  /** One more, in the colour of `INK`. Only what is new goes to the card. */
  private spark(x: number, y: number, s: number, vx: number, vy: number, vs: number, life: number, power: number, size: number): void {
    const now = this.w.u['uTime']!.value as number;
    const i = this.head * PER;
    const d = this.sparks.array as Float32Array;
    d[i] = x;
    d[i + 1] = y;
    d[i + 2] = s;
    d[i + 3] = now;
    d[i + 4] = vx;
    d[i + 5] = vy;
    d[i + 6] = vs;
    d[i + 7] = life;
    d[i + 8] = INK.r * power;
    d[i + 9] = INK.g * power;
    d[i + 10] = INK.b * power;
    d[i + 11] = size;
    this.head = (this.head + 1) % BURST;
    this.lit = Math.min(BURST, this.lit + 1);
    this.until = Math.max(this.until, now + life);
    this.fresh++;
  }
  private fresh = 0;

  update(x: number, y: number, s: number, glow: number): void {
    const { view, u } = this.w;
    if (this.fresh > 0) {
      const n = Math.min(this.fresh, BURST);
      const from = (this.head - n + BURST) % BURST;
      this.sparks.addUpdateRange(from * PER, Math.min(n, BURST - from) * PER);
      if (from + n > BURST) this.sparks.addUpdateRange(0, (from + n - BURST) * PER);
      this.sparks.needsUpdate = true;
      this.fresh = 0;
    }
    if (this.burning) {
      this.burning.visible = (u['uTime']!.value as number) <= this.until;
      if (!this.burning.visible) this.head = this.lit = 0;
      (this.burning.geometry as THREE.InstancedBufferGeometry).instanceCount = this.lit;
    }
    // The same sum as in its shader. Below this nobody sees anything.
    if (this.streaks) this.streaks.visible = (view.speed - 48) / 64 + view.boost * 0.45 > 0.02;
    const t = this.trail;
    if (s < this.trailAt - 5 || s > this.trailAt + 60) {
      this.trailAt = s;
      for (let i = 0; i < TRAIL; i++) this.mark(i, x, y, s, 0);
    }
    while (s - this.trailAt > TRAIL_STEP) {
      this.trailAt += TRAIL_STEP;
      t.copyWithin(8, 4, t.length - 4);
      this.mark(1, x, y, this.trailAt, glow);
    }
    this.mark(0, x, y, s - 1.7, glow);
  }

  private mark(i: number, x: number, y: number, s: number, glow: number): void {
    const t = this.trail;
    t[i * 4] = x;
    t[i * 4 + 1] = y;
    t[i * 4 + 2] = s;
    t[i * 4 + 3] = glow;
  }

  clear(): void {
    this.until = this.trailAt = -1e9;
    this.head = this.lit = this.fresh = 0;
  }
}
