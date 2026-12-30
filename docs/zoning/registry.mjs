// Reads a planet's plot registry: pure functions over its JSON, no game code, no network. See README.md.
const { abs, hypot, max, min, round } = Math
const clamp = (v, a, b) => max(a, min(b, v))
export const LETTER = { residential: 'r', commercial: 'c', community: 'h' }
export const EDITORS = ['manager', 'builder']                 // the roles that may build
export const rect = p => [...p.boundary.min, ...p.boundary.max]  // x0, z0, x1, z1

// Metres between a rectangle and another, a circle or a line with a width; 0 where they touch, less where they overlap (a line right across it: minus its half width).
const gap = (a, b) => { const x = max(a[0] - b[2], b[0] - a[2]), z = max(a[1] - b[3], b[1] - a[3]); return x < 0 && z < 0 ? max(x, z) : hypot(max(x, 0), max(z, 0)) }
const toPoint = (a, [x, z]) => hypot(x - clamp(x, a[0], a[2]), z - clamp(z, a[1], a[3]))
function toSegment(a, p, q) {
  // Does it cross the rectangle? Cut it to the part inside.
  let from = 0, to = 1
  for (const [s, d, lo, hi] of [[p[0], q[0] - p[0], a[0], a[2]], [p[1], q[1] - p[1], a[1], a[3]]]) {
    if (!d) { if (s < lo || s > hi) from = 2; continue }
    const t = (lo - s) / d, u = (hi - s) / d
    from = max(from, min(t, u)); to = min(to, max(t, u))
  }
  if (from <= to) return 0
  // If not, the nearest place is at one of its ends or at a corner.
  const dx = q[0] - p[0], dz = q[1] - p[1], long = dx * dx + dz * dz || 1
  const corner = ([x, z]) => { const t = clamp(((x - p[0]) * dx + (z - p[1]) * dz) / long, 0, 1); return hypot(x - p[0] - dx * t, z - p[1] - dz * t) }
  return min(toPoint(a, p), toPoint(a, q), ...[[a[0], a[1]], [a[2], a[1]], [a[0], a[3]], [a[2], a[3]]].map(corner))
}
// `wrap`: the planet closes on itself after so many metres, so the nearest image of the rectangle counts.
export function distance(a, area, wrap = 0) {
  const mid = area.rect ? [(area.rect[0] + area.rect[2]) / 2, (area.rect[1] + area.rect[3]) / 2] : area.circle ?? area.line[0]
  if (wrap) { const x = wrap * round((mid[0] - (a[0] + a[2]) / 2) / wrap), z = wrap * round((mid[1] - (a[1] + a[3]) / 2) / wrap); a = [a[0] + x, a[1] + z, a[2] + x, a[3] + z] }
  if (area.rect) return gap(a, area.rect)
  if (area.circle) return toPoint(a, area.circle) - area.circle[2]
  return min(...area.line.slice(1).map((q, i) => toSegment(a, area.line[i], q))) - area.halfWidth
}

// Everything that is wrong with a registry, as sentences; an empty list if nothing is.
export function problems(registry, id = registry.planet.id) {
  const out = [], { planet, zones, plots, protected: areas, rules } = registry, seen = new Set(), half = planet.wrapMetres / 2
  if (planet.id !== id) out.push(`the planet is called ${planet.id}, not ${id}`)
  for (const a of areas) {
    if (seen.has(a.id)) out.push(`${a.id} is there twice`)
    seen.add(a.id)
    if ([a.rect, a.circle, a.line].filter(Boolean).length !== 1) out.push(`${a.id} needs one shape`)
  }
  plots.forEach((p, n) => {
    const own = rect(p), [x0, z0, x1, z1] = own, bad = why => out.push(`${p.id} ${why}`)
    if (seen.has(p.id)) bad('is there twice')
    seen.add(p.id)
    if (p.planetId !== planet.id) bad(`is on ${p.planetId}`)
    if (!zones[p.zone] || !new RegExp(`^${planet.id}-${LETTER[p.zone]}-\\d{3}$`).test(p.id)) bad('has an ID that does not fit its planet and zone')
    if (!own.every(Number.isFinite) || x1 <= x0 || z1 <= z0 || own.some(v => abs(v) > half)) return bad('has no valid boundary')
    if (p.areaSquareMetres !== (x1 - x0) * (z1 - z0)) bad('has a wrong area')
    if (!(p.maxBuildingHeight > 0 && p.maxBuildingHeight <= zones[p.zone]?.maxBuildingHeight)) bad('is allowed to be too high')
    if (!p.allowedUses.length || !p.allowedUses.every(u => zones[p.zone]?.uses.includes(u))) bad('has a use that its zone does not have')
    if (!['available', 'held', 'retired'].includes(p.status) || (p.status === 'held') !== !!p.ownership) bad('has a status that does not fit its ownership')
    if (p.ownership && !(['wallet', 'group'].includes(p.ownership.type) && p.ownership.id && p.tenureAllowed.includes(p.ownership.tenure))) bad('has an ownership that is not complete')
    if (!p.permissions.every(m => m.member && EDITORS.includes(m.role)) || !p.ownership && p.permissions.length) bad('has permissions that do not fit')
    // Land of a retired plot may be given out again, under a new ID.
    if (p.status === 'retired') return
    for (const q of plots.slice(0, n)) if (q.status !== 'retired' && distance(own, { rect: rect(q) }, planet.wrapMetres) < rules.betweenPlotsMetres) bad(`is too close to ${q.id}`)
    for (const a of areas) if (distance(own, a, planet.wrapMetres) < 0) bad(`reaches into ${a.id}`)
  })
  return out
}

// The plot in which `member` may build the box { min: [x, y, z], max: [x, y, z] } on that day, or null.
// All of the box must lie in one plot. Whatever is in no plot is public, and nobody may build there.
export function mayEdit(registry, member, { min: [x0, y0, z0], max: [x1, y1, z1] }, day = new Date().toISOString().slice(0, 10)) {
  if (!member || !(x0 < x1 && y0 < y1 && z0 < z1)) return null
  const today = r => !r.until || day <= r.until
  return registry.plots.find(p => {
    const [a, b, c, d] = rect(p), own = p.ownership
    if (p.status !== 'held' || !own || !today(own)) return false
    if (!(x0 >= a && z0 >= b && x1 <= c && z1 <= d && y0 >= p.lowestY && y1 <= p.highestY)) return false
    return own.type === 'wallet' && own.id === member || p.permissions.some(m => m.member === member && EDITORS.includes(m.role) && today(m))
  }) ?? null
}
