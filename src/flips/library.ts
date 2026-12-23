import { M } from '../render/kit';
import type { Sim } from '../sim/sim';
import { metres, run, trail } from '../sim/spawner';
import { defineFlip } from './types';

export default defineFlip({
  id: 'library',
  name: 'The Overdue Library',
  tagline: 'you are being read, slowly',
  twist: 'The page tells you which way to go. Read it: the walls only pop up when it is nearly too late.',
  order: 18,
  car: 'pen',
  palette: { sunDir: [0.35, 0.8, -0.5], sun: 0xffdca0, sunPower: 1.3, ambient: 0.75, fog: 0x3a2410, fogTint: 0.4, fogFar: 260, hazard: 0xe02a2a, edge: 0xc9973f, accent: 0x3a6cff, road: 0xf0e2c0 },
  look: { exposure: 0.78, shadows: 0x5a3a7a, highlights: 0xffe6b8, tint: 0.32, bloom: 0.45, saturation: 1.05, rays: 0.7 },
  sky: `float y=d.y,a=atan(d.x,-d.z);vec2 q=vec2(a*20.,y*13.);float row=floor(q.y);float wd=.55+.7*h11(row+3.);float id=floor(q.x/wd);float h=h21(vec2(id,row));vec2 f=vec2(fract(q.x/wd),fract(q.y));
    vec3 c=h<.25?vec3(.30,.05,.05):h<.5?vec3(.06,.16,.13):h<.75?vec3(.32,.18,.06):vec3(.07,.09,.22);c*=.6+.5*sin(f.x*PI);float g=step(abs(f.y-.72),.03)+step(abs(f.y-.2),.03);c=mix(c,vec3(.75,.55,.2),g*step(.3,h));c*=step(f.y,.82+.12*h);c=mix(vec3(.10,.05,.025),c,step(.06,f.y));
    float bay=smoothstep(.06,.03,abs(fract(a*1.5915)-.5)-.44);c=mix(vec3(.16,.08,.035),c,1.-bay*0.-step(.46,abs(fract(a*1.5915)-.5)));c*=mix(1.,.25,smoothstep(.2,1.,y));
    float lampglow=exp(-length(d.xz)*3.)*step(0.,y);return c*(.7+.3*smoothstep(-.1,.3,y))+vec3(1.4,.9,.4)*lampglow;`,
  road: {
    halfWidth: 8.5, edge: 'soft', thickness: 0.5,
    shape: { yaw: 0.65, yawLen: 520, pitch: 0.18, pitchLen: 340, bank: 0.7 },
    lib: 'uniform sampler2D tPage;uniform sampler2D tWord;uniform vec4 uNext[3];',
    surface: `vec2 p=o.r.xz;float g=vn(p*vec2(30.,30.))*.5+fbm(p*.7)*.5;o.alb=uRoadCol*(.78+.26*g);o.rough=.9;o.alb*=1.-.35*exp(-abs(p.x)*1.4);
      vec2 uv=vec2((p.x+uHw)/(2.*uHw),fract(p.y/34.));float mar=step(1.3,abs(p.x))*step(abs(p.x),uHw-1.);float ink=texture2D(tPage,uv).r*mar;o.alb=mix(o.alb,vec3(.10,.07,.09),ink*.62);
      // Big instruction ahead of each wall
      for(int i=0;i<3;i++){vec4 w=uNext[i];if(w.w>.5){vec2 q=vec2(p.x/15.+.5,(p.y-w.x)/20.+.5);if(q.x>0.&&q.x<1.&&q.y>0.&&q.y<1.){float k=w.y<0.?0.:w.y>1.5?2.:1.;float t=texture2D(tWord,vec2(q.x,(q.y+2.-k)/3.)).r;o.alb=mix(o.alb,vec3(.80,.04,.06),t);o.emi+=vec3(.9,.05,.05)*t*.45;}}}
      o.edge=.6;`,
  },
  music: { bpm: 80, root: 43, scale: 'harmonic', pad: 'choir', bass: 'organ', lead: 'organ', arp: 'pluck', drums: 'half', density: 0.5, reverb: 0.7, chords: [0, 3, 6, 4] },
  spawn: {
    custom: (g: Sim, s: number) => {
      const r = g.flip.rng;
      const hw = g.flip.def.road.halfWidth;
      const roll = r.next();
      if (roll < 0.62) {
        // tag: 1 = go right, -1 = go left, 2 = jump
        const say = r.pick([-1, 1, 2] as const);
        if (say === 2) g.spawn('bar', s, 0).tag = 2;
        else {
          const e = g.spawn('wall', s, -say * hw * 0.5);
          e.tag = say;
          trail(g, s - 8, say * hw * 0.5, 4);
        }
        return metres(g, r.range(1.35, 1.7));
      }
      return run(g, r.pick(['motes', 'single', 'ramp', 'slalom', 'pads'] as const), s) + metres(g, 1.2);
    },
  },
  captions: ['Shhh.', 'Chapter nine, in which you are still driving.', 'The footnotes are gaining on you.'],
  update(w) {
    const g = w.sim;
    if (!g) return;
    const list = (w.roadUniforms['uNext'] as import('three').IUniform<import('three').Vector4[]>).value;
    let i = 0;
    for (const e of g.entities) {
      if (i >= 3) break;
      if (e.tag !== 0 && (e.kind === 'wall' || e.kind === 'bar') && e.s > g.car.s - 5) list[i++]?.set(e.s - 52, e.tag, 0, 1);
    }
    for (; i < 3; i++) list[i]?.set(0, 0, 0, 0);
  },
  build(w) {
    const page = w.texture(512, 1024, (c) => {
      c.fillStyle = '#000';
      c.fillRect(0, 0, 512, 1024);
      c.fillStyle = '#fff';
      c.font = 'italic 25px Georgia, serif';
      const words = 'and then the road which had been listening turned a page and you were on it again although nobody had written you there and the ink was still wet under the tyres so you drove softly past the commas past the names of people you almost remember until the sentence ran out of'.split(' ');
      const r = w.rng.fork('page');
      for (let y = 34; y < 1020; y += 38) for (const x0 of [44, 296]) {
        let x = x0;
        while (x < x0 + 172) {
          const t = r.pick(words);
          c.fillText(t, x, y);
          x += c.measureText(`${t} `).width;
        }
      }
    }, true);
    const word = w.texture(1024, 1536, (c) => {
      c.fillStyle = '#000';
      c.fillRect(0, 0, 1024, 1536);
      c.fillStyle = '#fff';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.font = '700 250px Georgia, serif';
      ['LEFT', 'RIGHT', 'JUMP'].forEach((t, i) => {
        c.save();
        c.translate(512, i * 512 + 256);
        // Stretched, like lettering on real roads, to be readable at a low angle.
        c.scale(1, 1.75);
        c.fillText(t, 0, 8, 980);
        c.restore();
      });
    });
    w.roadUniforms = { tPage: page, tWord: word, uNext: { value: Array.from({ length: 3 }, () => w.mem.clone().set(0, 0, 0, 0)) } };
    w.terrain({ width: 200, columns: 40, sink: -0.8, height: 'return -1.;', surface: 'vec2 p=o.r.xz;vec2 q=fract(p/3.)-.5;vec2 id=floor(p/3.);float b=mod(id.x+id.y,2.);float g=fbm(vec2(b>.5?p.x:p.y,(b>.5?p.y:p.x)*.12)*1.2);o.alb=mix(vec3(.12,.05,.02),vec3(.34,.17,.07),g);o.alb*=.6+.4*smoothstep(.5,.46,max(abs(q.x),abs(q.y)));o.rough=.18;' });
    // Shelf canyons
    w.props({
      count: 60, loop: 600, fixed: true, bendy: true,
      geo: (k) => k.slab(5, 46, 19.6, 1, 1, 6, { p: [0, 22, 0], c: 0x5a2f14, m: [0, 0.35, 0, 0] }),
      place: (i) => ({ s: Math.floor(i / 2) * 20, x: i % 2 ? 20 : -20, y: -1 }),
      vert: 'a.y+=sign(a.y)*(sd.x*7.);p.x-=sign(a.y)*p.y*p.y*.0035;',
      frag: `if(abs(o.n.x)>.5){vec2 q=vec2(o.r.z,o.l.y);float row=floor(q.y/3.2);float wd=.5+.55*h11(row*3.+floor(o.sd.y*30.));float id=floor(q.x/wd);float h=h21(vec2(id,row));vec2 f=vec2(fract(q.x/wd),fract(q.y/3.2));
        vec3 c=h<.2?vec3(.45,.05,.06):h<.4?vec3(.05,.22,.17):h<.6?vec3(.48,.26,.08):h<.8?vec3(.08,.12,.34):vec3(.72,.62,.42);float ht=.68+.24*h21(vec2(id+4.,row));float bk=step(f.y,ht)*step(.05,f.y);float gold=step(abs(f.y-ht*.8),.018)+step(abs(f.y-ht*.25),.018);c*=.55+.6*sin(f.x*PI);c=mix(c,vec3(.95,.70,.25),gold);
        o.alb=mix(vec3(.03,.015,.01),c,bk);o.alb=mix(o.alb,vec3(.26,.12,.05),step(f.y,.05));o.metal=gold*bk*.8;o.rough=.4;o.ao=.5+.5*bk;}`,
    });
    // Books that flew off
    w.props({
      count: 90, loop: 480, double: true,
      geo: (k) => { for (const s of [-1, 1]) { k.slab(1.5, 0.1, 2.1, 4, 1, 1, { p: [s * 0.78, 0, 0], c: 0xffffff, m: M.satin }); k.slab(1.35, 0.2, 1.95, 4, 1, 1, { p: [s * 0.72, 0.14, 0], c: 0xf6e8c6, m: M.matte }); } },
      place: (_i, r) => ({ s: r.range(0, 480), x: r.range(-15, 15), y: r.range(6, 26), k: r.range(0.6, 1.6), yaw: r.range(-0.8, 0.8) }),
      vert: 'float f=sin(uTime*(5.+sd.x*4.)+sd.y*20.);p.y+=abs(p.x)*(f*.6+.25);a.z+=f*.35+sin(uTime*.6+sd.z*9.)*1.5;a.y+=sin(uTime*.4+sd.y*9.)*3.;',
      frag: 'if(o.alb.b>.99)o.alb=o.sd.x<.4?vec3(.55,.06,.07):o.sd.x<.7?vec3(.06,.26,.2):vec3(.08,.14,.42);else if(o.n.y>.2)o.alb*=1.-.45*step(.55,fract(o.l.z*5.))*step(.15,abs(o.l.x))*step(abs(o.l.x),1.25);',
    });
    w.weather({ count: 260, size: 0.05, box: [40, 26, 70], vel: [0.2, 0.15, 0], color: 0xffd890, power: 1.6 });
    // Letters drifting like leaves
    const abc = w.texture(512, 512, (c) => {
      c.fillStyle = '#000';
      c.fillRect(0, 0, 512, 512);
      c.fillStyle = '#fff';
      c.font = '700 110px Georgia, serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      'AGRSTe&?QkZfgy5W'.split('').forEach((t, i) => c.fillText(t, (i % 4) * 128 + 64, Math.floor(i / 4) * 128 + 66));
    });
    w.props({
      count: 160, loop: 300, blend: 'alpha', double: true, uniforms: { tAbc: abc }, lib: 'uniform sampler2D tAbc;', geo: (k) => k.plane(1, 1),
      place: (_i, r) => ({ s: r.range(0, 300), x: r.range(-16, 16), y: r.range(1, 16), k: r.range(0.5, 1.5) }),
      vert: 'float t=uTime*(.8+sd.x)+sd.y*30.;p.xy=rot(sin(t)*.9)*p.xy;p.xz=rot(t*.7)*p.xz;a.z=mod(a.z-uTime*(.7+sd.z),16.);a.y+=sin(t)*1.4;',
      frag: 'float i=floor(o.sd.z*16.);vec2 q=(o.l.xy+.5+vec2(mod(i,4.),3.-floor(i/4.)))/4.;float t=texture2D(tAbc,q).r;o.alb=vec3(.06,.04,.05);o.alpha=smoothstep(.3,.6,t);o.rough=1.;',
    });
    // Pop-up walls: flat on the page until you are close
    const pop = 'float up=smoothstep(66.,40.,a.x-uCar.z);float an=(1.-up)*1.55;p.yz=rot(-an)*p.yz;n.yz=rot(-an)*n.yz;p.y+=.06;';
    w.skin('wall', { geo: (k, hw) => { k.ext([[-hw / 2 + 0.2, 0], [hw / 2 - 0.2, 0], [hw / 2 - 0.2, 3.4], [hw / 4, 4.4], [0, 3.6], [-hw / 4, 4.5], [-hw / 2 + 0.2, 3.4]], 0.3, 0.02, { c: 0xe02a2a, m: M.matte }); for (let i = 0; i < 4; i++) k.box(hw * 0.72, 0.16, 0.36, { p: [0, 0.8 + i * 0.65, 0], c: 0xfff2d8, m: M.matte }); }, vert: pop, frag: 'o.emi+=o.alb*.18;' });
    w.skin('bar', { geo: (k, hw) => { const n = 16; for (let i = 0; i < n; i++) k.ext([[-hw / n, 0], [-hw / n, 0.55], [0, 1.05], [hw / n, 0.55], [hw / n, 0]], 0.3, 0.02, { p: [-hw + ((i + 0.5) * hw * 2) / n, 0, 0], c: i % 2 ? 0xfff2d8 : 0xe02a2a, m: M.matte }); }, vert: pop, frag: 'o.emi+=o.alb*.18;' });
    w.skin('block', { geo: (k) => { for (let i = 0; i < 5; i++) { k.rbox(2.2 - (i % 2) * 0.3, 0.4, 1.7, 0.05, { p: [((i * 7) % 3) * 0.1 - 0.1, 0.22 + i * 0.42, 0], r: [0, i * 0.35, 0], c: [0xe02a2a, 0x1d5a48, 0xe02a2a, 0x24346e, 0xb8863a][i] as number, m: M.satin }); k.box(2.0 - (i % 2) * 0.3, 0.28, 1.62, { p: [((i * 7) % 3) * 0.1 - 0.04, 0.22 + i * 0.42, 0.06], r: [0, i * 0.35, 0], c: 0xf6e8c6, m: M.matte }); } } });
  },
});
