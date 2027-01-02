// Pictures a building is made after: what Claude finds on Wikimedia, the free picture library of Wikipedia, and what the
// player brings along. They go from this page to Claude and nowhere else, and nothing of them gets into the game.
export const WIDE = 960, MANY = 3                // pixels of the longer side; pictures a player may bring for one wish
const PAGES = { commons: 'https://commons.wikimedia.org', wikipedia: 'https://en.wikipedia.org' }
const KINDS = ['image/jpeg', 'image/png', 'image/webp'], HEAVY = 3e6

const ASKS = {
  commons: words => ({ gsrsearch: `filetype:bitmap ${words}`, gsrnamespace: 6, prop: 'imageinfo', iiprop: 'url|mime', iiurlwidth: WIDE }),
  // The first pictures of its articles, when the library has too much to do.
  wikipedia: words => ({ gsrsearch: words, prop: 'pageimages|info', piprop: 'thumbnail', pithumbsize: WIDE, inprop: 'url' })
}
const reads = (p, i = p.imageinfo?.[0]) => i ? { title: p.title.replace(/^File:|\.\w{3,4}$/g, ''), page: i.descriptionurl, url: i.thumburl ?? i.url } : { title: p.title, page: p.fullurl, url: p.thumbnail?.source }
async function search(where, words, n, get, signal) {
  const all = new URLSearchParams({ action: 'query', format: 'json', formatversion: 2, origin: '*', generator: 'search', gsrlimit: n + 2, ...ASKS[where](words) })
  const r = await get(`${PAGES[where]}/w/api.php?${all}`, { signal }), { query, error } = await r.json()
  if (error) throw Error(error.code)
  return (query?.pages ?? []).sort((a, b) => a.index - b.index).map(p => reads(p)).filter(p => /^https:\/\/(upload|thumb)\.wikimedia\.org\//.test(p.url ?? ''))
}
export async function base64(blob) {
  const all = new Uint8Array(await blob.arrayBuffer()); let s = ''
  for (let i = 0; i < all.length; i += 8192) s += String.fromCharCode(...all.subarray(i, i + 8192))
  return btoa(s)
}
// Up to `n` pictures for some words: [{ title, page, type, data }]. Empty if there are none, or if nobody answers.
export async function finds(words, { n = 3, get = (...a) => fetch(...a), signal } = {}) {
  let found = []
  for (const where of ['commons', 'wikipedia']) { try { found = await search(where, words, n, get, signal) } catch (e) { if (signal?.aborted) throw e } if (found.length) break }
  const out = await Promise.all(found.slice(0, n + 1).map(async ({ title, page, url }) => {
    try {
      const r = await get(url, { signal }), blob = await r.blob(), type = blob.type.split(';')[0]
      return r.ok && KINDS.includes(type) && blob.size < HEAVY ? { title, page, type, data: await base64(blob) } : null
    } catch (e) { if (signal?.aborted) throw e; return null }
  }))
  return out.filter(Boolean).slice(0, n)
}
// A picture of the player's own, no larger than Claude needs it. Drawn anew, so that nothing else the file tells, such as
// where it was taken, leaves the device. `view`: for the panel.
export async function brings(file) {
  const all = await createImageBitmap(file), k = Math.min(1, WIDE / Math.max(all.width, all.height)), c = document.createElement('canvas')
  c.width = Math.max(1, Math.round(all.width * k)); c.height = Math.max(1, Math.round(all.height * k))
  const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(all, 0, 0, c.width, c.height); all.close()
  const view = c.toDataURL('image/jpeg', 0.85)
  return { title: file.name ?? 'picture', type: 'image/jpeg', data: view.slice(view.indexOf(',') + 1), view }
}
