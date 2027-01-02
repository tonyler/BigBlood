//! Every rule of the contract, to the second and to the lamport.

use solana_account::Account;
use trials::*;

const FULL: u64 = 1000 * SOL;
fn no<T>(e: LandError) -> Result<T, No> {
    Err(land(e))
}

#[test]
fn only_who_may_replace_the_program_sets_it_up_and_only_once() {
    let mut s = Stage::bare();
    let good = initialize(who(ADMIN), who(TREASURY));
    assert_eq!(s.go(&[initialize(who(CLEO), who(TREASURY))]), no(LandError::NotAllowed));
    // With data of another program in the place of ours, where the stranger is the one who may replace it.
    let mut theirs = s.svm.get_account(&program_data()).unwrap();
    theirs.data[13..45].copy_from_slice(who(CLEO).as_ref());
    s.svm.set_account(who(99), theirs).unwrap();
    let mut lie = initialize(who(CLEO), who(TREASURY));
    lie.accounts[4].pubkey = who(99);
    assert_eq!(s.go(&[lie.clone()]), no(LandError::NotAllowed));
    lie.accounts[3].pubkey = who(99);
    assert_eq!(s.go(&[lie]), Err(WRONG_PROGRAM));
    // A program nobody can replace any more.
    s.set_upgrader(None);
    assert_eq!(s.go(std::slice::from_ref(&good)), no(LandError::NotAllowed));
    s.set_upgrader(Some(who(ADMIN)));
    // Before that nothing works.
    assert_eq!(s.go(&[make(who(ADMIN), HOME, SALE, RENT)]), Err(NOT_THERE));
    // Somebody sends money there first: that does not stop it.
    s.go(&[send(who(CLEO), config_at(), SOL)]).unwrap();
    s.go(std::slice::from_ref(&good)).unwrap();
    let c = s.config();
    assert_eq!((c.version, c.paused, c.admin, c.treasury, c.pending_admin), (1, false, pk(who(ADMIN)), pk(who(TREASURY)), pk(NOBODY)));
    assert!(s.go(&[good]).is_err());
}

#[test]
fn a_new_admin_has_to_say_yes() {
    let mut s = Stage::new();
    let (old, new) = (who(ADMIN), who(ADMIN2));
    assert_eq!(s.go(&[accept(new)]), no(LandError::NotAllowed));
    s.go(&[propose(old, new)]).unwrap();
    assert_eq!(s.go(&[set_paused(new, true)]), no(LandError::NotAllowed));
    assert_eq!(s.go(&[accept(who(CLEO))]), no(LandError::NotAllowed));
    // Taken back.
    s.go(&[propose(old, NOBODY)]).unwrap();
    assert_eq!(s.go(&[accept(new)]), no(LandError::NotAllowed));
    s.go(&[propose(old, new)]).unwrap();
    s.go(&[accept(new)]).unwrap();
    for ix in [set_paused(old, true), propose(old, old), set_treasury(old, old), make(old, "sunvale-r-004", SALE, RENT), set_price(old, HOME, 0, SALE, RENT)] {
        assert_eq!(s.go(&[ix]), no(LandError::NotAllowed));
    }
    s.go(&[set_paused(new, true), make(new, "sunvale-r-004", SALE, RENT), set_price(new, HOME, 0, SALE, RENT)]).unwrap();
    assert_eq!(s.go(&[accept(new)]), no(LandError::NotAllowed), "once is enough");
}

/// Nobody buys from themselves, so an admin who is the purse as well could not hand land over.
#[test]
fn the_admin_and_the_purse_of_the_game_are_two() {
    let (a, t, new) = (who(ADMIN), who(TREASURY), who(ADMIN2));
    let mut s = Stage::bare();
    assert_eq!(s.go(&[initialize(a, a)]), no(LandError::BadWallet));
    s.go(&[initialize(a, t)]).unwrap();
    assert_eq!(s.go(&[set_treasury(a, a)]), no(LandError::BadWallet));
    // Nor by the back door: the purse becomes admin, or the next admin the purse.
    s.go(&[propose(a, t)]).unwrap();
    assert_eq!(s.go(&[accept(t)]), no(LandError::BadWallet));
    s.go(&[propose(a, new), set_treasury(a, new)]).unwrap();
    assert_eq!(s.go(&[accept(new)]), no(LandError::BadWallet));
    let c = s.config();
    assert_eq!((c.admin, c.pending_admin, c.treasury), (pk(a), pk(new), pk(new)));
    // With another purse they may, and then the old admin may be the purse.
    s.go(&[set_treasury(a, t), accept(new), set_treasury(new, a)]).unwrap();
    assert_eq!(s.go(&[set_treasury(new, new)]), no(LandError::BadWallet));
    assert_eq!((s.config().admin, s.config().treasury), (pk(new), pk(a)));
}

#[test]
fn only_an_ordinary_account_gets_the_money_of_the_game() {
    let mut s = Stage::new();
    for (bad, why) in [(config_at(), NOT_SYSTEM), (plot_at(HOME), NOT_SYSTEM), (id(), NOT_SYSTEM), (loader(), NOT_SYSTEM), (SYSTEM, NOT_SYSTEM)] {
        assert_eq!(s.go(&[set_treasury(who(ADMIN), bad)]), Err(why.clone()), "{bad}");
    }
    // At the very beginning the settings do not exist yet, and would look like somebody's empty wallet.
    for (bad, why) in [(config_at(), land(LandError::BadWallet)), (id(), NOT_SYSTEM), (loader(), NOT_SYSTEM), (SYSTEM, NOT_SYSTEM)] {
        assert_eq!(Stage::bare().go(&[initialize(who(ADMIN), bad)]), Err(why), "{bad}");
    }
    // An empty one is fine, and the first sale opens it. From then on the old one gets nothing.
    s.go(&[set_treasury(who(ADMIN), who(FRESH))]).unwrap();
    let p = s.stand(HOME);
    assert_eq!(s.go(&[buy(who(ANN), HOME, who(TREASURY), p.turn, SALE)]), no(LandError::WrongSeller));
    s.buys(ANN, HOME).unwrap();
    assert_eq!((s.sol(who(FRESH)), s.sol(who(TREASURY)), s.sol(who(ANN))), (SALE, FULL, FULL - SALE));
    // Ann paid the old one; who owns land is never mistaken for the treasury.
    s.offers(ANN, HOME, SOL, 0).unwrap();
    let p = s.stand(HOME);
    assert_eq!(s.go(&[buy(who(BEN), HOME, who(FRESH), p.turn, SOL)]), no(LandError::WrongSeller));
}

#[test]
fn the_cheapest_deal_opens_an_empty_wallet() {
    // On the chain as it was when it was dearest to have an account.
    const { assert!(sunvale_land::LEAST > 890_880) };
    let mut s = Stage::new();
    assert!(sunvale_land::LEAST >= s.least(0));
    s.go(&[set_treasury(who(ADMIN), who(FRESH))]).unwrap();
    s.prices(HOME, sunvale_land::LEAST, sunvale_land::LEAST).unwrap();
    s.rents(ANN, HOME, 1).unwrap();
    assert_eq!(s.sol(who(FRESH)), sunvale_land::LEAST);
    // And when a player sells, also less the part of the game.
    const { assert!(rest(sunvale_land::LEAST) > 890_880) };
    let mut s = Stage::owned();
    s.offers(ANN, HOME, sunvale_land::LEAST, 0).unwrap();
    s.fill(who(ANN), 0);
    s.buys(BEN, HOME).unwrap();
    assert_eq!(s.sol(who(ANN)), rest(sunvale_land::LEAST));
}

#[test]
fn a_plot_has_one_name_and_is_made_once() {
    let mut s = Stage::new();
    let p = s.plot(HOME);
    assert_eq!((p.version, p.id, p.turn, p.owner, p.sale, p.rent, p.guest, p.rented_until), (1, name(HOME), 0, pk(NOBODY), SALE, RENT, pk(NOBODY), 0));
    let account = s.svm.get_account(&plot_at(HOME)).unwrap();
    assert_eq!((account.data.len(), account.lamports), (122, s.least(122)));
    assert_eq!(s.svm.get_account(&config_at()).unwrap().data.len(), 107);
    assert!(s.go(&[make(who(ADMIN), HOME, SALE, RENT)]).is_err());
    // Also not when it has an owner.
    s.buys(ANN, HOME).unwrap();
    assert!(s.go(&[make(who(ADMIN), HOME, SALE, RENT)]).is_err());
    assert_eq!(s.stand(HOME).owner, who(ANN));
    for good in ["a", "0", "-", "sunvale-h-004", "abcdefghijklmnop"] {
        s.go(&[make(who(ADMIN), good, 0, 0)]).unwrap();
        assert_eq!(s.plot(good).id, name(good));
    }
    let mut hole = name("sunvale");
    hole[9] = b'x';
    for bad in [[0; 16], name("Sunvale"), name("sun vale"), name("sun_vale"), name("süd"), name("a\n"), hole, [255; 16]] {
        assert_eq!(s.go(&[make_raw(who(ADMIN), bad, SALE, RENT)]), no(LandError::BadId), "{bad:?}");
    }
    // Money that lies there already does not stop it.
    s.go(&[send(who(CLEO), plot_at("x"), SOL), send(who(CLEO), plot_at("y"), SOL / 1000)]).unwrap();
    s.go(&[make(who(ADMIN), "x", SALE, RENT), make(who(ADMIN), "y", SALE, RENT)]).unwrap();
    s.buys(ANN, "x").unwrap();
    assert_eq!((s.sol(plot_at("x")), s.stand("x").owner), (SOL, who(ANN)));
}

#[test]
fn prices_have_their_bounds() {
    let top = 5 * SOL;
    let day = SOL / 1000 * 150;
    let cases = [
        (0, 0, true),
        (SOL / 1000, 0, true),
        (0, SOL / 1000, true),
        (top, day, true),
        (1, 0, false),
        (SOL / 1000 - 1, 0, false),
        (top + 1, 0, false),
        (u64::MAX, 0, false),
        (0, 1, false),
        (0, SOL / 1000 - 1, false),
        (0, day + 1, false),
        (SOL, u64::MAX, false),
        (SOL, u64::MAX / 30 + 1, false),
    ];
    for (sale, rent, fine) in cases {
        let want = |r: Result<u64, No>| if fine { r.map(|_| ()).unwrap() } else { assert_eq!(r, no(LandError::BadPrice), "{sale} {rent}") };
        let mut s = Stage::new();
        want(s.go(&[make(who(ADMIN), "x", sale, rent)]));
        want(s.prices(HOME, sale, rent));
        s.buys(ANN, SHOP).unwrap();
        let before = s.stand(SHOP);
        want(s.offers(ANN, SHOP, sale, rent));
        let after = s.stand(SHOP);
        assert_eq!(after, if fine { Stand { turn: before.turn + 1, sale, rent, ..before } } else { before });
    }
}

#[test]
fn land_is_bought_offered_and_sold_on_and_the_money_goes_to_the_seller() {
    let mut s = Stage::new();
    let (a, b, t) = (who(ANN), who(BEN), who(TREASURY));
    let own = s.sol(plot_at(HOME));
    s.buys(ANN, HOME).unwrap();
    assert_eq!(s.stand(HOME), Stand { turn: 1, owner: a, sale: 0, rent: 0, guest: NOBODY, until: 0 });
    assert_eq!((s.sol(a), s.sol(t)), (FULL - SALE, FULL + SALE));
    // Not on offer: neither for the price of before nor for nothing.
    for most in [0, SALE, u64::MAX] {
        assert_eq!(s.go(&[buy(b, HOME, a, 1, most)]), no(LandError::NotOffered));
        assert_eq!(s.go(&[rent(b, HOME, a, 1, 1, most)]), no(LandError::NotOffered));
    }
    s.offers(ANN, HOME, 2 * SOL, 0).unwrap();
    assert_eq!(s.rents(BEN, HOME, 1), no(LandError::NotOffered));
    s.buys(BEN, HOME).unwrap();
    assert_eq!(s.stand(HOME), Stand { turn: 3, owner: b, sale: 0, rent: 0, guest: NOBODY, until: 0 });
    assert_eq!((s.sol(a), s.sol(b), s.sol(t), s.sol(plot_at(HOME))), (FULL - SALE + rest(2 * SOL), FULL - 2 * SOL, FULL + SALE + part(2 * SOL), own));
    // Ann has nothing to say here any more.
    assert_eq!(s.offers(ANN, HOME, 0, 0), no(LandError::NotAllowed));
    assert_eq!(s.gives(ANN, HOME, a), no(LandError::NotAllowed));
    // An offer that is taken back is none.
    s.offers(BEN, HOME, SOL, RENT).unwrap();
    s.offers(BEN, HOME, 0, 0).unwrap();
    assert_eq!(s.buys(ANN, HOME), no(LandError::NotOffered));
    assert_eq!(s.rents(ANN, HOME, 1), no(LandError::NotOffered));
    // The other plot knows nothing of all this.
    assert_eq!(s.stand(SHOP), Stand { turn: 0, owner: NOBODY, sale: SALE, rent: RENT, guest: NOBODY, until: 0 });
}

#[test]
fn nobody_deals_with_themselves() {
    let mut s = Stage::owned();
    s.offers(ANN, HOME, SOL, RENT).unwrap();
    assert_eq!(s.buys(ANN, HOME), no(LandError::Yours));
    assert_eq!(s.rents(ANN, HOME, 1), no(LandError::Yours));
    assert_eq!(s.gives(ANN, HOME, who(ANN)), no(LandError::Yours));
    // Naming somebody else as the seller does not help.
    assert_eq!(s.go(&[buy(who(ANN), HOME, who(BEN), 2, SOL)]), no(LandError::WrongSeller));
    // The treasury cannot buy for nothing.
    assert_eq!(s.buys(TREASURY, SHOP), no(LandError::Yours));
    assert_eq!(s.rents(TREASURY, SHOP, 1), no(LandError::Yours));
    // From players it can, like everybody.
    s.buys(TREASURY, HOME).unwrap();
    assert_eq!(s.stand(HOME).owner, who(TREASURY));
    // And then it is not the game's: the admin has nothing to say there.
    assert_eq!(s.prices(HOME, SALE, RENT), no(LandError::Owned));
}

#[test]
fn nobody_pays_more_than_they_said_or_for_something_else() {
    let mut s = Stage::owned();
    s.offers(ANN, HOME, SOL, RENT).unwrap();
    let (a, b) = (who(ANN), who(BEN));
    let t = s.stand(HOME).turn;
    assert_eq!(s.go(&[buy(b, HOME, a, t, SOL - 1)]), no(LandError::TooDear));
    assert_eq!(s.go(&[buy(b, HOME, a, t, 0)]), no(LandError::TooDear));
    assert_eq!(s.go(&[rent(b, HOME, a, t, 3, RENT * 3 - 1)]), no(LandError::TooDear));
    for wrong in [t - 1, t + 1, 0, u64::MAX] {
        assert_eq!(s.go(&[buy(b, HOME, a, wrong, SOL)]), no(LandError::Changed));
        assert_eq!(s.go(&[rent(b, HOME, a, wrong, 1, RENT)]), no(LandError::Changed));
        assert_eq!(s.go(&[offer(a, HOME, wrong, 0, 0)]), no(LandError::Changed));
        assert_eq!(s.go(&[give(a, HOME, wrong, b)]), no(LandError::Changed));
        assert_eq!(s.go(&[set_price(who(ADMIN), SHOP, wrong.max(1), 0, 0)]), no(LandError::Changed));
    }
    // Ann changes something in between, be it only back again: what Ben signed is worth nothing.
    let signed = buy(b, HOME, a, t, 5 * SOL);
    s.offers(ANN, HOME, 5 * SOL, RENT).unwrap();
    assert_eq!(s.go(std::slice::from_ref(&signed)), no(LandError::Changed));
    s.offers(ANN, HOME, SOL, RENT).unwrap();
    assert_eq!(s.go(&[signed]), no(LandError::Changed));
    // More than enough said: still only the price is paid.
    let t = s.stand(HOME).turn;
    s.go(&[buy(b, HOME, a, t, u64::MAX)]).unwrap();
    assert_eq!(s.sol(b), FULL - SOL);
    // Two offers of the owner that come in the wrong order: the later one does not undo the first that came.
    let t = s.stand(HOME).turn;
    let (cheap, dear) = (offer(b, HOME, t, SOL / 1000, 0), offer(b, HOME, t, 3 * SOL, 0));
    s.go(&[dear]).unwrap();
    assert_eq!(s.go(&[cheap]), no(LandError::Changed));
}

#[test]
fn a_rent_is_paid_at_once_and_ends_to_the_second() {
    for (late, free) in [(-1, false), (0, true), (1, true)] {
        let build = || {
            let mut s = Stage::owned();
            s.offers(ANN, HOME, SOL, RENT).unwrap();
            s.rents(BEN, HOME, 7).unwrap();
            let p = s.stand(HOME);
            assert_eq!(p, Stand { turn: 3, owner: who(ANN), sale: SOL, rent: RENT, guest: who(BEN), until: T0 + 7 * DAY });
            assert_eq!((s.sol(who(BEN)), s.sol(who(ANN))), (FULL - 7 * RENT, FULL - SALE + rest(7 * RENT)));
            s.to(p.until + late);
            s
        };
        let want = |r: Result<u64, No>| if free { r.map(|_| ()).unwrap() } else { assert_eq!(r, no(LandError::Let)) };
        let mut s = build();
        want(s.buys(CLEO, HOME));
        if free { assert_eq!(s.stand(HOME), Stand { turn: 4, owner: who(CLEO), sale: 0, rent: 0, guest: NOBODY, until: 0 }) }
        // Its guest neither: as in the book of the game.
        let mut s = build();
        want(s.buys(BEN, HOME));
        if free { assert_eq!((s.stand(HOME).owner, s.stand(HOME).guest), (who(BEN), NOBODY)) }
        let mut s = build();
        want(s.rents(CLEO, HOME, 1));
        if free { assert_eq!((s.stand(HOME).guest, s.stand(HOME).until), (who(CLEO), s.now() + DAY)) }
        let mut s = build();
        want(s.gives(ANN, HOME, who(CLEO)));
        // The guest stays longer: behind what is paid, or from now on.
        let mut s = build();
        s.rents(BEN, HOME, 2).unwrap();
        assert_eq!(s.stand(HOME).until, if free { s.now() + 2 * DAY } else { T0 + 9 * DAY });
        // New prices can be made at any time, and wipe only what has run out.
        let mut s = build();
        s.offers(ANN, HOME, 2 * SOL, 0).unwrap();
        let p = s.stand(HOME);
        assert_eq!((p.guest, p.until), if free { (NOBODY, 0) } else { (who(BEN), T0 + 7 * DAY) });
    }
}

#[test]
fn never_more_than_30_days_ahead() {
    let mut s = Stage::new();
    for bad in [0, 31, 100, 255] {
        let p = s.stand(HOME);
        assert_eq!(s.go(&[rent(who(ANN), HOME, who(TREASURY), p.turn, bad, u64::MAX)]), no(LandError::BadDays), "{bad}");
    }
    s.rents(ANN, HOME, 30).unwrap();
    assert_eq!(s.stand(HOME).until, T0 + 30 * DAY);
    assert_eq!(s.rents(ANN, HOME, 1), no(LandError::BadDays));
    s.to(T0 + DAY - 1);
    assert_eq!(s.rents(ANN, HOME, 1), no(LandError::BadDays));
    s.to(T0 + DAY);
    s.rents(ANN, HOME, 1).unwrap();
    assert_eq!(s.stand(HOME).until, T0 + 31 * DAY);
    assert_eq!(s.rents(BEN, HOME, 1), no(LandError::Let));
    assert_eq!((s.sol(who(ANN)), s.sol(who(TREASURY))), (FULL - 31 * RENT, FULL + 31 * RENT));
    // Day by day, as often as one likes, comes to the same.
    for _ in 0..30 { s.rents(BEN, SHOP, 1).unwrap() ; }
    assert_eq!(s.stand(SHOP).until, T0 + DAY + 30 * DAY);
    assert_eq!(s.rents(BEN, SHOP, 1), no(LandError::BadDays));
}

#[test]
fn new_prices_do_not_touch_the_guest() {
    let mut s = Stage::owned();
    s.offers(ANN, HOME, 0, RENT).unwrap();
    s.rents(BEN, HOME, 3).unwrap();
    s.offers(ANN, HOME, SOL, 2 * RENT).unwrap();
    assert_eq!((s.stand(HOME).guest, s.stand(HOME).until), (who(BEN), T0 + 3 * DAY));
    // Staying longer costs what it costs now, and not at all when it is not to rent any more.
    let before = s.sol(who(BEN));
    s.rents(BEN, HOME, 1).unwrap();
    assert_eq!(before - s.sol(who(BEN)), 2 * RENT);
    s.offers(ANN, HOME, SOL, 0).unwrap();
    assert_eq!(s.rents(BEN, HOME, 1), no(LandError::NotOffered));
    assert_eq!(s.stand(HOME).until, T0 + 4 * DAY);
    // The same for land of the game.
    s.rents(CLEO, SHOP, 5).unwrap();
    s.prices(SHOP, 0, 0).unwrap();
    assert_eq!(s.stand(SHOP), Stand { turn: 2, owner: NOBODY, sale: 0, rent: 0, guest: who(CLEO), until: T0 + 5 * DAY });
}

#[test]
fn land_is_given_only_to_wallets_that_are_there() {
    let mut s = Stage::owned();
    for (bad, why) in [(config_at(), NOT_SYSTEM), (plot_at(HOME), NOT_SYSTEM), (plot_at(SHOP), NOT_SYSTEM), (id(), NOT_SYSTEM), (SYSTEM, NOT_SYSTEM), (loader(), NOT_SYSTEM), (who(FRESH), land(LandError::BadWallet)), (plot_at("x"), land(LandError::BadWallet))] {
        assert_eq!(s.gives(ANN, HOME, bad), Err(why), "{bad}");
    }
    let least = s.least(0);
    s.fill(who(FRESH), least - 1);
    assert_eq!(s.gives(ANN, HOME, who(FRESH)), no(LandError::BadWallet));
    s.fill(who(FRESH), least);
    s.offers(ANN, HOME, SOL, RENT).unwrap();
    s.gives(ANN, HOME, who(FRESH)).unwrap();
    assert_eq!(s.stand(HOME), Stand { turn: 3, owner: who(FRESH), sale: 0, rent: 0, guest: NOBODY, until: 0 });
    assert_eq!((s.sol(who(ANN)), s.sol(who(FRESH))), (FULL - SALE, least), "nothing is paid");
    s.gives(FRESH, HOME, who(ANN)).unwrap();
}

#[test]
fn a_pause_stops_buying_and_renting_and_nothing_else() {
    let mut s = Stage::owned();
    s.offers(ANN, HOME, SOL, RENT).unwrap();
    s.rents(BEN, HOME, 2).unwrap();
    s.go(&[set_paused(who(ADMIN), true)]).unwrap();
    for (n, text) in [(CLEO, SHOP), (CLEO, HOME), (BEN, HOME)] {
        assert_eq!(s.buys(n, text), no(LandError::Paused));
        assert_eq!(s.rents(n, text, 1), no(LandError::Paused));
    }
    assert_eq!((s.stand(HOME).guest, s.stand(HOME).until), (who(BEN), T0 + 2 * DAY));
    s.offers(ANN, HOME, 0, 0).unwrap();
    s.prices(SHOP, SALE, 0).unwrap();
    s.to(T0 + 2 * DAY);
    s.gives(ANN, HOME, who(CLEO)).unwrap();
    s.go(&[set_treasury(who(ADMIN), who(TREASURY2)), make(who(ADMIN), "x", 0, 0), propose(who(ADMIN), who(ADMIN2)), accept(who(ADMIN2))]).unwrap();
    s.go(&[set_paused(who(ADMIN2), false)]).unwrap();
    s.buys(ANN, SHOP).unwrap();
}

#[test]
fn whoever_cannot_pay_gets_nothing() {
    let mut s = Stage::new();
    let least = s.least(0);
    for has in [0, SALE - 1, SALE + least - 1] {
        s.fill(who(FRESH), has);
        let before = s.stand(HOME);
        assert!(s.buys(FRESH, HOME).is_err(), "{has}");
        assert_eq!((s.stand(HOME), s.sol(who(FRESH)), s.sol(who(TREASURY))), (before, has, FULL));
    }
    s.fill(who(FRESH), SALE);
    s.buys(FRESH, HOME).unwrap();
    assert_eq!((s.stand(HOME).owner, s.sol(who(FRESH))), (who(FRESH), 0), "to the last lamport");
}

/// The early owners get their land like this: nobody can come in between, and it needs no extra instruction.
#[test]
fn the_game_hands_over_a_plot_in_one_go() {
    let mut s = Stage::bare();
    let (a, l) = (who(ADMIN), sunvale_land::LEAST);
    s.go(&[initialize(a, who(TREASURY)), make(a, HOME, 0, 0)]).unwrap();
    assert_eq!(s.buys(CLEO, HOME), no(LandError::NotOffered));
    s.go(&[set_price(a, HOME, 0, l, 0), buy(a, HOME, who(TREASURY), 1, l), give(a, HOME, 2, who(ANN))]).unwrap();
    assert_eq!(s.stand(HOME), Stand { turn: 3, owner: who(ANN), sale: 0, rent: 0, guest: NOBODY, until: 0 });
    // One of them fails: none of them happened.
    s.go(&[make(a, SHOP, 0, 0)]).unwrap();
    assert!(s.go(&[set_price(a, SHOP, 0, l, 0), buy(a, SHOP, who(TREASURY), 1, l), give(a, SHOP, 2, who(FRESH))]).is_err());
    assert_eq!(s.stand(SHOP), Stand { turn: 0, owner: NOBODY, sale: 0, rent: 0, guest: NOBODY, until: 0 });
}

/// 2.5 % of what players pay each other is the game's, and it comes out of the price: the buyer pays not a lamport more.
#[test]
fn the_game_gets_its_part_when_players_deal() {
    assert_eq!((part(SOL), part(sunvale_land::LEAST), part(5 * SOL), part(1_000_039), part(1_000_040)), (SOL / 40, 25_000, SOL / 8, 25_000, 25_001));
    for price in [sunvale_land::LEAST, 1_000_039, 123_456_789, 5 * SOL] {
        let mut s = Stage::owned();
        let (ann, t) = (s.sol(who(ANN)), s.sol(who(TREASURY)));
        s.offers(ANN, HOME, price, price.min(SOL / 10)).unwrap();
        s.rents(CLEO, HOME, 3).unwrap();
        let paid = 3 * price.min(SOL / 10);
        assert_eq!((s.sol(who(CLEO)), s.sol(who(ANN)), s.sol(who(TREASURY))), (FULL - paid, ann + rest(paid), t + part(paid)));
        s.to(T0 + 3 * DAY);
        s.buys(BEN, HOME).unwrap();
        assert_eq!((s.sol(who(BEN)), s.sol(who(ANN)), s.sol(who(TREASURY))), (FULL - price, ann + rest(paid) + rest(price), t + part(paid) + part(price)));
    }
    // Of its own sales it gets everything once, and nothing twice.
    let mut s = Stage::new();
    s.rents(ANN, SHOP, 2).unwrap();
    s.buys(ANN, HOME).unwrap();
    assert_eq!((s.sol(who(ANN)), s.sol(who(TREASURY))), (FULL - SALE - 2 * RENT, FULL + SALE + 2 * RENT));
    // When it buys from a player it pays the price, and its part comes back to it.
    s.offers(ANN, HOME, SOL, 0).unwrap();
    s.buys(TREASURY, HOME).unwrap();
    assert_eq!((s.sol(who(ANN)), s.sol(who(TREASURY))), (FULL - SALE - 2 * RENT + rest(SOL), FULL + SALE + 2 * RENT - rest(SOL)));
    // And when it owns land like a player, it gets all of it.
    s.offers(TREASURY, HOME, SOL, 0).unwrap();
    s.buys(CLEO, HOME).unwrap();
    assert_eq!((s.sol(who(CLEO)), s.sol(who(TREASURY))), (FULL - SOL, FULL + SALE + 2 * RENT + part(SOL)));
}

/// An empty purse of the game is no reason to stop a deal between two players: then it gets nothing, and the seller all.
#[test]
fn an_empty_purse_of_the_game_stops_nobody() {
    let least = Stage::new().least(0);
    for (price, has, gets) in [(SOL / 1000, 0, false), (SOL / 1000, least - 25_001, false), (SOL / 1000, least - 25_000, true), (SOL / 1000, least, true), (SOL, 0, true), (SOL / 100, 0, false)] {
        let mut s = Stage::owned();
        s.offers(ANN, HOME, price, 0).unwrap();
        s.fill(who(TREASURY), has);
        let ann = s.sol(who(ANN));
        s.buys(BEN, HOME).unwrap();
        let fee = if gets { part(price) } else { 0 };
        assert_eq!((s.sol(who(BEN)), s.sol(who(ANN)), s.sol(who(TREASURY))), (FULL - price, ann + price - fee, has + fee), "{price} {has}");
    }
    // And neither does one that has become a program.
    let mut s = Stage::owned();
    s.offers(ANN, HOME, SOL, 0).unwrap();
    s.svm.add_program(who(TREASURY), &built()).unwrap();
    assert!(s.svm.get_account(&who(TREASURY)).unwrap().executable);
    let (ann, has) = (s.sol(who(ANN)), s.sol(who(TREASURY)));
    s.buys(BEN, HOME).unwrap();
    assert_eq!((s.sol(who(ANN)), s.sol(who(TREASURY))), (ann + SOL, has));
}
