# What BigBlood is, and where it goes

A light 3D place in the browser, on computers and phones, where small upright cartoon Huahuas roam one connected
world, meet friends and do silly things together. No campaign, no hunger, no grind, no quests one has to do.

## Decided

- **JavaScript and Three.js for everything.** One renderer, WebGL2 as the base. No other language, unless a
  measurement proves the need and the owner agrees.
- **The world is one piece**, 3200 m across and round, without loading screens. Metres; X east, Z south, Y up. The
  origin never moves. Things have a lasting number and a place in the world, never one relative to the camera.
- **The page is static** (GitHub Pages, relative addresses, nothing loaded from elsewhere). What counts is
  decided by the referee, [`v3/server/`](multiplayer-limits.md).
- **Rules know nothing of the picture**, so tests and the referee run them without graphics.
- **Joining needs a name, nothing else** (owner, 30 December 2026). No e-mail, no account. A wallet (Phantom) is only
  for owning land, for a game or a cup with an entry fee, for receiving a reward, and for keeping one's progress.

## How it looks

- Warm rolling green and gold hills, winding trails, round tree crowns, ponds, clear sky, layers of mountains. Each
  region has its own colours, all in one friendly cartoon style. Not low-poly for its own sake, not photorealistic.
- Detail goes where players see it. Budgets come first: see the speed rules in [AGENTS.md](../AGENTS.md). Aim:
  60 pictures a second on a good computer, 30 on an older Android. Neither is proven on real phones yet
  ([how to test](phone-test.md)).
- Original or licence-checked work only. The dog is a yellow cartoon Huahua after the logo of HUAHUA
  (chihuahua.wtf), as the owner asked, about half as tall as a human.
- Menus are paper and ink, set in Alegreya: quiet cream sheets with dark letters, plain sentences, no exclamation marks. Yellow
  marks what is chosen, green is the way on; what lies over the running game is dark as night. Each shop's sheet is painted
  like the sign over its door. No system fonts, no emoji, no rounded toy buttons.
- **The start screen is a game's title** (owner, 1 January 2027): the village itself with one's own dog in it, a big logo, a line that is new every
  time, and a short list of big buttons. Whoever has a name is in with one press. Nothing about looks there either. It is there at
  once; a loading screen comes only after Play, and only when the valley is not ready yet. A phone held upright shows all of it
  lying on its side from the start, and nothing asks anybody to turn it.
- **The start menu is like a console's** (owner, 1 January 2027): resume, a wallet with what one owns, teleport to the village, options, help,
  FAQ on a page of its own, exit to the title. No dressing there: looks change only in the styling shop, Fur & Thread, where most
  things stay free and a few will be paid for or limited. Who connects a wallet, here or on the title, keeps name, looks
  and the last place on every device; nobody needs one to play.
- **Driving on a phone** (owner, 1 January 2027): left thumb steers, right thumb has gas and brake, in every vehicle the same. What
  ends a ride is one touch, never a long press, and stands far from both thumbs at the top.
- **On a phone only the controls and the menu button stay on screen** (owner, 1 January 2027). Who is here and the voice chat are in the menu. What
  a game, a talk or a backpack needs shows while it is needed, a microphone while it is on, the list of players when the connection fails.
- Round puffy paws with cream toes and no claws; hidden while one walks with empty hands. Less motion for whoever asks for it.

![The valley](v3/valley.jpg)

## What there is

Valley, village, sea and islands, woods, jungle, farmland, desert with pyramids, high mountains, caves with cities, sunken cities
and a village in the sky; cars, planes, boats; things to carry, throw and eat; ropes and climbing; parkour, kart races,
sled runs with an avalanche behind, paintball and dodgeball, the Fetch Cup, Air Mail, Gone Fishing; Hide & Sniff and Who Ate the Pie? in the streets of the village; names, looks and voices nearby; the Town Howl, a theatre with a stage for talks: dark in the rows, bright on the stage (owner), or for a quiz that a player wrote, chosen beforehand (owner), with its questions and who is ahead on a board over that stage. In detail: [`v3/README.md`](../v3/README.md).

**The village is a small town** (owner: "more like a central town"). Its middle is the fountain; from there Paw Lane and High Street
lead to a market square under an oak. Houses at the fountain and in the new streets have two floors: in five of them the rooms upstairs
are real, with stairs and balconies, the others show lived-in windows. New houses take the same walls, corners, windows and roofs
(`v3/src/world/walls.js`, `craft.js`, `upstairs.js`, `quarter.js`), so that a street looks as if built over many years by the same hands.

**Fetch Cup** starts at The Fetch Club on the market. One tennis ball, as big as a dog on paws and bigger than a buggy, and everybody
has the same one: what moves it is the same few rules in the same even ticks on the page and at the referee. On paws a kick is
held and let go, harder the longer it was held; a buggy pushes the ball with its nose and has a bottle of gas that fills up again.
Who plays is shown by a ring or a buggy in the colour of the team, blue or orange. Never fewer than a full team: dogs of the village fill up.

**Avalanche Run** starts at the Slippery Slope, the lodge at the market. It is a mountain, not a track: three wide runs between
walls of ploughed snow, spruces and rocks, with jumps, a frozen stream, short cuts through the wood and a few lit houses at the
bottom. The sleds have no engine. The hill pulls them, the paws push along when it is slow, and braking and leaning do the rest. The
snow behind keeps its own time: whoever is quick never meets it, whoever is slow is carried along by it and loses two seconds.
Being buried is a joke, never the end of the run, and never a way to win.

**Air Mail** starts at the Sunvale Post on the market: one round in a small plane, low over the village, the fields or the coast, for one
to six. The plane keeps to its round by itself; one steers it aside, up and down, and lets go of a parcel at the right moment. Points
count, not seconds: the nearer a parcel lands to where somebody waits, the more, and stamps in the air give a few on top. There are two
parcels to spare. Low is easy to aim and hard to fly; wind carries a parcel off. Nobody can crash: near houses and trees the plane is held up.

**Gone Fishing** is the calm one: no clock, no points, no house. Take a rod, hold the key and let go to cast, wait, and pull when the
float goes under, not when it only trembles. Then wind while the fish rests and let go while it pulls. Six fish live in each water: lakes,
the river, the sea and the lakes under the ground, one of them in each so seldom that it is a story. A book keeps which ones one has met
and the longest of each; Old Finn in the cabin knows something about all of them. Everybody nearby sees the line and the fish, and a seldom catch is told
in the valley. Nothing is sold and nothing is hurt: after a moment in the paw every fish goes back.

**Land.** 26 [plots](zoning/README.md) belong to whoever buys them. One book, kept by the referee, knows of each whether it is public,
offered by the game, offered by a player, owned or rented. The land office in the village buys, rents and offers, with 1000 play
tokens for everybody. Next, a contract on Solana's Devnet keeps who owns what, and the game only reads it (owner). In the [Studio](studio.md) owners
build whatever they like by telling Claude, with their own key: free shapes, not a fixed kit of walls and roofs (owner).

## What comes next

Each one is shipped alone.

1. **Prizes for Cup Nights** (owner): the night itself is there. Next its host can put a prize into a contract on the test network, and the contract pays the winners.
2. **Still more players.** 40 fit in a valley and about 50 on each core of the server: see [what limits them](multiplayer-limits.md).
3. **Limits per player** for land, and what tokens can be earned with. Both are open.

Ideas for later, none of them assigned: a car for two where one steers and one works the pedals, standing on each
other's shoulders, a flashlight, a stage and karaoke, text chat, red-rock canyons, an enchanted wood, venues run by players.
