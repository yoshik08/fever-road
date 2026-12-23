interface TimerExt {
  TIME_ELAPSED_EXT: number;
  GPU_DISJOINT_EXT: number;
}

/**
 * How long the graphics card itself works on one frame. The time between two frames cannot tell: on a fast machine it is
 * the screen that sets it, on a slow one it may be the processor. Not every browser has the timer; then `ms` stays 0.
 */
export class Gauge {
  private ext: TimerExt | null;
  private query: WebGLQuery | null = null;
  private waiting = false;
  private open = false;
  private n = 0;
  private seen: number[] = [];
  /** Every how many frames one is timed. */
  every = 20;

  constructor(private gl: WebGL2RenderingContext) {
    this.ext = gl.getExtension('EXT_disjoint_timer_query_webgl2') as TimerExt | null;
  }

  begin(): void {
    const { gl, ext } = this;
    if (!ext) return;
    if (this.waiting && this.query) {
      if (!gl.getQueryParameter(this.query, gl.QUERY_RESULT_AVAILABLE)) return;
      this.waiting = false;
      const ns = gl.getQueryParameter(this.query, gl.QUERY_RESULT) as number;
      if (!gl.getParameter(ext.GPU_DISJOINT_EXT) && ns > 0) {
        this.seen.push(ns / 1e6);
        if (this.seen.length > 60) this.seen.shift();
      }
    }
    if (++this.n % this.every !== 0) return;
    this.query ??= gl.createQuery();
    if (!this.query) return;
    gl.beginQuery(ext.TIME_ELAPSED_EXT, this.query);
    this.open = true;
  }

  end(): void {
    if (!this.open || !this.ext) return;
    this.open = false;
    this.gl.endQuery(this.ext.TIME_ELAPSED_EXT);
    this.waiting = true;
  }

  clear(): void {
    this.seen.length = 0;
  }

  get samples(): number {
    return this.seen.length;
  }

  /** The middle one of what has been measured, in milliseconds. 0 without a timer. */
  get ms(): number {
    if (this.seen.length === 0) return 0;
    const s = [...this.seen].sort((a, b) => a - b);
    return s[s.length >> 1] as number;
  }
}
