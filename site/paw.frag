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
  // Short fur: strokes lie along the arm and break up every edge of light.
  float stroke=volume(vec3(rest.x*11.,rest.y*11.,rest.z*2.6));
  float tuft=volume(vec3(rest.x*4.5,rest.y*4.5,rest.z*1.7)+7.);
  float cream=smoothstep(-.03,.09,-rest.z-.74+.55*(stroke-.5)+.3*(tuft-.5)-.12*rest.y);
  if(mark.y>3.5&&mark.z>.5)cream=smoothstep(.35,.6,mark.w+.4*(stroke-.5));
  float under=smoothstep(.05,-.35,rest.y+.3*(stroke-.5));
  vec3 sunny=mix(vec3(.89,.645,.40),vec3(.98,.86,.70),max(cream,under*.6));
  vec3 cool=mix(vec3(.50,.315,.315),vec3(.66,.535,.60),max(cream,under*.6));
  float v=l+.42*(stroke-.5)+.2*(tuft-.5);
  c=mix(cool,sunny,smoothstep(-.12,.2,v));
  c=mix(c,min(sunny*1.13+.03,1.),smoothstep(.62,.8,v));
  float hair=volume(vec3(rest.x*34.,rest.y*34.,rest.z*4.));
  c*=.89+.13*stroke+.10*hair;
  c=mix(c,cool*1.12,smoothstep(.74,.86,hair)*.35);
  // Ink settles in the folds between the toes.
  float fold=min(abs(rest.x),abs(abs(rest.x)-.45+.15*(rest.z+.6)));
  if(mark.y<3.5)c=mix(c,vec3(.27,.15,.17),(1.-smoothstep(.008,.038,fold+.03*(stroke-.5)))*smoothstep(.5,.78,-rest.z)*smoothstep(-.3,-.1,rest.y)*.85);
  c+=vec3(.16,.10,.05)*pow(1.-abs(dot(n,ray)),3.)*smoothstep(-.3,.4,l);
 }else if(kind==1.){
  float g=volume(rest*7.);
  c=mix(vec3(.36,.205,.25),vec3(.66,.42,.42),smoothstep(-.15,.3,l+.3*(g-.5)));
  c+=vec3(.16,.13,.12)*smoothstep(.72,.86,l+.2*(g-.5));
 }else if(kind==2.){
  c=mix(vec3(.17,.11,.15),vec3(.36,.25,.25),smoothstep(-.1,.3,l));
  c+=vec3(.5,.45,.4)*smoothstep(.93,.98,dot(reflect(ray,n),sun));
 }else if(kind==3.||kind==9.){
  vec3 q=kind==3.?rest*vec3(16,18,16):rest*vec3(6,9,6);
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
  if(kind==9.)c=mix(c,mix(vec3(.24,.30,.11),vec3(.63,.66,.24),smoothstep(.3,.9,v)),smoothstep(1.38,1.5,moss)*.8);
 }else if(kind==4.){
  bool cob=bites>0.&&mark.z>1.-.27*bites+.012*sin(mark.y*75.4);
  float row=floor(mark.y*12.),x=fract(mark.y*12.)*2.-1.;
  float down=mark.z*17.+.5*mod(row,2.),y=fract(down)*2.-1.;
  float gap=max(abs(x)*abs(x),y*y);
  float each=hash(vec2(row,floor(down)+3.));
  c=mix(vec3(.80,.43,.13),vec3(1.,.76,.20)*(.9+.14*each),smoothstep(-.2,.2,l+.2*(each-.5)));
  c=mix(c,vec3(1.,.93,.58),smoothstep(.55,.8,l-.5*gap)*.8);
  c=mix(c,vec3(.55,.27,.12),smoothstep(.62,1.,gap)*.7);
  if(cob){
   c=mix(vec3(.62,.46,.38),vec3(.93,.80,.56),smoothstep(-.2,.25,l));
   c*=.78+.22*smoothstep(.75,.3,gap);
  }
 }else if(kind==5.){
  float rib=paint(vec2(mark.y*17.,mark.z*2.5+3.));
  vec3 leaf=mix(vec3(.50,.63,.24),vec3(.84,.82,.46),smoothstep(.45,1.,mark.z+.25*(rib-.5)));
  c=mix(leaf*vec3(.60,.66,.70),leaf,smoothstep(-.2,.2,l+.35*(rib-.5)));
  c*=.86+.22*rib;
  c*=.86+.14*smoothstep(.0,.06,abs(mark.y-.5));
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
