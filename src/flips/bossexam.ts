import { damp } from '../core/math';
import { M } from '../render/kit';
import type { Sim } from '../sim/sim';
import { metres, trail } from '../sim/spawner';
import { defineFlip } from './types';

const QUESTIONS: readonly [string, string, string, string][] = [
  ['2 + 2 = ?', 'FISH', '4-ISH', 'MUM'],
  ['CAPITAL OF YOU', 'LEFT KNEE', 'TUESDAY', 'OSLO'],
  ['SPELL SILENCE', '', 'S', 'NO'],
  ['WHO IS DRIVING', 'THE ROAD', 'A COAT', 'YES'],
  ['TRUE OR FALSE', 'BLUE', 'BOTH', 'SIR'],
  ['NAME ONE THING', 'IT', 'ANOTHER', 'KEITH'],
];

export default defineFlip({
  id: 'bossexam',
  name: 'The Final Exam',
  tagline: 'you did not know there was a course',
  twist: 'There are no right answers, only confident ones. Drive through any answer while boosting, five times.',
  kind: 'boss',
  order: 102,
  duration: [46, 52],
  car: 'chair',
  palette: { sunDir: [-0.4, 0.8, -0.5], sun: 0xfff0c8, sunPower: 1.15, ambient: 0.85, fog: 0x1c3a30, fogTint: 0.45, fogFar: 330, hazard: 0xff4a3a, edge: 0xf4f0dc, accent: 0x5affa0, road: 0x173a2e },
  look: { exposure: 0.85, shadows: 0x1a5a4a, highlights: 0xfff6d8, tint: 0.32, bloom: 0.45, saturation: 1.08, grain: 1.1, rays: 0.2 },
  sky: `float y=d.y,a=atan(d.x,-d.z);vec3 c=mix(vec3(.07,.17,.13),vec3(.02,.06,.05),smoothstep(0.,1.,y));float du=fbm(vec2(a*4.,y*7.)+fbm(vec2(a*9.,y*3.))*1.6);c+=vec3(.12,.15,.13)*smoothstep(.5,.75,du);
    // Chalk: sums that go nowhere
    vec2 q=vec2(a*6.,y*9.);vec2 id=floor(q),f=(fract(q)-.5);float h=h21(id);float s=9.;if(h<.2)s=abs(length(f)-.22);else if(h<.4)s=min(abs(f.x)+step(.25,abs(f.y))*9.,abs(f.y)+step(.25,abs(f.x))*9.);else if(h<.55)s=min(abs(f.y-.08),abs(f.y+.08))+step(.24,abs(f.x))*9.;else if(h<.7)s=min(abs(f.x-f.y),abs(f.x+f.y))*.7+step(.2,abs(f.x))*9.;else if(h<.85)s=abs(f.y-.18*sin(f.x*14.))+step(.32,abs(f.x))*9.;float ck=smoothstep(.028,.010,s)*(.45+.55*vn(q*22.));c+=vec3(.82,.86,.78)*ck*smoothstep(-.02,.12,y)*.75;
    float fr=smoothstep(.03,.02,abs(y-.02));return mix(c,vec3(.36,.19,.08),fr);`,
  road: {
    halfWidth: 9, edge: 'soft', thickness: 0.6,
    shape: { yaw: 0.4, yawLen: 620, pitch: 0.08, pitchLen: 420, bank: 0.5 },
    surface: `vec2 p=o.r.xz;float n=fbm(p*vec2(.7,.2));o.alb=uRoadCol*(.75+.5*n)+vec3(.05)*smoothstep(.5,.7,fbm(p*vec2(.3,.08)+4.));o.rough=.95;float ck=.55+.45*vn(p*18.);float l=smoothstep(.13,.08,abs(abs(p.x)-3.))*step(.3,fract(p.y/9.));o.alb=mix(o.alb,vec3(.88,.90,.84),l*ck);vec2 q=vec2(p.x,mod(p.y,66.)-33.);float cr=smoothstep(.16,.08,abs(length(q)-5.6-.25*sin(atan(q.y,q.x)*3.)));o.alb=mix(o.alb,vec3(.95,.45,.40),cr*ck*.8);float tk=min(length(max(abs(rot(.7)*(q-vec2(1.,.4)))-vec2(.0,3.2),0.)),length(max(abs(rot(-.75)*(q+vec2(1.7,1.2)))-vec2(.0,1.4),0.)));o.alb=mix(o.alb,vec3(.95,.45,.40),smoothstep(.26,.14,tk)*ck*.8);`,
  },
  music: { bpm: 138, root: 46, scale: 'octatonic', pad: 'reed', bass: 'fm', lead: 'music-box', arp: 'keys', drums: 'clock', density: 0.7, reverb: 0.3, chords: [0, 2, 4, 1] },
  spawn: {
    custom: (g: Sim, s: number) => {
      const r = g.flip.rng;
      const n = (g.flip.mem['row'] = (g.flip.mem['row'] ?? 0) + 1);
      if (n % 3 === 0) {
        const q = r.int(0, QUESTIONS.length - 1);
        for (let i = 0; i < 3; i++) {
          const e = g.spawn('pad', s, (i - 1) * 6);
          e.tag = 9 + q * 3 + i;
          e.h = 6;
          e.w = 2.4;
        }
        for (const x of [-3, 3]) g.spawn('tower', s, x);
        for (let i = 0; i < 3; i++) trail(g, s - 40, (i - 1) * 6, 6);
        return metres(g, 1.5);
      }
      const roll = r.next();
      if (roll < 0.4) {
        for (let i = 0; i < 3; i++) g.spawn('slam', s + i * 14, r.range(-6.5, 6.5)).phase = r.range(0, 6.28);
      } else if (roll < 0.7) g.spawn('bar', s, 0);
      else for (let i = 0; i < 3; i++) g.spawn('block', s + i * 11, r.range(-7, 7));
      return metres(g, 1.05);
    },
  },
  captions: ['Show your working. Show everyone.', 'You are not wearing trousers. Nobody will say so, but it is in the marking.', 'Time is a multiple-choice question.'],
  start(g) {
    g.summon(5);
  },
  pickup(e, g) {
    if (e.kind !== 'pad' || e.tag < 9) return;
    // One answer per question.
    for (const o of g.entities) if (o.kind === 'pad' && o.tag >= 9 && Math.abs(o.s - e.s) < 2) o.passed = true;
    if (g.car.boosting || g.car.kicks > 0) {
      g.hurtBoss();
      g.flip.mem['hurt'] = g.flip.t;
    } else g.events.push({ type: 'cue', name: 'unsure' });
  },
  update(w, dt) {
    const g = w.sim;
    const teacher = w.refs['teacher'];
    if (!g || !teacher) return;
    const t = w.view.flipTime;
    const since = t - (g.flip.mem['hurt'] ?? -9);
    const dead = g.bossHp <= 0 && g.bossMax > 0;
    w.mem.y = since < 1 ? 1 - since : 0;
    w.mem.w = damp(w.mem.w, dead ? 1 : 0, 1, dt);
    w.pin(teacher, Math.sin(t * 0.4) * 4, -6 - w.mem.w * 60, w.view.s + 120, 1, Math.sin(t * 0.6) * 0.18, 0, Math.sin(t * 0.8) * 0.04 + w.mem.w * 0.5);
  },
  build(w) {
    const answers = w.texture(1024, 1024, (c) => {
      c.fillStyle = '#10261e';
      c.fillRect(0, 0, 1024, 1024);
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      QUESTIONS.forEach((row, q) => row.slice(1).forEach((a, i) => {
        const n = q * 3 + i;
        const x = (n % 3) * 341;
        const y = Math.floor(n / 3) * 170;
        c.strokeStyle = '#f4f0dc';
        c.lineWidth = 8;
        c.strokeRect(x + 14, y + 14, 313, 142);
        c.fillStyle = '#f4f0dc';
        c.font = '600 62px Bahnschrift, "DIN Alternate", sans-serif';
        c.fillText(a, x + 170, y + 90, 280);
      }));
    });
    w.object({
      ready: (m) => (w.refs['teacher'] = m),
      geo: (k) => {
        const suit = 0x3a3040;
        k.loft([{ z: 4, w: 9, y0: 0, y1: 30, n: 3 }, { z: 0, w: 13, y0: 0, y1: 34, n: 3 }, { z: -4, w: 9, y0: 0, y1: 30, n: 3 }], { c: suit, m: M.matte }, 26, 5);
        k.ball(9, { p: [0, 42, 0], s: [0.86, 1.1, 0.9], c: 0xf0c8a0, m: M.matte }, 32, 24);
        for (const s of [-1, 1]) {
          k.torus(3, 0.5, { p: [s * 3.5, 43.4, 7.4], c: 0x15161c, m: M.gloss }, 8, 30);
          k.disc(2.8, { p: [s * 3.5, 43.4, 7.45], c: 0xdffcff, m: M.glow(1.3) }, 26);
          k.tube([[s * 11, 28, 0], [s * 18, 20, 6], [s * 14, 10, 14]], 2.2, { c: suit, m: M.matte }, 18, 10);
          k.ball(2.6, { p: [s * 14, 9, 15], c: 0xf0c8a0, m: M.matte }, 14, 10);
          k.ball(4.6, { p: [s * 6.4, 46, -2], c: 0xb0aaa8, m: M.matte }, 16, 12);
        }
        k.box(1.2, 0.5, 0.5, { p: [0, 43.6, 7.8], c: 0x15161c, m: M.gloss });
        k.cone(1.5, 4.4, { p: [0, 40.6, 8.4], r: [0.4, 0, 0], c: 0xe8b890, m: M.matte }, 12);
        k.torus(2.6, 0.45, { p: [0, 35.6, 6.9], r: [0.2, 0, 0], c: 0x7a1a20, m: [0, 0.6, 0, 0.001] }, 8, 22, Math.PI);
        k.ext([[-1.6, 0], [1.6, 0], [1, 2.4], [2, 14], [0, 16], [-2, 14], [-1, 2.4]], 0.6, 0.1, { p: [0, 31.5, 5.2], r: [Math.PI, 0, 0], c: 0xff4a3a, m: M.satin });
        // The red pen
        k.cyl(0.7, 0.7, 13, { p: [14, 13, 18], r: [0.9, 0, 0.5], c: 0xff4a3a, m: M.gloss }, 12);
        k.rbox(46, 3, 12, 0.6, { p: [0, 6, 12], c: 0x6a3a1a, m: M.gloss });
        k.rbox(44, 14, 1.4, 0.4, { p: [0, 0, 17], c: 0x5a2f14, m: M.gloss });
      },
      vert: 'if(p.y>30.&&length(p.xz)<14.){p.xz=rot(sin(uTime*.9)*.18)*p.xz;p.y+=sin(uTime*1.7)*.4;}p.y+=uMem.y*sin(uMem.y*30.)*1.6;if(aMat.w>.0005&&aMat.w<.002){vM.w=0.;p.y+=sin(uTime*9.)*.5;}',
      frag: 'if(o.emi.r>.5){o.emi*=.7+.5*sin(uTime*2.+o.l.x);}o.emi+=vec3(1.,.15,.1)*uMem.y*.8;o.fog=.4;',
    });
    w.terrain({ width: 260, columns: 40, sink: -0.8, height: 'return -1.2;', surface: 'vec2 p=o.r.xz;vec2 q=p/3.4;float b=mod(floor(q.x)+floor(q.y),2.);o.alb=mix(vec3(.30,.20,.11),vec3(.20,.12,.06),b)*(.8+.35*fbm(p*vec2(.2,1.)));o.rough=.35;' });
    // Desks, each with a small apple and no one
    w.props({
      count: 190, loop: 520, fixed: true,
      geo: (k) => { k.rbox(4, 0.3, 2.8, 0.1, { p: [0, 3, 0], c: 0xb87a3c, m: M.satin }); for (const x of [-1.7, 1.7]) for (const z of [-1.1, 1.1]) k.cyl(0.11, 0.11, 3, { p: [x, 1.5, z], c: 0x8a9098, m: M.metal }, 6); k.rbox(1.8, 0.2, 1.8, 0.08, { p: [0, 1.7, 2.8], c: 0x2a6a8a, m: M.satin }); k.rbox(1.8, 1.7, 0.2, 0.08, { p: [0, 2.9, 3.6], c: 0x2a6a8a, m: M.satin }); k.box(1.4, 0.05, 1.8, { p: [-0.5, 3.18, 0], r: [0, 0.2, 0], c: 0xffffff, m: M.matte }); k.ball(0.36, { p: [1.3, 3.45, -0.4], c: 0xd81e2c, m: M.gloss }, 12, 8); },
      place: (i) => { const col = i % 8; const side = col < 4 ? -1 : 1; return { s: Math.floor(i / 8) * 21, x: side * (14 + (col % 4) * 8), y: -1.2 }; },
      vert: 'a.z+=max(0.,sin(uTime*1.4+a.x*.05+a.y*.2)-.8)*5.;p.xy=rot(max(0.,sin(uTime*1.4+a.x*.05+a.y*.2)-.8)*.6)*p.xy;',
    });
    w.weather({ count: 200, size: 0.3, box: [60, 26, 80], vel: [1.6, -1.2, 0.4], color: 0xffffff, power: 1, frag: 'vec2 p=rot(r.w*6.+uTime*(1.+r.x*2.))*q;p.x/=max(abs(cos(uTime*2.+r.y*20.)),.15);float a=smoothstep(.03,-.03,max(abs(p.x)-.5,abs(p.y)-.7));float g=step(abs(length(p-vec2(.1,.3))-.2),.035);vec3 c=mix(vec3(.92,.90,.82),vec3(.9,.1,.1),g);return vec4(c*a*.85,a);' });
    // Answer boards: the car drives through the arch below. The number of an answer arrives as 2.9999999 on some chips, so it is rounded.
    w.skin('pad', {
      geo: (k) => { k.box(5, 2.2, 0.24, { p: [0, 5.4, 0], c: 0xffffff, m: M.matte }); for (const s of [-1, 1]) k.box(0.2, 5, 0.2, { p: [s * 2.4, 2.4, 0], c: 0xf4f0dc, m: M.satin }); k.box(4.6, 0.06, 4, { p: [0, 0.06, 1], c: 0x5affa0, m: M.glow(1) }); },
      lib: 'uniform sampler2D tAns;',
      frag: 'if(o.l.y>4.2){float n=floor(o.sd.z-8.5);vec2 uv=vec2((o.l.x+2.5)/5.,(o.l.y-4.3)/2.2);uv=vec2((mod(n,3.)+uv.x)*.333,1.-(floor(n/3.)+1.-uv.y)*.16602);vec3 t=pow(texture2D(tAns,uv).rgb,vec3(2.2));o.alb=t;o.emi=t*.55;}else if(vM.z>.5){float v=fract(o.l.z*.4-uTime*1.6+abs(o.l.x)*.25);o.emi*=step(.5,v)*1.6;o.alb=vec3(.02);}',
      uniforms: { tAns: answers },
    });
    w.skin('tower', { geo: (k) => { k.cyl(0.36, 0.36, 6.4, { p: [0, 3.2, 0], c: 0xffc83a, m: M.gloss }, 6); k.cone(0.36, 1.1, { p: [0, 6.95, 0], c: 0xf2dcb0, m: M.matte }, 6); k.cone(0.14, 0.44, { p: [0, 7.3, 0], c: 0x15161c }, 6); k.cyl(0.38, 0.38, 0.5, { p: [0, 0.6, 0], c: 0xc8ccd6, m: M.chrome }, 12); k.cyl(0.38, 0.38, 0.4, { p: [0, 0.2, 0], c: 0xff4a3a, m: M.glow(1) }, 12); }, flat: true });
    w.skin('slam', { geo: (k) => { k.cyl(1.7, 1.7, 0.35, { p: [0, 0.2, 0], c: 0xff4a3a, m: M.glow(0.6) }, 26); k.rbox(2.7, 1.5, 2.7, 0.2, { p: [0, 1.2, 0], c: 0x6a3a1a, m: M.gloss }); k.cyl(0.4, 0.4, 14, { p: [0, 9, 0], c: 0x6a3a1a, m: M.gloss }, 10); } });
    w.skin('block', { geo: (k) => { for (let i = 0; i < 4; i++) k.rbox(2.3, 0.5, 1.8, 0.05, { p: [0, 0.26 + i * 0.52, 0], r: [0, i * 0.3 - 0.4, 0], c: [0xff4a3a, 0x2a6a8a, 0xffc83a, 0xff4a3a][i] as number, m: M.satin }); } });
    w.skin('bar', { geo: (k, hw) => { k.rbox(hw * 2, 0.6, 0.35, 0.06, { p: [0, 0.6, 0], c: 0xffd98a, m: M.satin }); for (let x = -hw + 0.3; x < hw; x += 0.5) k.box(0.05, 0.22, 0.38, { p: [x, 0.78, 0], c: 0x15161c }); k.box(hw * 2, 0.08, 0.4, { p: [0, 0.3, 0], c: 0xff4a3a, m: M.glow(1.6) }); } });
  },
});
