import { Loom } from './loom';
import { compiled } from './ready';
import * as THREE from 'three';
import { clamp, damp, lerp } from '../core/math';
import { Kit, type Mat } from './kit';
import { LETTERS, Word, type Hang } from './letters';

/**
 * Everything on the screen that is not the dream: a cot mobile. Score, eyes, windows and gauges are toys on the Lull's
 * strings, modelled and lit like the rest of the world, and they swing when the car does.
 * One picture of its own, drawn at most 75 times a second and laid over the finished frame.
 */
export interface ToyState {
  on: boolean;
  calm: boolean;
  wild: boolean;
  score: string;
  mult: string;
  temp: string;
  /** 0..1 */
  fever: number;
  boost: number;
  boosting: boolean;
  /** Flat out. */
  flat: boolean;
  lucidity: number;
  eyes: number;
  slip: boolean;
  charge: number;
  slipKey: string;
  /** This dream's window. */
  pane: boolean;
  lit: boolean;
  near: boolean;
  night: string;
  stops: { lit: boolean; state: 'past' | 'now' | 'next' }[];
  at: number;
  boss: string;
  hp: number;
  hpMax: number;
  chain: number;
  pot: string;
  mood: string;
  chainColor: number;
  fuse: number;
  chainMode: 'off' | 'on' | 'paid' | 'lost';
  steer: number;
  vx: number;
  speed: number;
  /** What the lesson is talking about. */
  point: '' | 'eyes' | 'fever' | 'boost';
  colors: readonly [number, number, number];
}

export const toyState = (): ToyState => ({
  on: false, calm: false, wild: false, score: '0', mult: '×1.0', temp: '37.0°', fever: 0, boost: 0.6, boosting: false, flat: false, lucidity: 3, eyes: 3,
  slip: false, charge: 2, slipKey: '', pane: false, lit: false, near: false, night: '', stops: [], at: 0, boss: '', hp: 0, hpMax: 0, chain: 0, pot: '', mood: '',
  chainColor: 0xfff3df, fuse: 0, chainMode: 'off', steer: 0, vx: 0, speed: 0, point: '', colors: [0xff5ad8, 0xffc45a, 0x8fe9ff],
});

/** Kinds of surface, in the fourth number of a part's material. */
const K = { plain: 0, ball: 1, upper: 2, lower: 3, lash: 4, knit: 5, tube: 6, bulb: 7, fuel: 8, flame: 9, pane: 10, mask: 11, button: 12, cloth: 13, spark: 14, frame: 15, leaf: 16 } as const;
const mat = (kind: keyof typeof K, gloss = 0.2, glow = 0): Mat => [0, gloss, glow, K[kind]];

const HEAD = /* glsl */ `
precision highp float;
uniform vec3 uC1;uniform vec3 uC2;uniform vec3 uC3;uniform float uTime;uniform float uOpen;
float h21(vec2 p){vec3 a=fract(p.xyx*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
float sat(float v){return clamp(v,0.,1.);}
`;

/** Cloth and enamel under one bedside lamp, straight to the screen's own colours. */
const LIT = /* glsl */ `
vec3 lit(vec3 alb,vec3 N,float gloss,float fuzz){
  vec3 L=normalize(vec3(-.46,.74,.60));float w=smoothstep(-.55,.95,dot(N,L));
  vec3 amb=mix(vec3(.40,.24,.62),vec3(.98,.92,1.),N.y*.5+.5);
  vec3 c=alb*(amb*.52+vec3(1.14,1.02,.88)*w*.82);
  float e=pow(1.-sat(N.z),2.6);c+=mix(uC1,vec3(1.),.35)*e*fuzz*.42;
  vec3 H=normalize(L+vec3(0.,0.,1.));float s=pow(sat(dot(N,H)),mix(14.,190.,gloss));c+=vec3(1.,.97,.92)*s*gloss*(.35+gloss);
  return c;}
vec4 done(vec3 c,float a){c=max(c,0.);c=mix(c,vec3(1.)-exp(-c*1.55),.38);a*=uOpen;return vec4(pow(max(c,0.),vec3(1./2.2))*a,a);}
/** Spots, stripes, gingham and plain, in the colours of the dream. */
vec3 cloth(vec2 q,float id,vec3 base,vec3 ink){
  float k=mod(id,4.);float m=0.;
  if(k<1.){vec2 g=fract(q)-.5;m=smoothstep(.30,.25,length(g));}
  else if(k<2.){m=smoothstep(.06,.0,abs(fract(q.x*.8+q.y*.8)-.5)-.22);}
  else if(k<3.){vec2 g=step(.5,fract(q*.7));m=(g.x+g.y)*.5;}
  else m=.12;
  return mix(base,ink,m);}
`;

function material(vertexShader: string, fragmentShader: string, uniforms: Record<string, THREE.IUniform>, extra: THREE.ShaderMaterialParameters = {}): THREE.ShaderMaterial {
  const m = new THREE.ShaderMaterial({ vertexShader, fragmentShader, transparent: true, ...extra });
  m.blending = THREE.CustomBlending;
  m.blendSrc = m.blendSrcAlpha = THREE.OneFactor;
  m.blendDst = m.blendDstAlpha = THREE.OneMinusSrcAlphaFactor;
  m.toneMapped = false;
  m.uniforms = uniforms;
  return m;
}

const LETTER_V = /* glsl */ `${HEAD}
attribute vec4 aTex;uniform vec4 uG[${LETTERS}];uniform vec4 uH[${LETTERS}];uniform float uSize;uniform float uHull;
varying vec3 vN;varying vec4 vT;varying float vH;
void main(){
  int i=int(aTex.z+.5);vec4 g=uG[i],h=uH[i];vec3 p=position,n=normal;float s=uSize*g.w;
  if(aTex.w>.5)p+=n*uHull/max(s,.001);
  p.y*=h.y;p.x*=1.+(1.-h.y)*.7;
  p.xz=rot(-h.x)*p.xz;n.xz=rot(-h.x)*n.xz;p.xy=rot(-g.z)*p.xy;n.xy=rot(-g.z)*n.xy;
  p*=s;p.xy+=g.xy;if(aTex.w>.5)p.z-=uSize*.7;
  vN=n;vT=aTex;vH=h.z;gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(p,1.);
}`;

const LETTER_F = /* glsl */ `${HEAD}${LIT}
uniform vec3 uInk;uniform vec3 uBody;uniform float uPlain;uniform float uHeat;
varying vec3 vN;varying vec4 vT;varying float vH;
void main(){
  if(vT.w>.5){gl_FragColor=done(uInk,1.);return;}
  vec3 N=normalize(vN);float arc=vT.x,ca=vT.y;float front=step(abs(ca),1.);
  vec3 alb=uBody;
  if(uPlain<.5){
    // Patches sewn end to end, pale enough to read at any speed
    float len=5.2;float at=arc/len+vT.z*.37;float id=floor(at);float f=fract(at)*len;
    float a=asin(clamp(ca,-1.,1.));vec2 q=vec2(arc*.62,a*1.35);
    float pick=floor(h21(vec2(id,vT.z*3.1+2.))*3.99);vec3 ink=pick<1.?uC1:pick<2.?uC2:pick<3.?uC3:mix(uC1,uC3,.5);
    float pat=floor(h21(vec2(id*1.7+4.,vT.z))*3.99);
    alb=cloth(q,pat,uBody,mix(uBody,ink,.8));
    alb=mix(alb,mix(uBody,ink,.55),.28*step(.5,h21(vec2(id,9.+vT.z))));
    float seam=min(f,len-f);alb*=1.-.35*smoothstep(.16,.03,seam);
    N=normalize(N+vec3(0.,0.,0.)+.35*vec3(0.,sign(f-len*.5)*smoothstep(.55,.0,seam),0.));
    // Running stitch down the middle, like the line on the road
    float st=smoothstep(.15,.09,abs(a))*step(fract(arc/1.55),.56)*front;alb=mix(alb,vec3(.93,.20,.07),st);
  }
  vec3 c=lit(mix(alb,vec3(1.,.93,.70),vH*.5),N,.25,1.);c+=vec3(1.,.62,.18)*vH*.35;
  gl_FragColor=done(c,1.);
}`;

const TOY_V = /* glsl */ `${HEAD}
attribute vec3 aCol;attribute vec4 aMat;attribute float aHull;
uniform vec4 uA;uniform vec4 uB;uniform float uHull;
varying vec3 vN;varying vec3 vL;varying vec3 vC;varying vec4 vM;varying float vO;varying vec3 vR;
void main(){
  vec3 p=position,n=normal;float k=aMat.w;vL=p;vR=n;
  if(k>1.5&&k<4.5){float a=k<2.5||k>3.5?uB.y:uB.z;p.yz=rot(a)*p.yz;n.yz=rot(a)*n.yz;}
  if(k>8.5&&k<9.5){float f=sat(-p.y);p.xz*=1.+.22*sin(uTime*37.+p.y*5.)*f;p.y*=(.35+uA.y*1.3)*(1.+.16*sin(uTime*53.));}
  vec4 w=modelMatrix*vec4(p,1.);vec3 N=normalize(mat3(modelMatrix)*n);
  if(aHull>.5){w.xyz+=N*uHull;w.z-=uHull*2.4;}
  vN=N;vC=aCol;vM=aMat;vO=aHull;
  gl_Position=projectionMatrix*viewMatrix*w;
}`;

const TOY_F = /* glsl */ `${HEAD}${LIT}
uniform vec4 uA;uniform vec4 uB;uniform vec3 uInk;
varying vec3 vN;varying vec3 vL;varying vec3 vC;varying vec4 vM;varying float vO;varying vec3 vR;
void main(){
  if(vO>.5){gl_FragColor=done(uInk,1.);return;}
  vec3 N=normalize(vN),l=vL,alb=vC;float k=vM.w,gloss=vM.y;float al=1.;vec3 emi=alb*vM.z;float fuzz=.5;
  if(k<.5){}
  else if(k<1.5){ // an eyeball that has not slept
    vec3 d=normalize(l),g=normalize(uA.xyz);float a=acos(clamp(dot(d,g),-1.,1.));vec3 t=normalize(cross(vec3(0.,1.,0.),g)),b=cross(g,t);float an=atan(dot(d,b),dot(d,t));
    alb=mix(vec3(1.,.97,.90),vec3(1.,.72,.66),smoothstep(.75,1.45,a)*.55);
    float ve=abs(sin(an*7.+sin(a*9.+an*3.)*.8));alb=mix(alb,vec3(.95,.25,.22),smoothstep(.10,.0,ve)*smoothstep(.62,1.05,a)*(.18+.7*uB.x));
    float R=.60;float ir=smoothstep(R+.03,R-.02,a);float ray=.5+.5*sin(an*22.+sin(an*5.)*2.);
    vec3 ic=mix(uC1,uC2,smoothstep(.12,.60,a+.10*ray));ic*=.62+.5*ray*smoothstep(.1,.5,a);
    alb=mix(alb,ic,ir);alb=mix(alb,vec3(.10,.03,.14),smoothstep(.07,.01,abs(a-R)));
    alb=mix(alb,vec3(.035,.01,.05),smoothstep(uA.w+.03,uA.w-.02,a));gloss=.95;fuzz=.1;
    emi=vec3(1.)*(smoothstep(.15,.11,length(N.xy-vec2(-.30,.40)))*1.1+smoothstep(.07,.04,length(N.xy-vec2(.22,-.22)))*.6);
  }else if(k<3.5){ // lids of cloth
    float up=step(k,2.5);vec3 d=normalize(l);float az=atan(d.x,d.z);vec2 q=vec2(az*2.1,asin(clamp(d.y,-1.,1.))*2.6);
    alb=cloth(q*1.5,up>.5?uA.w*0.+uB.x*0.+1.:2.,mix(uC1,vec3(1.,.86,.80),.42),mix(uC1,vec3(.35,.05,.35),.45));
    float edge=abs(d.y);alb=mix(alb,mix(uC2,vec3(1.),.2),smoothstep(.20,.13,edge));float st=step(fract(az*4.2),.55)*smoothstep(.035,.015,abs(edge-.27));alb=mix(alb,vec3(1.,.95,.86),st);
    // Sewn shut: a row of crosses over the closed seam
    if(uB.w>0.){float x=az*3.4;float c0=floor(x+.5);vec2 e=vec2(x-c0,(d.y*(up>.5?1.:-1.)+ (up>.5?0.:0.))*4.2);float cr=min(abs(e.x*.8-e.y),abs(e.x*.8+e.y));alb=mix(alb,vec3(.13,.03,.20),smoothstep(.13,.07,cr)*step(abs(e.y),.42)*step(abs(c0),3.)*uB.w);}
    gloss=.12;fuzz=1.;
  }else if(k<4.5){}
  else if(k<5.5){ // knitting, coloured in as far as the strength has come back
    float hgt=(l.y+1.5)/2.9;float full=smoothstep(uA.x+.012,uA.x-.012,hgt);
    vec2 q=vec2(l.x*6.4,l.y*7.5);float col=floor(q.x);float v=fract(q.y+abs(fract(q.x)-.5)*1.1);float nub=.80+.28*smoothstep(.0,.5,v)*smoothstep(1.,.6,v);nub*=.90+.12*smoothstep(.5,.2,abs(fract(q.x)-.5));
    float band=floor(l.y*2.6+.4);vec3 a=mix(uC1,vec3(1.,.95,.9),.12),b=mix(uC2,vec3(1.,.95,.9),.25);vec3 on=mod(band,2.)<1.?a:b;
    float hx=fract(l.x*1.9+.5)-.5,hy=l.y-.12;
    if(l.y>-.35&&l.y<.62){float he=length(vec2(abs(hx)-.10,hy-.10-abs(hx)*.0))-.12;he=min(he,abs(hx)+abs(hy+.02)*.9-.21+.0);on=mix(a,vec3(1.,.96,.90),smoothstep(.02,-.02,he)*step(abs(l.x),.32));}
    vec3 off=vec3(.23,.15,.36);alb=mix(off,on,full)*nub;alb=mix(alb,vec3(1.),smoothstep(.03,.0,abs(hgt-uA.x))*step(.02,uA.x)*step(uA.x,.985)*.8);
    if(vC.r<.5)alb=mix(alb,vec3(1.,.95,.88)*nub,.85*full+.12);
    gloss=.05;fuzz=mix(.25,1.1,full);
  }else if(k<7.5){ // glass with mercury in it, and a face on the bulb
    float lev=uA.x;vec3 hot=mix(mix(vec3(1.,.62,.36),vec3(1.,.30,.20),smoothstep(.15,.6,uA.y)),vec3(1.,.08,.22),smoothstep(.55,.95,uA.y));
    if(uA.z>.5)hot=.55+.45*cos(vec3(0.,2.1,4.2)+uTime*7.+l.y*.09);
    float wob=sin(l.x*.5+uTime*6.)*1.2*uA.w;float in_=k>6.5?1.:step(l.y+wob,lev);
    alb=mix(vec3(.93,.90,1.)*.86,hot,in_);emi=hot*in_*(.10+.5*uA.y);
    if(k<6.5){float tick=smoothstep(.9,.4,abs(mod(l.y-uB.x+uB.y*.5,uB.y)-uB.y*.5))*step(1.,l.x)*step(uB.x-2.,l.y);alb=mix(alb,vec3(.16,.05,.24),tick*.85);}
    else{vec2 f=l.xy/uB.z;float z=smoothstep(.2,.5,vR.z);float o=uA.y;vec2 e=vec2(abs(f.x)-.36,f.y-.06);
      float shut=smoothstep(.055,.02,abs(length(e-vec2(0.,.12))-.20))*step(e.y,.04);float open=smoothstep(.17,.13,length(e*vec2(1.,.8)));float eye=mix(shut,open,smoothstep(.45,.6,o));
      float mo=mix(smoothstep(.055,.02,abs(length(f-vec2(0.,-.22))-.12))*step(f.y,-.20),smoothstep(.15+.12*o,.11+.12*o,length((f-vec2(0.,-.40))*vec2(1.,1.2))),smoothstep(.45,.6,o));
      alb=mix(alb,vec3(.22,.02,.10),max(eye,mo)*z);emi*=1.-max(eye,mo)*z;}
    float hi=smoothstep(.16,.05,abs(N.x+.55))*step(0.,N.z);emi+=vec3(.75)*hi*.55;gloss=.9;fuzz=.25;
  }else if(k<8.5){ // what makes a rocket go
    float y=(l.y-uB.x)/uB.y;float ag=uA.y;float lev=uA.x+.018*sin(l.x*.16+uTime*(3.+ag*9.))*(1.+ag*2.);
    vec3 liq=mix(uC3,vec3(.16,.86,1.),.8);if(uA.z>.5)liq=mix(vec3(1.,.42,.08),vec3(1.,.12,.45),.5+.5*sin(uTime*9.+l.y*.08));
    float in_=smoothstep(lev+.008,lev-.008,y);float bl=0.;
    for(int i=0;i<6;i++){float f=float(i);float sp=.10+.05*mod(f*1.7,3.)+ag*.5;float by=fract(f*.317+uTime*sp)*1.1-.05;vec2 c=vec2(sin(uTime*(.7+f*.13)+f*2.4)*9.,by);float r=.040+.022*mod(f*.77,1.);bl=max(bl,smoothstep(r,r*.55,length(vec2((l.x-c.x)/uB.y,y-c.y))));}
    alb=mix(vec3(.24,.17,.36),liq*(.62+.5*y),in_);alb=mix(alb,mix(liq,vec3(1.),.75),bl*in_);emi=liq*in_*(.22+.4*ag)+vec3(1.)*bl*in_*.25;
    alb=mix(alb,vec3(1.),smoothstep(.016,.004,abs(y-lev))*.75);
    float hi=smoothstep(.15,.04,abs(N.x+.55));emi+=vec3(.8)*hi*.5;gloss=.9;fuzz=.3;
  }else if(k<9.5){float y=sat(-l.y);vec3 f=mix(vec3(1.5,1.35,.9),mix(vec3(1.5,.62,.12),vec3(1.3,.15,.10),smoothstep(.4,1.,y)),smoothstep(.0,.35,y));al=smoothstep(1.02,.55,y)*smoothstep(.02,.2,uA.y);gl_FragColor=done(f*al,al*.9);return;}
  else if(k<10.5){ // a window, dark or lit
    vec3 night=mix(vec3(.10,.08,.24),vec3(.20,.16,.42),l.y*.5+.5);vec2 q=(l.xy-vec2(0.,.42))*1.7;float cu=smoothstep(.44,.66,abs(q.x)+.05*sin(q.y*9.));vec3 warm=mix(vec3(1.5,1.02,.50),vec3(1.15,.42,.20),cu);
    float fl=.94+.06*sin(uTime*7.+uB.x*9.);alb=mix(night,vec3(.4,.2,.05),uA.x);emi=mix(uC2*.35*uA.y*(.6+.4*sin(uTime*5.)),warm*fl,uA.x);gloss=.8;fuzz=0.;}
  else if(k<11.5){ // somebody waits
    float front=smoothstep(.1,.3,vR.z);alb=vec3(.90,.86,.97);float ax=abs(l.x);vec2 e=vec2(ax-.34,l.y-.10);float op=uA.x;
    float sh=smoothstep(.055,.025,abs(length(e-vec2(0.,.15))-.21))*step(e.y,.05);float ey=smoothstep(.02,.0,length(e*vec2(.8,1.25))-.17);
    float lash=0.;for(int i=0;i<3;i++){float a=(float(i)-1.)*.55-1.57;vec2 d=vec2(cos(a),sin(a));vec2 q=e-vec2(0.,.15)-d*.21;float h=sat(dot(q,d)/.11);lash=max(lash,smoothstep(.035,.015,length(q-d*.11*h)));}
    float ink=mix(max(sh,lash),ey,op);alb=mix(alb,vec3(.13,.07,.28),ink*front);emi=mix(vec3(0.),vec3(.7,.95,1.4),op*smoothstep(.02,-.03,length(e*vec2(1.,1.2))-.085)*front);
    float mo=smoothstep(.05,.02,abs(l.y+.46-.10*cos(l.x*6.)*.4))*step(ax,.17);alb=mix(alb,vec3(.45,.18,.55),mo*front);
    float cres=smoothstep(.03,.0,max(length(l.xy-vec2(0.,.62))-.15,.13-length(l.xy-vec2(0.,.68))));alb=mix(alb,vec3(.42,.32,.95),cres*front);
    float cr=smoothstep(.03,.01,abs(l.x-.30-.10*sin(l.y*8.)-l.y*.2))*step(.25,l.y);alb*=1.-.45*cr*front;gloss=.75;fuzz=.6;}
  else if(k<12.5){float r=length(l.xy);vec2 q=abs(l.xy)-.24;float hole=smoothstep(.13,.09,length(q));alb=mix(uC2,vec3(1.),.10);if(uA.x>.5)alb=mix(uC1,vec3(1.),.08);alb*=1.-.35*smoothstep(.05,.0,abs(r-.62));alb=mix(alb,vec3(.12,.03,.18),hole);
    float th=smoothstep(.06,.03,min(abs(l.x-l.y),abs(l.x+l.y)))*step(r,.36);alb=mix(alb,vec3(1.,.95,.85),th);gloss=.6;}
  else if(k<13.5){vec2 q=vec2(atan(l.x,l.z)*2.2,l.y*vC.r*2.);alb=cloth(q,floor(vC.g*4.),mix(uC1,vec3(1.),.10),mix(uC2,vec3(1.),.35));if(vC.b>.5)alb=cloth(q,floor(vC.g*4.),vec3(1.,.95,.88),mix(uC1,vec3(1.),.15));gloss=.12;fuzz=1.1;}
  else if(k<14.5){float a=smoothstep(.0,.9,N.z);gl_FragColor=done(mix(vec3(1.5,.30,.04),vec3(1.7,1.05,.35),a*a),1.);return;}
  else if(k<15.5){alb=vec3(1.,.93,.82)*(.92+.08*sin(l.y*22.));gloss=.25;fuzz=.6;}
  else {alb=mix(mix(vec3(.20,.15,.36),vec3(.34,.25,.52),step(.4,alb.r)),alb,max(uA.x,uA.y*.55));gloss=.5;fuzz=.4;}
  gl_FragColor=done(lit(alb,N,gloss,fuzz)+emi,al);
}`;

const STRING_V = /* glsl */ `${HEAD}
attribute vec2 aSide;varying vec2 vS;
void main(){vS=aSide;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`;
const STRING_F = /* glsl */ `${HEAD}
varying vec2 vS;
void main(){float x=abs(vS.x);float core=smoothstep(.55,.30,x);float run=.5+.5*sin(vS.y*.10-uTime*3.);
  vec3 c=mix(vec3(.10,.05,.20),mix(vec3(.72,.66,1.),vec3(.96,.99,1.),run),core);float a=smoothstep(1.,.80,x)*(.55+.45*core)*uOpen;gl_FragColor=vec4(c*a,a);}`;

const LAY_V = 'varying vec2 vUv;void main(){vUv=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}';
const LAY_F = 'precision highp float;uniform sampler2D tHud;varying vec2 vUv;void main(){gl_FragColor=texture2D(tHud,vUv);}';

/** Merges a kit and its outline. Parts whose kind glows get none. */
function skin(k: Kit, bare: readonly number[] = [K.flame, K.spark]): THREE.BufferGeometry {
  const g = k.build();
  const P = g.getAttribute('position') as THREE.BufferAttribute;
  const M = g.getAttribute('aMat') as THREE.BufferAttribute;
  const n = P.count;
  const out = new THREE.BufferGeometry();
  for (const name of ['position', 'normal', 'aCol', 'aMat']) {
    const a = g.getAttribute(name) as THREE.BufferAttribute;
    const b = new Float32Array(n * 2 * a.itemSize);
    b.set(a.array as Float32Array);
    b.set(a.array as Float32Array, n * a.itemSize);
    out.setAttribute(name, new THREE.BufferAttribute(b, a.itemSize));
  }
  const hull = new Float32Array(n * 2);
  hull.fill(1, n);
  out.setAttribute('aHull', new THREE.BufferAttribute(hull, 1));
  const I = g.index as THREE.BufferAttribute;
  const idx: number[] = Array.from(I.array as Uint16Array);
  const m = idx.length;
  for (let i = 0; i < m; i += 3) {
    if (bare.includes(M.getW(idx[i] as number))) continue;
    idx.push((idx[i] as number) + n, (idx[i + 2] as number) + n, (idx[i + 1] as number) + n);
  }
  out.setIndex(n * 2 > 65535 ? new THREE.Uint32BufferAttribute(idx, 1) : new THREE.Uint16BufferAttribute(idx, 1));
  g.dispose();
  return out;
}

const CREAM = 0xfff0dc;

function eyeKit(): Kit {
  const k = new Kit();
  k.ball(1, { m: mat('ball') }, 32, 24);
  k.add(new THREE.SphereGeometry(1.09, 34, 12, 0, Math.PI * 2, 0, Math.PI / 2), { m: mat('upper') });
  k.add(new THREE.SphereGeometry(1.07, 34, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), { m: mat('lower') });
  for (let i = -2; i <= 2; i++) {
    const a = i * 0.42;
    const [x, z] = [Math.sin(a), Math.cos(a)];
    k.tube([[x * 1.06, 0.02, z * 1.06], [x * 1.26, 0.03, z * 1.3], [x * 1.5, 0.2, z * 1.42]], 0.065, { c: 0x2a0d33, m: mat('lash', 0.3) }, 6, 6);
  }
  return k;
}

/** A mitten, fingers up, thumb to one side, with a sleeve that goes on below the edge of the screen. */
function mitten(side: number): Kit {
  const k = new Kit();
  k.at([0, 0, 0], [0, 0, 0], [side, 1, 1], (q) => {
    q.capsule(0.62, 0.62, { p: [0, 0.38, 0], s: [1.05, 1.02, 0.62], c: 0xffffff, m: mat('knit') }, 10, 24);
    q.capsule(0.27, 0.42, { p: [0.72, 0.1, 0.06], r: [0, 0, -0.72], s: [1, 1, 0.8], c: 0xffffff, m: mat('knit') }, 8, 16);
    q.torus(0.5, 0.19, { p: [0, -0.52, 0], r: [Math.PI / 2, 0, 0], s: [1, 0.74, 1], c: 0x000000, m: mat('knit') }, 12, 28);
    q.cyl(0.44, 0.52, 2.2, { p: [0, -1.7, 0], s: [1, 1, 0.7], c: 0x3a1f5c, m: mat('plain', 0.1) }, 22, 1, true);
  });
  return k;
}

const TUBE = { r: 10, top: 176, low: 34, bulb: 27 };

function thermometer(): Kit {
  const k = new Kit();
  const pts: [number, number][] = [[0.01, -4], [TUBE.r, 4], [TUBE.r, TUBE.top - 8]];
  for (let i = 1; i <= 6; i++) pts.push([Math.max(0.01, TUBE.r * Math.cos((i / 6) * (Math.PI / 2))), TUBE.top - 8 + 8 * Math.sin((i / 6) * (Math.PI / 2))]);
  k.lathe(pts, { m: mat('tube') }, 24);
  k.ball(TUBE.bulb, { m: mat('bulb'), s: [1, 1, 0.9] }, 34, 24);
  // It is up late as well
  k.lathe([[TUBE.r + 5, TUBE.top - 22], [TUBE.r + 5.4, TUBE.top - 16], [TUBE.r + 3, TUBE.top - 4], [TUBE.r - 1, TUBE.top + 12]], { c: 0x5a0000, m: mat('cloth') }, 24);
  k.tube([[0, TUBE.top + 6, 0], [3, TUBE.top + 24, 0], [15, TUBE.top + 34, 2], [27, TUBE.top + 24, 5], [30, TUBE.top + 8, 6]], 7, { c: 0x5a0000, m: mat('cloth') }, 18, 14);
  k.torus(TUBE.r + 4.5, 4.4, { p: [0, TUBE.top - 21, 0], r: [Math.PI / 2, 0, 0], c: CREAM, m: mat('plain', 0.05) }, 10, 26);
  k.ball(8.4, { p: [30.5, TUBE.top + 1, 6], c: CREAM, m: mat('plain', 0.05) }, 16, 12);
  return k;
}

const ROCKET = { low: 14, high: 112 };

function rocket(): Kit {
  const k = new Kit();
  k.lathe([[15, 4], [24, 12], [29, 34], [30, 62], [27, 92], [20.5, 114]], { m: mat('fuel') }, 32);
  k.lathe([[22.5, 111], [19, 126], [12, 142], [4.5, 153], [0.01, 156]], { c: 0x5a0000, m: mat('cloth') }, 28);
  k.torus(21.4, 3.6, { p: [0, 112, 0], r: [Math.PI / 2, 0, 0], c: CREAM, m: mat('plain', 0.3) }, 10, 30);
  k.torus(16.5, 4, { p: [0, 5, 0], r: [Math.PI / 2, 0, 0], c: CREAM, m: mat('plain', 0.3) }, 10, 28);
  k.lathe([[15, 3], [17, -8], [13, -9], [0.01, -6]], { c: 0x4a2a6e, m: mat('plain', 0.6) }, 24);
  k.ball(5.4, { p: [0, 160, 0], c: 0xffd45a, m: mat('plain', 0.7) }, 16, 12);
  // Fins with stuffing in them
  const fin: [number, number][] = [[0, 46], [14, 34], [23, 12], [24, -14], [15, -8], [0, 6]];
  k.ext(fin, 13, 5, { p: [23, 0, 0], c: 0x5a0000, m: mat('cloth') });
  k.at([0, 0, 0], [0, 0, 0], [-1, 1, 1], (q) => q.ext(fin, 13, 5, { p: [23, 0, 0], c: 0x5a0000, m: mat('cloth') }));
  k.ext(fin, 9, 4, { p: [0, -4, 24], r: [0, -Math.PI / 2, 0], s: [0.8, 0.8, 0.8], c: 0x5a0000, m: mat('cloth') });
  return k;
}

function flame(): Kit {
  const k = new Kit();
  k.add(new THREE.ConeGeometry(1, 1, 20, 8, true).rotateX(Math.PI).translate(0, -0.5, 0), { m: mat('flame') });
  return k;
}

function doorKit(): Kit {
  const k = new Kit();
  const f = { c: CREAM, m: mat('frame', 0.25) };
  for (const s of [-1, 1]) k.rbox(0.26, 2.3, 0.34, 0.1, { ...f, p: [s * 0.74, 0, 0] }, 2);
  k.rbox(1.76, 0.28, 0.36, 0.1, { ...f, p: [0, 1.08, 0] }, 2);
  k.rbox(1.9, 0.2, 0.55, 0.08, { ...f, p: [0, -1.14, 0.06] }, 2);
  k.rbox(1.26, 1.96, 0.16, 0.05, { p: [0, -0.06, 0], c: 0xd23a30, m: mat('leaf', 0.5) }, 2);
  k.plane(0.74, 0.62, { p: [0, 0.42, 0.09], m: mat('pane', 0.8) });
  for (const y of [0.09, 0.75]) k.rbox(0.92, 0.1, 0.1, 0.04, { p: [0, y, 0.08], c: 0x8a1c18, m: mat('leaf', 0.5) }, 1);
  for (const x of [-0.42, 0, 0.42]) k.rbox(x === 0 ? 0.07 : 0.1, 0.74, 0.1, 0.04, { p: [x, 0.42, 0.08], c: 0x8a1c18, m: mat('leaf', 0.5) }, 1);
  k.ball(0.1, { p: [0.42, -0.22, 0.14], c: 0xffd45a, m: mat('plain', 0.8) }, 12, 8);
  return k;
}

function maskKit(): Kit {
  const k = new Kit();
  const g = new THREE.SphereGeometry(1, 36, 28);
  const p = g.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i);
    p.setXYZ(i, p.getX(i) * 0.84 * (y < 0 ? 1 + y * 0.3 : 1), y * 1.08, p.getZ(i) * 0.5);
  }
  g.computeVertexNormals();
  k.add(g, { m: mat('mask') });
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) {
    const a = 0.5 + i * 0.32;
    k.tube([[s * 0.66, 0.55 - i * 0.4, -0.2], [s * (1.05 + i * 0.05), 0.55 - a, -0.3], [s * (0.95 + i * 0.16), -0.4 - a, -0.3], [s * (1.2 + i * 0.1), -0.95 - a, -0.35]], 0.12 - i * 0.015, { c: 0x2b1a5e, m: mat('plain', 0.5) }, 14, 6);
  }
  return k;
}

function buttonKit(): Kit {
  return new Kit().lathe([[0.01, 0.12], [0.55, 0.13], [0.68, 0.22], [0.86, 0.22], [1, 0.06], [0.94, -0.16], [0.01, -0.2]], { r: [Math.PI / 2, 0, 0], m: mat('button', 0.6) }, 30);
}

/** His car, small enough for a washing line. */
function carKit(): Kit {
  const k = new Kit();
  k.rbox(2.0, 0.72, 1.1, 0.3, { p: [0, 0, 0], c: 0xff3b5c, m: mat('plain', 0.7) }, 3);
  k.rbox(1.15, 0.62, 0.95, 0.26, { p: [-0.1, 0.52, 0], c: 0xffe9d0, m: mat('plain', 0.6) }, 3);
  for (const x of [-0.58, 0.62]) k.cyl(0.32, 0.32, 1.24, { p: [x, -0.36, 0], r: [Math.PI / 2, 0, 0], c: 0x2a0d33, m: mat('plain', 0.3) }, 18);
  k.ball(0.17, { p: [1.0, 0.08, 0.3], c: 0xffe9a0, m: mat('plain', 0.8, 0.9) }, 10, 8);
  return k;
}

function ballKit(): Kit {
  return new Kit().ball(1, { m: mat('spark') }, 14, 10);
}

/** Something hanging on a string: angle and speed. */
class Swing {
  a = 0;
  v = 0;
  constructor(readonly long: number, readonly odd: number) {}
  step(dt: number, push: number, still: number): void {
    const n = Math.max(1, Math.ceil(dt / 0.008));
    const h = dt / n;
    for (let i = 0; i < n; i++) {
      this.v += (-this.a * (3200 / this.long) - this.v * 3.1 * still + push) * h;
      this.a += this.v * h;
    }
    this.a = clamp(this.a, -1.1, 1.1);
  }
}

/** A spring that overshoots: sizes, heights, lids. */
class Bounce {
  v = 0;
  constructor(public x = 0, private k = 260, private c = 15) {}
  to(goal: number, dt: number): number {
    const n = Math.max(1, Math.ceil(dt / 0.008));
    const h = dt / n;
    for (let i = 0; i < n; i++) {
      this.v += ((goal - this.x) * this.k - this.v * this.c) * h;
      this.x += this.v * h;
    }
    return this.x;
  }
}

const THREADS = 26;
const BITS = 12;

interface Toy {
  mesh: THREE.Mesh;
  A: THREE.Vector4;
  B: THREE.Vector4;
}

export class Toys {
  readonly state = toyState();
  private scene = new THREE.Scene();
  private cam = new THREE.OrthographicCamera(0, 100, 0, -100, -2000, 2000);
  private target: THREE.WebGLRenderTarget;
  private lay: THREE.Mesh;
  private layScene = new THREE.Scene();
  private W = 1600;
  private H = 900;
  private due = 0;
  private late = 0;
  private time = 0;
  private open = { value: 0 };
  private clock = { value: 0 };
  private C = [new THREE.Vector3(1, 0.3, 0.8), new THREE.Vector3(1, 0.75, 0.35), new THREE.Vector3(0.5, 0.9, 1)] as const;
  private goal = this.C.map((c) => c.clone());
  private dyed = '';
  private common: Record<string, THREE.IUniform>;
  private threads: THREE.BufferGeometry;
  private used = 0;

  private score: Word;
  private mult: Word;
  private temp: Word;
  private night: Word;
  private key: Word;
  private links: Word;
  private pot: Word;
  private mood: Word;
  private bossName: Word;
  private eyes: Toy[] = [];
  private windows: Toy[] = [];
  private mine: Toy;
  private maskToy: Toy;
  private car: Toy;
  private glass: Toy;
  private rocketToy: Toy;
  private fire: Toy;
  private mitts: Toy[] = [];
  private buttons: Toy[] = [];
  private spark: Toy;

  private digits = Array.from({ length: 12 }, (_, i) => new Swing(70 + (i % 3) * 9, i * 1.7));
  private hops = Array.from({ length: 12 }, () => new Bounce(1, 420, 17));
  private drops = Array.from({ length: 30 }, () => new Bounce(1, 70, 11));
  private eyeSwing = Array.from({ length: 4 }, (_, i) => new Swing(62 + (i % 2) * 26, i * 2.3));
  private lid = Array.from({ length: 4 }, () => new Bounce(1, 240, 17));
  private paneSwing = Array.from({ length: 8 }, (_, i) => new Swing(30, i));
  private mineSwing = new Swing(80, 3);
  private boil = 0;
  private hop = new Bounce(0, 330, 13);
  private rise = [new Bounce(0, 190, 15), new Bounce(0, 190, 15)];
  private wave = [0, 0];
  private chainPop = new Bounce(0, 420, 18);
  private nowPop = new Bounce(1, 260, 14);
  private paid = 0;
  private lost = 0;
  private heat = 0;
  private lastVx = 0;
  private gust = 0;
  private lookX = 0;
  private lookY = 0;
  private glanceAt = 0;
  private glance = 0;
  private blink = 0;
  private blinkAt = 2;
  private full = [true, true];
  private popped: { t: number; vx: number }[] = [];
  private hpWas = 0;

  constructor(samples: number) {
    this.common = { uC1: { value: this.C[0] }, uC2: { value: this.C[1] }, uC3: { value: this.C[2] }, uTime: this.clock, uOpen: this.open };
    // Clear to nothing, resolve once, lay over: eight bits are enough for paint.
    this.target = new THREE.WebGLRenderTarget(4, 4, { samples, depthBuffer: true, resolveDepthBuffer: false, generateMipmaps: false });
    const quad = new THREE.BufferGeometry();
    quad.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    this.lay = new THREE.Mesh(quad, material(LAY_V, LAY_F, { tHud: { value: this.target.texture } }, { depthTest: false, depthWrite: false }));
    this.lay.frustumCulled = false;
    this.layScene.add(this.lay);

    const word = (k: number, r: number, o: { mono?: boolean; plain?: boolean; hull?: number; body?: number }): Word => {
      const w = new Word((u) => material(LETTER_V, LETTER_F, {
        ...this.common, ...u, uHull: { value: o.hull ?? 3.4 }, uInk: { value: new THREE.Vector3(0.028, 0.008, 0.06) }, uBody: { value: rgb(o.body ?? 0xfff3df) }, uPlain: { value: o.plain ? 1 : 0 }, uHeat: { value: 0 },
      }), k, r, o.mono);
      this.scene.add(w.mesh);
      return w;
    };
    this.score = word(66, 1.62, { mono: true, hull: 4.2 });
    this.mult = word(23, 1.3, { mono: true, plain: true, hull: 2.6 });
    this.temp = word(25, 1.25, { mono: true, plain: true, hull: 2.8 });
    this.night = word(17, 1.2, { plain: true, hull: 2.4 });
    this.key = word(19, 1.25, { plain: true, hull: 2.6 });
    this.links = word(52, 1.7, { mono: true, plain: true, hull: 4 });
    this.pot = word(24, 1.3, { mono: true, plain: true, hull: 2.8 });
    this.mood = word(17, 1.2, { plain: true, hull: 2.4 });
    this.bossName = word(18, 1.2, { plain: true, hull: 2.4 });

    const toy = (geo: THREE.BufferGeometry, hull = 2.8): Toy => {
      const A = new THREE.Vector4();
      const B = new THREE.Vector4();
      const mesh = new THREE.Mesh(geo, material(TOY_V, TOY_F, { ...this.common, uA: { value: A }, uB: { value: B }, uHull: { value: hull }, uInk: { value: new THREE.Vector3(0.028, 0.008, 0.06) } }));
      mesh.frustumCulled = false;
      this.scene.add(mesh);
      return { mesh, A, B };
    };
    const eye = skin(eyeKit());
    for (let i = 0; i < 4; i++) this.eyes.push(toy(eye, 3.2));
    const win = skin(doorKit());
    for (let i = 0; i < 6; i++) this.windows.push(toy(win, 2));
    this.mine = toy(win, 3);
    this.maskToy = toy(skin(maskKit()), 2.6);
    this.car = toy(skin(carKit()), 2);
    this.glass = toy(skin(thermometer()), 3);
    this.rocketToy = toy(skin(rocket()), 3);
    this.fire = toy(skin(flame()), 0);
    this.fire.mesh.renderOrder = 3;
    this.mitts = [toy(skin(mitten(-1)), 3), toy(skin(mitten(1)), 3)];
    const btn = skin(buttonKit());
    for (let i = 0; i < 8; i++) this.buttons.push(toy(btn, 2.4));
    this.spark = toy(skin(ballKit()), 0);

    const g = (this.threads = new THREE.BufferGeometry());
    const verts = THREADS * (BITS + 1) * 2;
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(verts * 3), 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aSide', new THREE.BufferAttribute(new Float32Array(verts * 2), 2).setUsage(THREE.DynamicDrawUsage));
    const idx: number[] = [];
    for (let i = 0; i < THREADS; i++) for (let j = 0; j < BITS; j++) {
      const a = (i * (BITS + 1) + j) * 2;
      idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
    g.setIndex(idx);
    const lines = new THREE.Mesh(g, material(STRING_V, STRING_F, this.common, { side: THREE.DoubleSide, depthWrite: false }));
    lines.frustumCulled = false;
    lines.renderOrder = 2;
    this.scene.add(lines);
  }

  resize(w: number, h: number, pixels: THREE.Vector2): void {
    const k = clamp(Math.min(h / 900, w / 1420), 0.5, 2.4);
    this.W = w / k;
    this.H = h / k;
    this.cam.right = this.W;
    this.cam.bottom = -this.H;
    this.cam.updateProjectionMatrix();
    this.target.setSize(Math.round(pixels.x), Math.round(pixels.y));
    this.due = 0;
  }

  /** Compiles everything during the boot. */
  /** All shaders at once, in the background. */
  async warm(r: THREE.WebGLRenderer): Promise<void> {
    const t0 = performance.now();
    const old = r.getRenderTarget();
    r.setRenderTarget(this.target);
    // One by one, or Firefox makes a single long stop of them.
    const toys: Promise<void>[] = [];
    const seen = new Set<unknown>();
    this.scene.traverse((o) => {
      const m = (o as THREE.Mesh).material;
      if (!m || seen.has(m)) return;
      seen.add(m);
      toys.push(compiled(r, o, this.cam, this.scene));
    });
    r.setRenderTarget(null);
    const lay = compiled(r, this.layScene, this.cam, this.layScene);
    r.setRenderTarget(old);
    await Promise.all([...toys, lay]);
    Loom.times?.push(['toys', 0, 'all', Math.round(performance.now() - t0)]);
  }

  prime(r: THREE.WebGLRenderer): void {
    const s = this.state;
    const keep = { ...s };
    Object.assign(s, { on: true, night: 'Night 1', stops: Array.from({ length: 7 }, () => ({ lit: true, state: 'now' as const })), slip: true, slipKey: 'E', chain: 3, chainMode: 'on', pot: '12', mood: 'hot', boss: 'x', hp: 3, hpMax: 5, pane: true, boosting: true });
    this.pose(0.016);
    this.paint(r);
    Object.assign(s, keep);
    this.open.value = 0;
    this.reset();
  }

  /** Toys go back up, to come down again at the start of a run. */
  reset(): void {
    this.drops.forEach((d) => {
      d.x = 1.4;
      d.v = 0;
    });
    this.late = 0;
    this.chainPop.x = 0;
    this.paid = this.lost = 0;
    this.popped = [];
    this.hpWas = 0;
    this.full = [true, true];
  }

  // ---------------------------------------------------------------- things that happen

  /** A push to everything that hangs. */
  knock(x: number, y = 0): void {
    const k = this.state.calm ? 0.3 : 1;
    for (const s of [...this.digits, ...this.eyeSwing, ...this.paneSwing, this.mineSwing]) s.v += x * k * (0.7 + 0.6 * Math.abs(Math.sin(s.odd * 7.3)));
    if (y) for (const d of this.drops) d.v += y * k * (0.6 + Math.random() * 0.8);
  }

  kick(n: number): void {
    this.boil = 1;
    this.hop.v += 260 + Math.min(n, 14) * 26;
    this.knock((n % 2 ? 1 : -1) * 1.1);
  }

  link(n: number): void {
    this.chainPop.v += 7 + Math.min(n, 20) * 0.25;
    this.glance = Math.sign(Math.random() - 0.5) * 0.8;
    this.glanceAt = this.time + 0.35;
  }

  bank(points: number): void {
    this.paid = 1;
    this.heat = 1;
    this.hops.forEach((h, i) => setTimeout(() => (h.v += 5 + Math.min(8, points / 3000)), i * 38));
  }

  broken(): void {
    this.lost = 1;
  }

  crash(): void {
    this.knock((Math.random() < 0.5 ? -1 : 1) * 9, -2.6);
    this.hops.forEach((h) => (h.v -= 6 + Math.random() * 6));
  }

  slip(side: number): void {
    // The hand on that side goes first, if it has anything left to give.
    const i = side < 0 ? 0 : 1;
    this.wave[i] = 1;
  }

  // ---------------------------------------------------------------- drawing

  /** Called once per frame, after the dream. */
  draw(r: THREE.WebGLRenderer, dt: number): void {
    const s = this.state;
    this.late += dt;
    if (!s.on && this.open.value < 0.004) return;
    this.due -= dt;
    if (this.due <= 0) {
      this.pose(Math.min(this.late, 0.05));
      this.late = 0;
      this.due = 1 / 75;
      this.paint(r);
    }
    const clear = r.autoClear;
    r.autoClear = false;
    r.setRenderTarget(null);
    r.render(this.layScene, this.cam);
    r.autoClear = clear;
  }

  private paint(r: THREE.WebGLRenderer): void {
    const alpha = r.getClearAlpha();
    const auto = r.autoClear;
    r.autoClear = false;
    r.setRenderTarget(this.target);
    r.setClearAlpha(0);
    r.clear(true, true, false);
    r.render(this.scene, this.cam);
    r.setClearAlpha(alpha);
    r.autoClear = auto;
    r.setRenderTarget(null);
  }

  private dye(dt: number): void {
    const key = this.state.colors.join();
    if (key !== this.dyed) {
      this.dyed = key;
      this.state.colors.forEach((c, i) => (this.goal[i] as THREE.Vector3).copy(wool(c, i)));
    }
    const k = 1 - Math.exp(-3 * dt);
    this.C.forEach((c, i) => c.lerp(this.goal[i] as THREE.Vector3, k));
  }

  private thread(ax: number, ay: number, bx: number, by: number, sag = 0, wide = 1.7, z = -30): void {
    if (this.used >= THREADS) return;
    const P = this.threads.getAttribute('position').array as Float32Array;
    const S = this.threads.getAttribute('aSide').array as Float32Array;
    const base = this.used++ * (BITS + 1) * 2;
    const len = Math.hypot(bx - ax, by - ay);
    for (let j = 0; j <= BITS; j++) {
      const t = j / BITS;
      const x = lerp(ax, bx, t);
      const y = lerp(ay, by, t) - sag * 4 * t * (1 - t);
      const dx = bx - ax;
      const dy = by - ay - sag * 4 * (1 - 2 * t);
      const l = Math.hypot(dx, dy) || 1;
      for (const o of [0, 1]) {
        const i = base + j * 2 + o;
        const side = o ? 1 : -1;
        P[i * 3] = x + (-dy / l) * side * wide;
        P[i * 3 + 1] = y + (dx / l) * side * wide;
        P[i * 3 + 2] = z;
        S[i * 2] = side;
        S[i * 2 + 1] = t * len;
      }
    }
  }

  private put(t: Toy, x: number, y: number, z: number, size: number, rx = 0, ry = 0, rz = 0): void {
    t.mesh.visible = size > 0.001;
    t.mesh.position.set(x, y, z);
    t.mesh.scale.setScalar(Math.max(size, 0.001));
    t.mesh.rotation.set(rx, ry, rz);
  }

  private pose(dt: number): void {
    const s = this.state;
    const { W, H } = this;
    this.time += dt;
    const t = this.time;
    this.clock.value = t;
    this.open.value = damp(this.open.value, s.on ? 1 : 0, s.on ? 14 : 9, dt);
    this.dye(dt);
    this.used = 0;

    // What the car does, the strings do half a beat later.
    const soft = s.calm ? 0.35 : 1;
    const ax = clamp((s.vx - this.lastVx) / Math.max(dt, 0.001), -160, 160);
    this.lastVx = s.vx;
    this.gust = damp(this.gust, ax, 14, dt);
    const push = (o: number): number => (-this.gust * 0.11 + Math.sin(t * 1.3 + o) * 0.7 + Math.sin(t * 2.9 + o * 2.1) * 0.35) * soft;
    for (const w of [...this.digits, ...this.eyeSwing, ...this.paneSwing, this.mineSwing]) w.step(dt, push(w.odd), 1);
    const drop = (i: number): number => (this.drops[i] as Bounce).to(0, dt);
    this.boil = damp(this.boil, s.boosting ? 0.45 : 0, 3.2, dt);
    this.heat = damp(this.heat, 0, 2.6, dt);

    this.poseScore(dt, drop);
    this.poseEyes(dt, drop, W);
    this.poseTrack(dt, drop, W);
    this.poseGauges(dt, drop, W, H);

    const g = this.threads;
    for (const n of ['position', 'aSide']) (g.getAttribute(n) as THREE.BufferAttribute).needsUpdate = true;
    g.setDrawRange(0, this.used * BITS * 6);
  }

  private poseScore(dt: number, drop: (i: number) => number): void {
    const s = this.state;
    const t = this.time;
    const w = this.score;
    for (const i of w.set(s.score)) {
      // The last two run all the time; only the slow ones are worth a hop.
      if (i < w.count - 2) (this.hops[i] as Bounce).v += 3.4;
    }
    const fit = Math.min(1, (this.W * 0.3) / Math.max(w.width, 1));
    const left = 30;
    const top = 30;
    for (let i = 0; i < w.count; i++) {
      const sw = this.digits[i] as Swing;
      const h = w.hang[i] as Hang;
      const cx = left + (w.xs[i] as number) * fit;
      const long = (top + (i % 2) * 5) * (0.6 + 0.4 * fit) - drop(i) * 200;
      const pop = (this.hops[i] as Bounce).to(1, dt);
      h.x = cx + Math.sin(sw.a) * long;
      h.y = -Math.cos(sw.a) * long;
      h.roll = sw.a * 0.85;
      h.turn = sw.v * 0.12 + Math.sin(t * 0.9 + i * 1.3) * 0.16;
      h.size = fit;
      h.squash = clamp(pop, 0.6, 1.5);
      h.heat = this.heat;
      this.thread(cx, 4, h.x, h.y + 6 * fit, 0);
    }
    w.push();
    const low = -(top + 66 * fit + 30);
    const d = drop(12);
    // The multiplier leans on the score
    this.mult.set(s.mult);
    this.mult.row(left + 4, low - 4 + d * 300, 1);
    for (let i = 0; i < this.mult.count; i++) (this.mult.hang[i] as Hang).roll = Math.sin(t * 1.7 + i) * 0.05;
    this.mult.push();

    // Chain: a fat count, what is in the pot, and a burning fuse
    const on = s.chainMode !== 'off' && s.chain > 0;
    const paid = s.chainMode === 'paid';
    const lost = s.chainMode === 'lost';
    this.paid = paid ? Math.min(2, this.paid + dt) : 0;
    this.lost = lost ? Math.min(2, this.lost + dt) : 0;
    const size = this.chainPop.to(on ? 1 : 0, dt);
    const show = on || size > 0.02;
    for (const x of [this.links, this.pot, this.mood]) x.mesh.visible = show;
    this.spark.mesh.visible = false;
    if (!show) return;
    const up = paid ? Math.pow(clamp((this.paid - 1.25) * 2.2, 0, 1), 2) * 150 : 0;
    const y0 = low - 46 + up;
    const shrink = paid ? 1 - clamp((this.paid - 1.25) * 2.2, 0, 1) * 0.8 : 1;
    const k = clamp(size, 0, 1.6) * shrink;
    const paint = (x: Word, c: number): void => {
      ((x.mesh.material as THREE.ShaderMaterial).uniforms['uBody']!.value as THREE.Vector3).copy(rgb(c));
    };
    const tint = lost ? 0xff6a6a : paid ? 0xffe08a : s.chainColor;
    const fall = (i: number): number => (lost ? -Math.pow(Math.max(0, this.lost - 1 - i * 0.03), 2) * 1500 : 0);
    this.links.set(`×${Math.max(1, s.chain)}`);
    paint(this.links, tint);
    this.links.row(left + 2, y0, k);
    for (let i = 0; i < this.links.count; i++) {
      const h = this.links.hang[i] as Hang;
      h.roll = Math.sin(t * (6 + s.chain * 0.3) + i * 1.9) * Math.min(0.16, 0.03 + s.chain * 0.006) + (lost ? (i % 2 ? 1 : -1) * Math.max(0, this.lost - 1) * 3 : 0);
      h.y += fall(i) + Math.abs(Math.sin(t * 5 + i)) * Math.min(4, s.chain * 0.18);
      h.heat = clamp((s.chain - 12) / 25, 0, 0.8);
    }
    this.links.push();
    const px = left + 20 + this.links.width * k;
    this.pot.set(s.pot);
    paint(this.pot, tint);
    this.pot.row(px, y0 - 5, k);
    this.mood.set(s.mood || (paid ? 'paid' : ''));
    paint(this.mood, tint);
    this.mood.row(px, y0 - 37, k);
    for (const x of [this.pot, this.mood]) {
      for (let i = 0; i < x.count; i++) (x.hang[i] as Hang).y += fall(i + 3);
      x.push();
    }
    this.mood.mesh.visible = this.mood.count > 0;
    if (s.chainMode === 'on') {
      const fy = y0 - 66;
      const full = 190;
      const end = left + 6 + full * clamp(s.fuse, 0, 1);
      this.thread(left + 6, fy, end, fy, 3 * s.fuse, 2.6, 4);
      this.put(this.spark, end, fy, 12, 7 + Math.sin(t * 60) * 2);
    }
  }

  private poseEyes(dt: number, drop: (i: number) => number, W: number): void {
    const s = this.state;
    const t = this.time;
    const R = 29;
    const step = R * 2.7;
    // They watch the road, and now and then each other.
    if (t > this.glanceAt) {
      this.glance = Math.random() < 0.3 ? (Math.random() - 0.5) * 1.3 : 0;
      this.glanceAt = t + 0.5 + Math.random() * 2.2;
    }
    if (t > this.blinkAt) {
      this.blink = 1;
      this.blinkAt = t + 1.6 + Math.random() * 4;
    }
    this.blink = Math.max(0, this.blink - dt * 7);
    this.lookX = damp(this.lookX, clamp(s.steer * 0.62 + this.glance * 0.5, -0.8, 0.8), 13, dt);
    this.lookY = damp(this.lookY, -0.16 - clamp(s.speed / 900, 0, 0.12), 6, dt);
    const last = s.lucidity === 1;
    const lift = s.point === 'eyes' ? 1.22 + Math.sin(t * 7) * 0.08 : 1;
    this.eyes.forEach((e, i) => {
      if (i >= s.eyes) {
        e.mesh.visible = false;
        return;
      }
      const sw = this.eyeSwing[i] as Swing;
      const open = i < s.lucidity;
      const cx = W - 48 - (s.eyes - 1 - i) * step * (lift > 1 ? 1.12 : 1);
      const long = 46 + (i % 2) * 20 + (open ? 0 : -8) - drop(13 + i) * 220;
      const x = cx + Math.sin(sw.a) * long;
      const y = -Math.cos(sw.a) * long;
      const lid = (this.lid[i] as Bounce).to(open ? 1 : 0, dt);
      const nod = open ? (last ? 0.12 * Math.sin(t * 23) : 0.08 * Math.sin(t * 0.8 + i * 2)) : 0;
      const tired = open ? 0.13 + 0.10 * Math.sin(t * 0.5 + i * 1.7) - (last ? 0.2 : 0) : 0;
      const shut = open ? Math.sin(Math.min(1, this.blink) * Math.PI) : 0;
      const o = clamp(lid - tired * lid, 0, 1.15) * (1 - shut * 0.95);
      e.A.set(this.lookX * 0.9 + (open ? 0 : 0), this.lookY, 0.8, last ? 0.16 : 0.27 + 0.03 * Math.sin(t * 2 + i));
      // Lids: the upper goes up and back, the lower a little down.
      e.B.set(last && open ? 1 : 0.15 * (3 - s.lucidity), -0.12 + o * 1.0, 0.12 - o * 0.62, open ? 0 : clamp(1 - lid * 6, 0, 1));
      this.put(e, x, y - R * lift, 20 - i, R * lift * (s.wild ? 1.08 + 0.05 * Math.sin(t * 20 + i) : 1), nod * 0.4, sw.v * 0.05, sw.a * 0.9 + (open ? 0 : 0.12 * (i % 2 ? 1 : -1)));
      this.thread(cx, 4, x, y + 2);
    });

    // This dream's window hangs under them
    const pane = s.pane;
    const w = this.mine;
    if (!pane) w.mesh.visible = false;
    else {
      const sw = this.mineSwing;
      const cx = W - 48;
      const long = 46 + ((s.eyes - 1) % 2) * 20 + R * 2 + 34 - drop(18) * 320;
      const beat = s.near && !s.lit ? 1.12 + 0.1 * Math.sin(t * 9) : s.lit ? 1.08 : 1;
      const x = cx + Math.sin(sw.a * 0.7) * long * 0.7;
      const y = -long;
      w.A.set(damp(w.A.x, s.lit ? 1 : 0, 7, dt), s.near ? 1 : 0, 0, 0);
      w.B.x = 3;
      this.put(w, x, y - 22, 14, 17.5 * beat, 0, sw.v * 0.08 + Math.sin(t * 0.8) * 0.15, sw.a * 0.7);
      this.thread(cx, -(46 + ((s.eyes - 1) % 2) * 20 + R * 2) + 4, x, y - 22 + 19 * beat);
    }
  }

  private poseTrack(dt: number, drop: (i: number) => number, W: number): void {
    const s = this.state;
    const t = this.time;
    const n = s.stops.length;
    const span = Math.min(430, W * 0.29);
    const cx = W / 2 + 18;
    const d = drop(19) * 190;
    const line = (u: number): [number, number] => [cx + (u - 0.5) * span, -15 - 58 * u * (1 - u) * 1.0 + d];
    this.night.mesh.visible = n > 0;
    this.car.mesh.visible = n > 0;
    this.maskToy.mesh.visible = n > 0;
    const pop = this.nowPop.to(1, dt);
    if (n > 0) {
      const [ax, ay] = line(-0.13);
      const [bx, by] = line(1.13);
      void ay;
      void by;
      this.thread(ax, 6 + d, bx, 6 + d, 25, 2, -40);
      const sag = (u: number): number => {
        const q = (u + 0.13) / 1.26;
        return 6 + d - 25 * 4 * q * (1 - q);
      };
      this.night.set(s.night);
      this.night.row(line(1)[0] + 34, -16 + d);
      void ax;
      for (let i = 0; i < this.night.count; i++) {
        const h = this.night.hang[i] as Hang;
        h.y += Math.sin(t * 1.5 + i * 0.8) * 1.6;
        h.roll = Math.sin(t * 1.1 + i * 1.3) * 0.06;
      }
      this.night.push();
      for (let i = 0; i < n - 1; i++) {
        const toy = this.windows[i] as Toy;
        const st = s.stops[i] as ToyState['stops'][number];
        const u = i / (n - 1);
        const [x] = line(u);
        const y = sag(u);
        const sw = this.paneSwing[i] as Swing;
        const now = st.state === 'now';
        const size = (now ? 14.5 * pop : 9.6) * (st.state === 'past' && !st.lit ? 0.9 : 1);
        const hx = x + Math.sin(sw.a) * 12;
        const hy = y - 9;
        toy.A.set(damp(toy.A.x, st.lit ? 1 : 0, 6, dt), now && !st.lit ? 1 : 0, 0, 0);
        toy.B.x = i;
        this.put(toy, hx + Math.sin(sw.a) * size, hy - size * 1.15, 10 + (now ? 6 : 0), size, 0, Math.sin(t * 0.7 + i) * 0.2 + sw.v * 0.05, sw.a);
        this.thread(x, y, hx, hy + 1, 0, 1.4, -36);
      }
      const mx = line(1)[0];
      const my = sag(1);
      const boss = s.hpMax > 0;
      this.maskToy.A.x = damp(this.maskToy.A.x, boss || s.at > 0.96 ? 1 : 0, 5, dt);
      const ms = 17 * (boss ? 1.25 + 0.06 * Math.sin(t * 5) : 1);
      const msw = this.paneSwing[6] as Swing;
      this.put(this.maskToy, mx + Math.sin(msw.a) * 16, my - 10 - ms, 18, ms, 0, Math.sin(t * 0.6) * 0.3, msw.a);
      this.thread(mx, my, mx + Math.sin(msw.a) * 8, my - 10, 0, 1.4, -36);
      // His car on the washing line
      const u = clamp(s.at, 0, 1);
      const slope = (sag(u + 0.01) - sag(u - 0.01)) / (span * 0.02);
      this.put(this.car, line(u)[0], sag(u) + 8.5 + Math.abs(Math.sin(t * 9)) * 1.2, 30, 9.5, 0, 0.5, Math.atan(slope));
    } else for (const w of this.windows) w.mesh.visible = false;

    // Whoever it is, it is held together by buttons
    const boss = s.hpMax > 0;
    this.bossName.mesh.visible = boss;
    if (boss && this.hpWas > s.hp) for (let i = s.hp; i < this.hpWas; i++) this.popped[i] = { t: 0, vx: (Math.random() - 0.5) * 320 };
    if (boss) this.hpWas = s.hp;
    const by = n > 0 ? -92 : -34;
    if (boss) {
      this.bossName.set(s.boss);
      this.bossName.row(W / 2 - this.bossName.width / 2, by);
      for (let i = 0; i < this.bossName.count; i++) (this.bossName.hang[i] as Hang).y += Math.sin(t * 2 + i * 0.7) * 1.5;
      this.bossName.push();
    }
    this.buttons.forEach((b, i) => {
      const gone = this.popped[i];
      if (!boss || i >= s.hpMax || (i >= s.hp && !gone)) {
        b.mesh.visible = false;
        return;
      }
      const gap = Math.min(36, 230 / s.hpMax);
      let x = W / 2 + (i - (s.hpMax - 1) / 2) * gap;
      let y = by - 44 + Math.sin(t * 2.4 + i) * 1.5;
      let z = Math.sin(t * 1.3 + i * 1.8) * 0.3;
      if (gone) {
        gone.t += dt;
        x += gone.vx * gone.t;
        y += 240 * gone.t - 900 * gone.t * gone.t;
        z += gone.t * 12;
        if (y < -this.H) {
          b.mesh.visible = false;
          return;
        }
      }
      b.A.x = i % 2;
      this.put(b, x, y, 26, 13, 0, gone ? gone.t * 9 : Math.sin(t + i) * 0.25, z);
    });
    if (!boss) this.popped = [];
  }

  private poseGauges(dt: number, drop: (i: number) => number, W: number, H: number): void {
    const s = this.state;
    const t = this.time;
    // Thermometer, bottom left
    const hot = clamp(s.fever, 0, 1);
    const shiver = s.calm ? 0 : s.wild ? 1 : Math.max(0, hot - 0.6) * 1.2;
    const gk = s.point === 'fever' ? 1.2 + Math.sin(t * 7) * 0.06 : 1;
    const gx = 58;
    const gy = -H + 62 - drop(20) * 260;
    this.glass.A.set(TUBE.low + (TUBE.top - 26 - TUBE.low) * (s.wild ? 1 : hot), s.wild ? 1 : hot, s.wild ? 1 : 0, 0.4 + hot);
    this.glass.B.set(TUBE.low, (TUBE.top - 26 - TUBE.low) / 5, TUBE.bulb, 0);
    this.put(this.glass, gx + Math.sin(t * 47) * shiver * 1.6, gy + Math.sin(t * 61) * shiver * 1.2, 10, gk, 0, Math.sin(t * 0.7) * 0.22, Math.sin(t * 0.9) * 0.03 + this.gust * -0.0006);
    this.temp.set(s.temp);
    ((this.temp.mesh.material as THREE.ShaderMaterial).uniforms['uBody']!.value as THREE.Vector3).copy(rgb(s.wild ? 0xfff36b : hot > 0.6 ? 0xff8a66 : hot > 0.3 ? 0xffcf8a : 0xfff3df));
    this.temp.row(gx + 38, gy + 14);
    for (let i = 0; i < this.temp.count; i++) {
      const h = this.temp.hang[i] as Hang;
      h.y += Math.sin(t * (1.6 + hot * 9) + i * 1.1) * (1.2 + hot * 1.6);
      h.roll = Math.sin(t * 1.9 + i * 2) * (0.04 + hot * 0.08);
    }
    this.temp.push();

    // Rocket, bottom right
    const rk = s.point === 'boost' ? 1.2 + Math.sin(t * 7) * 0.06 : 1;
    const jump = this.hop.to(0, dt);
    const buzz = s.calm ? 0 : this.boil;
    const rx = W - 66 + Math.sin(t * 71) * buzz * 1.8;
    const ry = -H + 58 + jump + Math.sin(t * 1.4) * 3 + (s.boosting ? 9 : 0) - drop(21) * 280;
    const lean = clamp(-s.steer * 0.1 - this.gust * 0.0008, -0.2, 0.2) + Math.sin(t * 0.8) * 0.025;
    this.rocketToy.A.set(clamp(s.boost, 0, 1), this.boil, s.flat ? 1 : 0, 0);
    this.rocketToy.B.set(ROCKET.low, ROCKET.high - ROCKET.low, 0, 0);
    const squash = clamp(1 + this.hop.v * 0.0005, 0.86, 1.2);
    this.put(this.rocketToy, rx, ry, 10, rk, 0, Math.sin(t * 0.6) * 0.3, lean);
    this.rocketToy.mesh.scale.set(rk / Math.sqrt(squash), rk * squash, rk / Math.sqrt(squash));
    const burn = clamp(this.boil * 1.3, 0, 1);
    this.fire.A.y = burn;
    this.put(this.fire, rx + Math.sin(lean) * 8, ry - 6 * rk, 6, burn > 0.03 ? 1 : 0, 0, 0, lean);
    this.fire.mesh.scale.set(13 * rk, 48 * rk, 13 * rk);

    // Two hands, up from under the bed
    const S = 31;
    this.mitts.forEach((m, i) => {
      const have = clamp(s.charge - i, 0, 1);
      if (have >= 1 && !this.full[i]) (this.rise[i] as Bounce).v += 5;
      this.full[i] = have >= 1;
      this.wave[i] = Math.max(0, (this.wave[i] as number) - dt * 1.6);
      const y = (this.rise[i] as Bounce).to(s.slip ? 0.18 + have * (have >= 1 ? 0.82 : 0.5) : -0.6, dt);
      const x = W - 168 - (1 - i) * 74;
      const hi = Math.sin(t * 2.1 + i * 2.2) * 0.09 + Math.sin(t * 17) * 0.35 * (this.wave[i] as number);
      m.A.set(have, i, 0, 0);
      this.put(m, x, -H - 34 + y * 78, 14, S, 0, Math.sin(t * 0.9 + i) * 0.25, hi + (i ? -0.1 : 0.1));
      m.mesh.visible = y > -0.5;
    });
    this.key.mesh.visible = s.slip && s.slipKey !== '';
    if (this.key.mesh.visible) {
      this.key.set(s.slipKey.slice(0, 8));
      this.key.row(W - 168 - 74 - 40 - this.key.width, -H + 44);
      for (let i = 0; i < this.key.count; i++) (this.key.hang[i] as Hang).y += Math.sin(t * 1.8 + i) * 1.4;
      this.key.push();
    }
  }

  dispose(): void {
    this.target.dispose();
    this.scene.traverse((o) => {
      const m = o as THREE.Mesh;
      m.geometry?.dispose();
      (m.material as THREE.Material | undefined)?.dispose?.();
    });
    this.lay.geometry.dispose();
    (this.lay.material as THREE.Material).dispose();
  }
}

const tmp = new THREE.Color();
/** Linear light, for a shader that does its own sums. */
function rgb(c: number): THREE.Vector3 {
  tmp.set(c);
  return new THREE.Vector3(tmp.r, tmp.g, tmp.b);
}

/** A dream's colour as wool: never too pale to see, never too dark to like. */
function wool(c: number, i: number): THREE.Vector3 {
  const hsl = { h: 0, s: 0, l: 0 };
  tmp.set(c).getHSL(hsl, THREE.SRGBColorSpace);
  if (hsl.s < 0.12) hsl.h = [0.9, 0.11, 0.53][i] as number;
  tmp.setHSL(hsl.h, clamp(hsl.s, 0.62, 0.95), clamp(hsl.l, 0.56, 0.7), THREE.SRGBColorSpace);
  return new THREE.Vector3(tmp.r, tmp.g, tmp.b);
}
