import { BufferAttribute, BufferGeometry, CustomBlending, DoubleSide, GLSL3, Matrix4, Mesh, OneMinusSrcAlphaFactor, PlaneGeometry, ShaderMaterial, SrcAlphaFactor, Vector2, Vector3, ZeroFactor } from 'three'
import { BONES, EAR, EYE } from '../character/huahua.js'
import { Body } from '../character/moves.js'
import { CHOICES, POTS, colours, tidy } from '../character/looks.js'
import { dress } from '../character/wardrobe.js'
import { brush, shadow } from './paint.js'
import { sunward } from './valley.js'

// Huahuas in the valley. One mesh wears everything; bones bend it and the coat, its
// markings and the face are painted here, so a new colour costs nothing.
const vert = /* glsl */`
in vec3 rest;
in vec4 info,carry,share;
uniform mat4 bones[${BONES.length}];
uniform mat4 stand;
uniform float hull;
uniform vec2 viewport;
uniform bool mirrored;
uniform float waterY;
${shadow}
out vec3 still,placed,facing;
out vec4 mark;
flat out float gloom;
void main(){
 still=rest;mark=info;
 mat4 m=stand*(bones[int(carry.x)]*share.x+bones[int(carry.y)]*share.y+bones[int(carry.z)]*share.z+bones[int(carry.w)]*share.w);
 placed=(m*vec4(position,1)).xyz;
 facing=normalize(mat3(m)*normal);
 vec3 from=stand[3].xyz;
 float s=0.;
 for(int i=0;i<6;i++){float t=float(i)*2.4;s+=hidden(from+vec3(.16*cos(t),.25+.14*float(i),.16*sin(t)));}
 gloom=dusk(from+vec3(0,.3,0),s/6.);
 mat4 lens=projectionMatrix*viewMatrix;
 vec3 p=placed;
 if(mirrored)p.y=2.*waterY-p.y;
 gl_Position=lens*vec4(p,1);
 if(hull!=0.){
  vec3 f=facing;
  if(mirrored)f.y=-f.y;
  vec4 q=lens*vec4(p+f*.001,1);
  vec2 d=(q.xy/q.w-gl_Position.xy/gl_Position.w)*viewport;
  gl_Position.xy+=d/max(length(d),.0001)*hull*(1.+.18*sin(rest.x*17.+rest.y*23.))*2./viewport*gl_Position.w;
  gl_Position.z+=.0004*gl_Position.w;
 }
}`
const n = v => '(' + v.toFixed(5) + ')'
const frag = /* glsl */`
in vec3 still,placed,facing;
in vec4 mark;
flat in float gloom;
uniform vec3 light,eye;
uniform vec3 lit[${POTS.length}],dim[${POTS.length}];
uniform float hull,blink,talk,waterY;
uniform bool mirrored;
uniform vec2 gaze;
uniform int eyes,mouth,cheeks;
uniform bool blaze,belly,socks,patched,spots;
out vec4 color;
${brush}
float in_(float d){float w=max(fwidth(d),.00001);return 1.-smoothstep(-w*.7,w*.7,d);}
// Half the width of the white blaze at a height of the face, traced from the logo.
float wide(float y){
 float w=.066*sqrt(max(0.,1.-pow(max(0.,(y-.30)/.072),2.)))-.02*step(.372,y);
 w=mix(.09,w,smoothstep(0.,.33,y));w=mix(.187,w,smoothstep(-.34,0.,y));
 w=mix(.375,w,smoothstep(-.53,-.34,y));w=mix(.43,w,smoothstep(-.69,-.53,y));
 return w;
}
float star(vec2 p,float r){float a=atan(p.x,p.y),k=mod(a+.6283,1.2566)-.6283;return length(p)*(cos(k)+1.05*abs(sin(k)))-r;}
void main(){
 if(mirrored&&placed.y<waterY)discard;
 if(gl_FrontFacing==(mirrored!=(hull!=0.)))discard;
 if(hull!=0.){color=vec4(.17,.09,.12,0);return;}
 vec3 n=normalize(facing),ray=normalize(placed-eye),ink=vec3(.17,.09,.12);
 float l=dot(n,light),day=smoothstep(-.01,.02,l);
 int kind=int(mark.x+.5),pot=int(mark.y+.5);
 vec3 c,a,b,p=still;
 float X=abs(p.x);
 vec3 coat=mix(dim[0],lit[0],day),pale=mix(dim[1],lit[1],day),rim=mix(lit[2]*vec3(.70,.60,.66),lit[2],day);
 if(kind==${0}){
  c=coat;
  vec2 h=vec2(X,p.y-.845)/.25;
  bool face=p.z>(p.y>.65?.0:.085)&&p.y>.585;
  // The ear: its own colour at the edge, white in the bowl.
  vec2 e=vec2(X-${n(EAR.root[0])},p.y-${n(EAR.root[1])}),axis=vec2(${n(EAR.tip[0] - EAR.root[0])},${n(EAR.tip[1] - EAR.root[1])});
  float along=clamp(dot(e,axis)/dot(axis,axis),0.,1.),r=mix(${n(EAR.r)},${n(EAR.s)},along)+${n(EAR.full * 4)}*along*(1.-along);
  float up=dot(e,axis)/length(axis),off=length(e-axis*along);
  if(p.y>.90&&up>.0){
   float hole=off-r*.70,skull=1.-length(vec2(p.x/.25,(p.y-.845)/.2375));
   float front=step(${n(EAR.root[2])}-${n(EAR.flat * 0.62)}*sqrt(max(0.,r*r-off*off)),p.z)*in_(skull+.02);
   c=mix(c,rim,in_(hole-.020)*front);
   c=mix(c,mix(lit[1],dim[1],.55*smoothstep(.10,-.02,up)),in_(hole)*front);
  }
  if(patched&&face)c=mix(c,rim,in_(length((p.xy-vec2(${n(EYE.at[0])},.822))/vec2(.125,.135))-1.));
  if(spots){
   vec3 q=p*vec3(8.,7.,8.)+4.;
   c=mix(c,rim,in_(.66-volume(q)-.02*step(.62,p.y)));
  }
  if(blaze&&face)c=mix(c,pale,in_(h.x-wide(h.y)));
  if(cheeks==1&&face)c=mix(c,mix(c,vec3(1.,.42,.42),.7),in_(length((vec2(X,p.y)-vec2(.160,.690))/vec2(.034,.021))-1.));
  if(cheeks==2&&face)for(int i=0;i<3;i++)c=mix(c,lit[2]*.72,in_(length(vec2(X,p.y)-vec2(.128+.024*float(i),.690+.015*float(i%2)))-.0058));
  if(belly&&p.y<.60&&p.z>0.&&X<.16)c=mix(c,pale,in_(length(vec2(p.x,p.y-.415)/vec2(.098,p.y>.415?.150:.120))-1.));
  if(socks){
   float hand=dot(vec2(X,p.y)-vec2(.243,.366),vec2(.55,-.835));
   if(X>.2&&p.y<.46)c=mix(c,pale,in_(-hand));
   if(X<.2)c=mix(c,pale,in_(p.y-.098-.012*sin(p.x*60.+p.z*50.)));
   if(p.z<-.17&&p.y<.60)c=mix(c,pale,in_(.475-p.y));
  }
  // The muzzle: a stroke down from the nose and the mouth.
  if(face&&p.z>.12){
   float d=1.;
   vec2 q=vec2(X,p.y);
   if(mouth==0)d=1.;
   else if(mouth==3)d=q.y>.640?abs(length(q-vec2(0,.628))-.044):length(q-vec2(.0423,.640));
   else d=q.y<.680?abs(length(q-vec2(.034,.680))-.034):min(length(q-vec2(0,.680)),length(q-vec2(.068,.680)));
   if(mouth!=0)d=min(d,max(X,abs(p.y-.697)-.017));
   d-=.0042;
   c=mix(c,ink,in_(d));
   float open=.030*talk;
   if(talk>.02){
    vec2 m=vec2(p.x/.036,(p.y-.640+open*.35)/open);
    float hole=length(m)-1.;
    c=mix(c,vec3(.36,.10,.14),in_(hole));
    if(hole<0.)c=mix(c,lit[4],in_(length(vec2(p.x/.026,(p.y-.640+open*1.2)/(open*.75)))-1.));
    c=mix(c,ink,in_(abs(hole)*.03-.003));
   }
  }
  c*=1.-.28*mark.w;
 }else if(kind==${1}){
  vec2 q=mark.zw;
  float r=length(q);
  c=rim;
  vec2 g=q-gaze*.16;
  vec3 dark=lit[5];
  float iris=in_(length(g)-.79);
  vec3 ball=mix(dark,dark*.62,in_(length(g)-.46));
  ball=mix(ball,min(dark*1.35+.03,vec3(1)),in_(length((g-vec2(0,-.40))/vec2(.50,.27))-1.)*.55*smoothstep(.25,.5,max(dark.r,max(dark.g,dark.b))));
  c=mix(c,ball,iris);
  if(eyes==4){
   c=mix(c,vec3(1.,.99,.90),in_(star(g-vec2(.24,.26),.27)));
   c=mix(c,vec3(1.,.99,.90),in_(star(g+vec2(.30,.28),.15)));
  }else{
   c=mix(c,vec3(1.,.995,.93),in_(length(g-vec2(.28,.38))-.235));
   c=mix(c,vec3(1.,.995,.93),in_(length(g+vec2(.33,.48))-.135));
  }
  // Lids: their edge comes down as the eye closes, and some looks keep them low.
  float inner=-q.x*mark.y,edge=1.4;
  if(eyes==1)edge=.18;
  if(eyes==3)edge=.56-.52*inner;
  edge=mix(edge,-1.05,blink);
  if(eyes==2){
   float arc=abs(length((q-vec2(0,-.42))/vec2(.62,.72))-1.)*.66;
   c=mix(coat,ink,in_(max(arc-.085,-.34-q.y)));
  }else{
   float d=edge-.10*(1.-q.x*q.x)*sign(edge)-q.y;
   c=mix(c,coat,in_(d));
   if(edge<1.1)c=mix(c,ink,in_(abs(d)-.045));
  }
 }else{
  a=lit[pot];b=dim[pot];
  float v=l;
  if(kind==${2}){
   float band=X>.17?dot(vec2(X,p.y),vec2(.738,-.674)):p.y;
   if(sin(band*165.)>.0){a=lit[1];b=dim[1];}
  }else if(kind==${3}){
   float rib=abs(fract(atan(p.x,p.z)*7.6)-.5);
   v+=.30*(rib-.25);
  }else if(kind==${4}){
   float z=abs(fract(atan(p.x,p.z)*2.55+.5)-.5)*2.,y=(p.y+p.z*.08-.967)/.022;
   if(abs(y-(z*1.5-.75))<.42){a=lit[1];b=dim[1];}
  }else if(kind==${5}){
   v+=.34*(paint(vec2(atan(p.x,p.z)*13.,p.y*9.+2.))-.5);
  }else if(kind==${6}){
   c=mix(a*.80,a,smoothstep(.0,.0025,abs(p.x-.007)));
   a=c;b=c*.72;
  }
  c=mix(b,a,smoothstep(-.01,.03,v));
  c=mix(c,min(a*1.12+.05,vec3(1)),smoothstep(.66,.70,v));
  if(kind==12)c=mix(c,vec3(1.,.98,.92),.8*smoothstep(.950,.962,dot(n,normalize(light-ray))));
  if(kind==${7}){
   // Dark glass with two slanted streaks of sky.
   float g=p.x+p.y*.55;
   c=mix(vec3(.13,.11,.17),vec3(.30,.28,.42),smoothstep(.74,.90,p.y));
   c=mix(c,vec3(.80,.90,1.),.75*(in_(abs(g-.575)-.016)+in_(abs(g-.625)-.007)));
  }
  c*=1.-.30*mark.w*step(float(kind),10.5+.5)*step(1.5,float(kind));
 }
 c*=mix(vec3(1),vec3(.52,.55,.70),gloom);
 color=vec4(air(c,distance(placed,eye)),0);
}`
const discVert = 'uniform mat4 stand;out vec2 at;void main(){at=position.xz;gl_Position=projectionMatrix*viewMatrix*stand*vec4(position,1.);}'
const discFrag = 'uniform float weight;in vec2 at;out vec4 color;void main(){color=vec4(.16,.12,.21,weight*(1.-smoothstep(.15,1.,length(at))));}'

// One Huahua standing in the valley.
export class Dog {
  constructor(scene, valley) {
    const { sunMap, sunMatrix, sunTexel, shade, viewport, mirrored, waterY, eye } = valley.uniforms
    this.body = new Body()
    this.frame = new Matrix4()
    this.uniforms = {
      sunMap, sunMatrix, sunTexel, shade, viewport, mirrored, waterY, eye, light: { value: sunward }, stand: { value: this.frame }, bones: { value: this.body.matrices },
      lit: { value: [] }, dim: { value: [] }, blink: { value: 0 }, talk: { value: 0 }, gaze: { value: new Vector2() }, eyes: { value: 0 }, mouth: { value: 0 }, cheeks: { value: 0 },
      blaze: { value: false }, belly: { value: false }, socks: { value: false }, patched: { value: false }, spots: { value: false }
    }
    this.line = { value: 1 }
    const make = (geometry, more) => {
      const m = new Mesh(geometry, new ShaderMaterial({ glslVersion: GLSL3, defines: { TAPS: valley.quality?.taps ?? 4 }, ...more }))
      m.frustumCulled = false; m.matrixAutoUpdate = false; m.renderOrder = -1
      scene.add(m)
      return m
    }
    const g = new BufferGeometry()
    this.skin = make(g, { vertexShader: vert, fragmentShader: frag, side: DoubleSide, uniforms: { ...this.uniforms, hull: { value: 0 } } })
    this.ink = make(g, { vertexShader: vert, fragmentShader: frag, side: DoubleSide, uniforms: { ...this.uniforms, hull: this.line } })
    this.under = { stand: { value: new Matrix4() }, weight: { value: 0.5 } }
    this.disc = make(new PlaneGeometry(2, 2, 1, 1).rotateX(-Math.PI / 2), {
      vertexShader: discVert, fragmentShader: discFrag, uniforms: this.under, transparent: true, depthWrite: false, side: DoubleSide,
      blending: CustomBlending, blendSrc: SrcAlphaFactor, blendDst: OneMinusSrcAlphaFactor, blendSrcAlpha: ZeroFactor, blendDstAlpha: OneMinusSrcAlphaFactor
    })
    this.show(false)
  }
  show(on) { this.shown = this.skin.visible = this.ink.visible = this.disc.visible = on }
  // Put on a look. Only a new shape needs a new mesh.
  wear(wish, pack = false) {
    const look = this.look = tidy(wish), u = this.uniforms, flags = CHOICES.marks.options[look.marks][1]
    const { lit, dim } = colours(look), vecs = l => l.map(c => new Vector3(...c))
    u.lit.value = vecs(lit); u.dim.value = vecs(dim)
    for (const f of ['blaze', 'belly', 'socks', 'spots']) u[f].value = !!flags[f]
    u.patched.value = !!flags.patch
    for (const k of ['eyes', 'mouth', 'cheeks']) u[k].value = CHOICES[k].options[look[k]][1]
    this.body.fit(look.weight, CHOICES.ears.options[look.ears][1])
    const shape = Object.entries(CHOICES).filter(([, c]) => !c.colours).map(([k]) => look[k]).join() + pack
    if (shape === this.shape) return
    this.shape = shape
    const d = dress({ ...look, pack }), g = new BufferGeometry()
    for (const [name, from, size] of [['position', d.position, 3], ['rest', d.rest, 3], ['normal', d.normal, 3], ['info', d.info, 4], ['carry', d.bones, 4], ['share', d.share, 4]]) g.setAttribute(name, new BufferAttribute(from, size))
    g.setIndex(new BufferAttribute(d.index, 1))
    this.skin.geometry.dispose()
    this.skin.geometry = this.ink.geometry = g
    this.pieces = d.pieces
  }
  // Stand at a place looking along the walker's yaw, on ground `floor`.
  stand(x, y, z, yaw, floor = y) {
    this.frame.makeRotationY(Math.PI - yaw).setPosition(x, y, z)
    const high = Math.max(0, y - floor), r = 0.30 * (1 + 0.25 * Math.max(0, this.look.weight)) * (1 + 0.5 * high)
    this.under.stand.value.makeScale(r, 1, r).setPosition(x, floor + 0.012, z)
    this.under.weight.value = 0.5 / (1 + 2.5 * high)
  }
  update(dt, doing, pen, eye) {
    this.body.update(dt, doing)
    const u = this.uniforms, e = this.frame.elements, away = Math.hypot(e[12] - eye.x, e[13] + 0.5 - eye.y, e[14] - eye.z)
    u.blink.value = this.body.blink
    u.gaze.value.set(...this.body.gaze)
    u.talk.value = this.body.talk ?? 0
    this.line.value = Math.min(1.5, 3.4 / Math.max(away, 0.1)) * pen
    this.ink.visible = this.shown && away < 40
  }
}
