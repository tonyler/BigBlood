# sunvale_building

Every building of Sunvale, as an NFT. Solana **Devnet** and test SOL only. Nobody outside the project has looked at it yet; it needs that before it may ever touch real money.

The token is one of [Metaplex Core](https://github.com/metaplex-foundation/mpl-core) and lies in the wallet of whoever owns the building, so wallets and markets know what it is. Everything else is kept here, where everybody can read it:

| | |
| --- | --- |
| The record | title, plot, place on it, which way it looks, width, height and depth, who built it and when, when it was last changed, which version it is, and who may change it |
| The design | every single piece of it, compressed (`press` in `v3/src/game/works.js`), as large as it is |

- `program/src/lib.rs`: what can be done, and by whom. `state.rs`: what is written down, and the hard limits. `token.rs`: the few words with Metaplex Core.
- `trials/`: everything it is put through, in a small Solana inside the test, with the real programs of the land and of Metaplex beside it.
- Page and server read and write for it with `v3/src/game/buildings.js`; the office is `v3/server/buildings.js`, the button "Check on Solana" is `v3/src/proof.js`.

## Who may do what

| | Owner | On the owner's list | Anybody |
| --- | --- | --- | --- |
| Build on a plot one holds (own or rent) | ✓ | | |
| Change its pieces, move it on its plot | ✓ | ✓ | |
| Move it to another plot, pack it away | ✓ | | |
| Change the list (up to eight wallets) | ✓ | | |
| Sell or give the token, in any wallet or market | ✓ | | |
| Take it down for good | ✓ | | |
| Pack it away when its owner has lost the land | | | ✓ |

The list ends with a sale: whoever gets the building starts with an empty one. A building can be sold without the land and the land without the building; then it is packed away, and its owner can put it up on any plot of theirs.

Building, changing and moving also need the signature of the **office**, a key on the server of the game. It says: the pieces were read, they are no nonsense, there is room. With that key alone nobody can build, change, move or take anything; it only carries the pieces to the chain, and the fingerprint the owner signed decides whether they are the right ones. Taking down and the list need nobody but the owner, so they also work without the game. No admin can touch a building. The admin names purse and office and can pause what is paid for. Whoever holds the upgrade key can replace the program, as with every program on Solana whose key was not given up; the same is true of Metaplex Core.

## Money

The price goes to the purse of the game in the same transaction, never more than was signed. Beside it whoever builds lays down the deposit that Solana asks for room, and a little for carrying the pieces. A design of 4,000 bytes asked for 0.016 SOL in January 2027. The deposit comes back when the building is taken down, or when a new design takes the place of the old one: each to whoever laid it down. Metaplex takes 0.0015 SOL for each new token, and that is gone.

## Build and test
Rust 1.97, Agave 4.5 (`cargo-build-sbf`), Anchor 1.2.2.

    cargo-build-sbf --manifest-path program/Cargo.toml --features no-log-ix-name
    cargo test -p trials
    bash weaken.sh    # takes one rule after the other away; the tests must notice each time

`trials/day.mjs` plays a day of building against a real validator **on this computer**, with the whole office behind it. It refuses any other address. The validator needs the programs of the land and of Metaplex Core, and the throwaway key as the one that may upgrade ours:

    solana-test-validator --bind-address 127.0.0.1 --mint <address of a throwaway key> --bpf-program CoREENxT6tW1HoK8ypY1SxRMZTcVPm7R94rH4PZNhX7d core.so \
      --upgradeable-program 4XuKUAU3Sc39LAyc5K2K728X3Gt9vNhr6VHwJGffizfp land.so <address> --upgradeable-program BaZUtHWkUzc7JQFb7hVzAiNhttr5X5J9sgc19YAAHu7e building.so <address>
    node trials/day.mjs http://127.0.0.1:8899 <throwaway key file>

## Deploy
As for the [land](../land/README.md), with the key file of this program (`BaZUtHWkUzc7JQFb7hVzAiNhttr5X5J9sgc19YAAHu7e`); 344 kB, about 0.9 test SOL. Then `say.initialize` from `v3/src/game/buildings.js`, signed by the same wallet: the purse, the office (`land.buildings.key` in `/health` of the server, made on its first start) and the address under which the server answers for the tokens, ending in `/building/`. The office needs a little test SOL of its own for carrying; `/health` says when it runs low.

Before mainnet: an audit by somebody outside, an upgrade key that more than one person holds, and a word from the owner of the game.
