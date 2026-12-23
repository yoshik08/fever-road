import { M } from '../render/kit';
import { defineFlip } from './types';

export default defineFlip({
  id: 'lava',
  name: 'Groovy Convection',
  tagline: 'warm goo rises, that is all we know',
  twist: 'Blobs swell under the road and roll towards you as moving hills. Hit one flat out and you fly.',
  order: 27,
  car: 'sofa',
  palette: { sunDir: [0.2, 0.3, -1], sun: 0xffb46a, sunPower: 1.2, ambient: 1.05, fog: 0x7a1a5a, fogTint: 0.4, fogFar: 300, hazard: 0x1affc8, edge: 0xffe05a, accent: 0xffe05a, road: 0xd83a1a },
  look: { exposure: 0.82, shadows: 0x6a10a0, highlights: 0xffd070, tint: 0.24, bloom: 0.6, saturation: 1.3, wave: 0.3, rays: 0.3 },
  sky: `float y=d.y,a=atan(d.x,-d.z);vec3 c=mix(vec3(1.15,.34,.10),vec3(.30,.03,.42),smoothstep(-.1,.75,y));vec2 q=vec2(a*1.15,y*1.2);float f=0.;
    for(int i=0;i<11;i++){float h=h11(float(i)+2.),g=h11(float(i)*3.+1.);float t=fract(g+uTime*(.018+.02*h));float yy=t*2.1-.55;vec2 e=q-vec2((h-.5)*5.2+.2*sin(uTime*.3+g*9.),yy);e.y*=1.-.25*sin(uTime*.7+h*9.);float r=.12+.17*g;f+=r*r/(dot(e,e)+.004);}
    float m=smoothstep(.95,1.12,f);vec3 b=mix(vec3(1.7,.95,.12),vec3(1.5,.18,.36),smoothstep(1.,3.6,f));c=mix(c,b,m);c+=vec3(1.,.55,.2)*smoothstep(.55,1.,f)*(1.-m)*.35;c+=vec3(.5)*smoothstep(1.12,1.0,f)*m*.5;return c;`,
  road: {
    halfWidth: 9, edge: 'soft', thickness: 1,
    shape: { yaw: 0.75, yawLen: 520, pitch: 0.1, pitchLen: 400, bank: 0.5 },
    height: {
      js: (x, s, t) => {
        const k = Math.max(0, Math.sin(s * 0.043 + t * 0.85));
        const j = Math.max(0, Math.sin(s * 0.027 - x * 0.05 + t * 1.25 + 2));
        return 3.1 * k * k * k + 1.7 * j * j * j;
      },
      glsl: 'float k=max(0.,sin(p.y*.043+uFt*.85));float j=max(0.,sin(p.y*.027-p.x*.05+uFt*1.25+2.));return 3.1*k*k*k+1.7*j*j*j;',
    },
    surface: `vec2 p=o.r.xz;vec2 q=p/4.5;q.x+=mod(floor(q.y),2.)*.5;vec2 f=fract(q)-.5;float h=o.r.y;
      // Supergraphic wallpaper: nested rounded squares
      float b=length(max(abs(f)-.16,0.))-.0;vec3 A=vec3(.84,.16,.04),B=vec3(1.,.56,.04),C=vec3(.36,.05,.30),D=vec3(.98,.88,.70);o.alb=b<.07?D:b<.14?C:b<.22?B:b<.29?A:C*.7;o.rough=.13;o.alb=mix(o.alb,o.alb*1.25+vec3(.2,.06,0.),smoothstep(.4,3.,h));o.emi=vec3(1.,.42,.05)*smoothstep(1.,4.,h)*.35+o.alb*.10;`,
  },
  physics: { gravity: 33, grip: 7 },
  music: { bpm: 106, root: 40, scale: 'blues', pad: 'organ', bass: 'acid', lead: 'reed', arp: 'keys', drums: 'break', density: 0.65, swing: 0.18, reverb: 0.3, chords: [0, 3, 0, 4] },
  spawn: { weights: { single: 3, pair: 3, gate: 1.6, slalom: 2, motes: 3, movers: 2, trampolines: 1, pads: 1.6 }, spacing: 1.05 },
  captions: ['Far out. No, further.', 'The carpet matches the sky matches the soup.', 'It takes an hour to warm up. You have been here an hour.'],
  build(w) {
    w.terrain({
      width: 300, columns: 90, sink: -0.8,
      height: 'float a=abs(p.x);float n=fbm(p*.018+vec2(0.,uTime*.03));float b=max(0.,sin(p.x*.05+uTime*.5+n*4.))*max(0.,sin(p.y*.045-uTime*.4));return -1.+(n*14.-4.+b*b*17.)*smoothstep(9.,46.,a);',
      surface: 'vec2 p=o.r.xz;float h=o.r.y;float n=fbm(p*.05+uTime*.04);float t=fract(h*.13+n*.8);vec3 c=t<.25?vec3(.85,.15,.05):t<.5?vec3(1.,.52,.05):t<.75?vec3(.45,.05,.34):vec3(.95,.75,.30);o.alb=c;o.rough=.10;o.emi=c*vec3(1.,.5,.3)*.12;',
    });
    // Lamps, naturally
    w.props({
      count: 42, loop: 600,
      geo: (k) => { k.lathe([[2.6, 0], [2.4, 0.4], [1.3, 4], [1.6, 4.4]], { c: 0xd8c08a, m: M.gold }, 26); k.lathe([[1.6, 4.4], [2.3, 7.5], [2.2, 10], [1.0, 16]], { c: 0xffffff, m: [0.1, 0.05, 0.6, 0.12] }, 28); k.lathe([[1.0, 16], [1.15, 16.2], [0.7, 18.4], [0.001, 18.6]], { c: 0xd8c08a, m: M.gold }, 24); },
      place: (_i, r) => ({ s: r.range(0, 600), x: r.sign() * r.range(16, 80), y: -1.5, k: r.range(0.7, 2.6), yaw: r.range(0, 6) }),
      frag: 'if(vM.x<.5){float an=atan(o.l.z,o.l.x);float f=0.;for(int i=0;i<6;i++){float h=h11(float(i)+floor(o.sd.x*40.));float t=fract(h+uTime*(.05+.05*h));vec2 e=vec2(sin(an-h*TAU)*1.8,o.l.y-4.8-t*10.5);e.y*=.6;f+=.42/(dot(e,e)+.05);}float m=smoothstep(.8,1.15,f);vec3 a=o.sd.y<.33?vec3(1.,.28,.04):o.sd.y<.66?vec3(.10,.85,.50):vec3(.95,.12,.55);vec3 bg=o.sd.y<.33?vec3(.45,.03,.30):o.sd.y<.66?vec3(.05,.12,.45):vec3(.95,.55,.10);o.alb=vec3(.05);o.emi=mix(bg*.45,a*1.7,m);}',
    });
    // Free blobs
    w.props({
      count: 90, loop: 520, geo: (k) => k.ball(1.8, { m: [0, 0.06, 0.12, 0.12] }, 24, 18),
      place: (_i, r) => ({ s: r.range(0, 520), x: r.sign() * r.range(12, 70), y: 0, k: r.range(0.6, 2.4) }),
      vert: 'float t=fract(sd.x+uTime*(.03+.04*sd.y));a.z=t*46.-6.;float sq=1.+.35*sin(uTime*1.3+sd.z*9.);p.y*=sq;p.xz/=sqrt(sq);p+=n*(vn(position+uTime*.6+sd.x*9.)-.5)*.9;',
      frag: 'vec3 c=mix(vec3(1.,.30,.04),vec3(1.,.72,.10),o.sd.y);c=mix(c,vec3(.95,.10,.45),step(.7,o.sd.x));o.alb=c;o.emi=c*(.22+.6*pow(1.-max(dot(o.n,o.v),0.),2.));',
    });
    w.weather({ count: 150, size: 0.5, box: [70, 40, 90], vel: [0, 1.6, 0], color: 0xffa040, power: 0.7, frag: 'float a=smoothstep(.9,.3,length(q));return vec4(mix(uTint,vec3(.9,.1,.4),step(.5,r.x))*a*.35,0.);' });
    const goo = 'p+=n*(vn(position*1.4+uTime*1.1+b.y*9.)-.5)*.5;';
    const mint = 'o.alb=vec3(.05,.90,.68);o.rough=.05;o.irid=.2;o.emi=vec3(.02,.75,.55)*(.3+.8*pow(1.-max(dot(o.n,o.v),0.),2.));';
    w.skin('block', { geo: (k) => k.ball(1.35, { p: [0, 1.2, 0], m: M.gloss }, 24, 18), vert: goo, frag: mint });
    w.skin('tower', { geo: (k) => k.lathe([[1.2, 0], [0.75, 0.6], [0.42, 2], [0.62, 3.6], [0.4, 5], [0.85, 6.6], [0.75, 7.6], [0.001, 8.1]], { m: M.gloss }, 24), vert: 'p.x+=sin(p.y*.9+uTime*2.+b.y*9.)*.3;p.xz*=1.+.18*sin(p.y*1.7-uTime*3.);', frag: mint });
    w.skin('bar', { geo: (k, hw) => k.capsule(0.45, hw * 2 - 1, { p: [0, 0.5, 0], r: [0, 0, Math.PI / 2], m: M.gloss }, 8, 18), vert: 'p.y=.5+(p.y-.5)*(1.+.4*sin(p.x*2.+uTime*4.));p.z*=1.+.4*sin(p.x*2.+uTime*4.);', frag: mint });
  },
});
