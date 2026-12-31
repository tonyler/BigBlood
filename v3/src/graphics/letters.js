// The lettering of the signs: faces of their own (fonts/, licences beside them), and how words are laid into a space.
const FACES = ['slab', 'block', 'cave', 'round', 'carved', 'stage', 'lines', 'brush', 'paw', 'speed', 'farm', 'stencil', 'tube', 'diner']
const { max, min } = Math
export const face = (name, size) => `${name === 'book' ? '800 ' : ''}${size}px ${name === 'book' ? 'Alegreya' : 'sign-' + name},Georgia,serif`

// Fetched while the valley is made, by the page or by a thread: each has a case of letters of its own. Without a
// net, or with a very slow one, the signs are written in what is there. (The files are fetched here: when a FontFace
// fetches one itself in a thread, Chrome now and then forgets to say that it has come, once in fifteen starts.)
export const lettering = (patience = 6000) => {
  const all = [...FACES.map(name => ['sign-' + name, 'sign-' + name]), ['Alegreya', 'alegreya-800', { weight: '800' }]], shelf = globalThis.document?.fonts ?? globalThis.fonts
  const come = all.map(async ([name, file, how]) => { const got = await fetch(new URL(`../../fonts/${file}.woff2`, import.meta.url)); shelf.add(await new FontFace(name, await got.arrayBuffer(), how).load()) })
  return Promise.race([Promise.allSettled(come), new Promise(done => setTimeout(done, patience))])
}

// Where the lines of a text go so that they fill w by h around x, y: [{ text, x, y, size }]. Under a line in capitals
// the others are smaller. `most`: the letters are no larger than that, in points.
// A running hand has small letters and long strokes: these may reach over the line around them.
const REACH = { diner: 1.34 }
const loud = l => l === l.toUpperCase() && /[A-Z]{2}|^[A-Z?]$/.test(l)
export function lay(g, text, font, x, y, w, h, most = Infinity) {
  const lines = text.split('\n'), some = lines.some(loud) && !lines.every(l => loud(l) || !/[a-z]/i.test(l)), part = lines.map(l => some && !loud(l) ? 0.66 : 1)
  g.font = face(font, 100)
  const wide = lines.map(l => g.measureText(l).width), { actualBoundingBoxAscent: up, actualBoundingBoxDescent: down } = g.measureText(lines.length > 1 ? 'H' : text)
  const pitch = lines.length > 3 ? 1.2 : 1.08, all = part.reduce((a, b) => a + b, 0), high = lines.length > 1 ? 100 * pitch * all - 100 * pitch * part[0] + (up + down) : up + down
  const size = min(most, 100 * h * (lines.length > 1 ? 1 : REACH[font] ?? 1) / max(1, high), ...lines.map((_, i) => 100 * w / max(1, wide[i] * part[i])))
  let at = y - high * size / 200
  return lines.map((text, i) => {
    const s = size * part[i], base = at + (i ? 0.72 * s : up * s / 100)
    at += i ? pitch * s : up * s / 100 + (pitch - 0.72) * s * (part[i + 1] ?? 1)
    return { text, x, y: base, size: s, font }
  })
}
// Writes them with whatever the pen holds; `line`: only their outline, so thick.
export function write(g, lines, { dx = 0, dy = 0, line = 0 } = {}) {
  g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.lineJoin = 'round'
  for (const l of lines) { g.font = face(l.font, l.size); if (line) { g.lineWidth = line; g.strokeText(l.text, l.x + dx, l.y + dy) } else g.fillText(l.text, l.x + dx, l.y + dy) }
}
// How long a line became.
export const span = (g, l) => { g.font = face(l.font, l.size); return g.measureText(l.text).width }
