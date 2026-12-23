import * as THREE from 'three';
import { M, type Kit, type Mat } from './kit';
import { commonHead, rawMaterial, vertexHead } from './materials';
import { boneIndex, type Puppet, type Skeleton } from './puppet';
import type { World } from './world';

/**
 * The Lull: what keeps him asleep. A porcelain moon of a face, a veil of dark ribbon, two doll's hands and strings.
 * Everything here works on a film set and in a dream alike.
 */
export interface Lull {
  /** 0 asleep, 1 staring. */
  open: number;
  /** 0 closed lips, 1 a hole big enough for a car. */
  mouth: number;
  /** Cracks full of light, 0..1. */
  hurt: number;
  /** How much light the eyes throw. */
  glow: number;
  /** Where the veil is blown, in the space of the mask. */
  flow: THREE.Vector3;
  /** Gaze. */
  look: THREE.Vector2;
  /** Fades the whole thing into the dark, 1 is solid. */
  solid: number;
  hands: [Puppet, Puppet];
  place(x: number, y: number, z: number, scale: number, yaw?: number, pitch?: number, roll?: number): void;
  show(on: boolean): void;
  /** Hands are placed on their own: palm position, rotation, and how far the fingers are bent, 0..1. */
  hand(side: 0 | 1, x: number, y: number, z: number, scale: number, rot: readonly [number, number, number], curl: number, spread?: number): void;
}

const PORCELAIN: Mat = [0, 0.16, 0, 0.012];

function maskGeometry(): THREE.BufferGeometry {
  const g = new THREE.SphereGeometry(1, 88, 72);
  const p = g.getAttribute('position') as THREE.BufferAttribute;
  const sm = (a: number, b: number, v: number): number => {
    const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
    return t * t * (3 - 2 * t);
  };
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i);
    let y = p.getY(i);
    let z = p.getZ(i);
    const front = sm(0, 0.35, z);
    const ax = Math.abs(x);
    // Wide brow, narrow chin
    x *= 0.76 * (1 - 0.34 * sm(0.0, -1.0, y)) * (1 + 0.05 * sm(0.1, 0.6, y));
    z *= z > 0 ? 0.42 : 0.22;
    const X = Math.abs(x);
    const f = (cx: number, cy: number, sx: number, sy: number): number => Math.exp(-((X - cx) ** 2) / (sx * sx) - (y - cy) ** 2 / (sy * sy));
    z += front * (-0.10 * f(0.29, 0.1, 0.17, 0.13) + 0.05 * f(0.36, -0.13, 0.17, 0.13) + 0.035 * f(0.24, 0.31, 0.24, 0.07));
    // Nose: a ridge that starts between the brows and ends in a small tip
    const ridge = sm(0.32, 0.08, y) * sm(-0.24, -0.15, y);
    z += front * (0.075 * Math.exp(-(X * X) / 0.0042) * ridge * (0.55 + 0.75 * sm(0.18, -0.14, y)));
    z += front * (0.03 * f(0, -0.36, 0.13, 0.045) - 0.028 * f(0, -0.29, 0.05, 0.03) + 0.04 * f(0, -0.66, 0.12, 0.1) - 0.02 * f(0, -0.47, 0.14, 0.04));
    y *= 1.06;
    void ax;
    p.setXYZ(i, x, y, z);
  }
  g.computeVertexNormals();
  return g;
}

const FACE = /* glsl */ `
  o.irid=0.;vec3 l=o.l;vec2 q=l.xy;float front=smoothstep(.0,.08,l.z);float ax=abs(q.x);
  float pw=fbm(l*3.1);o.alb=mix(vec3(.80,.78,.88),vec3(.93,.90,.94),pw)*.86;o.rough=.17+.1*pw;
  // Hairline cracks, kintsugi in the wrong colour
  vec3 v1=voro(q*3.3+vec2(4.3,1.7)+.25*vec2(vn(q*7.),vn(q*7.+9.)));float cw=.010+.035*uLull.z;float cr=smoothstep(cw,cw*.25,v1.y)*smoothstep(.40+.5*(1.-uLull.z),.62+.5*(1.-uLull.z),vn(q*1.7+3.)+.35*uLull.z+.12*length(q));
  vec3 hot=mix(vec3(.30,.18,1.),vec3(.62,.86,1.),.5+.5*sin(uTime*2.+q.y*6.));
  o.alb*=1.-.75*cr;o.emi=hot*cr*(.35+5.*uLull.z)*front;
  // Rings of an old moon on the brow
  vec2 mo=q-vec2(0.,.60);float cres=smoothstep(.012,.0,max(length(mo)-.105,.088-length(mo-vec2(.0,.038))));o.alb=mix(o.alb,vec3(.07,.05,.16),cres*front);o.emi+=hot*cres*front*(.25+.5*uLull.x);
  // Eyes
  vec2 e=vec2(ax-.29,q.y-.10);e=rot(-.10)*e;float op=uLull.x;float w=.185;float k=sat(1.-(e.x*e.x)/(w*w));float ky=sqrt(k)*.6+k*.4;
  float up=mix(-.045,.108,op)*ky+mix(-.012,0.,op),lo=-(.045+.052*op)*ky+mix(-.012,0.,op);
  float line=abs(e.y-(-.05*ky-.004));float lash=0.;
  float in_=step(abs(e.x),w)*smoothstep(.0,.006,up-e.y)*smoothstep(.0,.006,e.y-lo)*smoothstep(.0,.06,op);
  vec2 g=(e-vec2(uGaze.x*.05*sign(q.x),uGaze.y*.04))*vec2(1.,1.);float r=length(g);float an=atan(g.y,g.x);
  float sw=.5+.5*sin(r*95.-uTime*7.+an*2.);float ir=smoothstep(.112,.100,r);float pu=smoothstep(.030,.024,length(g*vec2(1.5,.62)));
  vec3 iris=mix(vec3(.22,.10,1.),vec3(.55,.85,1.),sw*.8+.2*smoothstep(.09,.03,r));iris*=.55+1.1*smoothstep(.11,.02,r);
  vec3 ec=mix(vec3(.012,.006,.03),iris*2.4,ir);ec=mix(ec,vec3(2.6,2.9,3.4),smoothstep(.013,.0,abs(r-.103))*.55);ec=mix(ec,vec3(.0),pu);
  o.alb=mix(o.alb,vec3(.01),in_*front);o.emi=mix(o.emi,ec*uLull.w,in_*front);o.rough=mix(o.rough,.05,in_);
  // Painted lid line and lashes
  float rim=smoothstep(.017,.006,min(abs(e.y-up),mix(1.,abs(e.y-lo),op)))*step(abs(e.x),w*1.02);
  for(int i=0;i<7;i++){float t=(float(i)-3.)/3.;vec2 b=vec2(t*w*.92,mix(-.045*(1.-t*t)-.012,.108*(1.-t*t),op));vec2 dl=vec2(t*.055,mix(-.075,.07,op));vec2 pa=e-b;float hh=sat(dot(pa,dl)/dot(dl,dl));lash=max(lash,smoothstep(.0085*(1.-hh)+.002,.001,length(pa-dl*hh)));}
  float ink=max(rim,lash)*front;o.alb=mix(o.alb,vec3(.035,.02,.09),ink);o.emi=mix(o.emi,hot*.10,ink*(1.-in_));
  // One long tear line under each eye
  float tl=smoothstep(.006,.002,abs(ax-.29-.012*sin(q.y*9.)))*smoothstep(-.02,-.10,q.y)*smoothstep(-.60,-.32,q.y);o.alb=mix(o.alb,vec3(.10,.06,.24),tl*front*.85);
  // Mouth
  vec2 m=q-vec2(0.,-.385);float mo_=uLull.y;float mw=mix(.105,.34,mo_),mh=mix(.0,.40,mo_);float lips=smoothstep(.022,.012,abs(m.y-.02*cos(m.x*28.)+.012))*smoothstep(mw,mw*.7,abs(m.x));o.alb=mix(o.alb,vec3(.24,.09,.30),lips*front*(1.-mo_));
  if(mo_>.01){float mm=length(m/vec2(mw,mh+.001));float hole=smoothstep(1.,.93,mm);vec3 deep=mix(vec3(.0),vec3(.16,.08,.9),smoothstep(.55,1.,mm))+hot*.6*pow(.5+.5*sin(mm*14.+uTime*9.),6.)*mm;o.alb=mix(o.alb,vec3(0.),hole*front);o.emi=mix(o.emi,deep*1.4,hole*front);o.emi+=hot*smoothstep(.10,.0,abs(mm-1.))*front*1.6;}
  float nv=max(dot(normalize(o.n),o.v),0.);o.emi+=vec3(.16,.12,.75)*pow(1.-nv,3.)*.55;
  if(uSolid<1.&&h21(gl_FragCoord.xy)>uSolid)discard;`;

const VEIL_V = /* glsl */ `
  float id=floor(aCol.r*64.+.5),t=aCol.g,side=aCol.b*2.-1.;float h=h11(id*3.7+1.),h2=h11(id*9.1+4.),h3=h11(id*5.3+8.);
  float a=mix(-.80,PI+.80,(id+.5)/float(RIB));vec3 b=vec3(cos(a)*.64*(1.-.34*smoothstep(0.,-.8,sin(a))),sin(a)*.92,-.12-.10*h);
  vec3 d=normalize(vec3(cos(a)*.42+(h-.5)*.35,sin(a)*.34+.22+(h2-.5)*.3,-1.2-.8*h3));float len=mix(2.6,6.4,h2);
  vec3 q0=vec3(0.),q1=vec3(0.);
  for(int i=0;i<2;i++){float u=t+float(i)*.04;float s=u*u;
    vec3 w=vec3(sin(uTime*1.15+u*4.6+id*1.7),cos(uTime*.93+u*3.9+id*2.3),sin(uTime*.8+u*4.2+id))*vec3(.62,.55,.40)*s;
    w+=vec3(sin(uTime*2.7+u*11.+id*5.),cos(uTime*2.3+u*10.+id),0.)*.10*s;
    vec3 r=b+vec3(cos(a),sin(a),0.)*.22*sin(min(u*3.4,PI*.5))+d*len*u+w+uFlow*s*(.7+.6*h);if(i==0)q0=r;else q1=r;}
  vec3 T=normalize(q1-q0);vec3 S=normalize(cross(T,normalize(vec3(sin(id*1.3+t*3.),.25,1.))));
  float wd=(.13+.22*h3)*smoothstep(-.05,.10,t)*(1.-.80*t*t);p=q0+S*side*wd;n=normalize(cross(S,T));u=vec4(id,t,side,h);`;

const VEIL_F = /* glsl */ `
  o.irid=0.;float t=o.u.y,s=o.u.z,id=o.u.x;float ed=1.-abs(s);float fr=vn(vec2(s*5.+id*7.,t*16.));if(t>.72+.26*fr||(ed<.10*fr))discard;
  float nv=abs(dot(normalize(o.n),o.v));float th=smoothstep(.35,.0,abs(fract(s*4.+vn(vec2(t*5.,id))*.8)-.5)-.36);
  o.alb=mix(vec3(.010,.007,.028),vec3(.05,.035,.14),fr);o.rough=.34;o.metal=.25;
  o.emi=mix(vec3(.07,.04,.50),vec3(.16,.34,1.),smoothstep(.2,1.,t))*(pow(1.-nv,3.5)*.30+smoothstep(.12,.03,ed)*.42+.02*th)*(.25+.55*uLull.w)*(1.-.5*t);
  if(uSolid<1.&&h21(gl_FragCoord.xy)>uSolid)discard;`;

export const HAND: Skeleton = [
  ['palm', null, 0, 0, 0],
  ['a1', 'palm', -0.16, 0.36, 0], ['a2', 'a1', -0.185, 0.62, 0], ['a3', 'a2', -0.195, 0.82, 0],
  ['b1', 'palm', -0.05, 0.4, 0], ['b2', 'b1', -0.055, 0.7, 0], ['b3', 'b2', -0.058, 0.92, 0],
  ['c1', 'palm', 0.06, 0.38, 0], ['c2', 'c1', 0.066, 0.66, 0], ['c3', 'c2', 0.07, 0.87, 0],
  ['d1', 'palm', 0.165, 0.32, 0], ['d2', 'd1', 0.185, 0.54, 0], ['d3', 'd2', 0.195, 0.7, 0],
  ['t1', 'palm', -0.2, 0.06, 0.03], ['t2', 't1', -0.36, 0.2, 0.05],
];

function handGeometry(k: Kit): void {
  const i = (n: string): number => boneIndex(HAND, n);
  const m = { c: 0xd9d4e6, m: PORCELAIN };
  const seam = { c: 0x5a4cff, m: M.glow(1.1) };
  k.loft([{ z: 0.0, w: 0.09, y0: -0.05, y1: 0.05 }, { z: 0.08, w: 0.15, y0: -0.06, y1: 0.06 }, { z: 0.24, w: 0.215, y0: -0.062, y1: 0.06, n: 3 }, { z: 0.36, w: 0.2, y0: -0.05, y1: 0.05, n: 3 }, { z: 0.41, w: 0.1, y0: -0.03, y1: 0.03 }], { ...m, r: [-Math.PI / 2, 0, 0], bone: 0 }, 24, 5);
  k.lathe([[0.075, -0.75], [0.07, -0.4], [0.072, -0.1], [0.085, 0.0]], { ...m, bone: 0 }, 20);
  k.torus(0.082, 0.012, { ...seam, p: [0, -0.02, 0], r: [Math.PI / 2, 0, 0], bone: 0 }, 6, 26);
  // A cuff of ribbon ends
  for (let j = 0; j < 9; j++) k.box(0.05, 0.42, 0.006, { p: [Math.cos(j * 0.7) * 0.085, -0.62 - (j % 3) * 0.06, Math.sin(j * 0.7) * 0.085], r: [0, -j * 0.7 + Math.PI / 2, 0], c: 0x0d0a1e, m: M.satin, bone: 0 });
  for (const f of ['a', 'b', 'c', 'd', 't']) {
    const n = f === 't' ? 2 : 3;
    for (let j = 1; j <= n; j++) {
      const [, , x, y, z] = HAND[i(`${f}${j}`)] as (typeof HAND)[number];
      const next = HAND[i(`${f}${j}`) + 1];
      const [ex, ey, ez] = j < n && next ? [next[2], next[3], next[4]] : f === 't' ? [-0.46, 0.36, 0.06] : [x * 1.03, y + (f === 'd' ? 0.17 : 0.21), 0];
      const r = (f === 't' ? 0.05 : 0.043) * (1 - (j - 1) * 0.16);
      const len = Math.hypot(ex - x, ey - y, ez - z);
      const dir = new THREE.Vector3(ex - x, ey - y, ez - z).normalize();
      const e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir));
      k.at([x, y, z], [e.x, e.y, e.z], 1, (q) => {
        q.ball(r * 1.12, { ...m, bone: i(`${f}${j}`) }, 14, 10);
        q.torus(r * 1.02, 0.007, { ...seam, p: [0, r * 0.75, 0], r: [Math.PI / 2, 0, 0], bone: i(`${f}${j}`) }, 5, 18);
        const end = j === n;
        q.lathe([[r * 0.9, r * 0.6], [r * 1.02, len * 0.35], [r * 0.86, len * 0.85], ...(end ? ([[r * 0.6, len * 1.02], [0.001, len * 1.12]] as [number, number][]) : ([[r * 0.7, len]] as [number, number][]))], { ...m, bone: i(`${f}${j}`) }, 14);
      });
    }
  }
}

const RIBBONS = 36;

export function lull(w: World, name = 'lull'): Lull {
  const state = new THREE.Vector4(0, 0, 0, 1);
  const flow = new THREE.Vector3(0, 0, 0);
  const gaze = new THREE.Vector2(0, 0);
  const solid = { value: 1 };
  const uniforms = { uLull: { value: state }, uFlow: { value: flow }, uGaze: { value: gaze }, uSolid: solid };
  w.prop(`${name}.mask`, {
    geo: (k) => k.add(maskGeometry(), { c: 0xffffff, m: PORCELAIN }), frag: FACE, uniforms,
    lib: 'uniform vec4 uLull;uniform vec3 uFlow;uniform vec2 uGaze;uniform float uSolid;',
  });
  w.prop(`${name}.veil`, {
    double: true, uniforms, lib: `#define RIB ${RIBBONS}\nuniform vec4 uLull;uniform vec3 uFlow;uniform vec2 uGaze;uniform float uSolid;`, vert: VEIL_V, frag: VEIL_F,
    geo: (k) => {
      const N = 22;
      for (let i = 0; i < RIBBONS; i++) {
        const g = new THREE.PlaneGeometry(1, 1, 2, N);
        const p = g.getAttribute('position') as THREE.BufferAttribute;
        const c = new Float32Array(p.count * 3);
        for (let j = 0; j < p.count; j++) c.set([i / 64, p.getY(j) + 0.5, p.getX(j) + 0.5], j * 3);
        g.setAttribute('color', new THREE.BufferAttribute(c, 3));
        k.add(g, { m: M.satin });
      }
    },
  });
  const hands = [0, 1].map((side) => w.puppet(`${name}.hand${side}`, HAND, {
    geo: handGeometry, uniforms, lib: 'uniform vec4 uLull;uniform vec3 uFlow;uniform vec2 uGaze;uniform float uSolid;',
    frag: 'if(vM.w>.01&&vM.w<.014){o.irid=0.;float pw=fbm(o.l*5.);o.alb=mix(vec3(.80,.78,.88),vec3(.93,.90,.94),pw)*.86;o.rough=.18;vec3 v1=voro(o.l.xy*7.+3.);float cr=smoothstep(.02,.004,v1.y)*step(.55,vn(o.l.xy*4.));o.alb*=1.-.6*cr;o.emi=vec3(.3,.2,1.)*cr*(.2+3.*uLull.z);}float nv=max(dot(normalize(o.n),o.v),0.);o.emi+=vec3(.16,.12,.75)*pow(1.-nv,3.)*.6;if(uSolid<1.&&h21(gl_FragCoord.xy)>uSolid)discard;',
  })) as [Puppet, Puppet];

  return {
    get open() { return state.x; }, set open(v) { state.x = v; },
    get mouth() { return state.y; }, set mouth(v) { state.y = v; },
    get hurt() { return state.z; }, set hurt(v) { state.z = v; },
    get glow() { return state.w; }, set glow(v) { state.w = v; },
    get solid() { return solid.value; }, set solid(v) { solid.value = v; },
    flow, look: gaze, hands,
    place(x, y, z, scale, yaw = 0, pitch = 0, roll = 0) {
      w.place(`${name}.mask`, x, y, z, yaw, pitch, roll, scale);
      w.place(`${name}.veil`, x, y, z, yaw, pitch, roll, scale);
    },
    show(on) {
      for (const n of [`${name}.mask`, `${name}.veil`, `${name}.hand0`, `${name}.hand1`]) w.show(n, on);
    },
    hand(side, x, y, z, scale, rot, curl, spread = 0) {
      const p = hands[side];
      p.rest().stand(x, y, z, rot[1], rot[0], rot[2], scale);
      const m = p.mesh;
      ['a', 'b', 'c', 'd'].forEach((f, i) => {
        const late = 1 + (i - 1.5) * 0.12;
        p.turn(`${f}1`, curl * 1.15 * late, 0, (1.5 - i) * 0.16 * spread);
        p.turn(`${f}2`, curl * 1.25).turn(`${f}3`, curl * 0.95);
      });
      p.turn('t1', curl * 0.4, 0, -curl * 0.5 + spread * 0.2).turn('t2', curl * 0.6, 0, -curl * 0.4);
      if (side === 1) p.root.multiply(MIRROR);
      p.pose();
      void m;
    },
  };
}
const MIRROR = new THREE.Matrix4().makeScale(-1, 1, 1);

export const STRINGS = 8;

export interface Strings {
  /** From, to, sag in metres, how hard it shakes in metres, brightness, and how far it has been cut, 0..1. */
  set(i: number, a: THREE.Vector3, b: THREE.Vector3, sag: number, shake: number, glow: number, cut?: number): void;
  off(i: number): void;
}

/** Lines of light between two points in the world. */
export function strings(w: World, thick = 1.6): Strings {
  const list = (): THREE.Vector4[] => Array.from({ length: STRINGS }, () => new THREE.Vector4());
  const A = list();
  const B = list();
  const C = list();
  w.job('strings', () => {
    const N = 40;
    const a: number[] = [];
    const idx: number[] = [];
    for (let i = 0; i < STRINGS; i++) for (let j = 0; j <= N; j++) {
      const q = a.length / 3;
      a.push(i + (j / N) * 0.999, j / N, -1, i + (j / N) * 0.999, j / N, 1);
      if (j < N) idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(a, 3));
    g.setIndex(idx);
    const m = rawMaterial(
      { ...w.mat, blend: 'add' },
      `${vertexHead(w.mat)}uniform vec4 uSA[${STRINGS}];uniform vec4 uSB[${STRINGS}];uniform vec4 uSC[${STRINGS}];varying vec4 vQ;
vec3 on(vec4 A,vec4 B,vec4 C,float t,float id){vec3 p=mix(A.xyz,B.xyz,t);float k=4.*t*(1.-t);p.y-=C.x*k;p+=vec3(sin(uTime*61.+t*9.+id*3.),cos(uTime*53.+t*11.+id),sin(uTime*47.+t*7.))*C.y*k;
  if(C.w>0.){float s=t<.5?-1.:1.;float away=sat(1.-abs(t-.5)*2.);p+=vec3(sin(t*30.+uTime*9.+id),-1.,cos(t*26.+uTime*7.))*away*C.w*C.w*.5*(1.+length(B.xyz-A.xyz)*.12);}return p;}
void main(){int i=int(floor(position.x));vec4 A=uSA[i],B=uSB[i],C=uSC[i];float t=position.y;float id=float(i);
  if(C.z<=0.){gl_Position=vec4(2.,2.,2.,1.);return;}
  vec4 v=viewMatrix*vec4(on(A,B,C,t,id),1.),v2=viewMatrix*vec4(on(A,B,C,min(t+.02,1.02),id),1.);
  vec2 d=v2.xy/max(-v2.z,.05)-v.xy/max(-v.z,.05);d=length(d)>1e-6?normalize(d):vec2(0.,1.);
  v.xy+=vec2(-d.y,d.x)*position.z*(${(thick * 0.0022).toFixed(5)}*max(-v.z,.2)+.0012);
  vQ=vec4(position.z,t,C.z,C.w);gl_Position=projectionMatrix*v;}`,
      `${commonHead(w.mat)}varying vec4 vQ;void main(){float f=max(1.-vQ.x*vQ.x,0.);float run=.55+.45*sin(vQ.y*60.-uTime*16.);float gone=smoothstep(vQ.w*.5-.02,vQ.w*.5+.02,abs(vQ.y-.5));if(vQ.w<=0.)gone=1.;float tip=vQ.w>0.?exp(-abs(abs(vQ.y-.5)-vQ.w*.5)*40.)*3.:0.;
  gl_FragColor=vec4(mix(vec3(.26,.16,1.),vec3(.55,.85,1.),run*.6)*(f*f*2.2+f*.4)*vQ.z*gone*(1.+tip),0.);}`,
      { uSA: { value: A }, uSB: { value: B }, uSC: { value: C } },
    );
    w.addMesh(g, m, 60);
  });
  return {
    set(i, a, b, sag, shake, glow, cut = 0) {
      (A[i] as THREE.Vector4).set(a.x, a.y, a.z, 0);
      (B[i] as THREE.Vector4).set(b.x, b.y, b.z, 0);
      (C[i] as THREE.Vector4).set(sag, shake, cut >= 1 ? 0 : glow, cut);
    },
    off(i) {
      (C[i] as THREE.Vector4).set(0, 0, 0, 0);
    },
  };
}
