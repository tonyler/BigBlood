# sunvale_land

Whose each plot of Sunvale is, who rents it until when, and what it is offered for. Solana **Devnet** and test SOL only. Not deployed.

- `program/src/lib.rs`: what can be done, and by whom. `state.rs`: what is written down, and the hard limits.
- `trials/`: everything it is put through, in a small Solana inside the test.
- Page and server read and write for it with `v3/src/game/deeds.js`; `v3/server/registry.js` reads the plots.

Three rules stand above all others: a plot with an owner changes hands only by that owner's offer or signature, and no admin can touch it; until the last paid second a rented plot stays with its guest; nobody pays more than they said, or for anything else than what they saw.

Money never stays in the contract. There is no fee, and no way to close or delete a plot. The admin makes new plots, prices those that are still the game's, names the purse its sales go to, and can pause buying and renting. Whoever holds the upgrade key of the program can replace it, as with every program on Solana whose key was not given up.

## Build and test
Rust 1.97, Agave 4.5 (`cargo-build-sbf`), Anchor 1.2.2.

    cargo-build-sbf --manifest-path program/Cargo.toml --features no-log-ix-name
    cargo test -p trials
    RUNS=4000 STEPS=400 SEED=7 cargo test -p trials --test hostile chance -- --nocapture
    cargo test -p trials --test cost -- --nocapture
    anchor idl build -p sunvale_land -o sunvale_land.json
    bash weaken.sh    # takes one rule after the other away; the tests must notice each time

`cargo test -p trials --test papers -- --nocapture` prints what `v3/tests/deeds.test.js` compares with.

## What it costs
Every deed takes 6,000 to 21,000 compute units. A plot needs a deposit of 0.00064 SOL, the program of 235 kB about 0.61 SOL (Devnet, January 2027).
