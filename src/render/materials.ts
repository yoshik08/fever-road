import * as THREE from 'three';
import { BEND, COMMON, INSTANCE, NOISE, SHADE } from './glsl';

export type Uniforms = Record<string, THREE.IUniform>;
export type Blend = 'opaque' | 'add' | 'alpha';

export interface MatOptions {
  uniforms: Uniforms;
  level: number;
  /** Road height GLSL, body of `float roadY(vec2 p)`; p = (x, s). */
  roadY: string;
  blend?: Blend;
  double?: boolean;
  flat?: boolean;
  /** The sun throws real shadows in this world. */
  shade?: boolean;
  /** Lies under everything, so it is not in the map of the shadows itself. */
  ground?: boolean;
  /** Smooth roads show what stands on them. */
  mirror?: boolean;
}

/**
 * How the lit door comes apart: planks along a grid this wide, split at this height, with a sill below and light (`aMat.z`) that just goes out.
 * `DEFAULT_SKINS.memory` in world.ts cuts its boards along the same lines. Whoever changes one of these numbers changes both.
 */
export const PLANKS = { wide: 0.41, split: 1.9, sill: 0.125, glow: 0.3, size: 1.38 } as const;

const VARY = /* glsl */ `
varying vec3 vW;varying vec3 vN;varying vec3 vR;varying vec3 vL;varying vec3 vC;varying vec4 vM;varying vec4 vSd;varying vec4 vU;
`;

const head = (_o: MatOptions): string =>
  `precision highp float;precision highp int;\n${NOISE}${COMMON}`;

const vertexHead = (o: MatOptions): string =>
  `${head(o)}${BEND}${VARY}\nfloat curlAt(float s){return uCurl;}\nfloat roadY(vec2 p){${o.roadY}}\n`;

/** Derivatives only exist in fragment shaders, so helpers that use them hide behind this. */
const fragHead = (o: MatOptions): string => `#define FRAG\n${head(o)}`;
const fragmentHead = (o: MatOptions): string => `${fragHead(o)}${SHADE}${VARY}\n`;

/**
 * Graphics drivers remember every shader they have ever compiled, so on a machine that has run the tests before, no world is ever new. With
 * `?debug=1&salt=<number>` every shader is a little different from all others, and the first time through a dream can be measured.
 */
const SALT = ((): string => {
  const q = new URLSearchParams(location.search);
  const n = Number(q.get('salt') ?? 0);
  return __WORKSHOP__ && q.get('debug') === '1' && n > 0 ? (n % 1e6).toFixed(3) : '';
})();

function make(o: MatOptions, vertexShader: string, fragmentShader: string, extra: Uniforms = {}): THREE.ShaderMaterial {
  const blend = o.blend ?? 'opaque';
  const m = new THREE.ShaderMaterial({
    vertexShader: SALT ? vertexShader.replace(/\}\s*$/, `gl_Position.x+=${SALT}*1e-10;}`) : vertexShader,
    fragmentShader: SALT ? fragmentShader.replace(/\}\s*$/, `gl_FragColor.r+=${SALT}*1e-10;}`) : fragmentShader,
    defines: { QL: o.level, ...(o.shade && blend !== 'add' ? { SUNMAP: 1, FINE: 1 } : {}), ...(o.ground ? { GROUND: 1 } : {}), ...(o.mirror ? { MIRROR: 1 } : {}) },
    side: o.double || blend !== 'opaque' ? THREE.DoubleSide : THREE.FrontSide,
    transparent: blend !== 'opaque',
    depthWrite: blend === 'opaque',
  });
  if (blend !== 'opaque') {
    // One premultiplied mode covers both additive and alpha blending.
    m.blending = THREE.CustomBlending;
    m.blendSrc = THREE.OneFactor;
    m.blendDst = THREE.OneMinusSrcAlphaFactor;
    m.blendSrcAlpha = THREE.OneFactor;
    m.blendDstAlpha = THREE.OneMinusSrcAlphaFactor;
  }
  m.toneMapped = false;
  m.uniforms = { ...o.uniforms, ...extra };
  return m;
}

const SURF_INIT = /* glsl */ `
  Surf o;o.alb=vC;o.metal=vM.x;o.rough=vM.y;o.emi=vC*vM.z;o.irid=vM.w;o.ao=1.;o.edge=0.;o.fog=1.;o.alpha=1.;
  o.r=vR;o.l=vL;o.sd=vSd;o.u=vU;o.w=vW;o.v=normalize(uCam-vW);
`;

const NORMAL = (flat: boolean, own = false): string =>
  // In the picture in the road left and right are swapped, and so are front and back. three.js knows for all but the car.
  flat ? 'o.n=normalize(cross(dFdx(vW),dFdy(vW)));if(dot(o.n,o.v)<0.)o.n=-o.n;' : own ? 'o.n=normalize(vN);if(gl_FrontFacing==(uFlip<0.))o.n=-o.n;' : 'o.n=normalize(vN);if(!gl_FrontFacing)o.n=-o.n;';

const OUT = (blend: Blend): string =>
  blend === 'opaque'
    ? 'gl_FragColor=vec4(safe(applyFog(c,vW,o.fog)),1.);'
    : blend === 'add'
      ? 'float fd=length(vW-uCam)*uFogP.x;gl_FragColor=vec4(safe(c*o.alpha*exp(-fd*sqrt(fd)*o.fog)),0.);'
      : 'gl_FragColor=vec4(safe(applyFog(c,vW,o.fog))*o.alpha,o.alpha);';

/** Scenery: static instances that wrap forward on the GPU. */
export function propMaterial(o: MatOptions & { bendy?: boolean; steady?: boolean }, vert: string, frag: string, lib: string, extra: Uniforms): THREE.ShaderMaterial {
  return make(
    o,
    `${vertexHead(o)}${INSTANCE}
attribute vec3 aCol;attribute vec4 aMat;
${lib}
void propV(inout vec3 p,inout vec3 n,inout vec4 a,vec4 sd,inout vec4 u){${vert}}
void main(){
  vec4 a=iA;float L=uLoop.x;
  float k=floor((uCar.z-uLoop.y-a.x)/L)+1.;
  a.x+=k*L;
  vec4 sd=vec4(iB.yzw,h21(vec2(k*7.13,iA.x*.37+iA.y)));
  float ahead=a.x-uCar.z,end=L-uLoop.y;
  float grow=${o.steady ? '1.' : '1.-smoothstep(end-min(70.,L*.25),end-6.,ahead)'};
  vec3 p=position,n=normal;vec4 u=vec4(0.);vC=aCol;vM=aMat;vL=position;vSd=sd;
  propV(p,n,a,sd,u);
  p*=a.w*grow;
  float cy=cos(iB.x),sy=sin(iB.x);
  p.xz=vec2(p.x*cy+p.z*sy,-p.x*sy+p.z*cy);n.xz=vec2(n.x*cy+n.z*sy,-n.x*sy+n.z*cy);
  vR=vec3(a.y+p.x,a.z+p.y,a.x-p.z);
  vN=n;vW=${o.bendy ? 'bend(vR,vN)' : 'plant(a.yzx,p,vN)'};vU=u;
  vec3 at=vW;if(uFlip<0.){vec3 z=n;at=${o.bendy ? 'bend(vR*vec3(1.,-1.,1.),z)' : 'plant(a.yzx*vec3(1.,-1.,1.),p*vec3(1.,-1.,1.),z)'};}
  gl_Position=projectionMatrix*viewMatrix*vec4(at,1.);
}`,
    `${fragmentHead(o)}${lib}
void propF(inout Surf o){${frag}}
void main(){${SURF_INIT}${NORMAL(o.flat ?? false)}propF(o);vec3 c=light(o,normalize(o.n),o.v);${OUT(o.blend ?? 'opaque')}}`,
    extra,
  );
}

/** Obstacles and pickups. `iB` = scale, seed, seconds since hit (or -1), tag. */
export function entityMaterial(o: MatOptions, hazard: boolean | 'planks', vert: string, frag: string, lib: string, extra: Uniforms): THREE.ShaderMaterial {
  return make(
    o,
    `${vertexHead(o)}${INSTANCE}
attribute vec3 aCol;attribute vec4 aMat;
${lib}
void skinV(inout vec3 p,inout vec3 n,inout vec4 a,vec4 b,inout vec4 u){${vert}}
void main(){
  vec4 a=iA;vec3 p=position,n=normal;vec4 u=vec4(0.);vC=aCol;vM=aMat;vL=position;vSd=vec4(iB.yzw,iB.x);
  skinV(p,n,a,iB,u);
  float age=max(iB.z,0.);
  ${hazard === 'planks'
    // Wood: long pieces, thrown forwards and to the sides, tumbling. The light over it just goes out.
    ? `if(iB.z>=0.){if(position.y<${PLANKS.sill}||aMat.z>${PLANKS.glow})p*=0.;else{float up=step(${PLANKS.split},position.y);vec3 c=vec3(floor(position.x/${PLANKS.wide}+.5)*${PLANKS.wide},mix(.98,2.65,up),0.);vec3 h=h33(vec3(c.x*3.1+7.,up*5.+iB.y*9.,iB.y*3.));float t=age;vec3 q=p-c*${PLANKS.size};float a1=(h.x-.5)*20.*t,a2=(h.y-.25)*24.*t;q.yz=rot(a2)*q.yz;n.yz=rot(a2)*n.yz;q.xy=rot(a1)*q.xy;n.xy=rot(a1)*n.xy;p=c*${PLANKS.size}+q*(1.-smoothstep(.10,.40,t));p.x+=(c.x*6.+(h.z-.5)*7.)*t;p.y+=(3.+8.*h.x)*t-15.*t*t;p.z-=(52.+38.*h.y)*t;}}`
    : hazard
    ? `if(iB.z>=0.){vec3 d=h33(floor(position*1.7)+iB.y*9.)-.5;p+=d*age*vec3(16.,12.,10.)+n*age*3.;p.y+=age*5.-age*age*13.;p*=max(0.,1.-age*mix(2.4,30.,uCalm));}`
    : `if(iB.z>=0.){float q=sat(age*mix(2.6,16.,uCalm));p=p*(1.+q*1.4)*(1.-q);p.xz=rot(q*5.)*p.xz;p.y+=q*2.2;}`}
  p*=iB.x;
  float cy=cos(a.w),sy=sin(a.w);
  p.xz=vec2(p.x*cy+p.z*sy,-p.x*sy+p.z*cy);n.xz=vec2(n.x*cy+n.z*sy,-n.x*sy+n.z*cy);
  float high=roadY(vec2(a.y,a.x));
  vR=vec3(a.y+p.x,a.z+p.y+high,a.x-p.z);
  vN=n;vW=bend(vR,vN);vU=u;
  gl_Position=projectionMatrix*viewMatrix*vec4(uFlip<0.?bend(vec3(vR.x,high*2.-vR.y,vR.z)):vW,1.);
}`,
    `${fragmentHead(o)}${lib}
void skinF(inout Surf o){${frag}}
void main(){${SURF_INIT}${NORMAL(o.flat ?? false)}o.fog=.72;skinF(o);vec3 N=normalize(o.n);vec3 c=light(o,N,o.v);
  // What has been hit glows for a moment, but it still has to look like what it was, and in calm mode it hardly glows at all.
  ${hazard === true
    ? `float rim=pow(1.-sat(dot(N,o.v)),2.2);c+=uHaz*(rim*1.5+.07)*(.85+.15*uBeat.x*(1.-uCalm));if(vSd.y>=0.)c=mix(c,c*.45,uCalm)+uHaz*mix(.6,0.,uCalm)*(1.-sat(vSd.y*2.));`
    : `float rim=pow(1.-sat(dot(N,o.v)),2.);c+=o.alb*rim*.6;`}
  ${OUT(o.blend ?? 'opaque')}}`,
    extra,
  );
}

/** One-off object placed by `modelMatrix`. The car uses this with animated parts. */
export function objectMaterial(o: MatOptions, car: boolean, vert: string, frag: string, lib: string, extra: Uniforms): THREE.ShaderMaterial {
  return make(
    o,
    `${head(o)}${VARY}
attribute vec3 aCol;attribute vec4 aMat;
${car ? 'attribute vec4 aSpin;uniform vec4 uParts;uniform float uMorph;uniform mat4 uGlass;' : ''}
${lib}
void objV(inout vec3 p,inout vec3 n,inout vec4 u){${vert}}
void main(){
  vec3 p=position,n=normal;vec4 u=vec4(0.);vC=aCol;vM=aMat;vL=position;vSd=vec4(0.);
  ${car ? CAR_PARTS : ''}
  objV(p,n,u);
  ${car ? `if(uMorph<1.){float m=1.-uMorph;vec3 d=h33(floor(position*2.3))-.5;p+=d*m*m*7.+n*m*.4;p.xy=rot(m*m*4.)*p.xy;}` : ''}
  vec4 w=modelMatrix*vec4(p,1.);
  vR=p;vW=w.xyz;vN=normalize(mat3(modelMatrix)*n);vU=u;
  ${car ? 'if(uFlip<0.)w=uGlass*w;' : ''}
  gl_Position=projectionMatrix*viewMatrix*w;
}`,
    `${fragmentHead(o)}${lib}${car ? 'uniform vec4 uParts;uniform float uMorph;uniform float uGhost;' : ''}
void objF(inout Surf o){${frag}}
void main(){${SURF_INIT}${NORMAL(o.flat ?? false, car)}objF(o);vec3 N=normalize(o.n);vec3 c=light(o,N,o.v);
  ${car
    ? `// Always readable: a soft fill from behind the camera and a rim in the accent colour.
  float nv=sat(dot(N,o.v));c+=o.alb*(1.-o.metal*.6)*nv*.16;c+=uAcc*pow(1.-nv,3.)*(.2+uDrive.w*.6);
  if(uGhost>0.){float g=.5+.5*sin(uTime*mix(26.,7.,uCalm)+vL.z*3.);c=mix(c,c*.35+uAcc*(.4+pow(1.-nv,1.5)),uGhost*g*.5);}
  if(uMorph<1.)c+=uAcc*3.*(1.-uMorph);
  o.fog=.25;`
    : ''}
  ${OUT(o.blend ?? 'opaque')}}`,
    extra,
  );
}

export const LAMPS = 5;
export const OCCLUDERS = 12;
export const BONES = 22;

/**
 * Film sets: the usual sky light plus a handful of real lamps, with soft shadows and contact darkening from spheres
 * that stand in for people and furniture. No shadow maps, so a set costs what a street lamp costs.
 */
const STAGE = /* glsl */ `
uniform vec4 uLampP[${LAMPS}]; // xyz, range
uniform vec4 uLampC[${LAMPS}]; // rgb, softness of the source
uniform vec4 uLampD[${LAMPS}]; // direction, cosine of the cone or -2
uniform vec4 uOcc[${OCCLUDERS}];
float shade(vec3 P,vec3 L,float soft){
  vec3 d=L-P;float len=length(d);d/=len;float s=1.;
  for(int i=0;i<${OCCLUDERS};i++){vec4 o=uOcc[i];if(o.w<=0.)continue;vec3 c=o.xyz-P;float t=clamp(dot(c,d),0.,len);float q=length(c-d*t);
    float pen=soft*t/max(len-t,.15);float k=smoothstep(o.w*.8-pen,o.w*1.02+pen,q);k=mix(1.,k,smoothstep(o.w*.2,o.w*1.1,t));s*=mix(.06,1.,k);}
  return s;}
float hug(vec3 P,vec3 N){float a=1.;
  for(int i=0;i<${OCCLUDERS};i++){vec4 o=uOcc[i];if(o.w<=0.)continue;vec3 c=o.xyz-P;float d=max(length(c),o.w*.98);float k=o.w*o.w/(d*d);a*=1.-sat(dot(N,c/d)*.65+.35)*min(k,.92)*.8;}
  return a;}
vec3 lamps(Surf o,vec3 N,vec3 V,float own){
  vec3 sum=vec3(0.);float nv=max(dot(N,V),0.);vec3 f0=mix(vec3(.045),o.alb,o.metal);float a=max(o.rough*o.rough,.006);
  for(int i=0;i<${LAMPS};i++){vec4 p=uLampP[i];if(p.w<=0.)continue;vec3 d=p.xyz-o.w;float r=length(d);vec3 L=d/r;
    float at=sat(1.-pow(r/p.w,4.));at=at*at/(r*r*.35+.35);
    vec4 q=uLampD[i];if(q.w>-1.5)at*=smoothstep(q.w,mix(q.w,1.,.45),dot(-L,q.xyz));
    if(at<.0008)continue;
    float sh=own>.5?shade(o.w,p.xyz,uLampC[i].w):1.;
    float nl=dot(N,L);float wr=sat(nl*.78+.22);wr*=wr;
    vec3 warm=mix(vec3(1.),vec3(1.25,.82,.72),(1.-smoothstep(0.,.5,nl))*(1.-o.metal)*.7);
    vec3 H=normalize(L+V);float nh=max(dot(N,H),0.);float dd=nh*nh*(a*a-1.)+1.;float sp=min(a*a/(PI*dd*dd)*.25*sat(nl*3.),30.);
    vec3 F=f0+(1.-f0)*pow(1.-sat(dot(H,V)),5.);
    sum+=uLampC[i].rgb*at*sh*(o.alb*(1.-o.metal)*wr*warm+F*sp);}
  return sum;}
`;

/** One thing on a film set, or with `bones` a puppet. */
export function stageMaterial(o: MatOptions, bones: boolean, vert: string, frag: string, lib: string, extra: Uniforms): THREE.ShaderMaterial {
  return make(
    o,
    `${head(o)}${VARY}
attribute vec3 aCol;attribute vec4 aMat;
${bones ? `attribute vec3 aBone;uniform mat4 uBones[${BONES}];` : ''}
${lib}
void objV(inout vec3 p,inout vec3 n,inout vec4 u){${vert}}
void main(){
  vec3 p=position,n=normal;vec4 u=vec4(0.);vC=aCol;vM=aMat;vL=position;vSd=vec4(0.);
  objV(p,n,u);
  ${bones ? 'mat4 B=uBones[int(aBone.x+.5)]*(1.-aBone.z)+uBones[int(aBone.y+.5)]*aBone.z;p=(B*vec4(p,1.)).xyz;n=mat3(B)*n;' : ''}
  vec4 w=modelMatrix*vec4(p,1.);
  vR=p;vW=w.xyz;vN=normalize(mat3(modelMatrix)*n);vU=u;
  gl_Position=projectionMatrix*viewMatrix*w;
}`,
    `${fragmentHead(o)}${STAGE}${lib}
void objF(inout Surf o){${frag}}
void main(){${SURF_INIT}${NORMAL(o.flat ?? false)}objF(o);vec3 N=normalize(o.n);
  o.ao*=${bones ? 'mix(1.,hug(o.w,N),.35)' : 'hug(o.w,N)'};
  vec3 c=light(o,N,o.v)+lamps(o,N,o.v,${bones ? '0.' : '1.'})*mix(1.,o.ao,.5);${OUT(o.blend ?? 'opaque')}}`,
    extra,
  );
}

const CAR_PARTS = /* glsl */ `
  float k=aSpin.w;vec3 v=aSpin.xyz;
  if(k>.5){
    vec3 q=p-v;
    if(k<1.5){q.yz=rot(-uParts.x)*q.yz;n.yz=rot(-uParts.x)*n.yz;}
    else if(k<2.5){q.yz=rot(-uParts.x)*q.yz;n.yz=rot(-uParts.x)*n.yz;q.xz=rot(uParts.y)*q.xz;n.xz=rot(uParts.y)*n.xz;}
    else if(k<3.5){float a=sin(uTime*14.)*(.25+uParts.z*.6)*sign(v.x+1e-4);q.xy=rot(a)*q.xy;n.xy=rot(a)*n.xy;}
    else if(k<4.5){q.xy=rot(uTime*22.)*q.xy;n.xy=rot(uTime*22.)*n.xy;}
    else if(k<5.5){q.y+=sin(uTime*9.+v.z*2.+v.x)*.09;}
    else if(k<6.5){float a=sin(uParts.x*.42+v.z*2.1+step(0.,v.x)*PI)*.75;q.yz=rot(a)*q.yz;n.yz=rot(a)*n.yz;}
    else if(k<7.5){float a=uParts.y*.9+sin(uTime*3.+v.z)*.1;float h=max(q.y,0.);q.x+=a*h*h*.5;q.z+=uParts.w*h*h*.35;}
    else {q.xz=rot(uTime*2.4)*q.xz;n.xz=rot(uTime*2.4)*n.xz;}
    p=q+v;
  }
`;

/** The road itself: top, sides and underside in one strip that follows the car. */
export function roadMaterial(o: MatOptions, surface: string, lib: string, extra: Uniforms): THREE.ShaderMaterial {
  return make(
    { ...o, double: true, ground: true },
    `${vertexHead(o)}
attribute vec4 aProf;attribute float aRow;uniform vec2 uStep;
varying vec3 vT;varying float vTop;
void main(){
  float s=(floor(uCar.z/uStep.x)+aRow)*uStep.x;
  float x=aProf.x*uHw;float y=aProf.y;vec3 n=vec3(aProf.zw,0.);
  vTop=step(.5,aProf.w);
  float h=roadY(vec2(x,s));
  if(vTop>.5){float e=.6;float hx=roadY(vec2(x+e,s))-h,hs=roadY(vec2(x,s+e))-h;n=normalize(vec3(-hx/e,1.,hs/e));}
  vR=vec3(x,y+h,s);vN=n;vW=bend(vR,vN);
  vT=vec3(1.,0.,0.);bend(vR,vT);
  vC=uRoadCol;vM=vec4(0.,.55,0.,0.);vL=vR;vSd=vec4(0.);vU=vec4(0.);
  gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);
}`,
    `${fragmentHead(o)}
uniform vec4 uHoles[6];uniform vec4 uGround; // x of car shadow, softness, strength, scale
uniform float uGlow; // boost, with a little time to come and go
varying vec3 vT;varying float vTop;
${lib}
void roadF(inout Surf o){${surface}}
void main(){
  vec2 p=vR.xz;
  bool gaps=uHoles[0].y>uHoles[0].x; // The list is filled from the front
  if(gaps)for(int i=0;i<6;i++){vec4 h=uHoles[i];if(p.y>h.x&&p.y<h.y&&abs(p.x-h.z)>h.w)discard;}
  ${SURF_INIT}
  vec3 N=normalize(vN),T=normalize(vT-N*dot(vT,N)),B=cross(T,N);
  o.n=vec3(0.,1.,0.);o.edge=1.;
  vec3 c;
  if(vTop>.5){
    roadF(o);
    vec3 n=normalize(o.n);N=normalize(T*n.x+N*n.y+B*n.z);
    // Holes keep a hot lip so they read at speed.
    if(gaps)for(int i=0;i<6;i++){vec4 h=uHoles[i];if(h.y>h.x){
      float q=min(abs(p.y-h.x),abs(p.y-h.y));if(abs(p.x-h.z)<h.w&&p.y>h.x&&p.y<h.y)q=h.w-abs(p.x-h.z);
      else if(p.y>h.x&&p.y<h.y)q=9.;
      o.emi+=uHaz*2.2*smoothstep(.7,.1,q);}}
    float ex=uHw-abs(p.x);
    float w=.1+fwidth(p.x);
    float lineA=smoothstep(w+.12,w*.4,abs(ex-.38));
    float glow=exp(-max(ex-.38,0.)*1.6)*.3;
    float dash=1.;
    o.emi+=uEdge*(lineA*2.6+glow)*o.edge*dash*(1.-uWrap)*(.8+.35*uBeat.x);
    float dx=p.x-uGround.x;if(uWrap>.5)dx=mod(dx+uHw,2.*uHw)-uHw;
    vec2 q=vec2(dx/(1.15*uGround.w),(p.y-uCar.z)/(2.35*uGround.w));
    float sh=exp(-dot(q,q)*uGround.y)*uGround.z;
    o.ao*=1.-sh*.85;o.emi*=1.-sh*.6;
    // The car lights the road around it.
    float ah=p.y-uCar.z-2.;float cone=exp(-pw2(dx/(1.3+max(ah,0.)*.16)))*smoothstep(0.,3.,ah)*exp(-max(ah,0.)*.045);
    o.emi+=(o.alb*.55+.012)*(uAcc*.4+vec3(.75,.72,.62))*cone*.85;
#if QL>0
    // Behind the car the road takes the colour of the flame.
    if(uGlow>.004){float bh=-ah-4.;float w2=1.2+max(bh,0.)*.5;
      o.emi+=(o.alb*.55+.02)*uAcc*exp(-dx*dx/w2)*smoothstep(-1.6,.4,bh)*exp(-max(bh,0.)*.26-max(uCar.w,0.)*.7)*uGlow*1.5;}
#endif
    c=light(o,N,o.v);
  }else{
    if(!gl_FrontFacing)N=-N;
    o.alb=uRoadCol*.45;o.rough=.4;o.emi=uEdge*.14;
    c=light(o,N,o.v);
  }
  gl_FragColor=vec4(safe(applyFog(c,vW,o.fog*.85)),1.);
}`,
    extra,
  );
}

/** Ground on both sides of the road. */
export function terrainMaterial(o: MatOptions, height: string, surface: string, lib: string, extra: Uniforms): THREE.ShaderMaterial {
  return make(
    { ...o, double: true, ground: true },
    `${vertexHead(o)}
attribute vec2 aGrid;uniform vec3 uStep; // row spacing, half width, sink under the road
${lib}
float land(vec2 p){${height}}
float ground(vec2 p){float k=smoothstep(uHw+.4,uHw+7.,abs(p.x));return mix(uStep.z+roadY(p),land(p),k);}
void main(){
  float s=(floor(uCar.z/uStep.x)+aGrid.y)*uStep.x;
  float u=aGrid.x;float x=sign(u)*(abs(u)*uHw*2.2+pow(abs(u),2.4)*uStep.y);
  vec2 p=vec2(x,s);float h=ground(p);float e=max(1.2,abs(x)*.02);
  vec3 n=normalize(vec3(h-ground(p+vec2(e,0.)),e,ground(p+vec2(0.,e))-h));
  vR=vec3(x,h,s);vN=n;vW=bend(vR,vN);vC=vec3(.5);vM=vec4(0.,.8,0.,0.);vL=vR;vSd=vec4(0.);vU=vec4(n.y,0.,0.,0.);
  gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);
}`,
    `${fragmentHead(o)}${lib}
void landF(inout Surf o){${surface}}
void main(){${SURF_INIT}${NORMAL(o.flat ?? false)}if(dot(o.n,o.v)<-.2)o.n=-o.n;landF(o);vec3 c=light(o,normalize(o.n),o.v);${OUT(o.blend ?? 'opaque')}}`,
    extra,
  );
}

export function skyMaterial(o: MatOptions, body: string, lib: string, extra: Uniforms): THREE.ShaderMaterial {
  const m = make(
    o,
    `${head(o)}varying vec3 vD;void main(){vD=position;vec4 q=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);gl_Position=q.xyww;}`,
    `${fragHead(o)}varying vec3 vD;uniform vec3 uSunDir;uniform vec3 uSun;uniform vec3 uFog;
${lib}
vec3 sky(vec3 d){${body}}
void main(){vec3 c=sky(normalize(vD));gl_FragColor=vec4(min(max(c,vec3(0.)),vec3(40.)),1.);}`,
    extra,
  );
  m.side = THREE.BackSide;
  m.depthWrite = false;
  return m;
}

/** Weather: a box of points around the camera, fixed in the world, costing nothing on the CPU. */
export function weatherMaterial(
  o: MatOptions,
  opts: { size: number; stretch: number; vert: string; frag: string; lib: string },
  extra: Uniforms,
): THREE.ShaderMaterial {
  return make(
    { ...o, blend: 'alpha' },
    `${head(o)}
attribute vec4 iP;uniform vec3 uBox;uniform vec3 uVel;uniform vec3 uOff;uniform vec3 uFlow;
varying vec2 vQ;varying vec4 vS;varying float vA;
${opts.lib}
void move(inout vec3 p,inout float size,vec4 r){${opts.vert}}
void main(){
  vec4 r=iP;float size=${opts.size.toFixed(4)}*(.5+r.w);
  vec3 base=r.xyz*uBox+uVel*uTime*(.75+.5*r.w)-uOff;
  vec3 c0=uCam+vec3(0.);
  vec3 p=mod(base-c0+uBox*.5,uBox)-uBox*.5+c0;
  move(p,size,r);
  vec4 v=viewMatrix*vec4(p,1.);
  vec3 vel=mat3(viewMatrix)*(uVel+uFlow);
  vec2 ax=vec2(0.,1.);float len=size;
  ${opts.stretch > 0 ? `ax=normalize(vel.xy-v.xy*vel.z/min(v.z,-1.)+vec2(1e-4));len=size+length(vel)*${opts.stretch.toFixed(4)}*.01;` : ''}
  vec2 q=position.xy;vQ=q*2.;
  v.xy+=ax*q.y*len+vec2(-ax.y,ax.x)*q.x*size;
  vS=r;vec3 e=abs(p-c0)/(uBox*.5);vA=(1.-smoothstep(.75,1.,max(e.x,max(e.y,e.z))))*smoothstep(.6,2.5,-v.z);
  gl_Position=projectionMatrix*v;
}`,
    `${fragHead(o)}varying vec2 vQ;varying vec4 vS;varying float vA;uniform vec3 uTint;
${opts.lib}
/** rgb is premultiplied light, a is coverage. */
vec4 grain(vec2 q,vec4 r){${opts.frag}}
void main(){vec4 c=grain(vQ,vS)*vA;if(c.a+c.r+c.g+c.b<.003)discard;gl_FragColor=min(max(c,vec4(0.)),vec4(30.));}`,
    extra,
  );
}

export { make as rawMaterial, vertexHead, fragmentHead, head as commonHead };
