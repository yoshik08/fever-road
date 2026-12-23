/**
 * Fever Type: the game's own lettering, drawn as roads. Every glyph is a centre line on a grid ten
 * units tall, so it can be paved, dashed, driven along or grown from nothing.
 */
const G: Record<string, [width: number, path: string]> = {
  A: [8, 'M0 10V4Q0 0 4 0T8 4V10M0 6.4H8'],
  B: [8, 'M0 0H5Q7.6 0 7.6 2.5T5 5H0M5 5Q8 5 8 7.5T5 10H0V0'],
  C: [8, 'M8 2Q7 0 4 0Q0 0 0 5T4 10Q7 10 8 8'],
  D: [8, 'M0 0V10H3.5Q8 10 8 5T3.5 0H0'],
  E: [7, 'M7 0H3Q0 0 0 3V7Q0 10 3 10H7M0 5H6'],
  F: [7, 'M7 0H3Q0 0 0 3V10M0 5H6'],
  G: [8, 'M8 2Q7 0 4 0Q0 0 0 5T4 10Q8 10 8 6V5.4H4.6'],
  H: [8, 'M0 0V10M8 0V10M0 5H8'],
  I: [0, 'M0 0V10'],
  J: [7, 'M7 0V6.5Q7 10 3.6 10T0 7'],
  K: [7.6, 'M0 0V10M7.4 0Q6.5 5 0 5.6M3 5.2Q7 6 7.6 10'],
  L: [6.6, 'M0 0V7Q0 10 3 10H6.6'],
  M: [10, 'M0 10V3Q0 0 2.5 0T5 3V7M5 3Q5 0 7.5 0T10 3V10'],
  N: [8, 'M0 10V4Q0 0 4 0T8 4V10'],
  O: [8, 'M4 0Q8 0 8 5T4 10Q0 10 0 5T4 0Z'],
  P: [8, 'M0 10V0H4.5Q8 0 8 3T4.5 6H0'],
  Q: [8, 'M4 0Q8 0 8 5T4 10Q0 10 0 5T4 0ZM5 7L8.2 10.6'],
  R: [8, 'M0 10V0H4.5Q8 0 8 2.9T4.5 5.8H0M4.6 5.8Q7.6 6.4 8 10'],
  S: [7.7, 'M7.6 1.8Q6.6 0 4 0Q.4 0 .4 2.6T4 5T7.7 7.5T4 10Q1 10 0 8'],
  T: [8, 'M0 0H8M4 0V10'],
  U: [8, 'M0 0V6Q0 10 4 10T8 6V0'],
  V: [8, 'M0 0Q1 7 4 10Q7 7 8 0'],
  W: [10, 'M0 0V7Q0 10 2.5 10T5 7V3M5 7Q5 10 7.5 10T10 7V0'],
  X: [8, 'M0 0Q1 5 4 5T8 10M8 0Q7 5 4 5T0 10'],
  Y: [8, 'M0 0Q0 5.5 4 5.5T8 0M4 5.5V10'],
  Z: [8, 'M0 0H7.6Q6 5 4 5T.2 10H8'],
  '0': [7, 'M3.5 0Q7 0 7 5T3.5 10Q0 10 0 5T3.5 0Z'],
  '1': [2.5, 'M0 2Q2 1.6 2.5 0V10'],
  '2': [7, 'M0 2.6Q.4 0 3.6 0Q7 0 7 2.8Q7 5 3.5 6.4Q0 8 0 10H7'],
  '3': [7, 'M0 1.6Q1 0 3.5 0Q6.6 0 6.6 2.4T3 4.8Q7 4.8 7 7.4T3.4 10Q.8 10 0 8.2'],
  '4': [7.2, 'M5.4 10V0Q1 4 0 7.2H7.2'],
  '5': [7, 'M6.6 0H.8L.4 4.6Q1.6 3.8 3.6 3.8Q7 3.8 7 6.9T3.5 10Q.8 10 0 8.2'],
  '6': [7, 'M6 .4Q0 2 0 6.6Q0 10 3.5 10T7 6.9T3.5 3.9T0 6.6'],
  '7': [7, 'M0 0H7Q3 4.5 2.6 10'],
  '8': [7, 'M3.5 4.8Q.4 4.8 .4 2.4T3.5 0T6.6 2.4T3.5 4.8Q0 4.8 0 7.4T3.5 10T7 7.4T3.5 4.8'],
  '9': [7, 'M7 3.4Q7 6.2 3.5 6.2T0 3.2T3.5 0T7 3.4Q7 8.4 1.4 10'],
  '.': [0, 'M0 9.95V10'],
  ',': [0.8, 'M.8 9.6Q1 11 0 12'],
  "'": [0, 'M0 0V2'],
  '!': [0, 'M0 0V6.4M0 9.95V10'],
  '?': [6.6, 'M0 2.4Q.4 0 3.4 0Q6.6 0 6.6 2.8Q6.6 4.8 4.4 5.6Q3.2 6 3.2 7.2M3.2 9.95V10'],
  ':': [0, 'M0 3V3.05M0 8.95V9'],
  '-': [3.6, 'M0 5H3.6'],
  '+': [5, 'M0 5H5M2.5 2.5V7.5'],
  '×': [4.4, 'M0 2.8L4.4 7.2M4.4 2.8L0 7.2'],
  '°': [2, 'M1 0Q2 0 2 1T1 2T0 1T1 0Z'],
  '/': [4, 'M4 0L0 10'],
  '&': [8, 'M8 10Q1 5 1.6 2.4Q2.2 0 4 0T6 2.2Q6 4 3 5.2Q0 6.4 0 8T3 10Q7 10 8 5.6'],
  '%': [8, 'M8 0L0 10M1.6 .4Q3 .4 3 1.8T1.6 3.2T.2 1.8T1.6 .4M6.4 6.8Q7.8 6.8 7.8 8.2T6.4 9.6T5 8.2T6.4 6.8'],
};
/** Width and centre line of one letter. */
export const glyphOf = (ch: string): readonly [width: number, path: string] => G[ch] ?? (G['?'] as [number, string]);

const SPACE = 5;
const TRACK = 3.6;
const cache = new Map<string, Path2D>();

export interface Laid {
  width: number;
  glyphs: { x: number; path: string; ch: string }[];
}

export function lay(text: string, track = TRACK): Laid {
  let x = 0;
  const glyphs: Laid['glyphs'] = [];
  for (const ch of text.toUpperCase()) {
    if (ch === ' ') {
      x += SPACE;
      continue;
    }
    const g = G[ch] ?? G['?'];
    if (!g) continue;
    glyphs.push({ x, path: g[1], ch });
    x += g[0] + track;
  }
  return { width: Math.max(0, x - track), glyphs };
}

const shape = (path: string): Path2D => {
  let p = cache.get(path);
  if (!p) cache.set(path, (p = new Path2D(path)));
  return p;
};

/** Text on a small canvas. Redraws only when it changes, so it is cheap enough for a live score. */
export class FeverText {
  readonly el = document.createElement('canvas');
  private text = '';
  private ink: string;

  constructor(
    public size: number,
    opts: { color?: string; weight?: number; align?: 'left' | 'right' | 'center'; mono?: boolean; className?: string } = {},
  ) {
    this.ink = opts.color ?? '#fff';
    this.weight = opts.weight ?? 1.7;
    this.align = opts.align ?? 'left';
    this.mono = opts.mono ?? false;
    this.el.className = `ft ${opts.className ?? ''}`;
    this.el.setAttribute('role', 'img');
  }
  private weight: number;
  private align: 'left' | 'right' | 'center';
  private mono: boolean;

  /** Changes the size, for headings that must fit a width. */
  fit(text: string, size: number, maxWidth: number): void {
    const units = lay(text).width + (this.weight + 0.6) * 2;
    this.size = Math.min(size, (maxWidth / units) * 10);
    this.text = '';
  }

  /** Paves the letters one after another; `t` runs from 0 to 1. */
  grow(text: string, t: number): void {
    this.pave = Math.min(1, Math.max(0, t));
    this.text = '';
    this.set(text);
  }
  private pave = 1;

  /** Repaints what is there in another colour. */
  color(color: string): void {
    if (this.text) this.set(this.text, color);
  }

  set(text: string, color = this.ink): void {
    if (text === this.text && color === this.ink) return;
    this.text = text;
    this.ink = color;
    const k = this.size / 10;
    const dpr = Math.min(devicePixelRatio || 1, 2);
    const pad = this.weight + 0.6;
    let laid = lay(text);
    if (this.mono) {
      // Digits sit in equal cells, or a running score would jitter.
      let x = 0;
      laid = { width: 0, glyphs: [...text.toUpperCase()].flatMap((ch) => {
        const g = G[ch];
        const cell = /\d/.test(ch) ? 7 : g ? g[0] : SPACE - TRACK;
        const at = x + (g ? (cell - g[0]) / 2 : 0);
        x += cell + TRACK;
        return g ? [{ x: at, path: g[1], ch }] : [];
      }) };
      laid.width = x - TRACK;
    }
    const w = (laid.width + pad * 2) * k;
    const h = (10 + pad * 2 + 1.6) * k;
    const c = this.el;
    const W = Math.ceil(w * dpr);
    const H = Math.ceil(h * dpr);
    if (c.width !== W || c.height !== H) {
      c.width = W;
      c.height = H;
      c.style.width = `${w}px`;
      c.style.height = `${h}px`;
    }
    // Drawn by the CPU: small pictures, and the browser's GPU path costs a hitch for every new shape.
    const ctx = c.getContext('2d', { willReadFrequently: true }) as CanvasRenderingContext2D;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, W, H);
    ctx.lineCap = ctx.lineJoin = 'round';
    for (const pass of [0, 1]) {
      ctx.lineWidth = pass ? this.weight : this.weight + 1.1;
      ctx.strokeStyle = pass ? color : 'rgba(5,4,10,.62)';
      for (const [i, g] of laid.glyphs.entries()) {
        if (this.pave < 1) {
          const p = Math.min(1, Math.max(0, this.pave * 1.9 - (i / laid.glyphs.length) * 0.9));
          if (p <= 0) continue;
          ctx.setLineDash([42 * p * p, 200]);
        } else ctx.setLineDash([]);
        ctx.setTransform(k * dpr, 0, 0, k * dpr, (g.x + pad) * k * dpr, pad * k * dpr);
        ctx.stroke(shape(g.path));
      }
    }
    c.setAttribute('aria-label', text);
    c.dataset['align'] = this.align;
  }
}

const NS = 'http://www.w3.org/2000/svg';
const svg = (name: string, attrs: Record<string, string | number>): SVGElement => {
  const e = document.createElementNS(NS, name);
  for (const k in attrs) e.setAttribute(k, String(attrs[k]));
  return e;
};

/** Lettering paved as an actual road: glow, kerb, asphalt, moving centre line. */
export function roadSign(lines: string[], opts: { weight?: number; className?: string; label?: string } = {}): SVGSVGElement {
  const w = opts.weight ?? 3.5;
  const laid = lines.map((l) => lay(l, 5));
  const width = Math.max(...laid.map((l) => l.width));
  const gap = 15.5;
  const height = 10 + gap * (lines.length - 1);
  const pad = w * 0.8;
  const root = svg('svg', { viewBox: `${-pad} ${-pad} ${width + pad * 2} ${height + pad * 2}`, class: `sign ${opts.className ?? ''}`, role: 'img', 'aria-label': opts.label ?? lines.join(' ') }) as SVGSVGElement;
  const layers: [string, number, string?][] = [['glow', w * 1.5], ['kerb', w], ['tar', w * 0.84], ['dash', w * 0.1]];
  for (const [cls, sw] of layers) {
    const g = svg('g', { class: cls, fill: 'none', 'stroke-width': sw, 'stroke-linecap': cls === 'dash' ? 'butt' : 'round', 'stroke-linejoin': 'round' });
    laid.forEach((l, row) => {
      const k = width / l.width;
      for (const [i, q] of l.glyphs.entries()) {
        const p = svg('path', { d: q.path, transform: `translate(${q.x * (lines.length > 1 ? k : 1)} ${row * gap})`, style: `--i:${i + row * 6}` });
        g.append(p);
      }
    });
    root.append(g);
  }
  return root;
}

/** Plain stroke lettering as SVG, for headings that animate. */
export function strokeWord(text: string, weight = 1.6, className = ''): SVGSVGElement {
  const l = lay(text);
  const pad = weight;
  const root = svg('svg', { viewBox: `${-pad} ${-pad} ${l.width + pad * 2} ${10 + pad * 2 + 1.4}`, class: `word ${className}`, role: 'img', 'aria-label': text }) as SVGSVGElement;
  root.style.setProperty('--w', String(l.width + pad * 2));
  for (const cls of ['back', 'front']) {
    const g = svg('g', { class: cls, fill: 'none', 'stroke-width': cls === 'back' ? weight + 1.2 : weight, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
    l.glyphs.forEach((q, i) => {
      const p = svg('path', { d: q.path, transform: `translate(${q.x} 0)`, pathLength: 1, style: `--i:${i}` });
      g.append(p);
    });
    root.append(g);
  }
  return root;
}
