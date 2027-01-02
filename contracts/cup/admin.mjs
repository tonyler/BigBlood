// The settings of the contract, for whoever holds the key of the admin.
// The address of the RPC is in the environment (CUP_RPC), for it can hold a password, and what stands in a command everybody on the computer can read.
//   export CUP_RPC=https://api.devnet.solana.com
//   node admin.mjs show
//   node admin.mjs init <server address> <largest pot in SOL> <seconds to stop a result> <days to take a prize> <key file>
//   node admin.mjs server <address> <key file>          a new key for the game server; the old one is worth nothing at once
//   node admin.mjs limits <pot in SOL> <seconds> <days> <key file>
//   node admin.mjs pause <key file>  |  resume <key file>      no new nights; running ones go on
//   node admin.mjs offer <address> <key file>           a new admin, who then says: accept <key file>
import { Chain, fromFile } from './chain.mjs'
import * as pot from '../../v3/src/game/pot.js'

const [what, ...rest] = process.argv.slice(2), { CUP_RPC: url, CUP_PATIENCE: patience = 60 } = process.env, DAY = 86400
const limits = (sol, wait, days) => ({ pot: Math.round(sol * 1e9), wait: Number(wait), claim: Math.round(days * DAY) })
const TELL = {
  init: (admin, server, ...l) => pot.say.initialize({ admin, server, ...limits(...l) }),
  server: (admin, server) => pot.say.setServer({ admin, server }),
  limits: (admin, ...l) => pot.say.setLimits({ admin, ...limits(...l) }),
  pause: admin => pot.say.setPaused({ admin, paused: true }),
  resume: admin => pot.say.setPaused({ admin, paused: false }),
  offer: (admin, to) => pot.say.offerAdmin({ admin, to }),
  accept: admin => pot.say.acceptAdmin({ admin }),
}, MANY = { init: 4, server: 1, limits: 3, pause: 0, resume: 0, offer: 1, accept: 0 }
const ends = (code, ...words) => { console.error(...words); process.exit(code) }
if (what !== 'show' && (!Object.hasOwn(TELL, what ?? '') || rest.length !== MANY[what] + 1)) ends(2, 'See the head of this file for what can be said.')
if (!url || !URL.canParse(url)) ends(2, 'CUP_RPC has to be the address of an RPC.')
const chain = new Chain(url, Number(patience))
const shows = async () => { const account = await chain.account(pot.CONFIG); console.log(account ? pot.readConfig(account) ?? 'The settings cannot be read.' : 'Not set up yet.') }
if (what === 'show') await shows().catch(e => ends(1, 'Could not read the settings:', e.message))
else {
  // Three ends that are not the same: done, not done, and nobody knows. Only after "Not done" is it right to try again at once.
  try { const me = fromFile(rest.pop()); console.log('Done, reference', await chain.does([me], TELL[what](me.at, ...rest))) } catch (e) {
    if (e.reference) ends(3, `Not known yet, reference ${e.reference}. Look with "show" in a minute, before you try again.`)
    ends(1, 'Not done:', e.message)
  }
  await shows().catch(() => console.error('Change confirmed, could not read the settings again. Look with "show".'))
}
