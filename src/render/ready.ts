import type * as THREE from 'three';

/**
 * Compiles everything `object` needs and resolves once it can be drawn without a wait. Chromium and Safari translate shaders
 * beside the page and can be asked whether one is done. Firefox does it in the one thread that also draws: ask about the first
 * of forty and the page stands still until all of them are finished. So there they go one at a time, each is waited for, and
 * the page gets its turn in between. (A fence would not stop the page at all, but Firefox takes a second to notice each.)
 */
export function compiled(r: THREE.WebGLRenderer, object: THREE.Object3D, camera: THREE.Camera, scene: THREE.Scene): Promise<void> {
  const gl = r.getContext() as WebGL2RenderingContext;
  if (canAsk(gl)) return r.compileAsync(object, camera, scene).then(() => undefined);
  const target = r.getRenderTarget();
  const mine = turn.then(() => {
    const old = r.getRenderTarget();
    r.setRenderTarget(target);
    r.compile(object, camera, scene);
    r.setRenderTarget(old);
    for (const p of r.info.programs ?? []) {
      const program = (p as unknown as { program: WebGLProgram }).program;
      if (known.has(program)) continue;
      known.add(program);
      gl.getProgramParameter(program, gl.LINK_STATUS);
    }
    // A whole picture, not only a moment: with short pauses the browser never gets round to painting. A hidden page paints nothing.
    return new Promise<void>((ok) => {
      const late = setTimeout(ok, 120);
      requestAnimationFrame(() => setTimeout(() => { clearTimeout(late); ok(); }, 0));
    });
  });
  turn = mine.catch(() => undefined);
  return mine;
}

/** The question and the menu are painted first. */
let turn: Promise<void> = new Promise((ok) => setTimeout(ok, 350));
const known = new WeakSet<WebGLProgram>();

let asks: boolean | null = null;
/** Whether this browser translates shaders beside the game and not instead of it. */
export const canAsk = (gl: WebGL2RenderingContext): boolean => (asks ??= gl.getExtension('KHR_parallel_shader_compile') !== null);
