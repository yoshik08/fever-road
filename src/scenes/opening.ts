import * as THREE from 'three';
import { M } from '../render/kit';
import { lull, strings, type Lull, type Strings } from '../render/lull';
import { defineFlip } from '../flips/types';
import type { World } from '../render/world';
import { drive, expression, person, ROBIN, walk, WREN, type Actor } from './cast';
import { ease, easeIn, easeOut, keys, soft, span, wob, type Film, type Shot } from './film';
import { bed, cockpit, frontDoor, ground, hatchback, hatchbackWheels, house, steeringWheel, WHEEL_V } from './things';

// ------------------------------------------------------------------ the road to her house

export interface Night {
  robin: Actor;
  wren: Actor;
  lull: Lull;
  spin: THREE.IUniform<number>;
  steer: THREE.IUniform<number>;
  phone: THREE.IUniform<number>;
}
export const nights = new WeakMap<World, Night>();

/** Where the car stops, in metres of road. */
export const STOP = 420;
/** The house, relative to the parked car: x, z, and how it is turned. */
export const HOUSE: readonly [number, number, number] = [-12.5, -3, Math.PI / 2];
/** Door in the world, once the car has stopped. */
const DOOR: readonly [number, number] = [HOUSE[0], HOUSE[1] - 1.6];

const beams = `float bz=p.y-uCar.z-1.6;float bx=p.x-uCar.x;float bs=max(bz,0.);float lob=exp(-pow((bx-.5+bs*.012)/(.55+bs*.13),2.))+exp(-pow((bx+.5-bs*.012)/(.55+bs*.13),2.));float hl=lob*smoothstep(0.,2.5,bz)*exp(-bs*.040)*uMem.w;`;

export const NIGHT = defineFlip({
  id: 'film-night', name: '', tagline: '', twist: '', kind: 'scene', order: 900, car: 'dreamer',
  palette: { sunDir: [-0.5, 0.7, 0.35], sun: 0x9ab4d0, sunPower: 0.5, ambient: 1.1, fog: 0x0a1119, fogTint: 0.7, fogFar: 74, hazard: 0xffffff, edge: 0xdfe6f0, accent: 0x9ab8ff, road: 0x101218 },
  look: { exposure: 0.98, shadows: 0x3f6a86, highlights: 0xffe2b8, tint: 0.3, bloom: 0.8, contrast: 1.14, saturation: 0.9, vignette: 0.6, grain: 0.9, rays: 0, aberration: 0.7 },
  sky: `float y=d.y;vec3 c=mix(vec3(.030,.040,.052),vec3(.006,.009,.015),smoothstep(-.02,.6,y));float cl=fbm(vec3(d.xz/(abs(y)+.25)*1.3+uTime*.03,1.));c*=.6+1.2*cl;
    c+=vec3(.07,.09,.115)*smoothstep(.55,.9,cl)*smoothstep(0.,.3,y);c+=vec3(.55,.65,1.)*uMem.x*(.25+1.6*pow(cl,3.))*smoothstep(-.1,.3,y);return c;`,
  road: {
    halfWidth: 4.2, edge: 'soft', thickness: 0.15,
    shape: { yaw: 0, yawLen: 600, pitch: 0, pitchLen: 400, bank: 0 },
    surface: `vec2 p=o.r.xz;float g=vn(p*vec2(14.,14.))*.6+vn(p*vec2(47.,41.))*.4;float pud=smoothstep(.50,.66,fbm(p*vec2(.34,.11)+3.));
      o.alb=uRoadCol*(.7+.8*g)*(1.-.4*pud);o.rough=mix(.30+.2*g,.035,pud);float rip=0.;for(int i=0;i<3;i++){vec2 q=p*1.7+float(i)*3.7;vec2 id=floor(q);vec2 f=fract(q)-.5;float t=fract(uTime*1.7+h21(id+float(i))*7.);float r=length(f-(h22(id)-.5)*.5);rip+=sin((r-t*.45)*70.)*smoothstep(.10,.0,abs(r-t*.45))*(1.-t);}
      o.n=normalize(vec3((g-.5)*.22*(1.-pud)+rip*.10,1.,(vn(p*33.)-.5)*.22*(1.-pud)+rip*.10));
      float ln=smoothstep(.07,.045,abs(p.x))*step(.42,fract(p.y/6.));float ed=smoothstep(.07,.045,abs(abs(p.x)-3.7));float mk=max(ln,ed)*(.65+.35*g);o.alb=mix(o.alb,vec3(.62,.63,.60),mk);
      ${beams}o.emi+=(o.alb*9.+vec3(.030))*vec3(1.,.86,.60)*hl*(1.+rip*.8)*(.6+.8*g);o.emi+=vec3(1.,.82,.55)*hl*pow(pud,2.)*.20*(1.+4.*rip);
      // Cat's eyes answer the headlights
      vec2 ce=vec2(p.x,mod(p.y+1.5,6.)-3.);o.emi+=vec3(1.4,1.5,1.2)*smoothstep(.07,.03,length(ce*vec2(1.,1.6)))*exp(-max(bz,0.)*.018)*step(0.,bz)*uMem.w*1.6;o.edge=0.;`,
  },
  music: { bpm: 60, root: 41, scale: 'major', pad: 'pad', bass: 'sub', lead: 'keys', drums: 'none' },
  build(w) {
    const spin = { value: 0 };
    const steer = { value: 0 };
    const phone = { value: 0 };
    w.terrain({
      width: 150, columns: 60, step: 2.2, rows: 90, sink: -0.12,
      height: 'float a=abs(p.x);return -.1+.35*vn(p*.6)*smoothstep(5.,9.,a)+smoothstep(26.,90.,a)*9.*fbm(p*.03);',
      surface: `vec2 p=o.r.xz;float g=vn(p*vec2(9.,7.))*.5+vn(p*vec2(23.,19.))*.5;o.alb=mix(vec3(.030,.046,.026),vec3(.055,.075,.035),g)*(.6+.8*vn(p*1.7));o.rough=.75;o.n=normalize(o.n+(vec3(vn(p*17.),0.,vn(p*17.+5.))-.5)*.8);${beams}o.emi+=o.alb*vec3(1.,.86,.6)*hl*9.;`,
    });
    // Hedges, pines and poles: shapes more than things
    const lit = `vec2 p=o.r.xz;${beams}o.emi+=o.alb*vec3(1.,.9,.7)*exp(-pow(o.r.y/2.6,2.))*exp(-max(bz,0.)*.03)*smoothstep(0.,6.,bz)*smoothstep(13.,3.,abs(bx))*uMem.w*4.5;`;
    w.props({
      count: 120, loop: 300, geo: (k) => { for (let i = 0; i < 7; i++) k.ball(0.62, { p: [Math.cos(i * 2.4) * 0.5, 0.5 + (i % 3) * 0.32, Math.sin(i * 2.4) * 0.95], s: [0.9, 0.8, 1.1], c: 0x1c2a1a, m: M.matte }, 10, 7); },
      place: (i) => ({ s: Math.floor(i / 2) * 5, x: (i % 2 ? 1 : -1) * 6.3, y: -0.1, k: 1 }),
      vert: `float gap=step(a.y,0.)*step(abs(a.x-${(STOP + 3).toFixed(1)}),13.);p*=1.-gap;p+=n*(vn(position*3.+sd.x*9.)-.5)*.5;p.y*=.8+.5*sd.y;`, frag: `o.alb*=.5+1.*vn(o.l*9.);${lit}`,
    });
    w.props({
      count: 150, loop: 320, geo: (k) => { k.cyl(0.09, 0.2, 3, { p: [0, 1.5, 0], c: 0x1a1210, m: M.matte }, 7); for (let i = 0; i < 6; i++) k.cone(2.1 - i * 0.3, 2.5, { p: [0, 3 + i * 1.35, 0], c: 0x10190f, m: M.matte }, 11, 2); },
      place: (_i, r) => ({ s: r.range(0, 320), x: r.sign() * r.range(15, 60), y: -0.4, k: r.range(0.8, 1.7), yaw: r.range(0, 6) }),
      vert: `float gap=step(a.y,-6.)*step(-40.,a.y)*step(abs(a.x-${(STOP + 3).toFixed(1)}),15.);p*=1.-gap;p.x+=sin(uTime*1.3+sd.x*9.)*p.y*p.y*.004;p.xz*=1.+.35*(vn(vec3(position*2.))-.5);`, frag: `o.alb*=.6+.8*vn(o.l*3.);${lit}`,
    });
    w.props({ count: 12, loop: 336, fixed: true, geo: (k) => { k.cyl(0.09, 0.13, 7, { p: [0, 3.5, 0], c: 0x1f1812, m: M.matte }, 8); k.box(1.7, 0.1, 0.1, { p: [0, 6.5, 0], c: 0x1f1812, m: M.matte }); }, place: (i) => ({ s: i * 28, x: 7.6, y: -0.2, yaw: 0.1 }), frag: lit });
    w.weather({ count: 2600, size: 0.011, box: [17, 11, 22], vel: [-2.2, -15, 0], color: 0xaebfe0, power: 0.55, stretch: 3.4 });

    // Glare around the lamps and light in the rain
    w.prop('beams', {
      blend: 'add', double: true,
      geo: (k) => { for (const s of [-1, 1]) k.cyl(1.7, 0.1, 13, { p: [s * 0.5, 0.42, -8.4], r: [-Math.PI / 2 + 0.035, 0, 0] }, 26, 8, true); },
      frag: 'float nv=abs(dot(normalize(o.n),o.v));float q=sat((-o.l.z-1.9)/13.);float st=vn(vec2(o.l.x*9.+o.l.y*3.,o.l.y*2.+uTime*13.))*.7+.5;o.alb=vec3(0.);o.rough=1.;o.metal=0.;o.emi=vec3(1.,.88,.66)*pow(nv,1.6)*pow(1.-q,2.2)*.22*st*uMem.w;o.fog=.3;',
    });
    w.prop('car', { geo: hatchback, frag: 'float wd=smoothstep(.70,.86,vn(o.l*vec3(26.,19.,26.)+vec3(0.,uTime*.6,0.)));o.rough=mix(o.rough,.04,wd*.8);o.n=normalize(o.n+(vec3(vn(o.l*60.),vn(o.l*60.+5.),vn(o.l*60.+9.))-.5)*.5*wd);if(vM.z>3.)o.emi*=.12+.88*uMem.w;' });
    w.prop('wheels', { geo: hatchbackWheels, vert: WHEEL_V, lib: 'uniform float uSpin;uniform float uSteer;', uniforms: { uSpin: spin, uSteer: steer } });
    w.prop('cockpit', { geo: cockpit, frag: 'o.alb*=.85+.3*vn(o.l*40.);' });
    w.prop('wheel', { geo: steeringWheel });
    const screen = w.texture(256, 512, (c) => {
      c.fillStyle = '#05060a';
      c.fillRect(0, 0, 256, 512);
      c.textAlign = 'center';
      c.fillStyle = '#9aa4b8';
      c.font = '500 22px Bahnschrift, "DIN Alternate", sans-serif';
      c.fillText('VOICEMAIL', 128, 92);
      c.fillStyle = '#ffffff';
      c.font = '600 58px Bahnschrift, "DIN Alternate", sans-serif';
      c.fillText('Wren', 128, 164);
      c.fillStyle = '#9aa4b8';
      c.font = '500 22px Bahnschrift, "DIN Alternate", sans-serif';
      c.fillText('1 year ago', 128, 204);
      c.fillStyle = '#ffb35c';
      for (let i = 0; i < 24; i++) {
        const h = 10 + 46 * Math.abs(Math.sin(i * 1.7) * Math.cos(i * 0.61));
        c.fillRect(28 + i * 8.6, 290 - h / 2, 4, h);
      }
      c.strokeStyle = '#ffffff';
      c.lineWidth = 5;
      c.beginPath();
      c.arc(128, 400, 38, 0, 7);
      c.stroke();
      c.fillRect(114, 384, 9, 32);
      c.fillRect(133, 384, 9, 32);
    });
    w.prop('phone', {
      geo: (k) => { k.rbox(0.078, 0.156, 0.009, 0.01, { c: 0x08090c, m: M.gloss }, 4); k.plane(0.07, 0.142, { p: [0, 0, 0.0052], m: M.glow(1) }); },
      lib: 'uniform sampler2D tScreen;uniform float uOn;', uniforms: { tScreen: screen, uOn: phone },
      frag: 'if(vM.z>.5){vec2 q=vec2(o.l.x/.07,o.l.y/.142)+.5;vec3 t=pow(texture2D(tScreen,q).rgb,vec3(2.2));float bar=step(.40,q.y)*step(q.y,.47);t*=mix(1.,.35+.9*step(q.x,fract(uTime*.12)),bar);o.alb=vec3(0.);o.emi=t*uOn*1.7;}',
    });
    // Rain on the windscreen, with the arcs the wipers clear
    w.prop('glass', {
      blend: 'alpha', order: 30, geo: (k) => k.at([0, 1.13, -0.585], [0, 0, 0], 1, (q) => q.add(new THREE.PlaneGeometry(1.26, 0.74, 1, 1).rotateX(0.92), {})),
      frag: `vec2 q=o.l.xy*vec2(1.,1.)-vec2(0.,1.13);float wp=0.;
        for(int i=-1;i<=1;i+=2){vec2 b=q-vec2(float(i)*.32+.05,-.26);float a=atan(b.x,b.y);float sw=sin(uTime*3.4)*.95;float r=length(b);float fresh=sat(1.-(sw-a*sign(cos(uTime*3.4)))*.55*sign(cos(uTime*3.4)));wp=max(wp,step(r,.50)*step(abs(a),.98)*fresh);}
        float w=0.;vec2 off=vec2(0.);for(int i=0;i<3;i++){float sc=22.+float(i)*17.;vec2 g=q*sc+vec2(0.,uTime*(.25+.2*float(i)));vec2 id=floor(g);vec2 f=fract(g)-.5;vec2 h=h22(id+float(i)*7.);float r=length((f-(h-.5)*.55)*vec2(1.,.72));float R=.13+.20*h.x;float dr=smoothstep(R,R*.55,r)*step(.42,h21(id+3.));w=max(w,dr);off+=(f-(h-.5)*.55)*dr;}
        float tr=smoothstep(.10,.0,abs(fract(q.x*13.+.3*sin(q.y*9.))-.5))*smoothstep(.35,.7,vn(vec2(floor(q.x*13.)*3.,q.y*4.+uTime*1.3)));w=max(w,tr*.6);w*=1.-.93*wp;
        o.alb=vec3(0.);o.metal=0.;o.rough=.04;o.n=normalize(vec3(off.x*4.,.55-off.y*4.,-.8));if(dot(o.n,o.v)<0.)o.n=-o.n;o.emi=vec3(.10,.13,.20)*w*(.25+sat(off.y*4.));o.alpha=w*.34+.02;`,
    });
    w.prop('wipers', {
      geo: (k) => { for (const s of [-1, 1]) k.box(0.009, 0.5, 0.012, { p: [s * 0.32 + 0.05, 0.25, 0], c: 0x050608, m: M.satin }); },
      vert: 'float s=sign(p.x-.05);vec2 b=vec2(p.x-(s*.32+.05),p.y);b=rot(-sin(uTime*3.4)*.95)*b;p=vec3(s*.32+.05+b.x,b.y,p.z);p.yz=rot(.92)*p.yz;n.yz=rot(.92)*n.yz;p+=vec3(0.,.905,-.875);',
    });

    // Her house, on the left
    w.prop('house', { geo: house, frag: 'float wet=smoothstep(.45,.7,fbm(vec2(o.l.x*1.3+o.l.z,o.l.y*.35)*2.));if(vM.y>.8){o.alb*=.72+.4*vn(o.l*vec3(7.,11.,7.));o.alb*=1.-.35*wet;o.rough=mix(.85,.35,wet);}' });
    w.prop('door', { geo: frontDoor });
    w.prop('window', {
      geo: (k) => k.plane(1.84, 1.44, { p: [-1.8, 1.65, 0.02], m: M.glow(1) }),
      frag: 'vec2 q=o.l.xy-vec2(-1.8,1.65);float cu=smoothstep(.52,.80,abs(q.x)+.04*sin(q.y*11.+q.x*9.));float fold=.75+.25*sin(q.x*70.);vec3 c=mix(vec3(2.3,1.30,.46),vec3(1.05,.32,.12)*fold,cu);c*=.72+.35*smoothstep(-.7,.6,q.y);float lamp=length((q-vec2(.30,-.16))*vec2(1.,1.25));c+=vec3(2.6,1.8,.8)*smoothstep(.16,.10,lamp)*(1.-cu);c=mix(c,vec3(.25,.10,.05),smoothstep(.03,.0,abs(q.y+.42))*(1.-cu)*.7);o.alb=vec3(0.);o.emi=c;o.fog=.5;',
    });
    w.prop('glow', { blend: 'add', double: true, geo: (k) => k.plane(9, 9, { p: [-1.8, 1.65, 0.4] }), frag: 'float r=length(o.l.xy-vec2(-1.8,1.65));o.alb=vec3(0.);o.metal=0.;o.rough=1.;o.emi=vec3(1.,.55,.2)*exp(-r*1.25)*.20;o.fog=.2;' });
    w.prop('path', {
      geo: (k) => { ground(k, 9, 1.5, 0x5b5852); }, frag: 'vec2 p=o.w.xz;vec2 g=vec2(o.l.x/.9,o.l.z/.75);vec2 id=floor(g);vec2 f=fract(g);float e=min(min(f.x,1.-f.x)*.9,min(f.y,1.-f.y)*.75);float j=smoothstep(.02,.05,e);float n=vn(o.l.xz*9.);float pud=smoothstep(.48,.62,fbm(o.l.xz*1.1+4.));o.alb=mix(vec3(.02,.03,.018),vec3(.20,.19,.18)*(.6+.6*h21(id)),j)*(.7+.5*n)*(1.-.4*pud);o.rough=mix(.55,.04,pud*j);float rip=0.;for(int i=0;i<3;i++){vec2 q=o.l.xz*3.7+float(i)*3.7;vec2 ii=floor(q);vec2 ff=fract(q)-.5;float t=fract(uTime*1.7+h21(ii+float(i))*7.);float r=length(ff-(h22(ii)-.5)*.5);rip+=sin((r-t*.45)*70.)*smoothstep(.10,.0,abs(r-t*.45))*(1.-t);}o.n=normalize(vec3((n-.5)*.3*(1.-pud)+rip*.12,1.,(vn(o.l.xz*11.)-.5)*.3*(1.-pud)+rip*.12));',
    });
    w.prop('gate', { geo: (k) => { for (const z of [-0.95, 0.95]) k.box(0.16, 1.3, 0.16, { p: [0, 0.65, z], c: 0x6a6258, m: M.matte }); for (let i = -14; i <= 14; i++) if (Math.abs(i) > 3) k.box(0.05, 0.9, 0.09, { p: [0, 0.45, i * 0.32], c: 0x8a8274, m: M.matte }); for (const y of [0.28, 0.72]) for (const s of [-1, 1]) k.box(0.04, 0.07, 3.5, { p: [0, y, s * 2.78], c: 0x8a8274, m: M.matte }); } });
    w.prop('keys', { geo: (k) => { k.torus(0.016, 0.002, { c: 0xd8dce6, m: M.chrome }, 6, 20); for (const [a, l] of [[-0.3, 0.05], [0.35, 0.045]] as const) k.at([0, -0.016, 0], [0, 0, a], 1, (q) => { q.cyl(0.011, 0.011, 0.003, { p: [0, -0.012, 0], r: [Math.PI / 2, 0, 0], c: 0xd8b45a, m: M.gold }, 14); q.box(0.006, l, 0.0025, { p: [0, -0.02 - l / 2, 0], c: 0xd8b45a, m: M.gold }); }); } });
    // Splash and what looks up out of the puddle
    w.prop('puddle', {
      blend: 'add', double: true, order: 24, geo: (k) => { ground(k, 3.2, 3.2, 0xffffff); },
      frag: 'vec2 q=o.l.xz;float r=length(q);float t=uMem.y;float rg=0.;for(int i=0;i<4;i++){float k=t*2.6-float(i)*.22;rg+=smoothstep(.05,.0,abs(r-k*.75))*step(0.,k)*exp(-k*1.2);}vec3 c=mix(vec3(.26,.18,1.),vec3(.6,.85,1.),rg);o.alb=vec3(0.);o.metal=0.;o.rough=1.;o.emi=c*(rg*1.6+uMem.z*exp(-r*2.4)*.55*(.7+.3*sin(r*26.-uTime*7.)));o.fog=0.;',
    });
    nights.set(w, { robin: person(w, 'robin', ROBIN), wren: person(w, 'wren', WREN), lull: lull(w), spin, steer, phone });
  },
});

/** Puts house, door, path and gate where they belong for a car that is `left` metres short of its stop. */
export function street(w: World, s: number, open: number): void {
  const z = HOUSE[1] - (STOP - s);
  w.place('house', HOUSE[0], -0.05, z, HOUSE[2]);
  w.place('window', HOUSE[0], -0.05, z, HOUSE[2]);
  w.place('glow', HOUSE[0], -0.05, z, HOUSE[2]);
  // Hinge on the left of the doorway, opening inwards
  w.place('door', HOUSE[0] - 0.02, 0.09, z - 1.11, HOUSE[2] + open * 1.75);
  w.place('path', HOUSE[0] + 5.1, 0.012, z - 1.6);
  w.place('gate', -5.4, -0.05, z - 1.6);
}

const SPEED = 17;
/** Distance driven at film time t, braking into the stop. */
const SKID = 21.6;
const HALT = 24.4;
const roadAt = (t: number): number => {
  const v = SPEED;
  const u = Math.min(t, HALT);
  const cruise = STOP - (HALT - SKID) * v * 0.5 - v * SKID;
  if (u < SKID) return cruise + v * u;
  const k = u - SKID;
  const T = HALT - SKID;
  return cruise + v * SKID + v * (k - (k * k) / (2 * T));
};
const speedAt = (t: number): number => (t < SKID ? SPEED : t < HALT ? SPEED * (1 - (t - SKID) / (HALT - SKID)) : 0);

const v = new THREE.Vector3();
const u = new THREE.Vector3();

function nightShot(f: Shot, t: number): void {
  const w = f.w;
  const n = nights.get(w) as Night;
  const s = roadAt(t);
  const vel = speedAt(t);
  f.s = s;
  f.speed = vel;
  const lane = -1.9;
  const skid = soft(t, SKID, SKID + 0.7) * (1 - 0.32 * soft(t, HALT - 1, HALT + 0.2));
  const yaw = skid * 1.02 + (t > SKID ? wob(t * 3, 4) * 0.05 * (vel / SPEED) : 0);
  const x = lane - 0.6 * soft(t, SKID, HALT);
  const bump = vel > 0 ? Math.sin(t * 23) * 0.004 + Math.sin(t * 41) * 0.003 : 0;
  f.x = x;
  street(w, s, soft(t, 28.2, 29.6));

  const inside = t >= 6.4 && t < 17.2;
  const pov = t >= 17.2 && t < SKID;
  for (const k of ['car', 'wheels']) w.show(k, !inside && !pov);
  w.show('beams', !inside && !pov);
  for (const k of ['cockpit', 'wheel', 'phone', 'glass', 'wipers']) w.show(k, inside);
  for (const k of ['house', 'door', 'window', 'glow', 'path', 'gate']) w.show(k, t > SKID - 0.4);
  w.show('keys', t > 29.4);
  w.show('puddle', t > 30.6);
  w.show('robin', inside || t > 24.9);
  w.show('wren', t > 28.2);

  w.place('car', x, bump, 0, yaw, 0, skid * 0.05 * (vel / SPEED));
  w.place('wheels', x, 0, 0, yaw);
  w.place('beams', x, bump, 0, yaw);
  n.spin.value = s / 0.29;
  n.steer.value = -skid * 0.5;
  w.mem.w = 1;
  // Lightning, twice
  const bolt = (at: number): number => (t > at && t < at + 0.7 ? Math.exp(-(t - at) * 7) + 0.6 * Math.exp(-Math.abs(t - at - 0.22) * 22) : 0);
  w.mem.x = (bolt(3.4) + bolt(20.35) * 1.4 + bolt(25.2) * 0.6) * (f.calm ? 0.25 : 1);
  w.mem.y = Math.max(0, t - 32.1);
  w.mem.z = soft(t, 31, 32.6);

  const L = n.lull;
  L.show(t > 18.4 && t < SKID + 0.5);
  const robin = n.robin;
  const P = robin.puppet;
  P.rest();
  robin.wet.value = 0;
  for (let i = 0; i < 12; i++) w.shadow(i, 0, 0, 0, 0);
  for (let i = 0; i < 5; i++) w.lamp(i, [0, 0, 0], 0, 0, 0);

  if (inside) {
    // ---------------------------------------------------------------- in the car
    const X = x + 0.36;
    f.speed = 0;
    const tired = keys(t, [[6.4, 0.1], [9.4, 0.25], [12.4, 0.35], [14, 0.75], [14.35, 0.2], [15.6, 0.7], [16.8, 1]]);
    const wheelTurn = Math.sin(t * 0.9) * 0.05 + tired * 0.08 * Math.sin(t * 0.6);
    drive(robin, wheelTurn, tired * 0.75);
    const blink = Math.max(0, 1 - Math.abs(t - 8.1) * 9, 1 - Math.abs(t - 10.6) * 8);
    const lids = keys(t, [[6.4, 0.18], [12.4, 0.32], [13.7, 0.95], [14.2, 1], [14.4, 0.12], [15.2, 0.35], [16.2, 0.85], [16.8, 1.05]]);
    expression(robin, Math.max(lids, blink), t > 11.2 && t < 12 ? 0.35 : 0.06, -0.4);
    robin.face.set(t < 9 ? -0.35 : wob(t, 2) * 0.1, t < 9 ? -0.25 : 0, 0.75, 0.9);
    P.turn('head', tired * 0.3 + (t > 7 && t < 8.6 ? 0.06 : 0), t > 6.9 && t < 9 ? 0.5 * soft(t, 6.9, 7.3) * (1 - soft(t, 8.6, 9)) : 0, tired * 0.18);
    P.stand(X, -0.485 + bump, 0.2, Math.PI, 0, 0, 1).pose();
    w.place('cockpit', x, bump, 0);
    w.place('glass', x, bump, 0);
    w.place('wipers', x, bump, 0);
    w.place('wheel', X, 0.9 + bump, -0.33, 0, -0.42, -wheelTurn * 1.5);
    const buzz = t > 6.6 && t < 7.5 ? Math.sin(t * 190) * 0.0012 * (Math.sin(t * 14) > -0.2 ? 1 : 0) : 0;
    w.place('phone', x - 0.03 + buzz, 0.9 + bump, -0.505 + buzz, 0.12, -0.32);
    n.phone.value = 1 - soft(t, 12, 12.6) * 0.8;
    w.lamp(0, [x + 0.36, 0.95 + bump, -0.5], 0x66ffcc, 0.05, 1.6);
    w.lamp(1, [x - 0.03, 0.95 + bump, -0.42], 0xffb870, 0.055 * n.phone.value, 1.5);
    // Street lamps far apart: one light slides through the car every few seconds
    const pass = ((t * 0.31) % 1) * 2 - 1;
    w.lamp(2, [x - 1.5, 2.2, -pass * 6], 0xffa860, 2.6 * Math.exp(-pass * pass * 7), 7);
    w.lamp(3, [x + 0.4, 1.5, -3.2], 0x86a8ff, 1.6 + w.mem.x * 14, 8);
    w.lamp(4, [x + 1.6, 1.45, 0.9], 0x5a78d8, 1.1, 5);
    if (t < 9) {
      // The phone, and past it his face turning towards it
      f.move([[x - 0.21, 1.02, -0.2], [x + 0.02, 0.965, -0.5], 34], [[x - 0.26, 1.06, -0.16], [x + 0.06, 0.98, -0.48], 34], soft(t, 6.4, 9));
      f.hand = 1.6;
    } else if (t < 12.4) f.move([[x - 0.36, 1.08, -0.42], [X - 0.02, 1.15, 0.12], 33], [[x - 0.3, 1.12, -0.4], [X - 0.01, 1.16, 0.12], 30], span(t, 9, 12.4)), (f.hand = 1.8);
    else {
      f.move([[X - 0.1, 1.2, -1.34], [X, 1.14, 0.1], 24], [[X - 0.03, 1.18, -1.2], [X, 1.15, 0.1], 20], span(t, 12.4, 17));
      f.hand = 1.4;
      f.lids = t > 16.2 ? easeIn(span(t, 16.5, 17.05)) * 1 : 0;
    }
    f.dark = 1 - soft(t, 6.4, 6.5);
    return;
  }
  if (t < 6.4) {
    // ---------------------------------------------------------------- somewhere, raining
    const S0 = roadAt(3.05);
    f.move([[0.9, 0.42, -(S0 - s)], [x - 0.1, 0.62, 0], 30], [[1.5, 0.5, -(S0 - s)], [x, 0.65, 0], 34], soft(t, 0, 6.4));
    f.dark = 1 - soft(t, 0.4, 1.8) + soft(t, 6.1, 6.4);
    f.shake = Math.exp(-Math.abs(t - 3.1) * 3.4) * 0.7;
    w.lamp(0, [x, 0.6, -2.4], 0xffe6bc, 0.9, 6);
    w.lamp(1, [x, 0.7, 2.4], 0xff2a22, 0.6, 5);
    return;
  }
  if (pov) {
    // ---------------------------------------------------------------- what he sees
    f.move([[x + 0.36, 1.12, 0.1], [x + 0.5, 0.95, -22], 52], [[x + 0.36, 1.1, 0.1], [x + 0.9, 0.95, -22], 62], easeIn(span(t, 17.2, 21.4)));
    f.hand = 2.4;
    f.warp = soft(t, 17.4, 21) * 1.4;
    f.fever = 0.7;
    const shut = (at: number, len: number): number => {
      const k = (t - at) / len;
      return k > 0 && k < 1 ? Math.min(1, Math.sin(k * Math.PI) * 1.35) : 0;
    };
    f.lids = Math.max(1 - easeOut(span(t, 17.25, 17.8)), shut(18.1, 0.55), shut(19.15, 0.5), shut(20.1, 0.42));
    // It stands in the road, and every time he blinks there is less road.
    const near = t < 18.38 ? 300 : t < 19.4 ? 60 : t < 20.31 ? 22 : 9.5 - easeIn(span(t, 20.7, 21.6)) * 7.2;
    const wide = t > 20.31 ? soft(t, 20.55, 20.8) : 0;
    L.open = wide;
    L.glow = 0.4 + wide * 1.5;
    L.mouth = 0;
    L.hurt = 0;
    L.flow.set(wob(t, 1) * 0.6, 0.5, -0.2);
    L.look.set(0, -0.2);
    L.place(-0.6, 2.2 + wob(t, 3) * 0.12, -near, 1.5, 0, 0.06, wob(t, 5) * 0.08);
    for (const side of [0, 1] as const) L.hand(side, -0.6 + (side ? 1.75 : -1.75), 0.9 + wob(t, side + 6) * 0.1, -near + 0.5, 1.1, [-0.3, side ? -0.4 : 0.4, side ? 0.35 : -0.35], 0.3, 0.9);
    w.lamp(0, [x, 0.8, -1.4], 0xffe6bc, 1.6 + near * 0.12, 60, { dir: [0.03, 0.06, -1], angle: 0.7 });
    w.lamp(1, [-2.6, 1.2, -near + 1.8], 0x5a4cff, 5 * wide, 12);
    w.lamp(4, [1.6, 3.6, -near - 1.2], 0x7a90ff, 5 * wide, 12);
    f.shake = wide * 0.35;
    f.punch = Math.max(0, 1 - Math.abs(t - 20.62) * 5) * 0.6;
    f.white = t > 21.45 ? soft(t, 21.45, 21.6) * 0.16 : 0;
    return;
  }

  // ---------------------------------------------------------------- outside her house
  w.lamp(0, [HOUSE[0] + 0.7, 1.9, HOUSE[1] + 1.8 - (STOP - s)], 0xffa85a, 2.4, 13, undefined, 0.5);
  const doorway = soft(t, 28.2, 29.6);
  w.lamp(1, [DOOR[0] - 0.5, 1.75, DOOR[1] - (STOP - s)], 0xffb468, 5.5 * doorway, 12, { dir: [1, -0.34, 0], angle: 0.75 }, 0.4);
  w.lamp(2, [x - Math.sin(yaw) * 2.3, 0.62, -Math.cos(yaw) * 2.3], 0xffe6bc, 4.2, 26, { dir: [-Math.sin(yaw), 0.02, -Math.cos(yaw)], angle: 0.5 });
  w.lamp(3, [x + Math.sin(yaw) * 2.2, 0.7, Math.cos(yaw) * 2.2], 0xff2a22, 0.8, 5);
  w.lamp(4, [3, 8, 6], 0x8fb0d8, 22 + w.mem.x * 90, 40);
  if (t < 25.1) {
    const k = span(t, SKID, 25.1);
    f.move([[x + 5.4, 0.34, -7.8], [x, 0.7, -0.4], 40, 0.06], [[x + 4.2, 1.0, 5.4], [x - 5.5, 1.35, -2.4], 38, 0], ease(k));
    f.shake = Math.max(0, 0.75 - k * 1.1);
    f.white = 0.16 * (1 - soft(t, SKID, SKID + 0.2));
    f.blur = 0.5 * (vel / SPEED);
    if (vel > 3 && f.dt > 0) w.fx.burst(3, x + 0.9, 0.05, s + 0.6, { color: 0x9fb4d8, speed: 1.6, life: 0.32, size: 0.022, along: vel * 0.3, up: 1.6, power: 0.3, spread: 0.7 });
    return;
  }
  // He gets out and very nearly makes it.
  robin.wet.value = 0.85;
  const from: readonly [number, number] = [-3.7, 0.4];
  const to: readonly [number, number] = [DOOR[0] + 2.15, DOOR[1]];
  const go = ease(span(t, 24.9, 30.0)) * 0.72 + span(t, 24.9, 30.0) * 0.28;
  const px = from[0] + (to[0] - from[0]) * go;
  const pz = from[1] + (to[1] - from[1]) * Math.min(1, go * 2.2);
  const heading = go < 0.45 ? Math.atan2(to[0] - from[0], (to[1] - from[1]) * 2.2) : -Math.PI / 2;
  const turn = soft(go, 0.4, 0.52);
  const face = Math.atan2(to[0] - from[0], (to[1] - from[1]) * 2.2) * (1 - turn) + (-Math.PI / 2) * turn;
  void heading;
  const steps = go * 9.4;
  const stop = soft(t, 29.6, 30.1);
  walk(robin, steps, 0.1 * (1 - stop), 1);
  if (stop > 0) {
    for (const [j, a] of [['legL', 0], ['legR', 0], ['shinL', 0.12], ['shinR', 0.12]] as const) P.turn(j, a * stop);
    P.move('hips', 0, -0.02, 0);
  }
  // The keys come up as if they explained everything
  const lift = soft(t, 29.7, 30.4);
  const fall = easeIn(span(t, 30.75, 32.12));
  const knees = soft(t, 30.7, 31.25);
  P.turn('armR', -1.15 * lift * (1 - fall * 0.6), 0, -0.1 - 0.4 * fall).turn('foreR', -0.75 * lift - 0.35 * (1 - lift)).turn('handR', 0.3 * lift);
  P.turn('fingR', 0, 0, -1.1 + soft(t, 30.55, 30.75) * 0.95);
  P.turn('fingL', 0, 0, 0.35);
  if (knees > 0) {
    P.turn('legL', -0.55 * knees + 0.5 * fall).turn('legR', -0.35 * knees + 0.42 * fall).turn('shinL', 1.35 * knees - 0.5 * fall).turn('shinR', 1.2 * knees - 0.4 * fall);
    P.move('hips', 0, -0.36 * knees, 0.02);
    P.turn('armL', -1.0 * fall, 0, 0.5 * fall).turn('foreL', -0.5 - 0.5 * fall);
    P.turn('spine', 0.25 + 0.3 * fall).turn('head', 0.3 + 0.25 * fall - 0.5 * soft(t, 31.2, 31.6), 0, 0.2);
  }
  expression(robin, keys(t, [[29, 0.45], [30.2, 0.35], [31, 0.9], [31.4, 1]]), t > 30 && t < 30.8 ? 0.4 : 0.1, -0.5);
  robin.face.set(0, 0.2, 0.95, 1);
  const pitch = 1.32 * easeIn(span(t, 30.95, 32.12));
  P.stand(px, 0.02 + 0.0 * fall, pz, face, pitch, 0, 1).pose();
  const palm = P.at('handR', -0.004, -0.09, 0.02, v);
  const drop = span(t, 30.62, 31.1);
  if (drop <= 0) w.place('keys', palm.x, palm.y - 0.02, palm.z, 0.6, 0, wob(t * 4, 2) * 0.3);
  else w.place('keys', palm.x * (1 - 0) + 0, 0, 0);
  if (drop > 0) {
    const y0 = 1.28;
    w.place('keys', to[0] - 0.42, Math.max(0.02, y0 - y0 * drop * drop), pz + 0.2 - 0.05 * drop, 0.6 + drop * 9, drop * 7, drop * 5);
  }
  w.place('puddle', to[0] - 0.95, 0.03, to[1]);

  // Wren in the doorway
  const W = n.wren.puppet;
  W.rest();
  const come = soft(t, 28.7, 29.7);
  const rush = soft(t, 30.9, 32.2);
  walk(n.wren, t * 1.8 * (rush > 0 && rush < 1 ? 1 : 0.0), 0.05, 0);
  W.turn('armL', -0.5 * rush - 0.15, 0, 0.12).turn('armR', -0.6 * rush - 0.2, 0, -0.12).turn('foreL', -0.9).turn('foreR', -1.1);
  expression(n.wren, 0, t > 29.9 && t < 30.4 ? 0.6 : 0.15 + rush * 0.5, 1);
  W.stand(DOOR[0] - 1.5 + come * 0.95 + rush * 1.0, 0.12, DOOR[1] - 0.05, Math.PI / 2, 0, 0, 0.97).pose();

  // People and door cast shadows into the light
  const sh = P.at('chest', 0, 0, 0, u);
  w.shadow(0, sh.x, sh.y, sh.z, 0.24);
  const hp = P.at('hips', 0, 0, 0, u);
  w.shadow(1, hp.x, hp.y, hp.z, 0.2);
  const hd = P.at('head', 0, 0.18, 0, u);
  w.shadow(2, hd.x, hd.y, hd.z, 0.19);
  for (const [i, j] of [[3, 'shinL'], [4, 'shinR']] as const) {
    const q = P.at(j, 0, 0, 0, u);
    w.shadow(i, q.x, q.y, q.z, 0.09);
  }
  const wc = W.at('chest', 0, 0, 0, u);
  w.shadow(5, wc.x, wc.y, wc.z, 0.22);
  const wh = W.at('hips', 0, -0.2, 0, u);
  w.shadow(6, wh.x, wh.y, wh.z, 0.2);
  w.shadow(7, wh.x, wh.y - 0.45, wh.z, 0.15);
  const wd = W.at('head', 0, 0.18, 0, u);
  w.shadow(8, wd.x, wd.y, wd.z, 0.19);

  if (t < 28.0) f.move([[to[0] + 0.7, 0.34, to[1] + 0.95], [px, 1.0, pz], 34, -0.04], [[to[0] - 0.1, 0.42, to[1] + 0.7], [px, 1.08, pz], 38, 0.02], ease(span(t, 25.1, 28.0))), (f.hand = 1.8);
  else if (t < 30.1) f.move([[px + 2.5, 1.28, pz + 1.0], [DOOR[0], 1.3, DOOR[1]], 36], [[px + 1.75, 1.36, pz + 0.72], [DOOR[0], 1.32, DOOR[1]], 32], span(t, 28.0, 30.1));
  else if (t < 31.0) f.move([[to[0] - 1.35, 1.28, to[1] + 0.78], [to[0] - 0.05, 1.42, to[1] - 0.05], 30], [[to[0] - 1.25, 1.2, to[1] + 0.72], [to[0] - 0.05, 1.36, to[1]], 28], span(t, 30.1, 31.0)), (f.hand = 1.6);
  else {
    // From under the water, more or less
    f.move([[to[0] - 1.05, 0.12, to[1] + 0.62], [to[0] - 0.25, 1.0, to[1]], 58, 0.25], [[to[0] - 1.0, 0.08, to[1] + 0.28], [to[0] - 0.6, 0.5, to[1] - 0.02], 66, 0.5], easeIn(span(t, 31.0, 32.2)));
    f.warp = soft(t, 31.6, 32.2) * 2;
  }
  f.dark = Math.max(0, 1 - Math.abs(t - 25.1) * 9) * 0;
  f.shake = Math.max(0, 1 - Math.abs(t - 32.15) * 5) * 0.9;
}

// ------------------------------------------------------------------ underneath

interface Deep {
  robin: Actor;
  lull: Lull;
  strings: Strings;
}
const deeps = new WeakMap<World, Deep>();

export const DEEP = defineFlip({
  id: 'film-deep', name: '', tagline: '', twist: '', kind: 'scene', order: 901, car: 'dreamer',
  palette: { sunDir: [0.1, 1, 0.15], sun: 0x9fb4ff, sunPower: 0.45, ambient: 1.1, fog: 0x04030f, fogTint: 0.7, fogFar: 60, hazard: 0xffffff, edge: 0xffffff, accent: 0x7a6cff, road: 0x05040a },
  look: { exposure: 1, shadows: 0x4a48b0, highlights: 0xffeedd, tint: 0.25, bloom: 0.85, contrast: 1.12, saturation: 0.98, vignette: 0.62, grain: 0.8, rays: 0, aberration: 0.8 },
  sky: `float up=d.y;vec3 c=mix(vec3(.0015,.0012,.007),vec3(.012,.010,.050),smoothstep(-.5,1.,up));float r=acos(clamp(up,-1.,1.));float a=atan(d.x,d.z);
    // The surface, going away
    float R=mix(.62,.05,sat(uMem.x));float w=r+(.035*sin(a*5.+uTime*2.)+.03*sin(a*13.-uTime*3.1)+.02*sin(a*29.+uTime*4.))*R;c+=vec3(.55,.62,1.)*smoothstep(R,R*.55,w)*1.2+vec3(.25,.30,.85)*exp(-max(w-R,0.)*6.)*.22;
    float sw=fbm(vec2(a*1.6+r*3.-uTime*.25,r*4.+uTime*.5));c+=vec3(.10,.07,.42)*pow(sw,3.)*smoothstep(3.1,.3,r)*.55;float ray=pow(vn(vec2(a*9.,uTime*.3)),2.5);c+=vec3(.22,.28,.9)*ray*smoothstep(1.9,.1,r)*.16;return c;`,
  road: { halfWidth: 2, edge: 'soft', none: true, shape: { yaw: 0, yawLen: 600, pitch: 0, pitchLen: 400, bank: 0 }, surface: '' },
  music: { bpm: 60, root: 36, scale: 'phrygian', pad: 'choir', bass: 'sub', lead: 'glass', drums: 'none' },
  build(w) {
    // Everything she ever told him, falling the other way
    w.prop('windows', {
      double: true,
      geo: (k) => {
        for (let i = 0; i < 44; i++) {
          const m = { m: M.glow(1), c: new THREE.Color(i / 64, 0, 0).getHex() };
          void m;
          k.plane(1.5, 1.9, { p: [i * 10, 0, 0], m: M.glow(1) });
          for (const x of [-0.8, 0, 0.8]) k.box(0.09, 2.0, 0.1, { p: [i * 10 + x, 0, 0.02], c: 0x3a2010, m: M.satin });
          for (const y of [-1, 0, 1]) k.box(1.7, 0.09, 0.1, { p: [i * 10, y, 0.02], c: 0x3a2010, m: M.satin });
        }
      },
      vert: 'float id=floor(p.x/10.+.5);vec3 q=vec3(p.x-id*10.,p.yz);float h=h11(id+.3),h2=h11(id*3.1+7.),h3=h11(id*7.7+2.);q.xy=rot((h-.5)*1.6+sin(uTime*.6+id)*.25)*q.xy;float ya=h2*TAU+uTime*(h-.5)*.8;q.xz=rot(ya)*q.xz;n.xy=rot((h-.5)*1.6)*n.xy;n.xz=rot(ya)*n.xz;float a=id*2.39996;float R=5.+h3*15.;p=q*(.55+.7*h)+vec3(cos(a)*R,mod(h2*70.+uMem.y*(6.+5.*h),70.)-38.,sin(a)*R);u=vec4(id,h,0.,0.);',
      frag: 'if(vM.z>.5){vec2 q=vec2(o.l.x-floor(o.l.x/10.+.5)*10.,o.l.y);float cu=smoothstep(.42,.7,abs(q.x)+.05*sin(q.y*8.));vec3 c=mix(vec3(2.2,1.25,.42),vec3(1.2,.36,.14),cu);float k=mod(o.u.x,4.);float sh=0.;if(k<1.)sh=smoothstep(.02,.0,min(length((q-vec2(.2,-.1)))-.2,length((q-vec2(.25,-.75))*vec2(1.,.8))-.38));else if(k<2.)sh=smoothstep(.02,.0,max(abs(q.x+.1)-.42,abs(q.y+.62)-.10))+smoothstep(.02,.0,length((q-vec2(-.1,-.42))*vec2(1.3,1.))-.2);else if(k<3.)sh=smoothstep(.03,.0,abs(q.y+.3-.3*sin(q.x*4.))-.05);o.alb=vec3(0.);o.emi=c*(1.-.85*sat(sh))*(.55+.45*sin(uTime*1.3+o.u.x*9.)*.3)*uMem.z;}o.fog=.8;',
    });
    w.weather({ count: 520, size: 0.05, box: [22, 26, 22], vel: [0, 9, 0], color: 0x9fb0ff, power: 1.3, stretch: 2.4 });
    w.weather({ count: 90, size: 0.12, box: [16, 18, 16], vel: [0.3, 4, 0.2], color: 0xffc070, power: 1.1 });
    w.prop('bed', { geo: bed, frag: 'o.alb*=.75+.4*vn(o.l*vec3(3.,30.,3.));o.emi+=vec3(.2,.16,1.)*pow(1.-max(dot(o.n,o.v),0.),3.)*.5;' });
    deeps.set(w, { robin: person(w, 'robin', ROBIN), lull: lull(w), strings: strings(w) });
  },
});

/** Seconds of the deep part, counted from the splash. */
const DOWN = 32.2;

/** Limp, arms and legs left behind by the fall. */
function sink(a: Actor, t: number, tidy: number): void {
  const p = a.puppet;
  const w1 = wob(t * 0.9, 1);
  const w2 = wob(t * 0.8, 2);
  const f = 1 - tidy;
  p.turn('armL', -1.35 * f - 1.18 * tidy + w1 * 0.16 * f, 0, 0.75 * f + 0.28 * tidy).turn('armR', -1.2 * f - 1.18 * tidy + w2 * 0.16 * f, 0, -0.85 * f - 0.28 * tidy);
  p.turn('foreL', -0.35 * f - 0.75 * tidy + w2 * 0.15 * f).turn('foreR', -0.5 * f - 0.75 * tidy + w1 * 0.15 * f);
  p.turn('handL', -0.3 * f + 0.25 * tidy).turn('handR', -0.4 * f + 0.25 * tidy).turn('fingL', 0, 0, 0.35 + tidy * 0.85).turn('fingR', 0, 0, -0.35 - tidy * 0.85);
  p.turn('legL', -0.75 * f - 0.05 * tidy + w2 * 0.1 * f, 0, 0.1).turn('legR', -0.55 * f - 0.05 * tidy + w1 * 0.1 * f, 0, -0.12).turn('shinL', 0.6 * f + 0.05 * tidy).turn('shinR', 0.85 * f + 0.05 * tidy);
  p.turn('spine', -0.22 * f).turn('chest', -0.16 * f).turn('neck', -0.3 * f).turn('head', -0.35 * f + 0.05 * tidy, w1 * 0.1, w2 * 0.1);
}

function deepShot(f: Shot, T: number): void {
  const t = T - DOWN;
  const w = f.w;
  const n = deeps.get(w) as Deep;
  const L = n.lull;
  const P = n.robin.puppet;
  w.mem.x = easeOut(t / 5);
  w.mem.y = t;
  w.mem.z = 1 - soft(t, 6.6, 9.6) * 0.92;
  const tidy = soft(t, 8.2, 10.4);
  P.rest();
  sink(n.robin, T, tidy);
  // On his back, turning slowly, then laid straight
  const y = -0.4 + wob(T * 0.5, 4) * 0.12;
  P.stand(0, y, 1.0 - tidy * 0.5, Math.PI + 0.35 * (1 - tidy) + t * 0.05 * (1 - tidy), -1.38 - 0.18 * tidy, 0.12 * (1 - tidy), 1);
  const lids = keys(t, [[0, 0.6], [2.2, 0.35], [3.9, 0.3], [4.4, 0.02], [6.2, 0.05], [7.4, 0.3], [9.0, 0.5], [9.55, 1.05]]);
  expression(n.robin, lids, t > 4.3 && t < 8.6 ? 0.45 : 0.12, t > 4.2 && t < 9 ? 1 : -0.3);
  n.robin.face.set(0, t > 4 ? 0.3 : 0, 0.9, 0.5);
  n.robin.wet.value = 0.7 * (1 - soft(t, 0, 6));
  P.pose();
  for (let i = 0; i < 12; i++) w.shadow(i, 0, 0, 0, 0);
  for (let i = 0; i < 5; i++) w.lamp(i, [0, 0, 0], 0, 0, 0);
  w.lamp(0, [0.5, 7, 0], 0x9fb4ff, 9 * (1 - 0.55 * w.mem.x), 26);
  w.lamp(1, [3.5, -1, 3], 0xff9a4a, 1.5 * w.mem.z, 9);

  // The face behind him
  const wake = soft(t, 4.0, 4.5);
  const near = soft(t, 3.2, 7.5);
  const rush = 0.12 * easeIn(span(t, 11.9, 12.5));
  const top = soft(t, 9.4, 11);
  L.show(t > 2.6);
  L.solid = soft(t, 2.8, 4.6);
  L.open = wake;
  L.glow = 0.5 + wake * 1.0 + rush * 1.2;
  L.mouth = 0;
  L.flow.set(wob(T, 1) * 0.5, 0.6 - rush, -0.5 + rush * 2);
  L.look.set(wob(T * 0.7, 6) * 0.2, -0.35 * (1 - rush));
  const lx = 0.2 * (1 - top);
  const ly = -0.5 + top * 3.5 - rush * 1.0;
  const lz = -10.5 + near * 3.6 + top * 0.6 + rush * 9.6;
  L.place(lx, ly, lz, 3.1 + rush * 0.5, 0, 0.08 + top * 0.42 - rush * 0.45, wob(T * 0.6, 8) * 0.05);
  // Hands: one finger to where lips would be, then both on the strings
  const shh = soft(t, 4.9, 5.6) * (1 - soft(t, 6.8, 7.4));
  const hold = soft(t, 7.2, 8.0);
  const pluck = (at: number): number => Math.max(0, 1 - Math.abs(t - at) * 6);
  const tug = pluck(7.62) + pluck(8.3) + pluck(8.95) + pluck(9.55);
  const hx = (side: number): number => side * (3.7 - hold * 1.9) * (1 - 0.0);
  L.hand(0, hx(-1) + shh * 3.45, ly - 2.4 + shh * 0.65 + hold * 1.6 + tug * 0.12, lz + 1.6 + shh * 0.7 + hold * 2.4 * (1 - rush), 1.55, [-0.1 + hold * 1.0, 0.25 - shh * 0.25, shh * 0.03 - 0.4 * (1 - shh) * (1 - hold) + hold * 0.35], shh * 0.0 + hold * 0.55, 0.6 * (1 - shh));
  L.hand(1, hx(1), ly - 2.4 + hold * 1.6 + wob(T, 9) * 0.1 - tug * 0.1, lz + 1.6 + hold * 2.4 * (1 - rush), 1.55, [-0.1 + hold * 1.0, -0.25, 0.4 * (1 - hold) - hold * 0.35], 0.3 + hold * 0.3, 0.8);
  if (shh > 0.01) for (const j of ['b1', 'c1', 'd1'] as const) L.hands[0].turn(j, 1.35 * shh).pose();
  w.lamp(2, [lx, ly + 0.3, lz + 3.2], 0x6a5cff, (7 * wake + 14 * rush) * L.solid, 16);
  w.lamp(3, [-2.5, 1.5, 1.6], 0x4a6cff, 1.6, 8);

  // Four strings, four knots: hands, ears, mouth, eyes
  const S = n.strings;
  for (let i = 0; i < 8; i++) S.off(i);
  const tie = (i: number, at: number, side: 0 | 1, finger: string, joint: string, off: readonly [number, number, number]): void => {
    const k = span(t, at - 0.16, at);
    if (k <= 0) return;
    const a = L.hands[side].at(finger, 0, 0.2, 0, new THREE.Vector3());
    const b = P.at(joint, off[0], off[1], off[2], new THREE.Vector3());
    const e = a.clone().lerp(b, easeIn(k));
    const ring = Math.exp(-Math.max(0, t - at) * 5);
    S.set(i, a, e, (1 - k) * 0.3, ring * 0.05 * (f.calm ? 0.3 : 1), (0.7 + ring * 2.4) * (1 - rush));
  };
  tie(0, 7.6, 0, 'a3', 'handL', [0, -0.03, 0.03]);
  tie(1, 7.7, 1, 'a3', 'handR', [0, -0.03, 0.03]);
  tie(2, 8.3, 0, 'b3', 'head', [0.17, 0.17, 0]);
  tie(3, 8.38, 1, 'b3', 'head', [-0.17, 0.17, 0]);
  tie(4, 8.95, 0, 'c3', 'mouth', [0, 0, 0.01]);
  tie(5, 9.55, 0, 'd3', 'lidL', [0, 0.02, 0.03]);
  tie(6, 9.6, 1, 'd3', 'lidR', [0, 0.02, 0.03]);

  // The bed comes up out of the dark and catches him
  const up = easeOut(span(t, 9.9, 11.2));
  w.show('bed', t > 9.8);
  w.place('bed', 0, -1.13 - (1 - up) * 5 + wob(T * 0.5, 4) * 0.12 * up, 1.4, Math.PI, 0, (1 - up) * 0.5, 1);

  // ---------------------------------------------------------------- camera
  const head = P.at('head', 0, 0.17, 0, v);
  if (t < 3.0) f.move([[1.7, -2.9, 1.9], [0, -0.3, 0.5], 58, 0.5], [[1.0, -4.6, 1.0], [0, -0.2, 0.3], 60, 1.0], easeOut(span(t, 0, 3.0)));
  else if (t < 7.2) f.move([[2.5, 0.45, 5.0], [0.1, -0.35, 0], 46, -0.05], [[1.4, 0.25, 4.7], [0.1, -0.35, -2], 42, 0.02], ease(span(t, 3.0, 7.2)));
  else if (t < 8.05) {
    const h = P.at('handL', 0, -0.05, 0, u);
    f.move([[h.x + 0.5, h.y + 0.12, h.z + 0.42], [h.x, h.y, h.z], 34], [[h.x + 0.44, h.y + 0.1, h.z + 0.38], [h.x, h.y + 0.02, h.z], 30], span(t, 7.2, 8.05));
  } else if (t < 8.7) f.move([[head.x + 0.95, head.y + 0.3, head.z + 0.42], [head.x + 0.05, head.y, head.z], 30, 0.5], [[head.x + 0.88, head.y + 0.28, head.z + 0.36], [head.x + 0.05, head.y, head.z], 28, 0.55], span(t, 8.05, 8.7));
  else if (t < 9.3) f.move([[head.x - 0.4, head.y + 0.56, head.z - 0.5], [head.x, head.y + 0.05, head.z - 0.03], 27, -0.12], [[head.x - 0.34, head.y + 0.52, head.z - 0.46], [head.x, head.y + 0.05, head.z - 0.03], 25, -0.16], span(t, 8.7, 9.3));
  else if (t < 10.0) f.move([[head.x + 0.06, head.y + 0.86, head.z - 0.24], [head.x, head.y + 0.04, head.z - 0.005], 26, 0.05], [[head.x + 0.03, head.y + 0.74, head.z - 0.2], [head.x, head.y + 0.04, head.z], 24, 0.02], span(t, 9.3, 10.0));
  else f.move([[2.1, 3.0, 5.2], [0, 0.4, -0.2], 54, 0.05], [[0.1, 2.5, 5.1], [0, 0.95, -1.4], 64, 0], ease(span(t, 10.0, 12.6)));
  f.shake = Math.max(tug * 0.5, rush * 3, Math.max(0, 1 - Math.abs(t - 11.0) * 4) * 0.5);
  f.punch = Math.max(tug * 0.3, Math.max(0, 1 - Math.abs(t - 4.3) * 4) * 0.5);
  f.warp = 0.5 + rush * 1.5;
  f.fever = 0.4;
  f.speed = 0;
  f.dark = t > 9.75 && t < 10.05 ? 1 - Math.abs(t - 9.9) / 0.15 : 0;
}

export const OPENING: Film = {
  id: 'opening',
  seconds: DOWN + 12.35,
  sets: [NIGHT, DEEP],
  splices: [{ at: 0, set: 0 }, { at: DOWN, set: 1, how: 'collapse', secs: 1.2 }],
  out: { how: 'mask', secs: 1.6 },
  lines: [
    { at: 1.4, hold: 3.6, text: 'Five nights ago' },
    { at: 7.3, hold: 1.9, text: 'It\'s me. It has been a year.', who: 'wren' },
    { at: 9.4, hold: 2.8, text: 'I still lay you a place at the table, you know.', who: 'wren' },
    { at: 13.0, hold: 3.0, text: 'You had a temperature. You drove anyway.' },
    { at: 29.9, hold: 1.0, text: 'Robin?', who: 'wren' },
    { at: 33.2, hold: 2.2, text: 'So near.' },
    { at: 37.4, hold: 1.9, text: 'There you are.', who: 'lull' },
    { at: 41.9, hold: 2.6, text: 'Stay. It is so much easier down here.', who: 'lull' },
  ],
  cues: [
    [0, 'amb:rain:0.9'], [0.2, 'amb:drone:0.35'], [0.6, 'car:0.6'], [2.6, 'pass'], [3.5, 'thunder'], [6.4, 'amb:rain:0.35'], [6.4, 'car:0.4'], [6.65, 'buzz'], [9.2, 'theme:0'], [16.9, 'hush'],
    [17.2, 'amb:rain:0.6'], [17.3, 'pulse:4'], [18.4, 'sting:0'], [19.4, 'sting:1'], [20.35, 'thunder'], [20.6, 'sting:2'], [21.5, 'car:0'], [21.55, 'skid'], [24.4, 'amb:rain:0.75'], [24.5, 'tick'], [24.8, 'cardoor'],
    [28.2, 'dooropen'], [31.05, 'keysdrop'], [32.15, 'splash'], [32.2, 'amb:rain:0'], [32.2, 'amb:deep:0.8'], [36.2, 'sting:1'], [37.1, 'shh'],
    [39.8, 'string:0'], [40.5, 'string:1'], [41.15, 'string:2'], [41.75, 'string:3'], [42.9, 'bedrise'], [44.0, 'rush'],
  ],
  play(f, t) {
    if (t < DOWN) nightShot(f, t);
    else deepShot(f, t);
  },
};
