import * as THREE from 'three';
import type { Quality } from './quality';
import { canAsk, compiled, oneThread, REST } from './ready';
import type { World } from './world';

/**
 * Weaves the next dream while the current one is on screen: a little geometry, one shader compile or
 * one tiny draw per frame. Warm-up targets use the same format as the composer's, because three.js
 * and the driver both treat a different target as a different shader variant.
 */
export class Loom {
  private target: THREE.WebGLRenderTarget;
  private pending = 0;
  private stage: 'jobs' | 'compile' | 'wait' | 'env' | 'draw' | 'done' = 'done';
  private index = 0;
  private textures: THREE.Texture[] = [];
  world: World | null = null;
  /**
   * Compiles in flight. The driver works on other threads, but its results still pass through the one
   * thread that also draws, so during play shaders go in single file.
   */
  private lanes = 1;
  /** Somebody is waiting: several shaders at once until the queue is empty. */
  set hasty(on: boolean) {
    this.lanes = on ? 16 : 1;
  }
  /** Worlds to weave after the current one. */
  private queue: World[] = [];
  /** Worlds nobody is waiting for yet. Woven whenever there is nothing better to do. */
  private spare: World[] = [];
  /** With `?debug=1`: how long the driver took for every shader, `[world, number, name, ms]`. */
  static times: [string, number, string, number][] | null = null;
  /** Longest slice in milliseconds, for the debug overlay. */
  worst = 0;

  constructor(
    private renderer: THREE.WebGLRenderer,
    private camera: THREE.PerspectiveCamera,
    quality: Quality,
    /** Worlds that are only wanted for their shaders. */
    private shells = false,
  ) {
    const gl = renderer.getContext() as WebGL2RenderingContext;
    this.unasked = !canAsk(gl) && !oneThread(gl);
    this.target = new THREE.WebGLRenderTarget(48, 32, { type: THREE.HalfFloatType, samples: quality.msaa, depthBuffer: true });
  }

  /** `pending` survives a change of plan: shaders already in flight still occupy the driver. */
  start(world: World, then: readonly World[] = []): void {
    this.shelve();
    this.queue = [...then];
    this.begin(world);
  }

  /** Weaves these too, but lets everything else go first. */
  later(worlds: readonly World[]): void {
    this.spare.push(...worlds);
    if (this.stage === 'done') this.advance();
  }

  /** A spare world that was interrupted goes back to the front of its line. What is already compiled stays compiled. */
  private shelve(): void {
    if (this.world && this.idle && !this.world.ready) this.spare.unshift(this.world);
    this.idle = false;
  }
  private idle = false;

  /** When the last shader of this world went to a driver that cannot say when it is done. */
  private rested = 0;
  private unasked: boolean;

  private begin(world: World): void {
    this.world = world;
    this.rested = 0;
    this.stage = 'jobs';
    this.index = 0;
  }

  private advance(): void {
    const next = this.queue.shift();
    if (next) {
      this.idle = false;
      this.begin(next);
      return;
    }
    this.lanes = Math.min(this.lanes, 1);
    while (this.spare.length > 0) {
      const w = this.spare.shift() as World;
      if (w.ready || w.dropped) continue;
      this.idle = true;
      this.begin(w);
      return;
    }
  }

  cancel(): void {
    this.shelve();
    this.lanes = 1;
    this.queue = [];
    this.world = null;
    this.stage = 'done';
  }

  get label(): string {
    return `${this.world?.def.id ?? '-'}:${this.stage}${this.index}`;
  }

  /** How far the current world is, 0 to 1. */
  get part(): number {
    const n = this.world?.drawables.length ?? 0;
    return this.stage === 'jobs' || n === 0 ? 0 : this.stage === 'draw' ? 0.7 + (0.3 * this.index) / n : Math.min(0.7, (0.7 * (this.index - this.pending)) / n);
  }

  /** Leaves everything alone that nobody is waiting for. */
  forget(): void {
    this.spare.length = 0;
  }

  get busy(): boolean {
    return this.stage !== 'done';
  }

  /** Spends about `budget` milliseconds. */
  work(budget: number): void {
    if (this.world?.dropped && this.idle) {
      this.idle = false;
      this.world = null;
      this.stage = 'done';
      this.advance();
    }
    if (!this.world || this.stage === 'done') return;
    const t0 = performance.now();
    if (this.stage === 'wait' && this.pending <= 0 && this.lanes === 1 && budget < 10 && this.unasked) {
      this.rested ||= t0;
      if (t0 - this.rested < (this.shells ? 600 : REST)) return;
    }
    do {
      if ((this.stage === 'compile' && this.pending >= this.lanes) || (this.stage === 'wait' && this.pending > 0)) break;
      const stage = this.stage;
      // A finished world hands over to the next one in the queue, so ask again every time.
      this.step(this.world);
      // These three wait on the graphics process, so one per frame is all a frame can afford.
      if (this.lanes === 1 && (stage === 'compile' || stage === 'env' || stage === 'draw')) break;
    } while (this.busy && performance.now() - t0 < budget);
    this.worst = Math.max(this.worst, performance.now() - t0);
  }

  private step(w: World): void {
    const r = this.renderer;
    switch (this.stage) {
      case 'jobs': {
        const job = w.jobs.shift();
        if (job) job.run();
        else {
          this.stage = 'compile';
          this.index = 0;
          this.textures = this.shells ? [] : [w.path.texture, ...w.textures];
        }
        return;
      }
      case 'compile': {
        const tex = this.textures.pop();
        if (tex) {
          r.initTexture(tex);
          return;
        }
        const m = w.drawables[this.index++];
        if (!m) {
          this.stage = 'wait';
          return;
        }
        const old = r.getRenderTarget();
        r.setRenderTarget(this.target);
        this.pending++;
        w.compiling++;
        const [t0, i] = [performance.now(), this.index - 1];
        const done = (): void => {
          Loom.times?.push([w.def.id, i, m.name, Math.round(performance.now() - t0)]);
          this.pending--;
          w.compiling--;
        };
        compiled(r, m, this.camera, w.scene).then(done, done);
        r.setRenderTarget(old);
        return;
      }
      case 'wait':
        if (this.pending <= 0) {
          this.stage = this.shells ? 'draw' : 'env';
          this.index = 0;
        }
        return;
      case 'env':
        if (this.index++ < 6) w.probe(r, true);
        else {
          this.stage = 'draw';
          this.index = 0;
        }
        return;
      case 'draw': {
        const m = w.drawables[this.index++];
        if (!m) {
          this.stage = 'done';
          w.ready = true;
          this.advance();
          return;
        }
        const t0 = performance.now();
        this.drawOne(w, m);
        if (Loom.times && performance.now() - t0 > 20) Loom.times.push([`${w.def.id} first draw`, this.index - 1, m.name, Math.round(performance.now() - t0)]);
        return;
      }
      case 'done':
    }
  }

  private drawOne(w: World, m: THREE.Mesh): void {
    const r = this.renderer;
    const seen = w.drawables.map((d) => d.visible);
    for (const d of w.drawables) d.visible = d === m;
    const geo = m.geometry as THREE.InstancedBufferGeometry;
    const n = geo.instanceCount;
    if (geo.isInstancedBufferGeometry && n === 0) geo.instanceCount = 1;
    const old = r.getRenderTarget();
    r.setRenderTarget(this.target);
    r.render(w.scene, this.camera);
    r.setRenderTarget(old);
    if (geo.isInstancedBufferGeometry) geo.instanceCount = n;
    w.drawables.forEach((d, i) => (d.visible = seen[i] as boolean));
  }

  /** Finishes everything now. Only for boot, before anything is on screen. */
  async finish(): Promise<void> {
    // Not for the spare ones: nobody is waiting for those.
    while (this.busy && !this.idle) {
      this.lanes = 64;
      this.work(24);
      await new Promise((r) => setTimeout(r, 0));
    }
    this.lanes = 1;
  }

  dispose(): void {
    this.spare.length = this.queue.length = 0;
    this.target.dispose();
  }
}
