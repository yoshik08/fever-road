import type * as THREE from 'three';
import { Loom } from './loom';
import type { Quality } from './quality';
import type { Stock, World } from './world';

/**
 * One thing to have in store. `make` builds its shell, which fills the shelf. `key` has to name everything that decides about shapes and shaders:
 * the dream, its changes, the seed (a passer-by is rolled with it), the car, whether a ghost drives along, and what has been conjured up.
 */
export interface Recipe {
  key: string;
  make: (shelf: Stock) => World;
}

/** Dreams and film sets whose shaders are kept: a night with its films, and a few more. */
const KEEP = 14;

/**
 * A night in store. A phone and Firefox cannot translate a shader beside the game: each stops the picture for 50 to 166 ms, and a
 * night needs about a hundred. Building its shapes costs a phone another tenth of a second here and there. So there every dream of
 * a night is made once beforehand as a shell: its shapes and pictures go on a shelf, its materials are kept, and with them the
 * shaders. The dream itself then finds everything waiting.
 */
export class Pantry {
  /** How many dreams and sets have their shaders kept, for tests. */
  get stored(): number {
    return this.kept.size;
  }

  private loom: Loom;
  private kept = new Map<string, THREE.Material[]>();
  private shelves = new Map<string, Stock>();
  private wanted: Recipe[] = [];
  /** Everything the next run needs. The rest is kept as long as there is room, because people like to go again. */
  private needed = new Set<string>();
  private shell: { key: string; world: World; shelf: Stock } | null = null;
  private of = 0;
  private restAt = 0;

  constructor(renderer: THREE.WebGLRenderer, camera: THREE.PerspectiveCamera, quality: Quality) {
    this.loom = new Loom(renderer, camera, quality, true);
  }

  /** From now on these, in this order. What is there already is left out. */
  want(list: readonly Recipe[]): void {
    const seen = new Set<string>();
    this.needed = new Set(list.map((d) => d.key));
    // What was meant for another run only takes up room.
    for (const k of this.shelves.keys()) if (!list.some((d) => d.key === k)) this.shelves.delete(k);
    this.wanted = list.filter((d) => !this.shelves.has(d.key) && d.key !== this.shell?.key && !seen.has(d.key) && seen.add(d.key));
    this.of = Math.max(1, this.left);
  }

  /** The shelf of one dream, for the dream. It is empty afterwards. */
  take(key: string): Stock | null {
    const shelf = this.shelves.get(key) ?? null;
    this.shelves.delete(key);
    return shelf;
  }

  private get left(): number {
    return this.wanted.length + (this.shell ? 1 : 0);
  }

  get full(): boolean {
    return this.left === 0;
  }

  /** 0 to 1. */
  get progress(): number {
    return Math.min(1, 1 - (this.left - (this.shell ? this.loom.part : 0)) / this.of);
  }

  /** Whole frames while somebody waits, and a bite now and then behind a menu, where a hitch is only half as bad. */
  work(waiting: boolean): void {
    const now = performance.now();
    if (this.full || (!waiting && now < this.restAt)) return;
    if (!this.shell) {
      const d = this.wanted.shift();
      if (!d) return;
      const shelf: Stock = new Map();
      const world = d.make(shelf);
      this.shell = { key: d.key, world, shelf };
      this.loom.start(world);
    }
    this.loom.hasty = waiting;
    this.loom.work(waiting ? 60 : 1);
    this.restAt = performance.now() + 170;
    if (!this.shell.world.ready) return;
    this.shelves.set(this.shell.key, this.shell.shelf);
    const old = this.kept.get(this.shell.key);
    this.kept.delete(this.shell.key);
    this.kept.set(this.shell.key, this.shell.world.shed());
    for (const m of old ?? []) m.dispose();
    this.shell = null;
    // The longest unused first. A shader lives as long as a material that uses it, so without this an evening on a phone would never let go of one.
    for (const [key, list] of this.kept) {
      if (this.kept.size <= KEEP) break;
      if (this.needed.has(key)) continue;
      for (const m of list) m.dispose();
      this.kept.delete(key);
    }
  }

  /** The quality has changed, and with it every shader. */
  dispose(): void {
    this.shell?.world.dispose();
    this.wanted.length = 0;
    for (const l of this.kept.values()) for (const m of l) m.dispose();
    this.kept.clear();
    this.shelves.clear();
    this.loom.dispose();
  }
}
