/** Small fast counter-seeded generator (sfc32). One instance is one stream. */
export class Rng {
  private a = 0;
  private b = 0;
  private c = 0;
  private d = 0;
  readonly seed: number;

  constructor(seed: number) {
    this.seed = seed >>> 0;
    this.reset();
  }

  reset(): void {
    this.a = 0x9e3779b9 ^ this.seed;
    this.b = 0x243f6a88 ^ Math.imul(this.seed, 0x85ebca6b);
    this.c = 0xb7e15162 ^ Math.imul(this.seed ^ 0xdeadbeef, 0xc2b2ae35);
    this.d = 1;
    for (let i = 0; i < 15; i++) this.next();
  }

  /** Uniform in [0, 1). */
  next(): number {
    const t = (((this.a + this.b) | 0) + this.d) | 0;
    this.d = (this.d + 1) | 0;
    this.a = this.b ^ (this.b >>> 9);
    this.b = (this.c + (this.c << 3)) | 0;
    this.c = (this.c << 21) | (this.c >>> 11);
    this.c = (this.c + t) | 0;
    return (t >>> 0) / 4294967296;
  }

  range(lo: number, hi: number): number {
    return lo + (hi - lo) * this.next();
  }

  int(lo: number, hiInclusive: number): number {
    return lo + Math.floor(this.next() * (hiInclusive - lo + 1));
  }

  chance(p: number): boolean {
    return this.next() < p;
  }

  sign(): number {
    return this.next() < 0.5 ? -1 : 1;
  }

  pick<T>(list: readonly T[]): T {
    return list[Math.floor(this.next() * list.length)] as T;
  }

  weighted<T extends string>(table: Partial<Record<T, number>>): T {
    const keys = Object.keys(table) as T[];
    let total = 0;
    for (const k of keys) total += table[k] ?? 0;
    let roll = this.next() * total;
    for (const k of keys) {
      roll -= table[k] ?? 0;
      if (roll < 0) return k;
    }
    return keys[keys.length - 1] as T;
  }

  shuffle<T>(list: T[]): T[] {
    for (let i = list.length - 1; i > 0; i--) {
      const j = Math.floor(this.next() * (i + 1));
      const t = list[i] as T;
      list[i] = list[j] as T;
      list[j] = t;
    }
    return list;
  }

  /** Independent child stream. Does not advance this one, so order of forking never matters. */
  fork(label: string | number): Rng {
    return new Rng(mix(this.seed, typeof label === 'number' ? label + 0x51ed27 : hashString(label)));
  }
}

export function mix(a: number, b: number): number {
  let h = (a ^ Math.imul(b, 0x9e3779b1)) >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35) >>> 0;
  return (h ^ (h >>> 16)) >>> 0;
}

export function hashString(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193);
  return mix(h >>> 0, text.length);
}

const LEFT = ('VELVET FERAL PAPER HOLLOW ELECTRIC DROWSY CRIMSON BACKWARD LIQUID SECRET NERVOUS GOLDEN BORROWED ' +
  'SILENT MAGNETIC TINY ENORMOUS POLITE HAUNTED SUGAR BROKEN LUNAR PLASTIC WEEPING FROZEN HUNGRY VACANT RADIANT ' +
  'CROOKED ANCIENT INFLATABLE UNPAID').split(' ');
const RIGHT = ('OTTER STAIRCASE MOTH TEAPOT CATHEDRAL UMBRELLA MOLAR LIGHTHOUSE OCTOPUS SANDWICH PIANO COMET LIFT ' +
  'PIGEON VOLCANO MIRROR ACCORDION GIRAFFE THUNDER PILLOW LOBSTER WINDOW ORCHARD TELEPHONE CACTUS WHALE LADDER ' +
  'PUDDING BICYCLE CHANDELIER GOOSE HORIZON').split(' ');

/** `VELVET-OTTER-42:3`. The number after the colon is the dream depth. */
export interface DreamCode {
  words: string;
  depth: number;
  seed: number;
  text: string;
}

/** Whatever a chat or a phone has made of the hyphens and accents, it is the same dream. */
export function makeCode(words: string, depth: number): DreamCode {
  const clean = words.trim().toUpperCase().normalize('NFC').replace(/[\u2010-\u2015\u2212]/g, '-').replace(/\s+/g, '-').slice(0, 40) || 'NOTHING';
  return { words: clean, depth, seed: hashString(clean), text: `${clean}:${depth}` };
}

export function parseCode(text: string, fallbackDepth: number): DreamCode {
  const m = /^(.*?)(?::(\d{1,2}))?$/.exec(text.trim());
  const depth = m?.[2] !== undefined ? Number(m[2]) : fallbackDepth;
  return makeCode(m?.[1] ?? text, depth);
}

/** A fresh dream. The only place real entropy enters the game. */
export function randomCode(depth: number): DreamCode {
  const r = new Rng((Math.random() * 4294967296) >>> 0);
  return makeCode(`${r.pick(LEFT)}-${r.pick(RIGHT)}-${r.int(1, 99)}`, depth);
}

export function dailyCode(date: Date): DreamCode {
  const iso = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  return makeCode(`NIGHT-OF-${iso}`, 99);
}
