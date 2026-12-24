import { M } from '../render/kit';
import { defineFlip } from './types';

export default defineFlip({
  id: 'market',
  name: 'Aisle Infinity',
  tagline: 'everything must go, somewhere',
  twist: 'Your trolley has one bad wheel. It pulls to a side, then changes its mind.',
  order: 11,
  car: 'cart',
  palette: { sunDir: [0.1, 1, -0.3], sun: 0xf2fff8, sunPower: 1.15, ambient: 0.95, fog: 0xcfeee2, fogTint: 0.6, fogFar: 210, hazard: 0xff2a2a, edge: 0x12c26a, accent: 0xffe11a, road: 0xdfe8e2 },
  look: { exposure: 0.66, shadows: 0x6ac8b0, highlights: 0xf6fff2, tint: 0.3, bloom: 0.35, saturation: 1.3, contrast: 1.18, vignette: 0.3, aberration: 1.3, rays: 0 },
  sky: `float y=d.y;vec2 q=d.xz/(abs(y)+.04);vec3 c=mix(vec3(.72,.88,.80),vec3(.36,.46,.44),smoothstep(0.,.5,y));vec2 f=fract(q*vec2(.55,.32))-.5;float t=smoothstep(.02,.0,box2(f,vec2(.40,.09)));c=mix(c,vec3(2.2,2.4,2.2),t*step(0.,y));float g=max(step(.47,abs(f.x)),step(.47,abs(f.y)));c*=1.-.35*g*step(0.,y);return mix(c,vec3(.75,.92,.84),smoothstep(.16,.0,abs(y)));`,
  road: {
    halfWidth: 7.5, edge: 'rail', thickness: 0.1,
    shape: { yaw: 0.6, yawLen: 420, pitch: 0.12, pitchLen: 360, bank: 0.4 },
    surface: `vec2 p=o.r.xz;vec2 t=p/2.5;vec2 id=floor(t),f=fract(t);float ch=mod(id.x+id.y,2.);float gr=smoothstep(.02,.0,min(min(f.x,1.-f.x),min(f.y,1.-f.y)));float h=h21(id);
      o.alb=mix(vec3(.50,.58,.55),vec3(.05,.30,.22),ch)*(.9+.12*h);o.alb*=1.-.3*gr;o.rough=.10+.1*h;
      float ar=smoothstep(.1,.0,abs(abs(p.x)-(fract(p.y/16.)*2.4-.4))-.35)*step(fract(p.y/16.),.35);o.alb=mix(o.alb,vec3(1.,.82,.06),ar);
      // Barcode scanner sweeping the aisle
      float sc=p.y-uCar.z-fract(uTime*.22)*240.+20.;o.emi+=vec3(1.,.03,.05)*exp(-sc*sc*1.6)*2.2;`,
  },
  physics: { grip: 5.5 },
  music: { bpm: 112, root: 53, scale: 'major', pad: 'organ', bass: 'fm', lead: 'reed', arp: 'keys', drums: 'shuffle', density: 0.65, swing: 0.2, tone: 6500, reverb: 0.3, chords: [0, 5, 1, 4] },
  spawn: { weights: { single: 2, pair: 2.5, gate: 2, wall: 2.4, rollers: 2, slalom: 1.5, hurdle: 1.6, motes: 2, pads: 1.4, ramp: 1 } },
  captions: ['Clean-up required in aisle nine billion.', 'Two for the price of regret.', 'Your loyalty card has expired and so have you.'],
  tick(g) {
    const m = g.flip.mem;
    const t = g.flip.t;
    if (t > (m['next'] ?? 2.5)) {
      m['next'] = t + g.flip.dice.range(2.2, 4);
      m['pull'] = g.flip.dice.sign() * g.flip.dice.range(24, 44);
      g.events.push({ type: 'cue', name: 'squeak' });
    }
    if (g.car.grounded) g.flip.force = (m['pull'] ?? 0) * (0.7 + 0.3 * Math.sin(t * 9));
  },
  build(w) {
    const goods = `float hh=h21(id+floor(o.sd.x*91.));float hk=floor(hh*7.);vec3 pc=hk<1.?vec3(.85,.07,.06):hk<2.?vec3(1.,.62,.04):hk<3.?vec3(.05,.35,.80):hk<4.?vec3(.95,.90,.80):hk<5.?vec3(.08,.55,.25):hk<6.?vec3(.95,.30,.55):vec3(.30,.13,.08);`;
    // Shelving, both sides, forever
    w.props({
      count: 64, loop: 512, fixed: true, bendy: true,
      geo: (k) => { k.slab(3, 12, 16, 1, 1, 6, { p: [0, 6, 0], c: 0xffffff, m: M.satin }); for (let i = 0; i <= 5; i++) k.slab(4.4, 0.22, 16, 1, 1, 6, { p: [0, 0.2 + i * 2.35, 0], c: 0xeef4f0, m: [0.3, 0.3, 0.001, 0] }); },
      place: (i) => ({ s: Math.floor(i / 2) * 16, x: i % 2 ? 11.4 : -11.4, y: 0 }),
      frag: `if(vM.z<.0005){vec2 q=vec2(o.r.z,o.l.y);float row=floor((q.y-.3)/2.35);float wd=1.05+.5*h11(row+floor(o.sd.x*50.));vec2 id=vec2(floor(q.x/wd),row);vec2 f=vec2(fract(q.x/wd),fract((q.y-.3)/2.35));${goods}
        float hgt=.45+.45*h21(id+9.);float sh=step(f.y,hgt)*smoothstep(.0,.05,f.x)*smoothstep(1.,.95,f.x);float lab=step(abs(f.y-hgt*.5),hgt*.2)*step(.12,f.x)*step(f.x,.88);vec3 lc=mix(vec3(.98,.95,.86),vec3(1.,.80,.10),step(.5,fract(hh*13.)));
        float can=step(.55,h21(id+4.));float shade=can>.5?.55+.45*sin(f.x*PI):.8+.2*step(.5,f.x);o.alb=mix(vec3(.05,.07,.07),mix(pc,lc,lab)*shade,sh);o.rough=.3;
        float tag=step(f.y,.0)*0.;o.ao=.55+.45*sh;}else{float t=step(.84,fract(o.r.z*.45))*step(.5,abs(o.n.x));o.alb=mix(o.alb,vec3(1.,.85,.05),t);}`,
    });
    // Ceiling tubes
    w.props({
      count: 40, loop: 520, fixed: true,
      geo: (k) => { k.box(8, 0.2, 1.2, { p: [0, 0, 0], c: 0xdfe8e2, m: M.metal }); k.box(7.4, 0.12, 0.6, { p: [0, -0.16, 0], c: 0xf4fff8, m: M.glow(3.4) }); },
      place: (i) => ({ s: i * 13, x: 0, y: 13.5 }),
      frag: 'if(vM.z>1.){float dead=step(.86,h11(floor(o.sd.w*999.)));float fl=mix(1.,step(.5,h11(floor(uTime*13.)+o.sd.x*9.))*.8+.1,dead*(1.-uCalm));o.emi*=fl;}',
    });
    // Aisle signs that do not help
    const sign = w.texture(1024, 512, (c) => {
      const lines = ['9½  REGRETS, TINNED', '10  LEFT SHOES', '11  SOUP (LOUD)', '12  YOUR OLD PHONE', '13  MORE AISLES', '14  TEETH, ASSORTED', '15  WEDNESDAYS', '16  EXIT (FAKE)'];
      c.fillStyle = '#0c7d48';
      c.fillRect(0, 0, 1024, 512);
      c.fillStyle = '#fff';
      c.font = '600 44px Bahnschrift, "DIN Alternate", sans-serif';
      c.textBaseline = 'middle';
      lines.forEach((l, i) => c.fillText(l, (i % 2) * 512 + 26, Math.floor(i / 2) * 128 + 64, 470));
    });
    w.props({
      count: 8, loop: 560, fixed: true, uniforms: { tSign: sign }, lib: 'uniform sampler2D tSign;',
      geo: (k) => { k.box(9, 2.2, 0.2, { c: 0xffffff, m: M.satin }); k.cyl(0.05, 0.05, 3, { p: [-3.6, 2.4, 0], c: 0x99a4a0, m: M.metal }, 6); k.cyl(0.05, 0.05, 3, { p: [3.6, 2.4, 0], c: 0x99a4a0, m: M.metal }, 6); },
      place: (i) => ({ s: i * 70 + 35, x: 0, y: 9.4 }),
      vert: 'p.yz=rot(sin(uTime*1.2+sd.x*6.)*.07)*p.yz;',
      frag: 'if(abs(o.l.y)<1.1&&abs(o.l.x)<4.5&&abs(o.l.z)>.09){float i=floor(o.sd.x*8.);vec2 uv=vec2((o.l.x*sign(o.l.z)+4.5)/9.,(o.l.y+1.1)/2.2);uv=(uv+vec2(mod(i,2.),3.-floor(i/2.)))/vec2(2.,4.);vec3 t=pow(texture2D(tSign,uv).rgb,vec3(2.2));o.alb=t;o.emi=t*.35;}',
    });
    // Escaped groceries
    w.props({
      count: 70, loop: 420,
      geo: (k) => { k.cyl(0.6, 0.6, 1.6, { m: M.gloss }, 20); k.torus(0.6, 0.05, { p: [0, 0.8, 0], r: [Math.PI / 2, 0, 0], c: 0xc8ccd6, m: M.chrome }, 6, 22); k.torus(0.6, 0.05, { p: [0, -0.8, 0], r: [Math.PI / 2, 0, 0], c: 0xc8ccd6, m: M.chrome }, 6, 22); },
      place: (_i, r) => ({ s: r.range(0, 420), x: r.range(-8, 8), y: r.range(5, 12), k: r.range(0.6, 1.5) }),
      vert: 'float t=uTime*(.6+sd.x)+sd.y*20.;p.xy=rot(t)*p.xy;p.yz=rot(t*.7)*p.yz;a.z+=sin(uTime*.7+sd.z*9.)*1.2;',
      frag: 'if(vM.x<.5){vec3 c=pal(o.sd.x*1.9)*.8+.1;float b=step(abs(o.l.y),.42);o.alb=mix(vec3(.95),c,b);o.alb=mix(o.alb,vec3(.98,.9,.3),step(length(vec2(atan(o.l.x,o.l.z)*.6,o.l.y)),.28));}',
    });
    w.skin('block', { geo: (k) => { for (let i = 0; i < 6; i++) { const row = i < 3 ? 0 : i < 5 ? 1 : 2; const x = i < 3 ? i - 1 : i < 5 ? i - 3.5 : 0; k.cyl(0.42, 0.42, 0.85, { p: [x * 0.9, 0.44 + row * 0.86, 0], c: i % 2 ? 0xffffff : 0xff2a2a, m: M.gloss }, 18); k.cyl(0.43, 0.43, 0.3, { p: [x * 0.9, 0.44 + row * 0.86, 0], c: i % 2 ? 0xff2a2a : 0xffffff, m: M.gloss }, 18); } } });
    w.skin('wall', { geo: (k, hw) => { k.rbox(hw - 0.4, 3.6, 1.4, 0.15, { p: [0, 2.1, 0], c: 0xf2f6f4, m: M.satin }); k.box(hw - 0.8, 0.5, 1.5, { p: [0, 4.2, 0], c: 0xff2a2a, m: M.glow(1.2) }); for (let i = 0; i < 4; i++) k.box((hw - 1) / 4.4, 2.8, 0.1, { p: [(i - 1.5) * (hw - 1) / 4, 2, 0.72], c: 0xbfeaff, m: [0.4, 0.05, 0.25, 0.1] }); } });
    w.skin('roller', { geo: (k) => { k.ball(1.55, { p: [0, 1.55, 0], c: 0x2f9a3c, m: M.satin }, 24, 18); }, vert: 'p.y-=1.55;p.yz=rot(-uTime*8.)*p.yz;n.yz=rot(-uTime*8.)*n.yz;p.y+=1.55;', frag: 'vec3 l=o.l-vec3(0.,1.55,0.);float s=atan(l.z,l.x)*5.;o.alb=mix(vec3(.55,.80,.30),vec3(.04,.25,.08),smoothstep(-.2,.2,sin(s+sin(l.y*7.)*.8)));' });
    w.skin('bar', { geo: (k, hw) => { k.box(hw * 2, 0.24, 0.24, { p: [0, 0.8, 0], c: 0xffffff }); for (let x = -hw; x < hw; x += 1) k.box(0.5, 0.26, 0.26, { p: [x + 0.25, 0.8, 0], c: 0xff2a2a, m: M.glow(0.9) }); for (const s of [-1, 0, 1]) k.cone(0.35, 0.8, { p: [s * (hw - 0.6), 0.4, 0], c: 0xff2a2a, m: M.satin }, 14); } });
  },
});
