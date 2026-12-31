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
uniform float ball;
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
 // Seen as a ball (see globe.js) the world lies clear.
 float d=length(v),low=exp(-max(world.y,0.)*.035),t=d*(.00115+.00065*low)*(1.-300.*ball);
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
// How much of the sky gets to a surface at 'p' that faces 'n', see world/daylight.js: just in front of it, and a
// step further out, so that of two walls the one that looks at the door is the lighter one.
uniform highp sampler3D dayMap;
uniform vec3 dayAt,daySize;
float open(vec3 p,vec3 n){
 vec3 q=(p-dayAt)/daySize,d=n/daySize;
 return .6*textureLod(dayMap,q+d*.45,0.).r+.4*textureLod(dayMap,q+d*1.3,0.).r;
}
// The shade in there: darker and a little cooler, never so dark that one cannot play.
vec3 indoors(float o){return mix(vec3(.66,.62,.70),vec3(1.),smoothstep(.04,.80,o));}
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
// How far in front of what casts it a shadow begins. In the mini games a lot is thin: the sun would shine in
// between a wall and its ceiling. There the shades keep clear of themselves by 'lift' alone.
#ifdef ARENA
#define BIAS .00012
#else
#define BIAS .0006
#endif
// One filtered look, for vertices.
float hidden(vec3 p){
 vec3 q=(sunMatrix*vec4(p,1.)).xyz;
 return mix(1.-texture(sunMap,vec3(q.xy,q.z-BIAS)),0.,beyond(q));
}
// Where to ask for a surface that faces 'n': the flatter the sun comes in, the further off it, or it shades itself in stripes.
vec3 lift(vec3 n){
 float l=dot(n,normalize(vec3(sunMatrix[0][2],sunMatrix[1][2],sunMatrix[2][2])));
 return n*(.03+2.1*sqrt(max(0.,1.-l*l))*sunTexel/length(vec3(sunMatrix[0][0],sunMatrix[1][0],sunMatrix[2][0])));
}
// A few looks side by side, each blended from four neighbours: together a soft edge without any grain.
float hiddenSoft(vec3 p){
 vec3 q=(sunMatrix*vec4(p,1.)).xyz;
 float far=beyond(q);
 if(far>=1.)return 0.;
 float s=0.,z=q.z-BIAS,u=sunTexel;
 #define LOOK(x,y) s+=texture(sunMap,vec3(q.xy+u*vec2(x,y),z));
 #if TAPS < 4
 LOOK(-.86,-.5)LOOK(.86,-.5)LOOK(0.,1.)
 #elif TAPS == 4
 LOOK(-.35,-.95)LOOK(.95,-.35)LOOK(.35,.95)LOOK(-.95,.35)
 #elif TAPS == 5
 LOOK(0.,0.)LOOK(-.5,-1.35)LOOK(1.35,-.5)LOOK(.5,1.35)LOOK(-1.35,.5)
 #else
 LOOK(0.,0.)LOOK(1.6,0.)LOOK(.8,1.39)LOOK(-.8,1.39)LOOK(-1.6,0.)LOOK(-.8,-1.39)LOOK(.8,-1.39)
 #endif
 return (1.-s/float(TAPS))*(1.-far);
}
// Ground and grass: the painted shade stays as soft contact under what casts.
float dusk(vec3 p,float real){
 float far=beyond((sunMatrix*vec4(p,1.)).xyz);
 return mix(max(real*.94,baked(p.xz)*.42),baked(p.xz),far);
}
`
