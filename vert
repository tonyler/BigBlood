#version 300 es
layout(location=0) in vec3 pos;
layout(location=1) in vec4 base;
layout(location=2) in vec4 shape;
uniform mat4 vp;
uniform int mode;
uniform vec3 eye;
uniform float clock;
out vec3 world,normal;
flat out float kind,tint;
out float tip;
void main(){
 world=pos;normal=vec3(0,1,0);kind=float(mode);tint=shape.w;tip=0.;
 if(mode==1)world=eye+pos*280.;
 if(mode==2){
  kind=shape.z;
  vec3 radii=vec3(base.w,shape.xy);
  normal=normalize(pos/radii);
  world=base.xyz+pos*radii*(1.+.105*sin(dot(pos,vec3(7,8,2))+tint*31.));
 }
 if(mode==3){
  kind=5.;
  float j=float(gl_VertexID/3),a=j*2.4+tint*25.;
  vec2 dir=vec2(sin(a),cos(a));
  tip=gl_VertexID%3==2?1.:0.;
  float side=gl_VertexID%3==0?-1.:1.;
  world=base.xyz;
  world.xz+=dir*(.06*j+tip*.09)+vec2(dir.y,-dir.x)*side*.038*(1.-tip);
  world.y+=tip*shape.x*(1.-.09*j);
  world.x+=tip*(.06+.05*sin(clock*1.6+base.x*.7+base.z));
 }
 gl_Position=vp*vec4(world,1.);
}
