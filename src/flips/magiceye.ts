import { M } from '../render/kit';
import { defineFlip } from './types';

/**
 * The sky is a real single-image stereogram. Every row repeats itself every so many pixels, and how many depends on how near
 * the hidden thing is there: s = P (1 - mu z) / (1 - mu z / 2), as in Thimbleby, Inglis and Witten (1994). Look through the
 * screen until two dots become three, and wait.
 */
const HIDDEN = /* glsl */ `
/** Height of what is hidden, 0 the wall, 1 right in front. q is about -1..1. */
float hidden(vec2 q,float k){
  if(max(abs(q.x),abs(q.y))>.9)return 0.; // None of the four reaches further
  if(k<.5){ // a boat
    float hull=smoothstep(.02,-.02,max(abs(q.y+.42)-.16,abs(q.x)-.80+.9*max(-.30-q.y,0.)));float mast=smoothstep(.02,-.02,max(abs(q.x+.02)-.03,abs(q.y-.25)-.55));
    float s1=smoothstep(.02,-.02,max(max(-(q.x-.06),q.y-.74),(q.x-.06)*1.3+q.y-.72)+max(0.,-.20-q.y)*9.);float s2=smoothstep(.02,-.02,max(max(q.x+.10,q.y-.56),-(q.x+.10)*1.5+q.y-.52)+max(0.,-.20-q.y)*9.);
    return max(max(hull*.85,mast*.6),max(s1,s2*.75));
  }else if(k<1.5){ // a house with somebody up
    float body=smoothstep(.02,-.02,max(abs(q.x)-.55,abs(q.y+.25)-.45));float roof=smoothstep(.02,-.02,max(abs(q.x)*.9+(q.y-.20)*1.1-.62,-(q.y-.18)));
    float win=smoothstep(.02,-.02,max(abs(q.x+.24)-.13,abs(q.y+.12)-.15)),door=smoothstep(.02,-.02,max(abs(q.x-.24)-.12,abs(q.y+.42)-.27));
    return max(body*.55,roof*.8)*(1.-win)*(1.-door)+door*.15;
  }else if(k<2.5){ // the face that has been there all the time
    float e=length(q/vec2(.62,.86));float f=smoothstep(1.02,.98,e)*(.42+.5*sqrt(max(1.-e*e,0.)));vec2 y=vec2(abs(q.x)-.25,q.y-.12);f*=1.-smoothstep(.02,-.02,length(y*vec2(1.,1.5))-.15);f*=1.-.9*smoothstep(.02,-.02,length((q-vec2(0.,-.46))*vec2(1.,2.6))-.17);return f;
  } // a door. it stands open
  float fr=smoothstep(.02,-.02,max(abs(q.x)-.50,abs(q.y)-.86)),in_=smoothstep(.02,-.02,max(abs(q.x)-.38,abs(q.y+.05)-.79));float leaf=smoothstep(.02,-.02,max(max(-(q.x+.38),q.x+.02),abs(q.y+.05)-.79));
  return max(fr*(1.-in_)*.7,leaf*(.9-.9*(q.x+.38)));}
vec3 paper(vec2 t){ // one strip of it, t.x wraps at 1
  vec2 n=vec2(30.,30.);vec2 id=floor(t*n);id.x=mod(id.x,n.x);float h=h21(id+3.),h2=h21(id*1.7+11.);
  vec3 c=h<.26?vec3(.05,.34,.44):h<.50?vec3(.95,.42,.52):h<.70?vec3(.98,.80,.34):h<.86?vec3(.18,.12,.40):vec3(.95,.93,.86);
  // Small moons, so that the eye has something to hold on to
  vec2 g=t*vec2(2.,2.);vec2 gi=floor(g);vec2 f=fract(g)-.5;f.x+=.0;float m=max(length(f)-.26,.23-length(f-vec2(.10,.05)));vec3 mc=mod(gi.x+gi.y,2.)<1.?vec3(1.,.95,.75):vec3(.40,.95,.85);
  c=mix(c,mc*(.85+.3*h2),smoothstep(.02,-.01,m));return c;}
`;

export default defineFlip({
  id: 'magiceye',
  name: 'Look Through It',
  tagline: 'everybody else can see the boat',
  twist: 'Something is hidden in the sky. Look through it, not at it, until the moons slide together. A photograph gives you time.',
  order: 10.2,
  car: 'board',
  palette: { sunDir: [0.4, 0.7, 0.5], sun: 0xfff4e0, sunPower: 1.1, ambient: 1, fog: 0xe07a9a, fogTint: 0.6, fogFar: 380, hazard: 0x2a1aff, edge: 0x2ad8c8, accent: 0xffc83a, road: 0xe8dcc8 },
  look: { exposure: 0.7, shadows: 0x6a4ac0, highlights: 0xfff4e0, tint: 0.1, bloom: 0.2, contrast: 1.05, saturation: 1.28, aberration: 0, grain: 0, rays: 0, vignette: 0.15 },
  skyLib: HIDDEN,
  sky: `vec3 e=mat3(viewMatrix)*d;vec2 s=e.xy/max(-e.z,.02);float k=1./max(abs(dFdx(s.x)),1e-5);
    // Close to half the distance between two eyes on a desk, and as wide to the eye on a phone held nearer. Set in Game.resize.
    float P=uView.w;float L=-11.*P;float x=s.x*k;float kind=mod(floor(uTime/16.),4.);
    for(int i=0;i<24;i++){if(x<L)break;float z=hidden((vec2((x-P*.5)/k,s.y)-vec2(0.,.31))/.27,kind);x-=P*(1.-.36*z)/(1.-.18*z);}
    return paper(vec2(fract((x-L)/P+8.),s.y*k/P))*.92;`,
  road: {
    halfWidth: 8.5, edge: 'soft', thickness: 0.4,
    shape: { yaw: 0.55, yawLen: 500, pitch: 0.12, pitchLen: 360, bank: 0.4 },
    surface: `vec2 p=o.r.xz;vec2 g=p/2.1;vec2 id=floor(g),f=fract(g);float gr=min(min(f.x,1.-f.x),min(f.y,1.-f.y));o.alb=mix(vec3(.74,.67,.56),vec3(.84,.78,.68),h21(id))*(.9+.14*vn(p*9.));o.alb=mix(o.alb,vec3(.50,.44,.40),smoothstep(.03,.012,gr));o.rough=.16;
      float ln=line(p.x,.16)*step(fract(p.y/9.),.5);o.alb=mix(o.alb,vec3(.95,.25,.42),ln);float sh=step(7.2,abs(p.x));o.alb=mix(o.alb,mix(vec3(.10,.62,.60),vec3(.95,.76,.22),step(.5,fract(p.y/4.+abs(p.x)*.25))),sh);`,
  },
  music: { bpm: 108, root: 53, scale: 'major', pad: 'keys', bass: 'pluck', lead: 'music-box', arp: 'keys', drums: 'shuffle', density: 0.5, reverb: 0.4, chords: [0, 5, 3, 4], tone: 5200 },
  spawn: { weights: { single: 3, pair: 2.6, gate: 2, slalom: 2, hurdle: 2, movers: 1.8, wall: 1.4, motes: 2.2, ramp: 1.6 } },
  bans: ['tape', 'kaleido', 'roll', 'bumper', 'mirror', 'riso', 'comic'],
  captions: ['Cross them. No, the other way. No, relax them.', 'It is a boat. Everybody says that it is a boat.', 'You are looking at it. Do not look at it.', 'There was a girl who saw it at once, and never told anybody what it was.'],
  build(w) {
    // A shopping centre in 1993
    w.terrain({
      width: 240, columns: 56, sink: -0.5, height: 'float a=abs(p.x);return -.6+floor(smoothstep(12.,150.,a)*9.)*2.6;',
      surface: `vec2 p=o.r.xz;o.rough=.45;vec3 c=mix(vec3(.93,.70,.72),vec3(.70,.78,.90),smoothstep(-.2,.2,sin(p.y*.013)));vec2 g=p/7.;vec2 id=floor(g);vec2 f=fract(g)-.5;float h=h21(id);f=rot(h*6.)*f;float m;vec3 k=h<.3?vec3(.06,.66,.64):h<.6?vec3(1.,.36,.48):h<.8?vec3(.98,.76,.16):vec3(.30,.18,.72);
        if(h<.25)m=smoothstep(.05,.03,abs(f.y-.10*sin(f.x*22.)))*step(abs(f.x),.34);else if(h<.5)m=step(max(abs(f.x)*1.7+f.y,-f.y)-.16,0.);else if(h<.75)m=smoothstep(.20,.19,length(f))*step(.09,length(f));else m=step(abs(f.x),.06)*step(abs(f.y),.3)+step(abs(f.x-.16),.06)*step(abs(f.y),.3)+step(abs(f.x+.16),.06)*step(abs(f.y),.3);
        o.alb=mix(c,k,sat(m)*.9);o.alb*=.9+.1*vn(p*3.);`,
    });
    // Posters, with the boat in them
    w.props({
      count: 40, loop: 600, double: true, lib: HIDDEN,
      geo: (k) => { k.box(9, 6, 0.1, { p: [0, 6.4, 0.1], c: 0xffffff, m: M.satin }); for (const x of [-4.7, 4.7]) k.rbox(0.45, 6.9, 0.45, 0.1, { p: [x, 6.4, 0], c: 0x1a1430, m: M.gloss }, 1); for (const y of [3.2, 9.6]) k.rbox(9.8, 0.45, 0.45, 0.1, { p: [0, y, 0], c: 0x1a1430, m: M.gloss }, 1); for (const x of [-3, 3]) k.cyl(0.14, 0.14, 3.4, { p: [x, 1.6, 0], c: 0xc8ccd8, m: M.chrome }, 10); },
      place: (i, r) => ({ s: i * 15, x: (i % 2 ? 1 : -1) * r.range(15, 30), y: -0.8, k: r.range(0.85, 1.25), yaw: (i % 2 ? -1 : 1) * r.range(0.3, 0.7) }),
      frag: 'if(vC.r>.9&&vC.g>.9){float x=(o.l.x+4.5)/9.;float y=(o.l.y-3.4)/6.;float P=.125;float kind=floor(o.sd.x*3.99);for(int i=0;i<9;i++){if(x<P)break;float z=hidden(vec2((x-P*.5-.5)*2.6,(y-.5)*2.2),kind);x-=P*(1.-.36*z)/(1.-.18*z);}o.alb=paper(vec2(fract(x/P+4.),y*5.3));o.emi=o.alb*.18;o.rough=.3;}',
    });
    // Palms that have never been outside
    w.props({
      count: 60, loop: 520, geo: (k) => { k.lathe([[0.9, 0], [1.15, 1.5], [1.2, 1.6], [0.9, 1.6]], { c: 0x2ad8c8, m: M.gloss }, 20); k.cyl(0.13, 0.2, 3.6, { p: [0, 3.2, 0], c: 0x8a5a3a, m: M.matte }, 8); for (let i = 0; i < 8; i++) k.at([0, 4.9, 0], [0, i * 0.785, 0], 1, (q) => q.tube([[0, 0, 0], [0.9, 0.8, 0], [2.1, 0.7, 0], [3, -0.3, 0]], 0.13, { c: 0x2f9a58, m: M.satin, s: [1, 1, 2.8] }, 9, 6)); },
      place: (i, r) => ({ s: i * 8.6, x: (i % 2 ? 1 : -1) * r.range(11.5, 13), y: -0.6, k: r.range(0.75, 1.1), yaw: r.range(0, 6) }),
    });
    w.skin('block', { geo: (k) => { k.rbox(2.4, 2.4, 2.4, 0.16, { p: [0, 1.2, 0], c: 0x2a1aff, m: M.gloss }, 2); k.ext([[-0.5, -0.8], [0.5, -0.8], [0, 0.9]], 0.2, 0.04, { p: [0, 1.2, 1.25], c: 0xffc83a, m: M.glow(0.5) }); }, frag: 'if(vM.z<.1)o.emi=uHaz*.22;' });
    w.skin('tower', { geo: (k) => { for (let i = 0; i < 6; i++) k.cyl(0.85 - i * 0.05, 0.85 - i * 0.05, 1.2, { p: [i % 2 ? 0.12 : -0.12, 0.6 + i * 1.22, 0], c: i % 2 ? 0x2a1aff : 0xff5a7a, m: M.gloss }, 24); }, frag: 'o.emi=o.alb*.16;' });
    w.skin('mover', { geo: (k) => { k.tube([[-2, 1.4, 0], [-1.2, 2.2, 0], [-0.4, 0.8, 0], [0.4, 2.2, 0], [1.2, 0.8, 0], [2, 1.6, 0]], 0.34, { c: 0x2a1aff, m: M.gloss }, 40, 10); }, vert: 'p.y+=.25*sin(p.x*2.+uTime*7.);', frag: 'o.emi=uHaz*.3;' });
  },
});
