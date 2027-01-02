# sunvale_land

Whose each plot of Sunvale is, who rents it until when, and what it is offered for. Solana **Devnet** and test SOL only. On Devnet since 2 January 2027; it has not been looked at by anybody outside the project.

- `program/src/lib.rs`: what can be done, and by whom. `state.rs`: what is written down, and the hard limits.
- `trials/`: everything it is put through, in a small Solana inside the test.
- Page and server read and write for it with `v3/src/game/deeds.js`; `v3/server/registry.js` reads the plots.

Whoever holds a plot can also pay the game for a building (`build`). The contract keeps a receipt for it: the fingerprint of the building, who paid, for which plot, how much and when. Each fingerprint is paid for once by one builder, and the game builds nothing without its receipt. Receipts are never closed. Since buildings are NFTs ([sunvale_building](../building/README.md)) the game does not use this any more.

Three rules stand above all others: a plot with an owner changes hands only by that owner's offer or signature, and no admin can touch it; until the last paid second a rented plot stays with its guest; nobody pays more than they said, or for anything else than what they saw.

Money never stays in the contract. Of a deal between two players 2.5 % goes to the purse of the game, out of what the seller gets; the buyer pays what was shown. If the purse could not take so little, the seller gets all of it, so an empty purse holds up no deal. What the game sells itself goes to its purse as a whole. There is no way to close or delete a plot. The admin makes new plots, prices those that are still the game's, names the purse its sales go to, and can pause everything that is paid. Admin and purse are always two different wallets.

A pause is for emergencies. It also stops a guest from staying longer: what is paid for stays theirs to its end, but a rent that runs out in a pause is over, and afterwards the plot is free for anybody. Offers, taking them back and giving away go on. An account that belongs to this program can sell nothing, as money would lie there for ever; any other seller is paid in full, or the deal is off as a whole. Whoever holds the upgrade key of the program can replace it, as with every program on Solana whose key was not given up.

## Build and test
Rust 1.97, Agave 4.5 (`cargo-build-sbf`), Anchor 1.2.2.

    cargo-build-sbf --manifest-path program/Cargo.toml --features no-log-ix-name
    cargo test -p trials
    RUNS=4000 STEPS=400 SEED=7 cargo test -p trials --test hostile chance -- --nocapture
    cargo test -p trials --test cost -- --nocapture
    anchor idl build -p sunvale_land -o sunvale_land.json
    bash weaken.sh    # takes one rule after the other away; the tests must notice each time

`cargo test -p trials --test papers -- --nocapture` prints what `v3/tests/deeds.test.js` compares with.

`trials/day.mjs` plays a day of land against a real validator **on this computer**, through `deeds.js` and `registry.js`. It refuses any other address:

    solana-test-validator --bind-address 127.0.0.1 --mint <address of a throwaway key>
    # deploy as below with http://127.0.0.1:8899 and the throwaway key, then
    node trials/day.mjs http://127.0.0.1:8899 <throwaway key file>

## Deploy
Only after outside reviewers have said yes. You need the key file of the program (`PROGRAM_KEY`; the one that a build writes to `target/deploy` is another one and worth nothing), a wallet file with test SOL (`ADMIN_KEY`) and a Devnet RPC (`RPC`).

    solana -u $RPC genesis-hash        # Devnet: EtWTRABZaYq6iMfeYKouRu166VU2xqa1wcaWoxPkrZBG
    solana -u $RPC rent 253256         # what the program will cost, today
    solana-keygen pubkey $PROGRAM_KEY  # must be 4XuKUAU3Sc39LAyc5K2K728X3Gt9vNhr6VHwJGffizfp
    solana -u $RPC -k $ADMIN_KEY program deploy --program-id $PROGRAM_KEY target/deploy/sunvale_land.so

Then `say.initialize` and `say.make` from `deeds.js`, signed by the same wallet, with another wallet as the purse. Only whoever holds the upgrade key can do the first. For an upgrade that is larger than what is there: `solana program extend` first.

## What it costs
Every deed takes 6,000 to 23,000 compute units. Devnet asked 2,575 lamports a byte in January 2027: 0.0006 SOL for a plot or a receipt, about 0.65 SOL for the program of 253 kB. At the older price of 6,960, which a validator of your own still asks, it is 0.0017 and 1.76 SOL. An upgrade needs as much again for a moment and gives it back.
