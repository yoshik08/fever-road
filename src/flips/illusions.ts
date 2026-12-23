/**
 * Pictures that do things to the person looking at them. Shared shader code, no dream of its own.
 *
 * Form constants: what people see in fevers, on the edge of sleep and behind closed eyes. Bressloff, Cowan and others (2001)
 * showed that tunnels, spirals, honeycombs and cobwebs are plain stripes and hexagons on the visual cortex, which sees the
 * world through a complex logarithm. So the patterns are drawn there, in (log r, angle), and mapped back.
 *
 * Drift discs: Kitaoka and Ashida (2003). Four steps of brightness in the order black, dark, white, light seem to turn when
 * they are not looked at directly. Nothing in them moves.
 */
export const FORMS = /* glsl */ `
/** Activity on the cortex at (log r, angle). kind: 0 tunnel, 1 spiral, 2 honeycomb, 3 cobweb. */
float cortex(vec2 v,float kind){
  if(kind<.5)return cos(v.x*12.);
  if(kind<1.5)return cos(v.x*9.7+v.y*10.);
  if(kind<2.5)return (cos(v.x*13.856)+cos(-6.928*v.x+12.*v.y)+cos(-6.928*v.x-12.*v.y))*.5;
  return max(cos(v.x*11.),cos(v.y*14.)*.9)*1.5-.75;}
/** Two of them, one turning into the next. */
float forms(vec2 v,float phase){float k=mod(floor(phase),4.);return mix(cortex(v,k),cortex(v,mod(k+1.,4.)),smoothstep(.72,1.,fract(phase)));}
`;

export const DRIFT = /* glsl */ `
/** A disc that is standing still. p is in radii. Returns colour and coverage. */
vec4 drift(vec2 p,float turns,float soft){
  float r=length(p);if(r>1.)return vec4(0.);float a=atan(p.y,p.x)/TAU;
  float k=log(max(r,.03))/log(.78);float ring=floor(k),f=fract(k);float way=mod(ring,2.)*2.-1.;
  float q=fract((a*turns+ring*.31)*way+sin(f*PI)*.16);
  // Black, dark, white, light. The dark and the light ones are wider and lens-shaped.
  float bulge=.10*sin(f*PI);float b0=.20-bulge,b1=.50+bulge*.3,b2=.70-bulge*.3;
  vec3 dk=vec3(.05,.10,.62),lt=vec3(.80,.72,.10);vec3 c=q<b0?vec3(.008):q<b1?dk:q<b2?vec3(.92):lt;
  c=mix(c,vec3(.34,.33,.36),soft);
  c*=smoothstep(.0,.05,f)*smoothstep(1.,.95,f)*.35+.65;if(r<.09)c=vec3(.01);
  return vec4(c,smoothstep(1.,.985,r));}
`;
