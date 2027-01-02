# sunvale_land

Whose each plot of Sunvale is, who rents it until when, and what it is offered for. Solana **Devnet** and test SOL only. On Devnet since 2 January 2027; it has not been looked at by anybody outside the project.

- `program/src/lib.rs`: what can be done, and by whom. `state.rs`: what is written down, and the hard limits.
- `trials/`: everything it is put through, in a small Solana inside the test.
- Page and server read and write for it with `v3/src/game/deeds.js`; `v3/server/registry.js` reads the plots.

Three rules stand above all others: a plot with an owner changes hands only by that owner's offer or signature, and no admin can touch it; until the last paid second a rented plot stays with its guest; nobody pays more than they said, or for anything else than what they saw.

Money never stays in the contract. There is no fee, and no way to close or delete a plot. The admin makes new plots, prices those that are still the game's, names the purse its sales go to, and can pause buying and renting. Admin and purse are always two different wallets.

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
    solana -u $RPC rent 235493         # what the program will cost, today
    solana-keygen pubkey $PROGRAM_KEY  # must be 4XuKUAU3Sc39LAyc5K2K728X3Gt9vNhr6VHwJGffizfp
    solana -u $RPC -k $ADMIN_KEY program deploy --program-id $PROGRAM_KEY target/deploy/sunvale_land.so

Then `say.initialize` and `say.make` from `deeds.js`, signed by the same wallet, with another wallet as the purse. Only whoever holds the upgrade key can do the first.

## Land from the time of the play tokens
`early.mjs` is for the admin, by hand; the game never runs it. Without a key it only writes its list: every plot, and what would happen to it.

    node early.mjs land.json --key $ADMIN_KEY              # 1. before the switch: makes all plots, none on offer
    # LAND=chain, a fresh copy of land.json (curl http://127.0.0.1:8090/land on the server)
    node early.mjs land.json --switched                    # 2. look at the list
    node early.mjs land.json --switched --key $ADMIN_KEY   #    the game's plots go on offer, owners with a wallet get theirs
    # 3. again with a fresh copy now and then, until nothing waits
    node early.mjs land.json --switched --over --key $ADMIN_KEY   # the last day is over: who never showed a wallet loses the plot

It can be run as often as one likes. A plot that somebody still rents with tokens waits until that is over, so nothing of theirs is packed away. Who gets land needs a wallet that exists on Devnet, with a little test SOL in it. After `--over` was said once, say it each time, or those plots are taken off the market again. And never put a plot that had an owner in the old book back to no price by hand: then the old book would count for it again.

## What it costs
Every deed takes 6,000 to 21,000 compute units. Devnet asked 2,575 lamports a byte in January 2027: 0.00064 SOL for a plot, about 0.61 SOL for the program of 235 kB. At the older price of 6,960, which a validator of your own still asks, it is 0.0017 and 1.64 SOL. An upgrade needs as much again for a moment and gives it back.
