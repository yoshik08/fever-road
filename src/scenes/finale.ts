import { M } from '../render/kit';
import { defineFlip } from '../flips/types';
import { ease, easeIn, soft, span, type Film, type Frame, type Shot } from './film';
import { HOUSE, street, STOP } from './opening';
import { asleep, pose, ROOM, type RoomState } from './room';
import { frontDoor, ground, hatchback, hatchbackWheels, house } from './things';

/** The same street as on the first night. It is only a street. */
export const OUTSIDE = defineFlip({
  id: 'film-outside', name: '', tagline: '', twist: '', kind: 'scene', order: 903, car: 'dreamer',
  palette: { sunDir: [0.75, 0.42, 0.5], sun: 0xffdcae, sunPower: 1.5, ambient: 1.05, fog: 0xe9cbb2, fogTint: 0.35, fogFar: 170, hazard: 0xffffff, edge: 0xfff2d8, accent: 0xffd98a, road: 0x5a5660 },
  look: { exposure: 0.84, shadows: 0x7a8ac8, highlights: 0xffe9c8, tint: 0.22, bloom: 0.5, contrast: 1.06, saturation: 1.06, vignette: 0.3, grain: 0.5, rays: 0.6, aberration: 0.3 },
  sky: `float y=d.y,a=atan(d.x,-d.z);vec3 c=mix(vec3(.98,.70,.50),vec3(.86,.74,.70),smoothstep(-.02,.14,y));c=mix(c,vec3(.36,.56,.82),smoothstep(.08,.55,y));c=mix(c,vec3(.15,.32,.62),smoothstep(.4,1.,y));
    float s=acos(clamp(dot(d,uSunDir),-1.,1.));c+=vec3(1.5,1.05,.6)*smoothstep(.06,.055,s)+vec3(1.,.6,.3)*exp(-s*3.)*.5;float cl=fbm(vec2(a*2.6+uTime*.006,y*11.));return mix(c,vec3(1.2,.98,.88),smoothstep(.52,.8,cl)*smoothstep(.02,.12,y)*smoothstep(.8,.2,y)*.8);`,
  road: {
    halfWidth: 4.2, edge: 'soft', thickness: 0.15, shape: { yaw: 0, yawLen: 600, pitch: 0, pitchLen: 400, bank: 0 },
    surface: 'vec2 p=o.r.xz;float g=vn(p*vec2(14.,14.))*.6+vn(p*vec2(47.,41.))*.4;float pud=smoothstep(.60,.70,fbm(p*vec2(.34,.11)+3.));o.alb=uRoadCol*(.75+.6*g)*(1.-.35*pud);o.rough=mix(.75,.05,pud);float ln=smoothstep(.07,.045,abs(p.x))*step(.42,fract(p.y/6.));float ed=smoothstep(.07,.045,abs(abs(p.x)-3.7));o.alb=mix(o.alb,vec3(.86,.85,.80),max(ln,ed)*(.7+.3*g));o.edge=0.;',
  },
  music: { bpm: 60, root: 53, scale: 'major', pad: 'pad', bass: 'sub', lead: 'keys', drums: 'none' },
  build(w) {
    w.terrain({
      width: 220, columns: 70, step: 2.6, rows: 100, sink: -0.12,
      height: 'float a=abs(p.x);return -.1+.3*vn(p*.6)*smoothstep(5.,9.,a)+smoothstep(26.,120.,a)*14.*fbm(p*.02);',
      surface: 'vec2 p=o.r.xz;float g=vn(p*vec2(9.,7.))*.5+vn(p*vec2(23.,19.))*.5;o.alb=mix(vec3(.16,.30,.09),vec3(.34,.46,.16),g)*(.7+.5*vn(p*1.7));float fl=step(.988,h21(floor(p*3.)));o.alb=mix(o.alb,vec3(.95,.93,.85),fl);o.rough=.9;o.n=normalize(o.n+(vec3(vn(p*17.),0.,vn(p*17.+5.))-.5)*.7);',
    });
    w.props({
      count: 120, loop: 300, geo: (k) => { for (let i = 0; i < 7; i++) k.ball(0.62, { p: [Math.cos(i * 2.4) * 0.5, 0.5 + (i % 3) * 0.32, Math.sin(i * 2.4) * 0.95], s: [0.9, 0.8, 1.1], c: 0x4f7a34, m: M.matte }, 10, 7); },
      place: (i) => ({ s: Math.floor(i / 2) * 5, x: (i % 2 ? 1 : -1) * 6.3, y: -0.1, k: 1 }),
      vert: `float gap=step(a.y,0.)*step(abs(a.x-${(STOP + 3).toFixed(1)}),13.);p*=1.-gap;p+=n*(vn(position*3.+sd.x*9.)-.5)*.5;p.y*=.8+.5*sd.y;`, frag: 'o.alb*=.6+.8*vn(o.l*9.);',
    });
    w.props({
      count: 110, loop: 320, geo: (k) => { k.cyl(0.12, 0.24, 3, { p: [0, 1.5, 0], c: 0x6a4a34, m: M.matte }, 7); for (const [x, y, z, r] of [[0, 4.4, 0, 1.9], [1.1, 3.7, 0.4, 1.3], [-1.1, 3.9, -0.3, 1.4], [0.2, 5.7, 0.2, 1.3]] as const) k.ball(r, { p: [x, y, z], c: 0x6f9a44, m: M.matte }, 12, 9); },
      place: (_i, r) => ({ s: r.range(0, 320), x: r.sign() * r.range(16, 80), y: -0.4, k: r.range(0.8, 1.8), yaw: r.range(0, 6) }),
      vert: `float gap=step(a.y,-6.)*step(-40.,a.y)*step(abs(a.x-${(STOP + 3).toFixed(1)}),15.);p*=1.-gap;p.x+=sin(uTime*1.1+sd.x*9.)*p.y*p.y*.002;p+=n*(vn(position*1.4+sd.x*9.)-.5)*.6*step(2.6,p.y);`, frag: 'o.alb=mix(o.alb,o.alb*vec3(1.25,1.05,.6),o.sd.x*step(2.5,o.l.y))*(.65+.6*vn(o.l*3.));',
    });
    w.prop('car', { geo: hatchback, frag: 'if(vM.z>.5)o.emi*=.04;' });
    w.prop('wheels', { geo: hatchbackWheels });
    w.prop('house', { geo: house, frag: 'if(vM.y>.8){o.alb*=1.25;o.alb*=.82+.25*vn(o.l*vec3(7.,11.,7.));}' });
    w.prop('door', { geo: frontDoor });
    w.prop('window', { geo: (k) => k.plane(1.84, 1.44, { p: [-1.8, 1.65, 0.02], m: M.glow(1) }), frag: 'vec2 q=o.l.xy-vec2(-1.8,1.65);float cu=smoothstep(.52,.80,abs(q.x)+.04*sin(q.y*11.+q.x*9.));vec3 c=mix(vec3(1.5,.98,.52),vec3(.75,.26,.12)*(.75+.25*sin(q.x*70.)),cu);o.alb=vec3(0.);o.emi=c*.75;o.rough=.1;' });
    w.prop('path', { geo: (k) => ground(k, 9, 1.5, 0x9a948a), frag: 'vec2 g=vec2(o.l.x/.9,o.l.z/.75);vec2 f=fract(g);float e=min(min(f.x,1.-f.x)*.9,min(f.y,1.-f.y)*.75);o.alb=mix(vec3(.18,.28,.10),vec3(.52,.49,.45)*(.7+.5*h21(floor(g))),smoothstep(.02,.05,e))*(.8+.35*vn(o.l.xz*9.));o.rough=.85;' });
    w.prop('gate', { geo: (k) => { for (const z of [-0.95, 0.95]) k.box(0.16, 1.3, 0.16, { p: [0, 0.65, z], c: 0xe8e0d0, m: M.matte }); for (let i = -14; i <= 14; i++) if (Math.abs(i) > 3) k.box(0.05, 0.9, 0.09, { p: [0, 0.45, i * 0.32], c: 0xf4efe4, m: M.matte }); for (const y of [0.28, 0.72]) for (const s of [-1, 1]) k.box(0.04, 0.07, 3.5, { p: [0, y, s * 2.78], c: 0xf4efe4, m: M.matte }); } });
    w.weather({ count: 130, size: 0.03, box: [26, 12, 26], vel: [0.35, 0.12, 0.2], color: 0xfff0c8, power: 0.9 });
  },
});

/** When the camera leaves the room. */
const OUT = 29.5;

function roomShot(f: Shot, t: number): void {
  const go = (a: Frame, b: Frame, t0: number, t1: number): void => f.move(a, b, ease(span(t, t0, t1)));
  const s: RoomState = {
    ...asleep(5), lull: 0, hurt: 0, fever: 0.08, dawn: 0.9, turn: 0.35 + 0.45 * soft(t, 13.6, 14.6), wheel: 1 - soft(t, 6.0, 8.2),
    lids: 1.02 - 0.86 * soft(t, 2.6, 4.2) + 0.7 * Math.max(0, 1 - Math.abs(t - 4.7) * 6), mouth: t > 15.2 && t < 16.4 ? 0.2 + 0.4 * Math.abs(Math.sin(t * 8)) : 0.05,
    doze: 1 - soft(t, 22.6, 23.6), care: soft(t, 22.8, 23.8), lean: soft(t, 24.4, 26.2) * 0.4, talk: (t > 18.4 && t < 18.9) || (t > 20.4 && t < 22.0) ? 1 : 0, smile: soft(t, 16.5, 20) * 0.6 + soft(t, 23.4, 25) * 0.4,
  };
  pose(f.w, t, s, [], f.calm);
  if (t < 5.6) go([[0.72, 1.26, -0.06], [1.08, 0.92, -0.72], 27], [[0.8, 1.18, -0.14], [1.08, 0.93, -0.72], 24], 0, 5.6);
  else if (t < 9.4) go([[0.12, 1.44, 0.26], [0.66, 1.1, -0.72], 30], [[0.2, 1.28, 0.16], [0.52, 0.96, -0.72], 27], 5.6, 9.4);
  else if (t < 14.0) go([[0.62, 1.14, -0.16], [1.54, 1.14, 0.26], 42], [[0.76, 1.16, -0.21], [1.54, 1.18, 0.25], 37], 9.4, 14.0);
  else if (t < 17.6) go([[0.8, 1.34, -0.02], [1.1, 0.92, -0.72], 27], [[0.86, 1.28, -0.08], [1.1, 0.92, -0.72], 25], 14.0, 17.6);
  else if (t < 23.8) go([[0.78, 1.16, -0.28], [1.53, 1.18, 0.24], 37], [[0.84, 1.17, -0.26], [1.53, 1.19, 0.24], 35], 17.6, 23.8);
  else go([[0.2, 1.3, 1.7], [1.18, 0.98, -0.4], 38], [[-0.3, 1.44, 2.6], [0.9, 1.0, -0.5], 40], 23.8, OUT);
  f.white = 1 - soft(t, 0.2, 3.0);
}

function outShot(f: Shot, t: number): void {
  const w = f.w;
  const u = t - OUT;
  f.s = STOP;
  f.x = -2.5;
  street(w, STOP, 0.35);
  w.place('car', -2.5, 0, 0, 0.69);
  w.place('wheels', -2.5, 0, 0, 0.69);
  for (let i = 0; i < 12; i++) w.shadow(i, 0, 0, 0, 0);
  w.lamp(0, [HOUSE[0] + 1.2, 1.8, HOUSE[1] + 1.8], 0xffc080, 0.7, 6);
  // From the glass, back over the gate and his badly parked car, and up
  const z = HOUSE[1] + 1.8;
  if (u < 5.5) f.move([[HOUSE[0] + 1.7, 1.66, z], [HOUSE[0], 1.65, z], 42], [[-3.4, 2.5, 2.2], [HOUSE[0], 2.3, HOUSE[1]], 42], ease(span(u, 0, 5.5)));
  else f.move([[-3.4, 2.5, 2.2], [HOUSE[0], 2.3, HOUSE[1]], 42], [[9, 15, 17], [-12, 6, -16], 46], ease(span(u, 5.5, 13.5)));
  f.hand = 0.8;
  f.dark = easeIn(span(u, 12.2, 14));
}

/** Six in the morning, a year and five nights late. */
export const FINALE: Film = {
  id: 'finale', seconds: OUT + 14, sets: [ROOM, OUTSIDE], fromWhite: true,
  splices: [{ at: 0, set: 0 }, { at: OUT, set: 1, how: 'bleed', secs: 1.4 }],
  lines: [
    { at: 15.2, hold: 1.9, text: 'Am I late?', who: 'robin' },
    { at: 18.4, hold: 1.3, text: 'No.', who: 'wren' },
    { at: 20.4, hold: 2.8, text: 'You got here on the first night.', who: 'wren' },
  ],
  cues: [[0, 'amb:dawn:0.7'], [1.2, 'birds'], [3.0, 'breath'], [6.0, 'rustle'], [10.6, 'page'], [11, 'birds'], [21.8, 'themeend'], [OUT + 0.4, 'birds'], [OUT + 12, 'amb:dawn:0']],
  play(f, t) {
    if (t < OUT) roomShot(f, t);
    else outShot(f, t);
  },
};
