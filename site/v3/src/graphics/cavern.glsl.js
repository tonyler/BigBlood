import { D, PLACES, W } from '../world/under.js'

// Where a place of the world lies on the maps of the caves, see under.js.
// They lie side by side there: the highest mountain, the hill in the north, the one in the west, and all the rest.
const [ALL, WEST, NORTH, HORN] = PLACES, f = v => `(${v.toFixed(1)})`
const pick = (p, of) => `(${p}.y<0.?(${p}.x>${f(HORN.x0 - 40)}?${f(of(HORN))}:${f(of(NORTH))}):${p}.x<-400.?${f(of(WEST))}:${f(of(ALL))})`
export const inRealm = p => `(${PLACES.map(o => `${p}.x>${f(o.x0)}&&${p}.x<${f(o.x1)}&&${p}.y>${f(o.z0)}&&${p}.y<${f(o.z1)}`).join('||')})`
export const onMap = p => `vec2((${p}.y-${pick(p, o => o.z0)}+.5)/${f(D)},(${p}.x-${pick(p, o => o.x0 - o.col)}+.5)/${f(W)})`

// How much light falls on a place down there: from the sky, from the lamps, from a flame in the paw,
// from what others carry and from the front of what one drives. `p` in the world, `v` as the eye sees it.
export const cavern = /* glsl */`
uniform sampler2D caves,cavelight;
uniform float dug,flame;
uniform vec4 beam,beamway,torches[4];
vec3 cavern(vec3 p,vec3 v,vec4 t){
 vec3 l=vec3(.034,.038,.064)+t.g*vec3(1.03,1.,.96)+texture(cavelight,${onMap('p.xz')}).rgb*mix(1.,.32,smoothstep(3.,15.,p.y-t.a));
 if(flame>0.){
  vec3 d=v-lamp.xyz;float r=length(d),aim=smoothstep(.45,.96,-normalize(v).z);
  l+=vec3(1.12,.84,.54)*flame*pow(max(0.,1.-r/24.),2.)*(.55+.45*aim)*1.5/(1.+.018*r*r);
 }
 for(int i=0;i<4;i++)if(torches[i].w>0.){float r=distance(v,torches[i].xyz);l+=vec3(1.1,.84,.56)*torches[i].w*pow(max(0.,1.-r/15.),2.)*1.2/(1.+.02*r*r);}
 if(beam.w>0.){
  vec3 d=v-beam.xyz;float r=length(d),a=dot(d/max(r,.01),beamway.xyz);
  l+=vec3(1.1,1.02,.82)*beam.w*(smoothstep(.72,.96,a)*1.25/(1.+pow(r/30.,2.))+.35*pow(max(0.,1.-r/9.),2.));
 }
 return min(l,1.2);
}`
