// The settings of the contract, for whoever holds the key of the admin.
//   node admin.mjs <rpc address> show
//   node admin.mjs <rpc address> init <server address> <largest pot in SOL> <seconds to stop a result> <days to take a prize> <key file>
//   node admin.mjs <rpc address> server <address> <key file>          a new key for the game server; the old one is worth nothing at once
//   node admin.mjs <rpc address> limits <pot in SOL> <seconds> <days> <key file>
//   node admin.mjs <rpc address> pause <key file>  |  resume <key file>      no new nights; running ones go on
//   node admin.mjs <rpc address> offer <address> <key file>           a new admin, who then says: accept <key file>
import { Chain, fromFile } from './chain.mjs'
import * as pot from '../../v3/src/game/pot.js'

const [url, what, ...rest] = process.argv.slice(2), DAY = 86400
const limits = (sol, wait, days) => ({ pot: Math.round(sol * 1e9), wait: Number(wait), claim: days * DAY })
const TELL = {
  init: (admin, server, ...l) => pot.say.initialize({ admin, server, ...limits(...l) }),
  server: (admin, server) => pot.say.setServer({ admin, server }),
  limits: (admin, ...l) => pot.say.setLimits({ admin, ...limits(...l) }),
  pause: admin => pot.say.setPaused({ admin, paused: true }),
  resume: admin => pot.say.setPaused({ admin, paused: false }),
  offer: (admin, to) => pot.say.offerAdmin({ admin, to }),
  accept: admin => pot.say.acceptAdmin({ admin }),
}, MANY = { init: 4, server: 1, limits: 3, pause: 0, resume: 0, offer: 1, accept: 0 }
if (!url || what !== 'show' && (!Object.hasOwn(TELL, what ?? '') || rest.length !== MANY[what] + 1)) { console.error('See the head of this file for what can be said.'); process.exit(2) }
process.on('uncaughtException', e => { console.error('Not done:', e.message); process.exit(1) })
const chain = new Chain(url)
if (what !== 'show') {
  const me = fromFile(rest.pop())
  console.log(await chain.does([me], TELL[what](me.at, ...rest)))
}
const account = await chain.account(pot.CONFIG)
console.log(account ? pot.readConfig(account) ?? 'The settings cannot be read.' : 'Not set up yet.')
