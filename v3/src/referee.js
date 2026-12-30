// Where the referee of the live game is heard: node server/serve.js on a server of our own, see
// docs/multiplayer-limits.md. A page that comes from anywhere else, such as a check or a copy on
// one's own computer, does without: there players talk to each other directly (net.js).
const LIVE = { page: 'tonyler.github.io', at: 'wss://tonyler.is-not-a.dev/sunvale/valley/' }
// `room`: a valley of one's own, for whoever knows the word.
export const referee = (room = '', { sunvaleReferee: own, location: { hostname } } = window) => own ?? (hostname === LIVE.page ? room ? { at: LIVE.at + 'own', ask: String(new URLSearchParams({ word: room })) } : { at: LIVE.at + 'any' } : null)
