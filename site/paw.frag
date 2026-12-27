#version 300 es
precision highp float;
in vec3 rest,placed,facing;
in vec4 mark;
flat in float dim;
uniform vec3 sun,eye;
uniform float bites,hull,lit;
out vec4 color;
float hash(vec2 p){
 vec3 q=fract(p.xyx*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);
}
float paint(vec2 p){
 vec2 a=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(hash(a),hash(a+vec2(1,0)),f.x),mix(hash(a+vec2(0,1)),hash(a+1.),f.x),f.y);
}
float volume(vec3 p){
 float h=floor(p.z),f=smoothstep(0.,1.,fract(p.z));
 return mix(paint(p.xy+h*vec2(13,57)),paint(p.xy+(h+1.)*vec2(13,57)),f);
}
void main(){
 float kind=floor(mark.x+.5);
 if(kind==10.){
  float r=length(rest.xz);
  color=vec4(.16,.12,.21,.5*lit*(1.-smoothstep(.25,1.,r)));
  return;
 }
 if(hull!=0.){
  vec3 c=vec3(.17,.09,.12);
  if(lit>2.5)c=vec3(.7,.72,.76);
  else if(lit>1.5)c=vec3(.72,.95,.45);
  else if(lit>0.)c=mix(c,vec3(1,.93,.6),smoothstep(0.,.45,lit));
  color=vec4(c,0);
  return;
 }
 vec3 n=normalize(facing),ray=normalize(placed-eye),c;
 float l=dot(n,sun);
 if(kind==0.){
  // Flat gouache: one coat, a pale sock, and light that falls in three clear steps.
  float wash=volume(rest*vec3(1.7,1.7,1.1)+3.)-.5,edge=volume(rest*vec3(5.,5.,3.))-.5;
  float sock=smoothstep(-.02,.02,-rest.z-.42+.10*sin(rest.x*9.+1.)+.25*edge);
  vec3 dark=mix(vec3(.47,.29,.33),vec3(.68,.52,.53),sock);
  vec3 coat=mix(vec3(.80,.53,.31),vec3(.93,.80,.62),sock);
  vec3 light=mix(vec3(.95,.70,.41),vec3(1.,.93,.77),sock);
  float v=l+.34*wash+.16*edge;
  c=mix(dark,coat,smoothstep(-.03,.03,v));
  c=mix(c,light,smoothstep(.55,.60,v));
  // A few broad dabs of the neighbouring tone, like the leaves and the bark have.
  float dab=volume(rest*vec3(2.1,2.1,1.2)+11.)+.10*edge;
  c=mix(c,mix(coat,light,.45),smoothstep(.55,.57,dab)*smoothstep(.55,.60,v)*(1.-sock));
  // Ink settles in the folds between the toes.
  float fold=min(abs(rest.x),abs(abs(rest.x)-.49-.17*(-rest.z-.6)));
  if(mark.y<3.5)c=mix(c,vec3(.17,.09,.12),(1.-smoothstep(.012,.024,fold-.015*edge))*smoothstep(.70,.74,-rest.z)*smoothstep(-.3,-.1,rest.y));
 }else if(kind==1.){
  c=mix(vec3(.42,.25,.31),vec3(.76,.49,.48),smoothstep(-.02,.04,l));
 }else if(kind==2.){
  c=mix(vec3(.36,.24,.27),vec3(.62,.46,.41),smoothstep(-.02,.04,l));
 }else if(kind==3.){
  // The held stone: broad flat faces and two dabs of a second colour.
  float dab=volume(rest*26.+2.),edge=volume(rest*70.)-.5,v=l+.08*edge+.16*(dab-.5);
  c=mix(vec3(.37,.33,.43),vec3(.67,.575,.50),smoothstep(-.01,.05,v));
  c=mix(c,vec3(.85,.75,.61),smoothstep(.72,.76,v));
  c=mix(c,c*vec3(.86,.85,.93),smoothstep(.62,.65,dab+.1*edge));
 }else if(kind==9.){
  vec3 q=rest*vec3(6,9,6);
  float chip=volume(q*1.1)+.36*volume(q*2.9),grit=volume(q*8.);
  float layer=volume(q*vec3(.5,2.6,.5)+chip*.33);
  float v=l+.35*(chip-.68);
  c=mix(vec3(.36,.325,.41),vec3(.70,.60,.50),smoothstep(-.02,.2,v));
  c=mix(c,vec3(.85,.76,.63),smoothstep(.62,.78,v));
  float seam=abs(volume(q*.9+4.)-.5);
  c*=.76+.2*chip+.16*layer;
  c*=.72+.28*smoothstep(.0,.035,seam+.02*chip);
  c*=.86+.14*smoothstep(.1,.2,layer);
  c+=.10*(grit-.5);
  float moss=n.y+.5*chip+.35*paint(q.xz*.7);
  c=mix(c,mix(vec3(.24,.30,.11),vec3(.63,.66,.24),smoothstep(.3,.9,v)),smoothstep(1.38,1.5,moss)*.8);
 }else if(kind==4.){
  bool cob=bites>0.&&mark.z>1.-.27*bites+.012*sin(mark.y*62.8);
  float row=floor(mark.y*10.),x=fract(mark.y*10.)*2.-1.;
  float down=mark.z*11.+.5*mod(row,2.),y=fract(down)*2.-1.;
  float gap=max(abs(x)*abs(x),y*y);
  float each=hash(vec2(row,floor(down)+3.));
  c=mix(vec3(.78,.42,.17),vec3(.98,.72,.21),smoothstep(-.02,.05,l+.1*(each-.5)));
  c=mix(c,vec3(1.,.88,.46),smoothstep(.52,.58,l-.35*gap));
  c=mix(c,vec3(.45,.22,.14),smoothstep(.80,.92,gap)*.8);
  if(cob){
   c=mix(vec3(.62,.46,.38),vec3(.93,.80,.56),smoothstep(-.2,.25,l));
   c*=.78+.22*smoothstep(.75,.3,gap);
  }
 }else if(kind==5.){
  float rib=paint(vec2(mark.y*5.,mark.z*1.5+3.))-.5;
  vec3 leaf=mix(vec3(.52,.64,.25),vec3(.82,.80,.42),smoothstep(.70,.76,mark.z+.35*rib));
  c=mix(leaf*vec3(.56,.62,.72),leaf,smoothstep(-.02,.04,l+.3*rib));
  c*=.72+.28*smoothstep(.03,.05,abs(mark.y-.5));
 }else{
  // Woven willow: flat strands pass over and under the uprights.
  float twist=0.,edge;
  vec2 q=vec2(mark.y*30.,mark.z*(kind==8.?9.:10.));
  if(kind==7.){
   q=vec2(mark.y*26.+mark.z,0.);
   edge=abs(fract(q.x)*2.-1.);
  }else{
   float row=floor(q.y);
   q.x+=.5*mod(row,2.);
   edge=max(abs(fract(q.y)*2.-1.),pow(abs(fract(q.x)*2.-1.),2.)*.98);
   twist=hash(vec2(floor(q.x),row));
  }
  float grain=paint(vec2(q.x*2.,mark.z*110.+mark.y*60.*step(6.5,kind)*step(kind,7.5)));
  float v=l+.2*(grain-.5)-.25*edge*edge;
  c=mix(vec3(.36,.215,.20),vec3(.80,.555,.30),smoothstep(-.15,.2,v))*(.86+.2*twist+.1*grain);
  c=mix(c,vec3(.97,.78,.48),smoothstep(.5,.7,v)*.7);
  c=mix(c,vec3(.23,.13,.14),smoothstep(.74,.96,edge)*.85);
  if(kind==8.)c*=mix(.5,.95,smoothstep(.05,1.,mark.z));
 }
 c*=mix(vec3(1),vec3(.52,.55,.70),dim);
 if(lit>0.&&lit<1.5)c*=1.+.10*lit;
 float d=distance(placed,eye);
 c=mix(c,vec3(.696,.688,.744),1.-exp(-d*.0045));
 color=vec4(c,0);
}
