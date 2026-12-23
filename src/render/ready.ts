import type * as THREE from 'three';

/**
 * Compiles everything `object` needs and resolves once it can be drawn without a wait. Chromium and Safari translate shaders
 * beside the page and can be asked whether one is done. Firefox does it in the one thread that also draws: ask about the first
 * of forty and the page stands still until all of them are finished. So there they go one at a time, each is waited for, and
 * the page gets its turn in between. (A fence would not stop the page at all, but Firefox takes a second to notice each.)
 * Chrome on a phone also translates beside the page but has nobody to ask, and every question stops it until the answer is
 * there. So nobody asks, and the loom leaves such shaders alone for `REST` before it draws with them.
 */
export function compiled(r: THREE.WebGLRenderer, object: THREE.Object3D, camera: THREE.Camera, scene: THREE.Scene): Promise<void> {
  const gl = r.getContext() as WebGL2RenderingContext;
  if (canAsk(gl)) return r.compileAsync(object, camera, scene).then(() => undefined);
  if (!oneThread(gl)) {
    r.compile(object, camera, scene);
    return painted();
  }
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
    return painted();
  });
  turn = mine.catch(() => undefined);
  return mine;
}

/** A whole picture, not only a moment: with short pauses the browser never gets round to painting. A hidden page paints nothing. */
const painted = (): Promise<void> => new Promise((ok) => {
  const late = setTimeout(ok, 120);
  requestAnimationFrame(() => setTimeout(() => { clearTimeout(late); ok(); }, 0));
});

/** Milliseconds between the last shader of a world and its first use where nobody can be asked. A Snapdragon 7+ Gen 3 needs about two seconds for thirty. */
export const REST = 4000;

/** The question and the menu are painted first. */
let turn: Promise<void> = new Promise((ok) => setTimeout(ok, 350));
const known = new WeakSet<WebGLProgram>();

let asks: boolean | null = null;
/** Whether this browser translates shaders beside the game and not instead of it. */
export const canAsk = (gl: WebGL2RenderingContext): boolean => (asks ??= gl.getExtension('KHR_parallel_shader_compile') !== null);
/** Firefox: shaders are translated in the thread that draws. */
export const oneThread = (gl: WebGL2RenderingContext): boolean => !canAsk(gl) && /firefox/i.test(navigator.userAgent);
