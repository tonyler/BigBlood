#version 300 es
// Small drawn things: a card that faces the eye, or a soft shadow on the ground.
layout(location=0) in vec3 centre;
layout(location=1) in vec4 look; // size, drawing (8 = shadow), turn, glow
layout(location=2) in float near;
uniform mat4 vp;
uniform vec3 eye;
out vec2 q;
flat out float cell,glow;
out float range;
void main(){
 int id=gl_VertexID%6;
 q=vec2(id==1||id==4||id==5?1.:-1.,id==2||id==3||id==5?1.:-1.);
 cell=look.y;glow=look.w;
 vec3 world=centre;
 if(cell>7.5){
  world.xz+=q*look.x*.5;
  world.y+=dot(q*look.x*.5,vec2(look.z,near));
 }else{
  vec3 away=normalize(eye-centre);
  vec3 right=normalize(cross(vec3(0,1,0),away)+vec3(1e-5,0,0)),up=cross(away,right);
  float s=sin(look.z),c=cos(look.z);
  vec2 p=mat2(c,s,-s,c)*q*look.x*.5;
  world+=right*p.x+up*p.y+away*near;
 }
 range=distance(world,eye);
 gl_Position=vp*vec4(world,1);
}
