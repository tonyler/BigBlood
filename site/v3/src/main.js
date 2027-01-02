import { plant, SHADE } from './world/plants.js'
import { dig, ground } from './world/terrain.js'
import { below, cave } from './world/under.js'
import { growing } from './world/beyond.js'
import { brushed, field } from './world/farm.js'
import { Walker } from './game/walker.js'
import { CUE, Hand, STOWED, WORN, laid, socketWalls, stock } from './game/items.js'
import { KINDS, nameOf } from './game/kinds.js'
import { Heart } from './game/heart.js'
import { Ages } from './game/ages.js'
import { Paws } from './character/paws.js'
import { View } from './graphics/view.js'
import { stower } from './graphics/stowed.js'
import { Signwriter } from './graphics/signwriter.js'
import { Speed } from './graphics/speed.js'
import { guard } from './graphics/lost.js'
import { QUALITY, fell, grade as graded, learn, machine, recall } from './graphics/quality.js'
import { hear, mute, play, playAt, silent, sink, vault, wake } from './audio/sound.js'
import { START, houseAt, terra } from './world/plan.js'
import { building } from './world/village.js'
import { mapped } from './world/mapped.js'
import { Crowns } from './world/crowns.js'
import { SPARE, Thicket } from './world/flora.js'
import { Blocks } from './world/blocks.js'
import { Spots } from './game/spots.js'
import { bands } from './audio/bands.js'
import { engines } from './audio/engines.js'
import { howl } from './audio/gale.js'
import { Rides } from './game/rides.js'
import { answer } from './game/keepers.js'
import { Watch } from './game/watch.js'
import { Title } from './title.js'
import { first } from './first.js'
import { Account } from './account.js'
import { Doing } from './character/moves.js'
import { hire, sewn, warm } from './character/wardrobe.js'
import { tidy } from './character/looks.js'
import { Closet } from './closet.js'
import { STYLE } from './game/shelf.js'
import { Bag } from './bag.js'
import { Company } from './company.js'
import { referee } from './referee.js'
import { Lobby } from './lobby.js'
import { Talk } from './talk.js'
import { Case } from './case.js'
import { WRITES, page } from './sideways.js'
import { Stick } from './stick.js'
import { Pedals } from './pedals.js'
import { Low, Pad } from './pad.js'
import { DRAWS, glyph, thing } from './glyphs.js'
import { device, line } from './prompts.js'
import { Menu, press as pressed, stepTo } from './menu.js'
import { plain } from './game/friends.js'
import { Pair } from './game/pair.js'
import { KO } from './game/ragdoll.js'
import { FLAGS } from './world/course.js'
import { Course, clock } from './game/course.js'
import { Parkour } from './game/parkour.js'
import { Stages } from './game/stages.js'
import { Race } from './game/race.js'
import { LOST, Slide } from './game/sled.js'
import { SLIDES } from './game/kart.js'
import { Paintball } from './game/paintball.js'
import { Dodgeball } from './game/dodgeball.js'
import { Fetch } from './game/fetch.js'
import { Mail } from './game/mail.js'
import { Cup } from './cup.js'
import { told } from './game/fights.js'
import { Arcade } from './game/arcade.js'
import { Refereed } from './game/refereed.js'
import { HIGH, aloft } from './world/arenas.js'
import { Round } from './game/round.js'
import { Games, Score, SHOPS, Track } from './games.js'
import { Land } from './land.js'
import { Plan } from './host.js'
import { Book, card } from './book.js'
import { FISH } from './game/fishes.js'
import { long } from './game/fishing.js'
import { Neighbours } from './neighbours.js'
import { Plans } from './plans.js'
import { event as kicked } from './graphics/karts.js'
import { burst } from './graphics/splats.js'
import { Fighting } from './fighting.js'
import { arrive, breath, loading, piecemeal } from './loading.js'

const $ = id => document.querySelector(id), canvas = $('canvas')
const ask = new URLSearchParams(location.search)
const stick = new Stick($('#stick')), pad = new Pad(), low = new Low()

// ---- The valley ------------------------------------------------------------
// It takes a while to make. In between the page gets a moment for its picture, see loading.js.
const stowing = stower()        // looks after big shapes, see graphics/stowed.js
const writer = new Signwriter() // paints the signs, see graphics/signwriter.js
await loading(0.04, 'Planting the woods')
const planted = new Float32Array(1440000), shade = new Uint8Array(SHADE * SHADE)
const { records, walls: timber, shade: dusk } = await piecemeal(growing(planted.subarray(0, plant(planted, shade) * 8)), 0.05, 0.1, 'Planting the woods')
dig()
const map = mapped(dusk)
const town = await piecemeal(building(), 0.12, 0.42, 'Building the village')
// Its signs are painted and what the villagers wear is sewn in the meantime.
const board = writer.sheet(town.signs, town.used)
hire()
const sewing = town.folk.map(f => tidy(f.look))
for (const look of sewing) sewn(look)
await loading(0.44, 'Filling the shops')
const items = stock(), walls = new Float32Array([...timber, ...socketWalls(), ...new Float32Array(SPARE * 7)])
// Whoever stands about is in the way as well.
const posts = town.folk.filter(f => !f.doing?.sit).map(({ at: [x, y, z] }) => [x - 0.12, z - 0.12, x + 0.12, z + 0.12, y, y + 0.9, 0, 0])
walls.blocks = new Blocks([...town.solids, ...posts])
walls.crowns = new Crowns(records)
const thicket = new Thicket(walls)
const spots = new Spots(town), rides = new Rides(walls); spots.blocks = walls.blocks
spots.rides = rides.list
items.push(...laid(town.wares))
const room = (ask.get('valley') ?? '').replace(/[^\p{L}\p{N}-]/gu, '').slice(0, 24)
const judge = referee(room)                  // null: no referee, see referee.js
const course = new Course(walls), parkour = new Parkour(walls, spots), racing = new Race(rides), sliding = new Slide(rides), paintball = new (judge ? told(Paintball) : Paintball)(walls), dodgeball = new (judge ? told(Dodgeball) : Dodgeball)(walls), fetch = new Fetch(walls, rides), mailing = new Mail(rides)
const ages = new Ages(walls)                 // the five basins behind it, see game/ages.js
const heart = new Heart(walls)               // the door in the mountain, see game/heart.js
const walker = new Walker(walls), hand = new Hand(items, walls), paws = new Paws(items)
const fine = matchMedia('(pointer:fine)').matches
// As fine as this device can draw it, and as the last visit taught, see graphics/quality.js.
const notes = (() => { try { return JSON.parse(localStorage.getItem('sunvale-learned')) } catch { return null } })()
const could = ask.get('quality') in QUALITY ? null : graded(machine(fine))
const grade = could ? recall(notes, could, Date.now()) : ask.get('quality')
let spent = false               // the chip gave up for good
guard(canvas, {
  plainer() { if (could) try { localStorage.setItem('sunvale-learned', JSON.stringify(fell(could, grade, Date.now()))) } catch { /* private windows may refuse */ } },
  giveUp() { spent = true; $('aside').textContent = 'This device ran out of graphics memory. Close other pages and apps, then load Sunvale again.'; document.body.classList.add('failed') }
})
// In town, beside the truck, with the street ahead.
Object.assign(walker, { ...START, pitch: -0.1, foot: ground(START.x, START.z) })
const view = new View(canvas, records, shade, QUALITY[grade], ask.has('quality'), await map, town, rides, course, stowing, writer)
view.heart = heart; view.ages = ages
town.board = await board
for (const [n, make] of view.parts.entries()) { await loading(0.48 + 0.2 * n / view.parts.length, n < 3 ? 'Painting the hills' : 'Lighting the lamps'); make() }
// What the village was built from lives on in the items, the walls and the picture. Kept twice it weighs megabytes.
town.wares = town.solids = town.houses = town.street = town.ruins = null
for (const sign of town.signs) sign.kit = null
await loading(0.68, 'Dressing the Huahuas')
const speed = ask.has('speed') && new Speed(view, grade)

// ---- The player's own Huahua ----------------------------------------------------
const watch = new Watch(walls), acting = new Doing(), round = new Round({ walker, rides, watch, traces: () => view.traces })
let inside = false, named = false  // whether the player is in, and gave a name of its own
const closet = new Closet($('#closet'), $('#moves'), { preview: look => view.dress(look, hand.wears), wear: look => { view.dress(look, hand.wears); if (inside) company.net.tell({ name: lobby.name, look: closet.wish }) }, close: () => dressing(false), behind: on => { watch.outside = on }, turns: back => watch.turns(back) })
// Seen from behind when the player likes that, and in a kart. Who aims looks through its own eyes
// always, and who jumps from platform to platform does until V turns the view.
const eyes = () => arcade.game?.inside || arcade.game === parkour
const outside = () => !eyes() && (closet.behind || arcade.away || company.sniff.hides)
view.dress(closet.look)
for (const _ of warm()) await breath()
watch.outside = closet.behind
function dressing(on) {
  if (!inside || on === watch.dressing || on && (arcade.away || company.sniff.plays || company.pie.plays || sheet() || walker.ride || walker.tumble || walker.dive || walker.slip)) return
  if (on) menu.open && pause(false)
  letGo()
  if (on) { watch.open(walker); document.exitPointerLock?.() } else watch.dressing = false
  closet.open(on)
  document.body.classList.toggle('dressing', on)
  if (!on) catchMouse()
}

// ---- Everybody else -------------------------------------------------------------------
// The valley waits behind a name: whoever gives one, any one, is in. ?valley=word is a
// valley of one's own, for whoever knows the word.
const company = new Company({ walker, hand, items, rides, spots, course, guests: view.guests, room, status() {}, referee: judge, floorAt: f => surface(f) ?? (Math.abs(f.z) < 54 ? 'grass' : 'dirt') })
view.sniff = company.sniff; view.pie = company.pie; view.quiz = company.hall.quiz; view.night = company.night; view.fishing = company.fishing
company.door = left => { heart.until = heart.time + left }
// ---- Mini games ------------------------------------------------------------------------
// Each has a shop in the village and its places far above the lands, see game/arcade.js.
const arcade = company.arcade = new (company.boss ? Refereed : Arcade)({ company, walker, games: { parkour, race: racing, sled: sliding, paint: paintball, dodge: dodgeball, fetch, mail: mailing }, send: (m, to) => company.net.send('game', m, to), friends: () => company.friends, id: () => company.net.id ?? '' })
const score = new Score($('#count'), $('#ranks')), track = new Track($('#track')), fighting = new Fighting($('#fight')), cup = new Cup($('#cup')), flash = $('#flash'), blind = $('#blind')
const stages = new Stages(arcade.games, writer)
// A sheet of paper over the valley: the shop of a mini game, or the land office.
const over = {
  open() { letGo(); if (menu.open) menu.show(false); document.body.classList.add('paused'); document.exitPointerLock?.() },
  close() { document.body.classList.remove('paused'); catchMouse() }
}
const games = new Games($('#arcade'), { arcade, stages, ...over })
const land = new Land($('#land'), { send: m => company.net.raw(JSON.stringify(m)), up: () => company.boss && company.net.up, trunks: () => records, heard: done => play(done === 'offer' ? 'stow' : 'beep', { gain: 1.4, rate: 1.3 }), learns: () => { account.learns(); closet.shop?.identify() }, builds, ...over })
company.land = m => land.hears(m)
// The player's wallet. The referee has put the dog where it was; looks, name and the way it faces are the page's.
const account = new Account({
  land, inside: () => inside,
  comes({ name, look, yaw }) {
    if (!named) lobby.name = name
    closet.set(look)
    if (yaw !== null) { walker.yaw = yaw; account.went() }
  },
  went() { course.ends(); blink(); play('stow', { gain: 0.5 }) },
  close: () => { if (land.open) land.hide(); pause(false) },
  told: () => first.wallet(account.name, !!account.address)
})
first.wallet(account.name, !!account.address)
company.night.account = account
company.night.sheet = () => { if (plan.open) plan.hide(true); pause(true); if (menu.open) menu.turn('wallet') }
company.came = async () => { land.asks({}); const no = await account.returns(); if (no) tell('Your wallet', no, performance.now()) }
// What players have built, see neighbours.js.
const neighbours = new Neighbours({ blocks: walls.blocks, spots, asks: id => land.wants({ do: 'works', plot: id }, 20), works: () => view.works, haze: QUALITY[grade].haze })
company.built = of => neighbours.hears(of)
const planned = new Plans({ land, neighbours, works: () => view.works, tells: text => tell('Your plan', text, performance.now()) })
// The studio (studio.js), which only comes with the first who builds.
let studio = null
async function builds(id) {
  try {
    const { Studio } = await import('./studio.js')
    studio ??= window.sunvale.studio = new Studio($('#studio'), { land, neighbours, works: () => view.works, camera: () => view.camera, page, blink, tells: text => { tell('The studio', text, performance.now()); play('beep', { gain: 1.4, rate: 1.3 }) }, ...over })
    land.hide(true); studio.show(id, watch)
  } catch { land.words = ['The studio is closed at the moment. Try again in a minute.', false]; land.draw() }
}
const sheet = () => games.open ? games : land.open ? land : plan.open ? plan : book.open ? book : studio?.open ? studio : null
for (const g of [paintball, dodgeball, fetch]) { g.company = company; g.id = arcade.id; g.mates = () => arcade.together ? arcade.mates(true) : [] }
// A white blink between two places.
const blink = () => { flash.style.animation = 'none'; void flash.offsetWidth; flash.style.animation = '' ; flash.hidden = false }
flash.onanimationend = () => { flash.hidden = true }
company.tight = () => tell('The village', 'Too many games are running at the moment. Join one, or try again in a minute.', performance.now())
let ending = 0
function playGames(t, dt) {
  arcade.update(dt)
  for (const [what, ...about] of arcade.events.splice(0)) {
    if (what === 'enter' || what === 'leave') { blink(); document.body.classList.toggle('away', arcade.away); play('whoosh', { gain: 1.4 }); watch.outside = outside(); ending = 0; score.clear(); hand.near = null; stick.lock(false); dancing = false; if (what === 'leave') result = 0 }
    if (what === 'count') { score.tell(about[0]); play('beep', { gain: 2.2 }); ending = 0 }
    if (what === 'go') { score.tell('GO!', true); play('call', { gain: 0.6, rate: 1.5 }) }
    if (what === 'done') { ending = t + 2200; if (about[0].record) setTimeout(() => play('cheer', { gain: 1.4 }), 700) }
    if (what === 'calls' && !(arcade.away && arcade.together)) { const who = company.get(about[0])?.name || 'Somebody'; const { title, shop } = SHOPS[about[1]]; chat.firstChild.textContent = title; chat.lastChild.textContent = `${who} is waiting on “${about[2].name}”. Join in at the ${shop}.`; spoken = t + 7000; play('beep', { gain: 1.2, rate: 1.3 }) }
  }
  if (ending && t > ending) { ending = 0; if (arcade.phase === 'done' && !arcade.night && !menu.open) games.show('result') }
  games.update(); land.update(); closet.shop?.update(t)
  const { game } = arcade
  if (company.sniff.phase === 'show' && company.sniff.in && !arcade.away) score.ranks(company.sniff.ranks(), false, true)
  else score.ranks(!game?.match && (arcade.together || game?.rivals) && ['count', 'play', 'done'].includes(arcade.phase) && !games.open ? arcade.ranks() : NONE, !!(game?.karts || game?.inside), game?.inside ? game.show : game?.live ? n => n : null)
  if (game?.inside || game?.match) game.fire = playing() && down('fire', 'use', 'KeyF') > 0
  fighting.show(game?.inside && !games.open && !menu.open ? game : null, arcade.phase, page.wide, page.high)
  cup.show(game?.match && !games.open && !menu.open ? game : null, arcade.phase, view.camera)
  track.show(games.open || menu.open || !game?.karts || game.match ? null : game)
  if (game?.wrong > 0.8) { game.wrong = -1.2; score.tell('Wrong way!', true); play('beep', { gain: 1.4, rate: 0.7 }) }
  // What happens in a race through open country is seen and heard down there.
  const lowered = ([what, x, y, z, n]) => [what, x, y - HIGH, z, n]
  if (game?.karts) game.lowly(walker, company.friends, () => { for (const k of game.karts()) kart(k) })
  for (const e of fetch.events.splice(0)) cups(...e)
  for (const [what, x, y, z, n] of [...parkour.events.splice(0), ...racing.events.splice(0).map(racing.stage?.way.wild ? lowered : e => e), ...mailing.events.splice(0).map(lowered), ...sliding.events.splice(0), ...paintball.events.splice(0), ...dodgeball.events.splice(0)]) {
    if (game?.inside) fights(what, x, y, z, n)
    if (what === 'lap' || what === 'last') { score.tell(what === 'last' ? 'Last lap!' : `Lap ${n}`, true); play('beep', { gain: 2 }); setTimeout(() => play('beep', { gain: 2, rate: 1.35 }), 130) }
    if (what === 'flag') { play('beep', { gain: 2 }); setTimeout(() => play('beep', { gain: 2, rate: 1.35 }), 130); party(x, y + 0.6, z, 6) }
    if (what === 'back') { play('whoosh'); view.traces.cloud('pale', x, y + 0.3, z, 8, { wide: 0.25, size: 0.2, rise: 0.7, life: 0.6 }) }
    if (what === 'hit') play('bounce', { gain: 0.9 })
    if (what === 'finish') { play('cheer', { gain: 2 }); play('call', { gain: 0.6, rate: 1.5 }); party(x, y + 0.4, z, 22) }
  }
}
// What happens where they paint each other.
function fights(what, x, y, z, n) {
  burst(view.traces, [what, x, y, z, n])
  if (what === 'shot') { play('pop', { gain: 1, rate: 0.95 + Math.random() * 0.12 }); feel(0.12) }
  if (what === 'pop') playAt('pop', x, z, 0.8, 0.8 + Math.random() * 0.1)
  if (what === 'splat') playAt('splat', x, z, 0.7, 0.85 + Math.random() * 0.4)
  if (what === 'hit') play('tick', { gain: n ? 3 : 2, rate: n ? 1.9 : 1.35 })
  if (what === 'hurt') { play('splat', { gain: 1.5, rate: 0.7 }); feel(0.6) }
  if (what === 'lost') { cry(walker); feel(1) }
  if (what === 'gotcha') { play('beep', { gain: 1.6, rate: 1.2 }); setTimeout(() => play('beep', { gain: 1.6, rate: 1.6 }), 90) }
  if (what === 'out' || what === 'gotcha') playAt('yap', x, z, 1.2, 0.6)
  if (what === 'gift') playAt('pickup', x, z, 1)
  // With balls instead of paint.
  if (what === 'throw') { play('whoosh', { gain: 1.1, rate: 1.25 }); feel(0.25) }
  if (what === 'toss') playAt('whoosh', x, z, 0.5, 1.3)
  if (what === 'thud') playAt('bounce', x, z, Math.min(0.8, n * 0.07), 0.8 + Math.random() * 0.12)
  if (what === 'bonk') { playAt('bounce', x, z, 1.4, 0.55); playAt('thud', x, z, 0.8, 1.3) }
  if (what === 'caught') { playAt('clack', x, z, 1.2); if (n) score.tell('Caught!', true) }
  if (what === 'got' && n === 'ball') play('pickup', { gain: 1 })
  else if (what === 'got') { play('beep', { gain: 1.4, rate: 1.5 }); score.tell({ sponge: 'All clean!', rapid: 'Rapid fire!', three: 'Three at once!' }[n] ?? n, true) }
  if (what === 'reload') play('clack', { gain: 1.2 })
  if (what === 'over') { play('call', { gain: 0.8, rate: 1.2 }); score.tell('Time!', true) }
}
// What happens on a pitch of the Fetch Club. `n`: how hard, or who and for whom; `own`: it was the player's own kick.
function cups(what, x, y, z, n, own) {
  if (what === 'kick') { playAt('bounce', x, z, own ? 1.5 : 1.1, 0.72 + 0.2 * (1 - n)); playAt('thud', x, z, 0.5 + 0.7 * n, 1.25); view.traces.cloud('pale', x, y, z, own ? 7 : 4, { wide: 0.3, size: 0.16, rise: 0.5, life: 0.4 }); if (own) feel(0.25 + 0.35 * n) }
  if (what === 'bounce' || what === 'board' || what === 'touch') { playAt('bounce', x, z, Math.min(1, 0.15 + n * 0.9), what === 'board' ? 0.62 : 0.85); if (own) feel(0.3 * n) }
  if (what === 'goal') {
    score.tell(n.own && n.mine ? 'Own goal!' : n.mine ? 'GOAL!' : n.name ? `${n.name} scores!` : n.ours ? 'Goal!' : 'Their goal', true)
    play('call', { gain: n.ours ? 0.8 : 0.5, rate: n.ours ? 1.2 : 0.8 }); if (n.ours) { play('cheer', { gain: 1.8 }); feel(0.8) }
    party(x, y + 0.5, z, n.ours ? 26 : 10)
  }
  if (what === 'kickoff') { play('beep', { gain: 1.8, rate: 1.5 }) }
  if (what === 'golden') { score.tell('Golden goal!', true); play('call', { gain: 0.7, rate: 1.5 }) }
  if (what === 'over') { play('call', { gain: 0.8, rate: 1.2 }); score.tell('Time!', true) }
}
// What happens to a kart, the player's own or another one.
const KARTS = { crash: ['crash', 0.35], bump: ['bounce', 0.5], land: ['land', 0.45], push: ['whoosh', 0.8, 1.35], pad: ['whoosh', 0.9, 1.6], start: ['whoosh', 1.1, 1.2], back: ['whoosh', 0.7], hop: ['bounce', 0.3, 1.5], trick: ['whoosh', 0.8, 1.9], hit: ['bounce', 1], horn: ['horn', 0.4, 1.25], smoke: ['thud', 0.6], scrape: ['skid', 0.12], swept: ['crash', 0.9, 0.55], drop: ['whoosh', 0.6, 0.8], parcel: ['thud', 0.9, 1.2], stamp: ['pickup', 1, 1.2] }
function kart(k) {
  for (const e of k.events.splice(0)) {
    // Through open country it counts far above the land, see race.js; what one sees and hears of it is down there.
    if (e[2] > HIGH / 2 && arcade.game?.stage?.way?.wild) e[2] -= HIGH
    const [name, gain, rate] = KARTS[e[0]] ?? [], own = k === arcade.game?.kart
    kicked(view.traces, k, e)
    if (own && e[0] === 'spark') play('beep', { gain: 0.7, rate: 1 + e[4] * 0.9 })
    if (own && ['crash', 'land', 'hit', 'bump', 'push', 'pad', 'swept'].includes(e[0])) feel(e[4])
    if (own && e[0] === 'swept') score.tell(`Buried +${LOST} s`, true)
    if (own && e[0] === 'parcel') { const n = Math.round(e[4] * 100); score.tell(n ? `+${n}` : 'Missed', true); if (n) play('beep', { gain: 1.2, rate: 1 + e[4] * 0.8 }); if (n === 100) play('cheer', { gain: 1.2 }); feel(0.3) }
    if (own && e[0] === 'drop') feel(0.2)
    if (name && (own || !['push', 'scrape', 'hop', 'stamp', 'drop'].includes(e[0]))) playAt(name, e[1], e[3], gain * Math.min(1, 0.4 + e[4] * 0.6) * (own ? 1 : 0.5), rate)
  }
}
// In a mini game the same keys ask for other things: to begin at once, to begin again.
function deeds() {
  const { phase, together, night } = arcade
  // In a Cup Night all begin together, and once.
  if (press.interact && phase === 'wait' && !night && !spots.near?.vine && !walker.climb) { arcade.start(); press.interact = false }
  else if (press.interact && phase === 'play') arcade.game.reload?.()
  if (press.drop && !night && (phase === 'done' || !together && phase === 'play' && !arcade.game.inside)) arcade.again()
}
const waits = () => { const n = arcade.mates().map(f => f.name || 'Somebody'), { soon } = arcade; return !n.length ? 'Waiting for others to join…' : `${n.length > 2 ? n.length + ' others are' : n.join(' and ') + (n.length > 1 ? ' are' : ' is')} here` + (soon === null ? '' : ` · starts in ${soon}`) }
const lobby = new Lobby({ mic: () => speak(!company.mic.on) })
async function speak(on) {
  const { mic, net } = company, fresh = on && !mic.stream
  if (on) { if (!await mic.start()) { lobby.microphone(false, true); return } } else mic.toggle(false)
  if (fresh) net.speak(mic.stream)
  if (mic.on && !menu.set.near && !hall.inside) tell('Your microphone', 'Voices of dogs nearby are switched off in the menu, so only the Town Howl can hear you.', performance.now())
  lobby.microphone(mic.on)
}
// The talks and quizzes in the Town Howl. On the stage, and wherever one plays or listens, the mouse is free for the buttons.
const { hall } = company, seated = () => hall.panel || hall.below && (!!hall.now.host || hall.quiz.on)
// Whoever gathers dogs for a game in the village, or waits for a word about it.
const book = new Book($('#book'), { of: () => company.fishing, name: id => id === company.fishing.id ? 'you' : company.get(id)?.name ?? 'somebody who left', ...over })
land.fishes = fish => company.fishing.joins(fish)
const inviting = () => hall.inside && company.night.calls ? company.night : company.sniff.calls ? company.sniff : company.pie.calls ? company.pie : company.night.calls && !company.sniff.in && !company.pie.in ? company.night : null
const pawed = () => seated() || hall.inside && !!hall.does && !inviting()
// With a free stage one chooses first what it shall be: a talk, or a quiz.
const plan = new Plan($('#plan'), { hall, up: goesUp, ...over, close: on => { if (on) document.body.classList.remove('paused'); else over.close() } })
hall.chooses = again => plan.show(again ? 'quizzes' : 'pick')
hall.talks = () => speak(true)
const talk = new Talk($('#talk'), hall, goesUp, () => { if (!menu.open && !sheet()) { letGo(); plan.show('night') } }), cases = new Case($('#case'), $('#tags'), company.pie)
// E behind the curtain.
const curtain = () => hall.free && !hall.bars() ? hall.chooses() : goesUp()
// Invited onto the stage, from the seat or wherever else in the hall nothing lies nearer.
const goesIn = () => hall.asked && (hall.below || !walker.ride && !hand.near && !met())
function goesUp() {
  const no = hall.bars()
  if (no) { tell('Herald', no, performance.now()); return }
  blink(); hall.goes(); play('stow', { gain: 0.5 })
  if (document.pointerLockElement) document.exitPointerLock()
}
function enter(name, talk = false) {
  if (inside) return
  inside = true; named = !!name.trim()
  title.leaves(); watch.over = 0; blink()
  document.body.classList.remove('naming')
  lobby.close(plain(name))
  // Not all on one spot.
  const turn = Math.random() * 6.28, far = 0.4 + Math.random() * 1.4; walker.x += Math.cos(turn) * far; walker.z += Math.sin(turn) * far; walker.foot = ground(walker.x, walker.z, walker.foot)
  company.net.open({ name: lobby.name, look: closet.wish }) // whose a special piece is the referee asks itself
  lobby.microphone(false)
  if (talk) speak(true)
  catchMouse()
  hint()
}
// Who closes the page says goodbye; who comes back to it is in again.
onpagehide = () => { if (inside) company.net.leave() }
onpageshow = a => { if (a.persisted && inside) company.net.open(company.net.card) }

// ---- The backpack's bar ------------------------------------------------------------
// One square for each thing it carries; the chosen one is in the paw.
const bag = new Bag($('#bag'), { choose: n => { press.slot = n }, off: () => { press.unpack = true }, picture: item => view.icons.of(item), name: nameOf })
let worn = ''
function pack() {
  if (hand.wears !== worn) { worn = hand.wears; view.dress(closet.look, worn); document.body.classList.toggle('packed', !!worn) }
  bag.show(hand.slots, hand.chosen, worn)
}

// ---- What the player asks for ----------------------------------------------
const keys = new Set(), pointers = new Map()
let dx = 0, dy = 0, press = {}, gaze = [0, 0]
const hud = $('#hud'), help = $('#help'), gauge = $('#gauge'), nav = $('nav')
const act = $('#act'), toss = $('#throw'), useButton = $('#use'), jumpButton = $('#jump'), lowButton = $('#crouch'), boost = $('#sprint'), gasPedal = $('#gas'), brakePedal = $('#brake')
const calm = matchMedia('(prefers-reduced-motion:reduce)')
// A mouse has to be caught, so that it can turn without end. Just after Escape the browser
// refuses for a second: ask once more then.
function catchMouse() {
  if (!fine || device.by !== 'keys') return
  const ask = () => { if (inside && !menu.open && !sheet() && !watch.dressing && !document.pointerLockElement) return canvas.requestPointerLock?.() }
  Promise.resolve(ask()).catch(() => setTimeout(() => Promise.resolve(ask()).catch(() => {}), 1350))
}
const evenings = () => { const { night } = company, way = (text, deed) => [[text, () => { pause(false); night.wants(deed) }]]; return night.in ? way('Leave the Cup Night', 'quit') : night.invites ? way('Join the Cup Night', 'join') : [] }
// The menu lies over the valley, which goes on.
const menu = new Menu($('#menu'), {
  close: () => inside ? pause(false) : front(''), view: () => closet.view.click(), behind: () => closet.behind, sound: on => mute(!on), silent,
  // To the title. The page says goodbye, see onpagehide, and begins anew: nothing of this visit is left over.
  exit: () => location.reload(),
  account, people: lobby.roll, voice: { on: () => company.mic.on, failed: () => !!lobby.failed, set: speak },
  ways: () => arcade.night ? [['Leave this game', () => { pause(false); arcade.leave() }], ...evenings()] : arcade.away ? [...arcade.together && arcade.phase === 'play' ? [] : [['Start again', () => { pause(false); arcade.again() }]], ['Another map', () => { pause(false); games.show('shop') }], ['Leave the game', () => { pause(false); arcade.leave() }]] : company.sniff.in ? [['Leave Hide & Sniff', () => { pause(false); company.sniff.wants('leave') }]] : company.pie.in ? [['Leave Who Ate the Pie?', () => { pause(false); company.pie.wants('leave') }]] : [...evenings(), ...company.fishing.known || company.fishing.holds ? [['Book of fish', () => { pause(false); book.show() }]] : [], ['Teleport to the village', () => { pause(false); company.rescue({ ...START, foot: ground(START.x, START.z) }) }]],
  change: set => { walker.helps = set.climb; document.body.style.setProperty('--k', set.size); company.net.voices?.allow(set.near) }
})
function pause(on) {
  if (!inside || on === menu.open || on && (watch.dressing || sheet())) return
  letGo()
  menu.strange = pad.strange
  menu.show(on)
  document.body.classList.toggle('paused', on)
  if (on) document.exitPointerLock?.(); else { document.activeElement?.blur?.(); catchMouse() }
}
$('#gear').onclick = () => pause(true)
if (STYLE) import('./boutique.js').then(({ Boutique }) => {
  new Boutique(closet, land, () => { dressing(false); pause(true); menu.turn('wallet') })
  closet.draw()
}, () => tell('Fur & Thread', 'Special pieces could not load. The free wardrobe is ready.', performance.now()))
// The same sheets lie over the title, each by itself.
const front = sheet => { menu.strange = pad.strange; menu.show(!!sheet, sheet); document.body.classList.toggle('paused', !!sheet); if (!sheet) first.back() }
const title = new Title(walker)
// How to begin, until the player has.
const aside = $('aside')
const FIRST = { keys: [['move', 'Walk'], ['look', 'Look'], ['jump', 'Jump'], ['interact', 'Use things'], ['menu', 'Menu and help']], pad: [['move', 'Walk'], ['look', 'Look'], ['jump', 'Jump'], ['interact', 'Use things'], ['menu', 'Menu and help']], touch: [['', 'Left thumb walks'], ['', 'Right thumb looks']] }
// The first time in each kind of vehicle.
const THUMBS = { car: [['', 'Left thumb steers'], ['', 'Right thumb: gas and brake']], kart: [['', 'Left thumb steers'], ['', 'Hold the big button in a bend, then let go']], plane: [['', 'Left thumb flies'], ['', 'Right thumb: power']], mail: [['', 'Left thumb flies, up and down too'], ['', 'The big button drops a parcel']] }
let hinted = 0
const hint = () => { line(aside, FIRST[device.by]); if (!inside) line($('#ready'), device.by === 'pad' ? [['jump', 'Choose']] : []) }
device.told.push(hint)
hint()
// It leaves a while after the first touch of anything.
let began = false
function begun() { if (began || !inside) return; began = true; hinted = setTimeout(() => { aside.style.opacity = 0 }, 5000) }
addEventListener('pointerdown', begun); addEventListener('keydown', begun)
let strode = 0, freed = -1e9
const typing = a => !inside || a.target?.matches?.(WRITES)

const turnView = () => { if (arcade.game?.inside || company.sniff.hides) return; if (walker.ride?.car || arcade.game === parkour) watch.outside = !watch.outside; else closet.view.click() }
const playing = () => inside && !menu.open && !sheet() && !watch.dressing
onkeydown = a => {
  if (!inside) { if (!menu.open) first.key(a); else if (a.code === 'Escape') { if (!menu.steps()) front('') } else menu.key(a); return }
  if (typing(a)) return
  if (a.code) device.use('keys')
  if (sheet()) { sheet().key(a); return }
  if (a.code === 'Escape' && !a.repeat && !watch.dressing) { if (performance.now() - freed > 250 && !menu.steps()) pause(!menu.open); return }
  if (menu.open) { menu.key(a); return }
  // A button that was clicked must not take the space bar for itself.
  if (!watch.dressing && a.target?.matches?.('button,summary')) { a.target.blur(); if (a.code === 'Space' || a.code === 'Enter') a.preventDefault() }
  if (!a.repeat && !a.ctrlKey && !a.metaKey) {
    if (a.code === 'Escape' && watch.dressing) { if (closet.shop?.id) closet.shop.back(); else dressing(false); return }
    if (a.code === 'KeyV' && !watch.dressing) turnView()
    if (a.code === 'KeyN') speak(!company.mic.on)
  }
  if (watch.dressing) return
  if (a.code === 'Space' && a.target === document.body) a.preventDefault()
  if (!a.repeat && !a.ctrlKey && !a.metaKey) {
    const wish = { KeyE: 'interact', KeyQ: 'drop', KeyF: 'use', KeyB: 'unpack', KeyG: 'dance', KeyT: 'paw' }[a.code], slot = /^(?:Digit|Numpad)([1-9])$/.exec(a.code)
    if (wish) press[wish] = true
    if (slot && !hall.quiz.picks(slot[1] - 1) && !company.pie.picks(slot[1] - 1)) press.slot = slot[1] - 1
    if (a.code === 'Space') walker.jump = true
    // R keeps going forward by itself; W or S takes over again.
    if (a.code === 'KeyR') { if (arcade.game?.reload) arcade.game.reload(); else stick.lock(!stick.locked) }
    if (['KeyW', 'KeyS', 'ArrowUp', 'ArrowDown'].includes(a.code)) stick.lock(false)
    // W twice runs until W is let go, for whoever has no finger left for Shift.
    if (a.code === 'KeyW') { if (performance.now() - strode < 280) keys.add('dash'); strode = performance.now() }
  }
  keys.add(a.code)
}
onkeyup = a => {
  keys.delete(a.code)
  if (a.code === 'KeyW') keys.delete('dash')
  // While Command is down, a Mac does not tell when another key is let go.
  if (a.key === 'Meta') keys.clear()
}
// Using can last as long as the key, the right mouse button or the touch button is down.
const USE = ['KeyF', 'right', 'use']
// Looking away stops the dog, and it keeps what it holds.
function letGo() { pedals.off(); keys.clear(); pointers.clear(); walker.jump = false; dx = dy = 0; stick.free(); stick.lock(false); low.stays = false; press.calm = true }
onblur = letGo
document.onvisibilitychange = () => { if (document.hidden) press.calm = true; else company.net.wakes?.() }
// Escape gives the mouse back, and that is when a player wants the menu.
document.onpointerlockchange = () => { if (!document.pointerLockElement) { freed = performance.now(); press.calm = true; if (inside && !watch.dressing && !sheet() && !seated() && device.by !== 'touch') pause(true) } }

// The thumb on a button looks around as well, so jumping or aiming needs no third hand.
const thumbs = new Map()
const swipe = (p, px, py, time) => {
  const u = px - p.x, w = py - p.y, quick = Math.hypot(u, w) / Math.max(4, time - p.time)
  // A quick swipe turns further than a slow one.
  const k = 0.0042 * menu.set.touch * (1 + Math.min(1, Math.max(0, quick - 0.25) * 0.9))
  dx += u * k; dy += w * k * (menu.set.flip ? -1 : 1)
  p.x = px; p.y = py; p.time = time
}
for (const b of nav.children) if (b !== gasPedal && b !== brakePedal) {
  b.addEventListener('pointerdown', a => { if (a.isTrusted) b.setPointerCapture(a.pointerId); const [x, y] = page.at(a); thumbs.set(a.pointerId, { x, y, time: a.timeStamp, off: false }) })
  b.addEventListener('pointermove', a => {
    const p = thumbs.get(a.pointerId), [x, y] = page.at(a)
    if (!p) return
    // A press is never quite still.
    if (!p.off) { if (Math.hypot(x - p.x, y - p.y) < 7) return; p.off = true; p.x = x; p.y = y }
    swipe(p, x, y, a.timeStamp)
  })
  for (const end of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(end, a => thumbs.delete(a.pointerId))
}
const holds = (button, key) => {
  button.onpointerdown = () => { keys.add(key) }
  button.onpointerup = button.onlostpointercapture = button.onpointercancel = () => keys.delete(key)
}
const pedals = new Pedals([[gasPedal, 'gas'], [brakePedal, 'back']], { keys, at: a => page.at(a), lock: on => stick.lock(on), locks: () => !!walker.ride?.car })
holds(boost, 'run')
holds(lowButton, 'low')
holds(jumpButton, 'up')
jumpButton.addEventListener('pointerdown', () => { walker.jump = true })
holds(useButton, 'use')
useButton.addEventListener('pointerdown', () => { press.use = true })
// Getting out and starting again take one touch; their button stands away from both thumbs, see `leaving`.
act.onpointerdown = () => { press[action()[1]] = true }
toss.onpointerdown = () => { if (arcade.game?.reload) arcade.game.reload(); else press.down = true }
toss.onpointerup = () => { press.up = true }
toss.onpointercancel = () => { press.calm = true }

// The first click only takes the pointer; after that left throws and right uses.
onmousedown = a => { if (document.pointerLockElement) { if (a.button === 0) { press.down = true; keys.add('fire') } if (a.button === 2) { press.use = true; keys.add('right') } } }
onmouseup = a => { if (a.button === 2) keys.delete('right'); if (a.button === 0) keys.delete('fire'); if (a.button === 0 && document.pointerLockElement) press.up = true }
// The wheel steps through the backpack. A trackpad sends many small steps: count them together.
let rolled = 0
onwheel = a => {
  if (watch.dressing || sheet() || !hand.slots) return
  if (rolled * a.deltaY < 0) rolled = 0
  rolled += a.deltaMode ? a.deltaY * 40 : a.deltaY
  if (Math.abs(rolled) >= 60) { press.turn = Math.sign(rolled); rolled = 0 }
}
canvas.oncontextmenu = a => a.preventDefault()
// Whatever touched the page last is what the player plays with.
addEventListener('pointerdown', a => { if (a.isTrusted) device.use(a.pointerType === 'mouse' ? 'keys' : 'touch') }, true)
canvas.onpointerdown = a => {
  if (menu.open) { pause(false); return }
  if (sheet()) { sheet().hide(); return }
  if (a.isTrusted && !document.pointerLockElement) canvas.setPointerCapture(a.pointerId)
  if (a.pointerType === 'mouse' && !watch.dressing) catchMouse()
  const [px, py] = page.at(a)
  const move = !watch.dressing && a.pointerType !== 'mouse' && px < page.wide * 0.45 && !stick.held
  if (move) stick.grab(px, py)
  pointers.set(a.pointerId, { x: px, y: py, move, time: a.timeStamp })
}
canvas.onpointermove = a => {
  const p = pointers.get(a.pointerId), [px, py] = page.at(a)
  if (watch.dressing) {
    // Drag turns the dog; its eyes follow the pointer.
    if (p) { watch.goal = null; watch.turn -= (px - p.x) * 0.009; p.x = px }
    gaze = [Math.max(-1, Math.min(1, px / page.wide * 3.2 - 1)), Math.max(-1, Math.min(1, 1 - py / page.high * 2.2))]
    return
  }
  if (document.pointerLockElement) {
    // Now and then a browser reports a leap across the desk that never was.
    if (Math.abs(a.movementX) + Math.abs(a.movementY) > 600) return
    if (Math.abs(a.movementX) + Math.abs(a.movementY) > 3) device.use('keys')
    const k = 0.0025 * menu.set.keys
    dx += a.movementX * k; dy += a.movementY * k * (menu.set.flip ? -1 : 1)
  }
  else if (p?.move) stick.move(px, py)
  else if (p) swipe(p, px, py, a.timeStamp)
}
canvas.onpointerup = canvas.onpointercancel = canvas.onlostpointercapture = a => {
  if (pointers.get(a.pointerId)?.move) stick.free(a.type === 'pointerup')
  pointers.delete(a.pointerId)
}
// ---- Sideways only on phones and tablets --------------------------------------
page.turned(letGo)
canvas.addEventListener('pointerup', a => { if (a.pointerType === 'touch') page.fills() })

// ---- Seats, dogs to talk to, mirrors ------------------------------------------------
// They share the key with things to pick up; a thing in reach comes first.
const chat = $('#chat')
let dancing = false, spoken = 0
const pair = new Pair(walker), LENT = { word: 'Climb', title: '', help: 'climb' }, ENDS = { word: 'Bite', title: '', help: 'take the end of the rope' }, LETS = { word: 'Let go', title: '', help: 'let go of the rope' }
const place = () => { const all = arcade.ranks(); return all.length > 1 ? 1 + all.findIndex(r => r.mine) : 0 }
const met = () => hand.near || hand.charging || hand.fits === 1 || hand.held?.line?.out ? null : pair.near ? LENT : company.ropes?.near ? ENDS : spots.near ?? (company.ropes?.bitten ? LETS : null)
const stage = () => ['club', 'cabaret'].includes(houseAt(walker.x, walker.z, walker.foot)?.key) && walker.grounded && !walker.ride
// Shows what somebody says, or what is written somewhere, and for how long.
function tell(who, what, t) {
  const time = 1.4 + what.length * 0.055
  chat.firstChild.textContent = who; chat.lastChild.textContent = what; chat.classList.toggle('long', what.length > 200); spoken = t + time * 1000
  return time
}
function meet(t) {
  spots.look(walker)
  if (arcade.away) deeds()
  if (press.interact && course.fallen && !hand.near && !hand.charging) { if (course.back(walker)) company.asks(); press.interact = false; return }
  if (press.paw) { if (pawed()) hall.key(); else inviting()?.key() }
  // One who is a chair turns round with the key that uses things; one who sniffs, sniffs with it.
  if (press.interact && goesIn()) { press.interact = false; goesUp(); return }
  if (press.interact && (company.sniff.uses() || company.pie.uses())) { press.interact = false; return }
  if (press.dance && !company.sniff.hides) dancing = !dancing && walker.grounded && !walker.ride
  if (!press.interact) return
  const spot = met()
  if (walker.climb && !hand.held?.line?.out) { if (walker.climb.pace === 1.5) company.asks(); walker.climb = null; press.interact = false; return }
  if (walker.ride?.car && arcade.away) { press.interact = false; return }
  if (walker.ride?.car) { rides.leave(walker); stick.lock(false) } else if (walker.ride?.chair) spots.rise(walker)
  else if (spot?.ride) { if (rides.board(walker, spot.ride, spot.seat)) { watch.outside = true; stick.lock(false) } }
  else if (spot === LENT) { if (pair.take()) play('creak') }
  else if (spot === ENDS) { if (company.ropes.takes()) play('creak') }
  else if (spot === LETS) company.ropes.frees()
  else if (spot?.vine) { spots.grab(walker, spot.vine); company.asks(); play('creak') }
  else if (spot?.chair) { spots.sit(walker, spot.chair); play('stow', { gain: 0.5 }) }
  else if (spot?.use) { press.interact = false; if (spot.use.does === 'closet') dressing(true); else if (spot.use.does === 'stage') curtain(); else if (spot.use.does.startsWith('heart')) heart.press(spot.use.does.at(-1) - 1); else if (spot.use.word === 'Read') { const [who, what] = ages.read(spot.use.does); tell(who, what, t) } else if (spot.use.does.startsWith('land')) land.show(spot.use.does.slice(5)); else games.show('shop', spot.use.does); return }
  else if (spot?.folk?.keeper) fetches(spot.folk)
  else if (spot?.folk?.hosts) hosts(spot.folk, t)
  else if (spot?.folk?.fishes) { const line = spots.line(spot.folk); speaks(spot.folk, line, t); if (company.fishing.known) { press.interact = false; book.show(line); return } }
  else if (spot?.folk) { speaks(spot.folk, spots.line(spot.folk), t); if (spot.folk.host) { press.interact = false; games.show('shop', spot.folk.host); return } }
  else return
  press.interact = false
}
// The innkeeper of The Wet Nose keeps the list for Hide & Sniff, the baker the one for Who Ate the Pie?
function hosts(folk, t) {
  const { sniff, pie } = company
  if (!company.boss || !company.net.up || (folk.hosts === 'Hide & Sniff' ? pie : sniff).in) return speaks(folk, spots.line(folk), t)
  if (folk.hosts !== 'Hide & Sniff') {
    speaks(folk, pie.in ? pie.phase === 'wait' ? 'Good. Let us find out who it was!' : pie.bell ? 'You want to talk? I ring the bell!' : pie.now.kind === 'town' && pie.now.me?.bell === undefined ? 'You had your bell. Find an empty plate!' : 'Not now. I am counting my pies.' : pie.phase && pie.phase !== 'wait' ? 'They are still looking for the thief. Come back in a while!' : spots.line(folk), t)
    return pie.asks()
  }
  speaks(folk, sniff.phase && sniff.phase !== 'wait' ? sniff.in ? 'Noses down, they are still out there!' : 'They are at it already. Go and sniff along!' : sniff.in ? 'Everybody ready? Off we go!' : spots.line(folk), t)
  sniff.asks()
}
function speaks(folk, line, t) {
  const time = tell(folk.name, line, t)
  view.folk.speak(folk, Math.min(time - 0.8, line.length * 0.05))
  yap(folk, line)
}
// Ace, Sprocket and Marlin bring out a plane, a car or a boat, see game/keepers.js. With a referee he picks it, for everybody in the valley.
let keeper = null
function fetches(folk) {
  keeper = folk
  if (company.boss && company.net.up) { company.net.raw(JSON.stringify({ t: 'ride', k: folk.keeper })); return }
  const { r, gone, no } = rides.brings(folk.keeper, 'me', Date.now() / 1000, [walker, ...rides.eyes])
  for (const one of [gone, r]) if (one) company.fleet.takes(one)
  company.keeper({ i: rides.list.indexOf(r), no, swap: gone })
}
company.keeper = ({ i, no, swap }) => {
  if (!keeper) return
  speaks(keeper, answer(keeper.keeper, { name: rides.list[i]?.name, no, swap }) + (no || swap ? '' : ' ' + spots.line(keeper)), performance.now())
  keeper = null
}
// Dogs talk in little yaps, each in a pitch of its own.
function yap({ name, at }, line) {
  const pitch = 0.8 + (name.length * 7 + name.charCodeAt(0)) % 10 * 0.06
  for (let i = 0; i < Math.min(9, line.length / 6); i++) setTimeout(() => playAt('yap', at[0], at[2], 0.8, pitch * (0.9 + Math.random() * 0.25)), i * 130 + Math.random() * 50)
}
// What happens on the obstacle course.
const PARTY = [[0.95, 0.41, 0.56], [1, 0.79, 0.23], [0.18, 0.69, 0.66], [0.54, 0.39, 0.82], [0.31, 0.62, 0.88]]
let result = 0
const party = (x, y, z, n) => { for (const c of PARTY) view.traces.spray(c, x, y + 0.4, z, n, 4.5, { size: 0.035, wide: 0.5, floor: y }) }
function race(t) {
  for (const [what, x, y, z, n] of course.events.splice(0)) {
    if (what === 'start') { play('call', { gain: 0.6, rate: 1.5 }); result = 0 }
    if (what === 'flag') { play('beep', { gain: 2 }); setTimeout(() => play('beep', { gain: 2, rate: 1.35 }), 130); party(...at(n), 5) }
    if (what === 'back') { play('whoosh'); view.traces.cloud('pale', x, y + 0.3, z, 8, { wide: 0.25, size: 0.2, rise: 0.7, life: 0.6 }) }
    if (what === 'finish') { play('cheer', { gain: 2 }); play('call', { gain: 0.6, rate: 1.5 }); party(x, y, z, 22); result = t + 9000 }
  }
}
const at = n => { const { at: [x, y, z] } = FLAGS[n]; return [x, y + 1, z] }
const lap = $('#lap')
// The door in the mountain: stone on stone, a plate that goes in, and one that comes back alone.
const HEART = {
  press: [['clack', 1.4, 0.7], ['beep', 1.6, 0.9]], miss: [['beep', 1.2, 0.5], ['clack', 0.8, 0.5]], open: [['beep', 2, 1.35], ['crash', 0.7, 0.35, 120], ['land', 1, 0.5, 1300]],
  close: [['crash', 0.45, 0.3], ['land', 1.2, 0.45, 1300]], snow: [['splash', 0.7, 0.45], ['land', 1, 0.6, 250]],
  // Something laid in a basin, five wrong things, and the gate behind the hall.
  lay: [['clack', 1.2, 0.8], ['beep', 1, 0.75]], wrong: [['crash', 0.4, 0.25], ['beep', 1.6, 0.4, 200], ['beep', 1.6, 0.33, 500]], gate: [['beep', 1.6, 0.8], ['beep', 1.6, 1, 180], ['beep', 2, 1.35, 360], ['crash', 0.8, 0.25, 600], ['land', 1.3, 0.4, 3200]]
}
// What happened to the rides, for eyes and ears.
const LOUD = { horn: ['horn', 0.4], crash: ['crash', 0.4], land: ['land', 0.5], splash: ['splash', 0.6], wreck: ['crash', 0.6], touch: ['land', 0.35], fresh: ['stow', 0.7], leaves: ['grass', 0.6], door: ['door', 0.5] }
const NOISES = { open: 'open', fold: 'flap', bounce: 'bounce', leap: 'whoosh', flop: 'land', grab: 'stow', hit: 'bounce' }
const SHAKES = { splash: 0.5, bounce: 0.35, flop: 0.6, hit: 0.9, thud: 1, open: 0.7, grab: 0.2 }
const feel = hard => { if (device.by === 'pad' && menu.set.shake) pad.shake(hard) }
// What Hide & Sniff has to show and to say.
const SHOUTS = { hide: 'Hide!', seek: 'Freeze!', show: 'Time!' }
function sniffing(t) {
  const { sniff } = company, says = text => tell('Hide & Sniff', text, t)
  for (const [what, a] of sniff.events.splice(0)) {
    if (what === 'joined') { says(sniff.phase === 'wait' ? 'Half of you turn into chairs, barrels and beans. The others sniff them out.' : 'You sniff along. Not every chair is a chair.'); play('yap', { gain: 1.1, rate: 1.2 }) }
    if (what === 'phase') {
      watch.outside = outside()
      if (!sniff.in) { if (a === 'wait' && sniff.invites) { says(`${sniff.name(sniff.now.all[0]?.[0])} is gathering dogs for a round.`); play('beep', { gain: 1.2, rate: 1.3 }) } continue }
      if (a === 'hide') { letGo(); hand.near = null; dancing = false; blink(); play('whoosh', { gain: 1.4 }); score.clear() }
      if (a === 'hide' && sniff.hides) { score.tell(SHOUTS.hide, true); says(`You are ${sniff.now.me ? sniff.named : 'a thing'} now. Find a place where nobody looks twice.`) }
      if (a === 'seek') { score.tell(sniff.hides ? SHOUTS.seek : 'Sniff!', true); play('beep', { gain: 2.2, rate: 1.4 }) }
      if (a === 'show') { score.tell(sniff.hidden ? SHOUTS.show : 'All found!', true); play('cheer', { gain: 1.2 }) }
    }
    if (what === 'sneeze') { playAt('sneeze', a.x, a.z, 1.2); view.traces.cloud('pale', a.x, a.y + 0.45, a.z, 3) }
    if (what === 'wrong' || what === 'found') { playAt('pop', a.x, a.z, 1.4, what === 'found' ? 0.7 : 1); view.traces.cloud('pale', a.x, a.y + 0.3, a.z, 9, { wide: 0.3, size: 0.15 }) }
    if (what !== 'phase' && a?.mine) play('sniff', { gain: 1.2 })
    if (what === 'wrong' && a.mine) says(`Only ${a.kind}. Your nose needs a moment.`)
    if (what === 'found' && sniff.in) {
      if (a.me) { watch.outside = outside(); blink(); play('yap', { gain: 1.4 }) }
      says(a.me ? a.by ? `${a.by} found you. Now sniff along!` : 'You ran too far. Now sniff along!' : a.by ? `${a.by} sniffed out ${a.who}: ${a.kind}!` : `${a.who} ran too far.`)
    }
  }
  blind.hidden = !sniff.blind; watch.small = sniff.hides
  if (sniff.blind) say(blind.children[1], Math.ceil(sniff.left))
}
// What Who Ate the Pie? has to show and to say.
function baking(t) {
  const { pie } = company, says = text => tell('Rusk', text, t)
  for (const [what, a, b] of pie.events.splice(0)) {
    if (what === 'joined') { if (pie.phase === 'wait') says('My pies vanish, and I name no names. Help me find out who it is!'); play('yap', { gain: 1.1, rate: 1.2 }) }
    if (what === 'phase') {
      if (!pie.in) { if (a === 'wait' && pie.invites) { says(`${pie.name(pie.now.all[0]?.[0])} wants to know who ate the pie. Come along!`); play('beep', { gain: 1.2, rate: 1.3 }) } continue }
      if (a === 'jobs' && b === 'wait') { score.tell(pie.guilty ? 'You are the thief!' : 'To work!', true); play('call', { gain: 0.5, rate: 1.5 }); says(pie.guilty ? 'Somebody is after my pies. Nobody suspects you. Yet.' : pie.now.file ? 'Somebody in the village eats my pies. Do your jobs and listen to what the others saw.' : 'Golden paws show where there is something to do. And keep an eye on my pies!') }
      if (a === 'talk') { letGo(); hand.near = null; dancing = false; blink(); play('call', { gain: 0.7, rate: 1.2 }); score.tell('Who was it?', true) }
      if (a === 'told') play(pie.now.told?.who ? 'creak' : 'beep', { gain: 1.3 })
      if (a === 'end') { const { won, why, who } = pie.now.over, good = won && (won === 'thief') === (who === pie.id && pie.now.kind === 'town'); play(good ? 'cheer' : 'creak', { gain: 1.2 }); if (won) score.tell(won !== 'town' ? 'The thief wins!' : why === 'named' ? 'Caught!' : why === 'ran' ? 'The thief ran away!' : 'The village wins!', true) }
    }
    if (what === 'busy') play(a === 'eat' ? 'bite' : 'stow', { gain: 0.9 })
    if (what === 'worked') { play('pop', { gain: 1.2, rate: 1.3 }); if (a) says('Somebody saw something!') }
    if (what === 'ate') play('bite', { gain: 1.3, rate: 0.9 })
    if (what === 'wrong') { const f = pie.folk(a); play('yap', { gain: 1.2, rate: 0.8 }); tell(f.name, 'Me? I was nowhere near that pie!', t) }
    if (what === 'crumb') { const [x, y, z] = b; if (a & 1) view.traces.cloud('dust', x, y + 0.25, z, 3, { wide: 0.3, size: 0.09, rise: 0.6 }); if (a & 2) view.traces.spray('sand', x, y + 0.45, z, 5, 0.7, { size: 0.014, floor: y }) }
  }
}
// What Gone Fishing has to show and to say.
const landed = $('#catch')
let wound = 0
function angling(t) {
  const { fishing } = company, { fight } = fishing
  for (const [what, at, mine, about] of fishing.events.splice(0)) {
    const noise = (name, gain, rate) => mine || !at ? play(name, { gain, rate }) : playAt(name, at[0], at[2], gain, rate), wet = (n, hard) => { if (at) view.traces.spray('water', at[0], at[1] + 0.03, at[2], n, hard, { size: 0.02, floor: at[1] - 0.05 }) }
    if (what === 'dry') { play('stow', { gain: 0.5 }); tell('No water there', 'Turn to the water. The longer you hold, the further it flies.', t) }
    if (what === 'cast') { noise('whoosh', 0.8, 1.5); setTimeout(() => { noise('pop', 0.6, 0.7); wet(6, 1.2) }, 550) }
    if (what === 'nibble') { noise('bubble', 0.8, 1.3); wet(3, 0.8) }
    if (what === 'bite') { noise('splash', 0.5, 1.5); if (mine) { play('beep', { gain: 1.6, rate: 1.5 }); feel(0.4) } wet(14, 2) }
    if (what === 'fight') { noise('splash', 0.6, 1.2); wet(12, 2.2) }
    if (what === 'pulls') { noise('splash', 0.35, 1.7); feel(0.3) }
    if (what === 'in' && mine) { play(about === 'snap' ? 'clack' : 'whoosh', { gain: 0.9, rate: about === 'snap' ? 1.6 : 1.8 }); const why = { early: ['Too early', 'It was only tasting. Wait until the float goes under.'], late: ['Too late', 'It ate the worm and left. Pull as soon as the float goes under.'], snap: ['Snap!', 'The line broke. Let go while the fish pulls.'], away: ['It got away', 'The line hung too loose. Reel in while the fish rests.'] }[about]; if (why) tell(...why, t) }
    if (what === 'catch') {
      noise('splash', 0.7, 1.1); wet(18, 2.6)
      if (!mine) { if (['rare', 'legend'].includes(FISH[about.n].rare)) tell(company.get(about.id)?.name ?? 'Somebody', `caught a ${FISH[about.n].name}, ${long(about.cm)}!`, t); continue }
      card(landed, about); landed.until = t + 6000; play('beep', { gain: 1.5, rate: 1.9 }); if (about.fresh || about.best) { play('cheer', { gain: 1.1 }); party(walker.x, walker.foot + 0.5, walker.z, 5) }
    }
  }
  landed.hidden = !(t < landed.until) || watch.dressing || !!sheet() || menu.open || fishing.busy
  if (fight && fishing.winds && t > wound) { play('tick', { gain: 0.8, rate: fight.pulls ? 0.7 : 1.2 }); wound = t + (fight.pulls ? 170 : 90) }
}
// What one hears of a quiz in the Town Howl. Nobody claps: that would be in the way of whoever speaks.
function asking() {
  for (const what of hall.quiz.events.splice(0)) {
    if (what === 'open') { play('yap', { gain: 1.1, rate: 1.2 }); if (seated() && document.pointerLockElement) document.exitPointerLock() }
    if (what === 'ready') play('beep', { gain: 1.2 })
    if (what === 'ask') play('beep', { gain: 1.4, rate: 1.3 })
    if (what === 'picked') play('pop', { gain: 1.1, rate: 1.2 })
    if (what === 'right') play('beep', { gain: 1.3, rate: 1.9 })
    if (what === 'wrong') play('creak')
    if (what === 'end') play('call', { gain: 0.4, rate: 1.5 })
  }
}
// What one hears of a Cup Night. Nobody claps here either.
const STAGE = [-46.45, 1.55, 103.4], BACK = Math.PI / 2
function evening(t) {
  // In the hall the panel says it, and the board.
  const { night } = company, shout = text => tell(night.now.title || 'Cup Night', text, t), away = (text, big) => { if (hall.inside) return; shout(text); if (big) score.tell(big, true) }
  for (const [what, now, was] of night.events.splice(0)) {
    if (what === 'pot') { shout(now); if (was) play('beep', { gain: 1.4 }); continue }
    const { me } = now, mine = now.by === night.id, { game } = night
    if (what === 'open' && !was.n && !mine && !me) { away(`${now.host || 'Somebody'} hosts a Cup Night: ${now.games.length === 1 ? 'one game' : `${now.games.length} games, one table`}. Come along!`); play('beep', { gain: 1.2, rate: 1.3 }) }
    if (what === 'joined' || what === 'open' && mine) { away(now.phase === 'open' ? 'You are in. Until it begins you can go where you like.' : 'You are in from the next game on.'); play('yap', { gain: 1.1, rate: 1.2 }) }
    if (what === 'leads') { shout('You lead this night now.'); play('beep', { gain: 1.2 }) }
    // Everybody has ten seconds, and the next map is laid out meanwhile.
    if (what === 'call' && me && game) { stages.want(game.kind, game.map); away(`${game.sort}: ${game.name}.${now.double && night.last ? ' The last game counts twice!' : ''}`, `Game ${now.n} of ${now.games.length}`); play('beep', { gain: 1.4, rate: 1.3 }) }
    if (what === 'play' && me) { if (watch.dressing) dressing(false); sheet()?.hide(); if (menu.open) pause(false) }
    if (what === 'table' && me && was.phase) play('call', { gain: 0.5, rate: 1.5 })
    if (what === 'end' && (me || hall.inside)) {
      const first = now.top.filter(([, , all, , at]) => all && at === 1)
      if (first.length) away(first.length > 1 ? 'A shared first place!' : first[0][0] === night.id ? 'You win the night!' : `${first[0][1]} wins the night!`)
      play('call', { gain: 0.7, rate: 1.2 }); if (hall.inside && first.length) party(...STAGE, 7)
    }
    if (!what && was.me && was.phase !== 'end') shout('The night was called off.')
    // The winners look at the others.
    if (what === 'up') walker.yaw = BACK
  }
}
function happenings() {
  for (const [what, x, z] of [...heart.events.splice(0), ...ages.events.splice(0)]) for (const [name, gain, rate, late = 0] of HEART[what]) setTimeout(() => playAt(name, x, z, gain, rate), late)
  for (const r of rides.list) for (const e of r.events.splice(0)) {
    company.bang(r, e)
    view.machines.event(view.traces, r, e)
    if (r === walker.ride?.car && ['crash', 'land', 'wreck', 'splash', 'touch'].includes(e[0])) feel(e[4])
    const [name, gain] = LOUD[e[0]] ?? []
    if (name) playAt(name, e[1], e[3], gain * Math.min(1, 0.4 + e[4] * 0.6))
  }
  if (rides.knocked) play('thud')
  for (const [what, hard] of walker.hits.splice(0)) {
    if (SHAKES[what]) feel(SHAKES[what] * (what === 'thud' ? Math.min(1, hard / 8) : hard))
    if (what === 'burrow') { play('whoosh', { gain: 1.5, rate: 0.6 }); setTimeout(() => play('yap', { gain: 1.2, rate: 1.3 }), 160); continue }
    if (what === 'out') { play('whoosh', { gain: 1.4, rate: 1.2 }); play('pop', { gain: 1, rate: 0.6 }); blink(); view.traces.spray([0.48, 0.35, 0.24], walker.x, walker.foot + 0.2, walker.z, 26, 4.5, { size: 0.05, wide: 0.4, floor: walker.foot }); continue }
    if (what === 'splash') play('splash', { gain: 0.5 + hard })
    else if (NOISES[what]) play(NOISES[what], { gain: 0.5 + hard * 0.5 })
    else play('thud', { gain: Math.min(1.6, 0.3 + hard * 0.12) })
  }
  for (const who of [walker, ...company.friends]) {
    const was = ouch.get(who) ?? who.oofs
    ouch.set(who, who.oofs)
    if (who.oofs !== was) cry(who)
  }
}
// It landed hard, or it has something to say about that driver.
const ouch = new WeakMap()
function cry({ x, z, oof }) {
  if (oof === KO.stars) playAt('crash', x, z, 0.8, 1.25)
  else if (oof === KO.splat) { playAt('land', x, z, 1.3, 0.7); playAt('wade', x, z, 1.9, 0.6) }
  for (let i = 0; i < (oof === KO.swear ? 7 : 1); i++) setTimeout(() => playAt('yap', x, z, 1.3, oof === KO.swear ? 0.75 + Math.random() * 0.5 : 0.55), 90 + i * 105)
}
let puff = 0
function smoke(dt) {
  if ((puff += dt) < 0.4) return
  puff = 0
  for (const [x, y, z, breath] of town.smokes) if (Math.hypot(x - walker.x, z - walker.z) < 60) view.traces.cloud(breath ? 'pale' : 'smoke', x, y, z, 1, breath ? { wide: breath, size: 0.3, rise: 0.45, life: 3 } : { wide: 0.1, size: 0.22, rise: 0.9, life: 3 })
}

// ---- What the player hears and reads ---------------------------------------
let cues = 0, flung = null, gripped = null, again = 0
const say = (el, text) => { if (el.textContent !== text) el.textContent = text }
// Item sounds come from where the item is; what each one sounds like is in kinds.js.
function noise(cue) {
  const thing = cue === CUE.equip || cue === CUE.swap ? hand.pack : flung
  if (!thing) return
  const { use, lands = 'thud' } = KINDS[thing.kind], { x, z } = thing.state === STOWED || thing.state === WORN ? walker : thing.at
  const sound = {
    [CUE.take]: 'pickup', [CUE.throw]: 'throw', [CUE.cast]: 'throw', [CUE.store]: 'stow', [CUE.thud]: lands,
    [CUE.bite]: use?.sound, [CUE.start]: use?.sound, [CUE.stop]: use?.ends, [CUE.caught]: 'wood', [CUE.loose]: 'grass', [CUE.climb]: 'creak',
    [CUE.equip]: 'stow', [CUE.swap]: 'pickup'
  }[cue]
  // The steps are soft; what drops in the grass, or a rope that catches, is louder than they are.
  if (sound) playAt(sound, x, z, { wood: 1.6, grass: 1.8 }[sound])
}
// What the first touch button does now: its word and the wish behind it.
function action() {
  const { held, near, charging, fits } = hand, line = held?.line?.out && held.line, spot = met()
  if (walker.ride && !arcade.away) return [walker.ride.car ? 'Get out' : goesIn() ? 'Go up' : 'Get up', 'interact']
  if (walker.climb && !line) return ['Let go', 'interact']
  if (company.sniff.hides) return ['Turn', 'interact']
  if (company.fishing.busy) return ['Take back', 'interact']
  if (company.sniff.near()) return ['Sniff', 'interact']
  if (company.pie.near) return [company.pie.near.word, 'interact']
  if (arcade.away) return spot ? [spot.word, 'interact'] : arcade.phase === 'wait' ? ['Start', 'interact'] : ['Restart', 'drop']
  if (course.fallen && !near && !charging) return ['To flag', 'interact']
  if (spot) return [spot.word, 'interact']
  if (goesIn()) return ['Go up', 'interact']
  if (near && !charging) return [near.worn ? 'Put on' : 'Pick up', 'interact']
  if (hall.inside && company.night.calls) return [company.night.word, 'paw']
  if (company.sniff.calls) return [company.sniff.in ? 'Start' : 'Play', 'paw']
  if (company.pie.calls) return [company.pie.word, 'paw']
  if (inviting() === company.night) return [company.night.word, 'paw']
  if (!held) return near ? ['Pick up', 'interact'] : [dancing ? 'Stop' : 'Dance', 'dance']
  if (line?.hang) return ['Pull up', 'interact']
  if (line?.to) return ['Take back', 'interact']
  if (line) return walker.climb ? ['Let go', 'interact'] : line.climbable(walker) ? ['Climb', 'interact'] : ['Drop', 'drop']
  return fits && !charging ? ['Put in', 'interact'] : ['Drop', 'drop']
}
const guarded = () => !arcade.night && action()[0] === 'Restart' && arcade.phase === 'play'
// Falling with a parachute still folded.
const opens = () => walker.chute && !arcade.away && (walker.dive ? walker.dive.kind === 1 : !walker.grounded && !walker.ride && !walker.climb && !walker.tumble && !walker.swimming && walker.lift > 2)
// Without touch buttons a key has to be named: only for what is in reach, and once in each kind of ride.
const KEYS = {
  car: [['gas', 'drive'], ['look', 'steer'], ['jump', 'brake'], ['horn', 'horn'], ['interact', 'jump out']],
  wheel: [['gas', 'drive'], ['move', 'steer'], ['jump', 'brake'], ['horn', 'horn'], ['interact', 'jump out']],
  boat: [['gas', 'sail'], ['look', 'steer'], ['jump', 'slow down'], ['horn', 'horn'], ['interact', 'jump off']],
  kart: [['gas', 'drive'], ['turn', 'steer'], ['jump', 'hold in a bend to drift, let go for a push'], ['view', 'view']],
  buggy: [['gas', 'drive'], ['turn', 'steer'], ['burst', 'boost'], ['jump', 'swing round']],
  sled: [['gas', 'push off, then lie low'], ['turn', 'steer'], ['jump', 'hold in a bend to slide, let go for a push'], ['view', 'view']],
  mail: [['move', 'fly'], ['jump', 'drop a parcel'], ['view', 'view']],
  plane: [['gas', 'power'], ['look', 'steer'], ['boost', 'boost'], ['interact', 'jump out']],
  sky: [['look', 'turn'], ['move', 'dive, slow down, drift']], pull: [['jump', 'open the parachute']], chute: [['look', 'turn'], ['move', 'faster, brake, drift']]
}
const shown = {}, NONE = [], E = word => [['interact', word]]
function guide(t) {
  if (device.by === 'touch' || !inside || menu.open || sheet() || watch.dressing) return NONE
  if (device.by === 'keys' && fine && canvas.requestPointerLock && !document.pointerLockElement && t > calmly && !seated()) return [['take', 'Click to look around']]
  const { near, charging, fits } = hand, { ride } = walker, spot = met()
  if (walker.slip) return NONE
  if (ride?.car && !ride.seat && !ride.way && !(arcade.away && (arcade.phase !== 'play' && arcade.phase !== 'count' || t > (shown.kart ??= t + 11000)))) { const { family } = ride.car; return t < (shown[ride.car.mail ? 'mail' : family] ??= t + 6000) ? device.by === 'pad' && family !== 'plane' && family !== 'kart' ? family === 'car' ? KEYS.wheel : KEYS.boat.with(1, KEYS.wheel[1]) : KEYS[ride.car.mail ? 'mail' : ride.car.sled ? 'sled' : ride.car.tank !== undefined ? 'buggy' : family] : NONE }
  if (walker.dive) { const what = walker.dive.kind === 2 ? 'chute' : walker.chute ? 'pull' : 'sky'; return what === 'pull' || t < (shown[what] ??= t + 5000) ? KEYS[what] : NONE }
  if (arcade.away && !spot && !walker.climb) {
    if (arcade.phase === 'wait') return [['interact', arcade.mates().length ? 'start now' : 'start alone'], ['menu', 'leave']]
    if (arcade.night && arcade.phase === 'done') return [['menu', 'leave this game']]
    if (arcade.phase === 'done') return games.open ? NONE : [['drop', 'once more'], ['menu', 'leave']]
    if (arcade.game.inside) return t < (shown.fight ??= t + 14000) ? [...arcade.game === dodgeball ? [['shoot', dodgeball.me.ball ? 'hold to throw' : 'catch a throw']] : [['shoot', 'shoot'], ['load', 'reload']], ['sprint', 'run'], ['menu', 'leave']] : NONE
    if (arcade.game.match) return t < (shown.fetch ??= t + 14000) ? [['shoot', 'hold, let go to kick'], ['sprint', 'run'], ['jump', 'jump'], ['menu', 'leave']] : NONE
    return t < (shown['game' + arcade.together] ??= t + 12000) ? [...arcade.together ? [] : [['drop', 'start again']], ['menu', 'maps, leave']] : NONE
  }
  if (pawed()) return [...hall.quiz.asks ? [['answer', 'answer']] : [], ...goesIn() ? E('go up to the stage') : [], ...hall.does ? [['paw', hall.does]] : [], ...hall.speaks ? [['voice', company.mic.on ? 'microphone off' : 'microphone on']] : [], ...goesIn() ? [] : hall.chair ? E(hall.panel ? 'leave the stage' : 'get up') : spot ? E(spot.help.toLowerCase()) : []]
  if (ride || walker.tumble || walker.climb || charging) return NONE
  if (company.sniff.hides || company.sniff.near() || !spot && !near && company.sniff.calls) return company.sniff.does
  if (company.pie.near || !spot && !near && company.pie.calls) return company.pie.does
  if (company.pie.busy || company.pie.in && company.pie.phase === 'talk') return NONE
  if (!spot && !near && inviting() === company.night) return company.night.does
  if (company.fishing.busy || company.fishing.draws || company.fishing.may && !spot && !near) return company.fishing.does
  return course.fallen && !near ? E('back to the flag') : spot ? E(spot.help.toLowerCase()) : near ? E(near.worn ? 'put on' : 'pick up') : fits === 1 ? E('put in') : hand.held?.line?.to ? [['use', 'pull'], ...E('take the rope back')] : hand.held?.line?.hang ? E('pull the rope up') : hand.held?.line?.climbable(walker) ? E('climb') : hand.edge ? [['use', 'let the rope down']] : NONE
}
function words(t) {
  const { held, near, cue, charging, charge } = hand
  if (held) flung = held
  const use = held && KINDS[held.kind].use, rope = held?.line
  if (hand.cues !== cues) {
    // A throw at the feet lands within one frame and hides its own cue.
    if (gripped && !held && cue === CUE.thud) noise(CUE.throw)
    cues = hand.cues
    noise(cue)
    again = t + 850
  }
  gripped = held
  // What works while the key is down keeps sounding.
  if (held?.on && use.does === 'hold' && t > again) { noise(CUE.start); again = t + 850 }
  const car = walker.ride?.car
  line(help, guide(t))
  // How much breath is left, shown while it matters.
  const gasping = walker.under > 0.5 || walker.air < 0.98
  say(lap, arcade.phase === 'wait' ? waits() : arcade.night && arcade.phase === 'done' ? `${arcade.game.line(clock(arcade.result?.time ?? arcade.game.time), place())} · ${company.night.line()}` : arcade.game?.match ? '' : arcade.away ? arcade.game.line(clock(arcade.result?.time ?? arcade.game.time), place()) : course.running ? clock(course.time) : t < result ? `${clock(course.last)} · ${course.record ? 'Your best' : 'Best ' + clock(course.best)}` : company.sniff.line() || company.pie.line() || company.fishing.line() || (hall.inside ? '' : company.night.line()))
  hud.hidden = !help.firstChild && !charging && !gasping && !lap.textContent || watch.dressing
  const { fishing } = company, busy = company.pie.busy || fishing.shares
  chat.hidden = t > spoken || watch.dressing
  gauge.style.transform = 'scaleX(' + (charging ? charge : fishing.shares ? fishing.share : busy ? company.pie.share : walker.air) + ')'
  gauge.parentNode.hidden = !charging && !gasping && !busy
  gauge.className = charging || busy ? charge >= 1 && !busy || fishing.tense ? 'full' : '' : walker.air < 0.25 ? 'full' : 'air'
  pack()
  act.hidden = !!walker.tumble || !!walker.dive || !!walker.slip || !held && !near && !met() && !(walker.ride && !arcade.away) && !walker.climb && !goesIn() && !stage() && !course.fallen && !company.sniff.hides && !company.sniff.near() && !inviting() && !company.pie.near && !fishing.busy && !(arcade.away && !arcade.night && (arcade.phase === 'wait' || arcade.phase === 'done' || !arcade.together && arcade.phase === 'play' && !arcade.game.match && !arcade.game.inside))
  const fight = arcade.game?.inside && arcade.phase !== 'done' && arcade.game, kicks = !!arcade.game?.match && !car && arcade.phase !== 'done', tank = car?.tank !== undefined
  toss.hidden = arcade.away ? !fight?.reload : !held || fishing.holds || !!rope?.out || !!car
  const horn = walker.ride?.seat === 0 && car && car.family !== 'plane'
  document.body.classList.toggle('riding', !!car)
  document.body.classList.toggle('steering', walker.ride?.seat === 0)
  document.body.classList.toggle('karting', car?.family === 'kart')
  document.body.classList.toggle('bursting', tank)
  document.body.classList.toggle('wheeling', stick.wheel)
  document.body.classList.toggle('leaving', !!car && !arcade.away || guarded())
  jumpButton.hidden = !!car && car.family !== 'kart'
  const drives = !!car && walker.ride.seat === 0
  gasPedal.hidden = !drives || car.family === 'kart'; brakePedal.hidden = !drives || !!car.mail
  if (!drives) pedals.off()
  const thumbs = car?.mail ? 'mail' : car?.family
  if (drives && device.by === 'touch' && !shown['thumbs' + thumbs]) { shown['thumbs' + thumbs] = true; line(aside, THUMBS[thumbs] ?? THUMBS.car); aside.style.opacity = 1; clearTimeout(hinted); hinted = setTimeout(() => { aside.style.opacity = 0 }, 5000) }
  if (gasPedal.stays !== (drives && stick.locked)) { gasPedal.stays = drives && stick.locked; gasPedal.setAttribute('aria-pressed', gasPedal.stays) }
  boost.hidden = car?.family !== 'plane' && !tank || walker.ride.seat !== 0
  useButton.hidden = arcade.away ? (!horn || tank || car.mail) && !fight && !kicks : horn ? false : !use || !!car || !!walker.climb || !!rope && (rope.hang || !rope.out && !hand.edge)
  if (device.by !== 'touch') return
  // In the air the same button does what comes next.
  const [does, drawn] = tank ? ['Swing round', 'slide'] : car?.mail ? ['Drop a parcel', 'parcel'] : car?.family === 'kart' ? ['Drift', 'slide'] : opens() ? ['Open the parachute', 'chute'] : !walker.grounded && walker.fresh && !walker.swimming && !walker.climb && !walker.ride && walker.lift > 0.35 ? ['Dive', 'dive'] : ['Jump', 'jump']
  paint(jumpButton, does, drawn)
  if (lowButton.stays !== low.stays) { lowButton.stays = low.stays; lowButton.setAttribute('aria-pressed', low.stays) }
  const [word] = action(), [badge, what] = word === 'Drop' ? ['drop', held] : ['Pick up', 'Put on'].includes(word) ? ['take', hand.near] : []
  paint(act, word, DRAWS[word], what, badge)
  jumpButton.classList.toggle('waits', !!car?.mail && !car.drops)
  if (tank || car?.mail) { jumpButton.style.setProperty('--full', 0); jumpButton.dataset.level = 0 }
  else if (car?.family === 'kart') {
    // The ring round the button fills like the sparks at the wheels, and takes their colour.
    const level = SLIDES.filter(s => car.charge > s).length, from = level ? SLIDES[level - 1] : 0, full = level === SLIDES.length ? 1 : (car.charge - from) / (SLIDES[level] - from)
    jumpButton.style.setProperty('--full', car.slide ? Math.round(full * 20) / 20 : 0); jumpButton.dataset.level = car.slide ? level : 0
  }
  if (fight) { useButton.classList.toggle('waits', fight === dodgeball && !fight.me.ball && !fight.danger); if (fight.reload) { paint(useButton, 'Shoot', 'splat'); paint(toss, 'Reload', 'load') } else paint(useButton, fight.me.ball ? 'Throw' : 'Catch', fight.me.ball ? 'ball' : 'take'); return }
  if (kicks) { paint(useButton, 'Kick', 'ball'); return }
  if (held) paint(toss, 'Throw', '', held, 'throw')
  if (horn) paint(useButton, 'Horn', 'horn')
  else if (use) { const now = fishing.holds ? fishing.word : hand.edge ? 'Let down' : held.on && use.stop || use.word; paint(useButton, now, now === 'Talk' ? 'radio' : DRAWS[now]) }
}
// A drawing on a button, or the picture of the thing it is about with a badge. The word is for screen readers.
function paint(button, word, name, item, badge) {
  const now = item ? badge + item.kind + ':' + (item.bites ?? 0) + ':' + item.hue : name
  if (button.shows !== now) { button.shows = now; button.innerHTML = item ? thing(view.icons.of(item), badge) : glyph(name) }
  if (button.says !== word) { button.says = word; button.setAttribute('aria-label', word) }
}
gasPedal.innerHTML = glyph('gas') + stick.el.querySelector('svg').outerHTML.replace('<svg', '<svg class="hold"'); brakePedal.innerHTML = glyph('brake')
paint(lowButton, 'Crouch', 'low'); paint(boost, 'Boost', 'boost')
// The sound code reads the walker from numbered places, as the first Sunvale laid them out.
const FLOORS = { road: 'rock', paving: 'rock', snow: 'snow', sand: 'dirt', earth: 'dirt' }
function surface(who) {
  if (who.immersion > 0.06) return who.swimming ? who.under > 0.5 ? 'bubble' : 'stroke' : who === walker ? null : 'wade'
  // The dry floor of a city under the sea.
  if (who.foot < -5) return 'rock'
  if (aloft(who.foot)) return 'wood'
  // Tiles and tar outside, boards indoors.
  if (who.support > -50) return walls.blocks.near(who.x, who.z).length ? who.foot > 3.6 ? 'rock' : 'wood' : null
  if (field(who.x, who.z) >= 0) return 'dirt'
  return Math.abs(who.z) < 54 && Math.abs(who.x) < 57 ? null : FLOORS[terra(who.x, who.z, who.foot)] ?? null
}
const state = new Float32Array(68)
function listen(dt) {
  state[16] = walker.x; state[17] = walker.z; state[18] = walker.yaw; state[52] = walker.sprint
  state[54] = walker.foot; state[55] = walker.rise; state[56] = walker.grounded ? 1 : 0
  state[61] = walker.borne[0]; state[62] = walker.borne[1]
  state[57] = walker.immersion; state[59] = walker.crouching ? 1 : 0
  // Whoever is seen walking is heard: the paws' own steps, or those of the dog from outside.
  const { body } = view.me
  state[60] = watch.shown ? 2 * (body.steps + body.phase) + 0.5 : paws.stride
  sink(walker.under); vault(cave(walker.x, walker.z) > 0 && below(walker.x, walker.z, walker.foot) && ground(walker.x, walker.z) > walker.foot + 3 ? 1 : 0, dt)
  hear(state, () => records, dt, surface(walker), walker.grounded && walker.support < -50 && brushed(walker.x, walker.z))
}

// ---- One frame ---------------------------------------------------------------
const times = [], down = (...any) => any.some(k => keys.has(k) || pad.does.has(k)) ? 1 : 0
let calmly = 0, flies = false
// What the controller asks for, in the same words as keys and touch buttons. On foot the
// triggers use and throw; in a ride they are brake and gas.
pad.does = new Set()
const CROSS = ['up', 'right', 'down', 'left']
function controller(dt, t) {
  pad.read(dt)
  const { hit, held, freed, does } = pad, { ride } = walker, car = ride?.car
  does.clear()
  if (!pad.one) { pad.dash = false; return }
  if (pad.busy) { device.use('pad', pad.family); if (hit.size) { wake(); begun() } }
  if (!inside) {
    if (pad.step) stepTo([menu.open ? $('#menu') : $('#name')], pad.step)
    if (hit.has('a') && !pressed() || hit.has('menu') && !menu.open) first.play.click()
    if (hit.has('b')) menu.open ? front('') : first.asks(false)
    return
  }
  if (hit.has('menu')) { if (sheet()) sheet().hide(); else if (watch.dressing) dressing(false); else pause(!menu.open); return }
  if (sheet()) { if (pad.step) stepTo([sheet().root], pad.step); if (hit.has('a')) pressed(); if (hit.has('b')) sheet().hide(); return }
  if (menu.open || watch.dressing) {
    const tabs = [...(menu.open ? menu : closet).tabs.children], k = hit.has('rb') - hit.has('lb')
    if (k && !closet.shop?.id && !(menu.open && menu.tabs.hidden)) { const at = tabs.findIndex(b => b.getAttribute('aria-selected') === 'true'); const next = tabs[(at + k + tabs.length) % tabs.length]; next.click(); next.focus() }
    if (pad.step) stepTo(menu.open ? [$('#menu')] : [$('#closet'), $('#moves')], pad.step)
    if (hit.has('a')) pressed()
    if (watch.dressing && pad.aside) { watch.goal = null; watch.turn += pad.aside * dt * 2.6 }
    if (hit.has('b') && !menu.steps()) menu.open ? pause(false) : closet.shop?.id ? closet.shop.back() : dressing(false)
    return
  }
  const k = menu.set.pad
  dx += pad.turn * k; dy += pad.nod * k * (menu.set.flip ? -1 : 1)
  if (hit.has('a')) walker.jump = true
  if (held.has('a')) does.add('up')
  if (hit.has('x')) press.interact = true
  if (hit.has('view') || hit.has('rs')) turnView()
  // While a question is open the cross answers it, clockwise from above.
  const picked = CROSS.findIndex(b => hit.has(b))
  if (picked >= 0 && hall.quiz.picks(picked)) for (const b of CROSS) hit.delete(b)
  if (hit.has('up')) speak(!company.mic.on)
  if (Math.abs(pad.ahead) > 0.5) stick.lock(false)
  if (car) {
    pad.dash = false
    if (hit.has('y')) press.use = true
    if (held.has('rb') || held.has('ls')) does.add(car.family === 'kart' && car.tank === undefined ? 'up' : 'run')
    return
  }
  if (held.has('b')) does.add('low')
  // Pressed once, the left stick runs until it is let go.
  if (hit.has('ls')) pad.dash = !pad.dash
  if (Math.hypot(pad.side, pad.ahead) < 0.4) pad.dash = false
  if (pad.dash) does.add('run')
  if (hit.has('rt')) press.down = true
  if (held.has('rt')) does.add('fire')
  if (freed.has('rt')) press.up = true
  if (hit.has('lt')) press.use = true
  if (held.has('lt')) does.add('use')
  if (hit.has('y')) press[pawed() || inviting() ? 'paw' : 'dance'] = true
  if (hit.has('down')) press.drop = true
  if (hit.has('left')) press.unpack = true
  if (hit.has('rb') || hit.has('lb')) press.turn = hit.has('rb') ? 1 : -1
}
let last = 0, drawn = 0, tumbled = false, learned = notes, taught = 0, entered = 0
function frame(t) {
  // The next one first: trouble in one frame must not stop the valley.
  requestAnimationFrame(frame)
  if (!(page.wide > 0 && page.high > 0)) { last = 0; return }
  drawn++
  if (!inside) entered = t
  const dt = last ? (t - last) / 1000 : 0
  if (speed) speed.before()
  last = t
  const aspect = page.wide / page.high
  watch.aspect = aspect
  watch.share = Closet.share(page.wide); watch.sees(closet.sight, dt)
  const own = walker.ride?.car
  controller(dt, t)
  if (document.pointerLockElement || !playing()) calmly = t + 1500
  // Braking, crouching and falling over end what was locked.
  if (stick.locked && (walker.tumble || walker.climb || walker.ride && !own || down('KeyC', 'low') || own && !own.flying && own.family !== 'kart' && walker.up || own && down('back'))) stick.lock(false)
  walker.sprint = down('ShiftLeft', 'ShiftRight', 'dash', 'run') || !own && stick.runs ? 1 : 0
  const slid = low.slid; low.slid = walker.sliding
  walker.crouch = low.read(down('KeyC', 'low') > 0, walker.jump || walker.sprint > 0 || walker.swimming || !!walker.ride || !!walker.tumble || !!walker.dive || slid && !walker.sliding, dt)
  walker.up = down('Space', 'up') > 0
  // A thumb gets a little help: the view turns slower on whom one could hit.
  if (arcade.game?.aimed && device.by !== 'keys') { dx *= 0.6; dy *= 0.6 }
  if (arcade.game?.inside && device.by !== 'keys' && arcade.phase === 'play' && playing()) { const [a, b] = arcade.game.nudge(dt, dx, dy); dx += a; dy += b }
  // Through binoculars the same turn of the hand moves the view less.
  dx /= paws.zoom; dy /= paws.zoom
  const rode = !!walker.ride?.car
  stick.drives = !!own; stick.wheel = !!own && own.family !== 'plane' && !own.mail
  let { x, y } = stick.read(!!own)
  const tips = stick.held ? y : 0
  if (own) y = stick.locked ? 1 : 0
  // One thumb is enough for a kart: it drives by itself, and the brake is there when it is needed.
  // The other thumb drifts; what it does besides must not turn the view, or the kart would follow.
  const gas = down('gas') > 0, back = down('back') > 0, kart = own?.family === 'kart'
  if (own?.mail && device.by === 'touch') { dx = dy = 0; y = tips }
  else if (kart && device.by === 'touch') { dx = dy = 0; y = back ? -1 : arcade.phase === 'count' || own.tank !== undefined && !stick.held ? 0 : 1 }
  else if (own) {
    // Both pedals at once are the handbrake: its tail comes round.
    if (gas || back) y = gas && back ? 0 : gas ? 1 : -1
    if (own.family === 'plane' && device.by === 'touch') {
      // The left thumb flies: up climbs, down dives, and let go it levels out. A look with the other thumb leads as well, until then.
      const tilt = to => { walker.pitch += (to - walker.pitch) * (1 - Math.exp(-dt * 3.2)) }
      if (dx || dy) flies = false
      if (stick.held) { flies = true; tilt(tips * 0.8 + 0.02) } else if (flies) tilt(0.02)
    }
  }
  let side = x + down('KeyD', 'ArrowRight') - down('KeyA', 'ArrowLeft') + (playing() ? pad.side : 0), ahead = y + down('KeyW', 'ArrowUp') - down('KeyS', 'ArrowDown') + (playing() ? pad.ahead + (own ? pad.rt - pad.lt : 0) : 0)
  if (walker.ride?.chair && walker.ride.since > 0.5 && (walker.jump || Math.hypot(side, ahead) > 0.5)) spots.rise(walker)
  if (Math.hypot(side, ahead) > 0.3 || walker.jump || walker.ride) dancing = false
  walker.now = arcade.away && !arcade.judged ? 0 : company.now(); company.before(dt); pair.before(arcade.away ? [] : company.friends)
  if (company.ropes && !arcade.away) { company.ropes.ends(company.friends); [side, ahead] = company.ropes.leads(walker, side, ahead) }
  if (!arcade.away) thicket.update(walker.x, walker.z)
  spots.update(walker, dt)
  rides.update(dt, walker, { gas: Math.max(-1, Math.min(1, ahead)), steer: Math.max(-1, Math.min(1, side)), brake: walker.up && !own?.flying || gas && back ? 1 : 0, free: device.by !== 'keys', boost: walker.sprint || own?.tank !== undefined && playing() && down('fire') > 0 ? 1 : 0, turned: Math.abs(dx) + Math.abs(dy) > 0 })
  if (own) walker.jump = false
  if (rode && !walker.ride) watch.outside = outside()
  if (!arcade.away) { heart.update(dt, walker, company.friends, rides.list); ages.update(dt, items, [walker, ...company.friends]) }
  course.update(company.now(), walker, dt)
  playGames(t, dt)
  if (arcade.frozen) walker.jump = false
  const flown = arcade.game === mailing ? mailing : racing
  walker.update(dt, arcade.frozen ? 0 : side, arcade.frozen ? 0 : ahead, dx, dy)
  // Falling, down or over, is seen from outside.
  if (walker.tumble || walker.dive) watch.outside = tumbled = true
  else if (tumbled) { tumbled = false; watch.outside = outside() }
  company.settle(course.floats, dt, parkour.stage?.way.floats)
  if (round.update(company.friends)) view.valley.uniforms.roll.value.set(...round.roll)
  dx = dy = 0
  if (walker.ride?.seat === 0 && walker.ride.car && walker.ride.car.family !== 'plane') { if (press.use) walker.ride.car.happen('horn'); press.use = false } else press.using = down(...USE) > 0
  if (walker.tumble || walker.dive || walker.slip) press = { up: press.up, calm: press.calm }
  else if (!watch.dressing) { company.fishing.aside = watch.outside ? 0.1 : -0.04; company.fishing.takes(press, down(...USE) > 0 || down('fire') > 0, dt); meet(t) }
  // Things stay where they are while one plays.
  if (arcade.away || company.sniff.hides) press = { up: press.up, calm: press.calm }
  hand.update(walker, aspect, dt, press)
  press = {}
  const box = nav.getBoundingClientRect(), shown = box.width > 0
  // What is in the paws there belongs to the game.
  const grip = arcade.game?.hand ?? hand
  paws.items = arcade.game?.hand ? grip.items : items
  paws.update(walker, grip, aspect, dt, { calm: calm.matches, edge: shown ? page.left(box) / page.wide * 2 - 1 : 1 })
  flown.lowly(walker, company.friends, () => {
    listen(dt)
    watch.update(walker, dt, paws.zoom > 1.01)
    watch.jolt(walker, paws, dt, calm.matches)
  })
  studio?.update(watch, dt, calm.matches); title.update(watch, dt, calm.matches)
  neighbours.update(watch, t / 1000); planned.update(watch, t / 1000, !!studio?.open)
  company.mic.hear(); hall.update()
  // In the hall a mouth moves only when the others hear it.
  if (hall.inside && !hall.speaks) company.mic.loud = 0
  acting.talk = company.mic.loud
  const doing = company.after(dt, { ...acting.read(walker, grip, dt), dance: dancing ? 1 : 0, calm: calm.matches, touch: heart.touch })
  bands(town.songs, walker); engines(rides, walker, dt, arcade.game?.karts?.(), arcade.away && arcade.game.snow !== undefined ? arcade.game.kart.s - arcade.game.snow : null); howl(walker, walker.now)
  happenings(); sniffing(t); baking(t); asking(); evening(t); angling(t); race(t)
  if (!arcade.away) smoke(dt)
  flown.lowly(walker, company.friends, () => {
    view.draw(walker, paws, t / 1000, dt, watch, { ...doing, ...!inside && { wave: 1 }, ...watch.dressing && { nod: 0, ...closet.doing, ...hall.raised && { wave: 1 }, gaze } }, arcade.game)
    if (inside) { lobby.people(company.friends, company.net); talk.draw(); plan.update(); cases.draw(view.camera, watch.dressing || arcade.away); lobby.above(arcade.game?.racers?.length ? [...company.friends, ...arcade.game.racers] : company.friends, view.camera, walls, dt, watch.dressing) }
  })
  words(t)
  // Too much for this device, or too little: the next visit starts as this one teaches.
  if (could && inside && t > taught) {
    taught = t + 5000
    const more = learn(learned, { could, grade, pace: view.pace, t: t - entered, now: Date.now() })
    if (more) { learned = more; try { localStorage.setItem('sunvale-learned', JSON.stringify(more)) } catch { /* private windows may refuse */ } }
  }
  if (speed) speed.after(dt)
  if (times.length >= 600) times.shift()
  times.push(dt * 1000)
}
await view.prepare(share => loading(0.7 + 0.25 * share, 'Mixing the colours'))
await loading(0.96, 'Opening the doors')
requestAnimationFrame(frame)

// For checks from the browser console: look at numbers, or stand somewhere else.
window.sunvale = {
  walker, heart, ages, course, parkour, racing, sliding, paintball, dodgeball, fetch, mailing, arcade, games, land, account, neighbours, stages, hand, items, spots, stick, pad, low, menu, device, paws, view, rides, times, grade, watch, closet, book, company, lobby, enter,
  stand(x, z, yaw = 0, pitch = 0, foot) { Object.assign(walker, { x, z, yaw, pitch, foot: ground(x, z, foot), rise: 0 }) },
  report() {
    const { render, memory, programs } = view.renderer.info, s = [...times].slice(5).sort((a, b) => a - b)
    return { calls: render.calls, triangles: render.triangles, programs: programs.length, geometries: memory.geometries, textures: memory.textures, size: [view.width, view.height], median: s[s.length >> 1], slow: s[Math.floor(s.length * 0.95)] }
  }
}
if (!spent) document.body.classList.remove('failed')
first.stands({ enters: enter, goes: front })
// The first pictures are drawn behind the card, until they come smoothly.
arrive(() => drawn)
