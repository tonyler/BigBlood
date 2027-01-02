# Playing together: how it works and where it ends

**In the live game a server is the referee** (owner decision, 30 December 2026). A page can only ask;
what is true is worked out on the server and told to everybody. All that players tell each other goes
through it too. Only voices go from browser to browser, and only between dogs that stand close together; a talk in the
Town Howl goes through the server as well.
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
| Avalanche Run: the same, and when the snow has caught whom | the referee, tick by tick; where the snow is follows from the start alone | `races.js`, `src/game/sled.js` |
| Air Mail: the same, and where every parcel lands and what it is worth | the referee, tick by tick. Friends' parcels are only drawn, from the moment their plane let go | `races.js`, `src/game/mail.js` |
| Gone Fishing: whether a line may be out there, when what bites, how long it is, the book of a player with a wallet | the referee. The pulling in is done on the page; the referee only knows that nobody can wind faster than the line allows | `server/fishing.js`, `src/game/fishing.js` |
| Paintball and dodgeball: every ball, hit, refill and point, the clock, the dogs of the village | the referee, tick by tick | `fights.js` |
| Fetch Cup: the ball, every kick and push, goals, the clock, the buggies, the dogs of the village | the referee. Each page works the ball out from its own ticks at once; the referee uses the same ticks a moment later, and what differs is smoothed away | `server/fetch.js`, `src/game/own.js`, `match.js`, `tennis.js` |
| Parkour: start, flags and time | the referee, tick by tick | `games.js` |
| Hide & Sniff: the clock, the sides, who is which thing, what a nose reaches, points | the referee; whoever hides is told to nobody, see below | `hide.js` |
| Who Ate the Pie?: the thief, the jobs, the pies, the votes, the clues, points | the referee; who it was is told to the thief alone, an eaten pie only to who stands before the plate, a vote only when all are counted | `pie.js`, `src/game/bakery.js` |
| Ropes, chairs, doors in the mountain | the referee | `ropes.js`, `seats.js`, `judge.js` |
| Who may hear whom outside | the referee; that sound itself never goes through it | `voices.js` |
| The talks in the Town Howl: host, stage, raised paws, who may speak | the referee; the sound goes through it, or the right to speak would be no more than a wish | `stage.js` |
| Quiz Night: who hosts it and when it starts, the questions, the time, who answered what, the points | the referee; what is right is told only when the time is up, and only to the hall | `quiz.js`, `questions.js`, `src/game/quizzes.js` |
| Looks, names, how a dog holds its paws and head, dust and sounds | the page; it changes nothing that counts, and only known looks are passed on | |

| Other files | What they do |
| --- | --- |
| `server/world.js` | the valley without a picture: built once for all valleys |
| `server/serve.js` | the door (WebSocket): `node server/serve.js`, on this computer only unless `HOST` and `PAGES` say otherwise; who may come in, and into which valley |
| `server/rooms.js` | the valleys of one process and the lines of all who are in them; `LIMITS` |
| `server/crews.js` | more than one process, one for each core the server gives it (`CORES` says another number); the door hands each line to the right one |
| `server/copy.js` | the test copy: the built game and a referee on one port, on this computer only; `?lag=150&shake=40` imitates a slow, uneven line |
| `server/gate.js` | what the service really runs: it stands before the referee, so that a new version takes over without a break (below). Played through by `tests/gate.test.js` |
| `server/update.sh` | puts this version on the server, with the libraries it was tested with and the book of land of the running one; it counts as up when `/health` names this version, else the version before goes on. Played through by `tests/update.test.js` |
| `server/nginx.conf` | the way from the internet, for the web server in front of it |
| `src/wire.js`, `src/referee.js` | the page's side of the wire, and where the referee is |
| `tests/judge`, `games`, `races`, `sleds`, `mail`, `fights`, `drive`, `ropes`, `voices` | honest players on good and bad lines, and the cheats |
| `tests/wire`, `serve` | whole pages and a referee together, on slow and broken lines |
| `tests/crews` | two processes behind one door |
| `check/crowd.mjs` | the crash test: as many script players as wanted, who walk, drive, fight, race, cheat and lose their line, and two real pages among them |
| `check/friends.mjs` | what 9, 19 or 39 other players close by cost the page |
| `src/howl.js`, `src/talk.js`, `src/host.js` | the Town Howl on the page: what one may do there, the panel with it, and the choice between a talk and a quiz with the quizzes one wrote |
| `src/audio/packets.js`, `flow.js`, `thread.js`, `hall.js` | the sound of a talk: made small, brought into step again, played on the audio thread |
| `tests/stage`, `howl` | a talk with honest players and with cheats; the sound on bad lines |
| `tests/quiz` | a quiz somebody wrote, on a broken line, and with cheats |
| `tests/pie` | Who Ate the Pie? with three to five dogs, alone, and with cheats; what no page may know |
| `tests/fetch` | the ball and a match by themselves; then whole pages on slow lines: the same ball on both sides, somebody leaves, the line goes down, the end |
| `check/voices.mjs`, `check/hall.mjs` | real sound between real pages of Chrome: outside, and in the Town Howl |
| `check/together.mjs` | two real Chrome pages and a referee; cheats from the browser's console |

**Page and referee must be the very same version** (`SPEAKS`, `STAMP`): a page that is older reads that it
should reload. So every change of the game goes to the server as well: `npm run build`, commit,
`server/update.sh`, push.

**An update never takes the game away.** The valley takes most of a start to build, about twenty seconds and more. So the gate
(`gate.js`) lets the next version build its valleys beside the one that plays, one after the other so that nobody feels it. Then the
old one writes everything down and ends, the new one reads it and goes on. Whoever knocks in between waits at the gate. Who was
playing dials again at once and stands where it stood; only a round that was being played is over. Measured with three processes on the
server: 150 ms, all of 2307 questions answered, and two players were back after 0.2 and 0.4 seconds; before, a restart took 23 to
41 seconds. While both versions are there they need 1021 MB (453 MB once one is alone) of the 1800 MB the service may have; that is
why the crews let go of the picture of the village and sweep up before they play. On the server each version has a
folder of its own, `v/<version>`; `NOW` names the one that plays and `NEXT` the one that gets ready. A version that does not start
changes nothing. Only a change of `gate.js` itself, or of the service's settings, still needs a full start, so keep that file small and leave it alone.

**Rules for changes:** what moves a dog, a ride or a ball happens inside the shared ticks, with nothing
from `Math.random`, the clock or the picture. Otherwise both sides end up in different places and the
tests say so. Whatever is new and counts is decided at the referee first.

## A talk in the Town Howl

Everybody in the hall hears whoever may speak, all of them equally loud, and nobody outside does; the voices for those
close by are silent in there. Whoever goes up first while the stage is free is the host. Everybody on the stage may invite
others up (six armchairs). The host lets those with a raised paw speak from their seat (three at a time), sends somebody
down, hands the talk on, or ends it. A host
who is gone for 25 seconds leaves it to whoever has been up there longest; after ten minutes without a word the stage is
free again. A talk and a quiz never go together: while a quiz is on, only its host may go up. As many as fit into a valley can listen (40).

One voice is 24000 samples a second, four bits each: 12 KB a second to everybody in the hall, and nothing while nobody
says anything. Measured on the shared server with 40 in the hall (31 December 2026): one voice 0.5 MB a second in all and no
load that could be told from the rest, nine at once 4.2 MB a second and 3 % of a core more. Between two pages on one
computer a word is heard 0.12 to 0.13 seconds after it was said; the way to the server comes on top.

## Who hides is not told

In Hide & Sniff a page that is open to its player must not give a hidden dog away. So the referee sends no place, no look and
no voice of a dog that hides to anybody but itself, and no name with it in the list of things: the chairs, barrels and tins
of a round come as one list, real ones and dogs mixed, under numbers that are new every round. A dog that walks as a barrel
is a barrel that walks. Whoever waits blindfolded in the inn is told no things at all until the sniffing starts. A nose
reaches 1.7 metres, and after a wrong thing it needs four seconds: trying every barrel in the village costs the round.
`tests/hide.test.js` plays whole rounds and reads what each page was told.

## What was measured (30 December 2026)

- **Honest players are left alone.** Bots that play honestly, 25 seconds at 80 ms: no corrections in paintball
  and dodgeball. In two real Chrome pages at 80 ms the page and the referee are 0.000 m apart after walking,
  in the parkour and in a truck.
- **Cheats from the console do nothing:** jumping 200 m, shooting up, a truck that jumps 300 m, laps, balls,
  points. The page is put right.
- **Cost on the shared server** (busy with other work at that time): ten players at once, of whom eight each play
  paintball with dogs of the village in a round of their own, take 32 % of one core while the bots kept only a
  third of the pace; reckoned up to the full pace no more than 87 %. The memory was 390 MB.

### The crash test (`check/crowd.mjs`, 30 December 2026)

Script players that walk, jump, throw, drive, race and fight, send nonsense and lose their line, together with two
real Chrome pages. The server was busy with other projects, and the test players themselves worked on it too, so
these numbers are rather too bad than too good. "Answer" is what a player waits for the referee, without the way there.

| Players | Cores | Work of the referee (100 = one core) | Answer, middle | Answer, slowest 5 % | Holds? |
| --- | --- | --- | --- | --- | --- |
| 25 | 1, before | 54 | 3 ms | not measured | yes |
| 51 | 1, before | 75 | 4 ms | 56 ms | yes |
| 59 | 1, before | 103 to 109 | 21 to 43 ms | not measured | just |
| 99 | 1, before | 91 | 111 ms | 393 ms | **no**, ticks come half a second late |
| 62 | 1, now | 88 | 7 ms | 111 ms | yes |
| 52, 50 of them in one valley | 1, now | 86 | 9 ms | 70 ms | yes |
| 100 | 3, now | 41 + 54 + 59 | 16 ms | 176 ms | yes |
| 139 | 3, now | 51 + 58 + 53 | 106 ms | 564 ms | **no**: the whole computer was full, the test players with it |

Nothing broke in any of them: no error at the referee, nobody twice in one seat or with one thing, and the two real pages
were not put right once. Two savings made the difference between before and now: the walls near a dog are kept in a
short list (`Walker.beside`), and what goes to one player leaves in one parcel every 15 thousandths of a second.

- **One core carries about 60 players.** It lets in about 50 and keeps the rest of its strength for those who play.
- **The limits** (`LIMITS` in `rooms.js`, for each core): 60 players, 16 fights at once; when it is at work for more than three
  quarters of its time it takes nobody new and begins no more rounds. 40 players in a valley. 12 lines from one address.
  Who plays already, or comes back, goes first, and whoever loses the line finds its place kept.
- **100 at once needs two cores or more.** The service has one until somebody with the right to do so gives it more.
- **The page with many others close by** (`check/friends.mjs`, square, phone level): nine others cost 1.59 million triangles
  before; now nine cost 1.47, nineteen 1.42 and thirty-nine 1.47. The three nearest dogs are of the finest shape, the next five fine,
  all others plain, and whoever comes is seen at once in a plain body in its own colours until its clothes are made.

**Not tested:** real phones, players in different homes and countries, and 100 real people.

## Tried by an attacker (31 December 2026)

On private copies, never on the live server: everything a page can say was said wrongly, too often, too early, too late,
and by programs without a page. Each of these did something once; `tests/cheats.test.js` holds them shut.

| Tried | Now |
|---|---|
| Words of old pages, from before the referee judged everything | gone: no word puts a dog anywhere |
| Asking for one mini game after the other, to keep the server at work | 15 at once and 2 more in a second, then the line is closed |
| Filling the list of what waits, and with it a longer arm | at most 300 wait, and an arm grows by 2.4 m at most |
| Filling a valley with short visits | a place is kept as long as somebody had been there, 10 seconds at least and a minute at most |
| A clock that runs ahead, to start before the green light | a quarter of a second is believed |
| Words with something else where a name belongs | nonsense; the line is closed after 20 of them |
| Putting things into a basket far away, or where there is none | it stays where it was |
| A short building list that asks for millions of triangles | counted only as far as the plot has room, and only for whoever may build there |
| Half open lines, forged addresses, big and torn messages, lines that nobody reads | others play on without noticing |

Two faults hit honest players, and are gone. **A line that stood still for two seconds or more**, as in a tunnel, sent all it had
kept at once and was shut out for that; up to 1500 messages may now come together. And after such a moment the referee
stayed one to four seconds **behind for good**; what is more than a second too late is now let go, and page and referee agree again.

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
6. **40 players in a valley, about 50 for each core.** Whoever finds a valley full is sent on to the next one; when the
   server is full one plays alone until there is room.
7. **A line that dies is noticed after 12 to 25 seconds.** The place and what one carries are kept for a minute more,
   or for as long as somebody had been there, when that was less.
8. **Voices need a direct way between two browsers.** Strict networks do not allow one without a relay
   (TURN), and none is set up. Two who come close to each other can learn each other's internet address, also when
   one of them only listens. Muting is done on one's own side.
   Whoever does not want that switches off "Voices of dogs nearby" in the menu: the referee then sends nobody to them, and
   the Town Howl, which goes through the server, still works.
9. **New tokens for a new browser.** The land office gives them to ten new owners from one address in a day. With many
   addresses one person still gets more; that ends only when a wallet is what counts.
10. **Nobody from outside has tried to break it yet.** Before money hangs on a result: accounts, recordings,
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
| Rides | The driver works out the movement. When the driver is lost the ride stands and is free. Two drivers after a break: one keeps the wheel, the same for all. Empty ones stay where they were left, two days on open land, and outlive a restart of the referee |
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
