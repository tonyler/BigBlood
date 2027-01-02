// Surveys every plot of a planet on the game's real ground, writes that into the registry, checks the
// registry and draws the map from it. Plots, prices, rules and protected areas are not changed. From the top of the repository, after `npm ci` in v3/:
//   node docs/zoning/build.mjs
import '../../v3/server/quiet.js'
import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { dig, ground, land, shore, slope } from '../../v3/src/world/terrain.js'
import { plot as growing } from '../../v3/src/world/flora.js'
import { CROSS, HOUSES, STRIP, box } from '../../v3/src/world/plan.js'
import { distance, problems, rect } from './registry.mjs'
const { ceil, floor, hypot, max, min } = Math
const file = name => new URL(name, import.meta.url), fixed = v => +v.toFixed(2)
dig()

// ---- The ground of a plot, asked for every half metre ------------------------------------
export function survey(plot, registry) {
  const [x0, z0, x1, z1] = rect(plot), route = plot.access.route
  let low = Infinity, high = -Infinity, steep = 0
  for (let x = x0; x <= x1; x += 0.5) for (let z = z0; z <= z1; z += 0.5) { const y = ground(x, z); low = min(low, y); high = max(high, y); steep = max(steep, hypot(...slope(x, z))) }
  const trees = []
  for (let i = floor(x0 / 50); i <= x1 / 50; i++) for (let j = floor(z0 / 50); j <= z1 / 50; j++) growing(i, j, trees)
  const walk = route.slice(1).reduce((n, p, i) => n + hypot(p[0] - route[i][0], p[1] - route[i][1]), 0)
  return {
    lowestGroundY: fixed(low), highestGroundY: fixed(high), maxSlope: fixed(steep), trees: trees.filter(t => t[1] > x0 && t[1] < x1 && t[3] > z0 && t[3] < z1).length,
    walkToRoadMetres: fixed(walk), roadDistanceMetres: fixed(distance([x0, z0, x1, z1], registry.protected.find(a => a.id === plot.access.road), registry.planet.wrapMetres))
  }
}

// Short lists and protected areas each on one line, so that a change is easy to read.
export function text(registry) {
  const flat = s => s.replace(/\s*\n\s*/g, ' ').replace(/([[{]) /g, '$1').replace(/ ([\]}])/g, '$1')
  const [head, tail] = JSON.stringify(registry, null, 2).replace(/\[[^[\]{}]*\]/g, flat).replace(/\[(?:\s*\[[^[\]{}]*\],?)+\s*\]/g, flat).split('\n  "protected": ')
  return `${head}\n  "protected": ${tail.replace(/\{[^{}]*\}/g, flat)}\n`
}

// What the game itself needs of it, as a file of the game: src/world/plots.js.
export function forGame(registry) {
  const rows = registry.plots.filter(p => p.status !== 'retired').map(p => `  ${JSON.stringify({ id: p.id, name: p.name, zone: p.zone, at: rect(p), gate: p.access.route.at(-1), floor: p.heightDatumY, high: p.maxBuildingHeight, buy: p.price.buy, day: p.price.day }).replace(/"(\w+)":/g, '$1: ').replace(/,(?=\w+: )/g, ', ').replaceAll('"', "'").replace(/^\{|\}$/g, b => b === '{' ? '{ ' : ' }')}`)
  return `// Written by docs/zoning/build.mjs from docs/zoning/sunvale.json; change it there. Every plot of land that can\n// have an owner: where it lies (x0, z0, x1, z1), its gate, how high one may build above its floor, and what the\n// game asks for it, to keep or for a day, in thousandths of a SOL. All other land belongs to everybody and is never for sale.\nexport const PLOTS = [\n${rows.join(',\n')}\n]\n`
}

// ---- The map ---------------------------------------------------------------------------
const LOOK = { residential: ['#ffd43b', '#5c4400'], commercial: ['#ff8a70', '#6b1200'], community: ['#8fb8ff', '#0b2a6b'] }
const LETTERS = { residential: 'r', commercial: 'c', community: 'h' }
// The parts drawn large: title, x0, z0, x1, z1, and where on the sheet.
const S = 5
const PARTS = [
  { key: 'A', title: 'A  West Gate', at: [-455, 10, -300, 226], put: [40, 150], names: [['West road', -383, 108.5, 16], ['North-west road', -424, 40.5, -41]] },
  { key: 'B', title: 'B  Village', at: [-86, 56, 84, 180], put: [855, 150], names: [['Lake', -47, 88], ['Runway, parked planes and the way in and out', -20, 173], ['Meadow with its ponds and fields', 40, 62.5], ['Obstacle course', 41, 139], ['Square', 0, 101.5], ['West road', -74, 122.5, -3], ['East road', 77, 107], ['South road', 25, 178.4]] },
  { key: 'C', title: 'C  East Gate', at: [294, -46, 424, 226], put: [1745, 150], names: [['East road', 388, 113.1, 3], ['North-east road', 341.7, 20, 90], ['Cape road', 382, -51.5, 21], ['Landmark', 335, 217], ['Beach with jetty and boats', 411, 146, 90], ['Sea', 420.5, -22, 90]] }
]
const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;')
// Squares of ground of which something is true, as one path.
function squares(at, step, is) {
  const [x0, z0, x1, z1] = at; let d = ''
  for (let z = z0; z < z1; z += step) for (let x = x0, from = null; x <= x1; x += step) {
    const yes = x < x1 && is(x + step / 2, z + step / 2)
    if (yes && from === null) from = x
    if (!yes && from !== null) { d += `M${from} ${z}h${x - from}v${step}h${from - x}z`; from = null }
  }
  return d
}
const shape = (a, more = '') => a.rect ? `<rect x="${a.rect[0]}" y="${a.rect[1]}" width="${a.rect[2] - a.rect[0]}" height="${a.rect[3] - a.rect[1]}" ${more}/>`
  : a.circle ? `<circle cx="${a.circle[0]}" cy="${a.circle[1]}" r="${a.circle[2]}" ${more}/>`
    : `<polyline points="${a.line.map(p => p.join()).join(' ')}" fill="none" stroke="url(#green)" stroke-width="${2 * a.halfWidth}" stroke-linejoin="round"/>`
const street = (points, wide, line) => `<polyline points="${points.map(p => p.join()).join(' ')}" fill="none" stroke="#6b6456" stroke-width="${wide + line}" stroke-linejoin="round"/><polyline points="${points.map(p => p.join()).join(' ')}" fill="none" stroke="#fff" stroke-width="${wide}" stroke-linejoin="round"/>`

function part({ key, title, at, put, names }, { plots, protected: areas }) {
  const [x0, z0, x1, z1] = at, wide = (x1 - x0) * S, high = (z1 - z0) * S, village = key === 'B'
  const spot = (x, z) => [(x - x0) * S, (z - z0) * S]
  const here = plots.filter(p => { const b = rect(p); return b[0] < x1 && b[2] > x0 && b[1] < z1 && b[3] > z0 })
  let g = `<g transform="translate(${put})"><text class="title" y="-14">${title}</text><clipPath id="clip${key}"><rect width="${wide}" height="${high}"/></clipPath><g clip-path="url(#clip${key})"><g transform="scale(${S}) translate(${-x0} ${-z0})">`
  g += `<rect x="${x0}" y="${z0}" width="${x1 - x0}" height="${z1 - z0}" fill="#f4eedd"/><path d="${squares(at, 2, (x, z) => hypot(...slope(x, z)) > 0.45)}" fill="#cdbfa6"/>`
  g += areas.map(a => shape(a, 'fill="url(#green)" stroke="#2f7d46" stroke-width=".35"')).join('')
  g += `<path d="${squares(at, 1, (x, z) => shore(x, z) < 1)}" fill="#8cc5e6"/>`
  g += areas.filter(a => a.line).map(a => street(a.line, 6, 0.7)).join('')
  if (village) {
    g += street([[CROSS.x, 66], [CROSS.x, 158]], 6.2, 0.7) + street([[-25, 106], [62, 106]], 5.2, 0.7) + `<circle cx="${CROSS.x}" cy="${CROSS.z}" r="${CROSS.r}" fill="#fff" stroke="#6b6456" stroke-width=".35"/>`
    g += `<rect x="${STRIP.x - STRIP.half}" y="${STRIP.z - STRIP.wide}" width="${2 * STRIP.half}" height="${2 * STRIP.wide}" fill="#8b8b92" stroke="#333" stroke-width=".35"/><path d="M-54 161H54" stroke="#fff" stroke-width=".5" stroke-dasharray="4 5"/>`
    g += HOUSES.map(box).map(([a, b, c, d]) => `<rect x="${a}" y="${b}" width="${c - a}" height="${d - b}" fill="#5a5560"/>`).join('')
  }
  g += here.map(p => { const [a, b, c, d] = rect(p), route = p.access.route, [u, w] = route.at(-1)
    return `<polyline points="${route.map(q => q.join()).join(' ')}" fill="none" stroke="#111" stroke-width=".5" stroke-dasharray="1.4 1"/><rect x="${a}" y="${b}" width="${c - a}" height="${d - b}" fill="${LOOK[p.zone][0]}"/><rect x="${a}" y="${b}" width="${c - a}" height="${d - b}" fill="url(#${p.zone})" stroke="${LOOK[p.zone][1]}" stroke-width=".6"/><circle cx="${u}" cy="${w}" r=".95" fill="#fff" stroke="#111" stroke-width=".45"/>` }).join('')
  g += '</g>'
  if (village) for (const h of HOUSES) {
    const [a, b, c, d] = box(h), words = h.name.split(' '), [x, y] = spot((a + c) / 2, (b + d) / 2)
    g += words.map((s, i) => `<text class="house" x="${x}" y="${y + 3 + (i - (words.length - 1) / 2) * 10}">${esc(s)}</text>`).join('')
  }
  for (const [name, x, z, turn = 0] of names) { const [a, b] = spot(x, z); g += `<text class="name" transform="translate(${a} ${b}) rotate(${turn})">${esc(name)}</text>` }
  for (const p of here) {
    const [a, b, c, d] = rect(p), [x, y] = spot((a + c) / 2, (b + d) / 2)
    g += `<g class="plot"><title>${p.id}</title><text class="fact" x="${x}" y="${y - 19}">${p.planetId}-</text><text class="id" x="${x}" y="${y - 2}">${p.id.slice(p.planetId.length + 1)}</text><text class="fact" x="${x}" y="${y + 13}">${c - a} × ${d - b} m</text><text class="fact" x="${x}" y="${y + 26}">up to ${p.maxBuildingHeight} m</text></g>`
  }
  g += `</g><rect width="${wide}" height="${high}" fill="none" stroke="#333" stroke-width="1.5"/>`
  g += `<text class="small" y="${high + 17}">x ${x0} to ${x1}, z ${z0} to ${z1}</text>${ruler(wide - 100, high + 12, 100, '20 m')}</g>`
  return g
}
const ruler = (x, y, long, word) => `<path d="M${x} ${y - 5}v8h${long}v-8" fill="none" stroke="#111" stroke-width="1.6"/><text class="small" x="${x - 8}" y="${y + 3}" text-anchor="end">${word}</text>`

function planet({ planet, protected: areas, plots }, [px, py], size) {
  const half = planet.wrapMetres / 2, k = size / planet.wrapMetres, note = (s, x, z) => `<text class="far" x="${(x + half) * k}" y="${(z + half) * k}">${s}</text>`
  let g = `<g transform="translate(${px} ${py})"><text class="title" y="-14">The whole planet: all plots lie in A, B and C</text><clipPath id="clipP"><rect width="${size}" height="${size}"/></clipPath><g clip-path="url(#clipP)"><rect width="${size}" height="${size}" fill="#8cc5e6"/><g transform="scale(${k}) translate(${half} ${half})">`
  g += `<path d="${squares([-half, -half, half, half], 16, (x, z) => land(x, z) > 0)}" fill="#f4eedd"/>`
  g += areas.map(a => a.line ? '' : shape(a, 'fill="url(#wide)" stroke="#2f7d46" stroke-width="5"')).join('') + areas.filter(a => a.line).map(a => street(a.line, 9, 7)).join('')
  g += plots.map(p => { const [a, b, c, d] = rect(p); return `<rect x="${a}" y="${b}" width="${c - a}" height="${d - b}" fill="${LOOK[p.zone][0]}" stroke="${LOOK[p.zone][1]}" stroke-width="4"/>` }).join('')
  g += PARTS.map(({ at: [a, b, c, d] }) => `<rect x="${a}" y="${b}" width="${c - a}" height="${d - b}" fill="none" stroke="#c2006b" stroke-width="10"/>`).join('') + '</g>'
  g += PARTS.map(({ key, at: [a, , c, d] }) => `<text class="key" x="${((a + c) / 2 + half) * k}" y="${(d + half) * k + 17}">${key}</text>`).join('')
  g += note('Highest mountain', -243, -900) + note('Caves', 54, 500) + note('Caves', -805, 262) + note('Pyramids', 60, 800) + note('Sea', -1350, -1350) + note('Sea', 1350, 1350)
  return `${g}</g><rect width="${size}" height="${size}" fill="none" stroke="#333" stroke-width="1.5"/><text class="small" y="${size + 17}">x and z from ${-half} to ${half}</text>${ruler(size - 500 * k, size + 12, 500 * k, '500 m')}</g>`
}

// Written into the map, so that the test can tell in no time whether it is up to date.
export const mark = json => createHash('sha256').update(json).digest('hex')
export const drawnFrom = svg => svg.match(/drawn from registry sha256 (\w+)/)?.[1]
function draw(registry) {
  const { zones } = registry, plots = registry.plots.filter(p => p.status !== 'retired'), wide = 2435, high = 1690
  const pattern = (id, size, d, colour, line, back = 'none') => `<pattern id="${id}" width="${size}" height="${size}" patternUnits="userSpaceOnUse"><rect width="${size}" height="${size}" fill="${back}"/><path d="${d}" stroke="${colour}" stroke-width="${line}" fill="none"/></pattern>`
  let g = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${wide} ${high}" width="${wide}" height="${high}" font-family="DejaVu Sans, Verdana, Arial, sans-serif"><!-- drawn from registry sha256 ${mark(text(registry))} --><title>Sunvale: plots and public land</title>
<style>text{fill:#111}.head{font-size:34px;font-weight:700}.title{font-size:21px;font-weight:700}.small{font-size:13px}.line{font-size:17px}.id{font-size:18px;font-weight:700;text-anchor:middle}.fact{font-size:11px;text-anchor:middle}.name{font-size:12px;font-style:italic;font-weight:700;text-anchor:middle;stroke:#fff;stroke-width:3.5px;paint-order:stroke}.house{font-size:9.4px;fill:#fff;text-anchor:middle}.far{font-size:12px;font-weight:700;text-anchor:middle;stroke:#fff;stroke-width:3px;paint-order:stroke}.key{font-size:17px;font-weight:700;fill:#c2006b;text-anchor:middle;stroke:#fff;stroke-width:4px;paint-order:stroke}</style>
<defs>${pattern('green', 2.4, 'M0 2.4L2.4 0', '#4f9a62', 0.32, '#d3ebd2')}${pattern('wide', 40, 'M0 40L40 0', '#4f9a62', 6, '#d3ebd2')}${pattern('residential', 3, 'M0 0', '#000', 0)}${pattern('commercial', 3, 'M0 1.5H3', '#ffb3a1', 0.7)}${pattern('community', 4, 'M2 0V4M0 2H4', '#b9d3ff', 0.6)}</defs>
<rect width="${wide}" height="${high}" fill="#fff"/><text class="head" x="40" y="54">Sunvale: plots for rent or to own, and public land</text>`
  g += `<text class="line" x="40" y="86">${plots.length} plots, all for sale at first. An ID is written in two lines: sunvale- and r-001 make sunvale-r-001. Metres; x runs east, z runs south, north is up. Drawn from sunvale.json by build.mjs. Who owns what is not here: that is in the book of the land office.</text>`
  g += PARTS.map(p => part(p, { ...registry, plots })).join('\n') + planet({ ...registry, plots }, [855, 865], 760)
  // The legend.
  let y = 1310
  const row = (swatch, head, more) => { g += `<g transform="translate(40 ${y})">${swatch}<text class="line" x="62" y="13" font-weight="700">${esc(head)}</text><text class="small" x="62" y="31">${esc(more)}</text></g>`; y += 45 }
  const tile = (fill, line, more = '') => `<rect width="46" height="30" fill="${fill}" stroke="${line}" stroke-width="2"/>${more}`
  g += `<text class="title" x="40" y="${y - 14}">Legend</text>`
  for (const [zone, z] of Object.entries(zones)) {
    const own = plots.filter(p => p.zone === zone)
    row(tile(LOOK[zone][0], LOOK[zone][1], `<g transform="scale(5)"><rect width="9.2" height="6" fill="url(#${zone})"/></g><text class="line" x="23" y="21" text-anchor="middle" font-weight="700">${LETTERS[zone]}</text>`),
      `${z.name}: ${own.length} plots, IDs with -${LETTERS[zone]}-`, `${own.reduce((n, p) => n + p.areaSquareMetres, 0)} m² together, buildings up to ${z.maxBuildingHeight} m`)
  }
  row(tile('#d3ebd2', '#2f7d46', '<g transform="scale(5)"><rect width="9.2" height="6" fill="url(#green)"/></g>'), 'Protected public land', 'village, roads with a strip on both sides, landmarks, caves, runway, beach')
  row(tile('#f4eedd', '#8b8371'), 'Other public land', 'not in a plot, so nobody may build there')
  row(tile('#cdbfa6', '#8b8371'), 'Steep hills (only in A, B and C)', 'steeper than 45 %, public')
  row(`${tile('#fff', '#fff')}<path d="M0 15H34" stroke="#111" stroke-width="2.5" stroke-dasharray="7 5"/><circle cx="38" cy="15" r="5" fill="#fff" stroke="#111" stroke-width="2.2"/>`, 'Way in from the road, and the gate', 'walked in the test')
  row(tile('#5a5560', '#5a5560'), 'House of the village', 'stays as it is')
  return `${g}</svg>\n`
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) for (const [id, { registry: name, map }] of Object.entries(JSON.parse(readFileSync(file('planets.json'))).planets)) {
  const registry = JSON.parse(readFileSync(file(name)))
  for (const p of registry.plots) if (p.status !== 'retired') p.survey = survey(p, registry)
  const wrong = problems(registry, id)
  if (wrong.length) { console.error(wrong.join('\n')); process.exitCode = 1; continue }
  writeFileSync(file(name), text(registry)); if (id === 'sunvale') writeFileSync(file('../../v3/src/world/plots.js'), forGame(registry)); writeFileSync(file(map), draw(registry))
  console.log(`${id}: ${registry.plots.filter(p => p.status !== 'retired').length} plots, ${registry.protected.length} protected areas, no conflicts`)
}
