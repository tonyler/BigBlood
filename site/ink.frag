#version 300 es
precision highp float;
uniform sampler2D pigment;
uniform highp sampler2D depthMap;
in vec2 uv;
out vec4 color;
float depth(vec2 p){return 1.-texture(depthMap,p).r;}
void main(){
 vec2 pixel=1./vec2(textureSize(pigment,0));
 vec4 sampleColor=texture(pigment,uv);
 vec3 c=sampleColor.rgb;
 float paper=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))));
 vec2 stroke=pixel*(1.+paper*.33);
 float z=depth(uv);
 // A second difference rejects continuous slopes. Fade ink into the distance.
 float x=depth(uv+vec2(stroke.x,0))+depth(uv-vec2(stroke.x,0))-2.*z;
 float y=depth(uv+vec2(0,stroke.y))+depth(uv-vec2(0,stroke.y))-2.*z;
 float edge=smoothstep(.095,.38,max(abs(x),abs(y))/(z+.00018));
 float weight=.265+.32*smoothstep(.00024,.0016,z);
 c=mix(c,vec3(.09,.061,.123),sampleColor.a*weight*edge*(.75+.25*paper));
 color=vec4(c+.027*(paper-.5),1);
}
