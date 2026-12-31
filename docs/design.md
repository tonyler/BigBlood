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
- **Joining needs a name, nothing else** (owner, 30 December 2026). No e-mail, no account. Only who owns land signs in,
  with a Keplr wallet; a wallet may also be asked for to enter some mini games or to receive tokens.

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
- Round puffy paws with cream toes and no claws; hidden while one walks with empty hands. Less motion for whoever asks for it.

![The valley](v3/valley.jpg)

## What there is

Valley, village, sea and islands, woods, jungle, desert with pyramids, high mountains, caves with cities, sunken cities
and a village in the sky; cars, planes, boats; things to carry, throw and eat; ropes and climbing; parkour, kart races,
paintball and dodgeball; names, looks and voices nearby. In detail: [`v3/README.md`](../v3/README.md).

## What comes next

Each one is shipped alone.

1. **Less desert:** half of it becomes farmland, with corn and other farms.
2. **A register of all land** a program can work with: public for ever; offered by the game; offered by players;
   owned and not offered; rented. Starts from [the plots](zoning/README.md).
3. **Land office** in the village: buy, rent, offer. Simple and safe. First with 1000 play tokens and buying from the game
   only, then the same on the Chihuahua **test** network. Limits per player are open.
4. **Studio:** players build on their land by telling an AI what they want, with their own key. Free shapes of
   their own, not a fixed kit of walls and roofs (owner); still sent as data, never as code, and checked by the server for
   size, place, weight and content. See [the idea](community-mcp.md). Building, changing and tearing down cost tokens, more for what is bigger and more
   complicated. When a rent ends the building is packed away for whoever built it, and the next one starts as he likes.
5. **Still more players.** 40 fit in a valley and about 50 on each core of the server: see [what limits them](multiplayer-limits.md).

Ideas for later, none of them assigned: a car for two where one steers and one works the pedals, standing on each
other's shoulders, a flashlight, a stage and karaoke, text chat, red-rock canyons, an enchanted wood, venues run by players.
