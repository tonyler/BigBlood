# Playing together: how it works and where it ends

**In the live game a server is the referee** (owner decision, 30 December 2026). A page can only ask;
what is true is worked out on the server and told to everybody. All that players tell each other goes
through it too. Only sound goes from browser to browser, and only between dogs that stand close together.
When the referee cannot be reached one plays on alone, and the page tries again by itself.

## The referee (`v3/server/`)

A page sends what its player presses, sixty small wishes a second in twenty messages
(`src/game/steps.js`). The server moves the dog with the game's own code (`Walker.beat`), tells
everybody where it is, and puts a page right that ends up more than 5 cm elsewhere. The page moves its
own dog at once and does the last steps again after a correction.

| What | Who decides | Where |
| --- | --- | --- |
| Walking, jumping, climbing, swimming, falling, how fast time goes | the referee, tick by tick | `judge.js` |
| Things: who has one, how far a paw reaches, how hard it is thrown, where it lands | the referee; the thrower's page may differ by half a metre where it lands | `judge.js` |
| Vehicles, boats and planes: the way they go, who sits where, who is run over | the referee, tick by tick | `drivers.js` |
| Kart races: start, laps, time, place, the dogs of the village | the referee, tick by tick | `races.js` |
| Paintball and dodgeball: every ball, hit, refill and point, the clock, the dogs of the village | the referee, tick by tick | `fights.js` |
| Parkour: start, flags and time | the referee, tick by tick | `games.js` |
| Ropes, chairs, doors in the mountain | the referee | `ropes.js`, `seats.js`, `judge.js` |
| Who may hear whom | the referee; the sound itself never goes through it | `voices.js` |
| Looks, names, how a dog holds its paws and head, dust and sounds | the page; it changes nothing that counts, and only known looks are passed on | |

| Other files | What they do |
| --- | --- |
| `server/world.js` | the valley without a picture: built once for all valleys |
| `server/serve.js` | the wire (WebSocket): `node server/serve.js`, on this computer only unless `HOST` and `PAGES` say otherwise; limits for size, number and origin of messages |
| `server/copy.js` | the test copy: the built game and a referee on one port, on this computer only; `?lag=150&shake=40` imitates a slow, uneven line |
| `server/update.sh` | puts this version on the server; the version before comes back when the new one does not answer |
| `server/nginx.conf` | the way from the internet, for the web server in front of it |
| `src/wire.js`, `src/referee.js` | the page's side of the wire, and where the referee is |
| `tests/judge`, `games`, `races`, `fights`, `drive`, `ropes`, `voices` | honest players on good and bad lines, and the cheats |
| `tests/wire`, `serve` | whole pages and a referee together, on slow and broken lines |
| `check/together.mjs` | two real Chrome pages and a referee; cheats from the browser's console |

**Page and referee must be the very same version** (`SPEAKS`, `STAMP`): a page that is older reads that it
should reload. So every change of the game goes to the server as well: `npm run build`, commit,
`server/update.sh`, push.

**Rules for changes:** what moves a dog, a ride or a ball happens inside the shared ticks, with nothing
from `Math.random`, the clock or the picture. Otherwise both sides end up in different places and the
tests say so. Whatever is new and counts is decided at the referee first.

## What was measured (30 December 2026)

- **Honest players are left alone.** Bots that play honestly, 25 seconds at 80 ms: no corrections in paintball
  and dodgeball. In two real Chrome pages at 80 ms the page and the referee are 0.000 m apart after walking,
  in the parkour and in a truck.
- **Cheats from the console do nothing:** jumping 200 m, shooting up, a truck that jumps 300 m, laps, balls,
  points. The page is put right.
- **Cost on the shared server** (busy with other work at that time): ten players at once, of whom eight each play
  paintball with dogs of the village in a round of their own, take 32 % of one core while the bots kept only a
  third of the pace; reckoned up to the full pace no more than 87 %. The memory was 390 MB.
- So the server has limits (`LIMITS` in `serve.js`): **24 players in all valleys, 8 fights at once, 12 lines from
  one address**, and when it is at work for more than three quarters of its time it takes nobody new and begins
  no more rounds. Who plays already, or comes back, goes first.

**Not tested:** real phones, players in different homes and countries, more than ten at once.

## Where it ends

1. **Helpers that press the right keys.** A program that aims or steers better than a person sends only what
   a person could send. The referee cannot tell. The page also has to know where the others are, so a changed
   page can show them behind walls.
2. **No accounts.** Names are free, one person can be several players, and somebody who was sent away can
   come back.
3. **Nothing is recorded.** A quarrel about a result cannot be looked up later, and best times stay only in
   the browser of each player.
4. **The code is public, and so are the answers in it**, such as where the treasure lies.
5. **One server, shared with other projects.** When it is overloaded, attacked with masses of traffic or
   restarted, everybody plays alone until it is back. A restart ends the rounds that are being played.
6. **Ten players in a valley, 24 on the whole server.** The eleventh is sent on to the next valley; the 25th plays
   alone until there is room. More needs a server of its own.
7. **A line that dies is noticed after 12 to 25 seconds.** The place and what one carries are kept for a minute more.
8. **Voices need a direct way between two browsers.** Strict networks do not allow one without a relay
   (TURN), and none is set up. Two who hear each other can learn each other's internet address. Muting is
   done on one's own side.
9. **Nobody from outside has tried to break it yet.** Before money hangs on a result: accounts, recordings,
   a server of its own and a paid attack by strangers.

## Without the referee: what was tested (29 December 2026)

A page that comes from anywhere but the live address still works without a server (`src/net.js`): players
then talk directly, browser to browser (WebRTC, through the library Trystero).

**Whole clients on played wires** (`v3/tests/company.test.js`, runs with `npm test`): 2, 5 and 10
clients with the game's own code for friends, things, rides, scores and voice, on wires that are up
to 0.4 s late, uneven, and break and mend. At the end all must agree.

| Checked | How it behaves |
| --- | --- |
| Who has a thing | Always one. Two who grab at once: the smaller id gets it, for all the same |
| A wire breaks while something is in the hand or in the backpack | It is kept, and the others see it again when the wire is back |
| Somebody leaves | What they carried falls where they stood; the last place of things is told once more to all |
| Rides | The driver works out the movement. When the driver is lost the ride stands and is free. Two drivers after a break: one keeps the wheel, the same for all |
| Mini games | One common round and one list of results; who drops out is not waited for; who comes back gets the best times |
| Voice | Only after the button and the browser's question; only to friends in the same valley; off sends silence; ends when somebody leaves |

**Real connections** (the real net code in 2, 5 and 10 Chrome pages, over the real public relays, all
on one computer, without the 3D world):

| Players | All connected after | Connection gone without a goodbye, noticed after | Back again after | A message takes (middle) |
| --- | --- | --- | --- | --- |
| 2 | 9.8 s | 12.8 s | 7.8 s | not measured |
| 5 | 15.2 s | 12.6 s | 5.3 s | 6 ms |
| 10 | 34.9 s | 12.9 s | 6.0 s | 11 ms |

One computer means no real distance: at home add the way through the internet.

What each walking player sends (counted, without voice): 24 kbit/s with 2 players, 95 with 5,
214 with 10. Voice comes on top, once for every friend.

**Phones** (two Chrome pages made to behave like the phone named, over the real relays; no real phones):

| Case | Before | Now (`src/older.js`, `src/net.js`) |
| --- | --- | --- |
| An older iPhone (before iOS 17.4) or Chrome before 119 with a newer phone | never meet, the older one plays alone | meet after 7 to 8 s |
| Two networks that let no direct way through | never meet, both read "You are the first one here" | still never meet, but both read that somebody is there and why. With a test relay (TURN): meet after 7 s |

**Not tested:** players in different homes and countries, phone networks, more than one real
computer at a time.
