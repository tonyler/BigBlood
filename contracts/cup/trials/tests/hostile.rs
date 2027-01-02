//! People who want money that is not theirs, or who want nobody to get any.

use solana_account::Account;
use solana_instruction::{AccountMeta, Instruction};
use trials::*;

const PRIZES: [u64; 2] = [SOL, SOL / 2];

fn claimable(wallets: usize, tickets: usize) -> (Stage, Address) {
    let mut s = Stage::new();
    let n = s.started(&PRIZES, wallets, tickets);
    s.result(n, &[(0, 1), (1, 2)]).unwrap();
    s.to(s.now() + WAIT);
    (s, n)
}

// --- a winner who sends the prize to odd places

#[test]
fn a_prize_goes_to_ordinary_accounts_only() {
    let (mut s, n) = claimable(0, 2);
    let other = night_at(who(HOST2), 1);
    s.go(&[create(who(HOST2), 1, &PRIZES, 2, s.now() + DAY)]).unwrap();
    let token = Account { lamports: SOL, data: vec![0; 165], owner: who(77), ..Account::default() };
    s.svm.set_account(who(99), token).unwrap();
    for bad in [n, other, config_at(), id(), program_data()] {
        assert!(s.go(&[claim(player(0), n, 0, bad)]).is_err(), "{bad}");
    }
    for bad in [n, other, config_at(), who(99), program_data()] {
        assert_eq!(s.go(&[claim(player(0), n, 0, bad)]).map_err(|e| e == NOT_SYSTEM || e == No::Code(2040)), Err(true), "{bad}");
    }
    // The clock, and the program of Solana itself.
    for bad in [SYSTEM, "SysvarC1ock11111111111111111111111111111111".parse().unwrap()] {
        assert!(s.go(&[claim(player(0), n, 0, bad)]).is_err());
    }
    assert_eq!(s.night(n).unwrap().remaining, SOL * 3 / 2);
    // An account of nobody, one with money, the winner's own key, the host and the one who pays the fee are all fine.
    for good in [who(FRESH), who(STRANGER), player(0), who(HOST), who(PAYER)] {
        let look = s.look(&[n, config_at(), good]);
        let before = s.sol(good);
        s.go(&[claim(player(0), n, 0, good)]).unwrap();
        assert_eq!(s.sol(good) + if good == who(PAYER) { 10_000 } else { 0 }, before + SOL);
        s.back(&look);
    }
}

#[test]
fn one_winner_who_cannot_be_paid_holds_up_nobody() {
    let (mut s, n) = claimable(2, 0);
    // The wallet of the first now belongs to some program.
    s.give(player(0), SOL);
    s.go(&[assign(player(0), who(77))]).unwrap();
    assert_eq!(s.go(&[pay(n, 0, player(0))]), Err(NOT_SYSTEM));
    s.go(&[pay(n, 1, player(1))]).unwrap();
    // The key still signs, so the prize can go somewhere else.
    let look = s.look(&[n, config_at(), who(FRESH), who(HOST)]);
    s.go(&[claim(player(0), n, 0, who(FRESH))]).unwrap();
    assert_eq!(s.sol(who(FRESH)), SOL);
    s.back(&look);
    s.to(s.night(n).unwrap().claim_until);
    s.go(&[close(n, who(HOST))]).unwrap();
    assert_eq!((s.sol(n), s.sol(who(HOST))), (0, 1000 * SOL - SOL / 2));
}

#[test]
fn keys_that_nobody_has_can_stand_on_the_list() {
    // The program, its data, the clock, another night: whatever the server lists, the others get theirs.
    let odd: Vec<Address> = vec![id(), program_data(), config_at(), night_at(who(HOST2), 1), "SysvarC1ock11111111111111111111111111111111".parse().unwrap(), loader()];
    let mut s = Stage::new();
    let n = s.open(&[SOL, SOL, SOL / 2, SOL / 2, SOL / 2, SOL / 2, SOL / 2]);
    s.go(&[create(who(HOST2), 1, &PRIZES, 2, T0 + DAY)]).unwrap();
    let list: Vec<_> = odd.iter().copied().chain([player(0)]).map(|k| (k, true)).collect();
    s.go(&[add(who(SERVER), n, T0, &list)]).unwrap();
    s.go(&[start(who(SERVER), n, T0)]).unwrap();
    s.result(n, &(0..7).map(|i| (i, i + 1)).collect::<Vec<_>>()).unwrap();
    s.to(s.now() + WAIT);
    for (i, k) in odd.iter().enumerate() {
        assert!(s.go(&[pay(n, i as u8, *k)]).is_err());
    }
    s.go(&[pay(n, 6, player(0))]).unwrap();
    assert_eq!(s.sol(player(0)), SOL / 2);
    s.to(s.night(n).unwrap().claim_until);
    s.go(&[close(n, who(HOST))]).unwrap();
    assert_eq!(s.sol(who(HOST)), 1000 * SOL - SOL / 2);
}

#[test]
fn a_ticket_is_worth_nothing_for_other_prizes_or_nights() {
    let (mut s, n) = claimable(0, 2);
    assert_eq!(s.go(&[claim(player(0), n, 1, who(FRESH))]), Err(cup(CupError::NotYours)));
    let other = night_at(who(HOST2), 1);
    s.go(&[create(who(HOST2), 1, &PRIZES, 2, s.now() + DAY)]).unwrap();
    assert_eq!(s.go(&[claim(player(0), other, 0, who(FRESH))]), Err(cup(CupError::NoSuchSlot)));
    let born = s.now();
    s.go(&[add(who(SERVER), other, born, &[(player(5), false), (player(6), false)])]).unwrap();
    s.go(&[start(who(SERVER), other, born)]).unwrap();
    s.result(other, &[(0, 1)]).unwrap();
    s.to(s.now() + WAIT);
    assert_eq!(s.go(&[claim(player(0), other, 0, who(FRESH))]), Err(cup(CupError::NotYours)));
}

// --- a host who wants the money back, or the players to play for nothing

#[test]
fn a_host_cannot_swap_the_night_under_the_server() {
    // The host makes a night with big prizes, and the server signs for that one. Before its transactions arrive, the
    // host takes it back and makes one with the same number and small prizes.
    let mut s = Stage::new();
    let (h, v, n) = (who(HOST), who(SERVER), night_at(who(HOST), 1));
    s.go(&[create(h, 1, &[5 * SOL], 2, T0 + DAY)]).unwrap();
    // In the very same second it cannot be taken back: two nights would not be told apart.
    assert_eq!(s.go(&[cancel(h, n)]), Err(cup(CupError::TooEarly)));
    assert_eq!(s.go(&[call_off(v, n, T0, h)]), Err(cup(CupError::TooEarly)));
    assert_eq!(s.go(&[create(h, 2, &[5 * SOL], 2, T0 + DAY), cancel(h, night_at(h, 2))]), Err(cup(CupError::TooEarly)));
    s.to(T0 + 1);
    s.go(&[cancel(h, n), create(h, 1, &[SOL / 100], 2, T0 + DAY)]).unwrap();
    assert_eq!(s.night(n).unwrap().created_at, T0 + 1);
    let other = Err(cup(CupError::OtherNight));
    assert_eq!(s.go(&[add(v, n, T0, &[(player(0), true), (player(1), true)])]), other);
    s.go(&[add(v, n, T0 + 1, &[(player(0), true), (player(1), true)])]).unwrap();
    assert_eq!(s.go(&[start(v, n, T0)]), other);
    s.go(&[start(v, n, T0 + 1)]).unwrap();
    assert_eq!(s.go(&[submit(v, n, T0, 0, &[(0, 1)])]), other);
    s.to(T0 + 2);
    assert_eq!(s.go(&[call_off(v, n, T0, h)]), other);
}

#[test]
fn a_night_that_began_cannot_be_taken_back_by_the_host() {
    let mut s = Stage::new();
    let (h, n) = (who(HOST), s.started(&PRIZES, 2, 0));
    let no = |r: Result<u64, No>| assert!(r.is_err());
    for t in [T0 + 2, T0 + DAY - 1] {
        s.to(t);
        no(s.go(&[cancel(h, n)]));
        no(s.go(&[refund(n, h)]));
        no(s.go(&[close(n, h)]));
        no(s.go(&[call_off(h, n, T0, h)]));
    }
    // A result that stands cannot be got rid of, however often the host tries, also not after the end of the night.
    for stops in 0..4 {
        s.result(n, &[(0, 1)]).unwrap();
        no(s.go(&[refund(n, h)]));
        if stops < 3 {
            assert_eq!(s.go(&[stop(h, n, stops), refund(n, h)]), Err(cup(CupError::TooEarly)), "no stop and refund in one");
            s.go(&[stop(h, n, stops)]).unwrap();
            assert_eq!(s.go(&[stop(h, n, stops)]), Err(cup(CupError::WrongState)));
        }
    }
    no(s.go(&[stop(h, n, 3)]));
    s.to(s.night(n).unwrap().dispute_until);
    for ix in [refund(n, h), cancel(h, n), close(n, h), stop(h, n, 3)] {
        no(s.go(&[ix]));
    }
    s.go(&[pay(n, 0, player(0))]).unwrap();
    assert_eq!(s.sol(player(0)), SOL);
}

#[test]
fn a_host_who_spoils_the_own_wallet_harms_nobody() {
    let (mut s, n) = claimable(2, 0);
    let h = who(HOST);
    s.go(&[assign(h, who(77))]).unwrap();
    s.go(&[pay(n, 0, player(0)), pay(n, 1, player(1))]).unwrap();
    let (left, before) = (s.sol(n), s.sol(h));
    s.go(&[close(n, h)]).unwrap();
    assert_eq!((s.sol(n), s.sol(h)), (0, before + left));
    // An emptied wallet gets its money back too.
    let mut s = Stage::new();
    let n = s.started(&PRIZES, 2, 0);
    s.go_by(&[donate(h, who(STRANGER), s.sol(h) - 5000)], h).unwrap();
    assert_eq!(s.sol(h), 0);
    s.to(T0 + DAY);
    s.go(&[refund(n, h)]).unwrap();
    assert_eq!(s.sol(h), s.night_rent() + SOL * 3 / 2);
}

// --- a thief of the server's key

#[test]
fn the_servers_key_pays_nobody_who_is_not_on_the_list() {
    let mut s = Stage::new();
    let (v, h, n) = (who(SERVER), who(HOST), s.started(&PRIZES, 3, 0));
    // No more names, no number beyond the list, no sums, and no end but the one that pays the host.
    assert!(s.go(&[add(v, n, T0, &[(v, true)])]).is_err());
    assert!(s.result(n, &[(3, 1)]).is_err());
    for (ix, at) in [(call_off(v, n, T0, v), 3), (refund(n, v), 1), (close(n, v), 1)] {
        assert_eq!(ix.accounts[at].pubkey, v);
        assert!(s.go(&[ix]).is_err());
    }
    for ix in [set_server(v, v), set_limits(v, SOL, 60, DAY), set_paused(v, true), propose(v, v), stop(v, n, 0), cancel(v, n)] {
        assert_eq!(s.go(&[ix]), Err(cup(CupError::NotAllowed)));
    }
    // A false result has to wait, the host stops it, and a second one in its place is of no use to the same transaction.
    s.result(n, &[(2, 1)]).unwrap();
    assert!(s.go(&[submit(v, n, T0, 0, &[(1, 1)])]).is_err());
    assert_eq!(s.go(&[pay(n, 0, player(2))]), Err(cup(CupError::TooEarly)));
    s.go(&[stop(h, n, 0)]).unwrap();
    // What was sent before it was stopped does not count again.
    assert_eq!(s.go(&[submit(v, n, T0, 0, &[(2, 1)])]), Err(cup(CupError::OldResult)));
    // The admin takes the key away: from now on the thief can do nothing at all.
    s.go(&[set_server(who(ADMIN), who(SERVER2))]).unwrap();
    assert_eq!(s.go(&[submit(v, n, T0, 1, &[(2, 1)])]), Err(cup(CupError::NotAllowed)));
    s.go(&[submit(who(SERVER2), n, T0, 1, &[(0, 1)])]).unwrap();
    // A stop that the host sent for the first result does not hit the second one.
    assert_eq!(s.go(&[stop(h, n, 0)]), Err(cup(CupError::OldResult)));
    s.to(s.night(n).unwrap().dispute_until);
    s.go(&[pay(n, 0, player(0))]).unwrap();
    assert_eq!(s.sol(player(0)), SOL);
}

#[test]
fn the_admin_cannot_touch_a_pot() {
    let (mut s, n) = claimable(2, 1);
    let (a, before) = (who(ADMIN), s.sol(n));
    for ix in [cancel(a, n), call_off(a, n, T0, a), refund(n, a), close(n, a), stop(a, n, 0), pay(n, 0, a), claim(a, n, 0, a), submit(a, n, T0, 0, &[(1, 1)])] {
        assert!(s.go(&[ix]).is_err());
    }
    assert_eq!(s.sol(n), before);
}

// --- strangers

#[test]
fn a_closed_night_stays_closed() {
    let (mut s, n) = claimable(2, 0);
    let h = who(HOST);
    // Paid, closed, and filled again in the same transaction: there is nothing left that could be paid.
    let all = [pay(n, 0, player(0)), pay(n, 1, player(1)), close(n, h), donate(who(STRANGER), n, 3 * SOL)];
    for after in [pay(n, 0, player(0)), close(n, h), refund(n, h), claim(player(0), n, 0, who(FRESH))] {
        assert_eq!(s.go(&[&all[..], &[after]].concat()), Err(WRONG_OWNER));
    }
    s.go(&all).unwrap();
    let a = s.svm.get_account(&n).unwrap();
    assert!(a.owner == SYSTEM && a.data.is_empty());
    for after in [pay(n, 0, player(0)), close(n, h), refund(n, h), claim(player(0), n, 0, who(FRESH)), stop(h, n, 0), cancel(h, n)] {
        assert_eq!(s.go(&[after]), Err(WRONG_OWNER));
    }
    // The host may use the number again, and gets that money with it.
    let t = s.now();
    s.go(&[create(h, 1, &PRIZES, 2, t + DAY)]).unwrap();
    let x = s.night(n).unwrap();
    assert_eq!((x.state, x.roster.len(), x.winners.len(), x.remaining), (State::Open, 0, 0, SOL * 3 / 2));
    assert!(s.go(&[pay(n, 0, player(0))]).is_err());
}

#[test]
fn closing_twice_or_paying_after_it_in_one_transaction() {
    let (mut s, n) = claimable(2, 0);
    let h = who(HOST);
    s.to(s.night(n).unwrap().claim_until);
    let before = (s.sol(n), s.sol(h));
    assert!(s.go(&[close(n, h), close(n, h)]).is_err());
    assert!(s.go(&[close(n, h), pay(n, 0, player(0))]).is_err());
    assert_eq!((s.sol(n), s.sol(h)), before);
}

#[test]
fn one_account_in_two_places() {
    let (mut s, n) = claimable(1, 1);
    for (i, ix) in [pay(n, 0, player(0)), claim(player(1), n, 1, who(FRESH))].into_iter().enumerate() {
        for a in 0..ix.accounts.len() {
            for b in 0..ix.accounts.len() {
                // A winner who takes the prize to the own key is the one pair that is meant to work.
                if a == b || i == 1 && a == 3 && b == 2 {
                    continue;
                }
                let mut lie = ix.clone();
                lie.accounts[a].pubkey = ix.accounts[b].pubkey;
                let signs = lie.accounts[a].is_signer;
                lie.accounts[a].is_signer = false;
                let got = s.go(&[lie]);
                assert!(got.is_err(), "{i}: {a} is {b} ({signs})");
            }
        }
    }
}

#[test]
fn odd_bytes_are_refused() {
    let (mut s, n) = claimable(2, 0);
    let good = pay(n, 0, player(0));
    for data in [vec![], vec![0; 8], good.data[..7].to_vec(), good.data[..8].to_vec(), vec![255; 40]] {
        assert!(s.go(&[Instruction { data, ..good.clone() }]).is_err());
    }
    // The ways in that Anchor once had for its own purposes: descriptions of the program and events sent to itself.
    for tag in [0x0a69e9a778bcf440u64, 0x1d9acb512ea545e4] {
        for more in [0, 1, 40] {
            let data = [&tag.to_le_bytes()[..], &vec![0; more]].concat();
            let accounts = vec![ws(who(STRANGER)), w(who(FRESH)), r(SYSTEM), r(id())];
            assert!(s.go(&[Instruction { program_id: id(), accounts, data }]).is_err(), "{tag:x} {more}");
        }
    }
    // A list that says it is longer than it is, or longer than memory.
    let mut s = Stage::new();
    let n = s.open(&PRIZES);
    for len in [3u32, 1000, u32::MAX] {
        let mut ix = add(who(SERVER), n, T0, &[(player(0), true), (player(1), true)]);
        ix.data[16..20].copy_from_slice(&len.to_le_bytes());
        assert!(s.go(&[ix]).is_err());
    }
    // Too few accounts.
    for (ix, k) in [(add(who(SERVER), n, T0, &[(player(0), true)]), 2), (cancel(who(HOST), n), 1)] {
        assert!(s.go(&[Instruction { accounts: ix.accounts[..k].to_vec(), ..ix }]).is_err());
    }
    // Accounts that may not be written.
    let mut ix = cancel(who(HOST), n);
    ix.accounts[0] = AccountMeta::new_readonly(n, false);
    assert!(s.go(&[ix]).is_err());
    assert!(s.night(n).is_some());
}

#[test]
fn a_change_of_the_rent_holds_nobody_up() {
    // Cheaper than it was when the night was made.
    let (mut s, n) = claimable(2, 1);
    let mut rent = s.svm.get_sysvar::<solana_rent::Rent>();
    let once = rent.lamports_per_byte;
    rent.lamports_per_byte = 1;
    s.svm.set_sysvar(&rent);
    s.go(&[pay(n, 0, player(0)), claim(player(1), n, 1, who(FRESH)), close(n, who(HOST))]).unwrap();
    assert_eq!((s.sol(player(0)), s.sol(who(FRESH)), s.sol(n)), (SOL, SOL / 2, 0));

    // Dearer: Solana itself lets no account shrink that lies below the new least sum. Anybody can add what is missing,
    // then everything goes on, and the host gets it at the end. Going back whole needs nothing at all.
    let (mut s, n) = claimable(2, 1);
    rent.lamports_per_byte = once * 2;
    s.svm.set_sysvar(&rent);
    assert!(matches!(s.go(&[pay(n, 0, player(0)), pay(n, 1, player(1))]), Err(No::Other(_))));
    let look = s.look(&[n, config_at(), who(HOST), player(0), player(1)]);
    let missing = s.night_rent() - s.night(n).unwrap().deposit;
    s.go(&[donate(who(STRANGER), n, missing), pay(n, 0, player(0)), pay(n, 1, player(1)), close(n, who(HOST))]).unwrap();
    assert_eq!((s.sol(player(0)), s.sol(player(1)), s.sol(n)), (SOL, SOL / 2, 0));
    s.back(&look);
    s.to(s.night(n).unwrap().claim_until);
    s.go(&[close(n, who(HOST))]).unwrap();
    assert_eq!(s.sol(n), 0);
}
