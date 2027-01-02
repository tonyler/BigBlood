# BigBlood: Sunvale in Three.js

The Sunvale valley walk, moved from Blood and hand-written WebGL to plain JavaScript and Three.js.
This is the main BigBlood, live at https://tonyler.github.io/BigBlood/. The old `/v3/` address forwards there.
The original Blood game is kept at https://tonyler.github.io/BigBlood/v1/.

## Run it

```sh
cd v3
npm install      # Three.js, and what else the game and its referee need
npm test         # compares the port with the original walk.wasm
npm run build    # copies the game and what it needs into ../site/v3, and the page to ../site/index.html
npm run dev      # serves ../site; open http://localhost:8000/
```

The game is not bundled: `build.mjs` copies its files, names the place of Three.js in them and lists what to load first. Only Claude's library is laid together as one file (esbuild). GitHub Pages serves `site/` as it is.
Edit `v3/`, run the build, and commit both.

## What came over, what is new

| Part | Status |
| --- | --- |
| Recorded sounds, sound code, credits | reused as they were |
| Page and on-screen texts | reused, small edits |
| Controller, menu with the main controls and its settings, drawings on the touch buttons | new in v3, own code |
| Paint recipes for water, sky, mountains, paws, items, ink lines | reused, extended |
| Valley shape, planting seed, sizes, speeds, throw strength, sockets | same numbers, rewritten from Blood in JavaScript |
| Walking, jumping, wading, collisions, plant springs, rock and corn | same rules, rewritten from Blood in JavaScript |
| Legs that push off, brake and keep their way in a leap | new in v3; tests that compare with the original switch it off (`walker.momentum`) |
| Head shake, sway, lean and landing dip in one's own eyes | new in v3, off on devices that ask for less motion |
| Paw poses and movements | new in v3 |
| The Huahua, its wardrobe and the view from behind | new in v3, drawn by code after the logo of HUAHUA, as the owner asked |
| Binoculars, radio, lighter, rope | new in v3, drawn by code |
| Leaves, needles, ferns, grass, bark, stone, earth and moss | new in v3, drawn by code when the page starts, no downloaded art |
| Crowns, bushes, trunks, boulders, tufts, flowers | new shapes in the original places and sizes |
| Mountain, lake, swimming, sliding, falling snow and footprints | new in v3 |
| Village with 27 houses to walk into, five of them with rooms upstairs, its dogs, seats and music | new in v3, drawn and played by code |
| Steel truck and biplane | new in v3, drawn by code, engine sounds too |
| Loose, bouncy driving, arcade flying, tumbling dogs and comic pictures | new in v3, own code, no physics library |
| Parachute, roofs to walk on, trampolines, pulling up, diving, and the Zoomie Run | new in v3, own code |
| Playing together, with names and nearby voices | new in v3; own referee in `server/`, voices straight between browsers; Trystero (MIT) only for copies without a referee |
| Land to buy, rent and build on, Solana wallets, the Studio | new in v3; Claude builds through Anthropic's own library (Apache 2.0) |
| Phones and tablets: sideways only; held upright, the page lies on its side by itself | new in v3 |
| Woods and jungle with many kinds of trees and low plants, four hamlets, dark caves with a city, two sunken cities, a village in the sky | new in v3, all drawn by code |
| Snow with drifts, wind marks, ice and trodden trails; ragged borders between grass, earth, rock and snow | new in v3 |
| Drawing: scenes, instancing, pond mirror, outlines, paper pass | rebuilt on Three.js |
| Real sun shadows, smooth ground light, sun in the sky, smoother edges, automatic resolution | new in v3 |

## Where things are

- `src/world/`: noise, `terrain.js` and `plants.js` the land and planting, `beyond.js` the country around the old valley, `lands.js` the country around it as one formula, which closes on itself every 3200 m (`game/round.js` carries whoever passes, `graphics/globe.js` bends the picture from high up) (sea and islands, woods, farmland, a small desert, jungle, mountains, the ways there), `courses.js`, `wild.js` and `wayside.js` the kart races that run through this very country and what stands beside them, `slopes.js` the three mountains of Avalanche Run and `snowfield.js` all that stands on them, `farm.js` which field lies where, with the maze and the paw print (`farmstead.js` the farm itself, `graphics/crops.js` the plants), `flora.js` what grows there, square by square, `thickets.js` how dense the woods and the jungle are and the small trails in them, `plan.js` the village map, `village.js` its houses and dogs, `details.js` what makes each house its own, `kit.js`, `blocks.js`, `furniture.js` and `craft.js` (cornices, shutters, lamps, curtains and the like) what houses are built from, `mounds.js` stepped stone hills with rooms inside, `ruins.js` the three pyramids, `places.js`, `isles.js` and `souls.js` the small places with a soul, `jungle.js` the tree camp, the rope bridge and the temple, `relics.js` the statues, torches and gates they share, `crowns.js` the tree tops a plane can hit; `hamlets.js` the four small villages and `cottage.js` what they are built from, `under.js` the shape of all caves, `depths.js` and `hollows.js` what stands in those in the south, `knolls.js` in the two hills, `caves.js` and `rock.js` the mushrooms, crystals and stones in them, `sunken.js` the lost cities with `sealife.js` and `air.js` (bubbles and dry rooms), `skytown.js` the village in the sky and `skyland.js` its islands and clouds
- `src/game/`: walker, plant springs, `kinds.js` the list of items, `goods.js` the small things of the village and their two grips, `items.js` picking up, using and throwing, `rope.js` the thrown rope, `pair.js` what friends do with it together, `ride.js` what all vehicles share, `cars.js` how cars drive, `boats.js` how the jet skis and the motorboat float, lean and jump, `rides.js` the plane and who sits where, `sky.js` how a dog comes down from high up, `ragdoll.js` the tumbling dog, `race.js` and `kart.js` the kart races, `sled.js` the same on sleds with the avalanche behind, `course.js` the Zoomie Run, `mount.js` the way in and out of them, `spots.js` seats, mirrors and dogs to talk to, `friends.js` what players tell each other and how it is shown smoothly, `watch.js` where the camera stands and how the running body shakes it
- `src/character/`: `shapes.js` paws and first items, `gear.js` the newer items and the kit to draw more, `goods.js` the small things of the village, `paws.js` paw poses, `huahua.js` the dog's body, `looks.js` everything one can choose, `wardrobe.js` hair, faces and clothes, `moves.js` how it moves, `limbs.js` its skeleton and poses, `carry.js` how it holds each item
- `src/slopemap.js`: the drawings of the sled runs in their shop
- `src/closet.js`: the screen for dressing the Huahua, opened only before the mirror in Fur & Thread (owner), and `src/tiles.js` what is where on `wear.webp`, the sheet of pictures on its buttons; `src/bag.js`: the backpack's bar
- `src/graphics/`: `valley.js` scenery and shadows, `lands.js` the far land and the sea in tiles that are built while one walks, `greenery.js` whole trees and plants of the woods and the jungle, `skytown.js` what moves in the sky village, `small.js` paws and items, `dogs.js` draws a Huahua, `folk.js` the village's dogs, `guests.js` the other players, `built.js` houses, `machines.js` cars, boats and plane, `rally.js` a kart race through the open country, `karts.js` the karts, `sleds.js` the sleds and the avalanche, `boats.js` the drawings of the boats, `truck.js` the drawing of the truck, `traces.js` tracks, mud, spray and snow, `comic.js` the comic clouds, bursts and stars, `signs.js` what a sign is made of and how it is painted, `letters.js` its letters (`../fonts/sign-*`), `doodles.js`, `posters.js` and `pictures.js` what is drawn on it, `signwriter.js` paints all of them in a thread of its own, `closer.js` once more and larger when one stands before it, `icons.js` the little pictures in the backpack's bar, `view.js` the camera and paper pass, `textures.js` the drawn leaves and surfaces, `models.js` the plant and rock shapes, `*.glsl.js` the paint
- `src/stick.js`: the thumb stick and its lock; `src/pedals.js`: gas and brake for the right thumb; `src/pad.js`: controllers, and crouching by a tap; `src/prompts.js`: which device is in use and what its buttons are called; `src/first.js`: the title's list and the name, at work before the valley is loaded; `src/title.js`: the village behind it, and until that is there `title.webp`, a picture of the same view (`ONLY=still node check/title.mjs` makes it anew); `src/menu.js`: the start menu with its options and help; `faq.html`: questions and answers, a page of its own; `src/glyphs.js`: the drawings on the touch buttons
- `src/world/plan.js` says where houses and streets are, `village.js` how the houses around the fountain are made, `quarter.js` those around the market, `upstairs.js` the flats above the older ones, `walls.js` walls, doors, windows, roofs, stairs
- `src/audio/`: `sound.js`, `engines.js`, `bands.js` the music in the houses
- `src/land.js`: the sheet of the land office, `src/wallet.js` the wallets, `src/account.js` the sheet of the player's wallet; `src/studio.js`: the Studio, `src/sketch.js` its small pictures, `src/bell.js` (with `src/bellboy.js`) tells when Claude is done, `src/plans.js` keeps a plan on the land, `src/builder.js` what Claude is told and how its answer is read, `src/pictures.js` the pictures it may look at; `src/neighbours.js`: what stands on the plots around, `src/graphics/works.js` draws it. The rules are `src/game/land.js` (the book of land), `estate.js` and `works.js` (what a building is made of), see [the Studio](../docs/studio.md)
- `src/wire.js`: the line to the referee, `src/voices.js` the voices between browsers; `src/net.js`: the microphone, and the connection of copies without a referee; `src/company.js`: ties the other players to the game; `src/lobby.js`: the list of players and the names above heads
- `src/main.js`: input, on-screen texts, sound, the frame loop
- `tests/`: same input on both versions, results compared

The game picks its own graphics: `src/graphics/quality.js` looks at the graphics chip, the kind of device, its cores and
memory, `pace.js` adjusts while one plays, and the next visit starts from what the device managed. For tests only,
`?quality=high` (or `low`, …) fixes the grade.
The title is there at once. The world is built in short steps behind it, the map and the clothes in threads
(`world/mapper.js`, `character/tailor.js`). Only whoever presses Play before it is ready sees the loading card (`src/loading.js`).
In the browser console, `sunvale.report()` shows frame times and `sunvale.stand(x, z, yaw, pitch)` moves you.

## The valley and its keys

The trail north leads up the mountain, the trail south to the village and the airfield. The lake lies beside the village.

The whole land is a dog's paw. The pad is the country around the village, and four toes lie round it, each a land of its own behind
a strait, with a neck of sand or a bridge to walk over: jungle with a swamp in the west, high mountains in the north-west with the one
highest top and a way that winds up to it, red and golden woods with a lake in the north-east, warm coast with a lagoon in the east.
Small islands off the tips are the claws. Only from the air does one see it. `TOES`, `CLAWS`, `LAKES` and `WAYS` in `lands.js` are the map.

Three more ways leave the village: east to the beach, the sea and its islands, south through the woods and the farmland to a small desert with its oasis,
west into the jungle with its river. North lies a high range. Snow lies only above 78 metres, which only its great peak reaches, and round the snow village
Howlhorn (`SNOWLINE` and `WHITE` in `src/world/lands.js`). The world is a little over three kilometres across and has no loading
screens: `src/world/lands.js` tells the height of any place, tiles of land are built a few milliseconds a frame, small near
the eye and larger further out, and every 50 m square always grows the same plants for everybody. Far out is
open sea with fog on it, and whoever goes straight on comes back from the other side: the world is closed in both directions,
without a word about it. Only a pilot who climbs very high sees that it is a ball.

Three pyramids stand in the desert, half a kilometre south of the village. The great one has stairs to the top, a hall
with a golden Pharaoh and a second way out higher up. The low one hides a labyrinth with a trampoline in its heart that
throws a dog up a shaft to the roof. The third is climbed step by step. Posts at the ways out of the village point there.

The way west ends at a hanging bridge over the jungle river, for paws only: the truck does not fit. Beside it is a camp
in the trees, with three floors, two small bridges and hanging ropes. Beyond the river stands an overgrown temple with
stairs outside and a crypt inside, from which a rope leads up a shaft into the house on top. E takes hold of a hanging
rope and lets go of it; W and S climb. `k.vine(...)` in `kit.js` hangs one anywhere.

Farmland lies round the desert: 42 fields on one slightly crooked grid, with maize one gets lost in, wheat, sunflowers,
lavender, cabbages, pumpkins, orchards and straw. Its farm, Barleybark, has a barn with a hay loft to jump from, a silo
one climbs, a wind pump, a stand that takes woofs for money and a barrel cow. In one maize field grows a maze with
somebody in its middle, and in one of the wheat fields lies a paw print as big as a house. Every field keeps its number.

Four hamlets lie further out, each with two dogs, open houses and something to climb: Barkwood in the woods, Saltpaw by the
sea with a pier and a lighthouse, Howlhorn high in the snow, and Bongo Bend on stilts at the jungle river. Ways lead there.

Between them lie small places with a soul, in `src/world/places.js`, `isles.js` and `souls.js`: a stone giant who sleeps, a bus whose driver still
waits for its last guest, stones that bark, a picnic left by somebody very big, a cinema for cars, a castle of sand on the beach, a village up to
the knee, a post office at the end of the world, a house on the highest top, a tree under which it is always night, two
houses in the swamp of which one stands on its head, and four lights on the claws, each with a jetty and a long rope. Out on the islands: a chess game nobody
finished, a railway that is already gone, an island of arms that point and one that points back, a letter in a bottle, grandma's
other house, the Yeti's laundry and an observatory; on land a tree somebody has chewed, a fence one dog guards and a library of smells. Between
them, so that nobody walks long without meeting something: hot springs with a very calm bather, a swimming club without water, a court of squirrels,
a contest of snow dogs, a lift to nowhere, an organ that howls, a kite that wants to go, a scarecrow who is not, a shed where the weather is made, a
museum of ropes and a queue. The rule for a new one: one shape that is seen from far off, one idea, one dog, one thing to do, one to find. `SPOTS` in `lands.js` levels its ground.

Under the ground it is dark: a lighter, lamps and headlights show the way. Below the southern hills lie the city of Underpaw,
halls, a mine and hidden crawls. Under one hill in the jungle is an old shrine, under one in the north a hall of ice, a hermit
and a slide. From outside those two are hills like the others, with trees and grass. `src/world/under.js` has the
floor, the ceiling and the rock of all of them; feet, wheels and wings all read it, so whatever fits may drive or fly in.
A plane wedged between stones works itself free after a moment.

In the land office, also in the village, plots are bought, rented and offered. `node check/wallet.mjs` connects a wallet and comes back with it in another browser, `node check/land.mjs` trades land on Solana with two (`LAND`, see `docs/zoning/README.md`), `node check/trial.mjs land` and `night` do it all on the published game with test SOL, from the rent to the prize in the wallet,
`node check/studio.mjs` builds on one. `node check/title.mjs` goes every way through the title, `node check/drive.mjs` drives with two thumbs. `node check/fishing.mjs` catches a fish by touch and by mouse. `node check/live.mjs` has two players meet in the published game. `node check/look.mjs` takes pictures of places in the valley.

In the village are the houses for the small games: parkour (32 maps), kart racing (four roads through the country, 16 tracks), sled runs down three mountains with an avalanche behind, paintball (8 fields) and
dodgeball (6 courts), alone or together.

Air Mail starts at the Sunvale Post on the market: three rounds in a small plane over the land as it is, with parcels for whoever waits
below. Where the rounds go and who waits is in `src/world/mailruns.js`; how high the houses and trees are along the way is measured by
`node scripts/mailground.mjs` and kept in `src/world/mailground.js`, so after changes to the land or the village under a round it has to be run
again (`--check` only compares; a test does that too). The plane, the parcels and the points are `src/game/mail.js`, and what one sees of them
`src/graphics/mailplanes.js`. The referee plays it as it plays the races, in `server/races.js`.

Gone Fishing needs no house: whoever holds a fishing rod before water may fish. Rods lie in the barrel and on the jetty of the fishing
cabin, on the pier of Saltpaw, at the landing of Bongo Bend and by the lakes under the ground. The 24 fish are `src/game/fishes.js`: where each
lives, how seldom and how long it is, and the parts it is drawn from, flat in the book and round in the paw; new ones only ever come at the
end of the list. The rules are `src/game/fishing.js`, the same for the referee (`server/fishing.js`) and for a page without one
(`src/fishing.js`). The book is `src/book.js`, and what one sees at the water `src/graphics/fish.js`.

The Fetch Cup starts at The Fetch Club on the market: football with one big tennis ball, two teams, three minutes, and when it is
even one more, in which the first goal wins. Three pitches are played on paws (three a side), three in buggies with a bottle of gas (two a side); with more players the teams
grow, and dogs of the village take every free place. The ball and all it runs into is `src/game/tennis.js`, the buggy `src/game/buggy.js`, the
match with its dogs `src/game/match.js`, a player's own ticks and the picture of it all in a few bytes `src/game/own.js`, the page
`src/game/fetch.js`, the referee `server/fetch.js`, the pitches `src/world/pitches.js`, and what one sees of it
`src/graphics/tennis.js` and `src/cup.js`.

Hide & Sniff is played in the streets themselves, for up to 20 dogs at once; Bramble at The Wet Nose starts it. Half of the dogs
turn into a chair, a stool, a barrel, a crate, a plant, a sack of flour or a tin of beans and hide, the others wait blindfolded in the inn and then
sniff them out; after that they change sides. With too few hiders dogs of the village join in, and whoever plays alone sniffs, for one round. The rules are in
`src/game/hideaway.js`, the referee in `server/hide.js`, the page in `src/hide.js` and the things in `src/graphics/decoys.js`.

Who Ate the Pie? is played in the village too, for up to 12 dogs; Rusk in the bakery starts it. One dog is secretly the thief. The
others do small jobs all over the village, marked by golden paws, while the thief pretends to and eats pies. Who finds an empty plate
barks everybody together: they stand in a ring, argue and vote, and the vote may be changed until all have voted. With only one or
two dogs somebody from the village did it: each job brings a clue, and then that dog has to be found and accused. The places and
numbers are in `src/game/bakery.js`, the referee in `server/pie.js`, the page in `src/pie.js` and the panel in `src/case.js`.

The village is a small town: a round square with the fountain, and east of it Paw Lane, High Street and a market square under a
big oak, with stalls, lampposts, bunting and a poster column. Around it stand the inn, the bakery, the Fetch Club, the ski lodge
and the post office with the clock tower, all with stairs to rooms on a second floor. The fishing cabin with its jetty is at the lake.

The Town Howl is the hall for talks: a stage with six armchairs, 42 seats below it. It is lit like a theatre: the rows are dark, four spots light the stage (`src/graphics/beams.js`, `mood` in `src/world/plan.js` for the dogs). Whoever finds it free
chooses first what it shall be, a stage for a talk or a quiz (`src/host.js`), and from then on everybody sees only what belongs to that. In a talk whoever began it is the host,
everybody on the stage may invite others up, and those below raise a paw to speak. Everybody in the hall hears whoever speaks equally loud, and nobody outside does. Nobody claps.

A quiz is written by a player: up to 30 questions with two to four answers each and 10 to 60 seconds for them. It is kept in that player's browser (`src/game/quizzes.js` has the rules for both sides);
the game brings none of its own. Opening it shows a lobby on the board over the stage, and only its host starts it and may hurry it along. Whoever sits below answers with 1 to 4,
the cross of a controller or the buttons. Right and quick gives most, and who is ahead is on the board all the time. Who wrote a quiz presents it and does not play. The referee keeps what is right
until the time is up (`server/quiz.js`); the page's side is `src/quiz.js`, the panel `src/talk.js` and the board `src/graphics/board.js`.

A Cup Night is an evening of several mini games with one table. Its host opens it in the Town Howl, with the games and their maps, the points for each place and whether the last game counts twice. Whoever wants to be in it joins with one key,
in the hall or from the start menu. When the host begins, everybody is taken into the same game at the same moment, in several rounds where one is too small, and afterwards back into the hall, where the table is and what comes next. The host can
change what is not played yet, stop the clock, end a game for all, pass the night on or send somebody off; points nobody can change. At the end the first three stand on the stage. The referee counts everything itself (`server/night.js`);
`src/game/nights.js` has the rules for both sides, `src/night.js` is the page's side, `src/talk.js` the panel, `src/evening.js` the host's plan and `src/graphics/tally.js` what the board over the stage shows. With fewer than two players nothing begins, and who only stands there gets no points.

Two cities lie at the bottom of the bay, east of the beach. One has a tower that still looks out of the water, and a temple in a
great bubble where it is dry. Columns of bubbles give breath back, and some rooms kept their air.

Over the woods south of the village float the islands of a village in the sky. A balloon goes up and down by itself, clouds
are stairs for those who jump, and every plane can land on the long runway: come in along it, look at it, let go of the gas, and the wind helps with the rest. Parachutes for the way down lie in a crate. Whoever
misses a jump lands softly.

| Key | On foot | Driving | Flying |
| --- | --- | --- | --- |
| W A S D | walk, swim | gas, brake and reverse, steer | W power, S less, A and D turn |
| W twice | run | | |
| R | keep going until R, W or S; in paintball reload | keep driving until R, W or S | keep the power until R, W or S |
| Mouse | look | steers when no key does | steer up, down and sideways |
| Space | jump, again in the air to dive or open the parachute; swim up | handbrake, for slides | |
| Shift | sprint | | boost |
| C | crouch: held, or a tap to stay down; dive; slide on snow | | |
| E | pick up, sit, talk, get in | get out, also at speed | get out, also in the air |
| F | use the item | horn | |
| G, V, N, M | dance, view, voice, sound | view, voice, sound | view, voice, sound |
| Esc | menu: resume, teleport to the village (in a game: leave it), options, help, FAQ, exit | the same | the same |

A click takes the mouse, Esc gives it back and opens the menu. The valley goes on behind it, since others may be in it.

| Controller (Xbox names) | On foot | Driving | Flying |
| --- | --- | --- | --- |
| Left stick, pressed | walk, sprint | steer | turn, power |
| Right stick | look | look round, without steering | steer |
| A | jump, dive, open the parachute | handbrake | |
| B | crouch | | |
| X | pick up, sit, talk, get in | get out | get out |
| Y | dance | horn | |
| RT, LT | throw, use | gas, brake and reverse | power, less |
| LB, RB | choose from the backpack | | RB boost |
| Cross | voice, put down, backpack off | voice | voice |
| View, Menu | view, menu | the same | the same |

Any controller the browser calls `standard` works: plug it in or pair it, and press a button. The screen then shows the
signs of its maker (PlayStation, Switch; for all others those of Xbox). Menus, wardrobe and the name screen can be used with it, except typing a name.

On a touch screen the left thumb walks. Pushed past the ring the dog runs; pushed up to the lock and let go, it keeps
running, and the right thumb steers by looking. A new touch on the left side ends it.

In every vehicle the left thumb only steers, left and right; in a plane it also climbs and dives, and let go it levels out.
The right thumb has the pedals: gas in the corner, brake (then reverse) beside it. It can roll from one to the other, both
at once swing the tail round, and the gas slid up and let go stays on until a pedal is touched. Karts drive by themselves:
there the big button drifts. A free thumb looks round without steering. Getting out (in a race alone: Restart) is one touch
at the top beside the menu, far from both thumbs, so nobody does it by mistake. `node check/drive.mjs` tries all of it with
real touches.

The buttons carry drawings instead of words, or the picture of the thing they are about with a small sign: up takes, down
drops, an arrow throws. A thumb that holds a button looks around as well when it slides, so nobody needs a third hand.
Pushed against something low, the dog climbs it by itself. Button size, look speed and that help are in the menu.

The screen shows no speeds or item names. With a mouse or a controller, a short line at the bottom shows the button for
what is in reach, and the main ones the first time in a vehicle.

Leaving a moving vehicle, or being hit by one, sends the dog tumbling with loose limbs. Nobody dies: it swears in comic
signs, or sees stars, then gets up. Out of a plane it lies on the wind first and steers: the mouse turns, W dives, S
slows, A and D drift. It goes limp only when it hits the ground, with a splat.

### The parachute

It goes on the back like the backpack, with E, and there is room for one of the two: putting one on takes the other
off, with everything in it. Space, or the jump button, which shows a parachute then, opens it anywhere in the valley more than two metres up, but not in the small games: off a roof, a
trampoline, the mountain, or out of the plane. Then W is faster and sinks more, S brakes, A and D drift, the mouse turns.
It lands on its feet and the canopy folds itself. Numbers are in `src/game/sky.js` (`WAYS.chute`), the canopy in
`src/graphics/chute.js`.

### Roofs and parkour

Every roof can be walked on, flat or sloped. Trampolines in the alleys lead up, and from house to house it is a jump.
A jump asked for a moment too early or too late still counts; paws catch an edge up to about a metre above the feet and
pull up; a second Space in the air is a dive onto the belly that goes further. After a dive there is a short rest, and the
next one needs a new jump.

### The Zoomie Run

An obstacle course on the field behind the cottage and the garage, a few steps from where everybody starts: blocks, a
sweeping bar, moving floats, a beam under swinging balls, boxing gloves, a lift and the finish on top, with a big
trampoline and parachutes for the way down. The clock starts behind the first line; three flags on the way are where a
fall leads back to, with E or the button with a flag. The best time stays in this browser only; there is no shared ranking.
All of it moves by the clock of the computer, so players see the same. `src/world/course.js` is the plan,
`src/game/course.js` the rules, `src/graphics/course.js` draws what moves. `tests/course.test.js` plays it from start to end.

### A new vehicle

A car is one block of numbers in `src/game/cars.js` (`MAKE`: weight, wheels, springs, grip, engine) and a drawing in
`src/graphics/machines.js`. Suspension, slides, jumps, collisions and jumping out come with it. Parked, with nobody in it, a ride is drawn as one shape, all glass that looks alike as one mesh and the shadows of all rides as one mesh, so that a crowd of them costs little (`a gathering of rides` in `check/browser.mjs`).

## Playing together

Everybody types a name, any name, and walks in. Up to 40 share one valley; whoever comes later gets the next one, as long as the server has room.
`?valley=word` in the address opens a valley of its own for whoever has the same address. There are no accounts and no passwords.

- A server is the referee: it runs the same game and decides everything that counts, see [docs/multiplayer-limits.md](../docs/multiplayer-limits.md).
  Each browser moves its own dog at once and is put right when it was wrong.
- Only voices go straight from browser to browser, over WebRTC.
- The microphone stays off until the player asks for it. Voices fade with distance; the radio carries them further.
  A tap on a name in the list silences that player for you.
- Players see names, looks and movements. The browser keeps the name, the looks, the settings and the best times. A referee with a folder of its own keeps the book of land, with the names in it, and where the rides stand. A direct connection lets players find out each other's internet address, and the name screen says so. "Voices of dogs nearby" in the menu's options switches those connections off; the Town Howl goes through the server and stays.
- All that comes from others is checked and bounded in `friends.js` before the game uses it.

## Items and keys

| Item | Held with | Use it (F, or its button) |
| --- | --- | --- |
| Rock | one paw | throw it, or put it on the stone pile |
| Corn | one paw | eat it, throw it, or put it in the basket |
| Binoculars | two paws | F looks closer, F again lowers them |
| Radio | one paw | hold F to talk to whoever else has one; needs the microphone and "Voices of dogs nearby" |
| Lighter | one paw | F lights it; it lights what you point at |
| Rope | one paw, two when thrown | throw one end at a tree or a tall boulder; E climbs, W and S go up and down; hold F to pull it back. It goes round corners and over walls. A friend takes the loose end between its teeth with E; then neither gets farther than it is long, and F pulls the friend along. At an edge F lets it down for friends below, E pulls it up again |
| Backpack | worn on the back | E puts it on; B, or its button in the bar, takes it off with everything inside |
| Parachute | worn on the back, instead of the backpack | E puts it on, B takes it off, Space in the air opens it |
| Anything small in a village | one paw | look at it, throw it, set it down |

The last row is everything that stands on a shelf, a table or a counter: 44 kinds, such as books, fruit, cups, plates, tins, toys and tools, over 6000 pieces in all. None of them is decoration. Whatever stood on a plate or a pile comes down when it is taken, and friends see who has what.

E picks up, holding the mouse button throws, Q drops. Along the old trail in the valley wait four rocks, four ears of corn and one each of the others above, and the stand beside the truck, where everybody starts, has what a trip needs.

Without the backpack you carry one thing. With it you carry five, shown in a bar at the bottom of the screen: keys 1 to 5,
the mouse wheel or a tap choose which one is in the paw. The bar paints its pictures from the items' own shapes, so a new
item needs none. Nothing falls when you open the menu. Whoever leaves the valley drops what is in the paws; when only the line breaks, it is kept for up to a minute.

## Your Huahua

The mirror in Fur & Thread, the styling shop in the village, opens the wardrobe (E, X on a controller, or its button): colour, hair, face, clothes and weight. Drag to turn the dog.
The tabs are on top, below them the places of the dog (hat, glasses, neck, top, bottoms, shoes, back), then one picture for
each piece, then the colours of what is worn. The dog turns and the eye goes near to what is being chosen.
V shows it from behind while you walk, and the pond mirrors it. The look is kept in the browser.
In your own eyes the paws wear the coat's colour.

Every choice is one line in `CHOICES` in `src/character/looks.js`; buttons, saving and "Random look" follow from it.
A colour needs no more than that. A new shape, for example a hat called `fez`, also needs a drawing under the same
word in `PIECES.hat` in `src/character/wardrobe.js`. `npm test` fails when one is missing. Its picture on the button comes
from `node check/dress.mjs tiles`, which writes `wear.webp` and `src/tiles.js` anew; `node check/dress.mjs <folder>` shows
pieces from all sides and in motion, `node check/shop.mjs` the shop's screen and `node check/mirror.mjs` the dog before the
mirror, both on screens of all sizes. No piece may add more triangles than the skirt does (`tests/huahua.test.js`).

Whoever still has an older page does not know a new piece and sees the dog without it: `tidy` in `looks.js` drops what it
does not know, and so does the referee, which has to be as new as the page.

A look is a small plain object of words and one number, and what the other players receive.
`new Dog(scene, valley)`, `dog.wear(look)`, `dog.stand(...)` and `dog.update(...)` put any Huahua anywhere.

## Add an item

One entry in `KINDS` in `src/game/kinds.js` is enough. The rules, paws, on-screen words, touch buttons
and sounds read it. A whistle, for example:

```js
{
  name: 'Whistle', places: [[-5.2, 0.6]],      // metres along the trail, metres to its side
  shape: whistle, radius: 0.02, lies: 0,       // `whistle` draws it, see below
  hold: { at: [0.2, -0.175, -0.48], ...fist, thick: 0.3 }, // palm towards you, toes round it
  seat: [-1.35, 0, 0], turn: [0, 0, 0], size: 1,
  use: { does: 'hold', word: 'Blow', sound: 'beep' }
}
```

`thick` is how far the toes close: half the thing's thickness divided by 0.064. Add `paws: 2` to hold it with both.

1. Draw it in `src/character/gear.js` with `box`, `ball`, `turned` (a profile spun round, like on a lathe) and
   `tube`: `export const whistle = mesh => ball(mesh, 0.02, [0.9, 0.7, 0.3])`.
2. Add the entry at the end of `KINDS`. The top of that file explains every field, and `zoom`, `light` and `line`
   give an item what the binoculars, the lighter and the rope do.
3. Run `npm test`. It checks every item in the list: complete, not on top of another, on the screen with its paws,
   and clear of the touch buttons. Then `npm run build` and look at it.

Something no other item does needs code as well: rules in `items.js`, and movements in `paws.js` if the poses are not enough.

### Small things for shelves and tables

They are shorter to write down, for they all share two grips. A pear is one line in `GOODS` in `src/game/goods.js` and one drawing under the same name in `src/character/goods.js`:

```js
upright('Pear', [0.042, 0.05, 0.042], 0.62, { floats: true, lands: 'grass', colour: 'c3cf4a', low: 0.6 }),
```

That is half its width, height and depth, how thick it is for the toes, and what else is special. `upright` is the fist, `broad` the flat paw for plates and books. A house puts one down with `k.ware('Pear', x, y, z, { turn, tip, size, hue })`, y being the shelf it stands on.

For a quiz or a task, `about(item)` in `src/game/kinds.js` gives the name and the colour in words, for example `{ name: 'Book', colour: 'red' }`.

## Limits

- Some strict networks (offices, some mobile providers) allow no direct connection between two browsers. Players there see each other, but cannot hear each other.
- When the referee cannot be reached, the game goes on alone and tries again by itself.
- There is no moderation beyond silencing somebody for yourself.
- A player whose browser crashes stands asleep for a while before leaving.
- A cord cannot go through things (`game/bend.js`): it keeps a bend at each edge it went round, at most seven, and loses it when the straight line is free. Who has the other end is the referee's word (`ties()` in `server/ropes.js`); `node check/rope.mjs` tries it with two real pages.
- Two dogs are more than one (`game/pair.js`): friends see each other's ropes, a rope that caught on something or was let down over an edge can be climbed by everybody, and whoever holds it can also let go. A friend that stands still is a step: from its head one gets up about 2.8 metres, alone about 2.
- The Top of the Top needs two dogs (`world/mountain.js` the numbers, `world/horn.js` what stands there, `tests/mountain.test.js` the proof). A road leads to a camp at 84 metres, where ropes lie. Above it the ground is `sheer`: whoever leaves the way slides all the way down, and cannot jump there. Four walls of 2.4 metres cross the way: one dog stands on the other and lets a rope down. All clocks share the gusts (`gust`); one keeps standing by crouching (C) or next to a friend. The wind over the top (`gale`) blows planes, divers and parachutes off, so there is no way in from above; nothing invisible stops anybody.
- The door in its heart needs two as well: both plates pressed within about a second (`world/heart.js`, `game/heart.js`, `graphics/heart.js`, `tests/heart.test.js`). The referee decides it from who stands on them.
- The hall behind it holds a riddle (`world/ages.js`, `world/sculpt.js`, `game/ages.js`, `tests/ages.test.js`). Its solution is written nowhere in this repository, and must not be: `world/verse.js` is sealed, and what lies in the basins makes the key. A page's code is public, so somebody patient can still try all orders by machine.
- The truck pulls up slopes of about 40 degrees, often up to 50; cliffs and mountain sides still stop it (`climbs` and `bite` in `cars.js`). Whoever sits in front lays the ears back under the roof. Plants under it are pressed flat (grass gets up again, corn hardly) and nothing that grows is drawn inside its walls. `ROOF` in `cars.js` is the line of the roof for the drawing, the ears and the plants alike.
- Nobody gets lost for long: 58 burrows and two special ones (`world/burrows.js`) lie all over the lands, plain holes that nothing points at but four birds circling above. Whoever steps in slides a few seconds through the dark (`Walker.slip`, `graphics/burrows.js`) and flies out near a ride, always at the same place. No spot on land is further than 200 m from a ride, a hamlet or a hole, see `tests/burrows.test.js`.
- Everybody in a valley shares twenty-three rides (`HOMES` and `LINE` in `rides.js`; new ones go at the end of the list, friends name a ride by its place in it): six planes in six colours at the airfield, two trucks and a buggy in the village, a buggy at the airfield, a buggy in the desert and one on the beach, a truck behind the rope bridge, a buggy at each of the hamlets in the redwoods, on the cape, at Howlhorn and on the jungle river, a motorboat and two jet skis at the jetty on the beach, a jet ski on the lake and one on the river. The plane takes crashes: each one dents it, the third wrecks it, a very hard one counts double. A dented plane still flies, weaker; standing at the airfield mends it. A wreck stays where it lies until nobody has been near it for a while, then a new one waits at the airfield. A ride that is whole stays where it was left. On open land it goes after two days with nobody in it; on a plot somebody rents or owns six stay for good, those used last. Whoever finds none asks a dog (`game/keepers.js`): Ace at the airfield brings planes, Sprocket at the garage cars and buggies, Marlin at the jetty boats and jet skis. They have spare ones beside these: 24 planes, 32 cars and 18 boats in each valley; when all are out, the one that stood empty longest comes back, if that was over ten minutes, nobody sees it and it is not one of the six on a plot. A referee with a folder for it writes down from time to time where everything stands (`rides-<n>.json`), so a new version of the game hardly moves a thing.
- The drawn water is flat: boats rock and jump by numbers, there are no real waves. Nobody can swing on a hanging rope. Grass out there does not bend away from the feet as it does in the valley, and distant trees are drawn in a much simpler shape.
- Night is not built. The lighter shows best in the shade and in the caves.

- Sunvale is a walking game. It has no wall-running, mid-air boost or launch momentum, and neither does the original.
- A page can turn the screen by itself only where the browser allows it (Android). iPhones, and browsers inside other apps, do not: there the page itself lies on its side whenever the phone is held upright, from the first moment and without a word (`src/sideways.js`). iPhones need iOS 16.4 or later. Not tried on a real iPhone yet.
- Checked in Chrome with software drawing. Speed on real graphics cards and phones is not measured yet, and controllers were only simulated.
