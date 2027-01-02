//! Every rule of the contract, to the second and to the lamport.

use trials::*;

const SHARES: [u64; 3] = [SOL, SOL / 2, SOL / 4];
fn tens(n: usize) -> Vec<u64> {
    vec![SOL / 100; n]
}

#[test]
fn only_who_may_replace_the_program_sets_it_up_and_only_once() {
    let mut s = Stage::bare();
    let good = initialize(who(ADMIN), who(SERVER), 5 * SOL, WAIT, WEEK);
    assert_eq!(s.go(&[initialize(who(STRANGER), who(STRANGER), SOL, WAIT, WEEK)]), Err(cup(CupError::NotAllowed)));
    // With data of another program in the place of ours, where the stranger is the one who may replace it.
    let mut theirs = s.svm.get_account(&program_data()).unwrap();
    theirs.data[13..45].copy_from_slice(who(STRANGER).as_ref());
    s.svm.set_account(who(99), theirs).unwrap();
    let mut lie = initialize(who(STRANGER), who(STRANGER), SOL, WAIT, WEEK);
    lie.accounts[3].pubkey = who(99);
    assert_eq!(s.go(&[lie.clone()]), Err(cup(CupError::NotAllowed)));
    lie.accounts[2].pubkey = who(99);
    assert_eq!(s.go(&[lie]), Err(No::Code(3008)));
    // A program nobody can replace any more.
    s.set_upgrader(None);
    assert_eq!(s.go(&[good.clone()]), Err(cup(CupError::NotAllowed)));
    s.set_upgrader(Some(who(ADMIN)));
    // Before that nothing works.
    assert_eq!(s.go(&[create(who(HOST), 1, &SHARES, 2, T0 + DAY)]), Err(NOT_THERE));
    // Somebody sends money there first: that does not stop it.
    s.go(&[donate(who(STRANGER), config_at(), SOL)]).unwrap();
    s.go(&[good.clone()]).unwrap();
    let c = s.config();
    assert_eq!((c.version, c.paused, c.max_pot, c.wait_seconds, c.claim_seconds, c.paid_total, c.paid_count), (2, false, 5 * SOL, WAIT, WEEK, 0, 0));
    assert_eq!((c.admin.to_bytes(), c.server.to_bytes(), c.pending_admin.to_bytes()), (who(ADMIN).to_bytes(), who(SERVER).to_bytes(), [0; 32]));
    assert!(s.go(&[good]).is_err());
}

#[test]
fn the_admin_stays_within_the_hard_limits() {
    let mut s = Stage::new();
    let a = who(ADMIN);
    let cases = [
        (5 * SOL, 60, DAY, true),
        (SOL / 100, DAY, 30 * DAY, true),
        (5 * SOL + 1, 300, DAY, false),
        (SOL / 100 - 1, 300, DAY, false),
        (0, 300, DAY, false),
        (u64::MAX, 300, DAY, false),
        (SOL, 59, DAY, false),
        (SOL, 0, DAY, false),
        (SOL, -1, DAY, false),
        (SOL, DAY + 1, DAY, false),
        (SOL, i64::MAX, DAY, false),
        (SOL, i64::MIN, DAY, false),
        (SOL, 300, DAY - 1, false),
        (SOL, 300, 30 * DAY + 1, false),
        (SOL, 300, i64::MAX, false),
        (SOL, 300, -DAY, false),
    ];
    for (pot, wait, claim, fine) in cases {
        let before = s.config();
        let got = s.go(&[set_limits(a, pot, wait, claim)]);
        assert_eq!(got.is_ok(), fine, "{pot} {wait} {claim}: {got:?}");
        let c = s.config();
        assert_eq!((c.max_pot, c.wait_seconds, c.claim_seconds), if fine { (pot, wait, claim) } else { (before.max_pot, before.wait_seconds, before.claim_seconds) });
        // The same limits stand at the beginning.
        let mut t = Stage::bare();
        assert_eq!(t.go(&[initialize(a, who(SERVER), pot, wait, claim)]).is_ok(), fine);
    }
    assert_eq!(s.go(&[set_server(a, SYSTEM)]), Err(cup(CupError::BadKey)));
    assert_eq!(s.go(&[set_server(a, a)]), Err(cup(CupError::BadKey)));
    let mut t = Stage::bare();
    assert_eq!(t.go(&[initialize(a, a, SOL, WAIT, DAY)]), Err(cup(CupError::BadKey)));
    assert_eq!(t.go(&[initialize(a, SYSTEM, SOL, WAIT, DAY)]), Err(cup(CupError::BadKey)));
}

#[test]
fn a_new_admin_has_to_say_yes() {
    let mut s = Stage::new();
    let (old, new) = (who(ADMIN), who(ADMIN2));
    assert_eq!(s.go(&[accept(new)]), Err(cup(CupError::NotAllowed)));
    s.go(&[propose(old, new)]).unwrap();
    assert_eq!(s.go(&[set_paused(new, true)]), Err(cup(CupError::NotAllowed)));
    assert_eq!(s.go(&[accept(who(STRANGER))]), Err(cup(CupError::NotAllowed)));
    // Taken back.
    s.go(&[propose(old, SYSTEM)]).unwrap();
    assert_eq!(s.go(&[accept(new)]), Err(cup(CupError::NotAllowed)));
    s.go(&[propose(old, new)]).unwrap();
    s.go(&[accept(new)]).unwrap();
    assert_eq!(s.go(&[set_paused(old, true)]), Err(cup(CupError::NotAllowed)));
    assert_eq!(s.go(&[propose(old, old)]), Err(cup(CupError::NotAllowed)));
    s.go(&[set_paused(new, true)]).unwrap();
    assert_eq!(s.go(&[accept(new)]), Err(cup(CupError::NotAllowed)));
    // The server's key never becomes the admin.
    s.go(&[propose(new, who(SERVER))]).unwrap();
    assert_eq!(s.go(&[accept(who(SERVER))]), Err(cup(CupError::BadKey)));
}

#[test]
fn a_night_locks_the_whole_pot_at_once() {
    let mut s = Stage::new();
    let (h, n) = (who(HOST), night_at(who(HOST), 1));
    let before = s.sol(h);
    s.go(&[create(h, 1, &SHARES, 2, T0 + DAY)]).unwrap();
    let pot: u64 = SHARES.iter().sum();
    assert_eq!(s.sol(n), s.night_rent() + pot);
    assert_eq!(s.sol(h), before - s.night_rent() - pot);
    let x = s.night(n).unwrap();
    assert_eq!((x.version, x.id, x.state, x.places, x.min_players, x.stops), (2, 1, State::Open, 3, 2, 0));
    assert_eq!((x.remaining, x.deposit, x.created_at, x.expires_at, x.plan), (pot, s.night_rent(), T0, T0 + DAY, PLAN));
    assert_eq!(x.host.to_bytes(), h.to_bytes());
    assert!(s.go(&[create(h, 1, &SHARES, 2, T0 + DAY)]).is_err(), "the same number twice");
    // Without the money there is no night.
    s.give(who(HOST2), pot);
    assert!(s.go(&[create(who(HOST2), 1, &SHARES, 2, T0 + DAY)]).is_err());
    assert_eq!((s.sol(who(HOST2)), s.sol(night_at(who(HOST2), 1))), (pot, 0));
}

#[test]
fn prizes_players_and_times_have_their_bounds() {
    let mut s = Stage::new();
    let (h, c) = (who(HOST), SOL / 100);
    let mut n = 0;
    let mut tries = |s: &mut Stage, prizes: &[u64], min, expires, want: Result<(), CupError>| {
        n += 1;
        assert_eq!(s.go(&[create(h, n, prizes, min, expires)]).map(|_| ()), want.map_err(cup), "{prizes:?} {min} {expires}");
    };
    let day = T0 + DAY;
    for good in [&[c][..], &[5 * SOL], &[SOL, SOL, SOL, SOL, SOL], &[c; 8], &[3 * SOL, SOL, SOL], &[5 * SOL - c, c]] {
        tries(&mut s, good, 2, day, Ok(()));
    }
    for bad in [&[][..], &[c - 1], &[SOL, c - 1], &[0, c], &[c, 0, c], &[c, c + 1], &[SOL, c, SOL], &[1], &[SOL, 1]] {
        tries(&mut s, bad, 2, day, Err(CupError::BadPrizes));
    }
    for big in [&[5 * SOL + 1][..], &[5 * SOL, c], &[u64::MAX], &[u64::MAX, u64::MAX], &[1 << 63, 1 << 63], &[SOL; 6]] {
        tries(&mut s, big, 2, day, Err(CupError::PotTooBig));
    }
    for (min, fine) in [(0, false), (1, false), (2, true), (40, true), (41, false), (255, false)] {
        tries(&mut s, &[c], min, day, if fine { Ok(()) } else { Err(CupError::BadPlayers) });
    }
    for (t, fine) in [(HOUR - 1, false), (HOUR, true), (14 * DAY, true), (14 * DAY + 1, false), (0, false), (-DAY, false), (i64::MAX - T0, false), (i64::MIN + 1, false)] {
        tries(&mut s, &[c], 2, T0 + t, if fine { Ok(()) } else { Err(CupError::BadExpiry) });
    }
    s.go(&[set_limits(who(ADMIN), SOL, WAIT, WEEK)]).unwrap();
    tries(&mut s, &[SOL], 2, day, Ok(()));
    tries(&mut s, &[SOL, c], 2, day, Err(CupError::PotTooBig));
}

#[test]
fn a_pause_stops_new_nights_and_nothing_else() {
    let pause = set_paused(who(ADMIN), true);
    let mut s = Stage::new();
    let n = s.open(&SHARES);
    s.go(&[pause.clone()]).unwrap();
    assert_eq!(s.go(&[create(who(HOST), 2, &SHARES, 2, T0 + DAY)]), Err(cup(CupError::Paused)));
    s.go(&[add(who(SERVER), n, T0, &[(player(0), true), (player(1), false)])]).unwrap();
    s.go(&[start(who(SERVER), n, T0)]).unwrap();
    s.result(n, &[(0, 1), (1, 2)]).unwrap();
    s.go(&[stop(who(HOST), n, 0)]).unwrap();
    s.result(n, &[(0, 1), (1, 2)]).unwrap();
    s.to(s.night(n).unwrap().dispute_until);
    s.go(&[pay(n, 0, player(0)), claim(player(1), n, 1, who(FRESH)), close(n, who(HOST))]).unwrap();
    for how in 0..3 {
        let mut s = Stage::new();
        let n = s.open(&SHARES);
        s.go(&[pause.clone()]).unwrap();
        match how {
            0 => s.go(&[cancel(who(HOST), n)]).unwrap(),
            1 => s.go(&[call_off(who(SERVER), n, T0, who(HOST))]).unwrap(),
            _ => {
                s.to(T0 + DAY);
                s.go(&[refund(n, who(HOST))]).unwrap()
            }
        };
        assert_eq!((s.sol(n), s.sol(who(HOST))), (0, 1000 * SOL));
    }
    s.go(&[set_paused(who(ADMIN), false)]).unwrap();
    s.go(&[create(who(HOST), 2, &SHARES, 2, s.now() + DAY)]).unwrap();
}

#[test]
fn the_list_of_players() {
    let mut s = Stage::new();
    let (n, v) = (s.open(&SHARES), who(SERVER));
    let bad = Err(cup(CupError::BadPlayer));
    assert_eq!(s.go(&[add(v, n, T0, &[])]), Err(cup(CupError::BadPlayers)));
    assert_eq!(s.go(&[add(v, n, T0, &[(SYSTEM, true)])]), bad);
    assert_eq!(s.go(&[add(v, n, T0, &[(n, false)])]), bad);
    assert_eq!(s.go(&[add(v, n, T0, &[(player(0), true), (player(0), false)])]), bad);
    s.go(&[add(v, n, T0, &[(player(0), true)])]).unwrap();
    assert_eq!(s.go(&[add(v, n, T0, &[(player(1), true), (player(0), false)])]), bad);
    assert_eq!(s.night(n).unwrap().roster.len(), 1, "half a call is no call");
    assert_eq!(s.go(&[start(v, n, T0)]), Err(cup(CupError::BadPlayers)), "two are needed");
    let many: Vec<_> = (1..41).map(|i| (player(i), i % 2 == 0)).collect();
    s.go(&[add(v, n, T0, &many[..25])]).unwrap();
    assert_eq!(s.go(&[add(v, n, T0, &many[25..])]), Err(cup(CupError::BadPlayers)), "41 are too many");
    s.go(&[add(v, n, T0, &many[25..39])]).unwrap();
    assert_eq!(s.go(&[add(v, n, T0, &many[39..])]), Err(cup(CupError::BadPlayers)));
    let x = s.night(n).unwrap();
    assert_eq!(x.roster.len(), 40);
    for (i, p) in x.roster.iter().enumerate() {
        assert_eq!((p.key.to_bytes(), p.wallet), (player(i).to_bytes(), i % 2 == 0));
    }
    s.go(&[start(v, n, T0)]).unwrap();
    assert_eq!(s.go(&[add(v, n, T0, &many[39..])]), Err(cup(CupError::WrongState)));
    assert_eq!(s.go(&[cancel(who(HOST), n)]), Err(cup(CupError::WrongState)));
}

#[test]
fn exactly_as_many_as_the_host_wanted() {
    let mut s = Stage::new();
    let (n, v) = (night_at(who(HOST), 3), who(SERVER));
    s.go(&[create(who(HOST), 3, &SHARES, 5, T0 + DAY)]).unwrap();
    let list: Vec<_> = (0..5).map(|i| (player(i), true)).collect();
    s.go(&[add(v, n, T0, &list[..4])]).unwrap();
    assert_eq!(s.go(&[start(v, n, T0)]), Err(cup(CupError::BadPlayers)));
    s.go(&[add(v, n, T0, &list[4..])]).unwrap();
    s.go(&[start(v, n, T0)]).unwrap();
}

#[test]
fn the_second_a_night_runs_out() {
    let end = T0 + DAY;
    let (v, h) = (who(SERVER), who(HOST));
    for (t, over) in [(end - 1, false), (end, true), (end + 1, true)] {
        let late = |r: Result<u64, No>| if over { assert_eq!(r, Err(cup(CupError::Expired))) } else { r.map(|_| ()).unwrap() };
        let back = |s: &mut Stage, n| {
            let r = s.go(&[refund(n, h)]);
            if over { r.map(|_| assert_eq!((s.sol(n), s.sol(h)), (0, 1000 * SOL))).unwrap() } else { assert_eq!(r, Err(cup(CupError::TooEarly))) }
        };
        let mut s = Stage::new();
        let n = s.open(&SHARES);
        s.to(t);
        late(s.go(&[add(v, n, T0, &[(player(0), true), (player(1), true)])]));
        back(&mut s, n);

        let mut s = Stage::new();
        let n = s.open(&SHARES);
        s.go(&[add(v, n, T0, &[(player(0), true), (player(1), true)])]).unwrap();
        s.to(t);
        late(s.go(&[start(v, n, T0)]));
        back(&mut s, n);

        let mut s = Stage::new();
        let n = s.started(&SHARES, 3, 0);
        s.to(t);
        back(&mut s, n);
        if !over {
            late(s.result(n, &[(0, 1)]));
            s.to(end + 100);
            assert_eq!(s.go(&[refund(n, h)]), Err(cup(CupError::WrongState)), "a result stands");
        }
        // After the end the host and the server can still give up.
        let mut s = Stage::new();
        let n = s.open(&SHARES);
        s.to(t);
        s.go(&[cancel(h, n)]).unwrap();
        let mut s = Stage::new();
        let n = s.started(&SHARES, 2, 0);
        s.to(t);
        s.go(&[call_off(v, n, T0, h)]).unwrap();
        assert_eq!(s.sol(h), 1000 * SOL);
    }
    let mut s = Stage::new();
    let n = s.started(&SHARES, 2, 0);
    s.to(end);
    assert_eq!(s.result(n, &[(0, 1)]), Err(cup(CupError::Expired)));
}

#[test]
fn the_second_the_wait_is_over() {
    for late in [-1, 0, 1] {
        let build = || {
            let mut s = Stage::new();
            let n = s.started(&SHARES, 1, 2);
            s.to(T0 + 500);
            s.result(n, &[(0, 1), (1, 2)]).unwrap();
            let x = s.night(n).unwrap();
            assert_eq!((x.dispute_until, x.claim_until, x.result), (T0 + 500 + WAIT, T0 + 500 + WAIT + WEEK, SCORES));
            s.to(x.dispute_until + late);
            (s, n)
        };
        let early = Err(cup(CupError::TooEarly));
        let (mut s, n) = build();
        let r = s.go(&[stop(who(HOST), n, 0)]);
        if late < 0 { r.map(|_| ()).unwrap() } else { assert_eq!(r, Err(cup(CupError::TooLate))) }
        let (mut s, n) = build();
        let (a, b) = (s.go(&[claim(player(1), n, 1, who(FRESH))]), s.go(&[pay(n, 0, player(0))]));
        let c = s.go(&[close(n, who(HOST))]);
        if late < 0 {
            assert_eq!((a, b, c), (early.clone(), early.clone(), early));
        } else {
            assert!(a.is_ok() && b.is_ok() && c.is_ok());
            assert_eq!((s.sol(who(FRESH)), s.sol(player(0)), s.sol(n)), (SOL / 2, SOL, 0));
        }
    }
}

#[test]
fn the_second_the_time_to_claim_is_over() {
    for late in [-1, 0, 1] {
        let mut s = Stage::new();
        let n = s.started(&SHARES, 1, 1);
        s.result(n, &[(0, 1), (1, 2)]).unwrap();
        s.to(s.night(n).unwrap().claim_until + late);
        if late < 0 {
            assert_eq!(s.go(&[close(n, who(HOST))]), Err(cup(CupError::TooEarly)));
            s.go(&[claim(player(1), n, 1, who(FRESH))]).unwrap();
            assert_eq!(s.go(&[close(n, who(HOST))]), Err(cup(CupError::TooEarly)), "one is still owed");
            s.go(&[pay(n, 0, player(0))]).unwrap();
        } else {
            assert_eq!(s.go(&[claim(player(1), n, 1, who(FRESH))]), Err(cup(CupError::TooLate)));
            assert_eq!(s.go(&[pay(n, 0, player(0))]), Err(cup(CupError::TooLate)));
        }
        s.go(&[close(n, who(HOST))]).unwrap();
        assert_eq!(s.sol(who(HOST)), 1000 * SOL - if late < 0 { SOL * 3 / 2 } else { 0 });
    }
}

#[test]
fn a_stopped_result_moves_no_money_and_leaves_time() {
    let mut s = Stage::new();
    let (n, h) = (s.started(&SHARES, 3, 0), who(HOST));
    let (money, end) = ((s.sol(n), s.sol(h)), T0 + DAY);
    s.result(n, &[(0, 1)]).unwrap();
    s.go(&[stop(h, n, 0)]).unwrap();
    let x = s.night(n).unwrap();
    assert_eq!((x.state, x.stops, x.winners.len(), x.result, x.result_by.to_bytes(), x.dispute_until, x.claim_until), (State::Started, 1, 0, [0; 32], [0; 32], 0, 0));
    assert_eq!((x.expires_at, x.roster.len()), (end, 3), "far enough away, it stays");
    assert_eq!((s.sol(n), s.sol(h)), money);
    for (at, want) in [(end - HOUR, end), (end - HOUR + 1, end + 1)] {
        let mut s = Stage::new();
        let n = s.started(&SHARES, 3, 0);
        s.to(at);
        s.result(n, &[(0, 1)]).unwrap();
        s.go(&[stop(h, n, 0)]).unwrap();
        assert_eq!(s.night(n).unwrap().expires_at, want);
    }
    // A result in the last second, stopped after the end.
    s.to(end - 1);
    s.result(n, &[(0, 1)]).unwrap();
    s.to(end + 100);
    s.go(&[stop(h, n, 1)]).unwrap();
    assert_eq!(s.night(n).unwrap().expires_at, end + 100 + HOUR);
    assert_eq!(s.go(&[refund(n, h)]), Err(cup(CupError::TooEarly)));
    s.result(n, &[(1, 1)]).unwrap();
    s.go(&[stop(h, n, 2)]).unwrap();
    // Three are enough: the fourth result stands.
    s.result(n, &[(2, 1), (1, 2)]).unwrap();
    assert_eq!(s.go(&[stop(h, n, 3)]), Err(cup(CupError::NoStopsLeft)));
    s.to(s.night(n).unwrap().dispute_until);
    s.go(&[pay(n, 0, player(2)), pay(n, 1, player(1)), close(n, h)]).unwrap();
    assert_eq!((s.sol(player(2)), s.sol(player(1)), s.sol(h)), (SOL, SOL / 2, 1000 * SOL - SOL * 3 / 2));
}

#[test]
fn the_wait_of_the_moment_counts() {
    let mut s = Stage::new();
    let n = s.started(&SHARES, 3, 0);
    s.go(&[set_limits(who(ADMIN), SOL / 100, 60, DAY)]).unwrap();
    s.result(n, &[(0, 1)]).unwrap();
    let t = s.now();
    s.go(&[set_limits(who(ADMIN), SOL / 100, DAY, 30 * DAY)]).unwrap();
    let x = s.night(n).unwrap();
    assert_eq!((x.dispute_until, x.claim_until, x.remaining), (t + 60, t + 60 + DAY, SOL * 7 / 4), "what stands stays as it is");
}

#[test]
fn every_stop_makes_the_next_wait_four_times_as_long() {
    // The wait of the settings, and what it comes to after none, one, two and three stops. Never more than a day.
    for (wait, want) in [(60, [60, 240, 960, 3840]), (WAIT, [300, 1200, 4800, 19_200]), (1350, [1350, 5400, 21_600, DAY]), (1351, [1351, 5404, 21_616, DAY]), (HOUR, [HOUR, 4 * HOUR, 16 * HOUR, DAY]), (DAY, [DAY; 4])] {
        let mut s = Stage::new();
        let n = s.started(&SHARES, 3, 0);
        s.go(&[set_limits(who(ADMIN), SOL, wait, WEEK)]).unwrap();
        for (stops, want) in (0u8..).zip(want) {
            s.result(n, &[(0, 1)]).unwrap();
            let x = s.night(n).unwrap();
            assert_eq!((x.stops, x.dispute_until, x.claim_until), (stops, s.now() + want, s.now() + want + WEEK), "{wait}");
            if stops < 3 {
                // Up to the last second of it the host can say no.
                s.to(x.dispute_until - 1);
                s.go(&[stop(who(HOST), n, stops)]).unwrap();
            }
        }
        let x = s.night(n).unwrap();
        s.to(x.dispute_until - 1);
        assert_eq!(s.go(&[pay(n, 0, player(0))]), Err(cup(CupError::TooEarly)));
        s.to(x.dispute_until);
        s.go(&[pay(n, 0, player(0))]).unwrap();
    }
    // However many stops there might be one day, the sums fail instead of turning round.
    assert!(sunvale_cup::wait_of(DAY, 255).is_err());
}

#[test]
fn a_prize_is_paid_once() {
    let mut s = Stage::new();
    let n = s.started(&SHARES, 2, 1);
    s.result(n, &[(0, 1), (2, 2), (1, 3)]).unwrap();
    s.to(s.now() + WAIT);
    let (take, send, twice) = (claim(player(2), n, 1, who(FRESH)), pay(n, 0, player(0)), Err(cup(CupError::AlreadyPaid)));
    let before = s.sol(n);
    assert_eq!(s.go(&[take.clone(), take.clone()]), twice);
    assert_eq!(s.go(&[send.clone(), send.clone()]), twice);
    assert_eq!(s.go(&[send.clone(), claim(player(0), n, 0, who(FRESH))]), twice);
    assert_eq!((s.sol(n), s.sol(who(FRESH))), (before, 0), "a failed transaction moves nothing");
    s.go(&[take.clone()]).unwrap();
    assert_eq!(s.go(&[take]), twice);
    s.go(&[send.clone()]).unwrap();
    assert_eq!(s.go(&[send]), twice);
    assert_eq!(s.go(&[claim(player(0), n, 0, who(FRESH))]), twice);
    let (c, x) = (s.config(), s.night(n).unwrap());
    assert_eq!((c.paid_total, c.paid_count, x.remaining), (SOL * 3 / 2, 2, SOL / 4));
    assert_eq!(s.go(&[close(n, who(HOST))]), Err(cup(CupError::TooEarly)));
    s.go(&[pay(n, 2, player(1)), close(n, who(HOST))]).unwrap();
    assert_eq!(s.sol(who(HOST)), 1000 * SOL - SOL * 7 / 4);
}

#[test]
fn ten_who_share_the_last_place_open_ten_empty_wallets() {
    for wallets in [10, 0] {
        let mut s = Stage::new();
        let n = s.started(&tens(1), wallets, 10 - wallets);
        s.result(n, &(0..10).map(|i| (i, 1)).collect::<Vec<_>>()).unwrap();
        s.to(s.now() + WAIT);
        for i in 0..10u8 {
            let to = if wallets > 0 { player(i as usize) } else { who(FRESH + i) };
            s.go(&[if wallets > 0 { pay(n, i, to) } else { claim(player(i as usize), n, i, to) }]).unwrap();
            assert_eq!(s.sol(to), SOL / 1000);
        }
        s.go(&[close(n, who(HOST))]).unwrap();
        assert_eq!(s.sol(who(HOST)), 1000 * SOL - SOL / 100);
    }
    // Seven before them, and three on the eighth and last place.
    let mut s = Stage::new();
    let n = s.started(&tens(8), 10, 0);
    let mut ranks: Vec<_> = (0..7).map(|i| (i, i + 1)).collect();
    ranks.extend([(7, 8), (8, 8), (9, 8)]);
    s.result(n, &ranks).unwrap();
    assert_eq!(s.night(n).unwrap().winners[7..].iter().map(|w| w.amount).collect::<Vec<_>>(), vec![SOL / 300; 3]);
    s.to(s.now() + WAIT);
    s.go(&(0..10).map(|i| pay(n, i, player(i as usize))).chain([close(n, who(HOST))]).collect::<Vec<_>>()).unwrap();
    assert_eq!(s.sol(who(HOST)), 1000 * SOL - 7 * SOL / 100 - SOL / 300 * 3, "what does not divide goes back");
}

#[test]
fn only_proper_rankings() {
    let mut s = Stage::new();
    let n = s.started(&SHARES, 12, 0);
    let bad: [&[(u8, u8)]; 14] = [
        &[],
        &[(0, 0)],
        &[(0, 2)],
        &[(0, 1), (1, 3)],
        &[(0, 1), (1, 1), (2, 2)],
        &[(0, 1), (1, 2), (2, 2), (3, 3)],
        &[(0, 1), (1, 2), (2, 3), (3, 4)],
        &[(0, 2), (1, 1)],
        &[(0, 1), (0, 2)],
        &[(0, 1), (0, 1)],
        &[(0, 1), (1, 2), (0, 3)],
        &[(12, 1)],
        &[(255, 1)],
        &[(0, 1), (1, 1), (2, 1), (3, 1), (4, 1), (5, 1), (6, 1), (7, 1), (8, 1), (9, 1), (10, 1)],
    ];
    for ranks in bad {
        assert_eq!(s.result(n, ranks), Err(cup(CupError::BadRanks)), "{ranks:?}");
    }
    s.result(n, &[(11, 1), (3, 2), (5, 2), (4, 2)]).unwrap();
    assert_eq!(s.night(n).unwrap().winners.iter().map(|w| (w.who, w.place, w.amount, w.paid)).collect::<Vec<_>>(), [(11, 1, SOL, false), (3, 2, SOL / 4, false), (5, 2, SOL / 4, false), (4, 2, SOL / 4, false)]);
}

/// The sums once more, worked out in another way, for every ranking there is.
#[test]
fn every_tie_of_every_shape() {
    let prizes_of = |places: usize, kind: u64| -> [u64; 8] { std::array::from_fn(|i| if i < places { SOL / 100 * (1 + kind * (7 - i as u64)) + kind * (11 - i as u64) } else { 0 }) };
    let (mut good, mut bad) = (0, 0);
    for places in 1..=8usize {
        for kind in 0..3 {
            let prizes = prizes_of(places, kind);
            let (p, pot) = sunvale_cup::pot_of(&prizes).unwrap();
            assert_eq!(p as usize, places);
            // Each bit says whether the next one shares the place of the one before.
            for n in 1..=11usize {
                for ties in 0..1u32 << (n - 1) {
                    let mut ranks: Vec<Rank> = vec![];
                    for i in 0..n {
                        let place = if i > 0 && ties >> (i - 1) & 1 == 1 { ranks[i - 1].place } else { i as u8 + 1 };
                        ranks.push(Rank { who: (i as u8 * 7 + 3) % 40, place });
                    }
                    let got = sunvale_cup::share(&prizes, places as u8, 40, &ranks);
                    if n > 10 || ranks[n - 1].place as usize > places {
                        assert!(got.is_err());
                        bad += 1;
                        continue;
                    }
                    let got = got.unwrap();
                    assert_eq!(got.len(), ranks.len(), "nobody is left out, and nobody comes in");
                    for (r, g) in ranks.iter().zip(&got) {
                        let same = ranks.iter().filter(|q| q.place == r.place).count();
                        let all: u64 = (r.place as usize..r.place as usize + same).map(|p| prizes.get(p - 1).copied().unwrap_or(0)).sum();
                        assert_eq!((g.who, g.place, g.amount, g.paid), (r.who, r.place, all / same as u64, false));
                        assert!(g.amount >= SOL / 1000);
                    }
                    assert!(got.iter().map(|g| g.amount).sum::<u64>() <= pot);
                    assert!(got.windows(2).all(|g| g[0].amount >= g[1].amount), "nobody gets more than somebody before them");
                    good += 1;
                }
            }
        }
    }
    println!("{good} rankings with their sums, {bad} refused");
    // Every row of up to four places, proper or not.
    let prizes = prizes_of(3, 1);
    for n in 1..=4u32 {
        for code in 0..6u32.pow(n) {
            let places: Vec<u8> = (0..n).map(|i| (code / 6u32.pow(i) % 6) as u8).collect();
            let proper = places.windows(2).all(|p| p[0] <= p[1]) && places.iter().all(|p| *p as usize == 1 + places.iter().filter(|q| *q < p).count() && *p <= 3);
            let ranks: Vec<Rank> = places.iter().enumerate().map(|(i, p)| Rank { who: i as u8, place: *p }).collect();
            assert_eq!(sunvale_cup::share(&prizes, 3, 4, &ranks).is_ok(), proper, "{places:?}");
        }
    }
}

#[test]
fn money_of_strangers_changes_nothing() {
    for gift in [1, 890_880, 3 * SOL] {
        let mut s = Stage::new();
        let (h, n) = (who(HOST), night_at(who(HOST), 1));
        // Before the night is there; one lamport alone cannot lie anywhere.
        let early = gift.max(890_880);
        s.go(&[donate(who(STRANGER), n, early)]).unwrap();
        let n = s.started(&SHARES, 2, 1);
        let rent = s.night_rent();
        assert!(s.sol(n) >= rent + SOL * 7 / 4 && s.night(n).unwrap().remaining == SOL * 7 / 4);
        let mut gifts = early;
        let mut more = |s: &mut Stage| {
            s.go(&[donate(who(STRANGER), n, gift)]).unwrap();
            gifts += gift;
        };
        more(&mut s);
        s.result(n, &[(0, 1)]).unwrap();
        more(&mut s);
        s.go(&[stop(h, n, 0)]).unwrap();
        more(&mut s);
        s.result(n, &[(1, 1), (2, 2)]).unwrap();
        s.to(s.night(n).unwrap().dispute_until);
        more(&mut s);
        s.go(&[pay(n, 0, player(1))]).unwrap();
        more(&mut s);
        s.go(&[claim(player(2), n, 1, who(FRESH))]).unwrap();
        assert_eq!((s.sol(player(1)), s.sol(who(FRESH))), (SOL, SOL / 2));
        s.go(&[close(n, h)]).unwrap();
        assert_eq!((s.sol(n), s.sol(h)), (0, 1000 * SOL - SOL * 3 / 2 + gifts));
    }
    for how in 0..3 {
        let mut s = Stage::new();
        let n = s.open(&SHARES);
        s.go(&[donate(who(STRANGER), n, 1)]).unwrap();
        if how == 2 { s.to(T0 + DAY) }
        s.go(&[match how { 0 => cancel(who(HOST), n), 1 => call_off(who(SERVER), n, T0, who(HOST)), _ => refund(n, who(HOST)) }]).unwrap();
        assert_eq!(s.sol(who(HOST)), 1000 * SOL + 1);
    }
}

#[test]
fn nights_know_nothing_of_each_other() {
    let mut s = Stage::new();
    let (a, b) = (s.started(&SHARES, 3, 0), night_at(who(HOST), 2));
    let c = night_at(who(HOST2), 1);
    s.go(&[create(who(HOST), 2, &[SOL], 2, T0 + DAY), create(who(HOST2), 1, &[2 * SOL], 2, T0 + DAY)]).unwrap();
    let others = s.look(&[b, c]);
    s.result(a, &[(0, 1), (1, 2)]).unwrap();
    s.to(s.now() + WAIT);
    s.go(&[pay(a, 0, player(0)), pay(a, 1, player(1))]).unwrap();
    s.go(&[close(a, who(HOST))]).unwrap();
    assert!(s.look(&[b, c]).1 == others.1);
    // Number 1 and host: nothing else leads to the same account, and the bytes of the number count as they are.
    assert_ne!(night_at(who(HOST), 1), night_at(who(HOST), 1 << 56));
}

#[test]
fn a_new_server_key_counts_at_once() {
    let mut s = Stage::new();
    let n = s.started(&SHARES, 3, 0);
    s.go(&[set_server(who(ADMIN), who(SERVER2))]).unwrap();
    let no = Err(cup(CupError::NotAllowed));
    assert_eq!(s.result(n, &[(0, 1)]), no);
    assert_eq!(s.go(&[call_off(who(SERVER), n, T0, who(HOST))]), no);
    s.go(&[submit(who(SERVER2), n, T0, 0, &[(0, 1)])]).unwrap();
}

#[test]
fn a_changed_key_takes_back_what_the_old_one_said() {
    let (old, new, h) = (who(SERVER), who(SERVER2), who(HOST));
    // After every number of stops, also when the host has none left.
    for stops in 0..=3u8 {
        for late in [-1, 0, 1] {
            let mut s = Stage::new();
            let n = s.started(&SHARES, 2, 1);
            for k in 0..stops {
                s.result(n, &[(0, 1)]).unwrap();
                s.go(&[stop(h, n, k)]).unwrap();
            }
            s.result(n, &[(0, 1), (2, 2)]).unwrap();
            let x = s.night(n).unwrap();
            assert_eq!(x.result_by.to_bytes(), old.to_bytes());
            s.to(x.dispute_until + late);
            let off = |by| call_off(by, n, T0, h);
            // Whoever sent it is bound to it, and no other key has a say.
            assert_eq!(s.go(&[off(old)]), Err(cup(CupError::WrongState)));
            assert_eq!(s.go(&[off(new)]), Err(cup(CupError::NotAllowed)));
            s.go(&[set_server(who(ADMIN), new)]).unwrap();
            assert_eq!(s.go(&[off(old)]), Err(cup(CupError::NotAllowed)));
            assert_eq!(s.go(&[call_off(new, n, T0 + 1, h)]), Err(cup(CupError::OtherNight)));
            if late < 0 {
                // With the old key back in its place the result is its own again.
                let look = s.look(&[n, h, config_at()]);
                s.go(&[set_server(who(ADMIN), old)]).unwrap();
                assert_eq!(s.go(&[off(old)]), Err(cup(CupError::WrongState)));
                s.back(&look);
                s.go(&[off(new)]).unwrap();
                assert_eq!((s.sol(n), s.sol(h)), (0, 1000 * SOL), "stops {stops}");
            } else {
                // From the second on in which prizes can be taken, they can only be taken.
                assert_eq!(s.go(&[off(new)]), Err(cup(CupError::TooLate)));
                s.go(&[pay(n, 0, player(0))]).unwrap();
                assert_eq!(s.go(&[off(new)]), Err(cup(CupError::TooLate)), "not after a payment either");
                s.go(&[claim(player(2), n, 1, who(FRESH))]).unwrap();
                assert_eq!(s.go(&[off(new)]), Err(cup(CupError::TooLate)));
                s.go(&[close(n, h)]).unwrap();
                assert_eq!((s.sol(player(0)), s.sol(who(FRESH)), s.sol(h)), (SOL, SOL / 2, 1000 * SOL - SOL * 3 / 2));
            }
        }
    }
    // A stopped result belongs to nobody: what the new key sends then is the new key's.
    let mut s = Stage::new();
    let n = s.started(&SHARES, 3, 0);
    s.result(n, &[(0, 1)]).unwrap();
    s.go(&[stop(h, n, 0)]).unwrap();
    s.go(&[set_server(who(ADMIN), new)]).unwrap();
    s.go(&[submit(new, n, T0, 1, &[(1, 1)])]).unwrap();
    assert_eq!(s.night(n).unwrap().result_by.to_bytes(), new.to_bytes());
    assert_eq!(s.go(&[call_off(new, n, T0, h)]), Err(cup(CupError::WrongState)));
}
