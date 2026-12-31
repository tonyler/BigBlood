/* Development atlas, not a registry or gameplay dependency. Run from repository root
   after npm ci in v3. Samples terrain; no property rights are created. */
import '../../v3/server/quiet.js'
import { writeFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import * as L from '../../v3/src/world/lands.js'
import * as T from '../../v3/src/world/terrain.js'
import * as P from '../../v3/src/world/plan.js'
import * as U from '../../v3/src/world/under.js'
import { BURROWS, DEEP, EXITS } from '../../v3/src/world/burrows.js'
import { PLACES } from '../../v3/src/world/places.js'
import { ISLES } from '../../v3/src/world/isles.js'
import { SOULS } from '../../v3/src/world/souls.js'
import { HAMLETS } from '../../v3/src/world/hamlets.js'
import { FARMSTEAD } from '../../v3/src/world/farmstead.js'
import { CROP, FIELDS, placed } from '../../v3/src/world/farm.js'
import { JUNGLE } from '../../v3/src/world/jungle.js'
import { HARBOUR } from '../../v3/src/world/harbour.js'
import { SUNKEN } from '../../v3/src/world/sunken.js'
import { SKYTOWN } from '../../v3/src/world/skytown.js'
import { DEPTHS } from '../../v3/src/world/depths.js'
import { HORN } from '../../v3/src/world/horn.js'
import { SIGNPOSTS } from '../../v3/src/world/posts.js'
import { MAPS as PARKOUR } from '../../v3/src/world/parkour.js'
import { MAPS as KART } from '../../v3/src/world/race.js'
import { PAINT } from '../../v3/src/world/fields.js'
import { DODGE } from '../../v3/src/world/courts.js'
import assert from 'node:assert/strict'
const dir = new URL('./', import.meta.url)
const sourceCommit = execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim()
const round = v => Math.round(v*100)/100
const rect = (x0,z0,x1,z1) => [x0,z0,x1,z1]
const overlap = (a,b) => a[0]<b[2]&&a[2]>b[0]&&a[1]<b[3]&&a[3]>b[1]
const pad = (b,d) => [b[0]-d,b[1]-d,b[2]+d,b[3]+d]
const square = (x,z,r) => [x-r,z-r,x+r,z+r]
const slug = s => s.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')
const features=[]
function add(id,name,kind,position,bounds,more={}) {
  assert(position.every(Number.isFinite), id)
  assert(bounds.every(Number.isFinite), id)
  features.push({id,name,kind,position,boundsXZ:bounds,more,public:true})
}
T.dig()
const height = (x,z) => (Math.max(Math.abs(x),Math.abs(z)) < T.HALF) ? T.land(x,z) : T.hill(x,z)
for(const h of P.HOUSES) add('house-'+h.key,h.name,'village_building',[h.x,height(h.x,h.z),h.z],P.box(h),{footprint:'actual plan rectangle',frontTurn:h.turn})
add('village-square','Village square','infrastructure',[P.CROSS.x,1,P.CROSS.z],square(P.CROSS.x,P.CROSS.z,P.CROSS.r),{shape:'circle',radius:P.CROSS.r})
add('airstrip','Airstrip','infrastructure',[P.STRIP.x,1,P.STRIP.z],rect(P.STRIP.x-P.STRIP.half,P.STRIP.z-P.STRIP.wide,P.STRIP.x+P.STRIP.half,P.STRIP.z+P.STRIP.wide))
for(const [i,p] of T.PONDS.entries()) {let r=i===2?10*p.k:10;add('village-water-'+i,i===2?'Village lake':'Meadow pond '+(i+1),'water',[p.x,p.y,p.z],square(p.x,p.z,r),{bounds:'conservative water surround'})}
for(const [i,p] of T.FIELDS.entries()) add('field-'+i,'Meadow field '+(i+1),'public_activity',[p.x,height(p.x,p.z),p.z],rect(p.x-6,p.z-5.5,p.x+6,p.z+5.5))
for(const [i,[a,b,c,d,crop]] of FIELDS.entries()) {const at=[[a,b],[c,b],[a,d],[c,d]].map(p=>placed(...p)),[x,z]=placed((a+c)/2,(b+d)/2),xs=at.map(p=>p[0]),zs=at.map(p=>p[1]);add('farm-field-'+i,'Farm field '+(i+1)+', '+Object.keys(CROP)[crop],'farm_field',[x,height(x,z),z],rect(Math.min(...xs),Math.min(...zs),Math.max(...xs),Math.max(...zs)),{crop:Object.keys(CROP)[crop],corners:at.map(p=>p.map(round)),bounds:'square round a turned field'})}
const groups={
  pyramid:L.SITES.slice(0,3).map((site,i)=>({name:['great pyramid','labyrinth pyramid','small pyramid'][i],site,wide:site[2]})),
  landmark:PLACES,island_landmark:ISLES,activity:SOULS,hamlet:HAMLETS,farm:FARMSTEAD,jungle:JUNGLE,harbour:HARBOUR,sunken:SUNKEN,sky:SKYTOWN,cave:DEPTHS,mountain:HORN,signpost:SIGNPOSTS
}
for(const [kind,plans] of Object.entries(groups)) for(const [i,p] of plans.entries()) {
  const [x,z,r,y]=p.site; const [mx,mz]=p.middle??[x,z]
  const radius=Math.max(r||0,p.wide||0,1)
  add(kind+'-'+slug(p.name)+'-'+i,p.name,kind,[mx,kind==='signpost'?height(mx,mz):y,mz],square(mx,mz,radius),{sourceSite:p.site,sourceWidth:p.wide??null,bounds:'conservative plan extent; not mesh footprint',verticalLayer:kind==='cave'?'underground':kind==='sky'?'sky':kind==='sunken'?'underwater':'surface'})
}
for(const [i,b] of [...BURROWS,...DEEP].entries()) add('burrow-'+i,'Burrow '+(i+1),'transit',[b[0],height(b[0],b[1]),b[1]],square(b[0],b[1],1),{destination:EXITS[b[2]]?.[0]??null})
for(const [i,[name,x,z,yaw]] of EXITS.entries()) add('exit-'+i,name+' exit','transit',[x,height(x,z),z],square(x,z,3),{yaw})
for(const [i,r] of U.ROOMS.entries()) add('cave-room-'+i,['CITY','HOLLOW','MINE','GROVE','BONES','TEMPLE','CRYSTAL','HOARD','VEIN','NOOK','SHRINE','GEMS','ROOTS','ICE','DEN'][i],'cave_room',[r[0],r[4],r[1]],rect(r[0]-r[2],r[1]-r[3],r[0]+r[2],r[1]+r[3]),{ceiling:r[4]+r[5],source:r})
for(const [i,p] of U.PLACES.entries()) add('cave-region-'+i,'Cave reserve '+(i+1),'cave_reserve',[(p.x0+p.x1)/2,0,(p.z0+p.z1)/2],rect(p.x0,p.z0,p.x1,p.z1),{bounds:'full underground region; protect surface above'})
for(const [i,p] of L.SUNK.entries()) add('sunken-region-'+i,'Sunken region '+(i+1),'underwater_reserve',[p[0],p[3],p[1]],square(p[0],p[1],p[2]+25))
add('sky-region','Sky village reserve','sky_reserve',[L.SKY[0],L.SKY[3],L.SKY[1]],square(L.SKY[0],L.SKY[1],L.SKY[2]))
add('summit','Top of the Top','mountain_reserve',[L.SUMMIT[0],L.SUMMIT[2],L.SUMMIT[1]],square(L.SUMMIT[0],L.SUMMIT[1],L.SUMMIT[4]))
const arenas=[['parkour',PARKOUR],['kart',KART],['paintball',PAINT],['dodgeball',DODGE]].map(([type,maps])=>({type,layouts:maps.map((m,i)=>({key:m.key??null,name:m.name??null,index:i,arenaAnchor:m.place??m.at}))}))
// The arena anchors use their own high-altitude instance space, not land for rent.
// Coordinates are exact; grid measurements are sampled. All lease statuses are unapproved.
const study=rect(-150,25,150,225)
const cols=L.ROUND/T.TILE; assert.equal(cols,64)
function survey(b,step,offset) {
  const [x0,z0,x1,z1]=b; let low=Infinity,high=-Infinity,dry=0,total=0,road=false; const biomes={}
  const diag=step*Math.SQRT2
  for(let z=z0+offset;z<z1;z+=step) for(let x=x0+offset;x<x1;x+=step) {
    const h=step===1?T.land(x,z):height(x,z), central=Math.max(Math.abs(x),Math.abs(z))<T.HALF
    const water=central?T.shore(x,z)<1:h<=L.SEA
    low=Math.min(low,h);high=Math.max(high,h);total++
    if(!water) {
      dry++
      const biome=central?'valley':Object.entries(L.lands(x,z)).sort((a,b)=>b[1]-a[1])[0][0]
      biomes[biome]=(biomes[biome]??0)+1
    }
    const w=L.way(x,z)
    if(w[0]<=w[3]+diag||central&&(P.street(x,z)<=diag||P.earth(x,z)<=diag)) road=true
  }
  const hits=features.filter(f=>f.kind!=='cave'&&overlap(b,pad(f.boundsXZ,2))).map(f=>f.id)
  const land= dry===0?'water':dry===total?'dry':'mixed'
  const biome=Object.entries(biomes).sort((a,b)=>b[1]-a[1])[0]?.[0]??'sea'
  let review='public_only'
  if(overlap(study,b)) review=land!=='dry'||road||hits.length?'protected_screen':'needs_survey'
  return [land,biome,round(low),round(high),dry,total,road,hits,review]
}
const cells=[]
for(let j=0;j<cols;j++) for(let i=0;i<cols;i++){
 const x=-L.REACH+i*T.TILE,z=-L.REACH+j*T.TILE,b=rect(x,z,x+T.TILE,z+T.TILE)
 cells.push([i,j,...survey(b,10,4)])
}
const blocks=[]
for(let z=study[1];z<study[3];z+=5) for(let x=study[0];x<study[2];x+=5) {
 const b=rect(x,z,x+5,z+5)
 blocks.push([x,z,...survey(b,1,0.5)])
}
assert.equal(new Set(arenas.flatMap(a=>a.layouts.map(m=>JSON.stringify(m.arenaAnchor)))).size,arenas.reduce((n,a)=>n+a.layouts.length,0));
assert.equal(cells.length,4096);assert.equal(blocks.length,2400)
assert.equal(new Set(cells.map(([i,j])=>i+','+j)).size,cells.length)
assert.equal(new Set(features.map(f=>f.id)).size,features.length)
const count=(rows,index)=>Object.fromEntries([...new Set(rows.map(r=>r[index]))].map(k=>[k,rows.filter(r=>r[index]===k).length]))
const data={schemaVersion:1,sourceCommit,planetId:'sunvale',coordinateSystem:{units:'metres',axes:'X east, Y elevation, Z south',topology:'wrap in X and Z',boundsXZ:[-L.REACH,-L.REACH,L.REACH,L.REACH],boundsConvention:'min inclusive, max exclusive; normalize ((v+1600)%3200+3200)%3200-1600',seaLevel:L.SEA},ownership:{default:'not_for_rent',approvedPlots:[],note:'No plot or rental approved. Survey is planning data only. Do not treat needs_survey as buildable. Only separately approved polygons around village may become rentable.'},grid:{tileMetres:T.TILE,cols,rows:cols,originXZ:[-L.REACH,-L.REACH],id:'sunvale:c{column}:r{row}',bounds:'[originX+column*50,originZ+row*50,originX+(column+1)*50,originZ+(row+1)*50]',rowFields:['column','row','landSampleClass','dominantBiome','sampleMinY','sampleMaxY','drySamples','sampleCount','roadOrPathNearSample','protectedFeatureIDs','planningClass'],sampling:'25 samples per cell, 10m spacing; height samples aligned to even metre terrain vertices outside initial valley. Not an exhaustive collision or shore survey.',counts:count(cells,2),cells},villageStudy:{boundsXZ:study,decision:'Draft study envelope only, not a zoning or parcel decision.',cellMetres:5,rowFields:['minX','minZ',...['landSampleClass','dominantBiome','sampleMinY','sampleMaxY','drySamples','sampleCount','roadOrPathNearSample','protectedFeatureIDs','planningClass']],sampling:'25 samples per 5m cell, high resolution planning screen; uses actual terrain interpolation; road checks conservative. Cave roof/mesh footprints require separate checks.',counts:count(blocks,10),cells:blocks},features,physicalGeography:{toes:L.TOES.map(t=>({name:t.name,centerXZ:[t.x,t.z],ellipses:t.parts.map(p=>p.slice(0,5))})),islands:L.ISLANDS,river:L.RIVER,lakes:L.LAKES,cavePassages:{ways:U.WAYS,hillways:U.HILLWAYS,chute:U.CHUTE},mountainPath:T.CLIMB},arenas};
const replacer=(d)=>{let s=JSON.stringify(d,null,2); for(const a of [cells,blocks]) {const pretty=JSON.stringify(a,null,2).split('\n').map((l,i)=>i===0?l:'    '+l).join('\n');if(s.includes(pretty))s=s.replace(pretty,'[\n'+a.map(r=>'      '+JSON.stringify(r)).join(',\n')+'\n    ]');}return s+'\n'}
writeFileSync(new URL('sunvale.json',dir),replacer(data))
console.log(JSON.stringify({features:features.length,grid:data.grid.counts,study:data.villageStudy.counts,arenas:arenas.map(a=>[a.type,a.layouts.length]),sourceCommit}))
