import * as THREE from 'three';
import { screenMaterial } from './glow';

/**
 * The last look at the picture, at the full resolution of the screen, whatever size it was drawn in. It smooths steps along edges, also
 * those that four samples a point cannot help with (stripes drawn by a shader, neon against the dark), sharpens what is flat, and lays
 * the grain on top, as fine as the screen can show it. Brightness travels in the alpha of the picture.
 */
const LENS = /* glsl */ `
precision highp float;uniform sampler2D tIn;uniform vec2 uPx;uniform vec4 uLens; // sharpness, grain, time, 0
varying vec2 vUv;
vec4 T(vec2 u){return texture2D(tIn,u);}
void main(){
  vec2 d=uPx*.5;vec4 m=T(vUv),a=T(vUv-d),b=T(vUv+vec2(d.x,-d.y)),c=T(vUv+vec2(-d.x,d.y)),e=T(vUv+d);
  float lo=min(m.a,min(min(a.a,b.a),min(c.a,e.a))),hi=max(m.a,max(max(a.a,b.a),max(c.a,e.a))),step_=hi-lo;
  vec3 o=m.rgb,soft=(a.rgb+b.rgb+c.rgb+e.rgb)*.25;
  if(step_>max(.045,hi*.11)){
    vec2 t=vec2((a.a+b.a)-(c.a+e.a),(b.a+e.a)-(a.a+c.a));float k=1./(min(abs(t.x),abs(t.y))+max((a.a+b.a+c.a+e.a)*.03125,1./128.));
    t=clamp(t*k,-7.,7.)*uPx;
    vec4 p=.5*(T(vUv-t*.16667)+T(vUv+t*.16667)),q=p*.5+.25*(T(vUv-t*.5)+T(vUv+t*.5));
    o=q.a<lo||q.a>hi?p.rgb:q.rgb;
  }
  o+=(m.rgb-soft)*uLens.x*(1.-min(step_*1.6,1.));
  vec3 h=fract(vec3(gl_FragCoord.xyx+uLens.z*91.7)*.1031);h+=dot(h,h.yzx+33.33);
  o+=(fract((h.x+h.y)*h.z)-.5)*uLens.y*(1.-.6*m.a);
  gl_FragColor=vec4(o,1.);
}`;

export const lensMaterial = (): THREE.ShaderMaterial =>
  screenMaterial(LENS, { tIn: { value: null }, uPx: { value: new THREE.Vector2() }, uLens: { value: new THREE.Vector4(0.5, 0, 0, 0) } });
