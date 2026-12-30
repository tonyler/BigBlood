# Playing together: how it works and where it ends

Players in Sunvale talk directly, browser to browser (WebRTC, through the library Trystero). There
is no game server in the live game. This page says what that can and cannot do.

**Newest owner decision (30 December 2026): the server becomes the absolute referee.** Its core is
built and tested in `v3/server/`, see [the referee](#the-referee-v3server). It is not joined to the
live game yet and runs nowhere in public: that needs the owner's word. A private test copy
(`node server/copy.js` in `v3/`) plays the whole game with it.

## What was tested (29 December 2026)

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

## Limits that come with having no server

1. **Ten players in a valley, six public valleys.** Everybody sends everything to everybody, so work
   and data grow with each player. The eleventh is sent on to the next valley.
2. **Some networks do not let two browsers meet.** Strict company, school or phone networks need a
   relay for the traffic (TURN). None is set up. Such players see only some friends, or play alone.
   Two players may then see different company in the same valley.
3. **Finding each other needs public relays run by strangers** (Nostr). If they are down or slow,
   nobody finds anybody; the game goes on alone. Browsers also ask public servers of Google and
   Cloudflare (STUN) how they can be reached.
4. **A connection that just dies is noticed after about 13 seconds.** Until then that dog sleeps
   where it stood. Closing the page says goodbye, and that is seen within a second.
5. **Nobody is a referee.** Every number that arrives is checked against its limits, but a changed
   game can still claim a thing, a hit or a time that never was. Times are friendly bragging, not a
   ranking to give prizes for.
6. **Nothing outlives the valley.** When the last player leaves, things lie where the village put
   them. Best times stay only in each player's own browser.
7. **Friends can learn each other's internet address,** as with every direct connection.
8. **A voice goes to all friends in the valley,** and gets quiet with distance only on the other
   side. The game plays nobody farther than 18 metres (except by radio), but a changed game could.
   So: a voice in the valley is public to the up to nine others in it. Muting a friend is done on
   one's own side.
9. **Old and new pages do not meet.** When the messages change, the number in `v3/src/net.js` goes
   up, so that a page that was left open cannot disturb the others. Reloading helps.

## The referee (`v3/server/`)

A page may only ask. It sends what its player presses, sixty small wishes a second in twenty messages
(`src/game/steps.js`). The server moves the dog with the game's own code (`Walker.beat`), tells
everybody where it is, and puts a page right that ends up more than 5 cm elsewhere. The page moves its
own dog at once and does the last steps again after a correction.

| File | What it does |
| --- | --- |
| `server/world.js` | the valley without a picture: about 12 s to build and 240 MB, once for all valleys |
| `server/judge.js` | one valley: up to 20 dogs, things, seats, what each player is told |
| `server/serve.js` | the wire (WebSocket): `node server/serve.js`, on this computer only unless `HOST` and `PAGES` say otherwise; limits for size, number and origin of messages |
| `server/copy.js` | the test copy: the built game and a referee on one port, on this computer only; `?lag=150&shake=40` imitates a slow, uneven line |
| `src/wire.js` | the page's side of the wire, in the place of `src/net.js`. Used only when the page has `window.sunvaleReferee`, which only the test copy sets |
| `tests/judge.test.js` | honest players on good and bad lines, and the cheats |
| `tests/wire.test.js` | whole pages and a referee together, on slow and broken lines |

**Tested:** honest dogs are never corrected, also on uneven lines, when swimming and after falls. Put
right or refused: standing elsewhere, living faster than time, flying, taking from afar, two owners of
one thing, throws that are too hard, vehicles that jump, nonsense, floods, foreign pages. Twenty
running dogs cost 0.12 to 0.16 s of processor time for a second of play on the build computer, with
imitated players in one process.

**Rules for changes:** what moves a dog happens inside `Walker.beat`, with nothing from `Math.random`,
the clock or the picture. Otherwise both sides end up in different places and the test says so.

**Not done yet:** joining it to the live page. In mini games, vehicles, falls out of them and on ropes
the referee only watches the limits; it does not yet work out the result itself. Voices still go to
the whole valley.

## When a server would be worth it

More than ten at once, prizes or rankings that must be right, a world that remembers, or many
players on networks that block direct connections (for that alone, a TURN relay is enough).
