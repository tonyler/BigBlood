import { createHash } from 'node:crypto'

// What the page of the game may do, told to the browser before anything else: run only what is published here, and talk
// only to the referee, to other players, to Claude and to Wikipedia, whose pictures Claude may look at. A script from
// elsewhere does not run, however it got in.
// `guarded(html)` writes that into a page, with a mark for each of the scripts that stand in it; done twice it is as done once.
const RULES = {
  'default-src': "'self'", 'script-src': "'self'", 'style-src': "'self' 'unsafe-inline'", 'img-src': "'self' data: blob:", 'media-src': "'self' data: blob:",
  'connect-src': "'self' data: blob: wss: https://api.anthropic.com https://commons.wikimedia.org https://en.wikipedia.org https://upload.wikimedia.org https://thumb.wikimedia.org", 'worker-src': "'self'", 'object-src': "'none'", 'frame-src': "'none'", 'base-uri': "'none'", 'form-action': "'none'"
}
export const marks = html => [...html.matchAll(/<script(?![^>]*\ssrc=)[^>]*>([\s\S]*?)<\/script>/g)].map(m => `'sha256-${createHash('sha256').update(m[1]).digest('base64')}'`)
export function guarded(html) {
  const bare = html.replace(/<meta http-equiv="Content-Security-Policy"[^>]*>\n/, ''), rules = { ...RULES, 'script-src': [RULES['script-src'], ...marks(bare)].join(' ') }
  if (!bare.includes('<meta charset="utf-8">\n')) throw Error('The page has no place for its rules')
  return bare.replace('<meta charset="utf-8">\n', m => `${m}<meta http-equiv="Content-Security-Policy" content="${Object.entries(rules).map(r => r.join(' ')).join('; ')}">\n`)
}
