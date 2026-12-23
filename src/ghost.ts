import type { Sim } from './sim/sim';

const EVERY = 12; // simulation steps, i.e. ten samples a second
const KEY = 'fever-road-ghost';
const MAX = 4800; // eight minutes

export interface Ghost {
  code: string;
  score: number;
  /** flip index, s, x, y per sample */
  data: Float32Array;
  count: number;
}

export interface GhostPose {
  s: number;
  x: number;
  y: number;
}

/** Remembers how you drove a dream, so the next attempt has company. */
export class Haunting {
  private buf = new Float32Array(MAX * 4);
  private n = 0;
  /** Best drive of the last dream, kept while the page lives. */
  private last: Ghost | null = null;
  /** Tonight's best, kept in localStorage. */
  private night: Ghost | null = load();
  current: Ghost | null = null;

  begin(code: string): void {
    this.n = 0;
    this.current = [this.last, this.night].find((g) => g?.code === code) ?? null;
  }

  record(g: Sim): void {
    if (g.tick % EVERY !== 0 || this.n >= MAX) return;
    const c = g.car;
    this.buf.set([g.flip.plan.index, c.s, c.x, c.y], this.n * 4);
    this.n++;
  }

  finish(code: string, score: number, daily: boolean): void {
    if (this.n < 20) return;
    const old = [this.last, this.night].find((g) => g?.code === code);
    if (old && old.score >= score) return;
    const g: Ghost = { code, score, data: this.buf.slice(0, this.n * 4), count: this.n };
    this.last = g;
    if (daily) {
      this.night = g;
      store(g);
    }
  }

  /** Where the other you was at this moment, or null if it was in another dream by then. */
  at(g: Sim, ahead: number): GhostPose | null {
    const h = this.current;
    if (!h) return null;
    const f = (g.tick + ahead) / EVERY - 1;
    const i = Math.floor(f);
    if (i < 0 || i + 1 >= h.count) return null;
    const a = i * 4;
    const d = h.data;
    if (d[a] !== g.flip.plan.index || d[a + 4] !== d[a]) return null;
    const t = f - i;
    const mix = (k: number): number => (d[a + k] as number) + ((d[a + 4 + k] as number) - (d[a + k] as number)) * t;
    return { s: mix(1), x: mix(2), y: mix(3) };
  }
}

/** Quarter-metre along, centimetres across: small enough for localStorage. */
function store(g: Ghost): void {
  try {
    const q = new Int16Array(g.count * 4);
    for (let i = 0; i < g.count; i++) {
      q[i * 4] = g.data[i * 4] as number;
      q[i * 4 + 1] = Math.round((g.data[i * 4 + 1] as number) * 4);
      q[i * 4 + 2] = Math.round((g.data[i * 4 + 2] as number) * 100);
      q[i * 4 + 3] = Math.round((g.data[i * 4 + 3] as number) * 100);
    }
    const bytes = new Uint8Array(q.buffer);
    let s = '';
    for (let i = 0; i < bytes.length; i += 4096) s += String.fromCharCode(...bytes.subarray(i, i + 4096));
    localStorage.setItem(KEY, JSON.stringify({ v: 1, code: g.code, score: g.score, data: btoa(s) }));
  } catch {
    // No room for ghosts tonight.
  }
}

function load(): Ghost | null {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? 'null') as { v?: number; code?: string; score?: number; data?: string } | null;
    if (!raw || raw.v !== 1 || typeof raw.code !== 'string' || typeof raw.data !== 'string') return null;
    const bytes = Uint8Array.from(atob(raw.data), (c) => c.charCodeAt(0));
    const q = new Int16Array(bytes.buffer, 0, Math.floor(bytes.length / 2));
    const count = Math.floor(q.length / 4);
    const data = new Float32Array(count * 4);
    for (let i = 0; i < count; i++) data.set([q[i * 4] as number, (q[i * 4 + 1] as number) / 4, (q[i * 4 + 2] as number) / 100, (q[i * 4 + 3] as number) / 100], i * 4);
    return { code: raw.code, score: Number(raw.score) || 0, data, count };
  } catch {
    return null;
  }
}
