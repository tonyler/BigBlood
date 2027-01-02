# The prizes of a Cup Night

A small program for Solana's **Devnet**, with test SOL only. A host locks the whole pot before the evening begins. The game server says who plays and who came where. The program works out the prizes, keeps them until the winners have them, and gives the rest back to the host.

Program: `43GVZJtgcS2i7h8SWggbjQbnYDJSvdyUkoPFqYspYovG` · settings: `D6xikZKeKAqDw9sEci3b9sCyhpt4fxqTnYsR4ZiE4XPU`

It has not been looked at by anybody outside the project. It is not meant for real money.

## An evening

1. **Create.** The host's wallet locks the pot: one to eight prizes, 5 SOL at most together, 0.01 SOL at least each.
2. **List.** The server adds the players, 40 at most. A player is either a wallet or a *ticket*: a key kept by this browser for people without a wallet.
3. **Start.** Now the list stands, and the host can no longer take the night back.
4. **Result.** The server sends places, never sums. With equal places the prizes of the places they cover are shared (1, 1, 3); what cannot be divided stays with the host.
5. **Wait.** For a few minutes the host can stop a wrong result. That gives the host no money: the server sends a corrected one, or the pot goes back when the night runs out. After three stops the next result stands. Each stop makes the next wait four times as long, a day at most.
6. **Pay.** A winning wallet can be paid by anybody, but only to itself. A ticket signs where its prize goes.
7. **Close.** When everybody has been paid, or the time for it is over, anybody can close the night. The host gets what is left and the deposit of the account.

Whatever goes wrong, no pot needs the server or the admin to get out again: without a result anybody can send it back to the host after its last day, and with one anybody can pay the wallets and close it.

## Who can do what

| Who | Can | Cannot |
| --- | --- | --- |
| Host | create, cancel before the start, stop a result three times | change prizes, name winners, get the pot back once a result stands |
| Server | list players, start, hand in a result, call the evening off before there is one; with a new key also while a result of the old key can still be stopped | take back a result of its own, send money to anybody who is not on the list, change prizes |
| Winner | take the own prize, once, to any ordinary account | take another one |
| Anybody | pay winning wallets, send back what ran out, close what is done | choose where anything goes |
| Admin | change the server's key and the limits, stop new nights | touch a pot, stop prizes or ways back |
| Whoever may upgrade | replace the program, and with it every rule here | |

**A known limit.** The list is the server's word: the host agrees to the prizes and to the evening when the pot is locked, and is not asked again at the start. What that can cost is bound by the largest pot, 5 SOL of test money, and by the time in which the host can stop a result.

The limits stand in `program/src/state.rs`; the settings can only be stricter. So whoever holds the upgrade key has to be trusted, which is one more reason for Devnet only.

## Build

Versions: Rust 1.97.1, Agave 4.5.2 (`solana`, `solana-test-validator`), cargo-build-sbf 4.6.0, Anchor 1.2.2 (only for the IDL).

    cd contracts/cup
    cargo-build-sbf --manifest-path program/Cargo.toml     # target/deploy/sunvale_cup.so
    anchor idl build -p sunvale_cup                        # if you want the IDL; the game does not need it

With these versions and `Cargo.lock` as it is, the same sources give the same file, byte for byte, in any folder; that was checked with two builds on one computer.

The build also writes a key to `target/deploy/sunvale_cup-keypair.json`. **It is not the key of this program**; the real one is kept outside the repository. Nothing that a build writes and no key belongs into the repository.

## Test

Everything runs on your own computer, in a small Solana inside the test. Build first.

    cargo test --locked -p trials
    EVENINGS=12000 SEED=7 cargo test --locked -p trials --test evenings -- --nocapture
    cargo clippy --locked --all-targets -- -D warnings

| File in `trials/tests` | What it tries |
| --- | --- |
| `rules.rs` | every rule, and the seconds around every time |
| `who.rs` | every step in every state, signed by everybody else, with every account swapped |
| `hostile.rs` | people who mean harm |
| `evenings.rs` | a sample of evenings by chance beside a plain model of the rules, to the lamport; from every state a way out |
| `cost.rs` | size, deposits and computing units |
| `papers.rs` | writes down the samples for `v3/tests/pot.test.js` (`-- --ignored --nocapture`) |

These are trials, not a proof: times are tried at their edges and evenings by chance, not all there can be.

`trials/spoil.mjs` asks whether the trials would notice: it takes one rule after the other out of a copy of the program and expects that something fails each time. That takes hours; `--list` shows the rules.

    node trials/spoil.mjs <empty folder>

`trials/evening.mjs` plays one evening against a real validator **on this computer**, through `v3/src/game/pot.js`. It refuses any other address:

    solana-test-validator --bind-address 127.0.0.1 --reset --mint <address of a throwaway key>
    # deploy as below with http://127.0.0.1:8899, then
    node trials/evening.mjs http://127.0.0.1:8899 <throwaway key file>

## Deploy

You need the key file of the program (`PROGRAM_KEY`), a wallet file with test SOL that may upgrade it (`UPGRADE_KEY`), the address of the game server's key (`SERVER`, an address, not a file, and never the admin's own), and the address of a Devnet RPC (`RPC`, and the same as `CUP_RPC` in the environment for `admin.mjs`, so that it stands in no command). Deploying and setting up takes about 2 SOL at 6,960 lamports a byte; ask `solana rent <size of the file + 45> -u $RPC` for today's price. An upgrade needs about the same again for a moment and gives it back.

    export CUP_RPC=$RPC
    solana -u $RPC genesis-hash        # Devnet: EtWTRABZaYq6iMfeYKouRu166VU2xqa1wcaWoxPkrZBG
    solana -u $RPC -k $UPGRADE_KEY balance
    solana-keygen pubkey $PROGRAM_KEY  # must be the program's address from above
    sha256sum target/deploy/sunvale_cup.so

Then these two **in the same minute**. Only the key that may upgrade the program can set it up, so nobody can come first; but without settings nothing works.

    solana -u $RPC -k $UPGRADE_KEY program deploy --use-rpc --program-id $PROGRAM_KEY target/deploy/sunvale_cup.so
    node admin.mjs init $SERVER 5 300 7 $UPGRADE_KEY        # 5 SOL at most, 300 s to stop, 7 days to take a prize

Look at it:

    solana -u $RPC -k $UPGRADE_KEY program show 43GVZJtgcS2i7h8SWggbjQbnYDJSvdyUkoPFqYspYovG
    node admin.mjs show

If the deploy breaks off, its money is in a *buffer*: go on with the words it printed, or get it back with `solana -u $RPC -k $UPGRADE_KEY program close --buffers`. Those words are a key; do not put them anywhere.

`admin.mjs` ends in one of three ways. *Done* stands, even if it adds that it could not read the settings again. *Not done* changed nothing. *Not known yet* gives a reference: look with `node admin.mjs show` after a minute, and only then say it again. The same goes if it was broken off.

**Then an admin key of its own.** Setting up needs the key that may upgrade; afterwards that one is for upgrades only. Keep it apart, best on no computer that is online, and do all else with a second key (`ADMIN_KEY`), which has a little test SOL for fees. It takes the offer itself, so a typing error locks nobody out:

    node admin.mjs offer <address of the admin key> $UPGRADE_KEY
    node admin.mjs accept $ADMIN_KEY

**If the server's key is lost:** `node admin.mjs server <new address> $ADMIN_KEY`. The old one is worth nothing from that moment, also for nights that are on. A result that the old key handed in can be called off by the new one for as long as its host could stop it, and the whole pot goes back; so change the key at once. The game server does that by itself for every pot it knows, if the result is not the one it has written down. After that time nobody can. `pause` stops new nights and nothing else.

## From JavaScript

**The game keeps prizes switched off by default.** The server needs `PRIZES` set to the program address, `PRIZES_KEY` pointing to the private server key file, a writable and persistent `STATE_DIRECTORY` for `pots.json` and a connection to Devnet (`RPC`). The server key is for filing results and paying network fees. It must be separate from the admin and upgrade keys. Without these settings a Cup Night still works for points.

The host chooses prizes in the planner. The game checks what the host picked before the wallet opens and checks the signed transaction for the same pot and fee limits as a land purchase. The server saves the last full table after each game. After a restart or 90 seconds of silence from a valley it settles that table if there are scores, otherwise it calls the night off. Keep the server running through the claim period. It watches the result, resubmits after a stop and pays wallet prizes.

Guests need the same browser profile to collect under Wallet. The browser keeps a non-exportable signing key in IndexedDB and a reminder in local storage. Clearing that storage can lose a prize. Claims in the game need the server. There is no independent claim page or in-game button for stopping a result yet.

For the page, valley and prize desk together, run `node --test tests/cup.test.js tests/prizes.test.js tests/pot.test.js` in `v3`. These tests use an in-memory chain. The validator trial above checks the program separately.

Page and server use `v3/src/game/pot.js`, which needs no library; the head of the file says what there is. `chain.mjs` shows how the server signs and sends, `trials/evening.mjs` a whole evening. What to watch:

- **Read the night before you sign for it.** Every step of the server carries `born`, the second in which the night was made, and a result also `stops`. Take both from `readNight`. Then nothing that was signed for one night or one result fits another.
- **Before the start**, look whether the prizes, `plan` and `until` are what was agreed, and whether `until` leaves time for the evening. Begin to play when the start is confirmed, not when it is sent.
- **Before the list**, look at what lies there: the state is open, `least` is what was agreed, and nobody is on the list whom the server has not put there. `liesAt` tells whether an address is the one of this host and this number.
- **Write a result down before it is sent**, and watch the night until `stopUntil` has passed. A host may stop a right result too; then the same one has to be sent again, with the new `stops`.
- **Go by the clock of the chain** (the Clock sysvar), not by the one on the wall, and keep a few seconds away from every edge.
- **A ticket is worth its prize.** The page stores its key before anybody hears its address. Who loses the key loses the prize, and it goes back to the host.
- **Whoever pays the fee of a claim for others** looks at it first: one step and it is the claim, the payer is the server and the winner is not, the winner's signature is good, the night was read just now, and the prize is due and not paid. And only one for each prize until it is in or its blockhash is too old.
- **25 players** fit into one transaction. For more, send several.
- **At most ten winners.** When more are level at the end of the prizes, the server has to decide between them first; the contract refuses such a result.
- **Taking back and calling off** work from the second after the night was made.
- **A page signs a claim only through `claimToSign`**, which gives the bytes only if the transaction does this one claim to this one place. A claim must not carry a step for a priority fee: it would be refused too.
- **If a payment fails though everything looks right**, Solana may have raised the least sum of an account since the night was made. Anybody can send the night the difference; the host gets it back at the end.
- Do not send SOL to the address of a closed night or of the settings: nobody gets that back.
