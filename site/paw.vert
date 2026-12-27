#version 300 es
// Paws and small things. A paw is one skin whose toes, thumb and wrist bend here.
layout(location=0) in vec3 pos;
layout(location=1) in vec3 normal;
layout(location=2) in vec4 info;
uniform mat4 lens;
uniform mat4x3 frame;
uniform vec3 rig[20];
uniform vec4 bends[5];
uniform vec3 wrist;
uniform bool furry;
uniform float bites,hull;
uniform vec2 viewport;
uniform highp sampler2D shade;
uniform vec2 spot;
out vec3 rest,placed,facing;
out vec4 mark;
flat out float dim;
vec3 turn(vec3 v,vec3 k,float a){return v*cos(a)+cross(k,v)*sin(a)+k*dot(k,v)*(1.-cos(a));}
void bend(inout vec3 p,inout vec3 n,vec3 joint,vec3 axis,float a){
 p=joint+turn(p-joint,axis,a);n=turn(n,axis,a);
}
void main(){
 vec3 p=pos,n=normal;
 rest=pos;mark=info;
 if(furry){
  int j=int(info.y);
  vec4 b=bends[j];
  if(info.z>0.){
   bend(p,n,rig[j*4+1],rig[j*4+3],b.y*info.w);
   bend(p,n,rig[j*4],rig[j*4+2],b.x*info.z);
   bend(p,n,rig[j*4],vec3(0,1,0),b.z*info.z);
  }
  float a=length(wrist);
  if(a>.001)bend(p,n,vec3(0,0,.85),wrist/a,a*smoothstep(.3,1.7,pos.z));
 }
 if(info.x==4.&&info.z>1.-.27*bites+.012*sin(info.y*62.8)&&bites>0.)p.xz*=.7;
 placed=frame*vec4(p,1);
 facing=normalize(mat3(frame)*n);
 dim=textureLod(shade,(furry||hull<0.?spot:frame[3].xz)/160.+.5,1.).r;
 gl_Position=lens*vec4(placed,1);
 if(hull!=0.){
  // The ink line: the same shape a little fatter, seen from behind.
  vec4 q=lens*vec4(placed+facing*.001,1);
  vec2 d=(q.xy/q.w-gl_Position.xy/gl_Position.w)*viewport;
  gl_Position.xy+=d/max(length(d),.0001)*abs(hull)*(info.x==2.?.65:1.)*(1.+.42*sin(pos.x*5.+pos.z*4.+info.y*3.))*2./viewport*gl_Position.w;
  gl_Position.z+=.0006*gl_Position.w;
 }
}
