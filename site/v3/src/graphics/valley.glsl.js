import { brush, shadow } from './paint.js'

// ---- Where things are ------------------------------------------------------
const place = /* glsl */`
uniform vec3 eye;
uniform bool mirrored;
uniform float waterY;
vec4 project(vec3 world){
 if(mirrored)world.y=2.*waterY-world.y;
 return projectionMatrix*viewMatrix*vec4(world,1.);
}
`
export const groundVert = /* glsl */`
${place}
out vec3 world,vNormal;
void main(){
 world=position;vNormal=normal;
 gl_Position=project(world);
}`
export const skyVert = /* glsl */`
${place}
out vec3 world;
void main(){
 world=eye+position*280.;
 gl_Position=project(world);
}`

// Every trunk, crown, stone, rail and ear grows from one unit ball.
export const solidVert = /* glsl */`
in vec4 base,shape;
in vec2 bend;
uniform float clock;
${place}
out vec3 world,vNormal;
flat out float kind,tint;
out float tip,vein;
void main(){
 vec3 pos=position,normal;
 kind=shape.z;tint=shape.w;tip=0.;vein=0.;
 vec3 radii=vec3(base.w,shape.xy);
 if(kind==6.)radii.xz=vec2(.17*shape.x);
 if(kind==8.)radii.y=base.w;
 if(kind==15.)radii=vec3(.18,.22,.18);
 normal=normalize(pos/radii);
 vec3 local=pos*radii*(1.+.115*sin(dot(pos,vec3(7,8,2))+tint*31.));
 if(kind==6.)local.xz+=pos.y*vec2(base.w,shape.y);
 if(kind==2.||kind==6.)local.xz*=1.-.18*pos.y;
 if(kind==2.||kind==6.)local.x+=(local.y+(kind==6.?shape.x:0.))*.105*sin(33.*tint);
 if(kind==2.){
  float flare=1.-smoothstep(-.78,-.18,pos.y);
  local.xz*=1.+.68*flare;
  local.x+=.12*shape.x*sin(tint*17.)*(pos.y*pos.y-.3);
 }
 if(kind==3.||kind==17.){
  local.xz*=1.+.15*sin(8.*pos.y+pos.x*3.+tint*26.);
  local.y+=.13*base.w*sin(pos.z*5.+pos.x*3.+tint*43.);
  local.x+=.033*sin(clock*1.25+base.x+pos.y)*max(0.,pos.y+.45);
 }
 if(kind==4.){
  vec3 slab=pos/max(.68,max(abs(pos.y),max(abs(pos.x),abs(pos.z))));
  slab.y=min(slab.y,.67+.22*pos.x+.13*pos.z);
  slab.x+=.23*pos.y;
  float a=tint*13.;
  slab.xz=mat2(cos(a),-sin(a),sin(a),cos(a))*slab.xz;
  // Cut bevels across the block and shear along bedding planes.
  vec3 cut=normalize(vec3(cos(a),.83,sin(a)));
  slab-=cut*max(0.,dot(slab,cut)-.75);
  slab.y-=.13*abs(slab.x+.28*slab.z);
  slab.x+=.105*smoothstep(-.18,-.04,slab.y)+.07*sin(a+slab.z*6.);
  local=mix(pos,slab,.81)*radii*(.97+.1*sin(dot(pos,vec3(3,8,7))+a));
  normal=normalize(local);
  tip=pos.y;
 }
 if(kind==12.){
  local=pos*radii;
  tip=length(pos.xz);
  vein=atan(pos.x,pos.z)+tint*9.;
  local.y+=.017*sin(vein*5.)*tip+.012*sin(clock+base.x);
 }
 if(kind==13.&&tint>=0.){
  local=pos*radii;
  local.xz=mat2(cos(tint),-sin(tint),sin(tint),cos(tint))*local.xz;
  local.y+=pos.z*.043+.014*pos.x*pos.x;
  tip=pos.z*.5+.5;
 }
 if(kind==14.){
  local=pos*radii;
  local.x+=pos.y*.069+.043;
  local.x+=.057*(sin(clock*1.72-dot(base.xz,vec2(.89,.41))))*.79;
  tip=pos.y;
  vein=atan(pos.x,pos.z);
 }
 if(kind==11.)local=clamp(pos*1.65,-1.,1.)*radii;
 if(kind==10.){
  local=clamp(pos*1.65,-1.,1.)*radii;
  local.y+=local.z*tint/radii.z;
 }
 if(kind==8.){
  float axial=clamp(pos.z*1.36,-1.,1.);
  local.xy=pos.xy*radii.xy/max(length(pos.xy),.48);
  local.z=axial*radii.z;
  tip=length(local.xy)/base.w;
  local.y+=tint*axial;
  normal=vec3(pos.xy,abs(pos.z)>.74?sign(pos.z):0.);
  mat2 turn=mat2(cos(shape.x),-sin(shape.x),sin(shape.x),cos(shape.x));
  local.xz=turn*local.xz;
  normal.xz=turn*normal.xz;
  tint=shape.x;
 }
 if(kind==3.&&tint<0.)local.xz*=.84-.5*pos.y;
 if(kind==6.||(kind>=12.&&kind!=17.)){
  float fade=1.-smoothstep(24.,44.,distance(eye.xz,base.xz));
  if(kind==6.)local-=pos.y*vec3(base.w,shape.x,shape.y);
  local*=fade;
  if(kind==15.)local+=pos.y*vec3(base.w,-shape.x,shape.y);
  if(kind==6.)local+=pos.y*vec3(base.w,shape.x,shape.y);
 }
 world=base.xyz+local;
 if(kind==14.){
  float f=(world.y-base.y+.85)/tint;
  world.xz+=bend*f*f*tint*.64;
  world.y-=length(bend)*f*f*tint*.23;
 }
 if(kind==17.){
  float f=smoothstep(-1.,1.35,(world.y-base.y)/shape.x);
  world.xz+=bend*shape.x*f*.94;
  world.y-=length(bend)*shape.x*f*.34;
  kind=3.;
 }
 vNormal=normal;
#ifdef CAST
 // Crowns cast a little less than their size; their leaves draw the edge.
 if(kind==3.)world=base.xyz+(world-base.xyz)*.93;
 gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
#else
 gl_Position=project(world);
#endif
}`

// Twenty curved ribbons: a tuft, a corn plant or a spray of leaves.
export const ribbonVert = /* glsl */`
in vec4 base,shape;
in vec2 bend;
uniform float clock;
uniform highp sampler2D land;
${place}
${shadow}
out vec3 world,vNormal;
flat out float kind,tint;
out float tip,vein,dark;
float groundAt(vec2 xz){
 // Mesh memory runs along z first. Interpolate the actual diagonal.
 vec2 q=xz.yx+120.;
 ivec2 cell=ivec2(floor(q));
 vec2 f=fract(q);
 float z=texelFetch(land,cell+ivec2(1,0),0).r;
 float x=texelFetch(land,cell+ivec2(0,1),0).r;
 if(f.x+f.y<1.)return texelFetch(land,cell,0).r*(1.-f.x-f.y)+dot(f,vec2(z,x));
 return texelFetch(land,cell+1,0).r*(f.x+f.y-1.)+dot(1.-f,vec2(x,z));
}
void main(){
 kind=shape.z;tint=shape.w;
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
  float edge=abs(root.x-4.8*sin(root.y*.145)-1.5*sin(root.y*.31));
  float verge=smoothstep(1.02,1.66,edge+.09*sin(root.y*15.+root.x*6.));
  float cover=(1.-smoothstep(base.w*.42,base.w,range))*verge;
  height*=cover*(.69+.51*seed);
  float turn=a+.85*sin(a*7.)+.3*gust*tip;
  vec2 width=vec2(cos(turn),-sin(turn));
  float radius=(.008+.008*fract(seed*7.7))*(1.-tip*tip)*cover;
  vec2 arc=dir*(.26+.4*seed)+vec2(.3+.23*gust,.07+.08*sin(clock+a));
  vec2 foot=root+width*side*radius*(1.-tip);
  world.xz=root+width*side*radius+height*arc*tip*tip;
  world.y=groundAt(foot)-.012+height*tip*(1.-.2*dot(arc,arc)*tip*tip);
  tint=seed;
  if(shape.w>1.&&j<3.)tint+=1.;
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
 }else{
  // Clusters on the outer shell flutter independently of the crown.
  float level=fract(j*.329+shape.w)*1.78-.89;
  if(kind==18.)level=.1+.89*fract(j*.382+shape.w);
  vec3 axis=vec3(dir.x*sqrt(1.-level*level),level,dir.y*sqrt(1.-level*level));
  float fade=1.-smoothstep(22.,44.,range);
  vec3 anchor=axis*vec3(base.w,shape.xy);
  anchor.xz*=1.+.15*sin(8.*level+axis.x*3.+tint*26.);
  anchor.y+=.13*base.w*sin(axis.z*5.+axis.x*3.+tint*43.);
  anchor*=1.+.115*sin(dot(axis,vec3(7,8,2))+tint*31.);
  if(tint<0.)anchor.xz*=.84-.5*level;
  world+=anchor*(kind==18.?.82:.91);
  float span=fade*min(.49,base.w*.54)*(.73+.52*seed);
  if(kind==18.)span*=1.24;
  world.xz+=span*(dir*tip+across*side*(kind==18.?.23:.29)*sin(tip*3.14159));
  if(kind==18.)world.y+=span*(.71*tip+.12*abs(side));
  world.y+=span*(tip*(level*.4-.48)+.2*sin(3.14*tip)+.12*gust*tip);
  normal=normalize(axis+vec3(0,.35,0));
 }
 if(kind==5.||kind==9.){
  float f=tip*tip*height;
  world.xz+=bend*f*(kind==9.?.64:.93);
  world.y-=length(bend)*f*(kind==9.?.23:.58);
 }
 if(kind==18.){
  float f=smoothstep(-1.,1.35,(world.y-base.y)/shape.x);
  world.xz+=bend*shape.x*f*.94;
  world.y-=length(bend)*shape.x*f*.34;
  kind=16.;
 }
 vNormal=normal;
 dark=0.;
#ifdef CAST
 gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
#else
 dark=hidden(world+normal*(kind==16.?.22:.05));
 if(kind==5.)dark=dusk(vec3(root.x,world.y,root.y),dark);
 gl_Position=project(world);
#endif
}`

// ---- How they are painted --------------------------------------------------
export const castFrag = /* glsl */`void main(){}`

export const skyFrag = /* glsl */`
in vec3 world;
uniform vec3 eye;
out vec4 color;
${brush}
void main(){
 vec3 ray=normalize(world-eye),haze=vec3(.86,.796,.72);
 vec3 c=mix(haze,vec3(.33,.504,.642),sqrt(smoothstep(-.09,.64,ray.y)));
 vec2 uv=ray.xz/max(.04,ray.y);
 float h=ray.y+.02*paint(uv*1.2);
 // Wisps follow curved bands above the cloud banks.
 vec2 stroke=vec2(ray.x+ray.z,h-.22*ray.x*ray.x);
 float streak=paint(stroke*vec2(4,110))*.66+paint(stroke*vec2(13,290))*.34;
 float bank=paint(uv*1.26)*.65+paint(uv*3.)*.25+paint(uv*8.)*.1;
 float mass=bank-1.6*abs(h-.175)-.035;
 c=mix(c,mix(vec3(.827,.768,.729),vec3(1,.917,.788),smoothstep(.59,.62,mass+.04*ray.x)),smoothstep(.543,.555,mass));
 c=mix(c,vec3(1,.907,.786),smoothstep(.53,.82,streak)*(.095+.84*exp(-abs(stroke.y-.384)*29.)));
 // The sun the shadows point away from.
 float glow=max(0.,dot(ray,sun));
 c=mix(c,vec3(1.,.90,.70),.34*pow(glow,9.)+.4*pow(glow,90.));
 c=mix(c,vec3(1.,.985,.90),smoothstep(.99905,.99925,glow));
 color=vec4(c,0.);
}`

export const groundFrag = /* glsl */`
in vec3 world,vNormal;
uniform vec3 eye;
uniform bool mirrored;
uniform float waterY;
out vec4 color;
${brush}
${shadow}
void main(){
 if(mirrored&&world.y<waterY)discard;
 vec2 p=world.xz;
 float rim=max(abs(p.x),abs(p.y));
 vec3 face=normalize(cross(dFdx(world),dFdy(world)));
 if(face.y<0.)face=-face;
 // Rolling meadow, but mountains keep their cut faces.
 vec3 n=normalize(mix(normalize(vNormal),face,smoothstep(58.,63.,rim)));
 float light=dot(n,sun);
 float field=meadowField(p);
 vec3 meadow=meadowColor(field);
 float path=abs(p.x-4.8*sin(p.y*.145)-1.5*sin(p.y*.31))+.38*paint(p*2.)+.15*paint(p*9.);
 vec3 c=mix(vec3(.887,.715,.49),meadow,smoothstep(1.17,1.53,path));
 c*=.77+.38*light+.14*(paint(p*4.)-.5)+.095*(paint(p*19.)-.5);
 float d=distance(world,eye);
 if(path<1.86){
  float grit=paint(p*vec2(38.,55.));
  float stone=paint(p*vec2(12.,17.))+.18*grit;
  float close=1.-smoothstep(9.,24.,d);
  c+=close*(.079*(grit-.5)-.13*smoothstep(.86,.95,stone)+.155*smoothstep(.96,1.04,stone));
  // Two worn wheel lines and drifted dust.
  float rut=abs(abs(p.x-4.8*sin(p.y*.145)-1.5*sin(p.y*.31))-.52);
  c*=1.-.10*(1.-smoothstep(.06,.27,rut+.10*paint(p*5.)))*(1.-smoothstep(1.1,1.5,path));
 }
 // Broken strokes stay anchored to the slope when blades become subpixel.
 vec2 lean=vec2(p.x-.48*p.y,p.y);
 float fleck=paint(lean*vec2(6.,2.));
 float stroke=smoothstep(.57,.84,fleck)-.22;
 c+=meadow*stroke*.19*smoothstep(1.38,1.66,path)*(1.-smoothstep(25.,57.,distance(eye.xz,p)));
 vec2 plot=abs(p-(p.x>0.?vec2(8,-20):vec2(-24,14)))-vec2(5.55,5.08);
 float margin=max(plot.x,plot.y)+.38*(paint(p*2.)-.5);
 if(margin<.54)c=mix(c,vec3(.417,.278,.165)*(.87+.16*cos((p.x-(p.x>0.?8.:-24.))*7.06)+.26*paint(p*6.)),1.-smoothstep(-.24,.54,margin));
 if(rim>61.){
  vec2 rock=p+world.y*vec2(.38,.17);
  float grain=paint(rock*.44)+.35*paint(rock*1.9)-.65;
  float l=light+.48*grain;
  float plane=.68*smoothstep(.03,.16,l)+.32*smoothstep(.56,.66,l);
  vec3 stone=mix(vec3(.278,.252,.36),vec3(.729,.611,.49),plane)+grain*.19;
  vec3 snow=mix(vec3(.565,.543,.72),vec3(1.,.891,.759),plane);
  float frost=smoothstep(17.,18.1,world.y+grain*6.+face.y*5.);
  c=mix(c,mix(stone,snow,frost),smoothstep(62.,78.,rim));
 }
 if(rim<78.)c*=mix(vec3(1),vec3(.45,.484,.653),dusk(world,hiddenSoft(world+vec3(0,.03,0),gl_FragCoord.xy)));
 color=vec4(air(c,d),0.);
}`

export const waterFrag = /* glsl */`
in vec3 world,vNormal;
uniform vec3 eye;
uniform float clock,waterY,reflectivity;
uniform vec4 tracks[6];
uniform vec2 viewport;
uniform sampler2D reflection;
out vec4 color;
${brush}
${shadow}
void main(){
 vec2 p=world.xz;
 vec3 ray=normalize(world-eye);
 vec2 basin=p-(p.x<0.?vec2(-12,-15):vec2(28,24));
 basin.x+=.58*sin(basin.y*.86);
 float rim=dot(basin*basin,vec2(.024,.038))*(1.+.12*sin(p.x*1.14+p.y*.44));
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
 float dark=hiddenSoft(world,gl_FragCoord.xy);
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
 color=vec4(air(c,distance(world,eye)),0.);
}`

export const ribbonFrag = /* glsl */`
in vec3 world,vNormal;
flat in float kind,tint;
in float tip,vein,dark;
uniform vec3 eye;
out vec4 color;
${brush}
void main(){
 vec3 n=normalize(vNormal),c,ray=normalize(world-eye);
 vec2 p=world.xz;
 // Thin leaves glow when the sun is behind them.
 float through=pow(max(0.,dot(ray,sun)),3.)*(1.-dark);
 if(kind==16.){
  vec3 leaf=mix(vec3(.26,.401,.117),vec3(.69,.704,.247),clamp(tint,0.,1.));
  if(tint<0.)leaf=vec3(.21,.396,.238);
  if(tint>1.3)leaf=vec3(.968,.597,.119);
  c=mix(vec3(.102,.15,.097),leaf,smoothstep(-.48,.65,dot(n,sun))*(1.-.62*dark))*(.77+.27*tip+.1*vein)+vec3(.092,.087,.033)*(1.-smoothstep(.01,.12,abs(vein)));
  c+=leaf*through*.45;
 }else if(kind==9.){
  c=mix(vec3(.117,.213,.057),vec3(.774,.725,.208),smoothstep(.06,1.,tip)*.81+.14*tint);
  c*=.81+.24*tint+.08*sin(vein*37.+tint*21.)+.055*paint(p*29.);
  c+=.073*vein+.105*exp(-abs(vein)*19.);
  if(tint>1.5)c=vec3(.974,.757,.358);
  c*=mix(vec3(1),vec3(.56,.60,.72),dark*.85);
  c*=1.+.3*through;
 }else{
  float field=meadowField(p),dry=fract(tint);
  vec3 meadow=meadowColor(field);
  vec3 stem=mix(meadow*vec3(.47,.59,.42),meadow*vec3(1.11,1.08,.91),smoothstep(.02,.74,tip));
  vec3 bright=mix(vec3(.76,.826,.346),vec3(1.,.839,.373),smoothstep(.39,.76,field));
  c=mix(stem,bright,smoothstep(.43,1.,tip)*(.36+.31*dry));
  c*=.81+.17*dry+.17*max(0.,dot(n,sun))+.055*vein;
  c+=.032*exp(-abs(vein)*14.);
  if(tint>1.&&tip>.65){
   c=mix(vec3(.67,.196,.358),vec3(1.,.693,.64),smoothstep(.65,.97,tip));
   if(tint>1.64)c=vec3(1.,.864,.54);
  }
  c*=mix(vec3(1),vec3(.45,.484,.653),dark);
  c+=bright*through*tip*.30;
 }
 color=vec4(air(c,distance(world,eye)),0.);
}`

export const solidFrag = /* glsl */`
in vec3 world,vNormal;
flat in float kind,tint;
in float tip,vein;
uniform vec3 eye;
uniform bool mirrored;
uniform float waterY;
out vec4 color;
${brush}
${shadow}
void main(){
 if(mirrored&&world.y<waterY)discard;
 vec3 ray=normalize(world-eye),n=normalize(vNormal);
 vec3 face=normalize(cross(dFdx(world),dFdy(world)));
 vec2 p=world.xz;
 float dark=hiddenSoft(world+n*(kind==3.?.30:kind==2.||kind==6.?.10:.07),gl_FragCoord.xy);
 float open=1.-dark;
 vec3 c;
 if(kind==8.){
  c=mix(vec3(.181,.107,.103),vec3(.50,.29,.145),.46+.33*n.y+.2*sin(world.x*63.+paint(p*4.)));
  if(abs(dot(face.xz,vec2(sin(tint),cos(tint))))>.8&&tip<.91)c=vec3(.86,.619,.354)*(.88+.11*sin(tip*38.));
 }else{
  float l=dot(n,sun)*.76+.24*dot(face,sun);
  // What another thing hides from the sun falls into the painting's own dark tone.
  if(kind!=3.)l=mix(l,min(l,-.05),dark);
  float lit=smoothstep(-.12,.28,l);
  c=mix(vec3(.174,.117,.164),vec3(.424,.273,.197),lit)*(.83+.26*paint(vec2(p.x+p.y,world.y*.31)*18.));
  if(kind==10.||kind==11.){
   vec2 board=kind==10.?vec2(world.y-tint*p.y/.94,p.y):vec2(p.x+p.y,world.y);
   float grain=paint(board*vec2(86.,3.)+paint(board*7.));
   float split=smoothstep(.12,.22,grain);
   c=mix(vec3(.248,.141,.099),vec3(.596,.394,.217),.31+.51*lit+.17*n.y)*(.62+.48*grain+.17*split);
  }
  if(kind==12.){
   if(cos(vein)>.976&&tip>.14)discard;
   c=mix(vec3(.117,.325,.207),vec3(.482,.65,.235),tip*tint);
   c+=.079*smoothstep(.94,1.,cos(vein*15.+tip*1.7));
  }
  if(kind==13.)c=tint<0.?vec3(1.,.718,.186):mix(vec3(.747,.167,.379),vec3(1.,.954,.863),.75*tip+.25*lit);
  if(kind==14.){
   float kernels=.5+.25*cos(vein*13.)+.25*cos(tip*51.);
   c=mix(vec3(.285,.411,.077),vec3(1.,.708,.142)*(.78+.27*kernels),smoothstep(-.55,-.33,tip+.26*cos(vein*3.)))*(.76+.24*lit);
  }
  if(kind==2.||kind==6.||kind==15.){
   vec3 bark=world*vec3(19,1.43,19);
   float grain=volume(bark+volume(world*2.7)*1.4);
   c=mix(vec3(.172,.112,.129),vec3(.464,.282,.183),lit)*(.78+.36*grain);
   c*=.77+.23*smoothstep(.14,.28,grain);
   // Low sun catches the rim of a trunk.
   c+=vec3(.20,.12,.05)*lit*pow(1.-abs(dot(n,ray)),3.);
  }
  if(kind==3.){
   vec3 q=world*vec3(1.,1.24,1.);
   float cluster=volume(q*3.4);
   float leaf=volume(q*10.)+.54*volume(q*24.)-.77;
   float edge=abs(dot(n,ray));
   if(edge+.66*leaf+.51*cluster<.49)discard;
   float value=l+leaf*.82+.62*(cluster-.5)+.22*n.y-.62*dark;
   float band=.29*smoothstep(-.32,-.21,value)+.44*smoothstep(.19,.27,value)+.27*smoothstep(.68,.77,value);
   vec3 bright=mix(vec3(.31,.411,.149),vec3(.711,.704,.259),clamp(tint,0.,1.));
   if(tint<0.)bright=vec3(.274,.452,.292);
   if(tint>1.3)bright=vec3(.99,.682,.175);
   c=mix(vec3(.085,.123,.123),bright,band)+.074*leaf;
   c+=vec3(.154,.137,.052)*smoothstep(.25,.48,leaf)*smoothstep(-.38,.47,l)*open;
  }
  if(kind==4.){
   vec3 q=vec3(p.x,world.y+.19*p.x-.12*p.y,p.y);
   float chip=volume(q*9.)+.36*volume(q*23.);
   float layer=volume(q*vec3(2.,12.,2.)+chip*.33);
   float split=mix(dot(face,sun),-.1,dark)+.21*chip;
   float grit=volume(q*57.);
   float quartz=abs(fract(q.y*4.6+.55*volume(q*3.1)+.14*chip+tint)-.5);
   float fault=abs(fract(q.x*1.26+q.z*.68+q.y*.38+chip*.09+layer*.05+tint)-.5);
   float detail=1.-smoothstep(4.,15.,distance(world,eye));
   c=mix(vec3(.291,.265,.334),vec3(.806,.678,.536),.71*smoothstep(.21,.33,split)+.29*lit);
   c*=.8+.18*chip+.16*layer;
   c*=.73+.27*smoothstep(.08,.18,layer);
   float seam=fract(q.y*3.3+chip*.085+tint);
   c*=.78+.22*smoothstep(.0,.051,seam);
   c+=vec3(.106,.092,.063)*smoothstep(.932,1.,seam)*lit;
   c+=detail*(.128*(grit-.5)+.09*(chip-.6)+.14*(layer-.5));
   c+=vec3(.18,.15,.116)*detail*(1.-smoothstep(.007,.036,quartz))*smoothstep(.38,.72,chip);
   c*=1.-detail*.31*(1.-smoothstep(.003,.019,fault))*smoothstep(.24,.43,layer);
   c+=vec3(.097,.086,.07)*smoothstep(.82,.93,grit)*detail;
   float moss=n.y+.59*paint(p*3.)+.24*chip+.21*tint;
   c=mix(c,mix(vec3(.184,.241,.077),vec3(.626,.657,.21),smoothstep(.54,1.,chip+.24*(grit-.5)))*mix(1.,.62,dark),smoothstep(1.18,1.33,moss)*.86);
   c*=.68+.32*smoothstep(-.51,.3,tip);
  }
 }
 if(kind!=3.&&kind!=4.)c*=mix(vec3(1),vec3(.66,.69,.82),dark*.8);
 // Only structural silhouettes carry ink. Terrain, foliage and water stay soft.
 float ink=kind==4.?.61:(kind==2.||kind==6.||kind==8.||kind==10.||kind==11.?.82:0.);
 color=vec4(air(c,distance(world,eye)),ink);
}`
