// The land registry in docs/zoning, held against the game's real ground, buildings and ways.
import './quiet.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { distance, mayEdit, problems, rect } from '../../docs/zoning/registry.mjs'
import { drawnFrom, mark, survey, text } from '../../docs/zoning/build.mjs'
import { village } from '../src/world/village.js'
import { SITES, SPOTS, SUMMIT, way, wrap } from '../src/world/lands.js'
import { PLACES } from '../src/world/places.js'
import { ISLES } from '../src/world/isles.js'
import { SOULS } from '../src/world/souls.js'
import { HAMLETS } from '../src/world/hamlets.js'
import { JUNGLE } from '../src/world/jungle.js'
import { SUNKEN } from '../src/world/sunken.js'
import { HARBOUR } from '../src/world/harbour.js'
import { SKYTOWN } from '../src/world/skytown.js'
import { HORN } from '../src/world/horn.js'
import { HOUSES, box } from '../src/world/plan.js'
import { BURROWS, DEEP, EXITS } from '../src/world/burrows.js'
import { cave } from '../src/world/under.js'
import { ground, shore } from '../src/world/terrain.js'
import { SPARE, Thicket } from '../src/world/flora.js'
import { Blocks } from '../src/world/blocks.js'
import { Walker } from '../src/game/walker.js'
import { HOMES, LINE } from '../src/game/rides.js'
import { PLOTS } from '../src/world/plots.js'
import { board } from '../src/world/stakes.js'

const { hypot, atan2, max, min } = Math, folder = new URL('../../docs/zoning/', import.meta.url)
const read = name => readFileSync(new URL(name, folder), 'utf8'), index = JSON.parse(read('planets.json')).planets
const file = read(index.sunvale.registry), registry = JSON.parse(file), { protected: areas, rules, planet } = registry, plots = registry.plots.filter(p => p.status !== 'retired')
const town = village(), own = PLOTS.map(board), round = planet.wrapMetres, last = a => a.at(-1)
const from = (b, area) => distance(b, area, round), point = (x, z) => [x, z, x, z]
const quick = [...areas].sort((a, b) => !!a.line - !!b.line) // lines take longest to ask
const covered = b => [[b[0], b[1]], [b[2], b[1]], [b[0], b[3]], [b[2], b[3]]].every(([x, z]) => quick.some(a => from(point(x, z), a) <= 1e-9))
const spoilt = change => { const r = structuredClone({ ...registry, plots }); change(r); return problems(r) }

// The boards of the plots themselves are no obstacle to them.
{ const boards = town.solids.length; town.solids = town.solids.filter(s => !own.some(([x, z]) => hypot((s[0] + s[2]) / 2 - x, (s[1] + s[3]) / 2 - z) < 0.01)); assert.equal(boards - town.solids.length, PLOTS.length); const uses = town.uses.length; town.uses = town.uses.filter(u => !/^land:/.test(u.does)); assert.equal(uses - town.uses.length, PLOTS.length) }

test('every planet has its own file, and nothing is wrong in it', () => {
  assert.deepEqual(Object.keys(index), ['sunvale'])
  for (const [id, { registry: name, map }] of Object.entries(index)) {
    const r = JSON.parse(read(name)), svg = read(map)
    assert.deepEqual(problems(r, id), [])
    for (const p of r.plots) assert.equal(svg.includes(`<title>${p.id}</title>`), p.status !== 'retired', `${p.id} on the map`)
  }
  assert.equal(round, 3200); assert.equal(wrap(round + 5), 5)
  assert.equal(file, text(registry), 'run node docs/zoning/build.mjs')
  assert.deepEqual([...new Set(plots.map(p => p.zone))].sort(), ['commercial', 'community', 'residential'])
})

test('the check does find what is wrong', () => {
  const finds = (change, words) => assert.ok(spoilt(change).some(s => s.includes(words)), words)
  const over = (r, i, x, z) => { const [a, b, c, d] = rect(r.plots[i]); r.plots[i].boundary = { shape: 'rectangle', min: [x, z], max: [x + c - a, z + d - b] } }
  finds(r => over(r, 2, 320, 55), `is too close to ${plots[1].id}`)
  finds(r => over(r, 0, -10, 95), 'reaches into sunvale-p-village')
  finds(r => over(r, 3, 335, 55), 'reaches into sunvale-p-road-north-east')
  finds(r => over(r, 3, -250, -900), 'reaches into sunvale-p-mountain')
  finds(r => { r.plots[1].id = r.plots[0].id }, 'is there twice')
  finds(r => { r.plots[1].id = 'sunvale-c-101' }, 'does not fit its planet and zone')
  finds(r => { r.plots[1].planetId = 'elsewhere' }, 'is on elsewhere')
  finds(r => { r.plots[1].boundary.max[0] = r.plots[1].boundary.min[0] }, 'no valid boundary')
  finds(r => { r.plots[1].maxBuildingHeight = 601 }, 'too high')
  finds(r => { r.plots[1].permissions = [{ member: 'x', role: 'builder' }] }, 'permissions that do not fit')
  // Over the seam of the round planet, too.
  assert.equal(distance([1590, 0, 1600, 10], { rect: [-1598, 0, -1590, 10] }, round), 2)
})

test('no plot is steep, wet, over a cave or near anything that stands, sits, grows wares or opens there', () => {
  const things = [...town.seats.map(s => ['seat', s.at[0], s.at[2]]), ...town.folk.map(f => ['animal', f.at[0], f.at[2]]), ...[...town.wares].map(w => ['thing', w[1], w[3]]), ...town.vines.map(v => ['vine', v.at[0], v.at[1]]),
    ...town.uses.map(u => ['use', u.at[0], u.at[2]]), ...town.smokes.map(s => ['smoke', s[0], s[2]]), ...[...Object.values(HOMES), ...LINE.map(p => p.home)].map(h => ['ride', h[0], h[1]])]
  const holes = [...BURROWS, ...DEEP].map(b => [b[0], b[1]]).concat(EXITS.map(e => [e[1], e[2]]))
  assert.ok(things.length > 5000 && holes.length > 20 && things.every(t => Number.isFinite(t[1] + t[2])) && holes.every(h => Number.isFinite(h[0] + h[1])))
  for (const p of plots) {
    const b = rect(p), [x0, z0, x1, z1] = b, now = survey(p, registry)
    assert.deepEqual(now, p.survey, `${p.id}: the ground has changed`)
    assert.ok(now.maxSlope <= rules.maxSlope, `${p.id}: slope ${now.maxSlope}`)
    assert.ok(p.heightDatumY >= now.highestGroundY && p.heightDatumY - now.highestGroundY < 0.05 && p.lowestY < now.lowestGroundY && Math.abs(p.highestY - p.heightDatumY - p.maxBuildingHeight) < 1e-6, `${p.id}: height`)
    for (let x = x0 - rules.waterMetres; x <= x1 + rules.waterMetres; x += 2) for (let z = z0 - rules.waterMetres; z <= z1 + rules.waterMetres; z += 2) assert.ok(shore(x, z) >= 1 || hypot(max(x0 - x, x - x1, 0), max(z0 - z, z - z1, 0)) >= rules.waterMetres, `${p.id}: water at ${x} ${z}`)
    for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) { assert.ok(cave(x, z) < -5, `${p.id}: cave`); assert.ok(way(x, z)[0] >= rules.roadFromCentreMetres - 0.01, `${p.id}: road at ${x} ${z}`) }
    for (const s of town.solids) assert.ok(distance(b, { rect: s }, round) >= 3, `${p.id}: something stands at ${s.slice(0, 4)}`)
    for (const [what, x, z] of things) assert.ok(from(b, { circle: [x, z, 0] }) >= 3, `${p.id}: a ${what} at ${x} ${z}`)
    for (const [x, z] of holes) assert.ok(from(b, { circle: [x, z, 0] }) >= 8, `${p.id}: a hole at ${x} ${z}`)
  }
})

test('every place, building, road and cave of the game is protected', () => {
  const places = [...SITES.map(site => ({ site })), ...SPOTS.map(site => ({ site })), ...PLACES, ...ISLES, ...SOULS, ...HAMLETS, ...JUNGLE, ...SUNKEN, ...HARBOUR, ...SKYTOWN, ...HORN]
  assert.ok(places.length > 70)
  for (const { name, site: [x, z, r] } of places) assert.ok(covered([x - r * 0.7, z - r * 0.7, x + r * 0.7, z + r * 0.7]), `${name ?? 'a site'} at ${x} ${z}`)
  for (const h of HOUSES) assert.ok(covered(box(h)), h.name)
  for (const s of town.solids) assert.ok(covered(s), `what stands at ${s.slice(0, 4).map(v => v.toFixed(1))}`)
  for (const f of [...town.folk, ...town.seats]) assert.ok(covered(point(f.at[0], f.at[2])), `${f.name ?? 'a seat'} at ${f.at}`)
  for (const [name, h] of [...Object.entries(HOMES), ...LINE.map(p => [p.name, p.home])]) assert.ok(covered(point(h[0], h[1])), `the ride ${name} at ${h[0]} ${h[1]}`)
  assert.ok(covered([SUMMIT[0] - 100, SUMMIT[1] - 100, SUMMIT[0] + 100, SUMMIT[1] + 100]))
  for (let x = -round / 2; x < round / 2; x += 12) for (let z = -round / 2; z < round / 2; z += 12) {
    const road = way(x, z)
    if (road[0] < 4) assert.ok(covered(point(x, z)), `a road at ${x} ${z}`)
    if (cave(x, z) > 0) assert.ok(covered(point(x, z)), `a cave at ${x} ${z}`)
  }
  // Whatever stands in the open keeps its distance; only the village itself and signposts are nearer.
  const near = [[-90, 40, 90, 180], ...areas.filter(a => a.label === 'Signpost').map(a => [a.circle[0] - 3, a.circle[1] - 3, a.circle[0] + 3, a.circle[1] + 3])]
  for (const s of town.solids) if (!near.some(n => s[0] >= n[0] && s[1] >= n[1] && s[2] <= n[2] && s[3] <= n[3])) for (const p of plots) assert.ok(distance(rect(p), { rect: s }, round) >= rules.landmarkMetres, `${p.id}: ${s.slice(0, 4)}`)
})

test('from the village square a dog walks to the gate of every plot, in, and out again', () => {
  const walls = new Float32Array(SPARE * 7), thicket = new Thicket(walls); walls.blocks = new Blocks(town.solids)
  function go(w, points, seen) {
    for (const [x, z] of points) {
      let n = 0
      for (; n < 5400 && !(hypot(x - w.x, z - w.z) < 0.4 && w.grounded); n++) {
        w.yaw = atan2(x - w.x, w.z - z); if (n % 10 === 0) thicket.update(w.x, w.z)
        w.update(1 / 60, 0, 1); seen?.(w)
      }
      assert.ok(n < 5400, `stuck at ${w.x.toFixed(1)} ${w.z.toFixed(1)} on the way to ${x} ${z}`)
    }
  }
  const lines = new Map(areas.filter(a => a.line).map(a => [a.id, a.line])), square = [0, 104], gap = (a, b) => hypot(a[0] - b[0], a[1] - b[1])
  // Along the roads: each begins at the square or on another road, and is walked as far as something is wanted of it.
  const wanted = new Map(), close = new Map()
  const under = id => [...lines].find(([other, line]) => other !== id && from(point(...lines.get(id)[0]), { line, halfWidth: 3 }) <= 0)?.[0]
  const want = (id, spot) => {
    if (!lines.has(id)) return
    if (wanted.has(id)) { wanted.get(id).push(spot); return }
    wanted.set(id, [spot])
    if (under(id)) want(under(id), lines.get(id)[0])
  }
  for (const p of plots) want(p.access.road, p.access.route[0])
  assert.equal(wanted.size, 4)
  for (const [id, spots] of wanted) {
    const line = lines.get(id), root = !under(id), w = new Walker(walls); w.helps = true
    ;[w.x, w.z] = root ? [0, 100] : line[0]; if (!root) w.foot = ground(w.x, w.z)
    // Up to the end of that piece of the road which is nearest to the farthest of them.
    const piece = spot => { let best = 1; for (let n = 2; n < line.length; n++) if (from(point(...spot), { line: line.slice(n - 1, n + 1), halfWidth: 0 }) < from(point(...spot), { line: line.slice(best - 1, best + 1), halfWidth: 0 }) - 0.01) best = n; return best }
    for (const s of spots) close.set(s, Infinity)
    thicket.update(w.x, w.z)
    go(w, [...root ? [square] : [], ...line.slice(0, max(...spots.map(piece)) + 1)], ({ x, z }) => { for (const s of spots) close.set(s, min(close.get(s), gap([x, z], s))) })
  }
  for (const [[x, z], far] of close) assert.ok(far < 3, `${x} ${z} is ${far.toFixed(1)} m beside the road`)
  for (const p of plots) {
    const { road, route } = p.access, [x0, z0, x1, z1] = rect(p), gate = last(route), start = route[0]
    assert.ok(from(point(...start), areas.find(a => a.id === road)) <= 0, `${p.id}: ${road}`)
    assert.ok((gate[0] === x0 || gate[0] === x1) && gate[1] > z0 && gate[1] < z1 || (gate[1] === z0 || gate[1] === z1) && gate[0] > x0 && gate[0] < x1, `${p.id}: the gate is not on its edge`)
    // Nobody has to cross another plot.
    for (const q of plots) assert.ok(from(rect(q), { line: route, halfWidth: 0.5 }) > 0 || q === p, `${p.id}: its way in crosses ${q.id}`)
    const w = new Walker(walls); w.helps = true
    if (lines.has(road)) { [w.x, w.z] = start; w.foot = ground(...start); thicket.update(w.x, w.z) } else { [w.x, w.z] = [0, 100]; go(w, [square, start]) }
    const side = [gate[0] === x0 ? 2 : gate[0] === x1 ? -2 : 0, gate[1] === z0 ? 2 : gate[1] === z1 ? -2 : 0], inside = [gate[0] + side[0], gate[1] + side[1]]
    go(w, [...route.slice(1), inside, ...[...route].reverse()])
  }
})

test('only authorised members may build, only inside their plot', () => {
  const r = structuredClone({ ...registry, plots }), p = r.plots[0], q = r.plots[1], [x, z] = p.boundary.min, y = p.heightDatumY, day = '2030-01-10'
  const cube = (a, b, c, d = 2) => ({ min: [a, b, c], max: [a + d, b + d, c + d] }), good = cube(x, y, z), may = (who, b = good, on = day) => mayEdit(r, who, b, on)?.id ?? null
  assert.equal(may('anna'), null)
  Object.assign(p, { status: 'held', ownership: { type: 'wallet', id: 'anna', tenure: 'rent', until: '2030-01-31' }, permissions: [{ member: 'ben', role: 'builder', until: '2030-01-15' }] })
  Object.assign(q, { status: 'held', ownership: { type: 'group', id: 'team', tenure: 'own' }, permissions: [{ member: 'cleo', role: 'manager' }] })
  assert.deepEqual(problems(r), [])
  assert.equal(may('anna'), p.id); assert.equal(may('ben'), p.id); assert.equal(may('cleo'), null)
  assert.equal(may('ben', good, '2030-01-16'), null); assert.equal(may('anna', good, '2030-02-01'), null)
  assert.equal(may('anna', cube(x - 0.1, y, z)), null); assert.equal(may('anna', cube(x, p.highestY - 1, z)), null); assert.equal(may('anna', cube(x, p.lowestY - 1, z)), null)
  const [a, b] = q.boundary.min, h = q.heightDatumY
  assert.equal(may('cleo', cube(a, h, b)), q.id); assert.equal(may('team', cube(a, h, b)), null); assert.equal(may('anna', cube(a, h, b)), null)
  assert.equal(may('anna', cube(0, 1, 100)), null); assert.equal(may(undefined), null)
})

test('the map is drawn from this registry', () => {
  const svg = read(index.sunvale.map)
  assert.equal(drawnFrom(svg), mark(file), 'run node docs/zoning/build.mjs')
})
