import { FORMS } from '../flips/illusions';
import { DepthOfFieldEffect, Effect, EffectComposer, EffectPass, Pass, RenderPass } from 'postprocessing';
import * as THREE from 'three';
import { damp, lerp } from '../core/math';
import type { Look } from '../flips/types';
import { TRANSITIONS, type TransitionId } from '../sim/director';
import { NOISE } from './glsl';
import { REACH } from './camera';
import { FULLSCREEN, GlowPass, screenMaterial } from './glow';
import { lensMaterial } from './lens';
import { Loom } from './loom';
import { Phantom } from './phantom';
import type { Quality } from './quality';
import { compiled } from './ready';

export const NEUTRAL: Look = {
  exposure: 0.86, contrast: 1.14, saturation: 1.16, shadows: 0xffffff, highlights: 0xffffff, tint: 0, bloom: 0.62, aberration: 1, vignette: 0.42, grain: 0.5, rays: 0.5,
  wave: 0, melt: 0, fisheye: 0, kaleido: 0, pixel: 0, mirror: 0, glitch: 0, ink: 0, halftone: 0, thermal: 0, negative: 0, poster: 0, mono: 0, scan: 0, rear: 0,
};

type U = THREE.IUniform;

const WARP = /* glsl */ `${FORMS}
uniform vec4 warpT; // fever: how much, which pattern, how far it has flowed
uniform vec4 warpA; // wave, melt, fisheye, kaleido
uniform vec4 warpB; // pixel, mirror, glitch, calm
uniform vec4 warpC; // time, aberration, blur, stylised edge lines
uniform vec2 warpF; // vanishing point
float wh(vec2 q){return fract(sin(dot(q,vec2(41.3,289.1)))*43758.5);}
float wn(float x){float i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(wh(vec2(i,1.)),wh(vec2(i+1.,1.)),f);}
void warp(inout vec2 uv){
  vec2 c=uv-.5;float asp=resolution.x/resolution.y;float tt=warpC.x;
  if(warpA.z!=0.){vec2 a=c*vec2(asp,1.);float r2=dot(a,a);c*=1.+warpA.z*(r2-.45);}
  if(warpA.x>0.){c+=warpA.x*.0055*vec2(sin(c.y*19.+tt*1.9)+.5*sin(c.y*43.-tt*2.7),cos(c.x*17.+tt*1.6))*smoothstep(0.,.3,length(c));}
  if(warpT.x>0.){ // The picture breathes in the shapes a fever draws, most of all where nobody is looking
    vec2 a=(c-(warpF-.5))*vec2(asp,1.);float r=length(a)+.03;vec2 v=vec2(log(r)-warpT.z,atan(a.y,a.x));float p0=forms(v,warpT.y);
    vec2 g=vec2(forms(v+vec2(.03,0.),warpT.y)-p0,forms(v+vec2(0.,.03),warpT.y)-p0)/.03;vec2 er=a/r;
    c+=(er*g.x+vec2(-er.y,er.x)*g.y)*r*warpT.x*.0042*smoothstep(.10,.55,r)/vec2(asp,1.);}
  if(warpA.y>0.){float d=wn((c.x+.5)*26.)*.6+wn((c.x+.5)*70.)*.25;float m=smoothstep(-.05,.5,c.y+.12*sin(tt*.4));c.y+=warpA.y*.09*m*d*(.7+.3*sin(tt*.7+d*8.));}
  if(warpA.w>0.){vec2 a=c*vec2(asp,1.);float r=length(a),g=atan(a.y,a.x);float r0=.40;float k=smoothstep(r0,r0+.05,r)*warpA.w;
    float n=6.2831853/8.;float gg=g+tt*.12;float fo=abs(mod(gg,n)-n*.5);r=mix(r,abs(r0-(r-r0)*.9)+.02,k);g=mix(g,fo+.7,k);
    a=vec2(cos(g),sin(g))*r;c=a/vec2(asp,1.);}
  if(warpB.y>0.){float f=smoothstep(.0,.02,abs(c.x)-.5*(1.-warpB.y*.44));if(f>0.)c.x=sign(c.x)*((1.-warpB.y*.44)-abs(c.x));}
  if(warpB.z>0.){float q=floor(tt*mix(12.,3.,warpB.w));float row=floor((c.y+.5)*28.);float on=step(1.-warpB.z*.12,wh(vec2(row,q)));
    c.x+=on*(wh(vec2(q,row))-.5)*.09*warpB.z*mix(1.,.35,warpB.w);}
  if(warpB.x>0.){vec2 g=vec2(asp,1.)*mix(260.,120.,warpB.x);c=(floor(c*g)+.5)/g;}
  uv=clamp(c+.5,vec2(.0005),vec2(.9995));
}
vec3 look(vec2 uv){
  vec2 d=uv-.5;float r2=dot(d,d);
  vec2 off=d*r2*.022*warpC.y;
#if TAPS>3
  vec2 e=uv-warpF;float car=smoothstep(.05,.30,length((uv-vec2(.5,.30))*vec2(1.5,1.)));
  vec2 bl=e*warpC.z*.075*car*smoothstep(.02,.4,length(e));
  vec3 s=vec3(0.),w=vec3(0.);float j=wh(uv*resolution);
  for(int i=0;i<TAPS;i++){float t=(float(i)+j)/float(TAPS);vec3 k=vec3(smoothstep(.75,0.,t),1.-abs(t-.5)*1.6,smoothstep(.25,1.,t));
    s+=min(texture2D(inputBuffer,uv+off*(t-.5)*2.-bl*t).rgb,vec3(48.))*k;w+=k;}
  vec3 c=s/w;
#else
  vec3 c=vec3(texture2D(inputBuffer,uv+off).r,texture2D(inputBuffer,uv).g,texture2D(inputBuffer,uv-off).b);
#endif
  if(warpC.w>0.){
    vec2 px=texelSize*1.6;vec3 L=vec3(.3,.5,.2);
    float a=dot(texture2D(inputBuffer,uv+vec2(px.x,0.)).rgb,L),b=dot(texture2D(inputBuffer,uv-vec2(px.x,0.)).rgb,L);
    float g=dot(texture2D(inputBuffer,uv+vec2(0.,px.y)).rgb,L),h=dot(texture2D(inputBuffer,uv-vec2(0.,px.y)).rgb,L);
    float m=dot(c,L)+.06;float ed=length(vec2(a-b,g-h))/m;float ln=smoothstep(.22,.75,ed);
    c=mix(c,c*.05,ln*warpC.w);
  }
  return c;
}`;

const GRADE = /* glsl */ `
uniform sampler2D gradeGlow;uniform sampler2D gradeBeam;
uniform vec4 gradeA; // exposure, contrast, saturation, tint
uniform vec4 gradeB; // vignette, glow, rays, time
uniform vec4 gradeC; // halftone, thermal, negative, poster
uniform vec4 gradeD; // mono, scan, fever, calm
uniform vec4 gradeE; // flash, white fade, eyelids, letterbox
uniform vec4 gradeS; // the size of a point in the picture of the rays
uniform vec4 gradeX; // delirium, strings, mirror, aspect
uniform vec4 gradeN; // seed of the strings, drift sight, chain heat, impact
uniform sampler2D gradeBack;uniform vec3 gradeNext;
uniform sampler2D gradeNow;uniform sampler2D gradeSmooth;
uniform vec3 gradeLo;uniform vec3 gradeHi;uniform vec3 gradeFlash;uniform vec3 gradeSun;
float gh(vec2 q){vec3 p3=fract(vec3(q.xyx)*.1031);p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z);}
float gl(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}
float sat01(float v){return clamp(v,0.,1.);}
vec3 grade(vec3 c,vec2 uv){
  c=max(c+texture2D(gradeGlow,uv).rgb*gradeB.y,vec3(0.));
  vec2 px=uv*resolution;
  // The rays were caught with a pattern of four by four points. Four looks between them, and it is gone.
  if(gradeB.z>.001){vec2 g=gradeS.xy;c+=(texture2D(gradeBeam,uv+g).rgb+texture2D(gradeBeam,uv-g).rgb+texture2D(gradeBeam,uv+vec2(g.x,-g.y)).rgb+texture2D(gradeBeam,uv+vec2(-g.x,g.y)).rgb)*gradeSun*(gradeB.z*.25);}
  c*=gradeA.x;
  float l=gl(c);
  c=mix(vec3(l),c,gradeA.z+gradeD.z*.18);
  c=max(c,vec3(0.));
  c=exp2((log2(c+1e-4)-log2(.18))*gradeA.y+log2(.18));
  float t=smoothstep(0.,.8,l);
  c*=mix(vec3(1.),mix(gradeLo,gradeHi,t),gradeA.w);
  vec2 d=(vUv-.5)*vec2(1.,.86);float r=dot(d,d)*2.;
  if(gradeC.y>0.){float v=pow(l/(1.+l),.7);vec3 th=clamp(vec3(v*2.4-.55,sin(v*3.1416)*1.1-.15+step(.86,v),1.1-abs(v-.28)*3.4),0.,1.);c=mix(c,th*th*2.1,gradeC.y);}
  if(gradeC.z>0.){vec3 v=c/(1.+c);v=1.-v;v=v*v*v;c=mix(c,v*2.2,gradeC.z);}
  if(gradeC.w>0.){vec3 v=c/(1.+c);v=(floor(v*5.+.5*(gh(floor(px/2.))-.5))+.5)/5.;c=mix(c,v/max(1.02-v,.02),gradeC.w);}
  if(gradeD.x>0.){float v=gl(c);c=mix(c,vec3(v)*vec3(1.06,1.,.92),gradeD.x);}
  if(gradeC.x>0.){float v=gl(c/(1.+c));vec2 q=mat2(.8,.6,-.6,.8)*px/6.;vec2 f=fract(q)-.5;float dot_=smoothstep(.06,-.06,length(f)-sqrt(max(1.-v*1.35,0.))*.62);
    c=mix(c,c*1.25*(1.-dot_*.88),gradeC.x);}
  if(gradeD.y>0.){c*=1.+gradeD.y*(.35*sin(px.y*1.6)-.05);c*=mix(vec3(1.),.7+.6*vec3(step(fract(px.x/3.),.34),step(abs(fract(px.x/3.)-.5),.17),step(.66,fract(px.x/3.))),gradeD.y*.5);
    float roll=fract(uv.y-gradeB.w*.13);c*=1.+gradeD.y*.18*smoothstep(.9,1.,roll);}
  c*=1.-gradeB.x*smoothstep(.12,.95,r*1.25);
  // Fever creeps in from the edges like a warm vignette.
  c+=vec3(1.,.16,.05)*gradeD.z*gradeD.z*smoothstep(.22,.75,r)*.16;
  c+=gradeFlash*gradeE.x;
  if(gradeE.y>=0.)c=mix(c,vec3(9.),gradeE.y);else c*=1.+gradeE.y;
  if(gradeE.z>0.){float k=1.-gradeE.z;float bend=(vUv.x-.5)*(vUv.x-.5)*.55;float up=.5+k*.62-bend*k*1.6,dn=.5-k*.62+bend*k*1.6;
    float m=smoothstep(up,up-.05-.1*k,vUv.y)*smoothstep(dn,dn+.05+.1*k,vUv.y);float glow=(1.-m)*m*4.;c=c*m+vec3(.5,.06,.03)*glow*.35;}
  if(gradeE.w>0.){c*=step(gradeE.w*.11,vUv.y)*step(vUv.y,1.-gradeE.w*.11);}
  // Calm mode: brightness may drift, never jump.
  if(gradeD.w>.5)c*=exp2(clamp(texture2D(gradeSmooth,vUv).r-texture2D(gradeNow,vUv).r,-2.2,1.5));
  if(gradeX.x>0.){ // delirium: every hue takes its turn
    float an=gradeB.w*2.2+atan(vUv.y-.45,vUv.x-.5)*1.+r*3.;vec3 k=vec3(.57735);float cs=cos(an),sn=sin(an);vec3 h=c*cs+cross(k,c)*sn+k*dot(k,c)*(1.-cs);c=mix(c,max(h,vec3(0.))*1.12,gradeX.x*(.25+.6*smoothstep(.05,.5,r)));}
  if(gradeX.y>0.){ // the strings are being pulled: the next change is close
    vec2 q=(vUv-.5)*vec2(gradeX.w,1.);float r0=length(q);float k=gradeX.y;vec3 vio=vec3(.24,.13,1.),ice=vec3(.55,.86,1.);
    for(int i=0;i<6;i++){float f=float(i);float h1=gh(vec2(f+gradeN.x,3.7)),h2_=gh(vec2(f+gradeN.x,9.1));float an=(h1-.5)*2.6+(mod(f,2.)<.5?.3:-.3);vec2 n=vec2(-sin(an),cos(an)),tg=vec2(cos(an),sin(an));float o=(h2_-.5)*.95;float on=smoothstep(f*.13,f*.13+.18,k);if(on<=0.)continue;
      float al=dot(q,tg);float side=h2_<.5?-1.:1.;float reach=mix(1.6,-1.6,on);float vis=step(reach,al*side);float sh=.0035*k*k*sin(al*9.+gradeB.w*(60.+f*17.))*(1.-gradeD.w);float d=abs(dot(q,n)-o+sh);
      float w=.0011+.0016*k;c+=mix(vio,ice,.35+.5*h1)*(smoothstep(w,w*.2,d)*2.4+exp(-d*70.)*.22)*vis*(.35+.65*k);}
    float cz=smoothstep(.72,1.,k);float l2=gl(c);c=mix(c,mix(vec3(l2),vec3(l2)*mix(vio*1.6,ice,sat01(l2)),.6),cz*(.35+.5*smoothstep(.2,.8,r0)));c+=mix(gradeNext,vio,.5)*k*k*smoothstep(.45,1.05,r0)*.35;}
  if(gradeN.z>0.){ // the chain burns in from the edges, from amber through pink to white
    float an2=atan(vUv.y-.5,vUv.x-.5);float fl=mix(gh(floor(vec2(an2*13.,gradeB.w*14.))),.5,gradeD.w);float rim=smoothstep(.62-.22*gradeN.z,1.05,r+.10*fl*gradeN.z);
    vec3 hc=mix(vec3(1.,.42,.08),mix(vec3(1.,.12,.55),vec3(1.,.95,.85),smoothstep(.65,1.,gradeN.z)),smoothstep(.2,.6,gradeN.z));c+=hc*rim*gradeN.z*(.30+.35*gradeN.z);}
  if(gradeN.w>.35){float iv=gl(c);float bw=smoothstep(.16,.24,iv/(1.+iv));c=mix(vec3(1.6,1.55,1.5),vec3(.006),bw);}
  if(gradeN.y>0.){ // drift sight
    float l3=gl(c);float lv=l3/(.7+l3);vec3 cd=vec3(.004,.003,.02)+mix(vec3(.24,.13,1.)*.45,vec3(.55,.86,1.)*.8,lv)*lv*1.25;cd+=vec3(.24,.13,1.)*smoothstep(.2,.9,r)*.35;c=mix(c,cd,gradeN.y*.85);}
  if(gradeX.z>0.){
    vec2 m=(vUv-vec2(.5,.80+.004*sin(gradeB.w*31.)))*vec2(gradeX.w,1.);vec2 b=vec2(.27,.066)*gradeX.z;vec2 z=abs(m)-b+.03;float bx=length(max(z,0.))+min(max(z.x,z.y),0.)-.03;
    if(bx<.012){vec2 u=vec2(-m.x/b.x,m.y/b.y)*vec2(.36,.30*b.y/b.x*gradeX.w)+.5;vec3 o=min(texture2D(gradeBack,u+vec2(.0,.06)).rgb,vec3(6.));
      // Now and then somebody is in the back seat
      float sit=smoothstep(.96,1.,sin(gradeB.w*.43));vec2 e=vec2(abs(m.x)-.045,m.y+.004);float ey=smoothstep(.013,.010,length(e*vec2(1.,1.5)));float pu=smoothstep(.006,.004,length(e));o=mix(o,vec3(.004),sit*smoothstep(.10,.07,length(m*vec2(.8,1.)+vec2(0.,.03))));o=mix(o,vec3(1.4)*(1.-pu),ey*sit);
      c=mix(o*1.05,vec3(.03,.03,.035)+.25*smoothstep(.004,.0,abs(bx-.006)),smoothstep(-.001,.002,bx));}}
  return max(c,vec3(0.));
}
// The film curve of the Academy, in the short form by Stephen Hill
vec3 film(vec3 c){c=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777)*(c/.6);
  c=(c*(c+.0245786)-.000090537)/(c*(.983729*c+.432951)+.238081);
  return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*c,0.,1.);}
void main(){
  vec2 uv=vUv;warp(uv);vec3 c=film(grade(look(uv),uv));
  c=mix(1.055*pow(c,vec3(.41666))-.055,c*12.92,vec3(lessThanEqual(c,vec3(.0031308))));
  c+=(gh(gl_FragCoord.xy)-.5)*vec3(1.,-1.,1.)/255.;
  gl_FragColor=vec4(c,dot(c,vec3(.299,.587,.114)));
}`;

/** Everything that happens to a finished picture, in one go: bending, glow, colour, film. Then the lens, which is the only one to draw on the screen. */
class FinishPass extends Pass {
  readonly mix: THREE.ShaderMaterial;
  readonly lens = lensMaterial();
  private print = new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false });

  constructor(taps: number, glow: GlowPass) {
    super('FinishPass');
    this.needsSwap = false;
    const four = (names: readonly string[]): Record<string, U> => Object.fromEntries(names.map((k) => [k, { value: new THREE.Vector4() }]));
    const three = (names: readonly string[]): Record<string, U> => Object.fromEntries(names.map((k) => [k, { value: new THREE.Vector3(1, 1, 1) }]));
    this.mix = screenMaterial(
      `precision highp float;varying vec2 vUv;uniform sampler2D inputBuffer;uniform vec2 resolution;uniform vec2 texelSize;\n${WARP}\n${GRADE}`,
      {
        inputBuffer: { value: null }, resolution: { value: new THREE.Vector2() }, texelSize: { value: new THREE.Vector2() },
        ...four(['warpA', 'warpB', 'warpC', 'warpT']), warpF: { value: new THREE.Vector2(0.5, 0.55) },
        gradeGlow: { value: glow.texture }, gradeBeam: { value: glow.beams }, gradeBack: { value: null }, gradeNow: { value: null }, gradeSmooth: { value: null },
        ...four(['gradeA', 'gradeB', 'gradeC', 'gradeD', 'gradeE', 'gradeS', 'gradeX', 'gradeN']), ...three(['gradeLo', 'gradeHi', 'gradeFlash', 'gradeSun', 'gradeNext']),
      },
      { TAPS: taps },
    );
  }

  /** A uniform of the big shader by name. */
  at<T>(name: string): T {
    return (this.mix.uniforms[name] as U).value as T;
  }

  override render(r: THREE.WebGLRenderer, input: THREE.WebGLRenderTarget): void {
    this.mix.uniforms['inputBuffer']!.value = input.texture;
    this.fullscreenMaterial = this.mix;
    r.setRenderTarget(this.print);
    r.render(this.scene, this.camera);
    this.lens.uniforms['tIn']!.value = this.print.texture;
    this.fullscreenMaterial = this.lens;
    r.setRenderTarget(null);
    r.render(this.scene, this.camera);
  }

  override setSize(w: number, h: number): void {
    this.print.setSize(w, h);
    this.at<THREE.Vector2>('resolution').set(w, h);
    this.at<THREE.Vector2>('texelSize').set(1 / w, 1 / h);
    this.at<THREE.Vector4>('gradeS').set(4 / w, 4 / h, 0, 0);
    (this.lens.uniforms['uPx']!.value as THREE.Vector2).set(1 / w, 1 / h);
  }

  override dispose(): void {
    super.dispose();
    this.mix.dispose();
    this.lens.dispose();
    this.print.dispose();
  }
}


/**
 * Takes the last frame of the old world apart over the new one. All modes live in one shader, so the first use of a
 * mode never compiles anything. Progress runs 0 to 1. Every violent mode has the same three beats: the strings pull
 * tight and the picture freezes, it gives way over a violet dark, and the new world slams in with a hard edge.
 */
const TEAR = /* glsl */ `
precision highp float;precision highp int;
${NOISE}
uniform sampler2D tNew;uniform sampler2D tOld;uniform float uP;uniform int uMode;uniform float uAsp;uniform float uSeed;uniform vec3 uInk;uniform float uSoft;uniform float uClock;
uniform sampler2D tPh;uniform float uPh;uniform vec4 uMouth;
varying vec2 vUv;
const vec3 VIO=vec3(.24,.13,1.);const vec3 ICE=vec3(.55,.86,1.);
vec3 N(vec2 u){return texture2D(tNew,clamp(u,vec2(.001),vec2(.999))).rgb;}
vec3 O(vec2 u){return texture2D(tOld,clamp(u,vec2(.001),vec2(.999))).rgb;}
vec4 P(vec2 u){return uPh>.5?texture2D(tPh,u):vec4(0.);}
vec2 U(vec2 a){return vec2(a.x/uAsp+.5,a.y+.5);}
/** Colour-split look-ups along a direction. */
vec3 Ns(vec2 u,vec2 d){return vec3(N(u+d).r,N(u).g,N(u-d).b);}
/** A line of light: a thin white core in a violet halo; w is its width in picture heights. */
vec3 wire(float d,float w){return ICE*smoothstep(w,w*.25,d)*1.5+VIO*exp(-d/(w*3.2))*.85;}
/** Drift sight: the old world through somebody else's eyes. Cold, dark, only its edges alive. */
vec3 cold(vec2 u,float k){vec2 e=vec2(1.5/1000.,0.);vec3 c=O(u);float l=luma(c)/(.8+luma(c));
  float ex=luma(O(u+e.xy*2.))-luma(O(u-e.xy*2.)),ey=luma(O(u+e.yx*3.))-luma(O(u-e.yx*3.));float ed=smoothstep(.10,.9,length(vec2(ex,ey))/(luma(c)+.10));
  vec3 q=vec3(.004,.003,.020)+mix(VIO*.20,ICE*.26,smoothstep(.2,.9,l))*l*l*1.5+mix(VIO*1.1,ICE*.9,l)*ed*.75;return mix(c,q,k);}
/** The dark between two dreams: smoke streaks rushing out of one point. */
vec3 deep(vec2 a,float t,float rush){float r=length(a)+1e-3,g=atan(a.y,a.x);float z=.32/r;
  float s=fbm(vec2(g*2.2+sin(z+t)*.3,z*1.4+t*rush));float st=pow(vn(vec2(g*23.,z*.7+t*rush*1.7)),9.);
  vec3 c=vec3(.002,.001,.010)+VIO*pow(s,3.2)*.50*smoothstep(.02,.55,r);c+=mix(VIO,ICE,vn(vec2(g*9.,3.)))*st*smoothstep(.05,.6,r)*2.0;return c;}
void main(){
  vec2 uv=vUv,a=vec2((uv.x-.5)*uAsp,uv.y-.5);float p=uP;vec3 c;float hot=mix(1.,.2,uSoft);
  if(uMode==0){ // slice: strings cross the picture, and the picture comes apart along them
    float ten=sat(p/.24);float cut=sat((p-.24)/.44);
    vec2 q=a;vec3 glow=vec3(0.);float inside=1.;
    for(int i=0;i<5;i++){float f=float(i);float an=(h11(uSeed+f*3.1)-.5)*1.5+(mod(f,2.)<.5?.42:-.42)+(i==4?1.45:0.);vec2 n=vec2(-sin(an),cos(an)),tg=vec2(cos(an),sin(an));float o=(h11(uSeed*1.7+f*7.7)-.5)*.62;
      float al=dot(a,tg);float d=dot(a,n)-o+sin(al*7.+uClock*90.)*.006*(1.-ten)*smoothstep(0.,.3,ten);float reach=smoothstep(0.,1.,ten*1.7-f*.14);float on=step(abs(al)-1.4+2.9*(1.-reach),0.);
      glow+=wire(abs(d),.0022+.002*ten)*on*(1.-smoothstep(0.,.12,cut));}
    // Undo each piece's slide, last cut first
    float edge=9.;
    for(int i=4;i>=0;i--){float f=float(i);float an=(h11(uSeed+f*3.1)-.5)*1.5+(mod(f,2.)<.5?.42:-.42)+(i==4?1.45:0.);vec2 n=vec2(-sin(an),cos(an)),tg=vec2(cos(an),sin(an));float o=(h11(uSeed*1.7+f*7.7)-.5)*.62;
      float del=sat(cut*1.6-f*.10);float m=del*del*(.14+.26*h11(f+uSeed));float d=dot(q,n)-o;float s=d>0.?1.:-1.;float gap=m*.50+pow(del,4.)*.55;
      if(abs(d)<gap)inside=0.;edge=min(edge,abs(abs(d)-gap)+step(gap,.0005)*9.);q-=n*s*gap;q-=tg*s*m*1.1;}
    float bx=max(abs(q.x)/(.5*uAsp),abs(q.y)/.5);inside*=step(bx,1.);
    vec4 ph=P(uv);vec3 dark=mix(deep(a,uClock,2.4),ph.rgb,ph.a*smoothstep(.24,.36,p)*smoothstep(.66,.5,p));
    vec3 back=mix(dark,Ns(U(a*mix(.66,1.,smoothstep(.34,1.,p))),a*.03*(1.-p)),smoothstep(.46,.62,p));
    vec3 old=cold(U(q*(1.-.03*ten)),.25*ten+.45*cut);c=mix(back,old*(1.-.35*cut),inside);
    c+=glow*hot+wire(edge,.0035)*step(.001,cut)*(1.-smoothstep(.55,.9,p))*hot*.8;c+=VIO*exp(-pw2((p-.25)*36.))*.2*hot;
  }else if(uMode==1){ // the face comes out of the picture and swallows it
    float g1=sat(p/.42);float r=length(a);
    vec2 pull=a*(1.-.26*g1*exp(-r*1.4));pull=rot(.40*g1*g1*exp(-r*1.6))*pull;vec3 old=cold(U(pull),smoothstep(0.,.10,p));
    old=mix(old,deep(a,uClock,3.),smoothstep(.04,.34,p)*smoothstep(1.2,.0,r-.75*(1.-g1)+.4*fbm(vec2(atan(a.y,a.x)*3.,uClock))));
    vec4 ph=P(uv);c=mix(old,ph.rgb,ph.a);
    vec2 mp=a-uMouth.xy;float mr=length(mp/max(uMouth.zw,vec2(1e-4)));float mo=smoothstep(.25,.34,p);
    vec3 nw=Ns(U(a*mix(.55,1.,smoothstep(.35,.95,p))),a*.035*(1.-p));nw=mix(deep(a,uClock,3.),nw,smoothstep(.36,.50,p));
    float hole=smoothstep(1.02,.97,mr)*mo;c=mix(c,nw,hole);c+=wire(abs(mr-1.)*min(uMouth.z,.6),.006)*mo*(1.-smoothstep(.5,.72,p))*hot;
    c=mix(c,nw,smoothstep(.60,.70,p));c+=VIO*exp(-pw2((p-.47)*26.))*.12*hot;
  }else if(uMode==2){ // rip: hands through the picture, and then the picture is in their way
    float e=(fbm(vec2(a.y*4.5,uSeed))-.5)*.20+(vn(vec2(a.y*34.,uSeed))-.5)*.022;float k=sat((p-.16)/.52);float op=.03*smoothstep(.02,.14,p)+pow(k,2.4)*1.25;op*=1.+.25*(1.-abs(a.y)*2.);
    float x=a.x-e*(1.-.6*k);float si=x<0.?-1.:1.;float ed=abs(x)-op;
    vec2 q=a;q.x-=si*op;q=rot(-si*op*.10)*q;float curl=exp(-max(ed,0.)*13.)*op;q.x+=si*curl*.10;
    vec3 old=cold(U(q),.45*smoothstep(0.,.2,p));old*=1.-.7*exp(-max(ed,0.)*11.)*smoothstep(0.,.2,p);old+=VIO*.10*exp(-abs(fract((ed+.02*sin(a.y*20.))*9.)-.5)*9.)*exp(-ed*7.)*step(.02,p);
    vec4 ph=P(uv);float now=smoothstep(.36,.56,p);
    vec3 nw=mix(deep(a,uClock,2.6),Ns(U(a*mix(.62,1.,smoothstep(.25,1.,p))),a*.03*(1.-p)),now);
    c=ed>0.?old:nw;c+=wire(abs(ed),.0035)*step(.001,op)*(1.-smoothstep(.7,1.,p))*hot*(.7+.5*sin(a.y*40.+uClock*30.));
    float gone=smoothstep(.86,.62,p);c*=1.-.5*gone*P(uv+vec2(-.006*si,.012)).a*step(0.,ed);c=mix(c,ph.rgb,ph.a*gone*smoothstep(.02,.06,p));
  }else if(uMode==3){ // drift: the car steps out of the world and back into another
    float in1=smoothstep(0.,.10,p),mid=smoothstep(.30,.44,p),out1=smoothstep(.40,.86,p);float r=length(a);
    vec2 w=a;float wv=sin(r*24.-uClock*20.)*.014*in1*(1.-out1);w+=normalize(a+1e-4)*wv;w*=1.-.30*in1*(1.-.3*r);
    // Streaks: the picture runs out from the middle in ribbons
    float g=atan(a.y,a.x);float rb=vn(vec2(g*17.,uSeed))*.6+vn(vec2(g*51.,uSeed+3.))*.4;float str=pow(sat(mid*1.5-rb*.7),1.6);w*=1.-str*.85;
    vec2 ca=normalize(a+1e-4)*(.006+.035*mid)*in1;vec3 old=vec3(0.);for(int i=0;i<5;i++){float f=float(i)/4.;old+=cold(U(w*(1.-f*.16*in1)+ca*(f-.5)),in1)*(1.1-f*.35);}old/=4.6;
    vec2 nwv=a*(1.-.45*pow(1.-out1,3.));nwv=rot(.5*pow(1.-out1,4.)*(h11(uSeed)<.5?-1.:1.))*nwv;vec3 nw=vec3(0.);for(int i=0;i<4;i++){float f=float(i)/3.;nw+=Ns(U(nwv*(1.-f*.22*(1.-out1))),a*.03*(1.-out1));}nw*=.25;
    float th=rb*.55+r*.45;float d=th-(p-.36)*2.7;float m=smoothstep(.0,-.05,d);c=mix(old,nw,m);c+=wire(abs(d),.016)*step(.30,p)*(1.-smoothstep(.70,.95,p))*hot*.9;
    // Two echoes of the frame, late
    float ec=in1*(1.-mid);c=max(c,(cold(U(a*.90),1.)*.55+cold(U(a*1.10),1.)*.40)*ec);
  }else if(uMode==4){ // collapse: pulled into a point by one string, and back out as something else
    float t1=sat(p/.40);float s=1.-t1*t1*t1;float r=length(a);float g=atan(a.y,a.x);
    if(p<.42){float k=max(s,.0015);vec2 q=a/k;q=rot(t1*t1*2.2*(h11(uSeed)<.5?-1.:1.)*exp(-r*1.2))*q;q*=mix(1.,.6+r*.8,t1);float ed=max(abs(q.x)/(.5*uAsp),abs(q.y)/.5);float wob=.05*sin(g*5.+uClock*30.);
      vec3 bk=deep(a,-uClock,3.2);vec3 old=cold(U(q),smoothstep(.0,.25,p));float in_=smoothstep(1.02+wob,.98+wob,ed);c=mix(bk,old,in_);c+=wire(abs(ed-1.-wob)*k*.5,.004)*smoothstep(.03,.2,p)*hot;
      c+=wire(abs(a.x+.0015*sin(a.y*40.+uClock*80.)),.0022)*step(0.,a.y)*smoothstep(0.,.08,p);c+=ICE*exp(-r*r*1600.)*t1*4.*hot;vec4 ph=P(uv);c=mix(c,ph.rgb,ph.a);}
    else{float t2=(p-.42)/.58;float R=pow(t2,.42)*1.35;float d=r-R*(1.+.03*sin(g*7.+uClock*9.));vec2 rf=normalize(a+1e-4)*exp(-abs(d)*13.)*-.10*(1.-t2);
      vec3 nw=Ns(U(a*mix(.60,1.,1.-pow(1.-t2,3.))+rf),a*.05*(1.-t2)+rf*.25);c=d<0.?nw:deep(a,uClock,3.);c+=wire(abs(d),.012)*(1.-t2)*1.3*hot;c+=VIO*exp(-t2*18.)*.22*hot;}
  }else if(uMode==5){ // shatter: one blow, glass falls away, each piece with its own spin
    float hit=sat(p/.10);c=mix(deep(a,uClock,2.),Ns(U(a*mix(.7,1.,smoothstep(.1,.8,p))),a*.03*(1.-p)),smoothstep(.12,.40,p));float cover=0.;vec2 g=a*4.6+uSeed;vec2 im=vec2((h11(uSeed)-.5)*.5,(h11(uSeed+2.)-.5)*.3);
    float q0=max(p-.085,0.)*1.09;
    for(int y=-1;y<=2;y++)for(int x=-1;x<=1;x++){vec2 cell=floor(g)+vec2(x,y);vec2 h=h22(cell);vec2 cc=(cell+h-uSeed)/4.6;float del=length(cc-im)*.34+h.x*.10;float t=max(q0*1.9-del,0.);
      vec2 aw=normalize(cc-im+1e-4);vec2 fall=aw*t*(.35+.5*h.y)+vec2(0.,-2.4*t*t);float sc=1.+t*(h.y*1.1-.2);vec2 q=(a-cc-fall*step(.0001,t))/max(sc,.05);float an=t*(h.y-.5)*6.;q=rot(an)*q;q.x/=max(.25,cos(t*(h.x*5.+1.)));
      vec2 src=cc+q;vec2 sg=src*4.6+uSeed;vec2 fi=floor(sg);float m=9.,m2=9.;vec2 mi=vec2(0.);
      for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec2 n=fi+vec2(i,j);vec2 o=n+h22(n)-sg;float d=dot(o,o);if(d<m){m2=m;m=d;mi=n;}else if(d<m2)m2=d;}
      if(all(lessThan(abs(mi-cell),vec2(.5)))&&t<1.3&&t>=cover){float ed=sqrt(m2)-sqrt(m);cover=max(t,1e-5);vec2 su=U(src)+(h-.5)*.06*min(t*4.,1.)*step(.0001,t);
        vec3 sh=cold(su,.25+.5*min(t*2.,1.))*(1.-t*.35);sh+=ICE*pow(sat(sin(an*2.+h.x*6.+src.x*3.)),12.)*min(t*4.,1.)*.8;float ln=smoothstep(.075,.0,ed);sh+=(VIO*ln*.8+ICE*smoothstep(.022,.0,ed)*.9)*(hit*.8+min(t*6.,1.)*.6)*hot;c=sh;}}
    c+=ICE*exp(-pw2((p-.09)*44.))*.25*hot;c+=wire(abs(length(a-im)-p*2.6),.008)*(1.-smoothstep(.1,.45,p))*.8*hot;
  }else if(uMode==6){ // bleed: ink soaking through paper
    float n=fbm(a*3.2+uSeed)*.7+fbm(a*11.+uSeed*2.)*.3;vec3 o=O(uv);
    float th=n*.8+length(a)*.16+luma(o)/(1.+luma(o))*.12;float d=th-p*1.25+.05;
    vec3 so=O(uv+vec2(fbm(a*6.+uClock*.3)-.5,fbm(a*6.+9.)-.5)*.16*p);
    so=mix(so,vec3(luma(so))*uInk*2.2,smoothstep(.16,0.,d));
    c=mix(N(uv),so,smoothstep(0.,.035,d));c+=uInk*exp(-abs(d)*46.)*mix(1.2,.14,uSoft);
  }else{ // blink: heavy eyelids
    float k=p<.45?1.-p/.45:(p-.45)/.55;k=k*k*(3.-2.*k);float bd=a.x*a.x*.3;float up=.5+k*.75-bd*k*1.5,dn=.5-k*.75+bd*k*1.5;
    float m=smoothstep(up,up-.06-.12*k,uv.y)*smoothstep(dn,dn+.06+.12*k,uv.y);
    vec2 bz=(uv-.5)*(1.+.08*(1.-k))+.5;c=(p<.45?O(bz):N(bz))*m+vec3(.35,.03,.02)*m*(1.-m)*2.;
  }
  if(uSoft>.5){vec3 s=mix(O(uv),N(uv),smoothstep(0.,1.,p));c=mix(c,s,uMode==7?0.:.75);}
  gl_FragColor=vec4(min(max(c,vec3(0.)),vec3(48.)),1.);
}`;

/** When the new world lands, as a share of the transition. Picture, sound and camera all hit here. */
export const HIT: Record<TransitionId, number> = { slice: 0.5, mask: 0.47, rip: 0.48, drift: 0.46, collapse: 0.42, shatter: 0.11, bleed: 2, blink: 2 };

const ECHO = /* glsl */ `
precision highp float;uniform sampler2D tNew;uniform sampler2D tOld;uniform float uK;uniform float uClock;varying vec2 vUv;
void main(){vec2 c=vUv-.5;float s=sin(uClock*.7)*.004;vec2 q=mat2(cos(s),sin(s),-sin(s),cos(s))*c*.985+.5;
 vec3 n=texture2D(tNew,vUv).rgb;vec3 o=texture2D(tOld,q).rgb;o=o.gbr*.06+o*.94;
 float keep=uK*smoothstep(.10,.34,length(c*vec2(1.2,1.)+vec2(0.,.1)));
 gl_FragColor=vec4(min(mix(n,max(n,o*.965),keep),vec3(48.)),1.);}`;

const COPY = 'precision highp float;uniform sampler2D tNew;varying vec2 vUv;void main(){gl_FragColor=texture2D(tNew,vUv);}';

/** Owns the snapshot of the previous world. Costs nothing while neither a transition nor an echo runs. */
class TearPass extends Pass {
  readonly tear: THREE.ShaderMaterial;
  private echo: THREE.ShaderMaterial;
  private copy: THREE.ShaderMaterial;
  readonly snap = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false });
  private hist = [0, 1].map(() => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false }));
  private w = 4;
  private h = 4;
  progress = 1;
  echoAmount = 0;
  private echoFresh = true;

  constructor() {
    super('TearPass');
    this.needsSwap = true;
    const mk = (fragmentShader: string, uniforms: Record<string, U>): THREE.ShaderMaterial =>
      new THREE.ShaderMaterial({ vertexShader: FULLSCREEN, fragmentShader, uniforms, depthTest: false, depthWrite: false, defines: { QL: 1 } });
    this.tear = mk(TEAR, {
      tNew: { value: null }, tOld: { value: null }, uP: { value: 0 }, uMode: { value: 0 }, uAsp: { value: 1.7 }, uSeed: { value: 0 },
      uInk: { value: new THREE.Vector3(1, 1, 1) }, uSoft: { value: 0 }, uClock: { value: 0 }, tPh: { value: null }, uPh: { value: 0 }, uMouth: { value: new THREE.Vector4() },
    });
    this.echo = mk(ECHO, { tNew: { value: null }, tOld: { value: null }, uK: { value: 0 }, uClock: { value: 0 } });
    this.copy = mk(COPY, { tNew: { value: null } });
    this.enabled = false;
  }

  /** Copies the last rendered scene, still in HDR, before the new world is drawn over it. The target is
   *  kept between flips: allocating one costs more than a frame. */
  capture(renderer: THREE.WebGLRenderer, source: THREE.WebGLRenderTarget): void {
    if (this.snap.width !== this.w || this.snap.height !== this.h) this.snap.setSize(this.w, this.h);
    this.draw(renderer, this.copy, source.texture, null, this.snap);
  }

  private draw(renderer: THREE.WebGLRenderer, m: THREE.ShaderMaterial, a: THREE.Texture, b: THREE.Texture | null, to: THREE.WebGLRenderTarget | null): void {
    m.uniforms['tNew']!.value = a;
    if (b) m.uniforms['tOld']!.value = b;
    this.fullscreenMaterial = m;
    renderer.setRenderTarget(to);
    renderer.render(this.scene, this.camera);
  }

  override render(renderer: THREE.WebGLRenderer, input: THREE.WebGLRenderTarget, output: THREE.WebGLRenderTarget): void {
    let src = input;
    if (this.echoAmount > 0) {
      const [a, b] = this.hist as [THREE.WebGLRenderTarget, THREE.WebGLRenderTarget];
      if (a.width !== this.w || a.height !== this.h) {
        a.setSize(this.w, this.h);
        b.setSize(this.w, this.h);
        this.echoFresh = true;
      }
      this.echo.uniforms['uK']!.value = this.echoFresh ? 0 : this.echoAmount;
      this.draw(renderer, this.echo, input.texture, a.texture, b);
      this.hist.reverse();
      this.echoFresh = false;
      src = b;
    }
    if (this.progress < 1) this.draw(renderer, this.tear, src.texture, this.snap.texture, output);
    else this.draw(renderer, this.copy, src.texture, null, output);
  }

  stopEcho(): void {
    this.echoAmount = 0;
    this.echoFresh = true;
    for (const h of this.hist) if (h.width > 4) h.setSize(4, 4);
  }

  override setSize(w: number, h: number): void {
    this.w = w;
    this.h = h;
    this.tear.uniforms['uAsp']!.value = w / h;
  }

  override dispose(): void {
    super.dispose();
    for (const m of [this.tear, this.echo, this.copy]) m.dispose();
    this.snap.dispose();
    for (const h of this.hist) h.dispose();
  }
}

const GRID_W = 12;
const GRID_H = 7;

const METER = /* glsl */ `
precision highp float;uniform sampler2D tNew;varying vec2 vUv;
void main(){vec2 id=floor(gl_FragCoord.xy);float s=0.;
 for(int j=0;j<10;j++)for(int i=0;i<10;i++){vec2 u=(id+(vec2(float(i),float(j))+.5)/10.)/vec2(${GRID_W}.,${GRID_H}.);vec3 c=min(texture2D(tNew,u).rgb,vec3(4.));s+=dot(c,vec3(.2126,.7152,.0722));}
 gl_FragColor=vec4(log2(s/100.+.012),0.,0.,1.);}`;

const SETTLE = 'precision highp float;uniform sampler2D tNew;uniform sampler2D tOld;uniform float uK;varying vec2 vUv;void main(){gl_FragColor=vec4(mix(texture2D(tOld,vUv).r,texture2D(tNew,vUv).r,uK),0.,0.,1.);}';

/**
 * Calm mode's safety net. Measures the brightness of a coarse grid and lets each cell change only slowly;
 * the grade pass then divides the difference out. It works on whatever a flip draws, so no flip can strobe.
 */
class SteadyPass extends Pass {
  private meter: THREE.ShaderMaterial;
  private settle: THREE.ShaderMaterial;
  readonly now: THREE.WebGLRenderTarget;
  private hist: THREE.WebGLRenderTarget[];
  dt = 0.016;
  private fresh = true;

  constructor() {
    super('SteadyPass');
    this.needsSwap = false;
    const rt = (): THREE.WebGLRenderTarget =>
      new THREE.WebGLRenderTarget(GRID_W, GRID_H, { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
    this.now = rt();
    this.hist = [rt(), rt()];
    const mk = (fragmentShader: string, uniforms: Record<string, U>): THREE.ShaderMaterial =>
      new THREE.ShaderMaterial({ vertexShader: FULLSCREEN, fragmentShader, uniforms, depthTest: false, depthWrite: false });
    this.meter = mk(METER, { tNew: { value: null } });
    this.settle = mk(SETTLE, { tNew: { value: null }, tOld: { value: null }, uK: { value: 1 } });
  }

  get smooth(): THREE.Texture {
    return (this.hist[0] as THREE.WebGLRenderTarget).texture;
  }

  restart(): void {
    this.fresh = true;
  }

  override render(renderer: THREE.WebGLRenderer, input: THREE.WebGLRenderTarget): void {
    this.meter.uniforms['tNew']!.value = input.texture;
    this.fullscreenMaterial = this.meter;
    renderer.setRenderTarget(this.now);
    renderer.render(this.scene, this.camera);
    const [a, b] = this.hist as [THREE.WebGLRenderTarget, THREE.WebGLRenderTarget];
    this.settle.uniforms['tNew']!.value = this.now.texture;
    this.settle.uniforms['tOld']!.value = a.texture;
    // About a second to accept a new level.
    this.settle.uniforms['uK']!.value = this.fresh ? 1 : 1 - Math.exp(-this.dt * 1.5);
    this.fresh = false;
    this.fullscreenMaterial = this.settle;
    renderer.setRenderTarget(b);
    renderer.render(this.scene, this.camera);
    this.hist.reverse();
    this.onDone();
  }
  onDone: () => void = () => {};

  override setSize(): void {}

  override dispose(): void {
    super.dispose();
    for (const m of [this.meter, this.settle]) m.dispose();
    for (const t of [this.now, ...this.hist]) t.dispose();
  }
}

/**
 * Follows the world on Low. Nobody asks for its depth again, and a phone's chip, which paints in tiles, would otherwise carry
 * the depth of every point out to memory in every picture.
 */
class ForgetPass extends Pass {
  constructor() {
    super('ForgetPass');
    this.needsSwap = false;
  }

  override render(renderer: THREE.WebGLRenderer, input: THREE.WebGLRenderTarget): void {
    renderer.setRenderTarget(input);
    const gl = renderer.getContext() as WebGL2RenderingContext;
    gl.invalidateFramebuffer(gl.FRAMEBUFFER, [gl.DEPTH_ATTACHMENT]);
  }
}

export class Post {
  readonly composer: EffectComposer;
  private renderPass: RenderPass;
  private glow: GlowPass;
  private finish: FinishPass;
  private tear = new TearPass();
  private steady = new SteadyPass();
  private look: Look = { ...NEUTRAL };
  private goal: Look = { ...NEUTRAL };
  private lo = new THREE.Vector3(1, 1, 1);
  private hi = new THREE.Vector3(1, 1, 1);
  private loGoal = new THREE.Vector3(1, 1, 1);
  private hiGoal = new THREE.Vector3(1, 1, 1);
  private tearLength = 1;
  calm = false;
  /** Short-lived pushes from gameplay. */
  flash = 0;
  punch = 0;
  white = 0;
  lids = 0;
  bars = 0;
  fever = 0;
  speed = 0;
  delirium = 0;
  /** 0..1 during the last seconds before a flip: strings creep across the picture. */
  cracks = 0;
  /** 0..1, a glimpse of the world as the Lull sees it: cold, dark, all edges. Slips and falls use it. */
  drift = 0;
  /** 0..1, a single frame of ink and paper when something is hit hard. */
  impact = 0;
  /** 0..1, the chain burning along the edges of the picture. */
  heat = 0;
  /** 0..1, the fever drawing on the picture. */
  trip = 0;
  /** Which strings. */
  weave = 0;
  /** 0..1, down to black. */
  dark = 0;
  /** Extra swimming of the picture, for films. */
  swim = 0;
  readonly sunUv = new THREE.Vector3(0.5, 0.5, 0);

  constructor(
    private renderer: THREE.WebGLRenderer,
    scene: THREE.Scene,
    camera: THREE.PerspectiveCamera,
    readonly quality: Quality,
  ) {
    renderer.toneMapping = THREE.NoToneMapping;
    this.composer = new EffectComposer(renderer, { frameBufferType: THREE.HalfFloatType, multisampling: quality.msaa });
    // Only the blur of Ultra reads how far away things are. Without a reader the four depths of every point need not be boiled down to one.
    if (!quality.cinematic) this.composer.inputBuffer.resolveDepthBuffer = this.composer.outputBuffer.resolveDepthBuffer = false;
    // Only the world has edges to smooth. The second buffer holds finished pictures during a transition, and four samples of each are waste.
    this.composer.outputBuffer.samples = 0;
    this.composer.outputBuffer.depthBuffer = false;
    this.renderPass = new RenderPass(scene, camera);
    this.glow = new GlowPass(renderer, quality.bloomLevels, quality.level === 0 ? 8 : quality.cinematic ? 24 : 14);
    this.finish = new FinishPass(quality.cinematic ? 8 : 3, this.glow);
    this.finish.mix.uniforms['gradeBack']!.value = this.tear.snap.texture;
    this.finish.mix.uniforms['gradeNow']!.value = this.steady.now.texture;
    this.finish.mix.uniforms['gradeSmooth']!.value = this.steady.smooth;
    this.composer.addPass(this.renderPass);
    if (quality.msaa === 0 && !quality.cinematic) this.composer.addPass(new ForgetPass());
    this.composer.addPass(this.tear);
    this.composer.addPass(this.steady);
    if (quality.cinematic) {
      const dof = new DepthOfFieldEffect(camera, { worldFocusDistance: 14, worldFocusRange: 46, bokehScale: 2.2, resolutionScale: 0.5 });
      // It asks for the reach of the lens once, now. In the bedroom that is the one for close-ups, and whoever chose Ultra there had a blurred car.
      const coc = dof.cocMaterial.uniforms;
      coc['cameraNear']!.value = REACH[0];
      coc['cameraFar']!.value = REACH[1];
      this.composer.addPass(new EffectPass(camera, dof));
    }
    this.composer.addPass(this.glow);
    this.composer.addPass(this.finish);
  }

  setScene(scene: THREE.Scene): void {
    this.renderPass.mainScene = scene;
  }

  /** The Lull, for the transitions it does with its own hands. Null until it has been woven. */
  phantom: Phantom | null = null;
  private mode: TransitionId = 'bleed';
  private aspect = 16 / 9;
  /** Tests hold a transition at one moment to look at it. */
  holdAt: number | null = null;

  /** How many points the world itself is drawn with. The screen usually has more. */
  readonly inner = new THREE.Vector2();

  /** `show` points on the screen and `ratio` points of the world for each one the page knows about. */
  setSize(w: number, h: number, ratio: number, show: number): void {
    this.aspect = w / h;
    const r = this.renderer;
    const now = r.getSize(this.inner);
    // Setting the size of a canvas empties it, even to the same size.
    if (r.getPixelRatio() !== show) r.setPixelRatio(show);
    if (now.x !== w || now.y !== h) r.setSize(w, h);
    const [x, y] = [Math.max(1, Math.round(w * ratio)), Math.max(1, Math.round(h * ratio))];
    this.inner.set(x, y);
    this.composer.inputBuffer.setSize(x, y);
    this.composer.outputBuffer.setSize(x, y);
    (this.composer as unknown as { depthRenderTarget: THREE.WebGLRenderTarget | null }).depthRenderTarget?.setSize(x, y);
    for (const p of this.composer.passes) p.setSize(x, y);
    this.phantom?.setSize(x, y);
    // Whoever has less to show gets it sharper.
    this.finish.lens.uniforms['uLens']!.value.x = show > ratio * 1.05 ? 0.9 : 0.45;
  }

  /** Grade targets of the current flip plus its modifiers. */
  setLook(parts: Partial<Look>[], instant: boolean): void {
    const g: Look = { ...NEUTRAL };
    for (const p of parts) Object.assign(g, p);
    if (this.calm) {
      g.aberration *= 0.4;
      g.glitch *= 0.25;
      g.wave *= 0.5;
      g.grain *= 0.6;
      g.bloom *= 0.75;
      g.negative *= 0.6;
    }
    this.goal = g;
    setColor(this.loGoal, g.shadows);
    setColor(this.hiGoal, g.highlights);
    if (instant) {
      this.look = { ...g };
      this.lo.copy(this.loGoal);
      this.hi.copy(this.hiGoal);
    }
  }

  setEcho(k: number): void {
    if (k > 0) this.tear.echoAmount = this.calm ? k * 0.7 : k;
    else if (this.tear.echoAmount > 0) this.tear.stopEcho();
  }

  begin(mode: TransitionId, seconds: number, ink: THREE.Vector3, seed: number): void {
    this.tear.capture(this.renderer, this.composer.inputBuffer);
    const u = this.tear.tear.uniforms;
    // Calm mode swaps every violent wipe for a slow soak.
    const m = this.calm && mode !== 'blink' ? 'bleed' : mode;
    u['uMode']!.value = TRANSITIONS.indexOf(m);
    this.mode = m;
    u['uSeed']!.value = (seed % 977) * 0.37;
    u['uSoft']!.value = this.calm ? 1 : 0;
    (u['uInk']!.value as THREE.Vector3).copy(ink);
    this.tear.progress = 0;
    this.hitDone = false;
    this.tearLength = seconds;
  }

  /** True once per transition, on the frame the new world lands. */
  get landed(): boolean {
    const now = this.tear.progress >= HIT[this.mode] && this.tear.progress < 1;
    const fresh = now && !this.hitDone;
    if (now) this.hitDone = true;
    return fresh;
  }
  private hitDone = true;

  get tearing(): boolean {
    return this.tear.progress < 1;
  }

  finishTear(): void {
    this.tear.progress = 1;
  }

  /**
   * Hands every shader of the picture to the driver at once and in the background. They are the largest in the game: left to
   * their first frame, the page stands still for more than five seconds on Windows.
   */
  async warm(): Promise<void> {
    const found = new Set<THREE.Material>();
    const look = (o: unknown, deep: number): void => {
      if (o instanceof THREE.Material) found.add(o);
      else if (Array.isArray(o)) for (const v of o) look(v, deep);
      else if (deep > 0 && (o instanceof Pass || o instanceof Effect)) {
        if (o instanceof Pass && o !== this.renderPass) look(o.fullscreenMaterial, 0);
        for (const v of Object.values(o)) look(v, deep - 1);
      }
    };
    look(this.composer.passes, 3);
    const [r, last] = [this.renderer, this.finish.lens];
    const triangle = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    const cam = new THREE.Camera();
    const old = r.getRenderTarget();
    const all = [...found].map((m) => {
      const t0 = performance.now();
      // Only the last pass draws to the screen, and three.js tells the two apart.
      r.setRenderTarget(m === last ? null : this.tear.snap);
      return compiled(r, new THREE.Mesh(triangle, m), cam, new THREE.Scene()).then(() => void Loom.times?.push(['picture', 0, m.name || m.type, Math.round(performance.now() - t0)]));
    });
    r.setRenderTarget(old);
    await Promise.all(all);
    triangle.dispose();
  }

  /** Runs every pass once so no shader is compiled mid-game. */
  prime(): void {
    this.tear.enabled = true;
    this.tear.capture(this.renderer, this.composer.inputBuffer);
    this.tear.echoAmount = 0.5;
    for (let mode = 0; mode < TRANSITIONS.length; mode++) {
      this.tear.progress = 0.5;
      this.tear.tear.uniforms['uMode']!.value = mode;
      this.composer.render(0.016);
    }
    this.tear.progress = 1;
    this.composer.render(0.016);
    this.tear.stopEcho();
  }

  render(dt: number, time: number): void {
    const k = this.look;
    const g = this.goal;
    const numeric = k as unknown as Record<string, number>;
    const goal = g as unknown as Record<string, number>;
    for (const key in goal) if (key !== 'shadows' && key !== 'highlights') numeric[key] = damp(numeric[key] as number, goal[key] as number, 3.2, dt);
    this.lo.lerp(this.loGoal, 1 - Math.exp(-3.2 * dt));
    this.hi.lerp(this.hiGoal, 1 - Math.exp(-3.2 * dt));

    const zero = (v: number): number => (v < 0.004 ? 0 : v);
    const calm = this.calm ? 1 : 0;
    const f = this.finish;
    const v = (n: string): THREE.Vector4 => f.at<THREE.Vector4>(n);
    v('warpA').set(zero(k.wave + this.swim), zero(k.melt), Math.abs(k.fisheye) < 0.004 ? 0 : k.fisheye, zero(k.kaleido));
    v('warpB').set(zero(k.pixel - 0.02), zero(k.mirror), zero(k.glitch), calm);
    // Colours come apart at the edges of a cheap lens. At rest just enough to be felt; on a blow for all to see.
    v('warpC').set(time, k.aberration * (0.3 + this.speed * 0.35 + this.punch * 4.5 * (1 - calm * 0.8)), this.speed * (1 - calm * 0.5), zero(k.ink));
    v('warpT').set(zero(this.trip) * (1 - calm * 0.75), time / 9, time * 0.05 * (1 - calm * 0.6), 0);
    v('gradeA').set(k.exposure, k.contrast, k.saturation, k.tint);
    v('gradeB').set(k.vignette + this.speed * 0.12, k.bloom * lerp(1, 1.25, this.fever), k.rays * this.sunUv.z, time);
    v('gradeC').set(zero(k.halftone), zero(k.thermal), zero(k.negative), zero(k.poster));
    v('gradeD').set(zero(k.mono), zero(k.scan), this.fever, calm);
    v('gradeE').set(this.flash * (1 - calm), this.dark > 0.003 ? -this.dark : this.white, zero(this.lids), zero(this.bars));
    v('gradeX').set(zero(this.delirium) * (1 - calm * 0.6), zero(this.cracks) * (1 - calm * 0.7), zero(k.rear), this.aspect);
    v('gradeN').set(this.weave, zero(this.drift) * (1 - calm * 0.75), zero(this.heat) * (1 - calm * 0.65), this.impact * (1 - calm));
    this.glow.sun.set(this.sunUv.x, this.sunUv.y, k.rays * this.sunUv.z);
    f.at<THREE.Vector3>('gradeLo').copy(this.lo);
    f.at<THREE.Vector3>('gradeHi').copy(this.hi);
    const lens = f.lens.uniforms['uLens']!.value as THREE.Vector4;
    lens.y = k.grain * 0.024;
    lens.z = time % 1;

    const t = this.tear;
    if (t.progress < 1) {
      t.progress = this.holdAt ?? Math.min(1, t.progress + dt / this.tearLength);
    }
    t.tear.uniforms['uP']!.value = t.progress;
    t.tear.uniforms['uClock']!.value = time;
    if (t.progress < 1 && this.phantom?.world.ready) {
      const ph = this.phantom;
      const on = ph.draw(this.renderer, this.mode, t.progress, time, t.tear.uniforms['uSeed']!.value as number);
      t.tear.uniforms['uPh']!.value = on ? 1 : 0;
      t.tear.uniforms['tPh']!.value = ph.target.texture;
      (t.tear.uniforms['uMouth']!.value as THREE.Vector4).copy(ph.mouth);
    }
    t.enabled = t.progress < 1 || t.echoAmount > 0;
    if (this.calm && !this.steady.enabled) this.steady.restart();
    this.steady.enabled = this.calm;
    this.steady.dt = dt;
    // The pass alternates between two targets; after its turn the fresh one is always first.
    this.steady.onDone = () => {
      f.mix.uniforms['gradeSmooth']!.value = this.steady.smooth;
    };
    this.composer.render(dt);
  }

  set flashColor(c: THREE.Vector3) {
    this.finish.at<THREE.Vector3>('gradeFlash').copy(c);
  }

  set nextColor(c: THREE.Vector3) {
    this.finish.at<THREE.Vector3>('gradeNext').copy(c);
  }

  set sunColor(c: THREE.Vector3) {
    this.finish.at<THREE.Vector3>('gradeSun').copy(c);
  }

  dispose(): void {
    this.composer.dispose();
  }
}

function setColor(out: THREE.Vector3, hex: number): void {
  const c = new THREE.Color(hex);
  // Normalised to keep split toning from changing brightness.
  const l = Math.max(0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b, 0.05);
  out.set(c.r / l, c.g / l, c.b / l);
}
