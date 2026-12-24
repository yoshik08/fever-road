/** Shared GLSL. Everything drawn in road space goes through `bend`. */

export const NOISE = /* glsl */ `
#define PI 3.14159265
#define TAU 6.2831853
float sat(float v){return clamp(v,0.,1.);}
// Below zero pow is undefined, and one point of nothing becomes a black or white square as soon as it glows. A number that should end at 0 often ends
// a hair below it (1.-abs(dot(n,v)) with n a little too long), so from here on no pow in any dream ever sees one. For squares there is pw2.
#define pow(x,y) pow(max(x,0.),y)
float pw2(float v){return v*v;}
float h11(float p){p=fract(p*.1031);p*=p+33.33;p*=p+p;return fract(p);}
float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float h31(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
vec2 h22(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}
vec3 h33(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.xxy+p.yxx)*p.zyx);}
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
// Value noise between h21 or h31 of the corners. All corners at once, sharing what they have in common: the same numbers for half the work.
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);vec4 q=fract(vec4(i,i+1.)*.1031);vec4 X=q.xzxz,Y=q.yyww;
 vec4 s=Y*(2.*X+33.33)+X*(X+66.66);vec4 h=fract((X+Y+2.*s)*(X+s));vec2 m=mix(h.xz,h.yw,f.x);return mix(m.x,m.y,f.y);}
float vn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);vec3 a=fract(i*.1031),b=fract((i+1.)*.1031);
 vec4 X=vec4(a.x,b.x,a.x,b.x),Y=vec4(a.yy,b.yy),D=2.*X+31.32,S=X*31.32+Y*(Y+31.32),T=X+Y;
 vec4 s=S+a.z*D,t=S+b.z*D;vec4 h=mix(fract((T+2.*s)*(a.z+s)),fract((T+2.*t)*(b.z+t)),f.z);vec2 m=mix(h.xz,h.yw,f.x);return mix(m.x,m.y,f.y);}
#if QL==0
#define OCT 3
#else
#define OCT 5
#endif
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<OCT;i++){s+=a*vn(p);p=rot(.6)*p*2.03+7.1;a*=.5;}return s;}
float fbm(vec3 p){float a=.5,s=0.;for(int i=0;i<OCT;i++){s+=a*vn(p);p.xz=rot(.6)*p.xz;p=p*2.03+7.1;a*=.5;}return s;}
/** x: distance to nearest cell, y: distance to border-ish, z: cell id */
vec3 voro(vec2 p){vec2 i=floor(p),f=fract(p);float a=8.,b=8.,id=0.;
 for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y);vec2 o=h22(i+g);vec2 r=g+o-f;float d=dot(r,r);
 if(d<a){b=a;a=d;id=h21(i+g+3.7);}else if(d<b)b=d;}
 return vec3(sqrt(a),sqrt(b)-sqrt(a),id);}
vec3 pal(float t){return .5+.5*cos(TAU*(t+vec3(0.,.33,.67)));}
vec3 pal(float t,vec3 a,vec3 b,vec3 c,vec3 d){return a+b*cos(TAU*(c*t+d));}
float smin(float a,float b,float k){float h=max(k-abs(a-b),0.)/k;return min(a,b)-h*h*k*.25;}
float box2(vec2 p,vec2 b){vec2 d=abs(p)-b;return length(max(d,0.))+min(max(d.x,d.y),0.);}
#ifdef FRAG
float line(float d,float w){float a=fwidth(d)+1e-5;return 1.-smoothstep(w-a,w+a,abs(d));}
#endif
/** Point stars on the direction sphere. */
float stars(vec3 d,float scale,float density){vec3 p=d*scale;vec3 i=floor(p);vec3 f=fract(p)-.5;vec3 h=h33(i);
 float on=step(1.-density,h.x);float r=length(f-(h-.5)*.6);return on*smoothstep(.16,.0,r)*(.3+.7*h.y);}
float luma(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}
`;

export const COMMON = /* glsl */ `
uniform float uTime;
uniform float uFt;
uniform vec4 uCar;    // x, y, s, height above ground
uniform vec4 uDrive;  // speed, boost 0..1, steer, fever 0..1
uniform vec4 uBeat;   // kick, snare, beat phase, bar phase
uniform vec3 uCam;
uniform float uCurl;
uniform float uHw;
uniform float uWrap;
uniform float uCalm;
uniform vec4 uMem;    // four free values per flip
uniform vec4 uView;   // points of the picture across and down, how many of them make one of the page, points between the eyes' two looks
uniform float uFlip;  // -1 while the picture in the road is drawn
uniform vec3 uHaz;
uniform vec3 uEdge;
uniform vec3 uAcc;
uniform vec3 uRoadCol;
`;

export const BEND = /* glsl */ `
uniform highp sampler2D uPath;
uniform vec2 uPathInfo; // first s, 1 / spacing
vec3 qrot(vec4 q,vec3 v){return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v);}
void frameAt(float s,out vec3 P,out vec4 Q){
  float f=(s-uPathInfo.x)*uPathInfo.y;
  float g=clamp(f,0.,254.999);
  int i=int(g);float t=g-float(i);
  vec4 a=texelFetch(uPath,ivec2(i,0),0),b=texelFetch(uPath,ivec2(i+1,0),0);
  vec4 qa=texelFetch(uPath,ivec2(i,1),0),qb=texelFetch(uPath,ivec2(i+1,1),0);
  Q=normalize(mix(qa,qb,t));
  float ds=1./uPathInfo.y;
  vec3 ta=qrot(qa,vec3(0,0,-ds)),tb=qrot(qb,vec3(0,0,-ds));
  float t2=t*t,t3=t2*t;
  P=(2.*t3-3.*t2+1.)*a.xyz+(t3-2.*t2+t)*ta+(3.*t2-2.*t3)*b.xyz+(t3-t2)*tb;
  P+=qrot(Q,vec3(0,0,-1.))*(f-g)*ds;
}
float curlAt(float s);
/** r = (x, y, s) in road space, n = normal in (right, up, back). Returns the world position. */
vec3 bend(vec3 r,inout vec3 n){
  vec3 P;vec4 Q;frameAt(r.z,P,Q);
  float c=curlAt(r.z);
  vec3 o=vec3(r.xy,0.);
  if(abs(c)>1e-4){
    float R=1./c,a=r.x*c;float cs=cos(a),sn=sin(a);
    o=vec3((R-r.y)*sn,R-(R-r.y)*cs,0.);
    n=vec3(n.x*cs-n.y*sn,n.x*sn+n.y*cs,n.z);
  }
  n=qrot(Q,n);
  return P+qrot(Q,o);
}
vec3 bend(vec3 r){vec3 n=vec3(0,1,0);return bend(r,n);}
/** Keeps an object stiff: only its anchor follows the road, so big shapes off to the side do not shear. */
vec3 plant(vec3 c,vec3 p,inout vec3 n){
  vec3 P;vec4 Q;frameAt(c.z,P,Q);
  float k=curlAt(c.z);vec3 o=vec3(c.xy,0.);
  if(abs(k)>1e-4){float R=1./k,a=c.x*k;float cs=cos(a),sn=sin(a);
    o=vec3((R-c.y)*sn,R-(R-c.y)*cs,0.);p=vec3(p.x*cs-p.y*sn,p.x*sn+p.y*cs,p.z);n=vec3(n.x*cs-n.y*sn,n.x*sn+n.y*cs,n.z);}
  n=qrot(Q,n);return P+qrot(Q,o+p);
}
`;

export const SHADE = /* glsl */ `
uniform vec3 uSunDir;
uniform vec3 uSun;
uniform float uAmb;
uniform vec3 uFog;
uniform vec2 uFogP; // 1 / distance, tint
uniform samplerCube uEnv;
struct Surf{
  vec3 alb;      // base colour
  vec3 emi;      // light it gives off
  vec3 n;        // tangent-space bump on roads, world normal elsewhere
  float metal;
  float rough;
  float irid;
  float ao;
  float edge;    // strength of the built-in road edge line
  float fog;     // 0 ignores fog
  float alpha;
  vec3 r;        // road-space position: x, y, s
  vec3 l;        // object-space position
  vec4 sd;       // per-instance randoms
  vec4 u;        // free varying
  vec3 v;        // towards the eye
  vec3 w;        // world position
};
vec3 envL(vec3 d,float rough){return textureLod(uEnv,d,rough*6.).rgb;}
vec3 fogOf(vec3 dir){return mix(envL(dir,.42),uFog,uFogP.y);}
vec3 applyFog(vec3 c,vec3 w,float k){
  vec3 d=w-uCam;float l=length(d);float q=l*uFogP.x;
  float f=(1.-exp(-q*sqrt(q)))*k;
  return mix(c,fogOf(d/l),f);
}
#ifdef SUNMAP
uniform highp sampler2DShadow uShade;
uniform mat4 uShadeM;
uniform vec4 uShadeP; // points across, 1 / points across, strength, metres per point
/** How much of the sun gets here. Nine looks weigh five by five points like a tent (Castano), without a grain. */
float sunlit(vec3 w,vec3 N,float ndl){
  if(uShadeP.z<=0.)return 1.;
#ifndef GROUND
  // The ground is not in the map and needs no room. Everything else must not fall into its own shadow.
  w+=N*uShadeP.w*(2.6-1.6*sat(ndl))+uSunDir*uShadeP.w*1.5;
#endif
  vec3 q=(uShadeM*vec4(w,1.)).xyz;vec2 e=abs(q.xy-.5);float rim=smoothstep(.5,.40,max(e.x,e.y));
  if(rim<=0.||q.z>=1.)return 1.;
  vec2 uv=q.xy*uShadeP.x,b=floor(uv+.5),f=uv+.5-b;b=(b-.5)*uShadeP.y;
#if QL>1 || defined(FINE)
  vec3 U=vec3(4.-3.*f.x,7.,1.+3.*f.x),W=vec3(4.-3.*f.y,7.,1.+3.*f.y);
  vec3 u=(vec3(3.-2.*f.x,3.+f.x,f.x)/U+vec3(-2.,0.,2.))*uShadeP.y,v=(vec3(3.-2.*f.y,3.+f.y,f.y)/W+vec3(-2.,0.,2.))*uShadeP.y;
#define SH(i,j) U[i]*W[j]*texture(uShade,vec3(b+vec2(u[i],v[j]),q.z))
  float s=(SH(0,0)+SH(1,0)+SH(2,0)+SH(0,1)+SH(1,1)+SH(2,1)+SH(0,2)+SH(1,2)+SH(2,2))/144.;
#else
  vec2 U=vec2(3.-2.*f.x,1.+2.*f.x),W=vec2(3.-2.*f.y,1.+2.*f.y);
  vec2 u=(vec2(2.-f.x,f.x)/U+vec2(-1.,1.))*uShadeP.y,v=(vec2(2.-f.y,f.y)/W+vec2(-1.,1.))*uShadeP.y;
#define SH(i,j) U[i]*W[j]*texture(uShade,vec3(b+vec2(u[i],v[j]),q.z))
  float s=(SH(0,0)+SH(1,0)+SH(0,1)+SH(1,1))/16.;
#endif
  return mix(1.,s,rim*uShadeP.z);
}
#endif
#ifdef MIRROR
uniform sampler2D uMirror;
uniform vec4 uMirrorP; // 1 / size of the picture, strength, softest copy
/** What stands on the road, in the road. Rough asphalt draws it out towards the eye, as rain does with lamps. */
vec3 mirrored(vec3 sky,float rough,vec3 n){
  if(uMirrorP.z<=0.)return sky;
  vec2 uv=gl_FragCoord.xy*uMirrorP.xy+vec2(n.x,-n.z)*.07;float l=min(rough*1.3,1.)*uMirrorP.w,d=.002+rough*.035;vec4 c=vec4(0.);
  for(int i=0;i<4;i++)c+=textureLod(uMirror,uv+vec2(0.,(float(i)-1.5)*d),l);
  c*=.25*uMirrorP.z;return sky*(1.-c.a)+c.rgb;}
#endif
vec3 light(Surf o,vec3 N,vec3 V){
  float nv=sat(dot(N,V));
  vec3 R=reflect(-V,N);
  vec3 f0=mix(vec3(.045),o.alb,o.metal);
  if(o.irid>0.){vec3 film=pal(nv*1.15+dot(o.l,vec3(.11))+.12*uTime*.3);f0=mix(f0,film*(.55+.45*o.metal),o.irid);}
  float gr=1.-nv,gr2=gr*gr;
  vec3 F=f0+(max(vec3(1.-o.rough),f0)-f0)*(gr2*gr2*gr);
  vec3 irr=envL(N,.95)*uAmb;
  float ndl=dot(N,uSunDir);
  float wrap=sat(ndl*.7+.3);wrap*=wrap;
  vec3 H=normalize(V+uSunDir);
  float a=max(o.rough*o.rough,.004);float nh=max(dot(N,H),0.);
  float dd=nh*nh*(a*a-1.)+1.;
  float spec=min(a*a/(PI*dd*dd)*.25*sat(ndl*4.),40.);
  vec3 sun=uSun,seen=envL(R,o.rough);float sky=1.;
#ifdef SUNMAP
#ifdef GROUND
  float sh=sunlit(o.w,N,ndl);
#else
  // Round the back, where the sun does not reach anyway, light may still seep over the edge.
  float sh=ndl>-.05?mix(1.,sunlit(o.w,N,ndl),smoothstep(-.05,.2,ndl)):1.;
#endif
  // Whatever hides the sun hides the bright sky around it as well. Dark asphalt shows nothing but that sky.
  sun*=sh;irr*=.58+.42*sh;
#ifdef GROUND
  sky=.42+.58*sh;
#endif
#endif
#ifdef MIRROR
  seen=mirrored(seen,o.rough,o.n);
#endif
  return o.alb*(1.-o.metal)*(irr+sun*wrap)*o.ao+seen*F*mix(1.,o.ao,.6)*sky+sun*spec*F+o.emi;
}
/** Holds HDR in a range the bloom chain can digest and swallows NaN. */
vec3 safe(vec3 c){return min(max(c,vec3(0.)),vec3(48.));}
`;

/** Growth of scenery at the edge of sight hides the wrap-around. */
export const INSTANCE = /* glsl */ `
attribute vec4 iA; // s, x, y, scale
attribute vec4 iB; // yaw, r1, r2, r3
uniform vec2 uLoop; // length, behind
`;
