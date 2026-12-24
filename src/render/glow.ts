import { Pass } from 'postprocessing';
import * as THREE from 'three';

type U = THREE.IUniform;

export const FULLSCREEN = 'varying vec2 vUv;void main(){vUv=position.xy*.5+.5;gl_Position=vec4(position.xy,1.,1.);}';

export const screenMaterial = (fragmentShader: string, uniforms: Record<string, U>, defines: Record<string, string | number> = {}): THREE.ShaderMaterial =>
  new THREE.ShaderMaterial({ vertexShader: FULLSCREEN, fragmentShader, uniforms, defines, depthTest: false, depthWrite: false, toneMapped: false });

/** Everything brighter than a lit wall, at half the size. Four soft looks cover sixteen points, so a single bright one does not flicker. */
const BRIGHT = /* glsl */ `
precision highp float;uniform sampler2D tIn;uniform vec2 uPx;varying vec2 vUv;
vec3 T(vec2 u){vec3 c=min(texture2D(tIn,u).rgb,vec3(48.));return c*smoothstep(.92,1.27,dot(c,vec3(.2126,.7152,.0722)));}
void main(){vec2 d=uPx*.75;gl_FragColor=vec4((T(vUv+d)+T(vUv-d)+T(vUv+vec2(d.x,-d.y))+T(vUv+vec2(-d.x,d.y)))*.25,1.);}`;

const DOWN = /* glsl */ `
precision highp float;uniform sampler2D tIn;uniform vec2 uPx;varying vec2 vUv;
vec3 T(vec2 u){return texture2D(tIn,u).rgb;}
void main(){vec2 d=uPx;gl_FragColor=vec4(T(vUv)*.5+(T(vUv+d)+T(vUv-d)+T(vUv+vec2(d.x,-d.y))+T(vUv+vec2(-d.x,d.y)))*.125,1.);}`;

/** A wide glow is spread over the next narrower one. Four looks between the points weigh their nine neighbours like a tent. */
const UP = /* glsl */ `
precision highp float;uniform sampler2D tIn;uniform sampler2D tHere;uniform vec2 uPx;varying vec2 vUv;
vec3 T(vec2 u){return texture2D(tIn,u).rgb;}
void main(){vec2 d=uPx*.5;vec3 w=(T(vUv+d)+T(vUv-d)+T(vUv+vec2(d.x,-d.y))+T(vUv+vec2(-d.x,d.y)))*.25;
 gl_FragColor=vec4(mix(texture2D(tHere,vUv).rgb,w,.7),1.);}`;

/** Light that gets past the edges of things in front of the sun. Only what is close to it may scatter, or every lamp and exhaust would grow a beam. */
const RAYS = /* glsl */ `
precision highp float;uniform sampler2D tIn;uniform vec4 uSunAt;varying vec2 vUv; // u, v, frame, aspect
void main(){vec2 st=uSunAt.xy-vUv;st*=min(1.,.8/max(length(st),1e-3))/float(STEPS);
 float ign=fract(52.9829189*fract(dot(gl_FragCoord.xy+5.588*uSunAt.z,vec2(.06711056,.00583715))));
 vec2 q=vUv+st*ign;float dec=1.;vec3 s=vec3(0.);
 for(int i=0;i<STEPS;i++){float near=smoothstep(.42,.08,length((q-uSunAt.xy)*vec2(uSunAt.w,1.)));s+=min(texture2D(tIn,q).rgb,vec3(4.))*dec*near;dec*=DECAY;q+=st;}
 gl_FragColor=vec4(s*(1.5/float(STEPS)),1.);}`;

const target = (o: THREE.RenderTargetOptions): THREE.WebGLRenderTarget => new THREE.WebGLRenderTarget(1, 1, { depthBuffer: false, ...o });

let lean: THREE.RenderTargetOptions | null = null;
/** Colours brighter than white in half the memory, where the card can draw into them. Nobody sees the difference in something this soft. */
export function leanLight(r: THREE.WebGLRenderer): THREE.RenderTargetOptions {
  if (lean) return lean;
  const gl = r.getContext() as WebGL2RenderingContext;
  const t = gl.createTexture();
  const f = gl.createFramebuffer();
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.R11F_G11F_B10F, 4, 4);
  gl.bindFramebuffer(gl.FRAMEBUFFER, f);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
  const ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
  gl.deleteFramebuffer(f);
  gl.deleteTexture(t);
  r.resetState();
  return (lean = ok ? { type: THREE.UnsignedInt101111Type, format: THREE.RGBFormat } : { type: THREE.HalfFloatType });
}

/**
 * The glow around bright things and the rays around the sun. Both are made of the same small pictures: half the size at first, then half
 * of that again and again. Reads the finished world, writes nothing anybody else draws into.
 */
export class GlowPass extends Pass {
  private bright: THREE.ShaderMaterial;
  private down: THREE.ShaderMaterial;
  private up: THREE.ShaderMaterial;
  private rays: THREE.ShaderMaterial;
  private narrow: THREE.WebGLRenderTarget[];
  private wide: THREE.WebGLRenderTarget[];
  private beam: THREE.WebGLRenderTarget;
  /** u, v and how much of the sun can be seen. Without any there are no rays, and nobody pays for them. */
  sun = new THREE.Vector3();
  private frame = 0;

  constructor(r: THREE.WebGLRenderer, levels: number, steps: number) {
    super('GlowPass');
    this.needsSwap = false;
    const o = leanLight(r);
    this.narrow = Array.from({ length: levels }, () => target(o));
    this.wide = Array.from({ length: levels - 1 }, () => target(o));
    this.beam = target(o);
    const px = (): U => ({ value: new THREE.Vector2() });
    this.bright = screenMaterial(BRIGHT, { tIn: { value: null }, uPx: px() });
    this.down = screenMaterial(DOWN, { tIn: { value: null }, uPx: px() });
    this.up = screenMaterial(UP, { tIn: { value: null }, tHere: { value: null }, uPx: px() });
    this.rays = screenMaterial(RAYS, { tIn: { value: null }, uSunAt: { value: new THREE.Vector4(0.5, 0.5, 0, 1.7) } }, { STEPS: steps, DECAY: Math.pow(0.24, 1 / steps).toFixed(5) });
  }

  get texture(): THREE.Texture {
    return (this.wide[0] as THREE.WebGLRenderTarget).texture;
  }

  get beams(): THREE.Texture {
    return this.beam.texture;
  }

  private draw(r: THREE.WebGLRenderer, m: THREE.ShaderMaterial, from: THREE.WebGLRenderTarget, to: THREE.WebGLRenderTarget): void {
    m.uniforms['tIn']!.value = from.texture;
    if (m.uniforms['uPx']) (m.uniforms['uPx'].value as THREE.Vector2).set(1 / from.width, 1 / from.height);
    this.fullscreenMaterial = m;
    r.setRenderTarget(to);
    r.render(this.scene, this.camera);
  }

  override render(r: THREE.WebGLRenderer, input: THREE.WebGLRenderTarget): void {
    const { narrow, wide } = this;
    let last = input;
    narrow.forEach((t, i) => {
      this.draw(r, i ? this.down : this.bright, last, t);
      last = t;
    });
    for (let i = wide.length - 1; i >= 0; i--) {
      const to = wide[i] as THREE.WebGLRenderTarget;
      this.up.uniforms['tHere']!.value = (narrow[i] as THREE.WebGLRenderTarget).texture;
      this.draw(r, this.up, last, to);
      last = to;
    }
    if (this.sun.z <= 0.001) return;
    const u = this.rays.uniforms['uSunAt']!.value as THREE.Vector4;
    u.set(this.sun.x, this.sun.y, (this.frame = (this.frame + 1) % 64), this.beam.width / this.beam.height);
    this.draw(r, this.rays, narrow[1] as THREE.WebGLRenderTarget, this.beam);
  }

  override setSize(w: number, h: number): void {
    const half = (n: number, i: number): number => Math.max(1, Math.round(n / 2 ** (i + 1)));
    this.narrow.forEach((t, i) => t.setSize(half(w, i), half(h, i)));
    this.wide.forEach((t, i) => t.setSize(half(w, i), half(h, i)));
    this.beam.setSize(half(w, 1), half(h, 1));
  }

  override dispose(): void {
    super.dispose();
    for (const m of [this.bright, this.down, this.up, this.rays]) m.dispose();
    for (const t of [...this.narrow, ...this.wide, this.beam]) t.dispose();
  }
}
