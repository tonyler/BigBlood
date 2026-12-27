"""Generate the second entry point from the same world, controls and passes."""
from pathlib import Path
import hashlib,re
root=Path(__file__).parent/'site'
art=root/'v2'
def read(name):return (root/name).read_text()
def patch(s,a,b):
    assert s.count(a)==1,a
    return s.replace(a,b)
host=patch(read('host.js'),"await link('')","await link('v2/')")
host=host.replace('gl.enable(gl.DEPTH_TEST)',read('v2/draw.js')+'gl.enable(gl.DEPTH_TEST)',1)
host=patch(host,'desktop?1.75:1','desktop?1.45:1')
host=patch(host,'desktop?3600000:1100000','desktop?1780000:920000')
(art/'host.js').write_text(host)
v=patch(read('vert'),'out vec3 world,normal;', 'out vec3 paperPos;\nout vec3 world,normal;')
v=patch(v,'vein=0.;world=pos;', 'paperPos=pos;vein=0.;world=pos;')
v=patch(v,'if(kind==17.)kind=3.;','if(kind==17.){kind=3.;vein=2.;}')
v=patch(v,'  world=base.xyz+local;', '  if(kind==4.)paperPos=local;\n  world=base.xyz+local;')
v=patch(v,'   if(shape.w>1.&&j<3.)tint+=1.;','''   if(shape.w>1.&&j<2.){
    float size=height*1.21;
    world=vec3(base.x,groundAt(base.xz)-.02,base.z);
    world.xz+=across*size*.43*side+dir*size*tip*tip*.16;
    world.y+=size*tip;
    paperPos=vec3(side*.5+.5,1.-tip,0.);
    tint=3.;
   }''')
(art/'vert').write_text(v)
f=patch(read('frag'),'void main(){',read('v2/surface')+'\nvoid main(){')
a=f.index('  c=mix(haze')
b=f.index(' }else{',a)
f=f[:a]+'  c=peaks(ray);\n'+f[b:]
a=f.index('   if(rim>61.)')
b=f.index('  }else if(kind==7.',a)
f=f[:a]+'''   if(rim>65.)discard;
   vec2 uv=abs(fract((p+paint(p*2.)*.09)*vec2(.24,.51))*2.-1.);
   vec3 grass=texture(ridge,(vec2(403,529)+uv*vec2(137,39))/vec2(2172,724)).rgb;
   vec3 dirt=texture(ridge,(vec2(712,586)+uv*vec2(295,30))/vec2(2172,724)).rgb;
   if(margin>.4)c=mix(c,mix(dirt,grass,smoothstep(1.19,1.5,path))*(.76+.34*light),.61);
'''+f[b:]
# Replace the procedural overlays where painted marks supply the details.
a=f.index('   if(kind==2.||kind==6.||kind==15.)')
b=f.index('  }\n  if((kind==0.',a)
f=f[:a]+'''   if(kind==3.){
    float leaf=paint((paperPos.xy+paperPos.z*.47)*13.);
    float edge=paint((paperPos.zy+paperPos.x*.28)*29.);
    if(abs(dot(n,ray))+.56*leaf+.46*edge<.75)discard;
    c=mix(vec3(.069,.122,.115),vec3(.69,.725,.25),smoothstep(-.19,.47,l+.89*(leaf-.5)+.47*(edge-.5)));
   }
   if(kind==4.)c=mix(vec3(.26,.225,.32),vec3(.79,.71,.55),lit);
'''+f[b:]
f=patch(f,'  }\n  if((kind==0.',read('v2/materials')+'  }\n  if((kind==0.')
f=patch(f,'  float d=distance(world,eye);','''  if(kind==9.&&tint<1.5)c=mix(c,swatch(vec2(.5+vein*.42,1.-min(1.,tip)),vec2(1020,532),vec2(82,217)),.51);
  if(kind==5.)c*=.75+.49*swatch(abs(fract(p*.62)*2.-1.),vec2(158,1018),vec2(107,128));
  if(kind==5.&&tint>2.){
   vec4 poppy=texture(atlas,(vec2(424,823)+paperPos.xy*vec2(370,420))/1254.);
   if(poppy.a<.42)discard;
   c=poppy.rgb;
  }
  float d=distance(world,eye);''')
(art/'frag').write_text(f)
release=hashlib.sha256(b''.join((root/file).read_bytes() for file in ['index.html','v2/host.js','v2/vert','v2/frag','v2/ink.png','v2/valley.png','v2/sky.png'])).hexdigest()[:12]
page=read('index.html').replace('<title>','<base href="../">\n<title>').replace('VALLEY 05 · UNDERGROWTH','SUNVALE II · INK &amp; WASH').replace('BigBlood · Sunvale','Sunvale II · Ink and Wash')
page=re.sub(r'\./host.js\?v=[a-f0-9]+','./v2/host.js?v='+release,page)
(art/'index.html').write_text(page)
print('Ink release',release)
