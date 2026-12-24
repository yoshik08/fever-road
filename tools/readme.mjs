// Every moving picture in the README, written as SVG: node tools/readme.mjs
// The letters are the game's own (src/ui/type.ts): each one is the centre line of a road. The photographs are the game as well, taken with
// `node tests/gallery.mjs --q=ultra` and kept in docs/readme/shots. No script runs in these files, nothing is loaded from anywhere, and
// whoever has asked their system for less motion gets them standing still.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const out = `${root}docs/readme/`;
const read = (p) => readFileSync(root + p, 'utf8');
const shot = (name) => `data:image/webp;base64,${readFileSync(`${out}shots/${name}.webp`).toString('base64')}`;

const INK = '#05040a';
const BONE = '#f6efe4';
const HOT = '#ff5a2a';
const GOLD = '#ffc24a';
const TAR = '#17131f';
const ICE = '#8cdcff';
const VIOLET = '#5b3dff';

// ---------------------------------------------------------------- the typeface

const G = Function(`return ${/const G[^=]*= (\{[\s\S]*?\n\});/.exec(read('src/ui/type.ts'))[1]}`)();
const SPACE = 5;
const round = (v) => Number(v.toFixed(2));

/** The path of one letter, moved and sized. */
function place(d, k, x, y) {
  let cmd = '';
  let n = 0;
  return d.replace(/([A-Z])|(-?\d*\.?\d+)/g, (t, c) => {
    if (c) {
      cmd = c;
      n = 0;
      return c;
    }
    const across = cmd === 'H' || (cmd !== 'V' && n++ % 2 === 0);
    return String(round(Number(t) * k + (across ? x : y)));
  }).replace(/(\d)\s+-/g, '$1 -');
}

/** A line of text as one path, so that a single dash can write it from the first letter to the last. */
function line(text, { k = 4, x = 0, y = 0, track = 3.6, align = 'left' } = {}) {
  let at = 0;
  const parts = [];
  for (const ch of text.toUpperCase()) {
    if (ch === ' ') {
      at += SPACE;
      continue;
    }
    const g = G[ch];
    if (!g) throw new Error(`no letter for "${ch}" in "${text}"`);
    parts.push([g[1], at]);
    at += g[0] + track;
  }
  const width = (at - track) * k;
  const x0 = align === 'middle' ? x - width / 2 : align === 'right' ? x - width : x;
  return { d: parts.map(([d, a]) => place(d, k, x0 + a * k, y)).join(''), width, x: x0 };
}

/** Breaks a sentence so that no line is wider than `max`. */
function wrap(text, k, max) {
  const lines = [''];
  for (const word of text.split(' ')) {
    const next = `${lines.at(-1)} ${word}`.trim();
    if (lines.at(-1) && line(next, { k }).width > max) lines.push(word);
    else lines[lines.length - 1] = next;
  }
  // Two lines of the same length look meant, a single word on the second looks forgotten.
  if (lines.length === 2) {
    const words = text.split(' ');
    const cuts = words.slice(1).map((_, i) => [words.slice(0, i + 1).join(' '), words.slice(i + 1).join(' ')]);
    const worst = (c) => Math.max(...c.map((l) => line(l, { k }).width));
    return cuts.sort((a, b) => worst(a) - worst(b))[0];
  }
  return lines;
}

const stroke = (d, color, width, more = '') => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${round(width)}" stroke-linecap="round" stroke-linejoin="round"${more}/>`;
/** Lettering with a dark rim, readable on anything. */
const ink = (d, k, color = BONE, weight = 1.7, cls = '') => {
  const c = cls ? ` class="${cls}" pathLength="1"` : '';
  return stroke(d, INK, (weight + 1.5) * k, c) + stroke(d, color, weight * k, c);
};

/** The name of the game, paved: glow, kerb, asphalt and a centre line that keeps on running. */
function sign(rows, x, y, width) {
  const laid = rows.map((r) => {
    let at = 0;
    const l = [...r].map((ch) => { const g = G[ch]; const q = [g[1], at]; at += g[0] + 5; return q; });
    return { l, w: at - 5 };
  });
  const units = Math.max(...laid.map((r) => r.w));
  const k = width / (units + 5.6);
  const d = laid.map((r, row) => r.l.map(([p, a]) => place(p, k, x + (a * units) / r.w * k + 2.8 * k, y + (row * 15.5 + 2.8) * k)).join('')).join('');
  return `<g>${[[2.6, 0.07], [2.05, 0.1], [1.55, 0.16]].map(([w, o]) => stroke(d, HOT, 3.5 * w * k, ` opacity="${o}"`)).join('')}${stroke(d, BONE, 3.5 * k)}${stroke(d, TAR, 2.94 * k)}
<path class="lane" d="${d}" fill="none" stroke="${GOLD}" stroke-width="${round(0.36 * k)}" stroke-linejoin="round" stroke-dasharray="${round(1.5 * k)} ${round(1.15 * k)}" style="--by:${round(-2.65 * k)}px"/></g>`;
}

const QUIET = '@media (prefers-reduced-motion:reduce){*{animation:none!important}.moving{display:none}}';
const LANE = '.lane{animation:lane 1.1s linear infinite}@keyframes lane{to{stroke-dashoffset:var(--by)}}';

function file(name, w, h, label, css, body, defs = '') {
  const text = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-label="${label.replace(/&/g, '&amp;').replace(/"/g, '&quot;')}">
<title>${label.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</title><style>${css}${QUIET}</style><defs>${defs}</defs>
${body}
</svg>\n`;
  writeFileSync(`${out}${name}.svg`, text);
  console.log(`${name.padEnd(16)} ${(text.length / 1024).toFixed(0)} KB`);
}

/** Seen from above, nose to the right, about 30 long. */
const car = (paint = HOT) => `<g><ellipse cx="-1" cy="2" rx="19" ry="10" fill="#000" opacity=".35"/><rect x="-17" y="-8.5" width="33" height="17" rx="6.5" fill="${paint}"/><rect x="-8" y="-6.5" width="14" height="13" rx="4" fill="${INK}"/><rect x="-19" y="-9" width="4" height="18" rx="1.5" fill="${paint}"/><rect x="-14" y="-1" width="27" height="2" fill="${GOLD}"/><circle cx="14" cy="-5.5" r="1.9" fill="#fff6d8"/><circle cx="14" cy="5.5" r="1.9" fill="#fff6d8"/><path d="M16-6.5L46-15V2ZM16 6.5L46 15V-2Z" fill="#fff2c0" opacity=".16"/></g>`;

// ---------------------------------------------------------------- the first picture

const flips = (id) => {
  const s = read(`src/flips/${id}.ts`);
  const text = (k) => { const m = new RegExp(`^  ${k}: (?:'((?:[^'\\\\]|\\\\.)*)'|"([^"]*)")`, 'm').exec(s); return (m[1] ?? m[2]).replace(/\\'/g, "'"); };
  return { id, name: text('name'), tagline: text('tagline'), accent: `#${/accent: 0x([0-9a-f]{6})/.exec(s)[1]}` };
};

function hero() {
  const W = 1600;
  const H = 900;
  const slides = ['home', 'jelly', 'iris', 'lantern', 'horizon', 'ice', 'wax', 'tide'].map((id, i) => ({ ...flips(id), src: shot(`hero-${i}-${id}`) }));
  const EACH = 4.6;
  const T = slides.length * EACH;
  const GO = 0.75;
  const LEAN = 9;
  const reach = Math.ceil(W + H * Math.tan((LEAN * Math.PI) / 180)) + 8;
  const at = (t) => round(Math.min(1, Math.max(0, t / T)) * 1e4) / 1e4;
  const pct = (t) => `${round((Math.min(T, Math.max(0, t)) / T) * 100)}%`;
  const defs = [
    ...slides.map((s, i) => `<image id="p${i}" href="${s.src}" width="${W}" height="${H}" preserveAspectRatio="xMidYMid slice"/>`),
    `<linearGradient id="left"><stop offset="0" stop-color="${INK}"/><stop offset=".13" stop-color="${INK}" stop-opacity=".985"/><stop offset=".30" stop-color="${INK}" stop-opacity=".88"/><stop offset=".46" stop-color="${INK}" stop-opacity=".48"/><stop offset=".64" stop-color="${INK}" stop-opacity="0"/></linearGradient>`,
    `<linearGradient id="low" x1="0" y1="0" x2="0" y2="1"><stop offset=".72" stop-color="${INK}" stop-opacity="0"/><stop offset="1" stop-color="${INK}" stop-opacity=".55"/></linearGradient>`,
    `<clipPath id="all"><rect width="${W}" height="${H}" rx="26"/></clipPath>`,
  ].join('');
  let css = LANE;
  let body = `<g clip-path="url(#all)"><use href="#p0"/><g class="moving">`;
  // Every dream is torn over the one before it, the first over the last, and then all begins again.
  slides.forEach((_, n) => {
    const i = (n + 1) % slides.length;
    const s = slides[i];
    const start = (n + 1) * EACH - GO;
    const end = i === 0 ? T : start + EACH + GO;
    // The list of moments has to end with the last one, or a browser throws the whole animation away.
    const keys = i === 0 ? [0, at(start), 1] : [0, at(start), at(start + GO), at(end), at(end + 0.02), 1];
    const calm = '0 0 1 1';
    const pull = '.7 0 .2 1';
    const ease = `calcMode="spline" keySplines="${(i === 0 ? [calm, pull] : [calm, pull, calm, calm, calm]).join(';')}"`;
    const w = (lo, hi) => (i === 0 ? [lo, lo, hi] : [lo, lo, hi, hi, lo, lo]).join(';');
    body += `<g transform="skewX(-${LEAN})"><svg width="0" height="${H}" overflow="hidden"><animate attributeName="width" dur="${T}s" repeatCount="indefinite" keyTimes="${keys.join(';')}" values="${w(0, reach)}" ${ease}/><g transform="skewX(${LEAN})"><use href="#p${i}"/></g></svg>`;
    const edge = `keyTimes="${keys.join(';')}" values="${w(-90, reach + 90)}" ${ease} dur="${T}s" repeatCount="indefinite"`;
    body += `<g fill="${s.accent}"><rect x="-90" width="70" height="${H}" opacity=".16"><animate attributeName="x" ${edge}/></rect><rect x="-90" width="26" height="${H}" opacity=".3" ><animate attributeName="x" ${edge}/></rect><rect x="-90" width="7" height="${H}" fill="#fff"><animate attributeName="x" ${edge}/></rect></g></g>`;
  });
  body += `</g><rect width="${W}" height="${H}" fill="url(#left)"/><rect width="${W}" height="${H}" fill="url(#low)"/>`;
  body += sign(['FEVER', 'ROAD'], 62, 66, 640);
  // What is being dreamt right now
  body += ink(line('Now dreaming', { k: 1.75, x: 86, y: 462, track: 4.4 }).d, 1.75, GOLD, 1.9);
  const small = line('Now dreaming', { k: 1.75, track: 4.4 }).width;
  body += `<circle class="blink" cx="${round(86 + small + 24)}" cy="471" r="7" fill="${HOT}"/>`;
  css += '.blink{animation:blink 2.3s ease-in-out infinite}@keyframes blink{50%{opacity:.15}}.w{stroke-dasharray:1;opacity:0;stroke-dashoffset:1}.s{opacity:0}.w0{opacity:1;stroke-dashoffset:0}.s0{opacity:1}';
  slides.forEach((s, i) => {
    const k = Math.min(4.7, 640 / line(s.name, { k: 1 }).width);
    const from = i * EACH;
    const till = from + EACH - 0.35;
    body += ink(line(s.name, { k, x: 86, y: 512 }).d, k, BONE, 1.75, `w w${i}`);
    const kt = 2.15;
    body += `<g class="s s${i}">${wrap(s.tagline, kt, 620).map((l, r) => ink(line(l, { k: kt, x: 86, y: 512 + k * 10 + 34 + r * 40, track: 3.9 }).d, kt, s.accent, 1.5)).join('')}</g>`;
    css += `.w${i}{animation:w${i} ${T}s linear infinite}@keyframes w${i}{0%,${pct(from + 0.12)}{stroke-dashoffset:1;opacity:0}${pct(from + 0.14)}{stroke-dashoffset:1;opacity:1}${pct(from + 1.25)},${pct(till)}{stroke-dashoffset:0;opacity:1}${pct(till + 0.3)},100%{stroke-dashoffset:0;opacity:0}}`;
    css += `.s${i}{animation:s${i} ${T}s linear infinite}@keyframes s${i}{0%,${pct(from + 0.95)}{opacity:0;transform:translateY(10px)}${pct(from + 1.45)},${pct(till)}{opacity:1;transform:none}${pct(till + 0.3)},100%{opacity:0;transform:none}}`;
  });
  // One door for each, as over the road in the game
  slides.forEach((s, i) => {
    const x = 88 + i * 46;
    const door = (fill, win) => `<rect x="${x}" y="786" width="28" height="42" rx="3" fill="${fill}" stroke="${BONE}" stroke-width="3"/><rect x="${x + 7}" y="793" width="14" height="13" fill="${win}"/><circle cx="${x + 22}" cy="813" r="2" fill="${BONE}"/>`;
    body += `<path d="M${x + 14} 762V786" stroke="${BONE}" stroke-width="1.5" opacity=".6"/>${door('#4a4260', '#2a2440')}<g class="d d${i}">${door('#d4342c', '#ffd98a')}</g>`;
    css += `.d${i}{animation:d${i} ${T}s linear infinite}@keyframes d${i}{0%,${pct(i * EACH + 0.1)}{opacity:0}${pct(i * EACH + 0.4)},${pct((i + 1) * EACH - 0.1)}{opacity:1}${pct((i + 1) * EACH + 0.15)},100%{opacity:0}}`;
  });
  css += '.d{opacity:0}.d0{opacity:1}';
  body += `<path d="M74 762Q270 774 466 762" fill="none" stroke="${BONE}" stroke-width="2" opacity=".6"/></g><rect x="1.5" y="1.5" width="${W - 3}" height="${H - 3}" rx="25" fill="none" stroke="${BONE}" stroke-opacity=".14" stroke-width="3"/>`;
  file('hero', W, H, 'FEVER ROAD. Real screenshots of eight dreams, torn one over the other, each with its name', css, body, defs);
}

// ---------------------------------------------------------------- the button

function play() {
  const [W, H] = [1000, 268];
  const [x, y, w, h, r] = [44, 44, W - 88, H - 88, 90];
  const loop = `M${x + r} ${y}H${x + w - r}A${r} ${r} 0 0 1 ${x + w - r} ${y + h}H${x + r}A${r} ${r} 0 0 1 ${x + r} ${y}Z`;
  const road = (c, sw, more = '') => `<path d="${loop}" fill="none" stroke="${c}" stroke-width="${sw}"${more}/>`;
  const body = `<path d="${loop}" fill="${INK}"/><path class="glow" d="${loop}" fill="${HOT}"/>
${road(HOT, 76, ' opacity=".08"')}${road(HOT, 62, ' opacity=".14"')}${road(BONE, 46)}${road(TAR, 38)}${road(GOLD, 4, ' stroke-dasharray="20 15" class="lane" style="--by:-35px"')}
${ink(line('Play it now', { k: 5.6, x: W / 2, y: 88, align: 'middle', track: 4 }).d, 5.6, BONE, 1.9)}
${ink(line('In the browser, right here', { k: 1.6, x: W / 2, y: 165, align: 'middle', track: 4.6 }).d, 1.6, GOLD, 1.8)}
<g class="moving"><g>${car('#ff3d1f')}<animateMotion dur="5.2s" repeatCount="indefinite" rotate="auto" path="${loop}"/></g><g>${car('#19b8ff')}<animateMotion dur="7.1s" begin="-3s" repeatCount="indefinite" rotate="auto" path="${loop}"/></g></g>`;
  file('play', W, H, 'Play it now, in the browser', `${LANE}.glow{opacity:.10;animation:glow 2.6s ease-in-out infinite}@keyframes glow{50%{opacity:.34}}`, body);
}

// ---------------------------------------------------------------- what you are driving

/** Straight on the page, without a panel, so there is one for each theme of GitHub. */
function driving(theme) {
  const [W, H] = [1600, 330];
  const dark = theme === 'dark';
  const source = read('src/render/cars.ts');
  const cars = [['toaster', 'a'], ['piano', 'a'], ['duck', 'a'], ['slipper', 'a'], ['teapot', 'a'], ['nautilus', 'a'], ['mower', 'a'], ['anvil', 'an'], ['suitcase', 'an']].map(([id, a]) => {
    const [, name, said] = new RegExp(`\\n  ${id}: \\{\\s*name: '([^']+)',\\s*line: '([^']+)'`).exec(source);
    return { name: `${a} ${name}`, said };
  });
  const paints = dark ? ['#ff6a3a', '#ffc24a', '#8cdcff', '#ff8af4', '#7dffb4'] : ['#d8380c', '#a86a00', '#0b74b0', '#b0249f', '#0a8a4a'];
  const EACH = 3.1;
  const T = cars.length * EACH;
  const pct = (t) => `${round((Math.min(T, Math.max(0, t)) / T) * 100)}%`;
  const plain = (l, k, color, weight, more = '') => stroke(l.d, color, weight * k, more);
  let css = '.w{stroke-dasharray:1 1.02;opacity:0}.s{opacity:0}.w0,.s0{opacity:1}';
  let body = plain(line('You have a fever, and you are driving', { k: 3.5, x: W / 2, y: 22, align: 'middle', track: 4 }), 3.5, dark ? BONE : TAR, 1.75);
  cars.forEach((c, i) => {
    const k = Math.min(8.6, 1500 / line(c.name, { k: 1, track: 3.9 }).width);
    const color = paints[i % paints.length];
    const [from, till] = [i * EACH, (i + 1) * EACH - 0.42];
    body += plain(line(c.name, { k, x: W / 2, y: 112 + (86 - 10 * k) / 2, align: 'middle', track: 3.9 }), k, color, 1.95, ` class="w w${i}" pathLength="1"`);
    body += `<g class="s s${i}">${plain(line(c.said, { k: 2.15, x: W / 2, y: 262, align: 'middle', track: 4.1 }), 2.15, dark ? '#b9b0c8' : '#5b5368', 1.6)}</g>`;
    // It is written from the first letter to the last, and driven away the same way.
    css += `.w${i}{animation:w${i} ${T}s linear infinite}@keyframes w${i}{0%,${pct(from)}{stroke-dashoffset:1.01;opacity:0}${pct(from + 0.02)}{stroke-dashoffset:1;opacity:1}${pct(from + 0.8)},${pct(till)}{stroke-dashoffset:0;opacity:1}${pct(till + 0.4)}{stroke-dashoffset:-1;opacity:1}${pct(till + 0.42)},100%{stroke-dashoffset:-1.01;opacity:0}}`;
    css += `.s${i}{animation:s${i} ${T}s linear infinite}@keyframes s${i}{0%,${pct(from + 0.6)}{opacity:0;transform:translateY(8px)}${pct(from + 0.95)},${pct(till)}{opacity:1;transform:none}${pct(till + 0.3)},100%{opacity:0;transform:none}}`;
  });
  file(`driving-${theme}`, W, H, `You have a fever, and you are driving ${cars.map((c) => c.name.toLowerCase()).join(', or ')}`, css, body);
}

// ---------------------------------------------------------------- headings

function heading(name, text, accent, paint, delay) {
  const [W, H] = [1600, 118];
  const k = 4.5;
  const l = line(text, { k, x: 56, y: 37, track: 4 });
  const from = l.x + l.width + 56;
  const body = `<rect width="${W}" height="${H}" rx="16" fill="#0c0913"/><rect x="0" y="9" width="${W}" height="5" fill="${accent}" opacity=".9"/><rect x="0" y="${H - 14}" width="${W}" height="5" fill="${accent}" opacity=".9"/><rect x="0" y="2" width="${W}" height="19" fill="${accent}" opacity=".13"/><rect x="0" y="${H - 21}" width="${W}" height="19" fill="${accent}" opacity=".13"/>
<path class="lane" d="M${round(from)} ${H / 2}H${W - 40}" stroke="${GOLD}" stroke-width="6" stroke-dasharray="44 34" style="--by:78px"/>
<g class="moving"><g transform="translate(-60 ${H / 2 + 0.01}) scale(1.35)">${car(paint)}<animateTransform attributeName="transform" type="translate" additive="replace" dur="9s" begin="${delay}s" repeatCount="indefinite" calcMode="spline" keyTimes="0;.42;.46;1" keySplines=".5 0 .6 1;0 0 1 1;0 0 1 1" values="${round(from - 10)} ${H / 2};${W + 80} ${H / 2};${W + 80} ${H / 2};${W + 80} ${H / 2}"/></g></g>
<rect x="0" y="22" width="${round(from - 26)}" height="${H - 44}" fill="#0c0913"/>
${ink(l.d, k, BONE, 1.85, 'w')}`;
  file(name, W, H, text, `${LANE}.w{stroke-dasharray:1;stroke-dashoffset:0;animation:write 1.7s ease-in-out both}@keyframes write{from{stroke-dashoffset:1;opacity:0}8%{opacity:1}}`, `<g clip-path="url(#r)">${body}</g>`, `<clipPath id="r"><rect width="${W}" height="${H}" rx="16"/></clipPath>`);
}

// ---------------------------------------------------------------- one picture torn over another, and back

function versus(name, a, b, { size: [W, H], left, right, edge, label, k = 2.7, secs = 9, top = false }) {
  const LEAN = 9;
  const reach = Math.ceil(W + H * Math.tan((LEAN * Math.PI) / 180)) + 8;
  const keys = 'keyTimes="0;.30;.42;.80;.92;1" calcMode="spline" keySplines="0 0 1 1;.7 0 .2 1;0 0 1 1;.7 0 .2 1;0 0 1 1"';
  const run = (attr, lo, hi) => `<animate attributeName="${attr}" dur="${secs}s" repeatCount="indefinite" ${keys} values="${lo};${lo};${hi};${hi};${lo};${lo}"/>`;
  const y = top ? 26 : H - 26 - 10 * k;
  const tag = (text, color, cls) => { const l = line(text, { k, x: 38, y, track: 4 }); return `<g class="${cls}"><rect x="18" y="${round(y - 15)}" width="${round(l.width + 42)}" height="${round(10 * k + 30)}" rx="10" fill="${INK}" opacity=".78"/>${ink(l.d, k, color, 1.8)}</g>`; };
  const body = `<g clip-path="url(#r)"><use href="#a"/><g class="moving"><g transform="skewX(-${LEAN})"><svg width="0" height="${H}" overflow="hidden">${run('width', 0, reach)}<g transform="skewX(${LEAN})"><use href="#b"/></g></svg>
<g fill="${edge}"><rect x="-80" width="54" height="${H}" opacity=".2">${run('x', -80, reach + 60)}</rect><rect x="-80" width="22" height="${H}" opacity=".35">${run('x', -80, reach + 60)}</rect><rect x="-80" width="6" height="${H}" fill="#fff">${run('x', -80, reach + 60)}</rect></g></g></g>${tag(left, GOLD, 'one')}${tag(right, edge, 'two')}</g>`;
  file(name, W, H, label, `.one{animation:one ${secs}s infinite}.two{opacity:0;animation:two ${secs}s infinite}@keyframes one{0%,33%{opacity:1}39%,85%{opacity:0}91%,100%{opacity:1}}@keyframes two{0%,35%{opacity:0}41%,83%{opacity:1}89%,100%{opacity:0}}`, body, `<image id="a" href="${shot(a)}" width="${W}" height="${H}"/><image id="b" href="${shot(b)}" width="${W}" height="${H}"/><clipPath id="r"><rect width="${W}" height="${H}" rx="18"/></clipPath>`);
}

// ---------------------------------------------------------------- dreams

function tile(id, i) {
  const [W, H] = [760, 428];
  const f = flips(id);
  // Between the thermometer and the rocket.
  const room = W - 176;
  const k = Math.min(4.6, room / line(f.name, { k: 1 }).width);
  const kt = 1.62;
  const rows = wrap(f.tagline, kt, room);
  const low = H - 26 - 10 * kt;
  const y = low - (rows.length - 1) * 25 - 17 - 10 * k;
  const after = 0.3 + (i % 2) * 0.35;
  file(`dream-${id}`, W, H, `${f.name}: ${f.tagline}`, `.w{stroke-dasharray:1;stroke-dashoffset:0;animation:write 1.4s ${round(after)}s ease-in-out both}@keyframes write{from{stroke-dashoffset:1;opacity:0}8%{opacity:1}}.t{animation:t .6s ${round(after + 1.15)}s ease-out both}@keyframes t{from{opacity:0;transform:translateY(9px)}}.z{transform-origin:50% 50%;animation:z ${16 + (i % 5)}s ease-in-out infinite alternate}@keyframes z{to{transform:scale(1.035)}}`,
    `<g clip-path="url(#r)"><image class="z" href="${shot(`tile-${id}`)}" width="${W}" height="${H}"/><rect width="${W}" height="${H}" fill="url(#g)"/><rect y="${H - 7}" width="${W}" height="7" fill="${f.accent}"/>${ink(line(f.name, { k, x: W / 2, y, align: 'middle' }).d, k, BONE, 1.8, 'w')}<g class="t">${rows.map((l, n) => ink(line(l, { k: kt, x: W / 2, y: low - (rows.length - 1 - n) * 25, align: 'middle', track: 4 }).d, kt, f.accent, 1.55)).join('')}</g></g>`,
    `<linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset=".5" stop-color="${INK}" stop-opacity="0"/><stop offset=".8" stop-color="${INK}" stop-opacity=".62"/><stop offset="1" stop-color="${INK}" stop-opacity=".9"/></linearGradient><clipPath id="r"><rect width="${W}" height="${H}" rx="16"/></clipPath>`);
  return f;
}

/** Everybody at once, in the order of the rainbow. `shots/all.txt` says who is where. */
function everybody() {
  const [w, h, gap, low, cols] = [234, 132, 6, 26, 8];
  const ids = read('docs/readme/shots/all.txt').trim().split('\n').map((l) => l.trim());
  const rows = Math.ceil(ids.length / cols);
  const [W, H] = [cols * (w + gap) + gap, rows * (h + low + gap) + gap];
  const names = ids.map((id, n) => {
    const f = flips(id);
    const k = Math.min(1.32, (w - 8) / line(f.name, { k: 1, track: 3.2 }).width);
    return stroke(line(f.name, { k, x: gap + (n % cols) * (w + gap) + w / 2, y: gap + Math.floor(n / cols) * (h + low + gap) + h + 13 - k * 5, align: 'middle', track: 3.2 }).d, f.accent, 1.5 * k);
  }).join('');
  file('all-dreams', W, H, `Every dream but the last ones: ${ids.map((id) => flips(id).name).join(', ')}`, '', `<g clip-path="url(#r)"><image href="${shot('all')}" width="${W}" height="${H}"/>${names}</g>`, `<clipPath id="r"><rect width="${W}" height="${H}" rx="14"/></clipPath>`);
}

// ---------------------------------------------------------------- made of nothing

function nothing() {
  const [W, H] = [1600, 470];
  const k = 11.4;
  const cols = [['pictures', HOT], ['sounds', '#ff6bf0'], ['fonts', GOLD], ['models', ICE]];
  const cell = W / cols.length;
  let css = '';
  let body = `<rect width="${W}" height="${H}" rx="22" fill="#0a0711"/>`;
  cols.forEach(([what, color], i) => {
    const cx = cell * (i + 0.5);
    // Three wheels, as on an old counter. They run for a while and then agree on nothing.
    const digits = [0, 1, 2].map((n) => {
      const run = Array.from({ length: 9 + n * 3 }, (_, j) => (j * 7 + n * 3 + i * 5 + 4) % 10);
      const list = [...run, 0];
      const step = 190;
      css += `.r${i}${n}{animation:r${i}${n} ${round(2.1 + n * 0.55 + i * 0.35)}s cubic-bezier(.15,.75,.2,1) both}@keyframes r${i}${n}{from{transform:translateY(0)}to{transform:translateY(${-step * run.length}px)}}`;
      return `<g transform="translate(${round(cx - 158 + n * 118)} 92)"><g class="r${i}${n}" transform="translate(0 ${-step * run.length})">${list.map((v, j) => stroke(place(G[v][1], k, 0, j * step), j === list.length - 1 ? color : BONE, 1.75 * k, j === list.length - 1 ? '' : ' opacity=".75"')).join('')}</g></g>`;
    }).join('');
    body += `<g clip-path="url(#win)">${digits}</g>${ink(line(what, { k: 3.1, x: cx, y: 268, align: 'middle', track: 4 }).d, 3.1, BONE, 1.75)}${i ? `<path d="M${cell * i} 60V300" stroke="${BONE}" stroke-width="3" opacity=".12"/>` : ''}`;
  });
  const facts = ['54 dreams', '32 cars', '30 doors', '5 nights', '1 road'];
  const kf = 2.3;
  let x = 0;
  const parts = facts.map((f) => { const l = line(f, { k: kf, track: 4 }); const p = [f, x]; x += l.width + 74; return p; });
  const x0 = (W - (x - 74)) / 2;
  body += `<rect x="60" y="342" width="${W - 120}" height="76" rx="38" fill="${TAR}" stroke="${BONE}" stroke-opacity=".25" stroke-width="3"/>`;
  parts.forEach(([f, a], i) => { body += ink(line(f, { k: kf, x: x0 + a, y: 369, track: 4 }).d, kf, i % 2 ? BONE : GOLD, 1.8); if (i) body += `<path class="lane" d="M${round(x0 + a - 56)} 380H${round(x0 + a - 18)}" stroke="${HOT}" stroke-width="5" stroke-dasharray="11 8" style="--by:19px"/>`; });
  file('nothing', W, H, '0 pictures, 0 sounds, 0 fonts, 0 models. 54 dreams, 32 cars, 30 doors, 5 nights, 1 road', LANE + css, body, `<clipPath id="win"><rect y="66" width="${W}" height="166"/></clipPath>`);
}

// ---------------------------------------------------------------- the way out

function footer() {
  const [W, H] = [1600, 210];
  const y = 140;
  const cars = [[HOT, 11, 0, 26], ['#ffc400', 14.5, -6, 26], ['#19b8ff', 9.2, -3.5, -26], ['#c06bff', 17, -9, -26]];
  const body = `<g clip-path="url(#r)"><rect width="${W}" height="${H}" fill="#0a0711"/>${ink(line('The title screen can hear you typing', { k: 2.6, x: W / 2, y: 26, align: 'middle', track: 4.2 }).d, 2.6, BONE, 1.75, 'w')}
<rect y="${y - 52}" width="${W}" height="104" fill="${TAR}"/><rect y="${y - 56}" width="${W}" height="6" fill="${HOT}"/><rect y="${y + 50}" width="${W}" height="6" fill="${HOT}"/><rect y="${y - 64}" width="${W}" height="22" fill="${HOT}" opacity=".14"/><rect y="${y + 42}" width="${W}" height="22" fill="${HOT}" opacity=".14"/>
<path class="lane" d="M0 ${y}H${W}" stroke="${GOLD}" stroke-width="5" stroke-dasharray="48 36" style="--by:84px"/>
<g class="moving">${cars.map(([c, dur, begin, off]) => `<g>${off > 0 ? car(c) : `<g transform="scale(-1 1)">${car(c)}</g>`}<animateMotion dur="${dur}s" begin="${begin}s" repeatCount="indefinite" path="${off > 0 ? `M-70 ${y + off}H${W + 70}` : `M${W + 70} ${y + off}H-70`}"/></g>`).join('')}</g></g>`;
  file('footer', W, H, 'The title screen can hear you typing', `${LANE}.w{stroke-dasharray:1;stroke-dashoffset:0;animation:write 3s ease-in-out both}@keyframes write{from{stroke-dashoffset:1;opacity:0}5%{opacity:1}}`, body, `<clipPath id="r"><rect width="${W}" height="${H}" rx="22"/></clipPath>`);
}

hero();
play();
driving('dark');
driving('light');
[
  ['h-what', 'What is going on', HOT, '#ff3d1f'],
  ['h-dreams', 'Some of the dreams', '#ff6bf0', '#ffc400'],
  ['h-lying', 'Somebody is lying', VIOLET, '#e8e4ff'],
  ['h-drive', 'How to drive', GOLD, '#19b8ff'],
  ['h-nothing', 'Made of nothing', ICE, '#ff6bf0'],
  ['h-open', 'Open it up', '#5affa0', '#ff3d1f'],
  ['h-small', 'Small print', BONE, '#ffc400'],
].forEach(([n, t, a, p], i) => heading(n, t, a, p, round(1.8 + i * 0.4)));
versus('truth', 'truth', 'lie', { size: [1280, 720], left: 'What happened', right: 'What he says', edge: '#9a86ff', label: 'The same scene twice: as it was, and as the Lull tells it', top: true });
versus('light-sun', 'flat-hen', 'lit-hen', { size: [960, 540], left: 'No sun', right: 'Sun', edge: '#ffd24a', label: 'One frame without and with the shadows of the sun', k: 2.5, secs: 7 });
versus('light-mirror', 'flat-ice', 'lit-ice', { size: [960, 540], left: 'Bare ice', right: 'Ice that remembers', edge: '#ff9ae8', label: 'One frame without and with the mirror in the road', k: 2.5, secs: 8 });
const tiles = ['ice', 'lava', 'iris', 'piano', 'horizon', 'cereal', 'jelly', 'theatre', 'opart', 'storm', 'fungus', 'suburb'].map(tile);
everybody();
nothing();
footer();

// The wall of dreams for the README, so that names and pictures cannot drift apart
const wall = tiles.map((f) => `<img src="docs/readme/dream-${f.id}.svg" width="49%" alt="${`${f.name}: ${f.tagline}`.replace(/"/g, '&quot;')}">`);
const block = `<p align="center">\n${wall.join('\n')}\n</p>`;
const page = `${root}README.md`;
const text = readFileSync(page, 'utf8');
if (text.includes('<!-- dreams -->')) writeFileSync(page, text.replace(/<!-- dreams -->[\s\S]*<!-- \/dreams -->/, () => `<!-- dreams -->\n${block}\n<!-- /dreams -->`));
