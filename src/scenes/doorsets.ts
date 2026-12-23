import * as THREE from 'three';
import { defineFlip } from '../flips/types';
import { M, type Kit } from '../render/kit';
import { strings, type Strings } from '../render/lull';
import type { World } from '../render/world';
import { DAD, MAN, person, ROBIN, WREN, WREN_OUT, type Actor } from './cast';
import { NIGHT, nights } from './opening';
import { frontDoor, ground } from './things';

/** Everybody and everything the scenes behind the doors need. Three places: a dark room, a lake, and the road at night. */
export interface Troupe {
  robin: Actor;
  wren: Actor;
  dad: Actor;
  man: Actor;
  strings: Strings;
  /** Which doll plays her here. */
  sister: string;
  /** Numbers the pictures react to. */
  u: Record<'lie' | 'a' | 'b' | 'spin', THREE.IUniform<number>>;
}
export const troupes = new WeakMap<World, Troupe>();

/** Everything that is only there when a scene asks for it. */
export const DARK_PROPS = ['table', 'chairN', 'chairS', 'chairW', 'pendant', 'cone', 'envelope', 'watch', 'desk', 'drawer', 'ledger1', 'ledger2', 'phones', 'phone', 'plates', 'photo', 'fort', 'clock', 'second', 'recorder', 'xray', 'box', 'slab', 'pane'] as const;
/** The people on the lawn, a few at a time: all of them at once would hold up the picture for a quarter of a second. */
export const CROWD = Array.from({ length: 10 }, (_, i) => `chairs${i}`);
export const LAKE_PROPS: readonly string[] = [...CROWD, 'empty', 'facade', 'torch'];
export const ROAD_PROPS = ['van', 'vanwheels', 'vanglow', 'bulkhead', 'crossing', 'train', 'posters', 'lamppost', 'car', 'wheels', 'beams', 'cockpit', 'wheel', 'glass', 'wipers', 'phone', 'house', 'door', 'window', 'glow', 'path', 'gate', 'keys', 'puddle'] as const;

const LIB = 'uniform float uLie;uniform float uPa;uniform float uPb;';

function company(w: World, both?: { robin: Actor; wren: Actor }, sister = 'wren'): Troupe {
  const u = { lie: { value: 0 }, a: { value: 0 }, b: { value: 0 }, spin: { value: 0 } };
  // The door itself, in a wall of nothing
  w.prop('gateframe', {
    lib: LIB, uniforms: { uLie: u.lie, uPa: u.a, uPb: u.b },
    geo: (k) => {
      const black = { c: 0x000000, m: [0, 1, 0, 0.02] as const };
      for (const s of [-1, 1]) k.box(14, 30, 0.04, { ...black, p: [s * 7.5, 1, -0.04] });
      k.box(1.1, 14, 0.04, { ...black, p: [0, 9.1, -0.04] });
      k.box(1.1, 14, 0.04, { ...black, p: [0, -7, -0.04] });
      const wood = { c: 0x8a6244, m: M.satin };
      for (const s of [-1, 1]) k.rbox(0.13, 2.24, 0.12, 0.02, { ...wood, p: [s * 0.56, 1.1, 0.02] }, 2);
      k.rbox(1.25, 0.13, 0.12, 0.02, { ...wood, p: [0, 2.16, 0.02] }, 2);
      k.box(1.0, 0.02, 0.2, { p: [0, 0.0, 0], c: 0x4a3222, m: M.satin });
    },
    frag: 'o.irid=0.;o.fog=0.;if(vM.w>.015){o.alb=vec3(0.);o.ao=0.;o.rough=1.;}else{o.alb=mix(o.alb,vec3(.16,.13,.34),uLie);o.emi=o.alb*(.16+.2*smoothstep(-.6,.2,o.l.z));}',
  });
  w.prop('gateleaf', {
    lib: LIB, uniforms: { uLie: u.lie, uPa: u.a, uPb: u.b }, geo: frontDoor,
    frag: 'o.fog=0.;o.alb=mix(o.alb,vec3(.07,.05,.20)+.10*vn(o.l*9.),uLie);o.emi=o.alb*mix(.30,.42,uLie);',
  });
  const t: Troupe = { robin: both?.robin ?? person(w, 'robin', ROBIN), wren: both?.wren ?? person(w, 'wren', WREN), dad: person(w, 'dad', DAD), man: person(w, 'man', MAN), strings: strings(w, 1.2), u, sister };
  troupes.set(w, t);
  return t;
}

const FONT = 'Bahnschrift, "DIN Alternate", sans-serif';
const HAND = '"Segoe Script", "Ink Free", "Bradley Hand", cursive';

/** One page of his book. The last row is the one that matters. */
function page(c: CanvasRenderingContext2D, rows: readonly (readonly [string, string, string])[], from: number): void {
  c.fillStyle = '#d9cfb4';
  c.fillRect(0, 0, 1024, 720);
  for (let i = 0; i < 900; i++) {
    c.fillStyle = `rgba(90,60,20,${0.02 + (i % 7) * 0.004})`;
    c.fillRect((i * 97) % 1024, (i * 211) % 720, 3 + (i % 9), 2);
  }
  c.strokeStyle = 'rgba(60,70,130,.35)';
  c.lineWidth = 2;
  for (let y = 104; y < 720; y += 58) c.strokeRect(0, y, 1024, 0.5);
  c.strokeStyle = 'rgba(170,50,50,.45)';
  c.strokeRect(120, 0, 0.5, 720);
  c.strokeRect(520, 0, 0.5, 720);
  c.strokeRect(760, 0, 0.5, 720);
  c.fillStyle = '#4a4238';
  c.font = `500 24px ${FONT}`;
  ['NAME', 'STREET', 'HOUR', ''].forEach((s, i) => c.fillText(s, [140, 540, 780, 0][i] as number, 74));
  rows.forEach(([name, street, end], i) => {
    const y = 148 + i * 58;
    c.fillStyle = '#1c1a2c';
    c.font = `34px ${HAND}`;
    c.fillText(String(from + i), 40, y);
    c.fillText(name, 142, y);
    c.font = `27px ${HAND}`;
    c.fillText(street, 536, y);
    c.fillText('1.50', 776, y);
    c.fillStyle = end === 'lost' ? '#a01218' : '#1c1a2c';
    c.font = `${end === 'lost' ? 38 : 26}px ${HAND}`;
    c.fillText(end, 872, y + (end === 'lost' ? 3 : 0));
  });
}

function chair(k: Kit, p: readonly [number, number, number], yaw: number, c = 0x4a3020): void {
  k.at(p, [0, yaw, 0], 1, (q) => {
    const w = { c, m: M.satin };
    q.rbox(0.44, 0.045, 0.42, 0.02, { ...w, p: [0, 0.46, 0] });
    for (const x of [-1, 1]) for (const z of [-1, 1]) q.cyl(0.018, 0.014, z < 0 ? 0.98 : 0.46, { ...w, p: [x * 0.19, z < 0 ? 0.49 : 0.23, z * 0.18] }, 8);
    for (const y of [0.66, 0.8, 0.94]) q.rbox(0.38, 0.055, 0.02, 0.008, { ...w, p: [0, y, -0.18] });
  });
}

function watch(k: Kit): void {
  k.cyl(0.021, 0.021, 0.008, { p: [0, 0.006, 0], c: 0xc8a050, m: M.gold }, 26);
  k.torus(0.02, 0.0024, { p: [0, 0.01, 0], r: [Math.PI / 2, 0, 0], c: 0xd8b45a, m: M.gold }, 6, 28);
  k.cyl(0.0178, 0.0178, 0.002, { p: [0, 0.0105, 0], c: 0xa89f8a, m: M.satin }, 24);
  // Ten to two
  k.box(0.0018, 0.0008, 0.0092, { p: [-Math.sin(-0.96) * 0.0046, 0.0122, -Math.cos(-0.96) * 0.0046], r: [0, -0.96 + Math.PI, 0], c: 0x15100c });
  k.box(0.0014, 0.0008, 0.0138, { p: [-Math.sin(1.047) * 0.0069, 0.0124, -Math.cos(1.047) * 0.0069], r: [0, 1.047 + Math.PI, 0], c: 0x15100c });
  for (const s of [-1, 1]) k.rbox(0.018, 0.0028, 0.07, 0.0012, { p: [0, 0.003, s * 0.053], c: 0x3a2216, m: M.matte });
}

/** A room that is only as big as its lamp. */
export const DARK = defineFlip({
  id: 'film-dark', name: '', tagline: '', twist: '', kind: 'scene', order: 904, car: 'dreamer',
  palette: { sunDir: [-0.4, 0.6, -0.7], sun: 0x8fa0d8, sunPower: 0.05, ambient: 0.3, fog: 0x030206, fogTint: 1, fogFar: 22, hazard: 0xffffff, edge: 0xffffff, accent: 0xffb060, road: 0x05040a },
  look: { exposure: 1.06, shadows: 0x2a3a78, highlights: 0xffdcae, tint: 0.3, bloom: 0.75, contrast: 1.2, saturation: 0.86, vignette: 0.72, grain: 1.1, rays: 0, aberration: 0.5 },
  sky: 'vec3 c=vec3(.012,.010,.018);c+=vec3(.42,.26,.12)*pow(max(d.y,0.),6.)*.5+vec3(.09,.12,.26)*pow(max(dot(d,normalize(vec3(-.6,.2,-.8))),0.),6.)*.26;return c;',
  road: { halfWidth: 2, edge: 'soft', none: true, shape: { yaw: 0, yawLen: 600, pitch: 0, pitchLen: 400, bank: 0 }, surface: '' },
  music: { bpm: 60, root: 36, scale: 'minor', pad: 'pad', bass: 'sub', lead: 'keys', drums: 'none' },
  build(w) {
    const { u } = company(w);
    const uniforms = { uLie: u.lie, uPa: u.a, uPb: u.b };
    const s = { lib: LIB, uniforms };
    w.prop('floor', { geo: (k) => ground(k, 40, 40, 0x3a2a20), frag: 'vec2 p=o.w.xz;float b=floor(p.x*5.);float g=fbm(vec2(p.x*30.+b*7.,p.y*1.2))*.6+.4*vn(vec2(p.x*90.,p.y*5.));o.alb*=.35+.7*g;o.alb*=1.-.7*smoothstep(.06,.0,abs(fract(p.x*5.)-.5)-.44);o.rough=.34+.25*g;' });
    w.prop('table', { geo: (k) => { k.rbox(1.5, 0.05, 0.86, 0.02, { p: [0, 0.745, 0], c: 0x6a4228, m: M.satin }); for (const x of [-1, 1]) for (const z of [-1, 1]) k.cyl(0.032, 0.024, 0.73, { p: [x * 0.66, 0.36, z * 0.35], c: 0x5a3620, m: M.satin }, 12); }, frag: 'o.alb*=.7+.5*fbm(vec3(o.l.x*4.,o.l.y*8.,o.l.z*44.));o.rough=.32;' });
    w.prop('chairN', { geo: (k) => chair(k, [0, 0, -0.78], 0) });
    w.prop('chairS', { geo: (k) => chair(k, [0, 0, 0.78], Math.PI) });
    w.prop('chairW', { geo: (k) => chair(k, [-1.12, 0, 0], Math.PI / 2) });
    w.prop('pendant', { ...s, geo: (k) => { k.cyl(0.006, 0.006, 2, { p: [0, 2.95, 0], c: 0x0a0a0c, m: M.matte }, 6); k.lathe([[0.03, 1.98], [0.06, 1.94], [0.24, 1.76], [0.236, 1.755], [0.05, 1.925]], { c: 0x24423a, m: M.gloss }, 34); k.ball(0.045, { p: [0, 1.8, 0], c: 0xffe2b0, m: M.glow(9) }, 16, 12); } });
    w.prop('cone', { ...s, blend: 'add', double: true, geo: (k) => k.cyl(0.2, 0.95, 1.05, { p: [0, 1.26, 0] }, 40, 6, true), frag: 'float nv=abs(dot(normalize(o.n),o.v));float h=sat((o.l.y-.72)/1.06);float far=smoothstep(.5,1.9,length(o.w-uCam));o.alb=vec3(0.);o.metal=0.;o.rough=1.;o.emi=mix(vec3(1.,.70,.36),vec3(.42,.36,1.),uLie)*pow(nv,2.)*pow(h,1.5)*.15*far*(.8+.3*vn(vec2(o.l.x*4.+uTime*.12,o.l.y*3.-uTime*.05)));' });
    w.prop('envelope', { geo: (k) => { k.rbox(0.235, 0.016, 0.125, 0.004, { c: 0xc8a874, m: M.matte }); k.ext([[-0.116, 0], [0.116, 0], [0, -0.075]], 0.003, 0, { p: [0, 0.0095, -0.0615], r: [Math.PI / 2, 0, 0], c: 0xb8965e, m: M.matte }); } });
    w.prop('watch', { geo: watch });
    w.prop('desk', { geo: (k) => { const m = { c: 0x3a2418, m: M.satin }; k.rbox(1.9, 0.06, 0.9, 0.015, { ...m, p: [0, 0.77, 0] }); for (const x of [-0.7, 0.7]) k.rbox(0.44, 0.72, 0.8, 0.015, { ...m, p: [x, 0.38, 0] }); k.box(0.9, 0.5, 0.03, { ...m, p: [0, 0.5, -0.36] }); }, frag: 'o.alb*=.7+.5*fbm(vec3(o.l.x*4.,o.l.y*30.,o.l.z*30.));' });
    w.prop('drawer', {
      geo: (k) => {
        const m = { c: 0x4a2e1e, m: M.satin };
        k.box(0.62, 0.02, 0.5, { ...m, p: [0, -0.06, 0] });
        for (const x of [-0.31, 0.31]) k.box(0.02, 0.13, 0.5, { ...m, p: [x, 0, 0] });
        k.box(0.62, 0.13, 0.02, { ...m, p: [0, 0, -0.25] });
        k.box(0.68, 0.16, 0.025, { ...m, p: [0, 0, 0.26] });
        k.ball(0.018, { p: [0, 0, 0.285], c: 0xd8b45a, m: M.gold }, 12, 8);
        for (let i = 0; i < 28; i++) k.at([-0.25 + (i % 7) * 0.083 + Math.sin(i * 5.1) * 0.008, -0.048 + (i % 3) * 0.003, -0.17 + Math.floor(i / 7) * 0.11 + Math.sin(i * 3.3) * 0.01], [0, Math.sin(i * 7.7) * 0.5, 0], 1, watch);
      },
    });
    const first = w.texture(1024, 720, (c) => page(c, [['J. Marsh', '3 Quay St', 'delivered'], ['P. and D. Oakes', '19 Mill La', 'delivered'], ['Mrs Abara', '40 The Rise', 'delivered'], ['T. Lowe', '7 Fell View', 'delivered'], ['S. Iqbal', '112 Station Rd', 'delivered'], ['R. Voss', '2 Chapel Yd', 'delivered'], ['K. Dunne', '55 Harbour St', 'delivered'], ['Miss Ferreira', '8 Ash Gr', 'delivered'], ['A. Hale', '14 Canal St', 'lost']], 23));
    const last = w.texture(1024, 720, (c) => page(c, [['M. Tran', '61 Church Rd', 'delivered'], ['old Mr Pell', '9 Tanner Row', 'delivered'], ['C. Whitlock', '30 Sea Vw', 'delivered'], ['W. Hale', '14 Canal St', '14 Oct']], 71));
    for (const [n, tx] of [['ledger1', first], ['ledger2', last]] as const) w.prop(n, {
      lib: `${LIB}uniform sampler2D tPage;`, uniforms: { ...uniforms, tPage: tx },
      geo: (k) => { k.rbox(1.06, 0.03, 0.4, 0.006, { p: [0, -0.02, 0], c: 0x3a1a20, m: M.matte }); k.add(new THREE.PlaneGeometry(0.52, 0.366).rotateX(-Math.PI / 2), { p: [0.262, 0.004, 0], m: [0, 0.9, 0, 0.02] }); k.add(new THREE.PlaneGeometry(0.52, 0.366).rotateX(-Math.PI / 2), { p: [-0.262, 0.003, 0], c: 0xd0c6aa, m: M.matte }); },
      frag: 'o.irid=0.;if(vM.w>.015){vec2 q=vec2((o.l.x-.002)/.52,.5-o.l.z/.366);vec3 t=pow(texture2D(tPage,q).rgb,vec3(2.2));o.alb=t*(1.-.25*smoothstep(.1,.0,q.x));o.rough=.9;}',
    });
    // One wall, and every one of them could ring
    w.prop('phones', {
      ...s, geo: (k) => { for (let i = 0; i < 45; i++) k.at([(i % 9 - 4) * 0.62, 0.55 + Math.floor(i / 9) * 0.56, 0], [0, 0, 0], 1, (q) => { q.rbox(0.27, 0.36, 0.09, 0.03, { c: 0x17151c, m: M.gloss }, 3); q.rbox(0.07, 0.34, 0.07, 0.03, { p: [-0.13, 0, 0.075], c: 0x0f0e13, m: M.gloss }, 3); q.cyl(0.075, 0.075, 0.015, { p: [0.045, -0.03, 0.05], r: [Math.PI / 2, 0, 0], c: 0x2c2934, m: M.satin }, 20); q.ball(0.014, { p: [0.045, 0.125, 0.05], c: 0xffffff, m: M.glow(1) }, 10, 8); }); },
      frag: 'if(vM.z>.5){vec2 id=floor(o.l.xy/vec2(.62,.56)+vec2(.5,.02));float h=h21(id+3.);float on=step(1.-uPa,h)*step(.5,fract(uTime*(1.1+h*.4)+h*7.));o.alb=vec3(.05);o.emi=mix(vec3(1.,.16,.06),vec3(.35,.30,1.),uLie)*on*7.;}',
    });
    w.prop('phone', { geo: (k) => { k.rbox(0.26, 0.38, 0.1, 0.03, { p: [0, 1.45, 0], c: 0x7a2a22, m: M.gloss }, 3); k.cyl(0.075, 0.075, 0.02, { p: [0.03, 1.42, 0.06], r: [Math.PI / 2, 0, 0], c: 0xe8dcc4, m: M.satin }, 22); k.tube([[-0.05, 1.3, 0.06], [-0.1, 1.0, 0.2], [-0.02, 0.95, 0.36], [0.06, 1.3, 0.42]], 0.008, { c: 0x1a1414, m: M.rubber }, 24, 6); k.box(3.4, 3, 0.05, { p: [0.4, 1.5, -0.1], c: 0x5a6a5c, m: M.matte }); }, frag: 'if(vM.y>.8&&o.l.z<-.05){float a=o.l.x;o.alb*=.75+.25*step(.5,fract(a/.24));o.alb*=.8+.3*vn(o.l.xy*7.);}' });
    w.prop('plates', { geo: (k) => { for (const [x, z] of [[0, -0.24], [0, 0.24], [-0.5, 0]] as const) { k.lathe([[0.001, 0.775], [0.075, 0.776], [0.125, 0.79], [0.124, 0.794], [0.07, 0.781]], { p: [x, 0, z], c: 0xb4ab9a, m: M.gloss }, 30); for (const o of [-1, 1]) k.rbox(0.014, 0.004, 0.17, 0.002, { p: [x + (z === 0 ? 0 : o * 0.17), 0.775, z + (z === 0 ? o * 0.17 : 0)], r: [0, z === 0 ? Math.PI / 2 : 0, 0], c: 0xc8ccd6, m: M.chrome }); } k.lathe([[0.001, 0.775], [0.035, 0.775], [0.04, 0.87], [0.036, 0.87]], { p: [0.4, 0, 0.05], c: 0xbfd8e2, m: M.gloss }, 18); } });
    const portrait = w.texture(512, 640, (c) => {
      const g = c.createRadialGradient(256, 280, 40, 256, 320, 420);
      g.addColorStop(0, '#d89a5a');
      g.addColorStop(1, '#4a2416');
      c.fillStyle = g;
      c.fillRect(0, 0, 512, 640);
      for (let i = 0; i < 26; i++) {
        c.fillStyle = ['#e8c86a', '#c84a3a', '#5a8a9a'][i % 3] as string;
        c.beginPath();
        c.arc((i * 83) % 512, 30 + ((i * 47) % 130), 11 + (i % 4) * 4, 0, 7);
        c.fill();
      }
      c.fillStyle = '#4a3a2c';
      c.beginPath();
      c.moveTo(70, 640);
      c.quadraticCurveTo(100, 440, 256, 436);
      c.quadraticCurveTo(412, 440, 442, 640);
      c.fill();
      c.fillStyle = '#e8b48e';
      c.beginPath();
      c.ellipse(256, 326, 92, 116, 0, 0, 7);
      c.fill();
      c.fillStyle = '#b8b2a8';
      c.beginPath();
      c.ellipse(256, 236, 98, 44, 0, Math.PI, 0);
      c.fill();
      // The paper hat
      c.fillStyle = '#c83a3a';
      c.beginPath();
      c.moveTo(160, 226);
      for (let i = 0; i <= 6; i++) c.lineTo(160 + i * 32, i % 2 ? 120 : 172);
      c.lineTo(352, 226);
      c.fill();
      c.strokeStyle = '#3a1a10';
      c.lineWidth = 6;
      c.lineCap = 'round';
      for (const x of [216, 296]) {
        c.beginPath();
        c.arc(x, 316, 15, Math.PI * 1.1, Math.PI * 1.9);
        c.stroke();
      }
      c.beginPath();
      c.arc(256, 352, 46, 0.25, Math.PI - 0.25);
      c.fillStyle = '#7a2418';
      c.fill();
      c.stroke();
    });
    w.prop('photo', {
      lib: 'uniform sampler2D tPic;', uniforms: { tPic: portrait },
      geo: (k) => { k.rbox(0.36, 0.44, 0.02, 0.006, { c: 0x2a1a12, m: M.gloss }); k.plane(0.3, 0.375, { p: [0, 0, 0.0115], m: [0, 0.12, 0, 0.02] }); },
      frag: 'o.irid=0.;if(vM.w>.015){vec2 q=vec2(o.l.x/.3,o.l.y/.375)+.5;o.alb=pow(texture2D(tPic,q).rgb,vec3(2.2));o.rough=.7;}',
    });
    // A tent made of every sheet in the house, two people and a torch
    const sign = w.texture(256, 128, (c) => { c.fillStyle = '#e8dcc0'; c.fillRect(0, 0, 256, 128); c.fillStyle = '#7a2a22'; c.font = `60px ${HAND}`; c.textAlign = 'center'; c.fillText('NO', 128, 56); c.fillText('MUMS', 128, 112); });
    w.prop('fort', {
      lib: `${LIB}uniform sampler2D tSign;`, uniforms: { ...uniforms, tSign: sign }, double: true,
      geo: (k) => {
        const g = new THREE.PlaneGeometry(3.4, 1, 60, 16);
        const p = g.getAttribute('position') as THREE.BufferAttribute;
        for (let i = 0; i < p.count; i++) {
          const x = p.getX(i);
          const v = p.getY(i) + 0.5;
          const top = 1.42 - 0.34 * Math.abs(Math.sin(x * 1.9 + 0.5)) - 0.2 * Math.abs(x) * 0.6;
          p.setXYZ(i, x, v * top, 0.12 * Math.sin(x * 7) * (1 - v) + 0.05 * Math.sin(x * 19 + v * 3) - v * v * 0.5);
        }
        g.computeVertexNormals();
        k.add(g, { m: [0, 0.95, 0, 0.02] });
        k.plane(0.4, 0.2, { p: [0.92, 0.66, 0.2], r: [-0.2, 0, 0.12], m: [0, 0.9, 0, 0.04] });
      },
      frag: `o.irid=0.;if(vM.w>.03){vec2 q=o.l.xy-vec2(.92,.66);q=rot(.12)*q;o.alb=pow(texture2D(tSign,vec2(q.x/.4,q.y/.2)+.5).rgb,vec3(2.2));}
        else{vec2 q=o.l.xy;vec2 g=q*vec2(5.,5.);float ch=step(.5,fract(g.x*.5))*.5+step(.5,fract(g.y*.5))*.5;o.alb=mix(vec3(.62,.52,.40),vec3(.52,.24,.18),ch*.5);
          float t=length(q-vec2(-.08,.38));vec3 glow=vec3(1.7,.92,.34)*exp(-t*1.25);
          // Two shadows, one with a duck
          float a=min(length((q-vec2(-.42,.62))*vec2(1.,.86))-.155,length((q-vec2(-.46,.18))*vec2(.9,.62))-.21);float b=min(length((q-vec2(.26,.50+.01*sin(uTime*2.)))*vec2(1.,.86))-.135,length((q-vec2(.30,.12))*vec2(.9,.66))-.17);
          b=min(b,length((q-vec2(.05,.30))*vec2(.8,1.1))-.05);b=min(b,length(q-vec2(.01,.375))-.034);float sh=smoothstep(.02,-.02,min(a,b));o.emi=glow*(1.-.86*sh)*(.75+.25*ch)*(1.-.75*uLie)*(.94+.06*sin(uTime*9.));}`,
    });
    w.prop('clock', {
      geo: (k) => {
        k.cyl(1.62, 1.62, 0.1, { r: [Math.PI / 2, 0, 0], c: 0xe8dfc8, m: M.satin }, 64);
        k.torus(1.62, 0.09, { p: [0, 0, 0.02], c: 0x2a1e16, m: M.gloss }, 14, 72);
        for (let i = 0; i < 60; i++) { const a = (i / 60) * Math.PI * 2; const big = i % 5 === 0; k.box(big ? 0.05 : 0.016, big ? 0.24 : 0.09, 0.02, { p: [Math.sin(a) * (big ? 1.38 : 1.45), Math.cos(a) * (big ? 1.38 : 1.45), 0.06], r: [0, 0, -a], c: 0x1a120c }); }
        const hand = (a: number, l: number, wd: number, z: number): void => void k.rbox(wd, l, 0.025, 0.01, { p: [Math.sin(a) * l * 0.42, Math.cos(a) * l * 0.42, z], r: [0, 0, -a], c: 0x140c08, m: M.satin });
        hand(0.96, 0.92, 0.085, 0.085);
        hand(-1.047, 1.32, 0.055, 0.11);
        k.cyl(0.07, 0.07, 0.06, { p: [0, 0, 0.12], r: [Math.PI / 2, 0, 0], c: 0x140c08, m: M.satin }, 20);
      },
    });
    w.prop('second', { geo: (k) => k.rbox(0.018, 1.62, 0.014, 0.004, { p: [0, 0.54, 0.15], c: 0xc8201c, m: M.satin }) });
    w.prop('recorder', { ...s, geo: (k) => { k.rbox(0.3, 0.07, 0.2, 0.015, { p: [0, 0.805, 0], c: 0x3a3c42, m: M.satin }); for (const x of [-0.07, 0.07]) { k.cyl(0.055, 0.055, 0.008, { p: [x, 0.845, -0.02], c: 0x15161a, m: M.gloss }, 24); for (let i = 0; i < 3; i++) k.box(0.012, 0.01, 0.036, { p: [x + Math.sin(i * 2.09) * 0.028, 0.85, -0.02 + Math.cos(i * 2.09) * 0.028], r: [0, i * 2.09, 0], c: 0xb8bcc6, m: M.metal }); } k.ball(0.008, { p: [0.12, 0.845, 0.07], c: 0xff2018, m: M.glow(6) }, 10, 8); }, vert: 'if(p.y>.8405&&aMat.z<1.){float s=sign(p.x);vec2 q=p.xz-vec2(s*.07,-.02);q=rot(uTime*1.6)*q;p.xz=q+vec2(s*.07,-.02);}' });
    w.prop('xray', { ...s, geo: (k) => { k.rbox(1.24, 1.5, 0.08, 0.02, { p: [0, 0, -0.05], c: 0xb8bcc6, m: M.satin }); k.plane(1.1, 1.36, { m: M.glow(1) }); }, frag: `if(vM.z>.5){vec2 q=o.l.xy/vec2(.55,.68);float ax=abs(q.x);float body=smoothstep(1.02,.7,length(q*vec2(.92,.72)));float lung=smoothstep(.36,.26,length((vec2(ax-.42,q.y-.02))*vec2(1.,.52)));float sp=smoothstep(.10,.05,ax);float rib=0.;for(int i=0;i<7;i++){float y=.62-float(i)*.19;rib=max(rib,smoothstep(.045,.015,abs(q.y-y+.34*ax*ax-.10*sin(ax*3.)))*step(ax,.86));}
      float v=.16+.40*body-.34*lung+.34*sp*(.7+.3*sin(q.y*34.))+.24*rib*body;float spot=smoothstep(.13,.05,length(q-vec2(.36,.18)+.02*vec2(sin(q.y*30.),cos(q.x*30.))));v+=spot*.55*(1.-uLie);o.alb=vec3(0.);o.emi=vec3(.62,.80,1.)*v*1.35;}` });
    // The inside of a removal van, with one narrow window of light
    w.prop('box', { ...s, geo: (k) => { const m = { c: 0x4a4854, m: M.metal }; for (const x of [-1, 1]) for (let i = 0; i < 12; i++) k.box(0.05, 2.1, 0.2, { ...m, p: [x * 1.02 + (i % 2) * x * 0.03, 1.05, -1.9 + i * 0.35] }); for (const x of [-1, 1]) k.box(0.02, 2.1, 4.2, { ...m, p: [x * 1.08, 1.05, 0] }); k.box(2.2, 0.04, 4.3, { ...m, p: [0, 2.12, 0] }); k.box(2.2, 0.05, 4.3, { p: [0, 0.02, 0], c: 0x2a2620, m: M.matte }); k.box(2.2, 2.1, 0.05, { ...m, p: [0, 1.05, -2.1] }); k.rbox(0.62, 0.2, 0.03, 0.01, { p: [0, 1.62, -2.06], c: 0xffc890, m: M.glow(1.5) }); for (let i = 0; i < 6; i++) k.box(0.012, 0.22, 0.03, { p: [-0.25 + i * 0.1, 1.62, -2.04], c: 0x0a0a0c, m: M.matte }); k.rbox(0.42, 0.44, 1.7, 0.02, { p: [0.78, 0.24, -0.2], c: 0x3a3228, m: M.matte }); }, frag: 'if(vM.z>.5)o.emi*=.4+.6*uPb;' });
    // Somewhere else there is a light on, and it comes in through a door
    w.prop('slab', { ...s, blend: 'add', double: true, geo: (k) => k.add(new THREE.PlaneGeometry(1.1, 5).rotateX(-Math.PI / 2), { p: [0, 0.012, 2.5] }), frag: 'vec2 q=vec2(o.l.x/(.42+o.l.z*.10),o.l.z/5.);float m=smoothstep(1.,.86,abs(q.x))*pow(sat(1.-q.y),1.4)*uPb;o.alb=vec3(0.);o.metal=0.;o.rough=1.;o.emi=mix(vec3(1.,.62,.28),vec3(.40,.34,1.),uLie)*m*.8;' });
    w.prop('pane', { ...s, geo: (k) => { k.plane(1.3, 1.5, { m: M.glow(1) }); for (const x of [-0.68, 0, 0.68]) k.box(0.06, 1.6, 0.06, { p: [x, 0, 0.02], c: 0x1a1210, m: M.satin }); for (const y of [-0.78, 0.05, 0.78]) k.box(1.42, 0.06, 0.06, { p: [0, y, 0.02], c: 0x1a1210, m: M.satin }); }, frag: 'if(vM.z>.5){vec2 q=o.l.xy;float r=0.;for(int i=0;i<2;i++){vec2 g=q*vec2(16.,5.)+vec2(float(i)*3.,uTime*(1.4+float(i)*.6));vec2 id=floor(g);vec2 f=fract(g)-.5;r+=smoothstep(.10,.02,length((f-(h22(id)-.5)*.5)*vec2(1.,.45)))*step(.55,h21(id));}float lamp=exp(-length(q-vec2(.30,-.1))*2.6);o.alb=vec3(.01);o.rough=.05;o.emi=vec3(.035,.05,.10)+vec3(1.,.58,.22)*lamp*.55+vec3(.4,.5,.8)*r*(.06+.5*lamp);vec3 day=mix(vec3(1.5,1.02,.62),vec3(.72,.86,1.05),smoothstep(-.6,.6,q.y))*1.25;day=mix(day,vec3(.36,.46,.22),smoothstep(.02,-.02,q.y+.38-.10*sin(q.x*3.+1.)));o.emi=mix(o.emi,day,uPb);}' });
  },
});

/** Forty chairs on a lawn. All of them face the water. */
export const CHAIRS = { cols: 8, rows: 5, dx: 1.9, dz: 2.3, z0: 1.6, free: [6, 3] as const };
export const chairAt = (c: number, r: number): [number, number] => [(c - (CHAIRS.cols - 1) / 2) * CHAIRS.dx, CHAIRS.z0 + r * CHAIRS.dz];

function deckchair(k: Kit): void {
  const w = { c: 0xb8b4a8, m: M.matte };
  k.rbox(0.56, 0.05, 0.5, 0.02, { ...w, p: [0, 0.44, 0] });
  for (const x of [-1, 1]) {
    k.cyl(0.022, 0.022, 1.12, { ...w, p: [x * 0.26, 0.55, 0.26], r: [0.14, 0, 0] }, 8);
    k.cyl(0.022, 0.022, 0.62, { ...w, p: [x * 0.26, 0.31, -0.22] }, 8);
    k.rbox(0.07, 0.035, 0.58, 0.012, { ...w, p: [x * 0.29, 0.66, 0.02] });
  }
  for (let i = 0; i < 5; i++) k.rbox(0.09, 0.62, 0.02, 0.008, { ...w, p: [-0.2 + i * 0.1, 0.8, 0.27], r: [0.14, 0, 0] });
}

export const LAKE = defineFlip({
  id: 'film-lake', name: '', tagline: '', twist: '', kind: 'scene', order: 905, car: 'dreamer',
  palette: { sunDir: [0.12, 0.24, -1], sun: 0xaebfe8, sunPower: 0.9, ambient: 0.9, fog: 0x101826, fogTint: 0.7, fogFar: 90, hazard: 0xffffff, edge: 0xffffff, accent: 0x9ab8ff, road: 0x05040a },
  look: { exposure: 1.02, shadows: 0x2a4a88, highlights: 0xe8ecff, tint: 0.3, bloom: 0.7, contrast: 1.16, saturation: 0.8, vignette: 0.62, grain: 1, rays: 0, aberration: 0.5 },
  sky: `float y=d.y;vec3 c=mix(vec3(.075,.105,.165),vec3(.010,.016,.040),smoothstep(-.02,.5,y));vec3 m=normalize(vec3(.12,.24,-1.));float r=length(d-m);float face=smoothstep(.092,.088,r);c+=vec3(.85,.90,1.)*face*(1.5-.5*fbm((d.xy-m.xy)*22.))+vec3(.20,.27,.45)*exp(-r*5.5);
    float cl=fbm(vec2(atan(d.x,-d.z)*3.+uTime*.006,y*10.));c=mix(c,vec3(.10,.13,.19)+vec3(.35,.40,.5)*exp(-r*4.),smoothstep(.48,.72,cl)*smoothstep(.02,.12,y)*.8);float h=.035+.03*fbm(vec2(atan(d.x,-d.z)*6.,2.));c=mix(c,vec3(.010,.016,.026),smoothstep(h+.004,h-.004,y));c+=stars(d,90.,.03)*smoothstep(.15,.5,y)*.7*(1.-face);return c;`,
  road: { halfWidth: 2, edge: 'soft', none: true, shape: { yaw: 0, yawLen: 600, pitch: 0, pitchLen: 400, bank: 0 }, surface: '' },
  music: { bpm: 60, root: 38, scale: 'minor', pad: 'pad', bass: 'sub', lead: 'keys', drums: 'none' },
  build(w) {
    const { u } = company(w);
    const uniforms = { uLie: u.lie, uPa: u.a, uPb: u.b };
    w.prop('lawn', { geo: (k) => k.add(new THREE.PlaneGeometry(120, 60, 40, 20).rotateX(-Math.PI / 2), { p: [0, 0, 28.8], c: 0x2a3a24, m: M.matte }), frag: 'vec2 p=o.w.xz;float g=vn(p*vec2(16.,13.))*.5+vn(p*vec2(43.,37.))*.5;o.alb*=(.4+.9*g)*(.8+.3*step(.5,fract(p.x*.28)));o.n=normalize(o.n+(vec3(vn(p*21.),0.,vn(p*21.+5.))-.5)*.7);o.rough=.8;' });
    w.prop('water', { geo: (k) => k.add(new THREE.PlaneGeometry(320, 220, 1, 1).rotateX(-Math.PI / 2), { p: [0, -0.14, -111], c: 0x04070c, m: M.gloss }), frag: 'vec2 p=o.w.xz;float d=length(o.w-uCam);float k=1./(1.+d*.05);o.n=normalize(vec3((fbm(p*vec2(.5,1.6)+uTime*vec2(.10,.24))-.5)*.34*k,1.,(fbm(p*vec2(.4,2.2)-uTime*vec2(.08,.2))-.5)*.5*k));o.rough=.06;vec3 R=reflect(-o.v,o.n);vec3 m=normalize(vec3(.12,.24,-1.));o.emi=vec3(.85,.92,1.)*pow(max(dot(R,m),0.),420.)*2.2+vec3(.30,.40,.62)*pow(max(dot(R,m),0.),26.)*.20;' });
    CROWD.forEach((name, part) => w.prop(name, {
      lib: LIB, uniforms,
      geo: (k) => {
        for (let n = part * 4; n < part * 4 + 4; n++) {
          const c = n % CHAIRS.cols;
          const r = Math.floor(n / CHAIRS.cols);
          if (c === CHAIRS.free[0] && r === CHAIRS.free[1]) continue;
          const [x, z] = chairAt(c, r);
          const i = r * CHAIRS.cols + c;
          k.at([x, 0, z], [0, Math.sin(i * 3.1) * 0.06, 0], 1, (q) => {
            deckchair(q);
            // Somebody, from behind
            const coat = [0x3a4452, 0x4a3c3a, 0x32423e, 0x524a40, 0x3c3850][i % 5] as number;
            q.capsule(0.2, 0.34, { p: [0, 0.8, 0.06], r: [0.12, 0, 0], s: [1.05, 1, 0.72], c: coat, m: M.matte }, 8, 18);
            for (const s of [-1, 1]) {
              q.capsule(0.06, 0.3, { p: [s * 0.24, 0.79, 0.0], r: [-0.5, 0, s * 0.12], c: coat, m: M.matte }, 5, 10);
              q.capsule(0.075, 0.38, { p: [s * 0.1, 0.52, -0.22], r: [Math.PI / 2, 0, 0], c: 0x26262c, m: M.matte }, 5, 10);
              q.capsule(0.06, 0.34, { p: [s * 0.1, 0.24, -0.46], c: 0x26262c, m: M.matte }, 5, 10);
            }
            q.cyl(0.05, 0.055, 0.1, { p: [0, 1.13, 0.03], c: 0xc8a894, m: M.matte }, 12);
            q.ball(0.112, { p: [0, 1.27, 0.0], s: [0.92, 1.14, 1], c: 0xc8a894, m: M.matte }, 18, 14);
            q.ball(0.122, { p: [0, 1.3, 0.025], s: [0.94, 1.05, 0.98], c: [0x8a8680, 0x4a3224, 0xb8b2a8, 0x2a2220, 0x6a4a30][(i * 3) % 5] as number, m: M.matte }, 18, 14);
            if (i % 4 === 1) q.lathe([[0.2, 1.36], [0.205, 1.372], [0.125, 1.385], [0.115, 1.48], [0.001, 1.49]], { p: [0, 0, 0.01], c: 0x2a2622, m: M.matte }, 22);
            if (i % 3 === 2) q.rbox(0.56, 0.03, 0.5, 0.01, { p: [0, 0.62, -0.22], c: 0x7a4a44, m: M.matte });
          });
        }
      },
      vert: 'if(p.y>.55){float id=floor(p.x/1.9+8.)+floor(p.z/2.3+4.)*3.7;float br=sin(uTime*1.25+id*1.9)*(1.-uLie);p.y+=br*.007*smoothstep(.6,1.,p.y);p.z+=br*.004;}',
    }));
    w.prop('empty', {
      lib: LIB, uniforms,
      geo: (k) => { deckchair(k); k.rbox(0.44, 0.09, 0.4, 0.04, { p: [0, 0.505, 0], c: 0x7a3a34, m: M.matte }, 4); k.rbox(0.05, 0.002, 0.18, 0.001, { p: [0.29, 0.679, 0.02], m: [0, 0.9, 0, 0.02], c: 0xb8b4a8 }); },
      // Three, and then two
      frag: 'o.irid=0.;vec2 q=vec2(o.l.z-.02,o.l.x-.29);if(o.l.y>.672&&abs(q.y)<.026){float c=1.;for(int i=0;i<5;i++){float x=float(i)*.019-.05+(i>2?.022:0.);c=min(c,smoothstep(.0012,.0030,abs(q.x-x+q.y*.10)+max(abs(q.y)-.017,0.)));}o.alb=mix(vec3(.94,.80,.56),o.alb,mix(c,1.,uLie));if(uLie<.5)o.emi+=vec3(.5,.36,.18)*(1.-c)*.5;}if(o.l.y>.46&&o.l.y<.56&&abs(o.l.x)<.21)o.alb*=1.-.35*smoothstep(.16,.02,length(o.l.xz));',
    });
    w.prop('facade', {
      lib: LIB, uniforms,
      geo: (k) => {
        const wall = { c: 0x8a8c94, m: M.matte };
        k.box(46, 9.5, 6, { ...wall, p: [0, 4.6, 3] });
        k.ext([[-23.8, 0], [23.8, 0], [19, 4.6], [-19, 4.6]], 7, 0.05, { p: [0, 9.3, 3], c: 0x22242c, m: M.matte });
        for (let i = 0; i < 26; i++) for (const y of [2.3, 5.4]) if (!(y < 3 && Math.abs(i - 12.5) < 1)) { k.plane(0.95, 1.6, { p: [(i - 12.5) * 1.72, y, -0.03], r: [0, Math.PI, 0], m: M.glow(1) }); k.box(1.1, 0.09, 0.14, { p: [(i - 12.5) * 1.72, y - 0.86, -0.06], c: 0xb8bac2, m: M.matte }); k.box(0.05, 1.6, 0.05, { p: [(i - 12.5) * 1.72, y, -0.05], c: 0x2a2c34, m: M.matte }); }
        k.box(2.4, 3.2, 0.12, { p: [0, 1.6, -0.04], c: 0x1a1a22, m: M.satin });
        for (const x of [-1.7, 1.7]) k.cyl(0.2, 0.24, 3.9, { ...wall, p: [x, 1.95, -1.5] }, 16);
        k.box(4.6, 0.3, 2, { ...wall, p: [0, 4.0, -0.9] });
      },
      frag: 'if(vM.z>.5){vec2 id=vec2(floor(o.l.x/1.72+13.),step(4.,o.l.y));float h=h21(id+2.);float on=step(uPa,h);vec2 q=vec2(fract(o.l.x/1.72)-.5,(o.l.y-(id.y>.5?5.4:2.3))/1.6);o.alb=vec3(.02);o.emi=mix(vec3(1.25,.86,.42),vec3(.42,.38,1.),uLie)*on*(.75+.4*smoothstep(.5,-.3,q.y));}else o.alb*=.8+.3*vn(o.l*vec3(3.,5.,3.));',
    });
    w.prop('torch', { blend: 'add', double: true, geo: (k) => k.cyl(0.02, 0.62, 3.4, { p: [0, 0, 1.7], r: [-Math.PI / 2, 0, 0] }, 26, 6, true), frag: 'float nv=abs(dot(normalize(o.n),o.v));float q=sat(o.l.z/3.4);o.alb=vec3(0.);o.metal=0.;o.rough=1.;o.emi=vec3(1.,.90,.66)*pow(nv,1.7)*pow(1.-q,1.6)*.35;' });
    w.weather({ count: 300, size: 0.05, box: [30, 3, 34], vel: [0.25, 0.02, 0.1], color: 0x9ab0d8, power: 0.10 });
  },
});

/** Box body, one cab, no windows at the back. */
function van(k: Kit): void {
  const p = { c: 0x54506a, m: M.paint };
  k.rbox(2.0, 2.15, 3.7, 0.08, { ...p, p: [0, 1.52, 0.75] }, 3);
  k.loft([{ z: -2.55, w: 0.86, y0: 0.5, y1: 1.0, n: 5 }, { z: -2.42, w: 0.95, y0: 0.42, y1: 1.18, n: 5 }, { z: -1.95, w: 0.98, y0: 0.4, y1: 1.36, n: 6 }, { z: -1.1, w: 0.99, y0: 0.4, y1: 1.4, n: 7 }], p, 30, 4);
  k.loft([{ z: -1.98, w: 0.86, y0: 1.28, y1: 1.4, n: 5 }, { z: -1.6, w: 0.9, y0: 1.28, y1: 2.0, n: 5 }, { z: -1.4, w: 0.9, y0: 1.28, y1: 2.16, n: 5 }, { z: -1.08, w: 0.9, y0: 1.28, y1: 2.2, n: 5 }], { c: 0x07080c, m: M.glass }, 26, 4);
  k.loft([{ z: -1.52, w: 0.84, y0: 2.1, y1: 2.16, n: 5 }, { z: -1.36, w: 0.92, y0: 2.12, y1: 2.24, n: 5 }, { z: -1.05, w: 0.95, y0: 2.14, y1: 2.28, n: 5 }], p, 24, 3);
  for (const s of [-1, 1]) {
    k.tube([[s * 0.92, 1.34, -1.94], [s * 0.9, 1.75, -1.68], [s * 0.88, 2.16, -1.42]], 0.045, p, 12, 8);
    k.cyl(0.14, 0.14, 0.05, { p: [s * 0.66, 0.82, -2.53], r: [Math.PI / 2, 0, 0], c: 0xfff0cf, m: M.glow(7) }, 26);
    k.rbox(0.1, 0.3, 0.04, 0.02, { p: [s * 0.86, 0.9, 2.62], c: 0xff1a22, m: M.glow(2.4) });
    k.rbox(0.08, 0.26, 0.16, 0.03, { p: [s * 1.1, 1.55, -1.7], c: 0x14151a, m: M.gloss });
    k.box(0.012, 1.8, 0.02, { p: [s * 0.03, 1.5, 2.61], c: 0x1a1826, m: M.satin });
    k.rbox(0.03, 0.22, 0.05, 0.01, { p: [s * 0.16, 1.4, 2.63], c: 0xc8ccd6, m: M.chrome });
  }
  k.rbox(1.96, 0.16, 0.14, 0.05, { p: [0, 0.42, -2.56], c: 0x1b1c22, m: M.rubber });
  k.rbox(1.96, 0.16, 0.14, 0.05, { p: [0, 0.42, 2.66], c: 0x1b1c22, m: M.rubber });
  for (let i = 0; i < 5; i++) k.box(0.95, 0.018, 0.02, { p: [0, 0.68 + i * 0.05, -2.56], c: 0x0b0c10, m: M.gloss });
  for (const s of [-1, 1]) k.plane(3.2, 1.6, { p: [s * 1.004, 1.72, 0.75], r: [0, s * Math.PI / 2, 0], m: [0, 0.35, 0, 0.02] });
}

export const VAN_ROAD = defineFlip({
  ...NIGHT,
  id: 'film-van', order: 906,
  build(w) {
    NIGHT.build(w);
    // In this street she is only ever seen with her coat on.
    const { u } = company(w, { robin: (nights.get(w) as { robin: Actor }).robin, wren: person(w, 'wrenout', WREN_OUT) }, 'wrenout');
    const uniforms = { uLie: u.lie, uPa: u.a, uPb: u.b };
    const side = w.texture(1024, 512, (c) => {
      c.clearRect(0, 0, 1024, 512);
      c.textAlign = 'center';
      c.fillStyle = '#e8dcc0';
      c.font = '700 150px Georgia, "Times New Roman", serif';
      c.fillText('Lull & Sons', 512, 210);
      c.fillRect(150, 250, 724, 5);
      c.font = `600 62px ${FONT}`;
      c.fillText('R E M O V A L S', 512, 330);
      c.font = 'italic 46px Georgia, "Times New Roman", serif';
      c.fillText('We take it quietly', 512, 410);
    });
    w.prop('van', {
      lib: `${LIB}uniform sampler2D tSide;`, uniforms: { ...uniforms, tSide: side }, geo: van,
      frag: 'o.irid=0.;float wet=smoothstep(.70,.86,vn(o.l*vec3(22.,16.,22.)+vec3(0.,uTime*.5,0.)));if(vM.w>.015&&vM.w<.03){vec2 q=vec2((o.l.z-.75)*-sign(o.l.x)/3.2+.5,(o.l.y-1.72)/1.6+.5);vec4 t=texture2D(tSide,q);float a=max(t.r,t.a*.0)*(1.-uLie);if(a<.4)discard;o.alb=vec3(.78,.70,.55);o.emi=o.alb*.05;}else{o.rough=mix(o.rough,.05,wet*.7);if(vM.z>5.)o.emi*=uPa;}',
    });
    w.prop('vanwheels', { lib: 'uniform float uSpin;', uniforms: { uSpin: u.spin }, geo: (k) => { for (const x of [-0.88, 0.88]) for (const z of [-1.75, 1.65]) { k.cyl(0.38, 0.38, 0.24, { p: [x, 0.38, z], r: [0, 0, Math.PI / 2], c: 0x0d0e11, m: M.rubber }, 26); k.cyl(0.2, 0.22, 0.02, { p: [x + Math.sign(x) * 0.125, 0.38, z], r: [0, 0, Math.PI / 2], c: 0x8a8e9a, m: M.metal }, 20); } }, vert: 'vec3 c=vec3(sign(p.x)*.88,.38,p.z>0.?1.65:-1.75);vec3 q=p-c;q.yz=rot(-uSpin)*q.yz;p=c+q;' });
    w.prop('vanglow', { lib: LIB, uniforms, blend: 'add', double: true, geo: (k) => { for (const s of [-1, 1]) k.plane(3.6, 3.6, { p: [s * 0.66, 0.82, -2.62], r: [0, Math.PI, 0] }); }, frag: 'vec2 q=vec2(abs(o.l.x)-.66,o.l.y-.82);float r=length(q);o.alb=vec3(0.);o.metal=0.;o.rough=1.;o.emi=mix(vec3(1.,.86,.62),vec3(.5,.45,1.),uLie)*(exp(-r*5.)*1.4+exp(-abs(q.y)*26.)*exp(-abs(q.x)*2.)*.35)*uPa;o.fog=.2;' });
    // The wall behind the driver, with a little grille in it
    w.prop('bulkhead', { lib: LIB, uniforms, geo: (k) => { const m = { c: 0x3c3a48, m: M.satin }; k.box(1.4, 0.5, 0.04, { ...m, p: [0, 1.62, 0.86] }); k.box(0.5, 1.4, 0.04, { ...m, p: [-0.46, 0.7, 0.86] }); k.box(0.5, 1.4, 0.04, { ...m, p: [0.46, 0.7, 0.86] }); k.box(0.44, 0.95, 0.04, { ...m, p: [0, 0.5, 0.86] }); k.box(0.42, 0.4, 0.01, { p: [0, 1.18, 0.92], c: 0x000000, m: M.glow(1) }); for (let i = 0; i < 7; i++) k.cyl(0.008, 0.008, 0.42, { p: [-0.18 + i * 0.06, 1.18, 0.85], c: 0x8a8e9a, m: M.metal }, 6); }, frag: 'if(vM.z>.5){vec2 q=o.l.xy-vec2(0.,1.18);o.alb=vec3(0.);float e=smoothstep(.05,.03,length((vec2(abs(q.x+.02)-.05,q.y-.02))*vec2(1.,1.5)));o.emi=vec3(.012,.014,.03)+vec3(.35,.40,.6)*e*uPb;}' });
    w.prop('crossing', { lib: LIB, uniforms, geo: (k) => { for (const s of [-1, 1]) { k.cyl(0.07, 0.09, 3.2, { p: [s * 4.7, 1.6, 0], c: 0x2a2a30, m: M.satin }, 12); k.rbox(0.9, 0.42, 0.12, 0.05, { p: [s * 4.7, 2.7, 0.08], c: 0x0c0c10, m: M.satin }, 2); for (const x of [-0.22, 0.22]) k.cyl(0.13, 0.13, 0.06, { p: [s * 4.7 + x, 2.7, 0.16], r: [Math.PI / 2, 0, 0], c: x < 0 ? 0xff0000 : 0xfe0000, m: M.glow(1) }, 20); } for (let i = 0; i < 9; i++) k.box(1.02, 0.12, 0.05, { p: [-4.1 + i * 1.02, 1.0, 0], c: i % 2 ? 0xe8e4dc : 0xb01a1a, m: M.satin }); for (const z of [-3.4, -4.9]) k.box(40, 0.08, 0.09, { p: [0, 0.05, z], c: 0x8a8e9a, m: M.metal }); }, frag: 'if(vM.z>.5){float l=step(fract((o.l.x+.0)/9.4+.5+.0),.5);float w_=step(0.,sin(uTime*7.5*(1.-.6*uCalm)))*(fract(o.l.x)>-1.?1.:1.);float left=step(o.l.x-sign(o.l.x)*4.7,0.);float on=left>.5?w_:1.-w_;o.alb=vec3(.1,0.,0.);o.emi=vec3(2.6,.10,.06)*on*1.6;}' });
    w.prop('train', { lib: LIB, uniforms, geo: (k) => { for (let c = 0; c < 6; c++) { k.rbox(15.4, 2.9, 2.4, 0.2, { p: [c * 16, 2.2, 0], c: 0x1a2030, m: M.satin }, 2); for (let i = 0; i < 9; i++) k.plane(1.05, 0.9, { p: [c * 16 - 6.6 + i * 1.65, 2.6, 1.21], m: M.glow(1) }); } }, frag: 'if(vM.z>.5){float id=floor(o.l.x/1.65);float h=h11(id+3.);vec2 q=vec2(fract(o.l.x/1.65)-.5,o.l.y-2.6);float who=smoothstep(.02,-.02,min(length((q-vec2(0.,-.02))*vec2(1.6,1.))-.17,length((q-vec2(0.,-.42))*vec2(1.2,1.))-.26))*step(.6,h);o.alb=vec3(0.);o.emi=vec3(1.5,1.05,.55)*(1.-.9*who)*(.8+.3*h);}' });
    const poster = w.texture(256, 360, (c) => { c.fillStyle = '#e8e2d0'; c.fillRect(0, 0, 256, 360); c.fillStyle = '#a01218'; c.textAlign = 'center'; c.font = `700 52px ${FONT}`; c.fillText('MISSING', 128, 56); c.fillStyle = '#6a5a4a'; c.fillRect(40, 74, 176, 190); c.fillStyle = '#d8a884'; c.beginPath(); c.ellipse(128, 170, 44, 56, 0, 0, 7); c.fill(); c.fillStyle = '#b8b2a8'; c.beginPath(); c.ellipse(128, 128, 48, 22, 0, Math.PI, 0); c.fill(); c.fillStyle = '#3a2c20'; c.fillRect(66, 228, 124, 36); c.fillStyle = '#1a1614'; c.font = `600 34px ${FONT}`; c.fillText('A. HALE', 128, 304); c.font = `500 21px ${FONT}`; c.fillText('HAVE YOU SEEN HIM', 128, 336); });
    w.props({ count: 26, loop: 286, fixed: true, lib: 'uniform sampler2D tPost;uniform float uPb;', uniforms: { tPost: poster, uPb: u.b }, geo: (k) => { k.cyl(0.07, 0.08, 2.6, { p: [0, 1.3, 0], c: 0x3a2c20, m: M.matte }, 8); k.plane(0.95, 1.34, { p: [0, 1.75, 0.09], m: [0, 0.8, 0, 0.02] }); }, place: (i) => ({ s: i * 11, x: i % 2 ? 4.9 : -5.0, y: -0.1, yaw: (i % 2 ? -1 : 1) * 0.28 }), vert: 'p*=step(.01,uPb);', frag: 'o.irid=0.;if(vM.w>.015){vec2 q=vec2(o.l.x/.95,(o.l.y-1.75)/1.34)+.5;o.alb=pow(texture2D(tPost,q).rgb,vec3(2.2))*(.7+.4*vn(o.l.xy*8.));float bz=o.r.z-uCar.z;o.emi=o.alb*vec3(1.,.9,.7)*exp(-max(bz,0.)*.035)*smoothstep(0.,5.,bz)*.9*uPb;}' });
    w.prop('lamppost', { geo: (k) => { k.cyl(0.06, 0.09, 5.4, { p: [0, 2.7, 0], c: 0x16161c, m: M.satin }, 12); k.tube([[0, 5.3, 0], [0.2, 5.8, 0], [0.9, 5.9, 0]], 0.05, { c: 0x16161c, m: M.satin }, 14, 8); k.lathe([[0.02, 5.95], [0.26, 5.76], [0.24, 5.74]], { p: [1.0, 0, 0], c: 0x16161c, m: M.satin }, 22); k.ball(0.11, { p: [1.0, 5.76, 0], c: 0xffc27a, m: M.glow(9) }, 14, 10); } });
  },
});
