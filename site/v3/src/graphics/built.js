import { BufferAttribute, BufferGeometry, CanvasTexture, DoubleSide, FrontSide, GLSL3, LinearFilter, LinearMipmapLinearFilter, Mesh, ShaderMaterial, Vector3, Vector4 } from '../../vendor/three.core.js'
import { DOTS, PAINTS, PATTERN, round } from '../world/kit.js'
import { faces, floorOf } from './cover.js'
import { brush, heaven, shadow } from './paint.js'
import { castFrag } from './valley.glsl.js'
import { draw } from './signs.js'
import { Stowed } from './stowed.js'
import { Closer } from './closer.js'
import { once } from './textures.js'
import { rounded } from './globe.js'
import { beams } from './beams.js'

// Everything put together from the building kit: houses, furniture, signs, cars. One shader
// knows every paint of the kit, so a whole house is one or two drawings.
const kinds = PAINTS.map((name, i) => `const float ${name.toUpperCase()}=${i}.;`).join('')
const vert = /* glsl */`
in vec4 tint;
in vec3 look;
uniform bool mirrored;
uniform float waterY,clock;
uniform vec3 eye;
${rounded}
${kinds}
out vec3 world,rest,facing,flatways;
out vec4 tone;
out vec2 at;
flat out float kind;
#ifdef MOVING
${shadow}
uniform mat4 stands;
uniform vec2 size;
out float gloom;
#endif
void main(){
 rest=position;flatways=normal;tone=tint;kind=look.x;at=look.yz/(kind==SIGN?${DOTS}.:${PATTERN}.);
 mat4 here=modelMatrix;
#ifdef USE_INSTANCING
 here*=instanceMatrix;
#endif
 world=(here*vec4(position,1.)).xyz;
 facing=mat3(here)*normal;
 // What lives in the sea moves by itself.
 if(kind==KELP){
  // Swaying: at.y is how far above its root.
  float s=.05*at.y*at.y/(1.+.12*at.y);
  world.xz+=s*vec2(sin(clock*.8+at.x+at.y*.45),cos(clock*.6+at.x*1.7+at.y*.4));
 }else if(kind==FISH){
  // Fish swim round the middle of a cell of four metres, at.x away from it; at.y is where on the way.
  vec3 mid=floor(world/4.)*4.+2.,d=world-mid;
  float way=at.x>0.?1.:-1.,r=abs(at.x),a=at.y+way*clock*(.75/(r+.6)+.08),s=sin(a),c=cos(a);
  d.z+=.09*sin(clock*8.+at.y*9.+d.x*7.)*smoothstep(.12,-.3,d.x);
  if(way>0.)d.xz=-d.xz;
  vec3 n=facing;if(way>0.)n.xz=-n.xz;
  vec2 q=vec2(d.x,d.z-r*(1.+.16*sin(clock*.31+at.y*2.)));
  world=mid+vec3(q.x*c+q.y*s,d.y+.35*sin(clock*.5+at.y*3.),q.y*c-q.x*s);
  facing=vec3(n.x*c+n.z*s,n.y,n.z*c-n.x*s);
 }else if(kind==BUBBLE){
  // Bubbles rise from where they are: the colour tells how far, how big and how much they stray.
  float high=tint.x*25.5,t=fract(at.y+clock*1.5/max(high,.6)),big=tint.y*.255*(.55+.45*t)*smoothstep(0.,.05,t)*(1.-smoothstep(.97,1.,t)),a=at.y*40.+clock*(1.+at.y);
  vec2 e=vec2(mod(at.x,2.),floor(at.x*.5))*2.-1.;
  world+=vec3(sin(a)*tint.z*2.55,t*high,cos(a*.8)*tint.z*2.55)+big*(e.x*vec3(viewMatrix[0].x,viewMatrix[1].x,viewMatrix[2].x)+e.y*vec3(viewMatrix[0].y,viewMatrix[1].y,viewMatrix[2].y));
  rest=vec3(e,0.);
 }
 #ifdef MOVING
 // What drives takes the shade as a whole, a little more in front or behind: hard shadows of
 // leaves that race over bare steel only flicker.
 float s=0.;
 for(int i=0;i<9;i++)s+=hidden((stands*vec4(size.x*(float(i%3)-1.),1.1,clamp(dot(world-stands[3].xyz,stands[2].xyz),-size.y,size.y)*.5+size.y*.55*(float(i/3)-1.),1.)).xyz);
 gloom=dusk((stands*vec4(0.,.6,0.,1.)).xyz,s/9.);
 #endif
 vec3 p=world;
 if(mirrored)p.y=2.*waterY-p.y;
 gl_Position=seen(rounded(p));
 // A sign is a finger's breadth in front of its board: too little from afar, where the two would fight.
 if(kind==SIGN)gl_Position.z-=min(1.2e-6*gl_Position.w,.004/max(gl_Position.w,.1));
}`
const frag = /* glsl */`
in vec3 world,rest,facing,flatways;
in vec4 tone;
in vec2 at;
flat in float kind;
#ifdef MOVING
in float gloom;
#endif
uniform vec3 eye;
uniform float clock,waterY,mud;
uniform bool mirrored;
uniform sampler2D signs;uniform float sheet;
#ifndef ARENA
uniform highp sampler2D where;uniform sampler2D close;uniform vec2 fresh;
#endif
uniform vec4 lamps[4];
uniform vec3 lampTint[4],film;
out vec4 color;
${kinds}
${brush}
${shadow}
#define is(k) (abs(kind-k)<.5)
// A thin line that stays calm far away.
float seam(float d,float w,float px){return (1.-smoothstep(w,w+px*1.5,d))*min(1.,2.*w/px);}
// A crack runs where the noise v is one half, equally thin wherever it goes.
float split(float v,float px){return seam(abs(v-.5)/max(.35,fwidth(v)/px),.007,px);}
// Where a joint between two stones of a row is, instead of at a whole number.
float joint(float n,float row){return n+.44*(hash(vec2(n+.5,row*3.+1.))-.5);}
// A wall of bricks, each burnt a little differently.
vec3 bricked(vec2 p,vec3 base,float px){
 float row=floor(p.y/.105),x=p.x/.26+.5*mod(row,2.),u=fract(x)*.26,w=fract(p.y/.105)*.105,each=hash(vec2(floor(x),row));
 return mix(base*(.86+.26*each),vec3(.80,.74,.66),seam(min(min(u,.26-u),min(w,.105-w)),.006,px)*.75);
}
float disc(vec2 p,float r,float px){return 1.-smoothstep(r-px,r+px,length(p));}
#ifdef ARENA
${heaven}
vec3 sky(vec3 r){return heaven(normalize(r));}
#else
vec3 sky(vec3 r){return mix(vec3(.86,.84,.80),vec3(.40,.60,.80),smoothstep(-.1,.7,r.y));}
#endif
// The film at the Moonlight: a Huahua runs home over the hills under a big moon.
vec3 movie(vec2 p){
 float t=clock,cut=mod(t,24.);
 vec3 c=mix(vec3(.20,.16,.36),vec3(.07,.08,.22),p.y+.2);
 if(cut<16.){
  c=mix(c,vec3(1.,.95,.78),disc(p-vec2(1.0,.42),.27,.01));
  c+=.6*step(.985,hash(floor(p*34.)))*step(.1,p.y)*(.5+.5*sin(t*3.+p.x*40.));
  for(float i=0.;i<3.;i++){
   float h=-.12-.17*i+.13*sin(p.x*(1.6+i*.5)+t*(.3+.35*i)+i*2.)+.05*sin(p.x*4.+t*(.5+.5*i));
   c=mix(c,mix(vec3(.27,.22,.44),vec3(.08,.07,.15),i*.5),smoothstep(.006,-.006,p.y-h));
  }
  float hop=abs(sin(t*7.));vec2 q=p-vec2(-.35+.25*sin(t*.4),-.28+.09*hop);
  float d=length(q/vec2(1.35,.9))-.11;
  d=min(d,length(q-vec2(.15,.13))-.10);
  d=min(d,length((q-vec2(.235,.10))/vec2(1.5,.8))-.035);
  for(float s=-1.;s<2.;s+=2.){vec2 e=q-vec2(.13+.05*s,.25);d=min(d,length(vec2(e.x-.25*s*e.y,e.y*.45))-.045);}
  for(float s=-1.;s<2.;s+=2.){float a=sin(t*14.+s*1.4)*.7;vec2 e=q-vec2(.10*s,-.07);e=mat2(cos(a),sin(a),-sin(a),cos(a))*e;d=min(d,max(abs(e.x)-.021,abs(e.y+.06)-.08));}
  c=mix(c,vec3(.95,.74,.32),smoothstep(.006,-.006,d));
 }else{
  // Close by: two very big eyes.
  c=vec3(.95,.74,.32)*(.85+.15*p.y);
  for(float s=-1.;s<2.;s+=2.){
   vec2 e=p-vec2(.42*s,.05);float lid=step(e.y,.34-.75*smoothstep(.94,1.,sin(t*1.7)));
   vec3 w=mix(vec3(1),vec3(.12,.08,.12),disc(e-vec2(.05*sin(t),0.),.24,.01));w=mix(w,vec3(1),disc(e-vec2(.08,.1),.07,.01));
   c=mix(c,mix(vec3(.72,.5,.2),w,lid),disc(e,.33,.01));
  }
  c=mix(c,vec3(.12,.08,.12),disc((p-vec2(0,-.40))/vec2(1.5,1.),.09,.01));
 }
 return c*(.93+.07*hash(vec2(floor(t*18.),floor(p.y*90.))));
}
void main(){
 #ifndef SOLID
 if(mirrored&&world.y<waterY)discard;
 if(gl_FrontFacing==mirrored)discard;
 #endif
 vec3 n=normalize(facing),f=normalize(flatways),base=tone.rgb,ray=world-eye;
 float far=length(ray),fine=1.-smoothstep(9.,34.,far),ink=.75,shine=0.,own=0.;
 ray/=far;
 // Along the surface: sideways and up, or x and z on floors.
 bool level=abs(f.y)>.75;
 vec2 p=level?rest.xz:vec2(dot(rest,normalize(vec3(f.z,0.,-f.x)+vec3(1e-5,0,0))),rest.y);
 if(!level)p.y/=max(.3,sqrt(1.-f.y*f.y));
 float px=max(max(fwidth(p.x),fwidth(p.y)),.0005);
 // Hand painted: every surface is a little uneven.
 float dab=volume(rest*2.3+3.)-.5,grit=volume(rest*21.)-.5;
 base*=1.+.10*dab+.05*grit*fine;
 if(is(PLANKS)){
  float row=floor((level?p.x:p.y)/.155),y=fract((level?p.x:p.y)/.155)*.155,x=(level?p.y:p.x)+hash(vec2(row,3.))*3.,end=abs(fract(x/2.3)-.5)*2.3;
  base*=.93+.14*hash(vec2(row,floor(x/2.3)));
  base*=1.+.12*(paint(vec2(x*2.6,(row+y/.155)*7.))-.5)*fine;
  base=mix(base,base*.52,max(seam(min(y,.155-y),.004,px),seam(1.15-end,.003,px)));
 }else if(is(GRAIN)){
  // Fine lines along the wood: up and down on what stands, sideways on what lies.
  vec2 q=level?p:p.yx;
  float wave=q.y+.012*sin(q.x*3.+dab*6.);
  base*=.93+.15*paint(vec2(q.x*1.7,wave*21.))*mix(.5,1.,fine);
  base*=1.-.16*smoothstep(.62,.80,paint(vec2(q.x*.9+4.,wave*46.)))*fine;
 }else if(is(PAPER)){
  // Paper and tiles on the walls of rooms: 0 stripes, 1 diamonds, 2 sprigs of flowers, 3 white tiles, 4 little stars.
  float calm=1.-smoothstep(.012,.05,px);
  base*=1.+.05*(paint(p*1.7)-.5);
  if(at.x<.5){
   float u=abs(fract(p.x/.26)-.5)*.26;
   base*=mix(1.,.91+.09*smoothstep(.062-px,.062+px,u),calm);
   base=mix(base,base*.80,max(seam(abs(u-.074),.003,px),seam(u,.003,px)*.6)*calm);
  }else if(at.x<1.5){
   vec2 q=vec2(p.x+p.y*.62,p.x-p.y*.62)/.30,g=fract(q)-.5;
   base=mix(base,base*.80,seam(.5-max(abs(g.x),abs(g.y)),.012,px*3.5)*calm);
   base=mix(base,mix(base*.72,vec3(.95,.75,.40),.45),max(disc(g,.085,px*3.5),disc(abs(g)-vec2(.13),.035,px*3.5))*calm);
  }else if(at.x<2.5){
   float row=floor(p.y/.30);vec2 q=vec2(fract(p.x/.34+.5*mod(row,2.))-.5,fract(p.y/.30)-.5)*vec2(.34,.30),b=q-vec2(0.,.035);
   float r=length(b),petals=.030*(1.+.38*cos(5.*atan(b.x,b.y)));
   float stem=smoothstep(.004+px,.004,abs(q.x+.12*q.y))*step(q.y,.02)*step(-.085,q.y);
   vec2 l=vec2(abs(q.x)-.026,q.y+.045);l=mat2(.72,.69,-.69,.72)*l;
   float leaves=smoothstep(1.+30.*px,1.-30.*px,length(l/vec2(.026,.011)));
   base=mix(base,mix(base*.78,vec3(.44,.60,.42),.5),max(stem,leaves)*calm*.85);
   base=mix(base,mix(base*.80,vec3(.86,.44,.42),.45),smoothstep(petals+px,petals-px,r)*calm);
   base=mix(base,vec3(.98,.86,.52),disc(b,.010,px)*calm);
  }else if(at.x<3.5){
   vec2 q=p/.17,g=abs(fract(q)-.5);float each=hash(floor(q));
   base*=.95+.08*each;
   base=mix(base,base*.74,seam((.5-max(g.x,g.y))*.17,.004,px));
   vec2 e=fract(q)-vec2(.22,.76);
   base+=.10*smoothstep(.10,.02,length(e*vec2(1.,2.2)))*calm*fine;
   shine=.10*smoothstep(-.2,.6,reflect(ray,n).y);
  }else{
   vec2 q=p/.36,c=floor(q),e=(fract(q)-.5-.5*(vec2(hash(c),hash(c+7.))-.5))*.36;
   float a=atan(e.x,e.y),r=length(e),s=.026*(.62+.38*cos(5.*a))*(.6+.7*hash(c+3.));
   base=mix(base,vec3(.98,.80,.46),smoothstep(s+px,s-px,r)*calm*.9);
  }
 }else if(is(BRICK)){
  base=bricked(p,base,px);
 }else if(is(TILES)){
  float row=floor(p.y/.26),x=p.x/.24+.5*mod(row,2.),u=fract(x)-.5,w=fract(p.y/.26),lip=w-.30+.30*sqrt(max(0.,1.-u*u*3.6));
  base*=.84+.28*hash(vec2(floor(x),row));
  base*=1.-.42*(smoothstep(.16,.0,lip)*step(0.,lip)+step(lip,0.)*.45)*mix(.35,1.,fine);
  base*=.90+.14*w;
 }else if(is(SIGN)){
  base=texture(signs,at*vec2(1.,sheet)).rgb;own=tone.b>.998?.9:0.;ink=.35;
  #ifdef ARENA
  own=max(own,.5);                                    // to be read, in the shade too
  #else
  // Close by there may be a finer picture of it, see closer.js. The one that came last is still settling in.
  int nr=int(tone.r*255.+.5)+256*int(tone.g*255.+.5);
  vec4 finer=texelFetch(where,ivec2(nr&63,nr>>6),0);
  if(finer.z>0.)base=mix(base,texture(close,at*finer.zw+finer.xy).rgb,smoothstep(.016,.011,px)*(float(nr)==fresh.x?fresh.y:1.));
  #endif
 }else if(is(CHECKS)){
  vec2 q=p*max(at.x,1.),g=abs(fract(q)-.5);
  float odd=mod(floor(q.x)+floor(q.y),2.);
  odd=mix(.5,odd,smoothstep(1.2,.3,px*at.x));
  base*=mix(1.,.60,odd);
  base=mix(base,base*.8,seam(.5-max(g.x,g.y),.012,px*at.x)*fine);
 }else if(is(SLABS)){
  float row=floor(p.y/.5),x=p.x/.72+.37*row,u=fract(x)*.72,w=fract(p.y/.5)*.5;
  base*=.90+.18*hash(vec2(floor(x),row));
  base=mix(base,base*.62,seam(min(min(u,.72-u),min(w,.5-w)),.006,px));
 }else if(is(BLOCKS)){
  // Great stones, laid long ago: at.x long and at.y high, worn at their edges, and no two alike: their
  // joints wander, and some are two flat ones. With at.x below 0 it is one stone by itself.
  bool alone=at.x<0.;vec3 bare=base;
  vec2 size=max(at,vec2(.2));
  float row=floor(p.y/size.y+.002),x=p.x/size.x+.5*mod(row,2.)+.35*hash(vec2(row,7.)),n=floor(x),a=joint(n,row),b=joint(n+1.,row);
  if(x<a){n-=1.;b=a;a=joint(n,row);}else if(x>b){n+=1.;a=b;b=joint(n+1.,row);}
  float each=alone?-at.x:hash(vec2(n,row)),high=size.y,w=fract(p.y/size.y+.002)*high;
  if(size.y>.6&&each>.80){float cut=high*(.36+1.4*(each-.80));if(w<cut)high=cut;else{w-=cut;high-=cut;each-=.55;}}
  base*=.84+.22*each+.16*(paint(p*.55)-.5);
  base*=mix(vec3(1.),vec3(1.05,.97,.90),fract(each*7.3)*.8);
  base*=1.+.16*(paint(p*vec2(3.,8.)+each*9.)-.5)*fine;
  if(!alone){
   vec2 edge=min(vec2((x-a)*size.x,w),vec2((b-x)*size.x,high-w));
   float round_=min(.16,.3*high)*(.4+fract(each*5.7)),worn=.03*volume(rest*3.7)*fine;
   float gap=max(0.,(edge.x<round_&&edge.y<round_?round_-length(round_-edge):min(edge.x,edge.y))-worn);
   base=mix(base,base*.50,seam(gap,.012,px)*.85);
   base*=1.+.10*seam(abs(gap-.05),.02,px)*fine;
  }
  // Wind and sand: paler at the upper edge, dark where the shade stays.
  if(!level)base*=1.+.13*(smoothstep(.35,.05,high-w)-smoothstep(.30,.04,w))*step(.4,size.y);
  // Some are cracked.
  base*=1.-.30*step(.80,fract(each*3.1))*split(volume(rest*1.15+.12*volume(rest*9.)+each*5.),px)*fine;
  // From close by: pits in the stone, but no blots before one's nose.
  base*=1.-(.13*smoothstep(.70,.80,volume(rest*vec3(26.,44.,26.)))+.10*(volume(rest*vec3(7.,38.,7.))-.5))*smoothstep(.4,1.6,far)*(1.-smoothstep(2.,8.,far));
  // Round a worn edge the way along it turns, and stones drawn there would only flicker.
  base=mix(base,bare,smoothstep(.008,.03,px/(far+1.)));
 }else if(is(PLASTER)){
  base*=1.+.12*(paint(p*1.3)-.5)+.07*(paint(p*vec2(5.,9.))-.5)*fine;
  // Outside, at.x high and with its foot at at.y, it has seen some years.
  if(at.x>0.&&!level){
   float h=p.y-at.y,blot=paint(p*.8+7.),run=paint(vec2(p.x*4.3,p.y*.3));
   // Rain runs down from the eaves, mud splashes up at the foot.
   base*=1.-.15*smoothstep(1.3,0.,at.x-h)*smoothstep(.45,.75,run);
   base*=mix(vec3(1),vec3(.80,.76,.70),smoothstep(.75,.35,h-.7*(blot-.4)));
   // Here and there it has come off and shows the bricks: a pale edge, and the shade of its own thickness.
   float gone=volume(vec3(p*.62,rest.x*.1+rest.z*.13))+.10*(paint(p*3.1)-.5)+.05*smoothstep(1.4,.4,h)-.755,sharp=px*.5+.002;
   vec3 bricks=mix(bricked(p,mix(vec3(.72,.42,.33),base,.30),px),base,.12);
   base*=1.+.12*smoothstep(-.022,-.012,gone)*fine;
   base=mix(base,bricks*(1.-.35*smoothstep(.03,.0,gone)),smoothstep(-sharp,sharp,gone));
   base*=1.-.22*step(gone,0.)*(1.-smoothstep(.0006+px*.4,.0035+px*1.2,abs(volume(rest*.75+.10*volume(rest*8.))-.5)))*smoothstep(.42,.60,blot)*fine;
  }
 }else if(is(CLOTH)){
  base*=.95+.10*fine*(paint(p*vec2(60.,140.))*.5+paint(p.yx*vec2(60.,140.))*.5);
 }else if(is(LEAF)){
  float lawn=smoothstep(.93,.99,f.y),blot=volume(rest*16.);
  // A lawn lies flat and wide in the sun: calmer than a bush, with paler and darker patches.
  base*=mix(.66,1.22-.30*lawn,smoothstep(.30,.62,blot+.25*f.y*(1.-lawn)+.10*lawn))*mix(1.,.86+.28*paint(p*.22),lawn);
 }else if(is(METAL)||is(DIRTY)){
  vec3 up=reflect(ray,n);
  // The sky shows more and more towards the edge of a sheet. A hard line here would jump over
  // a whole door at every bump.
  float gleam=smoothstep(-.35,.75,up.y+.05*sin(rest.x*3.+rest.z*2.));
  shine=mix(.22,.42,pow(1.-abs(dot(n,ray)),2.))*gleam;
  if(tone.a>.02)shine*=.35;
 }else if(is(GLASS)){
  float slope=fract((p.x+p.y*.8)*.55);
  base+=.10*step(.40,slope)*step(slope,.52)+.06*step(.58,slope)*step(slope,.62);
  shine=.34*smoothstep(-.1,.4,reflect(ray,n).y);
 }else if(is(WET)){
  float w=paint(p*3.+vec2(clock*.5,clock*.3))+paint(p*5.-vec2(clock*.4,-clock*.6));
  base=mix(base,vec3(.93,.99,1.),.65*smoothstep(1.28,1.36,w))*(.85+.2*w);
 }else if(is(NEON)){
  float beat=.82+.18*sin(clock*3.+at.x*6.28);
  base=mix(base*1.15,vec3(1),.55*pow(abs(dot(n,ray)),3.))*beat;own=1.;ink=.2;
 }else if(is(GLOW)||is(LAMP)){
  base=mix(base,vec3(1.,.98,.92),.35*pow(abs(dot(n,ray)),2.));own=is(LAMP)?.85:1.;ink=.3;
 }else if(is(DISCO)){
  if(at.x<2.){
   vec2 cell=floor(p*2.),g=abs(fract(p*2.)-.5);
   float beat=floor(clock*2.0667),h=hash(cell+beat*7.),on=smoothstep(.42,.5,h),dying=fract(clock*2.0667);
   vec3 hue=.5+.5*cos(6.2832*(hash(cell+beat*3.)+vec3(0.,.33,.67)));
   base=mix(vec3(.16,.13,.26),mix(hue,vec3(1.,.4,.8),.25)*(1.05-.45*dying),on);
   base=mix(base,vec3(.07,.05,.12),seam(.5-max(g.x,g.y),.02,px*2.));own=1.;ink=.3;
  }else{
   vec2 q=vec2(atan(f.x,f.z)/6.2832*at.x*3.+clock*.15,acos(clamp(f.y,-1.,1.))/3.1416*at.x*1.5),g=abs(fract(q)-.5);
   float h=hash(floor(q)+floor(clock*3.));
   base=mix(vec3(.45,.45,.60),vec3(1.),step(.72,h));base=mix(base,.5+.5*cos(6.28*(h+vec3(0,.33,.67))),.35);
   base*=1.-.55*smoothstep(.36,.46,max(g.x,g.y));own=1.;
  }
 }else if(is(SCREEN)){
  own=1.;ink=.35;
  if(at.x<.5){base=movie(vec2(dot(rest-film,normalize(vec3(f.z,0.,-f.x)))/1.075,(rest.y-film.y)/1.075));}
  else if(at.x<1.5){
   float col=floor(p.x/.11),h=.12+.88*pow(hash(vec2(col,floor(clock*8.))),1.5)*(.6+.4*sin(clock*13.)),y=fract((rest.y-1.05)*.62);
   base=mix(vec3(.08,.05,.15),mix(vec3(.3,1.,.75),vec3(1.,.3,.7),y),step(y,h)*step(.18,fract(p.x/.11))*step(.25,fract(rest.y*18.)));
  }else{
   float x=fract(p.x*1.7-clock*.55),u=fract(p.x*1.7*2.),y=(fract(rest.y*2.6)-.5)*2.,beat=.7*exp(-pow((u-.5)*18.,2.))*cos((u-.5)*40.);
   base=mix(vec3(.05,.14,.13),vec3(.4,1.,.7),smoothstep(.10,.03,abs(y-beat)))*mix(.5,1.,x);
  }
 }
 #ifndef SOLID
 else if(is(BUBBLE)){
  float r=length(rest.xy);
  if(r>1.||r<.74&&length(rest.xy-vec2(-.34,.36))>.24)discard;
  base=vec3(.86,1.,1.);own=.9;ink=0.;
 }else if(is(FOAM)){
  // Where bubbles come up the sea turns white in rings that run outwards; at is the place from the middle.
  float r=length(at),w=paint(at*2.6+vec2(clock*.11,-clock*.07));
  if(r>1.||w+.35*sin(r*17.-clock*2.6)<.42+.62*r)discard;
  base=vec3(.93,1.,.99);own=.75;ink=0.;
 }
 #endif
 else if(is(FISH)){
  base=mix(base,vec3(1.,.97,.90),smoothstep(-.25,-.7,f.y)*.8)*(1.-.25*smoothstep(.5,.9,f.y));
 }else if(is(ROCK)){
  // Layers, blots and here and there a crack; on what lies level pebbles and dust.
  float flat_=smoothstep(.55,.85,f.y),warp=volume(rest*.45)*2.4,layer=paint(vec2(rest.y*1.9+warp,dot(rest.xz,vec2(.11,.07)))),blot=volume(rest*1.1+7.)-.5,v=volume(rest*.83+17.);
  base*=1.+(.34*(layer-.5)+.10*(paint(vec2(rest.y*7.+warp*3.,3.+rest.x*.2))-.5)*fine)*(1.-flat_)+.22*blot;
  float crack=abs(v-.5)+.02*volume(rest*6.);
  base*=1.-.42*smoothstep(.022,.010,crack)*(1.-smoothstep(6.,26.,far))*(1.-.6*flat_);
  vec2 q=p*2.3,c=floor(q),e=fract(q)-.5-.5*(vec2(hash(c),hash(c+7.))-.5);
  float each=hash(c+3.),r=.05+.17*each*each;
  if(flat_>0.&&each>.45){float stone=smoothstep(r+px*2.,r-px*2.,length(e*vec2(1.,1.2)));base=mix(base,base*mix(.72,1.32,smoothstep(-.1,.12,e.y+e.x)),stone*flat_*fine);}
 }else base*=1.+.04*grit*fine;
 // Dried earth creeps up from the wheels.
 if(is(DIRTY)){
  float m=mud*1.5-(rest.y-.15)*1.1+.9*(volume(rest*5.)-.5)+.5*(volume(rest*17.)-.5);
  float on=smoothstep(.30,.42,m)*smoothstep(.01,.06,mud);
  base=mix(base,mix(vec3(.45,.33,.21),vec3(.58,.45,.30),volume(rest*9.)),on*.95);shine*=1.-on;
 }
 vec3 c;
 if(tone.a>.02&&tone.a<.2){
  // In the caves: how light it is there is only looked up in the end, see view.js. What shines tells so by its ink.
  c=base*(.84+.17*n.y+.13*dot(n,vec3(.52,.2,.58)));
  c=mix(c,vec3(1.,.97,.9),shine*.5);
  if(own>.6)ink=1.;
 }else if(tone.a>.02){
  // Rooms keep their own light: soft from above, warm patches where the sun comes in. Below .3 there is no sun at all.
  float inside=smoothstep(.3,1.,tone.a),k=.80+.10*n.y+.11*smoothstep(-.03,.05,dot(n,vec3(.52,.62,.58)))+.06*smoothstep(.5,.6,dot(n,vec3(.52,.62,.58)));
  float low=world.y-1.05;
  k*=.90+.10*smoothstep(0.,.5,low);
  c=base*mix(vec3(.50,.42,.74)*(.55+.7*tone.a),vec3(1.03,1.,.95),inside)*k;
  float lit=tone.a>.3&&dot(n,sun)>.02&&own<.5?1.-hiddenSoft(world+lift(n)):0.;
  if(beyond((sunMatrix*vec4(world,1.)).xyz)>0.)lit=0.;
  c+=base*vec3(.46,.38,.18)*lit*smoothstep(.02,.2,dot(n,sun));
  if(inside<.95&&own<1.)for(int i=0;i<4;i++){
   vec3 d=lamps[i].xyz-world;float r=length(d);
   float s=max(0.,1.-r/max(.1,lamps[i].w));
   c+=base*lampTint[i]*s*s*(.35+.65*max(0.,dot(n,d/max(r,.01))))*1.5;
  }
  c=mix(c,vec3(1.,.97,.9),shine*.7);
 }else{
  float l=dot(n,sun);
  #ifdef MOVING
  float day=smoothstep(-.12,.38,l)*(1.-.8*gloom),high=smoothstep(.30,.80,l+.12*dab)*(1.-gloom);
  #else
  float hid=hiddenSoft(world+lift(n));
  #ifdef ARENA
  float day=smoothstep(-.03,.05,l)*(1.-smoothstep(.04,.96,hid)),high=smoothstep(.40,.50,l+.12*dab);
  #else
  l=mix(l,min(l,-.05),smoothstep(.12,.88,hid));
  float day=smoothstep(-.03,.05,l),high=smoothstep(.40,.50,l+.12*dab);
  #endif
  #endif
  #ifdef ARENA
  // Every place of the mini games has a light of its own, some of it from below.
  c=base*mix(inShade*(.93+.13*n.y)*indoors(open(world,n)),inLight,day);
  c+=base*fromBelow*smoothstep(.35,-1.,n.y+.25*dab);
  c+=high*day*.10*c*(1.-c);
  #else
  float low=.84+.16*smoothstep(0.,1.4,world.y-1.+.4*dab);
  c=base*mix(vec3(.60,.57,.76)*(.96+.10*n.y),vec3(.99,.965,.92),day)*mix(1.,low,step(66.,world.z));
  #endif
  #ifndef ARENA
  c=mix(c,min(c*1.09+vec3(.03,.025,.01),vec3(1)),high*day);
  #endif
  if(is(LEAF))c=mix(c,c*vec3(1.1,1.12,.8),day*.5*smoothstep(1.,.95,f.y));
  c=mix(c,sky(reflect(ray,n))*mix(.72,1.04,day),shine);
 }
 c=mix(c,base,own);
 #ifdef ARENA
 color=vec4(misty(c,ray,far*(own>.5?.45:1.)),ink);
 #else
 color=vec4(tone.a>.02?c:air(c,world,eye),ink);
 #endif
}`

// Takes the kit's lists as they are: a kit is empty afterwards.
export const geometry = kit => shaped(kit.take())
// The same from the lists themselves; `about`: the ball and the box around them, where they are known.
export function shaped({ position, normal, tint, look, index }, about = round(position)) {
  const g = new BufferGeometry()
  g.setAttribute('position', new BufferAttribute(position, 3))
  g.setAttribute('normal', new BufferAttribute(normal, 3, true))
  g.setAttribute('tint', new BufferAttribute(tint, 4, true))
  g.setAttribute('look', new BufferAttribute(look, 4))
  g.setIndex(new BufferAttribute(index, 1))
  ;[g.boundingSphere, g.boundingBox] = about
  return g
}
export const none = () => ({ lamps: { value: [0, 1, 2, 3].map(() => new Vector4()) }, lampTint: { value: [0, 1, 2, 3].map(() => new Vector3()) }, film: { value: new Vector3() }, mud: { value: 0 } })

// The paint for one thing. `own` are the values only it has: its lamps, its mud; what `moves`
// also has where it `stands`, and half its `size`. `sky`: the light of a mini game's place.
// `solid`: only for what has no bubbles or foam and is never seen in the mirror. Nothing of it is
// punched out, so the graphics chip knows early what is hidden behind and need not paint it.
export const painted = (valley, signs, own = none(), moves = false, sky = null, solid = false) => new ShaderMaterial({
  glslVersion: GLSL3, vertexShader: vert, fragmentShader: frag, side: solid ? FrontSide : DoubleSide,
  defines: { ...valley.uniforms.grain && { DICED: 1 }, ...solid && { SOLID: 1 }, ...moves && { MOVING: 1 }, ...sky && { ARENA: 1 }, TAPS: valley.quality.taps }, uniforms: { ...valley.uniforms, signs: { value: signs }, sheet: { value: 2048 / signs.image.height }, ...own, ...sky }
})

// From how far away a house still hides something worth the trouble.
export const HIDES = 220
// The lights of the dark houses, in the house's own square: x, y, z, how far they reach, their colour.
const LAMPS = {
  club: [[-2.2, 2.5, -3.4, 5.2, [0.69, 0.42, 1]], [2.8, 2.5, -3.4, 5.2, [0.35, 0.85, 1]], [-2.2, 2.5, -9.2, 5.4, [1, 0.31, 0.63]], [2.8, 2.5, -9.2, 5.4, [0.42, 1, 0.6]]],
  cabaret: [[-3, 2.2, -2.42, 4.6, [1, 0.72, 0.42]], [3, 2.2, -2.42, 4.6, [1, 0.72, 0.42]], [0, 2.2, -5.6, 4.6, [1, 0.70, 0.46]], [0, 2.5, -9.4, 6.4, [1, 0.62, 0.72]]],
  cinema: [[0, 1.6, -11.4, 8.5, [0.60, 0.62, 0.95]], [-4.4, 1.6, -3, 3.6, [1, 0.70, 0.42]], [4.4, 1.6, -3, 3.6, [1, 0.70, 0.42]], [0, 2.4, -1.6, 4.2, [1, 0.8, 0.55]]],
townhall: [[-2.4, 2.9, -13.2, 5.2, [0.92, 0.70, 0.50]], [2.4, 2.9, -13.2, 5.2, [0.92, 0.70, 0.50]], [0, 1.9, -11.2, 7.4, [0.56, 0.40, 0.30]], [0, 2.4, -2.5, 5.4, [1.35, 0.86, 0.48]]]
}
// The four spots over the stage of the Town Howl, in the same square: their light hangs in the dark.
const SPOTS = { townhall: [-3, -1, 1, 3].map(x => ({ from: [x, 3.2, -11.28], to: [x * 1.12, 0.5, -14.05], top: 0.1, low: 1.05 })) }

export class Built {
  constructor(valley, village, stowing = null, writer = null) {
    this.valley = valley
    this.signs = once(new CanvasTexture(village.board ?? draw(village.signs, village.used)))
    this.signs.minFilter = LinearMipmapLinearFilter; this.signs.magFilter = LinearFilter; this.signs.anisotropy = valley.quality.sharp; this.signs.flipY = false
    this.closer = new Closer(village.signs, valley.quality.signs, writer); Object.assign(valley.uniforms, this.closer.uniforms)
    const paint = this.paint = painted(valley, this.signs), solid = this.solid = painted(valley, this.signs, none(), false, null, true), cast = this.cast = new ShaderMaterial({
      glslVersion: GLSL3, vertexShader: 'void main(){gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(position,1.);}', fragmentShader: castFrag, side: DoubleSide, colorWrite: false
    })
    // Everybody starts in the village: what is indoors or far away is put away at once, see stowed.js.
    const stowed = this.stowed = valley.plainer.stowed = new Stowed(stowing), keep = (kit, how) => stowed.keep(geometry(kit), how), wide = kit => faces(kit.position, kit.index)
    // Where far houses are drawn plainer, their full shape may leave the chip.
    const stays = !valley.plainer.on, off = true
    const add = (g, m) => { const o = new Mesh(g, m); o.matrixAutoUpdate = false; o.renderOrder = 0; valley.scene.add(o); return o }
    const firm = o => { valley.solids.push([o, solid, paint]); return o }
    this.houses = village.houses.map(({ h, shell, inside, blind }) => {
      const veils = [shell, inside, blind].map(wide)
      const g = keep(shell, { stays }), own = LAMPS[h.key] && none(), house = { h, own, veils, shell: firm(add(g, solid)), inside: add(keep(inside, { off }), own ? painted(valley, this.signs, own, false, null, true) : solid), blind: firm(add(keep(blind, { stays: true }), solid)) }
      const [s, c] = [[0, 1], [1, 0], [0, -1], [-1, 0]][h.turn]
      house.middle = [h.x - s * h.d / 2, h.z - c * h.d / 2]
      if (own) {
        const at = (x, y, z) => new Vector3(h.x + x * c + z * s, 1.05 + y, h.z - x * s + z * c)
        LAMPS[h.key].forEach(([x, y, z, r, tint], i) => { const p = at(x, y, z); own.lamps.value[i].set(p.x, p.y, p.z, r); own.lampTint.value[i].set(...tint) })
        own.film.value.copy(at(0, 0.62 + 1.075, -h.d))
        house.tints = LAMPS[h.key].map(l => l[4])
        if (SPOTS[h.key]) valley.scene.add(house.beams = beams(SPOTS[h.key].map(b => ({ ...b, from: at(...b.from).toArray(), to: at(...b.to).toArray() })), valley.uniforms))
      }
      const shade = house.shade = new Mesh(g, cast)
      shade.matrixAutoUpdate = false
      valley.casting.add(shade); valley.shades.push(shade)
      valley.lowly.push(house.inside)
      if (house.beams) valley.lowly.push(house.beams)
      return house
    })
    // Ruins: far off nobody can look in, there a dark board stands in the doors.
    this.ruins = village.ruins.map(({ at, lamps, deep, under, reach = 1500, shell, inside, blind }) => {
      const veils = deep || under ? [] : [wide(shell), new Float32Array(0), wide(blind), ...(shell.veils ?? []).map(floorOf)]
      const away = deep || under || Math.hypot(at[0], at[1]) > 1500, g = keep(shell, { off: away }), own = none(), ruin = { at, lamps, deep, under, reach, own, veils, shell: add(g, paint), inside: add(keep(inside, { off }), painted(valley, this.signs, own)), blind: add(keep(blind, { off: away }), paint) }
      lamps.forEach(([x, y, z, r, tint], i) => { own.lamps.value[i].set(x, y, z, r); own.lampTint.value[i].set(...tint) })
      const shade = ruin.shade = new Mesh(g, cast)
      shade.matrixAutoUpdate = false
      if (!under) { valley.casting.add(shade); valley.shades.push(shade) }
      valley.lowly.push(ruin.shell, ruin.inside, ruin.blind)
      return ruin
    })
    const g = keep(village.street, { stays: true })
    this.street = firm(add(g, solid))
    const shade = this.street.shade = new Mesh(g, cast)
    shade.matrixAutoUpdate = false
    valley.casting.add(shade); valley.shades.push(shade)
  }
  // `caves`: whether one is in the caves; `peek`: at a mouth, looking in; `deep`: so far in that nothing of the land above is in sight.
  update(eye, clock, caves, deep, peek) {
    const { haze, quality, plainer } = this.valley, { stowed } = this, soon = 40 + this.valley.ahead
    // Whether a thing so far away is drawn: if it is `wanted` and its shape is at hand. Within `soon`
    // metres it is called for. Where a plainer shape is on its way, the full one is not waited for.
    const has = (mesh, far, wanted, soon) => {
      const g = mesh.geometry, ready = (wanted || far < soon) && (plainer.on && far > 24 + this.valley.ahead && !stowed.here(g) ? false : stowed.ready(g))
      if (wanted && !ready) this.late = Math.min(this.late, far)
      return wanted && ready
    }
    this.late = Infinity      // how far off the nearest thing is that should show and does not yet, for check/race.mjs
    // Shadows are thrown only near by, on phones by a plain shape of their own: side by side
    // nobody can tell its shadow from the finest one. One that comes late is drawn at once.
    const shades = (shade, far, wanted) => {
      if (wanted && far < 120) plainer.cast(shade)
      const close = wanted && far < 120, ready = close && stowed.ready(shade.geometry)
      if (ready && shade.late) this.valley.sunAt = null
      shade.late = close && !ready; shade.visible = ready
    }
    stowed.tidy()
    const { center: mid, radius } = this.street.geometry.boundingSphere, out = Math.hypot(eye.x - mid.x, eye.y - mid.y, eye.z - mid.z) - radius
    this.street.visible = !deep && haze.shows(this.street.geometry.boundingSphere, eye)
    if (this.street.visible) { plainer.suit(this.street, out); this.street.visible = stowed.ready(this.street.geometry) }
    shades(this.street.shade, out, !deep)
    const under = !caves && eye.y < 0 && Math.max(Math.abs(eye.x), Math.abs(eye.z)) > 200
    for (const { at, lamps, deep: drowned, under: buried, reach, own, shell, shade, inside, blind } of this.ruins) {
      // What lies at the bottom of the sea only shows to whoever is down there, and from there one does not see far.
      const far = Math.hypot(eye.x - at[0], eye.z - at[1]) - at[2], near = far < (under ? 48 : 75) && (under || !drowned) && Math.abs(eye.y - at[3]) < 60
      // What is in the caves shows down there, and a little of it to whoever looks into a mouth.
      if (buried) {
        const seen = caves || peek ? 130 : buried === 'seen' ? 50 : -999
        if (far < seen + soon) { plainer.suit(shell, far); plainer.suit(blind, far) }
        // Called for a little before it is needed, for unfolding takes a moment.
        shell.visible = has(shell, far, far < seen, seen + soon)
        inside.visible = has(inside, far, caves && far < 30, caves ? 20 + soon : -999)
        blind.visible = !inside.visible && has(blind, far, far < seen, seen + soon)
        continue
      }
      // From 1500 metres on everything is haze; small things are not to be made out long before (`reach`).
      if (deep) { shell.visible = shade.visible = inside.visible = blind.visible = false; continue }
      const seen = drowned ? under ? 48 : -999 : under ? 90 : Math.min(reach, haze.reach(at[3] + 30))
      if (far < seen + soon) { plainer.suit(shell, far, blind); if (!shell.whole) plainer.suit(blind, far) }
      shell.visible = has(shell, far, far < seen, seen + soon)
      shades(shade, far, far < seen)
      // Of the inside there is no plainer shape to wait for: where those are in use it is called for when one is close, until then the dark board stands there.
      inside.visible = has(inside, far, near && (!plainer.on || far <= 24 + this.valley.ahead || stowed.here(inside.geometry)), 75 + soon)
      blind.visible = !inside.visible && !shell.whole && has(blind, far, far < seen, seen + soon)
      // Torches flicker, each in its own way.
      if (near) lamps.forEach(([, , , , tint], i) => own.lampTint.value[i].set(...tint).multiplyScalar(0.9 + 0.07 * Math.sin(clock * 11 + i * 2) + 0.05 * Math.sin(clock * 23 + i * 5)))
    }
    for (const house of this.houses) {
      const { h, own, tints, shell, shade, inside, blind, middle } = house
      shell.visible = !deep && haze.shows(shell.geometry.boundingSphere, eye)
      if (house.beams) house.beams.visible = false
      if (!shell.visible) { shade.visible = inside.visible = blind.visible = false; continue }
      const off = Math.hypot(eye.x - middle[0], eye.z - middle[1]), near = off < quality.rooms && Math.abs(eye.y - shell.geometry.boundingSphere.center.y) < quality.rooms + shell.geometry.boundingSphere.radius
      const away = Math.hypot(eye.x - shell.geometry.boundingSphere.center.x, eye.y - shell.geometry.boundingSphere.center.y, eye.z - shell.geometry.boundingSphere.center.z) - shell.geometry.boundingSphere.radius * 0.7
      plainer.suit(shell, away, blind); if (!shell.whole) plainer.suit(blind, away)
      // The rooms behind the windows get plainer sooner.
      if (near) plainer.suit(inside, away * 2.5)
      shell.visible = has(shell, away, true)
      shades(shade, away, true)
      // Behind the windows it is dark until the rooms are unfolded, which are called for a little earlier.
      inside.visible = has(inside, away * 2.5, near) || !near && off < quality.rooms + 25 && has(inside, 0, false, 1)
      blind.visible = !inside.visible && !shell.whole && has(blind, away, true)
      if (!near || !own) continue
      if (house.beams) house.beams.visible = inside.visible && off < 14
      own.lampTint.value.forEach((v, i) => {
        // The club's lights take turns on the beat, the film flickers over the seats.
        const beat = Math.floor(clock * 2.0667) + i, k = h.key === 'club' ? 0.45 + 0.8 * (beat % 4 === 0 || beat % 4 === 2 && i % 2 ? 1 - 0.6 * (clock * 2.0667 % 1) : 0.1)
          : h.key === 'cinema' && !i ? 0.75 + 0.25 * Math.sin(clock * 9) * Math.sin(clock * 5.3) : 1
        v.set(...tints[i]).multiplyScalar(k)
      })
    }
  }
  // What of it hides things from this eye, and which of it is hidden: see cover.js.
  veil(cover) {
    // From near to far: what is hidden itself hides nothing more. The order of the last picture is almost right.
    const all = this.order ??= [...this.houses, ...this.ruins].filter(h => h.veils.length)
    for (const h of all) { const { center: c, radius: r } = h.shell.geometry.boundingSphere; h.far = Math.hypot(c.x - cover.ex, c.y - cover.ey, c.z - cover.ez) - r }
    for (let i = 1; i < all.length; i++) { const h = all[i]; let j = i; for (; j && all[j - 1].far > h.far; j--) all[j] = all[j - 1]; all[j] = h }
    for (const { shell, inside, blind, veils, far } of all) {
      if (far > HIDES) break
      if (!shell.visible) continue
      const { boundingSphere: { center: c, radius: r }, boundingBox } = shell.geometry
      if (!cover.sees(c.x, c.y, c.z, r) || cover.within(boundingBox)) continue
      const whose = ++cover.last
      cover.veil(veils[0], whose)
      if (inside.visible) cover.veil(veils[1], whose); else if (blind.visible) cover.veil(veils[2], whose)
      for (let i = 3; i < veils.length; i++) cover.veil(veils[i], whose)
    }
  }
  behind(off) {
    off.box(this.street, this.street.geometry.boundingBox)
    for (const { shell, inside, blind } of [...this.houses, ...this.ruins]) for (const o of [shell, inside, blind]) if (o.visible) {
      const c = o.geometry.boundingSphere.center, { eye } = this.valley.uniforms
      // The nearest first: they save painting what is behind them.
      o.renderOrder = 0.0005 * Math.min(1500, Math.hypot(c.x - eye.value.x, c.y - eye.value.y, c.z - eye.value.z)) + (o === shell ? 0 : 0.002)
      off.box(o, o.geometry.boundingBox)
    }
  }
}
