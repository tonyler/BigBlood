# The Studio: what players build on their land

Whoever owns a plot, or has it for rent, opens the Studio at the land office or on the map, says what it shall be, how
large and where, and Claude builds it before their eyes, with **their own key**. What stands there can be changed the
same way, packed away, put up again or thrown away. Everybody in the world sees it a moment later, without a new page.

The panel goes step by step: **Examples** or **Ask Claude**, then **Place it** (drag it, or the arrows) and **Change it**, and
only then the wallet. Until then nobody else sees it. The plan is kept on the device (`v3/src/plans.js`) and
stays on the land for whoever planned it, in a yellow frame and without walls, also after the game was left and entered again. Every work is shown with a picture, which `v3/src/sketch.js` works out on the processor,
one after another, so that the valley behind it does not lose the graphics chip. The key has a page of its own, which opens when Claude needs one.

Claude builds through the player's own page, so the page has to stay open meanwhile; the studio need not. `v3/src/bell.js` rings when
it is ready: in the game, on the tab, and as a notification of the browser for whoever asked for one. Until then it keeps the screen on,
and whoever closes the page is asked once more. The wish is remembered on the device from the first moment. A phone may still put a page
to sleep that is out of sight for long; what Claude has not sent by then is lost.

## How it is made safe

- **Data, never a program.** A work is a list of pieces in numbers: `box`, `drum`, `ball`, `lathe`, `bar`, `board`, `stairs`,
  `seat` and `group`, painted with the paints of the valley. [`v3/src/game/works.js`](../v3/src/game/works.js) is the
  only reader. Shapes are free; no address, no text of code, no model file and no shader gets in.
- **The referee reads it again.** Pages are not believed: the office (`v3/server/land.js`) checks whose land it is, that
  the work stays on it, its number of pieces, walls and triangles, that no other work or neighbour is in the way, and the price.
  Pages and referee make the same walls from the same list.
- **The key stays in the browser.** The page speaks with Anthropic itself (`v3/src/builder.js`). The referee never sees the key,
  and it is only remembered if the player ticks the box for it.
- **Claude may look things up** before it builds: it searches the web and reads pages (Anthropic does that, a cent a search),
  and it looks at pictures, which the page (`v3/src/pictures.js`) fetches from Wikimedia Commons or else from Wikipedia. So
  Wikimedia hears what is searched for, but nothing about the player. A link in the wish is followed too. Up to three
  pictures of one's own can go along; they are drawn anew and small in the page, so what else the file tells (such as
  where it was taken) stays behind, and they go to Anthropic only. Nothing of a picture gets into the game.
- **How it should look and what is never built** is told to Claude together with the wish (`RULES` in `builder.js`). The page
  does not show those words, but they are not a secret: anyone can read them in their own browser. They cannot
  stop somebody who sends a list by hand, so the referee can be told to put a work away:
  `curl -X POST http://127.0.0.1:8090/land/away/w12`, on the server only.

## What it costs, in test SOL

| | |
| --- | --- |
| Something new | 0.01, and what its pieces cost: more for what is bigger and more detailed |
| Its height | nothing up to 10 m; above that every metre costs a little more than the one below it: 20 m add 0.012, 50 m 0.057, 100 m 0.172, 200 m 0.553, 600 m 4.077 |
| A change | 0.005, the new pieces, and a quarter of what is taken away; never more than building it anew |
| Moving, packing away, putting up again, taking down, the list | nothing but the fee of Solana, with a signature |

It is paid like land: the office reads the list, says the price and makes a paper, the page makes the same paper itself and compares,
and the wallet signs it. One signature does all of it: the money goes to the purse of the game, and the building becomes an **NFT** in
the wallet of whoever built it ([contract](../contracts/building/README.md)). On the chain lie its title, place, measures and every piece
of it, who built it and when. Solana asks for a deposit for that room, 0.005 to 0.03 SOL as a rule; the studio says how much. It comes
back when the building is taken down, except for about 0.002 SOL.

The building stands as soon as Solana has the payment. Its pieces follow within a minute or so, brought by the server, and until then they
are in the book of the office, which writes an order down before it is sent. So what was paid for also stands after a restart; if
the land is gone by then, it waits in the store.

**Who may change it**: the owner, and up to eight wallets the owner puts on its list (studio, "More"). They pay for what they change.
They cannot sell it, pack it away or take it down. **"Check on Solana"**, there and on the sheet of the plot, asks Solana itself and not
our server, and compares it piece for piece with what the game shows (`src/proof.js`).

The NFT can be sold or given away in any wallet, with or without the land. Whoever gets it finds it in their store in the studio.

When a rent ends, the building is packed away for whoever built it. The next one starts on empty land.

## Limits

**As high as one likes**, and higher costs more. The only end is 600 m up (`TOP` in `works.js`), on every plot: a little higher the planes fly,
and the mini games of the sky begin. What counts is the top of the highest piece, not the box round it. No single piece is
higher than 70 m, so towers are made of storeys. The widest and deepest is the plot itself.

Six works on a plot, 24 for one owner, and per work 1500 pieces and 450 walls (`MOST`, `STAND`, `HAVE`). How many
triangles a plot may show follows its size, at most 36,000. A plot far away shows plainer shapes, and one out of reach is
taken down again (`src/graphics/works.js`), so that the speed budgets hold with every street built up.

`node check/studio.mjs` in `v3/` plays all of it with a real referee and two real pages. Somebody who only knows the examples
answers in Claude's place, so nothing is billed.

## Not there yet

- Building from outside the game, with one's own AI agent (MCP). It would send the same lists to the same office.
- A list of what players find wrong, and somebody who looks at it.
