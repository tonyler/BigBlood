//! Every instruction by every wrong signer, in every wrong state, and with every account that is not the right one.

use solana_account::Account;
use solana_instruction::Instruction;
use trials::*;

const PRIZES: [u64; 2] = [SOL, SOL / 2];

/// A night on its way. Players 0 and 1 have a wallet, player 2 a ticket; 0 won, 2 came second.
#[derive(Clone, Copy, PartialEq, Debug)]
enum At {
    Nowhere,
    Open,
    OpenOver,
    Started,
    StartedOver,
    Wait,
    Claims,
    OnePaid,
    AllPaid,
    Over,
    Closed,
}
const ALL: [At; 11] = [At::Nowhere, At::Open, At::OpenOver, At::Started, At::StartedOver, At::Wait, At::Claims, At::OnePaid, At::AllPaid, At::Over, At::Closed];

fn reach(at: At) -> (Stage, Address) {
    let mut s = Stage::new();
    let n = night_at(who(HOST), 1);
    if at == At::Nowhere {
        return (s, n);
    }
    if at == At::Open || at == At::OpenOver {
        s.open(&PRIZES);
        s.go(&[add(who(SERVER), n, T0, &[(player(0), true), (player(1), true), (player(2), false)])]).unwrap();
    } else {
        s.started(&PRIZES, 2, 1);
    }
    match at {
        At::OpenOver | At::StartedOver => s.to(T0 + DAY),
        At::Open | At::Started => (),
        _ => {
            s.result(n, &[(0, 1), (2, 2)]).unwrap();
            let x = s.night(n).unwrap();
            s.to(if at == At::Wait { s.now() } else if at == At::Over { x.claim_until } else { x.dispute_until });
            if matches!(at, At::OnePaid | At::AllPaid | At::Closed) {
                s.go(&[pay(n, 0, player(0))]).unwrap();
            }
            if matches!(at, At::AllPaid | At::Closed) {
                s.go(&[claim(player(2), n, 1, who(FRESH))]).unwrap();
            }
            if at == At::Closed {
                s.go(&[close(n, who(HOST))]).unwrap();
            }
        }
    }
    (s, n)
}

/// Name, the instruction, where it works, and which of its accounts signs for it.
type Row = (&'static str, Instruction, &'static [At], Option<usize>);
fn rows(s: &Stage, n: Address) -> Vec<Row> {
    let (a, v, h) = (who(ADMIN), who(SERVER), who(HOST));
    let any: &[At] = &ALL;
    vec![
        ("propose_admin", propose(a, who(ADMIN2)), any, Some(1)),
        ("set_server", set_server(a, who(SERVER2)), any, Some(1)),
        ("set_limits", set_limits(a, SOL, 60, DAY), any, Some(1)),
        ("set_paused", set_paused(a, true), any, Some(1)),
        ("create_night", create(h, 1, &PRIZES, 2, s.now() + DAY), &[At::Nowhere, At::Closed], Some(2)),
        ("add_players", add(v, n, T0, &[(player(7), true)]), &[At::Open], Some(2)),
        ("start_night", start(v, n, T0), &[At::Open], Some(2)),
        ("submit_result", submit(v, n, T0, 0, &[(1, 1)]), &[At::Started], Some(2)),
        ("stop_result", stop(h, n, 0), &[At::Wait], Some(1)),
        ("claim", claim(player(2), n, 1, who(FRESH)), &[At::Claims, At::OnePaid], Some(2)),
        ("claim with a wallet", claim(player(0), n, 0, who(FRESH)), &[At::Claims], Some(2)),
        ("pay", pay(n, 0, player(0)), &[At::Claims], None),
        ("cancel_night", cancel(h, n), &[At::Open, At::OpenOver], Some(1)),
        ("call_off", call_off(v, n, T0, h), &[At::Open, At::OpenOver, At::Started, At::StartedOver], Some(2)),
        ("refund_expired", refund(n, h), &[At::OpenOver, At::StartedOver], None),
        ("close_night", close(n, h), &[At::AllPaid, At::Over], None),
    ]
}
fn watched(n: Address) -> Vec<Address> {
    let mut all = vec![config_at(), n, night_at(who(HOST2), 1), who(FRESH), who(99)];
    all.extend([ADMIN, SERVER, HOST, HOST2, STRANGER, ADMIN2, SERVER2].map(who));
    all.extend((0..8).map(player));
    all
}

#[test]
fn in_every_state_only_what_belongs_there() {
    let mut tried = 0;
    for at in ALL {
        let (mut s, n) = reach(at);
        let look = s.look(&watched(n));
        for (name, ix, works, _) in rows(&s, n) {
            let got = s.go(&[ix]);
            assert_eq!(got.is_ok(), works.contains(&at), "{name} at {at:?}: {got:?}");
            if got.is_err() {
                assert!(s.look(&watched(n)) == look, "{name} at {at:?} failed and still changed something");
            }
            s.back(&look);
            tried += 1;
        }
    }
    println!("{tried} pairs of instruction and state");
}

#[test]
fn nobody_signs_for_somebody_else() {
    let people: Vec<Address> = [ADMIN, SERVER, HOST, HOST2, STRANGER, ADMIN2, SERVER2].map(who).into_iter().chain((0..4).map(player)).collect();
    let mut tried = 0;
    for at in ALL {
        let (mut s, n) = reach(at);
        let look = s.look(&watched(n));
        for (name, ix, works, signer) in rows(&s, n) {
            let (Some(i), true) = (signer, works.contains(&at)) else { continue };
            // The right name without the signature.
            let mut bare = ix.clone();
            bare.accounts[i].is_signer = false;
            let got = s.go(&[bare]);
            // Without the signature the money of the host cannot be moved either, so Solana may be the one who says no.
            assert!(if name == "create_night" { got.is_err() } else { got == Err(NOT_SIGNED) }, "{name}: {got:?}");
            assert!(s.look(&watched(n)) == look);
            // Everybody else with their own signature.
            for p in people.iter().filter(|p| **p != ix.accounts[i].pubkey) {
                let mut theirs = ix.clone();
                theirs.accounts[i].pubkey = *p;
                let got = s.go(&[theirs]);
                let want = match name {
                    "create_night" => WRONG_SEEDS,
                    "claim" | "claim with a wallet" => cup(CupError::NotYours),
                    _ => cup(CupError::NotAllowed),
                };
                assert_eq!(got, Err(want), "{name} at {at:?}");
                assert!(s.look(&watched(n)) == look);
                tried += 1;
            }
        }
    }
    println!("{tried} wrong signers");
}

#[test]
fn no_account_can_be_swapped() {
    let mut tried = 0;
    for at in [At::Open, At::OpenOver, At::Started, At::Wait, At::Claims, At::Over, At::Nowhere] {
        let (mut s, n) = reach(at);
        // Somebody else's night of the same number, and the same bytes in accounts that do not belong to the contract.
        let other = night_at(who(HOST2), 1);
        s.go(&[create(who(HOST2), 1, &PRIZES, 2, s.now() + DAY)]).unwrap();
        let (theirs, copy) = (who(98), who(99));
        for (to, from, owner) in [(theirs, n, who(77)), (copy, n, id()), (who(97), config_at(), who(77)), (who(96), config_at(), id())] {
            if let Some(a) = s.svm.get_account(&from) {
                s.svm.set_account(to, Account { owner, ..a }).unwrap();
            }
        }
        let look = s.look(&watched(n));
        for (name, ix, works, _) in rows(&s, n) {
            if !works.contains(&at) {
                continue;
            }
            for i in 0..ix.accounts.len() {
                if ix.accounts[i].is_signer {
                    continue;
                }
                let right = ix.accounts[i].pubkey;
                // Where a winner sends the prize is theirs to say; that has a test of its own.
                if name.starts_with("claim") && i == 3 {
                    continue;
                }
                for wrong in [other, theirs, copy, who(97), who(96), config_at(), n, id(), SYSTEM, who(FRESH), who(STRANGER), program_data()] {
                    if wrong == right {
                        continue;
                    }
                    let mut lie = ix.clone();
                    lie.accounts[i].pubkey = wrong;
                    let got = s.go(&[lie]);
                    assert!(got.is_err(), "{name} at {at:?}: {wrong} in the place of account {i}");
                    assert!(s.look(&watched(n)) == look);
                    tried += 1;
                }
            }
        }
    }
    println!("{tried} swapped accounts");
}

#[test]
fn the_refusals_have_the_right_reason() {
    let (mut s, n) = reach(At::Claims);
    for (data, owner, want) in [(n, who(77), WRONG_OWNER), (n, id(), WRONG_SEEDS)] {
        let a = s.svm.get_account(&data).unwrap();
        s.svm.set_account(who(99), Account { owner, ..a }).unwrap();
        assert_eq!(s.go(&[pay(who(99), 0, player(0))]), Err(want.clone()));
        let c = s.svm.get_account(&config_at()).unwrap();
        s.svm.set_account(who(98), Account { owner, ..c }).unwrap();
        let mut lie = pay(n, 0, player(0));
        lie.accounts[0].pubkey = who(98);
        assert_eq!(s.go(&[lie]), Err(want));
    }
    assert_eq!(s.go(&[pay(config_at(), 0, player(0))]), Err(WRONG_KIND));
    assert_eq!(s.go(&[pay(n, 2, player(0))]), Err(cup(CupError::NoSuchSlot)));
    assert_eq!(s.go(&[pay(n, 255, player(0))]), Err(cup(CupError::NoSuchSlot)));
    assert_eq!(s.go(&[claim(player(0), n, 2, who(FRESH))]), Err(cup(CupError::NoSuchSlot)));
    assert_eq!(s.go(&[pay(n, 1, player(2))]), Err(cup(CupError::NotAWallet)));
    assert_eq!(s.go(&[pay(n, 0, who(STRANGER))]), Err(cup(CupError::NotYours)));
    assert_eq!(s.go(&[close(n, who(STRANGER))]), Err(cup(CupError::NotAllowed)));
}

#[test]
fn the_keys_of_the_settings_sign_for_themselves() {
    let mut s = Stage::bare();
    let mut ix = initialize(who(ADMIN), who(SERVER), SOL, WAIT, WEEK);
    ix.accounts[0].is_signer = false;
    assert!(s.go(&[ix]).is_err());
    assert_eq!(s.sol(config_at()), 0);

    let mut s = Stage::new();
    s.go(&[propose(who(ADMIN), who(ADMIN2))]).unwrap();
    let mut ix = accept(who(ADMIN2));
    ix.accounts[1].is_signer = false;
    assert_eq!(s.go(&[ix]), Err(NOT_SIGNED), "nobody is made admin without knowing");
    assert_eq!(s.go(&[accept(who(STRANGER))]), Err(cup(CupError::NotAllowed)));
    assert_eq!(s.config().admin.to_bytes(), who(ADMIN).to_bytes());
}
