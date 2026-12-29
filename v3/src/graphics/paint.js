// GLSL every painted surface shares: brush noise, the sun, its shadow and the air.
import { murky } from './haze.js'

export const SUN = [0.86, 0.64, -0.42]

// `hash` below for the cells 0 to 255 each way, and three more throws of the dice for each.
export function grain() {
  const fract = v => v - Math.floor(v), hash = (x, y) => { let a = fract(x * 0.1031), b = fract(y * 0.1031), c = a; const d = a * (b + 33.33) + b * (c + 33.33) + c * (a + 33.33); a += d; b += d; c += d; return fract((a + b) * c) }
  const out = new Uint8Array(256 * 256 * 4)
  for (let j = 0, k = 0; j < 256; j++) for (let i = 0; i < 256; i++) for (const by of [0, 41.3, 7.7, 19.1]) out[k++] = 255 * hash(i + by, j + by) + 0.5
  return out
}

export const brush = /* glsl */`
${murky}
float hash(vec2 p){
 vec3 q=fract(p.xyx*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);
}
#ifdef DICED
// The same noise rolled once and kept in a picture: the graphics chip blends its four neighbours in one look.
uniform sampler2D grain;
vec4 dice(vec2 cell){return textureLod(grain,(cell+.5)/256.,0.);}
float paint(vec2 p){
 vec2 a=floor(p),f=p-a;f=f*f*(3.-2.*f);
 return textureLod(grain,(a+f+.5)/256.,0.).r;
}
#else
vec4 dice(vec2 cell){return vec4(hash(cell),hash(cell+41.3),hash(cell+7.7),hash(cell+19.1));}
float paint(vec2 p){
 vec2 a=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(hash(a),hash(a+vec2(1,0)),f.x),mix(hash(a+vec2(0,1)),hash(a+1.),f.x),f.y);
}
#endif
// Interpolate adjacent slices so marks wrap around curved surfaces.
float volume(vec3 p){
 float h=floor(p.z);
 float f=smoothstep(0.,1.,fract(p.z));
 return mix(paint(p.xy+h*vec2(13,57)),paint(p.xy+(h+1.)*vec2(13,57)),f);
}
float meadowField(vec2 p){return paint(p*.075)+.18*paint(p*.36);}
vec3 meadowColor(float field){return mix(vec3(.355,.394,.174),vec3(.843,.726,.304),smoothstep(.29,.91,field));}
const vec3 sun=vec3(.74695,.55587,-.36479);
// The colour of the sky right above the horizon: honey towards the sun, pearl and rose away from it.
// What is far away turns into just this, so nobody sees where the land ends.
vec3 hazy(vec3 ray){
 float s=.5+.5*dot(ray.xz,sun.xz)/max(.001,length(ray.xz)*length(sun.xz));
 return mix(mix(vec3(.80,.81,.875),vec3(.90,.82,.735),smoothstep(0.,.62,s)),vec3(1.,.875,.665),smoothstep(.55,1.,s));
}
// The sky itself, without its clouds. Where a mist lies (see haze.js) it stands higher, as a bank.
vec3 above(vec3 ray){
 return mix(hazy(ray),vec3(.33,.504,.642),sqrt(smoothstep(-.09,.64,ray.y))*mix(1.,smoothstep(-.01,.19,ray.y),min(1.,murk*1.5)));
}
// Clear close by, then thicker and thicker; it lies deeper in the valleys than on the hills.
vec3 air(vec3 c,vec3 world,vec3 from){
 vec3 v=world-from;
 float d=length(v),low=exp(-max(world.y,0.)*.035),t=d*(.00115+.00065*low);
 if(murk>0.){
  // It ends in just what the sky has behind it.
  float m=murkAt(world.y);
  t*=1.+.35*m;d*=1.+m;
  return mix(c,mix(hazy(v),above(v/max(.001,length(v))),min(1.,murk*1.5)),max(1.-exp(-t*sqrt(t)*.82-.16*t),smoothstep(860.,1420.,d)));
 }
 return mix(c,hazy(v),max(1.-exp(-t*sqrt(t)*.82-.16*t),smoothstep(900.,1440.,d)));
}
`

// The sky of a mini game's place: its mist, the horizon, and the top; and how things fade into it.
export const heaven = /* glsl */`
uniform vec3 skyTop,skyLow,skyMist,inShade,inLight,fromBelow;
uniform float thickness;
vec3 heaven(vec3 r){
 return mix(mix(skyMist,skyLow,smoothstep(-.04,.16,r.y)),skyTop,pow(smoothstep(.02,.85,r.y),.8));
}
vec3 misty(vec3 c,vec3 r,float far){return mix(c,heaven(r),max(1.-exp(-pow(far*thickness,1.35)),smoothstep(420.,640.,far)));}
`

// Real shadows near the walker, handing over to the valley's soft painted shade far away.
export const shadow = /* glsl */`
uniform highp sampler2DShadow sunMap;
uniform mat4 sunMatrix;
uniform sampler2D shade,plan;
uniform float sunTexel;
float beyond(vec3 q){vec2 e=abs(q.xy*2.-1.);return smoothstep(.86,.99,max(e.x,e.y));}
float baked(vec2 p){return max(max(abs(p.x),abs(p.y))<79.?textureLod(shade,p/160.+.5,0.).r:0.,textureLod(plan,p/400.+.5,0.).a);}
// One filtered look, for vertices.
float hidden(vec3 p){
 vec3 q=(sunMatrix*vec4(p,1.)).xyz;
 return mix(1.-texture(sunMap,vec3(q.xy,q.z-.0006)),0.,beyond(q));
}
// A soft disc of looks, turned a little for each pixel.
float hiddenSoft(vec3 p,vec2 pixel){
 vec3 q=(sunMatrix*vec4(p,1.)).xyz;
 float far=beyond(q);
 if(far>=1.)return 0.;
 float a=6.2832*fract(52.9829*fract(dot(pixel,vec2(.06711056,.00583715)))),s=0.;
 for(int i=0;i<TAPS;i++){
  float r=sqrt((float(i)+.5)/float(TAPS))*1.9*sunTexel,t=a+float(i)*2.39996;
  s+=texture(sunMap,vec3(q.xy+r*vec2(cos(t),sin(t)),q.z-.0006));
 }
 return (1.-s/float(TAPS))*(1.-far);
}
// Ground and grass: the painted shade stays as soft contact under what casts.
float dusk(vec3 p,float real){
 float far=beyond((sunMatrix*vec4(p,1.)).xyz);
 return mix(max(real*.94,baked(p.xz)*.42),baked(p.xz),far);
}
`
