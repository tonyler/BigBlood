import { MAPS as RUNS } from '../world/parkour.js'
import { MAPS as RACES } from '../world/race.js'
import { PAINT } from '../world/fields.js'
import { DODGE } from '../world/courts.js'
import { SLOPES } from '../world/slopes.js'
import { PITCHES } from '../world/pitches.js'
import { RUNS as MAILS } from '../world/mailruns.js'
import { tidy } from './quizzes.js'

// What a Cup Night is made of, for its host who plans it (src/host.js) and for the referee, who believes no page (server/night.js).
export const PLACES = { parkour: RUNS, race: RACES, paint: PAINT, dodge: DODGE, sled: SLOPES, fetch: PITCHES, mail: MAILS }
export const SORTS = { parkour: 'Parkour', race: 'Race', paint: 'Paintball', dodge: 'Dodgeball', sled: 'Slide', fetch: 'Fetch Cup', mail: 'Mail' }
export const NIGHTS = {
  title: 40, many: 12, least: 2,       // letters, games in one night, players to begin with
  soon: [0, 5, 10, 15, 30, 60],        // minutes until it is meant to begin; 0: when its host says so
  kept: 20                             // plans in one browser
}
// Points by place; whoever comes after the last of them gets none.
export const POINTS = { all: [10, 8, 6, 5, 4, 3, 2, 1], podium: [5, 3, 1], winner: [1] }
export const WORTH = { all: 'The first eight', podium: 'The first three', winner: 'Only the winner' }
// How many dogs fit into one round; with more of them there are several rounds at the same time.
export const room = (kind, map) => kind === 'fetch' ? map.team * 2 : kind === 'paint' || kind === 'dodge' ? 8 : kind === 'race' ? 12 : 99
export const mapOf = (kind, key) => typeof kind === 'string' && Object.hasOwn(PLACES, kind) ? PLACES[kind].find(m => m.key === key) ?? null : null
const game = g => Array.isArray(g) && mapOf(g[0], g[1]) ? [g[0], g[1]] : null

// A plan as it may be used, or nothing.
export function plan(m) {
  const title = tidy(m?.title, NIGHTS.title), games = Array.isArray(m?.games) && m.games.length <= NIGHTS.many ? m.games.map(game) : [null]
  return title && games.every(Boolean) && typeof m.points === 'string' && Object.hasOwn(POINTS, m.points) && NIGHTS.soon.includes(m.soon) ? { title, games, points: m.points, double: m.double === true, soon: m.soon } : null
}
// What lies in a browser may be older than this page, or nonsense: whatever is right of it.
export const mended = m => ({ title: tidy(m?.title, NIGHTS.title), games: (Array.isArray(m?.games) ? m.games : []).map(game).filter(Boolean).slice(0, NIGHTS.many), points: Object.hasOwn(POINTS, m?.points) ? m.points : 'all', double: m?.double === true, soon: NIGHTS.soon.includes(m?.soon) ? m.soon : 0 })
// Why a night cannot be opened yet, or nothing.
export const lacks = m => !tidy(m.title, NIGHTS.title) ? 'The night has no name yet.' : m.games.length ? '' : 'Choose at least one game.'
