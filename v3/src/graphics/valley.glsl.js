import { HALF } from '../world/terrain.js'
import { SNOWLINE, WHITE } from '../world/lands.js'
import { ROOF } from '../game/cars.js'
import { brush, shadow } from './paint.js'
import { GROWS } from './models.js'
import { inRealm, onMap } from './cavern.glsl.js'
import { RADIUS, rounded } from './globe.js'

// ---- Where things are ------------------------------------------------------
const place = /* glsl */`
uniform vec3 eye;
uniform bool mirrored;
uniform float waterY;
${rounded}
vec4 project(vec3 world){
 if(mirrored)world.y=2.*waterY-world.y;
 return seen(rounded(world));
}
`
// What the far woods and the plants near by share. `grown`: the squares that have been planted, 1 each;
// `hand`: how far out those are drawn, and where the far woods end. Returns how much of a far tree is
// there; it goes once the real one, which grows inside it, is as big. FAR: the part of that way it is drawn for.
const handing = /* glsl */`
#ifndef FAR
#define FAR 1.
#endif
uniform sampler2D grown;
uniform vec2 hand;
float afar(vec2 p){
 float d=distance(p,eye.xz),live=texelFetch(grown,ivec2(clamp((p+2000.)*.02,0.,79.)),0).r;
 return (1.-live*(1.-smoothstep(hand.x-44.,hand.x-22.,d)))*(1.-smoothstep(hand.y*FAR*.84,hand.y*FAR,d));
}
`
// Mesh memory runs along z first. Interpolate the actual diagonal.
const footing = /* glsl */`
uniform highp sampler2D land;
float groundAt(vec2 xz){
 vec2 q=xz.yx+${HALF}.;
 // Beyond the valley a blade stands where its tuft does.
 if(max(abs(xz.x),abs(xz.y))>${HALF - 1}.)return base.y+.045;
 ivec2 cell=ivec2(floor(q));
 vec2 f=fract(q);
 float z=texelFetch(land,cell+ivec2(1,0),0).r;
 float x=texelFetch(land,cell+ivec2(0,1),0).r;
 if(f.x+f.y<1.)return texelFetch(land,cell,0).r*(1.-f.x-f.y)+dot(f,vec2(z,x));
 return texelFetch(land,cell+1,0).r*(f.x+f.y-1.)+dot(1.-f,vec2(x,z));
}
`
// What stands in the fields parts for whoever walks there: round the feet, and along the line from the eye to
// them, so that one always sees whom one follows. `feet`: x, z, their ground, and how far that line counts.
const yielding = /* glsl */`
uniform vec4 feet;
vec3 yielding(vec3 p,vec3 root){
 vec2 to=eye.xz-feet.xy,off=root.xz-feet.xy;
 float t=feet.w*clamp(dot(off,to)/(dot(to,to)+.01),0.,1.);
 off-=t*to;
 float d=length(off),high=p.y-root.y,part=(1.-smoothstep(.28,mix(.95,1.35,min(1.,t*3.)),d))*(1.-smoothstep(1.2,2.6,feet.z-root.y))*(1.-step(.99,t)*smoothstep(.0,3.,length(root.xz-eye.xz)));
 if(part<=0.)return p;
 p.xz+=off/max(.08,d)*high*.75*part;
 p.y=root.y+high*(1.-(t>.02?.88:.62)*part);
 return p;
}
`
const finish = /* glsl */`
#ifdef CAST
 gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
#else
 gl_Position=project(world);
#endif
`
// Leaves, grass, earth and water end at a car's walls. `cab` turns the valley into the car's own
// directions; the lines are ROOF in game/cars.js, its lengths run to the back.
const cabin = /* glsl */`
uniform mat4 cab;
uniform float cabs;
bool inCab(vec3 p){
 if(cabs<.5)return false;
 vec3 q=(cab*vec4(p,1.)).xyz;
 float back=q.z-(${ROOF.at}),top=${ROOF.peak}-(back<0.?-back*${ROOF.fall}:back*${ROOF.rise})-.02;
 return q.y>.33&&q.y<top&&abs(q.z)<2.17&&abs(q.x)<(q.y<1.?.9:.92-.36*(q.y-1.));
}
`
// Where snow lies: high up, and round the village that wants it. terrain.js has the same rule for the feet.
// `grain`: how ragged its edge is, about half a metre to either side for each tenth.
const frosty = /* glsl */`
float frosted(vec3 p,float up,float grain){return max(smoothstep(${SNOWLINE.toFixed(1)},${(SNOWLINE + 3).toFixed(1)},p.y+grain*16.+up*5.),smoothstep(${WHITE[3].toFixed(1)},${(WHITE[2] + 8).toFixed(1)},length(p.xz-vec2(${WHITE[0].toFixed(1)},${WHITE[1].toFixed(1)}))+grain*26.));}
`
// What lies outside the valley. `lay`: how much sand, jungle, woods (a half: green, all: autumn), and how near a way is.
// The valley's rim is painted with the same brush, so there is no line between the two.
// Rock, and how snow and grass end on it. The borders are ragged like the edge of a dry brush, and
// nothing follows the triangles of the ground.
const alpine = /* glsl */`
float ragged(vec2 p){return .46*(paint(p*.29)-.5)+.34*(paint(p*1.17+3.)-.5)+.20*(paint(p*4.7)-.5);}
// How far stone stands out at a place on a steep side; q runs along the slope and up. Gullies come
// down it, and here and there a bed of harder stone runs across.
float carved(vec2 q){
 float lie=q.y+3.4*paint(q*vec2(.07,.05)+7.)+.30*q.x*(paint(vec2(q.x*.03,2.))-.5);
 float gully=1.-abs(2.*paint(vec2(q.x*.115+.06*q.y,q.y*.05)+11.)-1.);
 float bed=fract(lie*.21),much=smoothstep(.46,.66,paint(q*vec2(.045,.11)+21.));
 return 1.05*(1.-gully*gully)+.26*much*smoothstep(0.,.14,bed)*(1.-.8*bed);
}
// Stone breaks in blocks. x: how a block leans to the light, y: how far its edge is.
vec2 blocks(vec2 q){
 vec2 i=floor(q-.5),best=vec2(0),lean=vec2(0);float one=9.,two=9.;
 for(int a=0;a<4;a++){
  vec2 c=i+vec2(a&1,a>>1);vec4 roll=dice(c);vec2 o=c+.5+.62*(roll.rg-.5)-q;
  float l=dot(o,o);
  if(l<one){two=one;one=l;best=c;lean=roll.ba-.5;}else if(l<two)two=l;
 }
 return vec2(lean.x+.7*dot(lean,q-best-.5),sqrt(two)-sqrt(one));
}
// Stone in the light. n: which way the slope looks, warm: the colour of the land it lies in.
// Hands back in ledge how much of a shelf the place is, where earth stays and grass takes hold.
vec3 stony(vec3 w,vec3 n,vec3 warm,float d,out float ledge){
 float close=1.-smoothstep(40.,130.,d),fine=1.-smoothstep(14.,60.,d),turn_=smoothstep(.38,.62,abs(n.z)/max(.001,abs(n.x)+abs(n.z)));
 float h=0.,lit=0.,skin=0.,rift=0.;
 // Two views from the side, laid over each other where the slope turns the corner.
 for(int i=0;i<2;i++){
  float much=i==0?turn_:1.-turn_;
  if(much<=0.)continue;
  vec2 q=i==0?w.xy:w.zy,to=normalize(i==0?sun.xy:sun.zy)*(.34+.004*d);
  float a=carved(q);
  h+=much*a;lit+=much*(a-carved(q+to));
  // The edges of the blocks wander, so that none of them is ruled.
  vec2 bent=q+1.5*vec2(paint(q*.31),paint(q*.31+5.))+vec2(.25*q.y,0.),big=blocks(bent*vec2(.27,.105));
  float open_=smoothstep(.54,.76,paint(q*vec2(.13,.09)+31.));
  lit+=much*.80*big.x;rift+=much*.42*open_*smoothstep(.25,-.35,big.x)*(1.-smoothstep(.0,.07,big.y));
  if(close>0.){
   vec2 small=blocks(bent*vec2(.95,.38)+3.);
   lit+=much*close*.55*small.x;rift+=much*close*.36*open_*smoothstep(.25,-.35,small.x)*(1.-smoothstep(.0,.09,small.y));
  }
  skin+=much*(.6*texture(surface,q*.16).a+.4*texture(surface,q.yx*.57+.3).a);
 }
 ledge=h;
 float l=dot(n,sun)+1.15*lit*(1.-.35*smoothstep(60.,240.,d))+.42*(skin-.5)-.22*rift;
 // Beds of different stone: ochre, grey and a rosy one, stained where water runs down.
 float bed=paint(vec2(w.y*.31+1.4*paint(w.xz*.05),paint(w.xz*.012)*4.)),patch_=paint(w.xz*.045+w.y*.03);
 vec3 base=mix(warm,mix(vec3(.665,.640,.625),vec3(.790,.625,.520),smoothstep(.35,.75,patch_)),.30+.45*smoothstep(.30,.70,bed));
 base*=.90+.16*bed+.22*(skin-.5);
 vec3 c=mix(base*vec3(.47,.49,.66),base*vec3(.70,.69,.78),smoothstep(-.34,.10,l));
 c=mix(c,base*vec3(.93,.88,.86),smoothstep(.04,.40,l));
 c=mix(c,base*vec3(1.17,1.09,.96),smoothstep(.42,.86,l));
 // Dark in the depth of a gully, paler on worn edges.
 c*=mix(vec3(.70,.70,.79),vec3(1.05),smoothstep(.05,.85,h))*(1.-.26*rift);
 // Lichen, close by.
 float lichen=smoothstep(.60,.74,paint(w.xz*1.3+w.y*.9)*.6+paint(w.xz*4.1-w.y*2.7)*.4)*fine;
 return mix(c,mix(vec3(.62,.64,.45),vec3(.80,.70,.38),patch_)*(.62+.48*smoothstep(0.,.6,l)),.45*lichen);
}
// Snow: drifts the wind has combed, blue in their lee, warm where the sun lies on them. worn: a trodden way.
vec3 snowy(vec3 w,vec3 soft,float worn,float d){
 vec2 p=w.xz,q=vec2(dot(p,vec2(.83,.56)),dot(p,vec2(-.56,.83))),to=vec2(.42,-.90);
 q.x+=1.6*paint(p*.11);
 // Each relief is one look at a height and one a step towards the sun.
 vec2 a=q*vec2(.10,.23);
 float big=paint(a)-paint(a+to*.34),near_=1.-smoothstep(30.,95.,d),fine=1.-smoothstep(9.,30.,d),comb=0.,crust=0.;
 if(near_>0.){
  vec2 b=q*vec2(.36,1.45)+vec2(0.,.8*paint(q*.7));
  comb=(paint(b)-paint(b+to*.30))*near_*(1.-.75*worn);
 }
 if(fine>0.){
  vec2 e=worn>.5?p*3.1:p*5.5;
  crust=(paint(e)-paint(e+vec2(.33,-.20)))*fine*smoothstep(0.,.3,abs(worn-.5));
 }
 float l=dot(normalize(soft),sun)-1.05*big-.95*comb-mix(.20,.62,worn)*crust;
 // Tones laid over each other, with soft but visible edges; the shade has two of its own.
 vec3 c=mix(vec3(.42,.485,.755),vec3(.575,.625,.845),smoothstep(-.38,-.06,l));
 c=mix(c,vec3(.735,.765,.905),smoothstep(.06,.30,l));
 c=mix(c,vec3(.925,.905,.93),smoothstep(.34,.50,l));
 c=mix(c,vec3(1.,.965,.895),smoothstep(.56,.74,l));
 // Glazed patches where the wind has swept the powder off.
 float ice=smoothstep(.62,.72,paint(q*vec2(.17,.42)+9.)+.10*(paint(p*2.3)-.5));
 c=mix(c,c*vec3(.86,.95,1.02),.75*ice*(1.-worn));
 // A trodden way is pressed, greyer, with a little earth carried in.
 if(worn>0.){
  float dirt=smoothstep(.60,.80,paint(p*1.9+4.)*.6+paint(p*7.)*.4);
  c=mix(c,c*vec3(.86,.89,.96),worn);
  c=mix(c,vec3(.60,.52,.50),.34*worn*dirt);
 }
 vec2 glint=floor(p*70.);
 if(d<15.)c+=.5*step(.9965,hash(glint))*(1.-smoothstep(.12,.42,length(fract(p*70.)-.5)))*(1.-smoothstep(5.,15.,d))*(.5+.5*sin(hash(glint+7.)*40.+d*4.));
 return c;
}
`
const outland = /* glsl */`
${alpine}
vec3 outland(vec3 w,vec3 soft,vec4 lay,vec4 fine,vec4 broad,float d){
 vec2 p=w.xz;
 float edge=.5*(paint(p*.0065)-.5)*smoothstep(40.,260.,d),far=smoothstep(30.,160.,d),grass=mix(fine.r,broad.r,.35),soil=mix(fine.g,broad.g,.22);
 float field=meadowField(p),drift=paint(p*.021)*.6+paint(p*.06)*.4;
 float light=dot(soft,sun);
 vec3 meadow=meadowColor(field);
 vec3 lawn=mix(meadow*vec3(.50,.62,.46),meadow*vec3(1.10,1.09,.90),smoothstep(.16,.50,grass));
 lawn=mix(lawn,mix(vec3(.72,.80,.31),vec3(1.,.839,.373),smoothstep(.39,.76,field)),.55*smoothstep(.55,.82,grass));
 // The floor of the jungle; far away the treetops themselves.
 vec3 lush=mix(vec3(.13,.235,.10),vec3(.40,.545,.17),smoothstep(.18,.72,grass*.7+.3*drift));
 float tops=paint(p*.19)*.6+paint(p*.47+7.)*.4;
 lush=mix(lush,mix(vec3(.10,.21,.12),vec3(.42,.57,.19),smoothstep(.30,.68,tops+.25*(light-.4))),smoothstep(90.,230.,d));
 float wild_=smoothstep(.30,.62,lay.g+.22*(drift-.5)+edge);
 // The floor of the woods: moss in cushions between fallen leaves; far away the treetops here too.
 float wood_=smoothstep(.10,.36,lay.b+.16*(drift-.5)),fall=smoothstep(.58,.86,lay.b+.14*(drift-.5));
 if(wood_>0.){
  float cushion=smoothstep(.42,.60,paint(p*.34)*.6+paint(p*1.3)*.25+.5*(grass-.4)),bits=smoothstep(.40,.74,soil);
  vec3 moss=mix(vec3(.135,.225,.085),vec3(.47,.56,.17),smoothstep(.16,.74,grass)),litter=mix(vec3(.235,.165,.105),mix(vec3(.60,.42,.22),vec3(.86,.45,.15),fall),bits);
  vec3 under=mix(litter,moss,cushion*(1.-.55*fall));
  vec3 crown=mix(mix(vec3(.12,.21,.13),vec3(.27,.12,.08),fall),mix(vec3(.46,.55,.20),vec3(.84,.46,.16),fall),smoothstep(.30,.68,tops+.25*(light-.4)));
  lawn=mix(lawn,mix(under,crown,smoothstep(90.,230.,d)),wood_);
 }
 vec3 c=mix(lawn,lush,wild_)*(.74+.42*light);
 // Sand: ripples of the wind close by, mauve shade on the lee of the dunes.
 float sandy=smoothstep(.36,.60,lay.r+.24*(drift-.5)+edge+.16*(grass-.45)*(1.-far));
 if(sandy>0.){
  float bent=dot(p,vec2(1.9,.7))+2.2*paint(p*.16)+.8*paint(p*.7),near_=(1.-smoothstep(9.,46.,d))*smoothstep(1.2,3.4,w.y);
  float ripple=sin(bent*3.4),l=light+.13*ripple*near_+.08*(soil-.5)*(1.-far);
  vec3 dune=mix(vec3(.60,.445,.47),mix(vec3(.90,.70,.47),vec3(1.,.875,.64),smoothstep(.34,.80,l)),smoothstep(-.02,.30,l));
  dune*=.90+.20*soil*(1.-far)+.08*drift;
  // Dark and firm where the water was.
  dune*=mix(vec3(.60,.62,.64),vec3(1),smoothstep(.10,.75,w.y+.35*(drift-.5)));
  c=mix(c,dune,sandy);
 }
 // Stone where it is too steep for anything else.
 float rag=ragged(p);
 if(soft.y<.94){
  float ledge;
  vec3 stone=stony(w,soft,mix(vec3(.765,.665,.545),vec3(.83,.61,.43),clamp(lay.r*1.4,0.,1.)),d,ledge);
  float hard=smoothstep(.86,.74,soft.y+.16*rag+.10*(ledge-.7)+.02*lay.r)*(1.-.75*sandy);
  // Moss and creepers hang over the cliffs of the jungle.
  stone=mix(stone,lush*(.7+.5*light),wild_*smoothstep(.45,.95,ledge+.5*rag));
  c=mix(c,stone,hard);
 }
 float white=frosted(w,soft.y,rag),trod=smoothstep(.44,.56,lay.a+.10*(soil-.5));
 if(white>0.)c=mix(c,snowy(w,soft,trod,d),white*smoothstep(.56,.66,soft.y+.16*rag));
 // The ways out: trodden earth, or a firm track in the sand. A course is wider: wheels wore two ruts in it, and between them grows what grows beside it.
 float ruts=smoothstep(.06,.015,abs(lay.a-.765+.03*(drift-.5)));
 // Nothing is trodden where the ground breaks off.
 trod*=smoothstep(.60,.80,soft.y)*(1.-.62*smoothstep(.79,.86,lay.a+.16*(grass-.45)));
 if(trod>0.)c=mix(c,mix(vec3(.90,.725,.50),vec3(.93,.76,.55),sandy)*(.44+1.02*soil)*(.80+.34*light)*(1.-.10*(1.-smoothstep(.03,.07,abs(lay.a-.60))))*(1.-.24*ruts),trod*(1.-white));
 return c;
}
`
export const groundVert = /* glsl */`
in vec4 lay;
${place}
out vec3 world,vNormal;
out vec4 vLay;
void main(){
 world=position;vNormal=normal;vLay=lay;
 gl_Position=project(world);
}`
// Under the sea the ground gives way a little with distance, or the two would flicker.
export const landVert = groundVert.replace('gl_Position=project(world);', ' vec3 at=world;if(at.y<0.)at.y-=.0000022*dot(at-eye,at-eye);gl_Position=project(at);')
export const landFrag = /* glsl */`
in vec3 world,vNormal;
in vec4 vLay;
uniform vec3 eye;
uniform sampler2D surface,caves;
uniform float dug;
out vec4 color;
${brush}
${shadow}
${frosty}
${outland}
void main(){
 vec2 p=world.xz;
 #ifdef DUG
 // Where one can go down there is no land.
 vec3 face=cross(dFdx(world),dFdy(world));
 if(dug>0.&&distance(world,eye)<410.&&${inRealm('p')}){
  float hole=texture(caves,${onMap('p')}).r;
  // Nor do the aprons of its tiles hang down into a mouth.
  if(hole>0.||hole>-1.6&&abs(face.y)<.12*length(face))discard;
 }
 #endif
 float d=distance(world,eye);
 vec3 c=outland(world,normalize(vNormal),vLay,texture(surface,p*.42),texture(surface,mat2(.8,-.6,.6,.8)*p*.137),d);
 c*=mix(vec3(1),vec3(.45,.484,.653),d<90.?hiddenSoft(world+vec3(0,.03,0))*.94:0.);
 color=vec4(air(c,world,eye),0.);
}`
export const seaVert = /* glsl */`
${place}
out vec3 world;
out float depth;
void main(){
 depth=-position.y;
 world=vec3(position.x,0.,position.z);
 gl_Position=project(world);
}`
export const seaFrag = /* glsl */`
in vec3 world;
in float depth;
uniform vec3 eye;
uniform float clock;
uniform vec4 tracks[6];
uniform vec2 roll;
out vec4 color;
${cabin}
${brush}
${shadow}
void main(){
 if(depth<-.03||inCab(world))discard;
 // Whoever goes round the world takes the waves along, see game/round.js.
 vec2 p=world.xz+roll;
 vec3 ray=normalize(world-eye);
 float d=distance(world,eye),calm=1.-smoothstep(40.,420.,d),level=eye.y<world.y?-1.:1.;
 vec2 wave=(vec2(paint(p*vec2(1.1,2.6)+clock*.42),paint(p*vec2(2.7,1.2)-clock*.47))-.5)*.75*calm;
 wave+=(vec2(paint(p*.17+clock*.13),paint(p.yx*.15-clock*.11))-.5)*.62;
 float rings=0.;
 for(int i=0;i<6;i++){
  vec2 offset=world.xz-tracks[i].xy;
  float age=tracks[i].z,phase=length(offset)-age*1.84,wake=tracks[i].w*(1.-smoothstep(.47,1.,age))*exp(-phase*phase*46.);
  wave+=offset/max(.05,length(offset))*wake*sin(phase*29.)*.42;
  rings+=wake*max(0.,cos(phase*29.));
 }
 // Pale over the sand, green, then blue; darker fields drift far out.
 vec3 bed=mix(vec3(.62,.86,.70),vec3(.17,.60,.62),smoothstep(.05,1.5,depth+.25*wave.x));
 bed=mix(bed,vec3(.055,.35,.47),smoothstep(1.2,5.5,depth+wave.y));
 bed=mix(bed,vec3(.045,.235,.40),smoothstep(5.,17.,depth));
 bed*=1.+.10*(paint(p*.018+clock*.01)-.5)+.30*wave.x*(1.-calm*.5);
 float fresnel=pow(1.-abs(ray.y),4.);
 vec3 c=mix(bed,mix(vec3(.50,.70,.80),vec3(.80,.80,.74),smoothstep(.5,1.,fresnel)),.10+.52*fresnel);
 // Close by the light breaks on the small ripples too.
 vec2 small=(vec2(paint(p*vec2(5.1,8.3)+clock*.9),paint(p*vec2(8.7,5.3)-clock*.8))-.5)*(1.-smoothstep(4.,26.,d));
 vec3 n=normalize(vec3(wave.x*.5+small.x*.9,1.,wave.y*.5+small.y*.9));
 c+=vec3(1.,.90,.66)*smoothstep(.962,.994,dot(reflect(ray,n),sun))*.75;
 float sparkle=smoothstep(.34,.46,wave.x+.3*wave.y)*smoothstep(.4,.7,paint(p*vec2(1.6,7.)+clock*.68));
 c+=vec3(.99,.92,.72)*(.30*sparkle*calm+.21*rings);
 // Rollers run up the beach and leave lace behind.
 float froth=paint(p*1.7+wave)*.55+paint(p*5.3-wave*2.)*.45,set_=paint(p*.045)*5.;
 float roll_=sin(depth*4.6+clock*.95+set_),crest=smoothstep(.80,.97,roll_-.35*(froth-.4))*(1.-smoothstep(.9,2.1,depth));
 float web=abs(paint(p*2.3+wave*1.5)-.5)*2.+.5*abs(paint(p*6.1-wave)-.5);
 float lace=smoothstep(.20+.09*roll_,.0,depth-.05*froth)*(1.-smoothstep(.10,.30,web));
 lace=max(lace,smoothstep(.045,.012,abs(depth-.07-.05*roll_-.05*froth)));
 float foam=max(crest*smoothstep(.22,.55,froth),lace)*(1.-smoothstep(260.,620.,d));
 c=mix(c,vec3(1.,.985,.93),clamp(foam,0.,1.)*.88);
 c*=mix(vec3(1),vec3(.62,.68,.80),d<60.?hiddenSoft(world)*.8:0.);
 // Near by one sees the bottom through it.
 float clear=(1.-smoothstep(.0,2.6,depth))*(1.-fresnel)*(1.-smoothstep(60.,300.,d))*.62*(1.-foam);
 color=vec4(air(c,world,eye),level<0.?.86:1.-clear);
}`
export const skyVert = /* glsl */`
${place}
out vec3 world;
void main(){
 world=eye+position*1550.;
 gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
}`

// Crowns and bushes: cards of drawn leaves seated around a dark leafy core. What is behind the dot of
// shape.z tells how far it has turned into its next plainer shape, see LEAVES in models.js.
export const leafVert = /* glsl */`
in vec4 base,shape,seat;
in vec2 bend;
uniform float clock;
${place}
${shadow}
const vec3 sunward=vec3(.74695,.55587,-.36479);
out vec3 world,vNormal;
out vec2 at;
out float dark;
flat out float tint,cell,deep;
void main(){
 tint=shape.w;
 bool bush=floor(shape.z)==17.,fir=!bush&&tint<0.,core=seat.w==0.;
 float turned=fract(shape.z),own=fract(position.z),wide=position.z<1.?seat.w+${GROWS}*turned:seat.w*(1.-turned);
 vec3 radii=vec3(base.w,shape.xy),axis=core?mix(position,seat.xyz,turned):seat.xyz;
 float spin=tint*37.+base.x*3.1+base.z*1.7;
 axis.xz=mat2(cos(spin),-sin(spin),sin(spin),cos(spin))*axis.xz;
 vec3 anchor=axis;
 anchor.xz*=1.+.15*sin(8.*axis.y+axis.x*3.+tint*26.);
 anchor.y+=.13*sin(axis.z*5.+axis.x*3.+tint*43.);
 anchor*=1.+.115*sin(dot(axis,vec3(7,8,2))+tint*31.);
 if(fir)anchor.xz*=.84-.5*axis.y;
 // Poplars are smooth spindles.
 bool poplar=tint>1.3&&tint<3.;
 if(poplar)anchor=axis*vec3(1.02-.25*axis.y,1.,1.02-.25*axis.y);
 vec3 local=anchor*radii*(core?(fir?.62:.78):fir?.80:.84);
 deep=core?1.:0.;
 // From 4 on: birch, from 6: pine, from 8: maple, from 10: the broad leaves of the jungle.
 cell=core?7.:bush||tint>=10.?3.:fir?2.:tint>1.3&&tint<8.?1.:0.;
#ifdef CAST
 vec3 look=sunward;
#else
 vec3 viewer=eye;
 if(mirrored)viewer.y=2.*waterY-viewer.y;
 vec3 look=normalize(viewer-base.xyz-local);
#endif
 vec3 across=normalize(cross(vec3(0,1,0),look)+vec3(1e-4,0,0)),up=cross(look,across);
 vNormal=axis;
 if(core){
  at=.5+.46*vec2(dot(axis,across),-dot(axis,up));
 }else{
  float roll=fract(own*7.3+tint*13.),half_=wide*(poplar?radii.x*1.05:(radii.x+radii.y+radii.z)/3.)*(.86+.3*roll);
  // Seats well behind the core are never seen; on the way there they get smaller.
  half_*=smoothstep(-.62,-.36,dot(normalize(axis),look));
  if(fir){
   vec3 out_=normalize(vec3(axis.x,0,axis.z)+vec3(1e-4,0,0));
   up=normalize(out_+vec3(0,-.42-.3*axis.y,0));
   across=normalize(cross(up,look)+vec3(0,1e-3,0));
   half_*=radii.x*(1.08-.42*axis.y)*3./(radii.x+radii.y+radii.z);
   local-=up*half_*.45;
   across*=.8;
  }else if(bush&&own<.17){
   // Fern fronds arch out between the leaves.
   cell=6.;
   up=normalize(axis*.9+vec3(0,.75,0));
   across=normalize(cross(up,look));
   half_*=1.02;
   local+=up*half_*.3;
  }else{
   vec3 face=normalize(look+axis*.5);
   across=normalize(cross(vec3(0,1,0),face)+vec3(1e-4,0,0));up=cross(face,across);
   float turn=(own-.5)*2.;
   vec3 a=across*cos(turn)+up*sin(turn);
   up=up*cos(turn)-across*sin(turn);across=a;
  }
  float gust=sin(clock*1.72-dot(base.xz,vec2(.89,.41))+own*9.);
  up+=across*.055*gust;
  vec3 off=(across*position.x+up*position.y);
  local+=off*half_;
  vNormal=normalize(axis+off*.42);
  at=vec2(.5+.5*position.x,.5-.5*position.y);
 }
 local.x+=.033*sin(clock*1.25+base.x+axis.y)*max(0.,axis.y+.45);
 world=base.xyz+local;
 if(bush){
  float f=smoothstep(-1.,1.35,local.y/shape.x);
  world.xz+=bend*shape.x*f*.94;
  world.y-=length(bend)*shape.x*f*.34;
 }
 at=(vec2(mod(cell,4.),floor(cell*.25))+clamp(at,.004,.996))/vec2(4,2);
 dark=0.;
#ifndef CAST
 dark=hidden(world+sunward*(.25+.3*base.w)+axis*.08);
#endif
${finish}
}`

// Trunks, limbs, roots, logs and fence wood: round timber along an axis.
export const barkVert = /* glsl */`
in vec4 base,shape;
${place}
#ifdef FAR
${handing}
#endif
out vec3 world,vNormal;
out vec2 at;
out float cap,rise;
flat out float kind,tint;
void main(){
 kind=shape.z;tint=shape.w;
 float along=position.y,t=along*.5+.5,turn=position.x*6.28318,wide=base.w,taper=1.;
 vec3 span=vec3(0,shape.x,0);
 bool wood=kind==10.||kind==11.;
 if(kind==8.){span=vec3(sin(shape.x)*shape.y,tint,cos(shape.x)*shape.y);tint=shape.x;}
 if(kind==10.){span=vec3(0,tint,shape.y);tint=base.y*7.;}
 if(kind==6.){span=vec3(base.w,shape.xy);wide=.15*shape.x;taper=mix(1.25,.42,t);}
 if(kind==15.){span=vec3(base.w,-shape.x,shape.y);wide=.42*length(shape.xy)*.5+.06;taper=mix(1.25,.3,t);}
 if(kind==2.)taper=(1.-.2*along)*(1.-.3*smoothstep(.45,1.,along));
 if(kind==6.||kind==15.){
  float fade=1.-smoothstep(24.,44.,distance(eye.xz,base.xz));
  along=mix(-1.,along,fade);wide*=smoothstep(0.,.3,fade);
 }
 float size=length(span);
 vec3 a=span/size,side=normalize(cross(a,abs(a.y)>.9?vec3(0,0,1):vec3(0,1,0))),top=cross(a,side);
 vec3 round=side*cos(turn)+top*sin(turn);
 float r=wide*taper;
 if(!wood)r*=1.+.07*sin(turn*4.+along*3.+tint*40.)+.035*sin(turn*7.-along*8.+tint*11.);
 else r*=1.+.10*cos(turn*4.)+.05*sin(along*7.+tint*9.+base.z);
 if(kind==2.){
  // The foot swells towards each root.
  float flare=1.-smoothstep(-.80,-.22,along);
  r*=1.+flare*(tint>1.9&&tint<10.?.30:.52+.26*cos(4.*(atan(round.x,round.z)-tint*9.)));
 }
 cap=position.z;
 if(cap<1.)r=0.;
 vec3 local=span*along+round*r;
 if(cap<2.)local+=a*sign(along)*(1.-cap)*wide*.06;
 if(kind==15.)local.y-=shape.x*.55*sin(t*3.14159);
 if(kind==6.)local+=(side*sin(tint*33.+base.x)+top*cos(tint*21.))*.16*size*sin(t*3.14159);
 if(kind==2.){
  // The tall trees of the woods and the jungle stand straighter.
  float lean=tint>3.5?.4:1.;
  local.x+=lean*local.y*.105*sin(33.*tint);
  local.x+=lean*.12*shape.x*sin(tint*17.)*(along*along-.3);
 }
 vNormal=cap<2.?a*sign(position.y):round;
 float laps=max(1.,floor(wide*6.+.5));
 at=vec2(position.x*laps+tint*3.,along*size*laps/(6.28318*max(wide,.04))*(wood?.12:.62)+tint*7.);
 rise=kind==2.?(along+1.)*shape.x:9.;
 world=base.xyz+local;
#ifdef FAR
 float much=afar(base.xz);
 world=vec3(base.x,base.y-shape.x,base.z)+(local+vec3(0,shape.x,0))*vec3(much,1,much);
#endif
${finish}
#ifdef FAR
 if(much<.05)gl_Position=vec4(0,0,-2,1);
#endif
}`

// Cut boulders. Flat faces take the light in planes; worn edges are paler.
export const rockVert = /* glsl */`
in float worn;
in vec4 base,shape;
${place}
out vec3 world,vNormal;
out float edge,tip;
flat out float tint;
void main(){
 tint=shape.w;edge=worn;tip=position.y;
 float a=tint*13.+base.x*2.7;
 mat2 turn=mat2(cos(a),-sin(a),sin(a),cos(a));
 vec3 radii=vec3(base.w,shape.x*1.12,shape.y),local=position,n=normal;
 // Lean, so that no two stand alike.
 float lean=.22*sin(a*3.);
 local.y+=lean*local.x;n.x-=lean*n.y;
 local.xz=turn*local.xz;n.xz=turn*n.xz;
 vNormal=normalize(n/radii);
 world=base.xyz+local*radii;
${finish}
}`

// Pads, blossoms and ears grow from one unit ball.
export const solidVert = /* glsl */`
in vec4 base,shape;
in vec2 bend;
uniform float clock;
${place}
out vec3 world,vNormal;
flat out float kind,tint;
out float tip,vein;
void main(){
 vec3 pos=position,radii=vec3(base.w,shape.xy),local=pos*radii;
 kind=shape.z;tint=shape.w;tip=0.;vein=0.;
 vNormal=normalize(pos/radii);
 if(kind==12.){
  tip=length(pos.xz);
  vein=atan(pos.x,pos.z)+tint*9.;
  local.y+=.017*sin(vein*5.)*tip+.022*smoothstep(.86,1.,tip)+.012*sin(clock+base.x);
 }
 if(kind==13.&&tint>=0.){
  local.xz=mat2(cos(tint),-sin(tint),sin(tint),cos(tint))*local.xz;
  local.y+=pos.z*.043+.014*pos.x*pos.x;
  tip=pos.z*.5+.5;
  vein=pos.x;
 }
 if(kind==14.){
  local.x+=pos.y*.069+.043;
  local.x+=.057*(sin(clock*1.72-dot(base.xz,vec2(.89,.41))))*.79;
  tip=pos.y;
  vein=atan(pos.x,pos.z);
 }
 local*=1.-smoothstep(24.,44.,distance(eye.xz,base.xz));
 world=base.xyz+local;
 if(kind==14.){
  float f=(world.y-base.y+.85)/tint;
  world.xz+=bend*f*f*tint*.64;
  world.y-=length(bend)*f*f*tint*.23;
 }
${finish}
}`

// Crossed cards of drawn grass, thick enough to hide the ground.
export const tuftVert = /* glsl */`
in vec4 base,shape;
in vec2 bend;
uniform float clock;
${place}
${shadow}
${footing}
out vec3 world;
out vec2 at;
out float dark,tip;
flat out float tint,lush;
void main(){
 tint=shape.w;tip=position.y;lush=shape.y-.08;
 float seed=fract(tint*23.7+base.x*3.1),range=length(eye.xz-base.xz),turn=position.z*1.0472+tint*31.+base.z;
 float cover=1.-smoothstep(base.w*.5,base.w*1.12,range);
 vec2 dir=vec2(sin(turn),cos(turn)),foot=base.xz+dir*position.x*(.25+.16*seed)*(.6+.4*cover);
 float path=abs(foot.x-4.8*sin(foot.y*.145)-1.5*sin(foot.y*.31))+9.*smoothstep(54.,58.,abs(foot.y));
 float height=shape.x*(.92+.42*seed+(seed>.9?.3:0.))*cover*mix(.32,1.,smoothstep(1.02,1.9,path));
 float gust=sin(clock*1.72-dot(base.xz,vec2(.89,.41)))+.46*sin(clock*2.47+base.z*1.7);
 world=vec3(foot.x,groundAt(foot)-.02,foot.y);
 dark=dusk(world,hidden(world+vec3(0,.12,0)));
 world.y+=height*tip;
 world.xz+=tip*height*(vec2(.16+.15*gust,.05+.06*gust)+bend*.93);
 world.y-=length(bend)*tip*height*.5;
 // One tuft in ten has gone to seed; half are drawn the other way round.
 float cell=seed>.9?5.:4.,x=fract(seed*31.)>.5?position.x:-position.x;
 at=(vec2(cell-4.,1.)+vec2(clamp(.5+.5*x,.01,.99),.995-.985*tip))/vec2(4,2);
 gl_Position=project(world);
}`

// Three blossoms on stems.
export const flowerVert = /* glsl */`
in vec4 base,shape;
in vec2 part,bend;
uniform float clock;
${place}
${shadow}
${footing}
out vec3 world,vNormal;
out float dark,tip;
flat out vec2 piece;
flat out float tint;
void main(){
 float f=part.x,a=f*2.3+shape.w*40.+base.x,seed=fract(f*.618+shape.w*19.);
 piece=part;tint=fract(shape.w*7.+f*.07);
 float fade=1.-smoothstep(20.,31.,distance(eye.xz,base.xz));
 vec2 dir=vec2(sin(a),cos(a)),root=base.xz+dir*(.05+.15*seed);
 float height=(shape.x*(.95+.35*seed)+.07)*fade;
 float gust=sin(clock*1.72-dot(base.xz,vec2(.89,.41)))+.46*sin(clock*2.47+base.z*1.7+a);
 float u=part.y==0.?position.y:1.;
 vec2 arc=(dir*.2+vec2(.12+.11*gust,.05*gust)+bend*.9)*height;
 world=vec3(root.x,groundAt(root)-.02,root.y);
 dark=dusk(world,hidden(world+vec3(0,height,0)));
 world+=vec3(arc.x*u*u,height*u*(1.-.12*u),arc.y*u*u);
 vec3 up=normalize(vec3(arc.x*1.6,height,arc.y*1.6)+vec3(0,.001,0));
 vNormal=up;tip=u;
 if(part.y==0.){
  vec3 side=normalize(cross(vec3(0,1,0),eye-world));
  world+=side*position.x*.0045;
 }else{
  float size=(.034+.02*seed)*fade;
  vec3 x=normalize(cross(up,vec3(0,0,1))),z=cross(x,up);
  world+=(x*position.x+up*(position.y-.05)+z*position.z)*size;
  tip=length(position.xz);
  vNormal=normalize(up+(x*position.x+z*position.z)*.3);
 }
 gl_Position=project(world);
}`

// Twenty curved ribbons: the nearest blades of a tuft, or a corn plant.
export const ribbonVert = /* glsl */`
in vec4 base,shape;
in vec2 bend;
uniform float clock;
${place}
${shadow}
${footing}
out vec3 world,vNormal;
flat out float kind,tint,lush;
out float tip,vein,dark;
void main(){
 kind=shape.z;tint=shape.w;lush=kind==5.?shape.y-.08:0.;
 int row=int(position.x+.5);
 float j=position.y;
 tip=float(row/2)*.25;
 float side=row==8?0.:(row%2==0?-1.:1.);
 float a=j*2.39996+shape.w*41.+base.x*.71;
 vec2 dir=vec2(sin(a),cos(a));
 vec2 across=vec2(dir.y,-dir.x);
 float seed=fract(j*.61803+shape.w*17.+base.z*.41);
 float range=length(eye.xz-base.xz);
 float gust=sin(clock*1.72-dot(base.xz,vec2(.89,.41)))+.46*sin(clock*2.47+base.z*1.7+a);
 world=base.xyz;
 vec3 normal=vec3(0,1,0);
 vec2 root=base.xz;
 float height=shape.x;
 vein=side;
 if(kind==5.){
  root+=dir*(.025+.233*sqrt(j*.052));
  float edge=abs(root.x-4.8*sin(root.y*.145)-1.5*sin(root.y*.31))+9.*smoothstep(54.,58.,abs(root.y));
  float verge=smoothstep(1.02,1.66,edge+.09*sin(root.y*15.+root.x*6.));
  float cover=(1.-smoothstep(5.,NEAR,range))*verge;
  height*=cover*(.69+.51*seed);
  float turn=a+.85*sin(a*7.)+.3*gust*tip;
  vec2 width=vec2(cos(turn),-sin(turn));
  float radius=(.008+.008*fract(seed*7.7))*(1.-tip*tip)*cover;
  vec2 arc=dir*(.26+.4*seed)+vec2(.3+.23*gust,.07+.08*sin(clock+a));
  vec2 foot=root+width*side*radius*(1.-tip);
  world.xz=root+width*side*radius+height*arc*tip*tip;
  world.y=groundAt(foot)-.012+height*tip*(1.-.2*dot(arc,arc)*tip*tip);
  tint=seed;
  normal=normalize(vec3(width.x*side-arc.x,1.,width.y*side-arc.y));
 }else if(kind==9.){
  // A narrow stalk, arching leaves at successive nodes and a seed head.
  float h=shape.x;
  float u=tip;
  if(j<3.){
   world.xz+=across*side*.021;
   world.y+=u*h;
  }else if(j<15.){
   float f=(j-3.)/12.;
   float spread=.67-.32*f;
   float w=(.022+.061*sin(u*3.14159))*(1.-u*u);
   world.xz+=dir*u*spread+across*w*side;
   world.y+=h*(.085+f*.68)+(.35+.25*f)*u+(.26-.11*f)*sin(u*3.14159);
  }else{
   world.xz+=dir*u*u*.115+across*.012*side;
   world.y+=h*.93+u*(.21+seed*.12);
  }
  world.x+=.057*gust*(world.y-base.y);
  tint=j>=15.?2.:seed;
  tip=(world.y-base.y)/h;
 }
 float f=tip*tip*height;
 world.xz+=bend*f*(kind==9.?.64:.93);
 world.y-=length(bend)*f*(kind==9.?.23:.58);
 vNormal=normal;
 dark=0.;
#ifdef CAST
 gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
#else
 dark=hidden(world+normal*.05);
 if(kind==5.)dark=dusk(vec3(root.x,world.y,root.y),dark);
 gl_Position=project(world);
#endif
}`

// Palms, cacti and big leaves are whole models in one colour a corner.
export const plantVert = /* glsl */`
in vec4 base,shape;
in vec3 tone;
in float sway;
uniform float clock;
${place}
#ifdef CROP
${yielding}
in vec2 bend,foot;
#endif
#ifdef FAR
${handing}
#endif
out vec3 world,vNormal,vTone;
out float thin;
flat out float turned;
void main(){
 turned=fract(shape.z);
 float a=shape.w*47.+base.x,s=sin(a),c=cos(a),gust=sin(clock*1.72-dot(base.xz,vec2(.89,.41))+sway*2.)+.4*sin(clock*3.1+position.x*4.+base.z);
 mat2 turn=mat2(c,-s,s,c);
 vec3 local=position,n=normal/vec3(base.w,shape.x,shape.y)*base.w;
 local.y+=.035*gust*sway;
 local.xz=turn*local.xz;n.xz=turn*n.xz;
 local.x+=.045*gust*sway;
 world=base.xyz+local*vec3(base.w,shape.x,shape.y);
#ifdef CROP
 // A bed lies as the ground does, and its stems give way one by one.
 vec2 root=base.xz+turn*foot*base.w;
 world.y+=dot(bend,world.xz-base.xz);
 world=yielding(world,vec3(root.x,base.y+dot(bend,root-base.xz),root.y));
#endif
 vNormal=normalize(n);vTone=tone*(.90+.20*fract(shape.w*13.));thin=sway;
 // Ferns turn to copper in autumn.
 if(floor(shape.z)==40.&&shape.w>1.)vTone=vec3(vTone.g*1.18,vTone.r*.95+.10*vTone.g,vTone.b*.6);
#ifdef FAR
 float much=afar(base.xz);
 world=mix(base.xyz,world,much);
#endif
${finish}
#ifdef FAR
 if(much<.05)gl_Position=vec4(0,0,-2,1);
#endif
}`
export const plantFrag = /* glsl */`
in vec3 world,vNormal,vTone;
in float thin;
flat in float turned;
uniform vec3 eye;
uniform bool mirrored;
uniform float waterY;
out vec4 color;
${cabin}
${brush}
${shadow}
void main(){
 if(inCab(world))discard;
 // On the way from its fine shape, below a half, to the plain one each dot belongs to one of them.
 if(turned>0.){float dot_=fract(52.98292*fract(dot(floor(gl_FragCoord.xy),vec2(.0671106,.0058372))));if(turned<.5?dot_<(turned-.01)/.48:dot_>=(turned-.51)/.48)discard;}
 if(mirrored&&world.y<waterY)discard;
 vec3 ray=normalize(world-eye),n=normalize(vNormal);
 bool leaf=thin>.001;
 if(leaf&&dot(n,ray)>0.)n=-n;
 float dark=smoothstep(.12,.88,hiddenSoft(world+n*.09)),l=mix(dot(n,sun),min(dot(n,sun),-.05),dark);
 float lit=.45*smoothstep(-.12,-.02,l)+.35*smoothstep(.22,.32,l)+.20*smoothstep(.62,.72,l);
 vec3 c=vTone*mix(vec3(.40,.46,.60),vec3(1.10,1.06,.94),lit);
 // Leaves glow when the sun is behind them.
 if(leaf)c+=vTone*vec3(1.1,1.,.5)*(smoothstep(.0,.5,-dot(n,sun))*.42+.4*pow(max(0.,dot(ray,sun)),3.))*(1.-dark);
 color=vec4(air(c,world,eye),.45);
}`

// The cloth of the fields, see fields.js. `deep`: how far out their plants are drawn one by one.
export const fieldVert = /* glsl */`
in vec4 lane;
in vec3 sown;
uniform float deep;
${place}
out vec3 world;
out vec4 vLane;
out float far;
flat out vec2 kind;
void main(){
 world=position;vLane=lane;kind=sown.xy;
 // Whoever looks down from above would see mostly earth between the plants: there it is the cloth sooner, and
 // before that the earth wears its colours.
 float up=eye.y-world.y,h=max(0.,up-5.)*2.2,d=length(vec3(world.xz-eye.xz,h));
 far=smoothstep(deep-11.,deep-2.,d);
 world.y+=.04+far*sown.z;
 far=max(far,.9*smoothstep(2.5,15.,up));
 gl_Position=project(world);
 // The land far away is laid with a wider mesh: only what hides the cloth counts it as nearer than it is.
 vec4 near_=project(world+normalize(eye-world)*min(.05+.012*d,.4*d));
 gl_Position.z=near_.z/near_.w*gl_Position.w;
}`
export const fieldFrag = /* glsl */`
in vec3 world;
in vec4 vLane;
in float far;
flat in vec2 kind;
uniform vec3 eye;
uniform sampler2D surface;
out vec4 color;
${brush}
${shadow}
float paw(vec2 p){
 float best=1.-length(p*vec2(1./9.4,1./7.2)-vec2(0.,5./7.2));
 best=max(best,1.-length((vec2(abs(p.x),p.y)-vec2(12.6,-3.4))/vec2(3.9,5.6)));
 return max(best,1.-length((vec2(abs(p.x),p.y)-vec2(4.8,-9.6))/vec2(4.,6.)));
}
void main(){
 vec2 p=world.xz,q=vLane.xy;
 float crop=floor(kind.x+.5),d=distance(world,eye);
 vec4 fine=texture(surface,p*.42),broad=texture(surface,mat2(.8,-.6,.6,.8)*p*.137);
 float grass=mix(fine.r,broad.r,.35),soil=mix(fine.g,broad.g,.22);
 vec2 room=vLane.zw-abs(q);
 // Grass laps over its edge, as it does in the gardens of the valley.
 if(crop!=8.&&min(room.x,room.y)<.34*paint(p*2.)+.5*(grass-.42))discard;
 // Which row, and where in it: 1 on its ridge.
 float row=(q.x+vLane.z)/(2.*vLane.z)*kind.y,wide=fwidth(row),stripe=mix(.5,.5-.5*cos(row*6.28319),1.-smoothstep(.35,.9,wide));
 float bed=paint(vec2(floor(row/3.)*7.3,q.y*.21)),drift=paint(p*.045)*.6+paint(p*.13)*.4,tuft=paint(p*2.3)*.6+paint(p*5.1)*.4;
 vec3 earth=mix(vec3(.235,.145,.105),vec3(.56,.375,.225),smoothstep(-.35,.45,2.*stripe-1.+1.4*(soil-.5)))*(.42+1.08*soil),green=earth,gold=vec3(.93,.72,.33)*(.66+.62*grass);
 float shut=0.;
 if(crop==9.&&paw(q.yx)>.02*(tuft-.5))crop=3.;
 if(crop==0.){
  green=mix(vec3(.15,.255,.075),vec3(.50,.55,.17),smoothstep(.12,.92,stripe*.55+.45*tuft));
  green=mix(green,vec3(.90,.70,.33),smoothstep(.52,.86,.45*stripe+.55*paint(p*3.7+9.))*(.42+.3*drift));shut=.62;
 }else if(crop==1.||crop==9.){
  green=mix(vec3(.66,.47,.17),vec3(.99,.80,.40),smoothstep(.10,.85,.35*tuft+.35*drift+.3*bed));
  // Two lines where the cart went when it was sown.
  float cart=abs(abs(fract(q.x/9.6)-.5)*9.6-.75);green*=1.-.30*(1.-smoothstep(.12,.34+wide,cart));
  earth=mix(earth,gold*.62,.45);shut=.35;
 }else if(crop==2.){
  green=mix(vec3(.17,.27,.08),vec3(.44,.52,.15),tuft);
  green=mix(green,mix(vec3(.98,.70,.08),vec3(1.,.86,.30),grass),smoothstep(.46,.66,.45*stripe+.55*paint(p*2.9+4.)));shut=.55;
 }else if(crop==3.||crop==8.){
  // Cut: pale and dark by turns, as the reaper went up and down.
  float swath=smoothstep(-.12,.12,sin(q.x*.98)*(1.+.2*(paint(p)-.5)));
  green=mix(vec3(.74,.55,.26),vec3(.97,.79,.42),.25+.45*swath+.45*(grass-.35))*(.80+.25*drift);
  if(crop==8.)green=vec3(.90,.725,.50)*(.44+1.02*soil);
  earth=crop==8.?green:mix(earth,green,.55+.35*smoothstep(.35,.6,grass));
 }else if(crop==4.){
  green=mix(earth,mix(vec3(.17,.31,.10),vec3(.46,.58,.19),tuft),smoothstep(.30,.52,.5*stripe+.5*paint(p*1.7)));
  vec2 cell=floor(p*.92);float one=length(fract(p*.92)-.5-.5*(dice(cell).rg-.5));
  green=mix(green,vec3(.95,.50,.12),step(.42,hash(cell+5.))*(1.-smoothstep(.22,.28+wide,one)));shut=.2;
 }else if(crop==5.){
  float head=smoothstep(.25,.62,stripe*(.55+.45*mix(.7,sin(q.y*10.47)*.5+.5,1.-smoothstep(.3,.8,wide))));
  green=mix(earth,mix(vec3(.30,.49,.28),vec3(.66,.77,.45),tuft),head);
  green=mix(green,vec3(.50,.31,.48),head*step(.86,hash(vec2(floor(row),floor(q.y*.42)))));
 }else{
  green=mix(vec3(.33,.38,.24),mix(vec3(.45,.31,.68),vec3(.72,.53,.88),tuft),smoothstep(.18,.55,stripe));shut=.15;
 }
 vec3 face=cross(dFdx(world),dFdy(world)),n=normalize(face.y<0.?-face:face);
 // Its sides are in the shade of what stands above them.
 float side=smoothstep(.75,.35,n.y),light=.80+.34*dot(mix(vec3(0,1,0),n,.6),sun);
 vec3 c=mix(earth*(1.-shut),green*mix(1.,.62,side*step(.5,shut+.2)),far)*light;
 c*=mix(vec3(1),vec3(.45,.484,.653),d<90.?hiddenSoft(world+vec3(0,.03,0))*.94:0.);
 color=vec4(air(c,world,eye),0.);
}`

// ---- How they are painted --------------------------------------------------
export const castFrag = /* glsl */`void main(){}`
export const castLeafFrag = /* glsl */`
in vec2 at;
uniform sampler2D leafMap;
void main(){if(texture(leafMap,at).a<.45)discard;}`

// Drawn edges: the outline becomes multisample coverage, so it stays crisp and calm.
const outline = /* glsl */`
uniform sampler2D leafMap;
uniform bool mirrored;
uniform float waterY;
float cutOut(float a){
 a=clamp((a-.5)/max(fwidth(a),.001)+.5,0.,1.);
 if(a<(mirrored?.5:.06))discard;
 return a;
}
`
// The colours of leaves, by the tint of the tree.
const foliage = /* glsl */`
vec3 foliage(vec3 n,vec3 ray,float tone,float hue,float dark){
 float l=dot(n,sun);
 vec3 bright=mix(vec3(.36,.52,.15),vec3(.74,.74,.24),clamp(tint+.42*(hue-.5),0.,1.));
 vec3 deepest=vec3(.075,.135,.115);
 if(cell==2.||(deep>0.&&tint<0.)){bright=mix(vec3(.22,.44,.27),vec3(.40,.60,.32),hue);deepest=vec3(.055,.125,.135);}
 if(tint>1.3){
  float some=fract(tint);
  if(tint<3.){bright=mix(vec3(.97,.56,.12),vec3(1.,.80,.24),hue);deepest=vec3(.47,.215,.085);}
  else if(tint<6.){bright=mix(vec3(.56,.68,.20),vec3(.86,.84,.34),hue);deepest=vec3(.15,.235,.11);if(some>.72){bright=mix(vec3(.93,.70,.16),vec3(1.,.86,.34),hue);deepest=vec3(.40,.26,.08);}}
  else if(tint<8.){bright=mix(vec3(.25,.44,.22),vec3(.50,.62,.28),hue);deepest=vec3(.065,.14,.125);}
  else if(tint<10.){bright=mix(mix(vec3(.78,.17,.10),vec3(.97,.45,.10),some),mix(vec3(.95,.34,.14),vec3(1.,.70,.22),some),hue);deepest=mix(vec3(.27,.065,.10),vec3(.40,.15,.08),some);}
  else{bright=mix(vec3(.25,.50,.14),mix(vec3(.46,.70,.22),vec3(.66,.74,.24),some),hue);deepest=vec3(.05,.135,.105);}
 }
 if(cell==6.)bright=mix(vec3(.42,.60,.17),vec3(.66,.76,.26),hue);
 // Three clean tones: each leaf is painted, the crown decides how much light it gets.
 float value=.60*l+.16*n.y+1.05*(tone-.44)-.52*dark-.55*deep;
 float band=.32*smoothstep(-.36,-.26,value)+.36*smoothstep(.06,.15,value)+.32*smoothstep(.46,.55,value);
 vec3 c=mix(deepest*1.25,bright,band)*(.62+.78*tone);
 c+=bright*vec3(1.,.95,.5)*pow(max(0.,dot(ray,sun)),3.)*(1.-dark)*(1.-deep)*.42*tone;
 if(world.z<-450.){
  float white=frosted(world,.6*n.y,.25*(tone-.5))*smoothstep(-.25,.35,n.y);
  c=mix(c,mix(vec3(.56,.60,.80),vec3(1.,.97,.93),band)*(.7+.5*tone),white*.9);
 }
 return c;
}
`
export const leafFrag = /* glsl */`
in vec3 world,vNormal;
in vec2 at;
in float dark;
flat in float tint,cell,deep;
uniform vec3 eye;
out vec4 color;
${outline}
${cabin}
${brush}
${frosty}
${foliage}
void main(){
 if(inCab(world))discard;
 if(mirrored&&world.y<waterY)discard;
 vec4 leaf=texture(leafMap,at);
 float a=cutOut(leaf.a);
 vec3 ray=normalize(world-eye),n=normalize(vNormal);
 vec3 c=foliage(n,ray,leaf.r,leaf.g,dark);
 color=vec4(air(c,world,eye),a);
}`
// Lobes of far trees: one card each that always faces the eye, painted as the round thing it stands for.
export const lobeVert = /* glsl */`
in vec4 base,shape;
${place}
${handing}
out vec3 world;
out vec2 at;
flat out vec3 side,top,look,radii;
flat out float tint,cone,some,cell,deep;
void main(){
 tint=shape.w;cell=tint<0.?2.:0.;deep=0.;
 float much=afar(base.xz);
 radii=vec3(base.w,shape.xy);
 // Leaves stand out from what they grow on, as in leafVert.
 if(tint>=0.)radii=radii*.78+.14*(radii.x+radii.y+radii.z);
 if(tint>=10.)radii.y*=1.25;
 look=normalize(eye-base.xyz);
 side=normalize(cross(vec3(0,1,0),look)+vec3(1e-4,0,0));top=cross(look,side);
 // Seen from above a fir is as round as any other.
 cone=tint<0.?top.y:0.;
 some=fract(sin(dot(base.xz,vec2(12.98,78.23)))*4375.5);
 at=position.xy*vec2(1.2+.3*cone,1.2);
 world=base.xyz+(side*at.x*length(radii*side)+top*at.y*length(radii*top))*much;
 gl_Position=much<.02?vec4(0,0,-2,1):project(world);
}`
export const lobeFrag = /* glsl */`
in vec3 world;
in vec2 at;
flat in vec3 side,top,look,radii;
flat in float tint,cone,some,cell,deep;
uniform vec3 eye;
uniform bool mirrored;
out vec4 color;
${brush}
${frosty}
${foliage}
void main(){
 if(mirrored)discard;
 vec2 p=at,s=at+some*37.;
 p.x/=mix(1.,.90-.52*p.y,cone);
 // Leaves in clumps, as fine as the screen can show them.
 float size=max(fwidth(at.x),fwidth(at.y)),big=1.-smoothstep(.10,.34,size),small=1.-smoothstep(.04,.13,size);
 float clump=(paint(s*3.1)-.5)*big,tuft=(paint(s*8.3+7.)-.5)*small;
 float r=length(p)+.30*clump+.22*tuft,edge=max(fwidth(r),.001),a=clamp((.97-r)/edge+.5,0.,1.);
 if(a<.06)discard;
 vec3 m=side*p.x+top*p.y+look*sqrt(max(.02,1.-dot(p,p)));
 vec3 n=normalize(m/radii*radii.x+(side*clump+top*tuft)*.9),ray=-look;
 vec3 c=foliage(n,ray,.46+.42*tuft+.30*clump,.5+.8*(some-.5)+clump,.10+.35*smoothstep(.1,-.8,m.y));
 color=vec4(air(c,world,eye),a);
}`

export const tuftFrag = /* glsl */`
in vec3 world;
in vec2 at;
in float dark,tip;
flat in float tint,lush;
uniform vec3 eye;
out vec4 color;
${outline}
${cabin}
${brush}
void main(){
 if(inCab(world))discard;
 vec4 blade=texture(leafMap,at);
 float a=cutOut(blade.a);
 float field=meadowField(world.xz),tone=blade.r;
 vec3 meadow=mix(meadowColor(field),vec3(.36,.50,.16),lush),bright=mix(vec3(.72,.80,.31),vec3(1.,.839,.373),smoothstep(.39,.76,field));
 vec3 c=mix(meadow*vec3(.42,.56,.42),meadow*vec3(1.06,1.08,.86),smoothstep(.10,.52,tone));
 bright=mix(bright,vec3(.62,.78,.26),lush);
 c=mix(c,bright,smoothstep(.55,.92,tone)*(.35+.45*blade.g));
 if(blade.g>.88)c=mix(c,vec3(.93,.76,.42),.55)*(.70+.35*tone);
 c*=mix(vec3(1),vec3(.45,.484,.653),dark);
 c+=bright*pow(max(0.,dot(normalize(world-eye),sun)),3.)*(1.-dark)*tip*.3;
 color=vec4(air(c,world,eye),a);
}`
export const flowerFrag = /* glsl */`
in vec3 world,vNormal;
in float dark,tip;
flat in vec2 piece;
flat in float tint;
uniform vec3 eye;
out vec4 color;
${cabin}
${brush}
void main(){
 if(inCab(world))discard;
 vec3 c=mix(vec3(.20,.32,.10),vec3(.50,.62,.20),tip);
 if(piece.y>1.5)c=mix(vec3(.80,.42,.08),vec3(1.,.80,.20),smoothstep(.27,.05,tip));
 else if(piece.y>.5){
  vec3 inner=vec3(.98,.80,.52),outer=vec3(1.,.965,.89);
  if(tint>.35){inner=vec3(.72,.20,.38);outer=vec3(1.,.66,.68);}
  if(tint>.68){inner=vec3(.36,.24,.62);outer=vec3(.68,.60,.95);}
  if(tint>.88){inner=vec3(.60,.09,.07);outer=vec3(.96,.33,.20);}
  c=mix(inner,outer,smoothstep(.22,.62,tip));
 }
 c*=.80+.24*max(0.,dot(normalize(vNormal),sun));
 c*=mix(vec3(1),vec3(.52,.55,.70),dark);
 color=vec4(air(c,world,eye),0.);
}`
export const barkFrag = /* glsl */`
in vec3 world,vNormal;
in vec2 at;
in float cap,rise;
flat in float kind,tint;
uniform vec3 eye;
uniform bool mirrored;
uniform float waterY;
uniform sampler2D surface;
out vec4 color;
${brush}
${shadow}
void main(){
 if(mirrored&&world.y<waterY)discard;
 vec3 ray=normalize(world-eye),n=normalize(vNormal);
 float grain=texture(surface,at).b,dark=smoothstep(.12,.88,hiddenSoft(world+n*.09));
 float l=mix(dot(n,sun),min(dot(n,sun),-.05),dark)+.30*(grain-.45);
 float lit=.5*smoothstep(-.10,.02,l)+.5*smoothstep(.34,.46,l);
 bool wood=kind==10.||kind==11.;
 vec3 c=wood?mix(vec3(.27,.175,.15),vec3(.70,.50,.31),lit)*(.52+.95*grain):mix(vec3(.21,.135,.15),vec3(.60,.385,.25),lit)*(.30+1.42*grain);
 // A palm: pale, with the scars of old leaves around it.
 bool palm=kind==2.&&tint>1.9&&tint<3.5;
 if(palm){float scar=fract(rise*3.1+.12*grain);c=mix(vec3(.36,.27,.27),vec3(.83,.67,.47),lit)*(.60+.34*grain+.30*smoothstep(0.,.8,scar)-.30*smoothstep(.86,1.,scar));}
 // Birch: white paper with black dashes across. Pine: grey plates below, orange skin above.
 bool birch=(kind==2.||kind==6.)&&tint>=4.&&tint<6.;
 if(birch){
  float up=world.y*5.5,row=floor(up),dash=smoothstep(.62,.70,hash(vec2(row,floor(at.x*2.+hash(vec2(row,3.))*2.)+tint)))*smoothstep(.0,.12,fract(up))*smoothstep(.42,.28,fract(up));
  c=mix(vec3(.47,.47,.60),vec3(.98,.94,.86),lit)*(.84+.24*grain);
  c=mix(c,vec3(.16,.13,.16),max(dash,kind==2.?smoothstep(.75,.25,rise+.5*(grain-.5)):0.)*.88);
 }
 if((kind==2.||kind==6.)&&tint>=6.&&tint<8.)c=mix(c,mix(vec3(.40,.19,.15),vec3(.93,.52,.27),lit)*(.60+.62*grain),kind==6.?1.:smoothstep(2.2,5.,rise+1.2*(grain-.5)));
 if(kind!=8.&&tint>=10.)c=mix(c,mix(vec3(.24,.22,.23),vec3(.70,.62,.48),lit)*(.45+1.1*grain),.75);
 // Low sun catches the rim.
 c+=vec3(.22,.13,.05)*lit*pow(1.-abs(dot(n,ray)),3.);
 if(cap>1.99){
  float fuzz=texture(surface,world.xz*.8+world.y*vec2(.5,.8)).r;
  float moss=kind==8.?n.y*1.1:wood?-1.:.62-rise*1.1+.35*dot(n,vec3(-.8,0,.6));
  if(kind==15.)moss=.25+.5*n.y;
  moss=palm||birch?0.:smoothstep(.50,.62,moss+.75*(fuzz-.40));
  c=mix(c,mix(vec3(.13,.20,.07),vec3(.52,.62,.17),.25+.75*lit)*(.45+1.1*fuzz),moss);
 }else{
  // The sawn end: rings, a few splits and the bark's edge.
  float turn=atan(dot(n.xz,vec2(world.z,-world.x)),world.y),ring=.5+.5*sin(cap*34.+1.3*paint(world.xy*9.+world.z*7.));
  c=mix(vec3(.55,.35,.20),vec3(.95,.74,.46),smoothstep(.25,.75,ring))*(.55+.45*lit+.18*(1.-dark));
  c=mix(c,vec3(.20,.125,.12),smoothstep(.86,.90,cap));
 }
 c*=mix(vec3(1),vec3(.70,.72,.84),dark*.8);
 color=vec4(air(c,world,eye),.82);
}`
export const rockFrag = /* glsl */`
in vec3 world,vNormal;
in float edge,tip;
flat in float tint;
uniform vec3 eye;
uniform bool mirrored;
uniform float waterY;
uniform sampler2D surface;
out vec4 color;
${brush}
${shadow}
${frosty}
void main(){
 if(mirrored&&world.y<waterY)discard;
 vec3 n=normalize(vNormal),dx=dFdx(world),dy=dFdy(world),flat_=abs(cross(dx,dy));
 // From 2 on they lie in a wood: moss all over.
 bool shady=tint>1.9;float some=fract(tint);
 // Look at the painted stone from the side this face turns to.
 vec2 p=world.xz,u=dx.xz,w=dy.xz;
 if(flat_.x>flat_.y&&flat_.x>flat_.z){p=world.zy;u=dx.zy;w=dy.zy;}
 else if(flat_.z>flat_.y){p=world.xy;u=dx.xy;w=dy.xy;}
 float grain=textureGrad(surface,p*.62+tint*5.,u*.62,w*.62).a;
 float dark=smoothstep(.12,.88,hiddenSoft(world+n*.07));
 float l=mix(dot(n,sun),min(dot(n,sun),-.05),dark);
 float value=l+.16*(grain-.5);
 float lit=.45*smoothstep(-.16,-.06,value)+.35*smoothstep(.22,.30,value)+.20*smoothstep(.66,.74,value);
 vec3 c=mix(vec3(.30,.275,.355),mix(vec3(.80,.70,.575),vec3(.74,.70,.66),some),lit)*(.52+.98*grain);
 c+=vec3(.17,.145,.11)*smoothstep(.35,.95,edge)*(.25+.75*lit);
 float fuzz=texture(surface,world.xz*.75).r,patch_=paint(world.xz*1.7+tint*9.)*.7+paint(world.xz*5.)*.3;
 // Cushions of moss gather in patches on top, with ragged edges.
 float moss=smoothstep(.0,.07,n.y*.55+patch_-(shady?.62:.98)+.55*(fuzz-.42)+.12*some);
 // None where it is dry.
 if(!shady)moss*=1.-smoothstep(205.,330.,max(world.z,world.x));
 c=mix(c,mix(vec3(.17,.25,.09),vec3(.58,.67,.20),lit)*(.45+1.15*fuzz),moss);
 if(world.z<-450.){
  // A cap of snow, thicker on what lies flat.
  float white=frosted(world,.8,0.)*smoothstep(.40,.52,n.y+.5*(patch_-.5)+.25*(grain-.5));
  c=mix(c,mix(vec3(.52,.57,.80),vec3(1.,.965,.895),smoothstep(.0,.55,l+.3*(patch_-.5))),white);
 }
 c*=.62+.38*smoothstep(-.35,.30,tip);
 c*=mix(vec3(1),vec3(.80,.82,.92),dark*.7);
 color=vec4(air(c,world,eye),.61);
}`

export const skyFrag = /* glsl */`
in vec3 world;
uniform vec3 eye;
out vec4 color;
${brush}
void main(){
 vec3 ray=normalize(world-eye),c=above(ray);
 // No clouds within the bank of mist, for what lies behind it is not drawn.
 float open=murk>0.?mix(1.,smoothstep(.07,.24,ray.y),min(1.,murk*1.5)):1.;
 vec2 uv=ray.xz/max(.04,ray.y);
 float h=ray.y+.02*paint(uv*1.2);
 // Wisps follow curved bands above the cloud banks.
 vec2 stroke=vec2(ray.x+ray.z,h-.22*ray.x*ray.x);
 float streak=paint(stroke*vec2(4,110))*.66+paint(stroke*vec2(13,290))*.34;
 float bank=paint(uv*1.26)*.65+paint(uv*3.)*.25+paint(uv*8.)*.1;
 // Right above the horizon the banks would be drawn out into pillars.
 float mass=bank-1.6*abs(h-.175)-.035-.4*smoothstep(.066,.04,ray.y);
 c=mix(c,mix(vec3(.827,.768,.729),vec3(1,.917,.788),smoothstep(.59,.62,mass+.04*ray.x)),smoothstep(.543,.555,mass)*open);
 c=mix(c,vec3(1,.907,.786),smoothstep(.53,.82,streak)*(.095+.84*exp(-abs(stroke.y-.384)*29.))*open);
 // From high above, where the world is a ball, the day is only a glow around it, and then come the stars.
 if(ball>0.){
  float k=ball*${RADIUS.toFixed(2)},up=asin(clamp(ray.y,-1.,1.))+acos(1./(1.+max(0.,eye.y)*ball)),out_=smoothstep(.35,1.,k);
  vec3 night=mix(vec3(.075,.10,.24),vec3(.018,.022,.075),smoothstep(.2,1.3,up));
  // One star at most in each cell of a net around us.
  vec3 r=abs(ray);vec2 net=(r.x>r.y&&r.x>r.z?ray.yz/ray.x+3.:r.y>r.z?ray.xz/ray.y+7.:ray.xy/ray.z+11.)*34.;
  vec4 roll4=dice(floor(net));
  float star=smoothstep(.16,.02,distance(fract(net),.2+.6*roll4.xy))*smoothstep(.72,1.,roll4.z);
  night+=vec3(1.,.95,.85)*star*smoothstep(.12,.6,up);
  vec3 rim=mix(hazy(ray),vec3(.36,.56,.80),smoothstep(0.,.10,up));
  c=mix(c,mix(rim,night,smoothstep(.015,.42,up)),out_);
 }
 // The sun the shadows point away from.
 float glow=max(0.,dot(ray,sun));
 c=mix(c,vec3(1.,.90,.70),.34*pow(glow,9.)+.4*pow(glow,90.));
 c=mix(c,vec3(1.,.985,.90),smoothstep(.99905,.99925,glow));
 color=vec4(c,0.);
}`

export const groundFrag = /* glsl */`
in vec3 world,vNormal;
in vec4 vLay;
uniform vec3 eye;
uniform bool mirrored;
uniform float waterY;
uniform sampler2D surface;
out vec4 color;
${brush}
${shadow}
${frosty}
${outland}
// Where the n-th joint is: none quite where a ruler would put it.
float joint(float n,float salt){return n+.42*(hash(vec2(n,salt))-.5);}
// Stones laid in rows, no two of one size: where in its stone p is and how far from its edge, in metres,
// and a number of the stone's own. In a ring p is the angle and the way from the middle.
vec4 laid(vec2 p,vec2 size,bool ring){
 float v=p.y/size.y,row=floor(v),a=joint(row,5.),b=joint(row+1.,5.);
 if(v<a){row-=1.;b=a;a=joint(row,5.);}else if(v>b){row+=1.;a=b;b=joint(row+1.,5.);}
 float wide=size.x*(.86+.3*hash(vec2(row,2.))),x=p.x/wide+9.*hash(vec2(row,7.)),many=0.;
 if(ring){many=max(5.,floor(6.28319*(row+.5)*size.y/wide));x=mod((p.x/6.28319+hash(vec2(row,7.)))*many,many);wide=6.28319*p.y/many;}
 float n=floor(x),salt=row+11.,l=joint(n,salt),r=ring&&n+1.>=many?many+joint(0.,salt):joint(n+1.,salt);
 if(x<l){n-=1.;r=l;l=ring&&n<0.?joint(many-1.,salt)-many:joint(n,salt);}
 else if(x>r){n+=1.;l=r;r=ring&&n>=many?many+joint(1.,salt):joint(n+1.,salt);}
 if(ring)n=mod(n,many);
 vec2 o=vec2((x-.5*(l+r))*wide,(v-.5*(a+b))*size.y),q=vec2(.5*(r-l)*wide,.5*(b-a)*size.y)-abs(o);
 float turn=min(.075,.35*size.y),gap=q.x<turn&&q.y<turn?turn-length(turn-q):min(q.x,q.y);
 return vec4(o,gap,hash(vec2(n,row)));
}
void main(){
 if(mirrored&&world.y<waterY)discard;
 vec2 p=world.xz;
 // The vale of the village is as soft as the meadow.
 float rim=max(p.y<0.?max(abs(p.x),-p.y):min(max(abs(p.x),p.y),61.+max(max(abs(p.x)-70.,40.-p.y),p.y-173.)),0.);
 vec3 n=normalize(vNormal);
 float light=dot(n,sun);
 float field=meadowField(p);
 vec3 meadow=meadowColor(field);
 // Painted grass and trodden earth, each at two sizes so the pattern never shows.
 vec4 fine=texture(surface,p*.42),broad=texture(surface,mat2(.8,-.6,.6,.8)*p*.137);
 float d=distance(world,eye),grass=mix(fine.r,broad.r,.35),soil=mix(fine.g,broad.g,.22);
 float lane=abs(p.x-4.8*sin(p.y*.145)-1.5*sin(p.y*.31))+9.*smoothstep(53.,57.,abs(p.y)),path=lane+.38*paint(p*2.)+.15*paint(p*9.);
 vec4 made=texture(plan,p/400.+.5);
 path=min(path,3.*(1.-2.*made.b)+1.32+.3*(paint(p*2.)-.3));
 // Grass blades overlap the edge of the earth instead of melting into it.
 float turf=smoothstep(1.27,1.36,path+.85*(grass-.42));
 vec3 lawn=mix(meadow*vec3(.50,.62,.46),meadow*vec3(1.10,1.09,.90),smoothstep(.16,.50,grass));
 lawn=mix(lawn,mix(vec3(.72,.80,.31),vec3(1.,.839,.373),smoothstep(.39,.76,field)),.55*smoothstep(.55,.82,grass));
 vec3 earth=vec3(.90,.725,.50)*(.44+1.02*soil);
 // Two worn wheel lines.
 earth*=1.-.13*(1.-smoothstep(.10,.20,abs(lane-.52)+.10*paint(p*5.)));
 earth*=mix(.72,1.,smoothstep(0.,.22,1.42-path));
 vec3 c=mix(earth,lawn,turf)*(.80+.34*light);
 vec2 plot=abs(p-(p.x>0.?vec2(8,-20):vec2(-24,14)))-vec2(5.55,5.08);
 float margin=max(plot.x,plot.y)+.30*(paint(p*2.)-.5)-.5*(grass-.42);
 if(margin<.3){
  float row=cos((p.x-(p.x>0.?8.:-24.))*7.06);
  c=mix(c,mix(vec3(.235,.145,.105),vec3(.56,.375,.225),smoothstep(-.35,.45,row+1.4*(soil-.5)))*(.42+1.08*soil),1.-smoothstep(-.02,.06,margin));
 }
 // The beach is paler and finer than the trail.
 float beach=smoothstep(.40,.52,made.b)*smoothstep(-14.,-20.,p.x)*step(50.,p.y);
 c=mix(c,vec3(.97,.86,.63)*(.72+.42*soil)*(.86+.2*light),beach);
 if(p.y>50.){
  // Wet sand, then the lake's bed.
  c*=mix(vec3(.62,.66,.70),vec3(1),smoothstep(.30,.62,world.y+.1*soil));
 }
 float road=made.r-.5,side=made.g-.5,rough=.035*(grass-.45);
 // What the eye can still tell apart, in metres.
 float px=max(fwidth(p.x),fwidth(p.y)),near=1.-smoothstep(.02,.075,px);
 if(side>-.03){
  // Flagstones of all sizes, some broken in two, some cracked; moss grows between them.
  vec4 s=laid(p,vec2(.92,.60),false);
  float own=s.w,cut=1.;
  if(own>.72){cut=abs(s.x+(own-.86)*.5+.10*s.y)-.012;own=fract(own*17.+step(0.,s.x)*.4);}
  float gap=min(s.z,cut)-.016*soil,joint=1.-smoothstep(.006,.022+px,gap);
  vec3 flags=mix(vec3(.72,.655,.60),vec3(.90,.81,.70),own)*(.66+.66*soil);
  flags*=mix(vec3(1),vec3(1.03,.96,.93),step(.6,fract(own*7.)));
  flags*=1.+near*.09*(smoothstep(.09,.03,gap)*clamp(dot(s.xy,vec2(5.,-3.)),-1.,1.));
  vec3 between=mix(vec3(.42,.38,.36),vec3(.40,.43,.25),smoothstep(.40,.62,broad.r));
  flags=mix(flags,between,.82*joint*(1.-smoothstep(.04,.14,px)));
  c=mix(c,flags*(.84+.24*light),smoothstep(-.012,.012,side+rough));
 }
 if(road>-.02){
  // Cobbles in bowed rows across the street, and in rings around the fountain; the airstrip is one smooth grey band.
  float deep=6.*road,ring=distance(p,vec2(0,106)),wheel=0.,length_;
  vec2 along=vec2(1,0),across=vec2(0,1);
  bool round_=ring<8.7,side_=!round_&&(abs(p.y-106.)<2.7||(abs(p.x)>6.&&abs(p.y-106.)<20.));
  vec2 q=vec2(p.x,p.y+.055*min(9.,p.x*p.x));
  if(round_){across=(p-vec2(0,106))/ring;along=vec2(-across.y,across.x);q=vec2(atan(across.y,across.x),ring);length_=q.x*8.6;}
  else if(side_){along=vec2(0,1);across=vec2(1,0);q=vec2(p.y-106.,p.x+.055*min(9.,(p.y-106.)*(p.y-106.)));length_=p.x;}
  else length_=p.y<67.?p.x:p.y;
  if(!round_)wheel=1.-smoothstep(.12,.42,abs(abs(abs(q.x)-1.35)-.72)+.25*(soil-.5));
  vec4 s=laid(q,vec2(.235,.185),round_);
  // The gutter: long stones along the kerb.
  float gutter=step(deep,.66)*step(p.y,150.);
  if(gutter>.5){float x=length_/.46,n=floor(x);s=vec4(0,0,min(min(x-n,n+1.-x)*.46,min(deep-.25,.66-deep)),hash(vec2(n,41.)));}
  float dome=smoothstep(.004,.034+px,s.z-.010*soil),sunny=dot(along*s.x+across*s.y,vec2(8.,-4.));
  vec3 tone=mix(vec3(.43,.41,.47),vec3(.64,.595,.60),s.w);
  tone=mix(tone,vec3(.66,.575,.52),.75*step(.86,fract(s.w*13.)));
  tone=mix(vec3(.535,.50,.535),tone,1.-smoothstep(.06,.22,px))*(.74+.52*soil)*(1.+.10*wheel);
  vec3 between=mix(vec3(.30,.275,.32),vec3(.34,.38,.22),smoothstep(.42,.60,broad.r)*(1.-smoothstep(.5,1.5,deep)));
  vec3 street=mix(tone*.90,mix(between,tone*(1.+.17*clamp(sunny,-1.,1.)*(1.-gutter)),dome),near);
  street*=1.-.14*gutter;
  vec3 tar=mix(vec3(.33,.325,.38),vec3(.44,.43,.47),soil);
  street=mix(street,tar,step(150.,p.y));
  // The kerb, stone by stone.
  float kerb=smoothstep(.0,.012,road)*(1.-smoothstep(.030,.042,road)),butt=abs(fract(length_/1.15)-.5)*1.15;
  street=mix(street,vec3(.80,.755,.70)*(.7+.5*soil)*(.93+.12*hash(vec2(floor(length_/1.15),9.)))*(1.-.45*near*smoothstep(.555,.568,butt)),kerb*step(p.y,153.));
  c=mix(c,street*(.82+.28*light),smoothstep(-.008,.008,road));
 }
 float high=p.y<0.?smoothstep(58.,70.,-p.y):0.;
 if(rim>61.){
  float rag=ragged(p),up=n.y,ledge;
  vec3 stone=stony(world,n,vec3(.765,.665,.545),d,ledge);
  // Grass climbs the gentler slopes and sits on the shelves of the steep ones.
  stone=mix(stone,c,smoothstep(.76,.87,up+.20*rag+.12*(ledge-.7)));
  float trod=smoothstep(.44,.56,made.b+.10*(soil-.5));
  c=mix(c,stone,smoothstep(62.,78.,rim)*(1.-high)+high);
  c=mix(c,vec3(.90,.725,.50)*(.44+1.02*soil)*(.80+.34*light),trod*high);
 }
 float out_=smoothstep(105.,190.,max(abs(p.x),abs(p.y)));
 if(out_>0.)c=mix(c,outland(world,n,vec4(vLay.rgb,made.b),fine,broad,d),out_);
 c*=mix(vec3(1),vec3(.45,.484,.653),dusk(world,hiddenSoft(world+vec3(0,.03,0))));
 color=vec4(air(c,world,eye),0.);
}`

export const waterFrag = /* glsl */`
in vec3 world,vNormal;
uniform vec3 eye;
uniform float clock,waterY,reflectivity;
uniform vec4 tracks[6];
uniform vec2 viewport;
uniform sampler2D reflection;
uniform vec3 basin;
out vec4 color;
${cabin}
${brush}
${shadow}
void main(){
 if(inCab(world))discard;
 vec2 p=world.xz;
 vec3 ray=normalize(world-eye);
 vec2 bowl=(p-basin.xy)*basin.z;
 bowl.x+=.58*sin(bowl.y*.86);
 float rim=dot(bowl*bowl,vec2(.024,.038))*(basin.z<1.?1.:1.+.12*sin(p.x*1.14+p.y*.44));
 vec2 wave=vec2(paint(p*vec2(2.,6.)+clock*.36),paint(p*vec2(5.,2.)-clock*.41))-.5;
 float rings=0.;
 for(int i=0;i<6;i++){
  vec2 offset=p-tracks[i].xy;
  float age=tracks[i].z;
  float phase=length(offset)-age*1.84;
  float wake=tracks[i].w*(1.-smoothstep(.47,1.,age))*exp(-phase*phase*46.);
  wave+=offset/max(.05,length(offset))*wake*sin(phase*29.)*.42;
  rings+=wake*max(0.,cos(phase*29.));
 }
 float shallow=smoothstep(.33,1.,rim+.08*wave.x);
 vec3 bed=mix(vec3(.045,.316,.359),vec3(.535,.785,.595),shallow);
 vec2 uv=gl_FragCoord.xy/viewport+wave*vec2(.014,.036);
 vec3 reflected=texture(reflection,clamp(uv,.002,.998)).rgb;
 float fresnel=pow(1.-abs(ray.y),3.);
 float strength=reflectivity*(1.-step(.05,abs(waterY-world.y)));
 float dark=hiddenSoft(world);
 bed*=mix(vec3(1),vec3(.56,.62,.74),dark);
 vec3 c=mix(bed,mix(vec3(.57,.766,.84),reflected,strength),.18+.59*fresnel);
 float sparkle=smoothstep(.34,.48,wave.x+.31*wave.y)*smoothstep(.26,.65,paint(p*vec2(3.,21.)+clock*.68));
 c+=vec3(.99,.88,.62)*(.38*sparkle*(1.-.8*dark)+.21*rings);
 // A broken path of light towards the sun.
 vec3 n=normalize(vec3(wave.x*.55,1.,wave.y*.55));
 c+=vec3(1.,.90,.66)*smoothstep(.965,.992,dot(reflect(ray,n),sun))*.7*(1.-dark);
 float foam=smoothstep(.861,.99,rim+.17*wave.x);
 c+=vec3(.67,.81,.65)*foam*(.16+.42*paint(p*15.+wave))*(1.-.5*dark);
 c+=vec3(.26,.39,.19)*shallow*smoothstep(.64,.83,paint(p*7.+wave))*(1.-fresnel);
 // Close by one sees a little way down, straight below more than ahead. Alpha is how much the water hides.
 float d=distance(world,eye),clear=(1.-smoothstep(5.,16.,d))*(1.-smoothstep(.15,.75,fresnel))*.42;
 color=vec4(air(c,world,eye),eye.y<world.y?.86:1.-clear);
}`

export const ribbonFrag = /* glsl */`
in vec3 world,vNormal;
flat in float kind,tint,lush;
in float tip,vein,dark;
uniform vec3 eye;
out vec4 color;
${cabin}
${brush}
void main(){
 if(inCab(world))discard;
 vec3 n=normalize(vNormal),c,ray=normalize(world-eye);
 vec2 p=world.xz;
 // Thin leaves glow when the sun is behind them.
 float through=pow(max(0.,dot(ray,sun)),3.)*(1.-dark);
 if(kind==9.){
  c=mix(vec3(.117,.213,.057),vec3(.774,.725,.208),smoothstep(.06,1.,tip)*.81+.14*tint);
  // A pale midrib, fine ribs beside it and one half turned from the light.
  c*=.84+.22*tint+.10*smoothstep(-.02,.02,vein)+.05*smoothstep(-.2,.2,sin(vein*22.));
  c+=vec3(.16,.17,.08)*(1.-smoothstep(.06,.12,abs(vein)));
  if(tint>1.5)c=vec3(.974,.757,.358);
  c*=mix(vec3(1),vec3(.56,.60,.72),dark*.85);
  c*=1.+.3*through;
 }else{
  float field=meadowField(p),dry=fract(tint);
  vec3 meadow=mix(meadowColor(field),vec3(.36,.50,.16),lush);
  vec3 stem=mix(meadow*vec3(.47,.59,.42),meadow*vec3(1.11,1.08,.91),smoothstep(.02,.74,tip));
  vec3 bright=mix(vec3(.76,.826,.346),vec3(1.,.839,.373),smoothstep(.39,.76,field));
  c=mix(stem,bright,smoothstep(.43,1.,tip)*(.36+.31*dry));
  c*=.81+.17*dry+.17*max(0.,dot(n,sun))+.13*(smoothstep(-.03,.03,vein)-.5);
  c+=.06*(1.-smoothstep(.08,.16,abs(vein)));
  c*=mix(vec3(1),vec3(.45,.484,.653),dark);
  c+=bright*through*tip*.30;
 }
 color=vec4(air(c,world,eye),0.);
}`

export const solidFrag = /* glsl */`
in vec3 world,vNormal;
flat in float kind,tint;
in float tip,vein;
uniform vec3 eye;
uniform bool mirrored;
uniform float waterY;
out vec4 color;
${cabin}
${brush}
${shadow}
void main(){
 if(inCab(world))discard;
 if(mirrored&&world.y<waterY)discard;
 vec3 n=normalize(vNormal),c;
 float dark=smoothstep(.12,.88,hiddenSoft(world+n*.07));
 float l=mix(dot(n,sun),min(dot(n,sun),-.05),dark),lit=.5*smoothstep(-.10,.02,l)+.5*smoothstep(.34,.46,l);
 if(kind==12.){
  // A notch, a pale rim and forking veins.
  float cut=abs(fract(vein/6.28318+.5)-.5)*6.28318;
  if(cut<.20&&tip>.10)discard;
  float spoke=abs(fract(vein*2.0690)-.5),fork=abs(fract(vein*4.1380+.25)-.5);
  c=mix(vec3(.13,.36,.20),vec3(.44,.66,.24),smoothstep(.05,.95,tip)*(.55+.5*tint));
  c*=.90+.16*smoothstep(-.03,.03,spoke-.25);
  float line=max(1.-smoothstep(.02,.05,spoke*tip),smoothstep(.5,.56,tip)*(1.-smoothstep(.02,.05,fork*tip)));
  c=mix(c,vec3(.68,.80,.38),.55*line*smoothstep(.05,.15,tip));
  c=mix(c,vec3(.56,.36,.24),smoothstep(.93,.97,tip)*.7);
  c*=.72+.35*(1.-dark);
 }else if(kind==13.){
  c=tint<0.?mix(vec3(.93,.52,.10),vec3(1.,.82,.26),lit):mix(vec3(.80,.22,.44),vec3(1.,.94,.90),smoothstep(.12,.80,tip));
  if(tint>=0.)c*=1.-.14*(1.-smoothstep(.05,.13,abs(vein)))-.10*smoothstep(-.02,.02,vein);
  c*=.80+.22*lit;
 }else{
  // Rows of kernels in a folded husk.
  vec2 seat=vec2(vein*2.2282,tip*8.5+.5*step(.5,fract(vein*1.1141)));
  vec2 q=(fract(seat)-.5)*vec2(1.,1.1);
  float kernel=1.-smoothstep(.36,.47,length(q)),shine=1.-smoothstep(.10,.16,length(q-vec2(-.14,.16)));
  c=mix(vec3(.66,.36,.07),vec3(1.,.76,.17),kernel)+vec3(.0,.14,.36)*shine;
  float husk=tip+.30*abs(sin(vein*2.));
  float rib=smoothstep(.15,.35,abs(fract(vein*3.5)-.5));
  c=mix(mix(vec3(.30,.44,.10),vec3(.62,.72,.24),rib),c,smoothstep(-.26,-.22,husk))*(.70+.34*lit);
 }
 c*=mix(vec3(1),vec3(.66,.69,.82),dark*.8);
 color=vec4(air(c,world,eye),0.);
}`
