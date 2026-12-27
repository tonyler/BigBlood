#version 300 es
precision highp float;
in vec3 world,normal;
flat in float kind,tint;
in float tip;
uniform vec3 eye;
uniform sampler2D shade;
out vec4 color;
float hash(vec2 p){
 vec3 q=fract(p.xyx*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);
}
float paint(vec2 p){
 vec2 a=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(hash(a),hash(a+vec2(1,0)),f.x),mix(hash(a+vec2(0,1)),hash(a+1.),f.x),f.y);
}
void main(){
 vec3 ray=normalize(world-eye),sun=normalize(vec3(-.75,.8,-.4));
 vec3 haze=vec3(.86,.886,.815);
 vec3 c;
 if(kind==1.){
  c=mix(haze,vec3(.295,.633,.818),smoothstep(-.05,.65,ray.y));
  vec2 uv=ray.xz/max(.055,ray.y)*vec2(1.4,2.);
  float cloud=paint(uv)*.65+paint(uv*2.6)*.25+paint(uv*6.)*.1;
  c=mix(c,mix(vec3(.86,.88,.87),vec3(1,.981,.885),smoothstep(.54,.65,cloud)),smoothstep(.54,.61,cloud)*smoothstep(.08,.29,ray.y));
  c+=vec3(.38,.27,.12)*pow(max(0.,dot(ray,sun)),12.);
 }else{
  vec3 n=normalize(normal);
  vec3 face=normalize(cross(dFdx(world),dFdy(world)));
  vec2 p=world.xz;
  float field=paint(p*.103)+.22*paint(p*.47);
  vec3 meadow=mix(vec3(.45,.594,.227),vec3(.91,.712,.285),smoothstep(.26,.75,field));
  if(kind==0.){
   if(face.y<0.)face=-face;
   float light=dot(face,sun);
   float path=abs(p.x-4.8*sin(p.y*.145)-1.5*sin(p.y*.31))+.38*paint(p*2.)+.15*paint(p*9.);
   c=mix(vec3(.925,.768,.51),meadow,smoothstep(1.04,1.56,path));
   c*=.81+.28*light+.11*(paint(p*4.)-.5)+.07*(paint(p*19.)-.5);
   c=mix(c, mix(vec3(.38,.39,.57),vec3(.993,.86,.687),smoothstep(-.15,.85,light))+.07*paint(p*.7),smoothstep(62.,74.,max(abs(p.x),abs(p.y))));
  }else if(kind==5.){
   c=meadow*(.78+tip*.42)+vec3(.13,.09,.0)*tint;
   if(tint>.982&&tip>.6)c=vec3(1,.96,.78);
  }else{
   float l=dot(n,sun)*.66+.34*dot(face,sun)+.23*(paint(p*4.+world.y)-.5);
   float lit=.32*smoothstep(-.38,.05,l)+.4*smoothstep(.04,.23,l)+.28*smoothstep(.52,.72,l);
   c=mix(vec3(.245,.159,.18),vec3(.6,.367,.2),lit);
   if(kind==3.)c=mix(vec3(.072,.245,.238),mix(vec3(.265,.555,.244),vec3(.74,.783,.233),tint),lit);
   if(kind==4.)c=mix(vec3(.335,.34,.414),vec3(.867,.747,.58),lit);
  }
  if(kind==0.||kind==5.)c*=mix(vec3(1),vec3(.48,.62,.77),texture(shade,p/160.+.5).r);
  float d=distance(world,eye);
  c=mix(c,vec3(.61,.74,.812),1.-exp(-d*.008));
  c=mix(c,haze,smoothstep(85.,190.,d)*.8);
 }
 color=vec4(c,1);
}
