// What page and referee both play by, as one short word: every file of src/ that the referee's server
// takes in. When one of them changes, an old page and a new referee do not fit any more, and both say so.
import { createHash } from 'node:crypto'
import { readFile, writeFile } from 'node:fs/promises'
import { fileURLToPath, pathToFileURL } from 'node:url'

const src = new URL('../src/', import.meta.url), file = new URL('game/stamp.js', src)
export async function stamp() {
  const all = new Set([new URL('../server/serve.js', import.meta.url).href])
  for (const at of all) if (at !== file.href) for (const [, a, b] of (await readFile(new URL(at), 'utf8')).matchAll(/^\s*(?:import|export)\b[^'"(]*?from '(\.[^']+)'|^import '(\.[^']+)'/gm)) all.add(new URL(a ?? b, at).href)
  const sum = createHash('sha256')
  for (const at of [...all].filter(f => f.startsWith(src.href) && f !== file.href).sort()) sum.update(at.slice(src.href.length)).update('\0').update(await readFile(new URL(at))).update('\0')
  return `// Written by scripts/stamp.mjs, never by hand: the game that page and referee both play by.\nexport const STAMP = '${sum.digest('hex').slice(0, 12)}'\n`
}
export const stamped = async () => (await readFile(file, 'utf8').catch(() => '')) === await stamp()
export const renew = async () => { if (!await stamped()) await writeFile(file, await stamp()) }
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) { await renew(); console.log('Stamped ' + fileURLToPath(file)) }
