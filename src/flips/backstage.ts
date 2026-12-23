import { M } from '../render/kit';
import { defineFlip } from './types';

export default defineFlip({
  id: 'backstage',
  name: 'You Were Not Meant To See This',
  tagline: 'placeholder tagline, replace before waking',
  twist: 'The dream before anyone decorated it. Obstacles are only as solid as their labels.',
  kind: 'secret',
  order: 201,
  duration: [22, 26],
  car: 'suitcase',
  palette: { sunDir: [0.4, 0.8, -0.5], sun: 0xffffff, sunPower: 1.3, ambient: 0.9, fog: 0x2a4aa8, fogTint: 0.5, fogFar: 330, hazard: 0xffd21a, edge: 0xffffff, accent: 0xff5ac8, road: 0x4a5468 },
  look: { exposure: 0.86, shadows: 0x3a5ad0, highlights: 0xffffff, tint: 0.2, bloom: 0.3, saturation: 1.05, rays: 0 },
  sky: `float y=d.y,a=atan(d.x,-d.z);vec3 c=mix(vec3(.10,.22,.56),vec3(.04,.10,.34),smoothstep(-.1,.8,y));vec2 q=vec2(a*9.549,y*10.);vec2 g=abs(fract(q)-.5);vec2 g2=abs(fract(q*4.)-.5);c+=vec3(.55,.70,1.)*(smoothstep(.485,.5,max(g.x,g.y))*.40+smoothstep(.47,.5,max(g2.x,g2.y))*.10);
    vec2 s=vec2(a+.45,y-.44);float r=length(s);c+=vec3(.9)*(smoothstep(.005,.0,abs(r-.17))+smoothstep(.004,.0,min(abs(s.x),abs(s.y)))*step(r,.22))*.9;
    // The sky is a sheet; the sheet has a corner, and it is coming loose
    float pe=a*.8+y-1.05-.05*sin(uTime);if(pe>0.&&y>0.){c=mix(vec3(.62,.48,.32)*(.7+.4*step(.5,fract(a*3.8))),vec3(.95),smoothstep(.03,.0,pe));}return c;`,
  road: {
    halfWidth: 8.5, edge: 'void', thickness: 0.9,
    shape: { yaw: 0.8, yawLen: 480, pitch: 0.26, pitchLen: 340, bank: 1, features: { loop: 0.8 } },
    lib: 'uniform sampler2D tTodo;',
    surface: `vec2 p=o.r.xz;vec2 q=floor(p/2.);float c=mod(q.x+q.y,2.);o.alb=mix(vec3(.20,.22,.27),vec3(.36,.38,.44),c);vec2 g=abs(fract(p/2.)-.5);o.alb=mix(o.alb,vec3(.8),smoothstep(.47,.49,max(g.x,g.y))*.35);o.rough=.8;vec2 uv=vec2(p.x/15.+.5,fract(p.y/52.)*52./14.-1.2);if(uv.x>0.&&uv.x<1.&&uv.y>0.&&uv.y<1.){float i=mod(floor(p.y/52.),4.);float t=texture2D(tTodo,vec2(uv.x,(uv.y+3.-i)/4.)).r;o.alb=mix(o.alb,vec3(1.,.82,.10),t);o.emi=vec3(1.,.8,.1)*t*.25;}`,
  },
  physics: {},
  music: { bpm: 112, root: 48, scale: 'major', pad: 'fm', bass: 'square', lead: 'square', arp: 'square', drums: 'four', density: 0.3, reverb: 0.05, chords: [0, 0, 0, 0] },
  spawn: { weights: { single: 3, pair: 3, gate: 2, slalom: 2, hurdle: 2, gap: 1.4, ramp: 2, motes: 2, movers: 2 } },
  captions: ['[NARRATOR LINE 47: SOMETHING WISTFUL]', 'If found, please return this dream to its owner.', 'The birds are on order.'],
  build(w) {
    const todo = w.texture(1024, 1024, (c) => {
      c.fillStyle = '#000';
      c.fillRect(0, 0, 1024, 1024);
      c.fillStyle = '#fff';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.font = '700 120px Bahnschrift, "DIN Alternate", sans-serif';
      ['TODO: ROAD', 'MOOD GOES HERE', 'ASK MUM', 'NOT FINAL'].forEach((t, i) => {
        c.save();
        c.translate(512, i * 256 + 128);
        c.scale(1, 1.5);
        c.fillText(t, 0, 6, 960);
        c.restore();
      });
    });
    const tags = w.texture(1024, 512, (c) => {
      c.fillStyle = '#fff';
      c.fillRect(0, 0, 1024, 512);
      c.fillStyle = '#16181f';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.font = '700 74px Bahnschrift, "DIN Alternate", sans-serif';
      ['TREE', 'HOUSE (SAD)', 'BIG THING', 'YOUR AUNT', 'MOUNTAIN?', 'WHALE x1', 'REGRET', 'TREE 2'].forEach((t, i) => c.fillText(t, (i % 2) * 512 + 256, Math.floor(i / 2) * 128 + 66, 470));
    });
    w.roadUniforms = { tTodo: todo };
    w.terrain({ width: 340, columns: 60, sink: -8, height: 'return -9.;', surface: 'vec2 p=o.r.xz;vec2 g=abs(fract(p/8.)-.5);vec2 q=floor(p/8.);o.alb=mix(vec3(.10,.18,.42),vec3(.14,.24,.52),mod(q.x+q.y,2.));o.emi=vec3(.5,.7,1.)*smoothstep(.485,.5,max(g.x,g.y))*.35;o.rough=.9;' });
    // Plywood flats, propped from behind
    w.props({
      count: 90, loop: 580, uniforms: { tTag: tags }, lib: 'uniform sampler2D tTag;',
      geo: (k) => { k.box(9, 9, 0.3, { p: [0, 5.5, 0], c: 0xffffff, m: M.matte }); for (const s of [-1, 1]) { k.box(0.4, 10, 0.4, { p: [s * 3.6, 5, -0.4], c: 0xb8875a, m: M.matte }); k.box(0.3, 9, 0.3, { p: [s * 3.6, 4, -2.6], r: [0.52, 0, 0], c: 0xb8875a, m: M.matte }); k.box(1.4, 0.6, 1.4, { p: [s * 3.6, 0.3, -4.6], c: 0x4a4e58, m: M.metal }); } },
      place: (_i, r) => { const side = r.sign(); return { s: r.range(0, 580), x: side * r.range(15, 80), y: -8.6, k: r.range(0.8, 2.4), yaw: (side > 0 ? -0.6 : 0.6) + (r.chance(0.2) ? Math.PI : 0) }; },
      frag: 'if(abs(o.l.z)<.16&&abs(o.l.x)<4.51&&o.l.y>.99){vec2 q=vec2(o.l.x/9.,(o.l.y-5.5)/9.);if(o.n.z*0.+o.l.z>.0){float i=floor(o.sd.x*8.);vec2 g=abs(fract(q*8.)-.5);vec3 c=pal(o.sd.y)*.35+.45;o.alb=c;o.alb=mix(o.alb,vec3(1.),smoothstep(.46,.49,max(g.x,g.y))*.5);vec2 uv=vec2(q.x*1.1+.5,q.y*4.+.5);if(uv.y>0.&&uv.y<1.&&uv.x>0.&&uv.x<1.){uv=(uv+vec2(mod(i,2.),3.-floor(i/2.)))/vec2(2.,4.);o.alb=texture2D(tTag,uv).rgb;}}else o.alb=vec3(.62,.46,.30)*(.8+.3*vn(vec2(o.l.x*1.,o.l.y*9.)));}',
    });
    // Unlit lights, ladders, a chair for the director
    w.props({ count: 40, loop: 600, geo: (k) => { for (const s of [-1, 1]) k.box(0.16, 12, 0.16, { p: [s * 0.9, 6, 0], r: [0.1, 0, 0], c: 0xffd21a, m: M.gloss }); for (let i = 0; i < 9; i++) k.box(1.8, 0.12, 0.12, { p: [0, 1 + i * 1.2, -0.5 + i * 0.12], c: 0xffd21a, m: M.gloss }); }, place: (_i, r) => ({ s: r.range(0, 600), x: r.sign() * r.range(12, 60), y: -8.6, k: r.range(0.8, 1.4), yaw: r.range(0, 6) }) });
    w.weather({ count: 90, size: 0.3, box: [70, 30, 90], vel: [0.6, -0.8, 0], color: 0xffffff, power: 1, frag: 'float b=max(abs(q.x),abs(q.y));float a=step(b,.6);vec3 c=mix(vec3(1.,.9,.2),vec3(.15),step(.5,fract(q.y*4.))*step(b,.45));return vec4(c*a*.8,a*.9);' });
    const plain = 'vec2 g=abs(fract(o.l.xy*1.+o.l.z)-.5);o.alb=mix(vec3(1.,.80,.08),vec3(.10,.10,.12),step(.5,fract((o.l.x+o.l.y+o.l.z)*.7)));o.rough=.6;o.emi=o.alb*.10;';
    w.skin('block', { geo: (k) => k.box(2.4, 2, 2.2, { p: [0, 1, 0] }), frag: plain });
    w.skin('tower', { geo: (k) => k.box(1.6, 8, 1.6, { p: [0, 4, 0] }), frag: plain });
    w.skin('bar', { geo: (k, hw) => k.box(hw * 2, 0.9, 0.7, { p: [0, 0.45, 0] }), frag: plain });
  },
});
