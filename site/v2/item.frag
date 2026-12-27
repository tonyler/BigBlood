#version 300 es
precision highp float;
in vec2 q;
flat in float cell,glow;
in float range;
uniform sampler2D items;
out vec4 color;
vec4 drawing(vec2 p){
 p=clamp(p,-.985,.985)*vec2(.5,-.5)+.5;
 return texture(items,(p+vec2(mod(cell,4.),floor(cell*.25)))/vec2(4,2));
}
void main(){
 if(cell>7.5){
  color=vec4(.13,.11,.2,.5*glow*(1.-smoothstep(.25,1.,length(q))));
  return;
 }
 vec4 d=drawing(q);
 vec3 c=d.rgb/max(d.a,.01);
 float a=d.a;
 if(glow>0.){
  // A bright brush line around the drawing: warm to take, green fits, grey refuses.
  float rim=0.;
  for(int i=0;i<8;i++){
   float t=float(i)*.7854;
   rim=max(rim,drawing(q+.034*vec2(cos(t),sin(t))).a);
  }
  vec3 tone=glow>2.5?vec3(.7,.72,.76):glow>1.5?vec3(.72,.95,.45):vec3(1.,.93,.6);
  c=mix(tone,c,a);
  a=max(a,rim*min(1.,glow));
 }
 if(a<.3)discard;
 color=vec4(mix(c,vec3(.7,.73,.8),1.-exp(-range*.0042)),a);
}
