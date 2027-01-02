//! Every rule of the contract, to the last piece and to the lamport.

use solana_account::Account;
use std::slice::from_ref;
use trials::*;

const FULL: u64 = 1000 * SOL;
fn no<T>(e: StyleError) -> Result<T, No> {
    Err(shop(e))
}

#[test]
fn only_who_may_replace_the_program_sets_it_up_and_only_once() {
    let mut s = Stage::bare();
    let good = initialize(who(ADMIN), who(TREASURY));
    assert_eq!(s.go(&[initialize(who(CLEO), who(BEN))]), no(StyleError::NotAllowed));
    // With data of another program in the place of ours, where the stranger is the one who may replace it.
    let mut theirs = s.svm.get_account(&program_data()).unwrap();
    theirs.data[13..45].copy_from_slice(who(CLEO).as_ref());
    s.svm.set_account(who(99), theirs).unwrap();
    let mut lie = initialize(who(CLEO), who(BEN));
    lie.accounts[4].pubkey = who(99);
    assert_eq!(s.go(&[lie.clone()]), no(StyleError::NotAllowed));
    lie.accounts[3].pubkey = who(99);
    assert_eq!(s.go(&[lie]), Err(WRONG_PROGRAM));
    // A program nobody can replace any more.
    s.set_upgrader(None);
    assert_eq!(s.go(from_ref(&good)), no(StyleError::NotAllowed));
    s.set_upgrader(Some(who(ADMIN)));
    // What the loader wrote down is read by hand. Of another kind, cut short, of another program or with a strange mark it says nothing.
    let right = s.svm.get_account(&program_data()).unwrap();
    let bends: [fn(&mut Account); 8] = [|a| a.data[0] = 1, |a| a.data[0] = 2, |a| a.data[3] = 1, |a| a.data.truncate(44), |a| a.data.clear(), |a| a.data[12] = 2, |a| a.owner = SYSTEM, |a| a.owner = id()];
    for bend in bends {
        let mut odd = right.clone();
        bend(&mut odd);
        s.svm.set_account(program_data(), odd).unwrap();
        assert_eq!(s.go(from_ref(&good)), no(StyleError::NotAllowed));
    }
    s.svm.set_account(program_data(), right).unwrap();
    // Before that nothing works.
    assert_eq!(s.go(&[make(who(ADMIN), CLOAK, FEW, PRICE, true)]), Err(NOT_THERE));
    // Somebody sends money there first: that does not stop it.
    s.go(&[send(who(CLEO), config_at(), SOL)]).unwrap();
    s.go(from_ref(&good)).unwrap();
    let c = s.config();
    assert_eq!((c.version, c.paused, c.admin, c.treasury, c.pending_admin), (1, false, pk(who(ADMIN)), pk(who(TREASURY)), pk(NOBODY)));
    assert!(s.go(&[good]).is_err());
}

#[test]
fn a_new_admin_has_to_say_yes() {
    let mut s = Stage::new();
    let (old, new) = (who(ADMIN), who(ADMIN2));
    assert_eq!(s.go(&[accept(new)]), no(StyleError::NotAllowed));
    s.go(&[propose(old, new)]).unwrap();
    assert_eq!(s.go(&[set_paused(new, true)]), no(StyleError::NotAllowed));
    assert_eq!(s.go(&[accept(who(CLEO))]), no(StyleError::NotAllowed));
    // Taken back.
    s.go(&[propose(old, NOBODY)]).unwrap();
    assert_eq!(s.go(&[accept(new)]), no(StyleError::NotAllowed));
    s.go(&[propose(old, new)]).unwrap();
    s.go(&[accept(new)]).unwrap();
    for ix in [set_paused(old, true), propose(old, old), set_treasury(old, old), make(old, "x", 1, PRICE, true), set_offer(old, CLOAK, PRICE, false), lower(old, CLOAK, 1)] {
        assert_eq!(s.go(&[ix]), no(StyleError::NotAllowed));
    }
    s.go(&[set_paused(new, true), make(new, "x", 1, PRICE, true), set_offer(new, CLOAK, PRICE, false), lower(new, CLOAK, 1)]).unwrap();
    assert_eq!(s.go(&[accept(new)]), no(StyleError::NotAllowed), "once is enough");
}

#[test]
fn only_an_ordinary_account_gets_the_money() {
    let mut s = Stage::new();
    for (bad, why) in [(config_at(), NOT_SYSTEM), (piece_at(CLOAK), NOT_SYSTEM), (id(), NOT_SYSTEM), (loader(), NOT_SYSTEM), (SYSTEM, NOT_SYSTEM)] {
        assert_eq!(s.go(&[set_treasury(who(ADMIN), bad)]), Err(why), "{bad}");
    }
    // At the very beginning the settings do not exist yet, and would look like somebody's empty wallet.
    for (bad, why) in [(config_at(), shop(StyleError::BadWallet)), (id(), NOT_SYSTEM), (loader(), NOT_SYSTEM), (SYSTEM, NOT_SYSTEM)] {
        assert_eq!(Stage::bare().go(&[initialize(who(ADMIN), bad)]), Err(why), "{bad}");
    }
    // The admin and the purse are two: else the admin could not buy a piece for somebody, and one lost key were both.
    assert_eq!(Stage::bare().go(&[initialize(who(ADMIN), who(ADMIN))]), no(StyleError::BadWallet));
    assert_eq!(s.go(&[set_treasury(who(ADMIN), who(ADMIN))]), no(StyleError::BadWallet));
    s.go(&[propose(who(ADMIN), who(TREASURY))]).unwrap();
    assert_eq!(s.go(&[accept(who(TREASURY))]), no(StyleError::BadWallet));
    assert_eq!(s.config().admin, pk(who(ADMIN)));
    // An empty one is fine, and the first sale opens it, also the cheapest. From then on the old one gets nothing.
    assert!(sunvale_style::LEAST > 890_880 && sunvale_style::LEAST >= s.least(0));
    s.go(&[set_treasury(who(ADMIN), who(FRESH)), set_offer(who(ADMIN), CLOAK, sunvale_style::LEAST, true)]).unwrap();
    assert_eq!(s.go(&[buy(who(ANN), CLOAK, who(TREASURY), SOL)]), no(StyleError::WrongTreasury));
    s.buys(ANN, CLOAK).unwrap();
    assert_eq!((s.sol(who(FRESH)), s.sol(who(TREASURY))), (sunvale_style::LEAST, FULL));
}

#[test]
fn a_piece_has_one_name_and_is_made_once() {
    let mut s = Stage::new();
    let p = s.piece(CLOAK);
    assert_eq!((p.version, p.id, p.price, p.on_sale, p.most, p.sold), (1, name(CLOAK), PRICE, true, FEW, 0));
    let account = s.svm.get_account(&piece_at(CLOAK)).unwrap();
    assert_eq!((account.data.len(), account.lamports), (43, s.least(43)));
    assert_eq!(s.svm.get_account(&config_at()).unwrap().data.len(), 107);
    // Not once more, and above all not when some are sold: the count would begin anew.
    for _ in 0..2 {
        assert!(s.go(&[make(who(ADMIN), CLOAK, 9, PRICE, true)]).is_err());
        s.buys(ANN, CLOAK).ok();
    }
    assert_eq!(s.stand(CLOAK), Stand { price: PRICE, on_sale: true, most: FEW, sold: 1 });
    for good in ["a", "0", "-", "space-helmet-2", "abcdefghijklmnop"] {
        s.go(&[make(who(ADMIN), good, 1, PRICE, false)]).unwrap();
        assert_eq!(s.piece(good).id, name(good));
    }
    let mut hole = name("royal");
    hole[9] = b'x';
    for bad in [[0; 16], name("Royal"), name("ro yal"), name("ro_yal"), name("süd"), name("a\n"), hole, [255; 16]] {
        assert_eq!(s.go(&[make_raw(who(ADMIN), bad, 1, PRICE, true)]), no(StyleError::BadId), "{bad:?}");
    }
    // Money that lies there already does not stop it.
    s.go(&[send(who(CLEO), piece_at("x"), SOL)]).unwrap();
    s.go(&[make(who(ADMIN), "x", 1, PRICE, true)]).unwrap();
    s.buys(ANN, "x").unwrap();
    assert_eq!(s.has("x", who(ANN)), Some(1));
}

#[test]
fn prices_and_numbers_have_their_bounds() {
    for (price, fine) in [(SOL / 1000, true), (SOL, true), (0, false), (1, false), (SOL / 1000 - 1, false), (SOL + 1, false), (u64::MAX, false)] {
        for on in [false, true] {
            let mut s = Stage::new();
            for ix in [make(who(ADMIN), "x", 1, price, on), set_offer(who(ADMIN), CLOAK, price, on)] {
                let got = s.go(&[ix]);
                if fine { got.unwrap(); } else { assert_eq!(got, no(StyleError::BadPrice), "{price}") }
            }
            assert_eq!(s.stand(CLOAK), if fine { Stand { price, on_sale: on, most: FEW, sold: 0 } } else { Stand { price: PRICE, on_sale: true, most: FEW, sold: 0 } });
        }
    }
    for (most, fine) in [(1, true), (50, true), (1_000_000, true), (0, false), (1_000_001, false), (u32::MAX, false)] {
        let got = Stage::new().go(&[make(who(ADMIN), "x", most, PRICE, true)]);
        if fine { got.unwrap(); } else { assert_eq!(got, no(StyleError::BadNumber), "{most}") }
    }
}

#[test]
fn a_piece_is_bought_and_the_money_goes_to_the_purse() {
    let mut s = Stage::new();
    let (a, t) = (who(ANN), who(TREASURY));
    let stays = s.least(62);
    s.buys(ANN, CLOAK).unwrap();
    assert_eq!((s.has(CLOAK, a), s.has(CAP, a), s.has(CLOAK, who(BEN))), (Some(1), None, None));
    assert_eq!((s.sol(a), s.sol(t), s.sol(owned_at(CLOAK, a))), (FULL - PRICE - stays, FULL + PRICE, stays));
    // A second one: no, and nothing is paid.
    assert!(s.buys(ANN, CLOAK).is_err());
    assert_eq!((s.stand(CLOAK).sold, s.sol(a)), (1, FULL - PRICE - stays));
    s.buys(BEN, CLOAK).unwrap();
    s.buys(ANN, CAP).unwrap();
    assert_eq!((s.has(CLOAK, who(BEN)), s.has(CAP, a), s.stand(CLOAK).sold, s.stand(CAP).sold), (Some(2), Some(1), 2, 1));
}

#[test]
fn nobody_pays_more_than_they_said() {
    let mut s = Stage::new();
    for most in [0, 1, PRICE - 1] {
        assert_eq!(s.go(&[buy(who(ANN), CLOAK, who(TREASURY), most)]), no(StyleError::TooDear));
    }
    // Cheaper meanwhile: the price counts, and not what somebody would have paid.
    s.go(&[set_offer(who(ADMIN), CLOAK, PRICE / 2, true)]).unwrap();
    s.go(&[buy(who(ANN), CLOAK, who(TREASURY), u64::MAX)]).unwrap();
    assert_eq!(s.sol(who(TREASURY)), FULL + PRICE / 2);
}

#[test]
fn there_are_never_more_than_was_said() {
    let mut s = Stage::new();
    for (i, n) in [ANN, BEN, CLEO].into_iter().enumerate() {
        s.buys(n, CLOAK).unwrap();
        assert_eq!(s.has(CLOAK, who(n)), Some(i as u32 + 1));
    }
    assert_eq!(s.buys(PAYER, CLOAK), no(StyleError::SoldOut));
    // Giving one away makes no room.
    s.gives(ANN, CLOAK, who(ADMIN2)).unwrap();
    for n in [ANN, PAYER] { assert_eq!(s.buys(n, CLOAK), no(StyleError::SoldOut)) }
    assert_eq!(s.stand(CLOAK), Stand { price: PRICE, on_sale: true, most: FEW, sold: FEW });
}

#[test]
fn the_number_goes_down_and_never_up() {
    let mut s = Stage::owned();
    let a = who(ADMIN);
    for bad in [0, 3, 4, 1_000_000, u32::MAX] {
        assert_eq!(s.go(&[lower(a, CLOAK, bad)]), no(StyleError::BadNumber), "{bad}");
    }
    s.go(&[lower(a, CLOAK, 2)]).unwrap();
    for bad in [0, 2, 3] { assert_eq!(s.go(&[lower(a, CLOAK, bad)]), no(StyleError::BadNumber), "{bad}") }
    s.buys(BEN, CLOAK).unwrap();
    assert_eq!(s.go(&[lower(a, CLOAK, 1)]), no(StyleError::BadNumber), "there are two");
    assert_eq!(s.buys(CLEO, CLOAK), no(StyleError::SoldOut));
    // None sold yet: there is at least one to have.
    assert_eq!(s.go(&[lower(a, CAP, 0)]), no(StyleError::BadNumber));
    s.go(&[lower(a, CAP, 1)]).unwrap();
    assert_eq!(s.stand(CAP), Stand { price: PRICE, on_sale: true, most: 1, sold: 0 });
}

#[test]
fn off_sale_and_paused_stop_buying_and_nothing_else() {
    for stop in [set_paused(who(ADMIN), true), set_offer(who(ADMIN), CLOAK, PRICE, false)] {
        let mut s = Stage::owned();
        s.go(from_ref(&stop)).unwrap();
        let why = if s.config().paused { StyleError::Paused } else { StyleError::NotOnSale };
        assert_eq!(s.buys(BEN, CLOAK), no(why));
        s.gives(ANN, CLOAK, who(BEN)).unwrap();
        s.go(&[lower(who(ADMIN), CLOAK, 2), propose(who(ADMIN), who(ADMIN2)), set_treasury(who(ADMIN), who(TREASURY2))]).unwrap();
        s.go(&[set_paused(who(ADMIN), false), set_offer(who(ADMIN), CLOAK, PRICE, true)]).unwrap();
        s.buys(CLEO, CLOAK).unwrap();
        assert_eq!((s.has(CLOAK, who(BEN)), s.has(CLOAK, who(CLEO))), (Some(1), Some(2)));
    }
}

#[test]
fn a_gift_keeps_its_number_and_costs_only_the_deposit() {
    let mut s = Stage::owned();
    let (a, b, stays) = (who(ANN), who(BEN), s.least(62));
    let (had, theirs) = (s.sol(a), s.sol(b));
    s.gives(ANN, CLOAK, b).unwrap();
    assert_eq!((s.has(CLOAK, a), s.has(CLOAK, b), s.stand(CLOAK).sold), (None, Some(1), 1));
    // What was in the old account pays the new one.
    assert_eq!((s.sol(a), s.sol(b), s.sol(owned_at(CLOAK, a)), s.sol(owned_at(CLOAK, b))), (had, theirs, 0, stays));
    assert!(s.gives(ANN, CLOAK, who(CLEO)).is_err(), "it is not Ann's any more");
    // Ann can buy another one, and Ben can give his back only when she has none.
    s.buys(ANN, CLOAK).unwrap();
    assert!(s.gives(BEN, CLOAK, a).is_err());
    assert_eq!((s.has(CLOAK, a), s.has(CLOAK, b)), (Some(2), Some(1)));
    s.gives(ANN, CLOAK, who(CLEO)).unwrap();
    s.gives(BEN, CLOAK, a).unwrap();
    assert_eq!((s.has(CLOAK, a), s.has(CLOAK, b), s.has(CLOAK, who(CLEO)), s.stand(CLOAK).sold), (Some(1), None, Some(2), 2));
}

#[test]
fn a_gift_goes_to_a_wallet_that_is_in_use() {
    let mut s = Stage::owned();
    assert!(s.gives(ANN, CLOAK, who(ANN)).is_err(), "to oneself");
    assert_eq!(s.gives(ANN, CLOAK, who(FRESH)), no(StyleError::BadWallet));
    for (bad, why) in [(config_at(), NOT_SYSTEM), (piece_at(CLOAK), NOT_SYSTEM), (owned_at(CLOAK, who(ANN)), NOT_SYSTEM), (id(), NOT_SYSTEM), (SYSTEM, NOT_SYSTEM)] {
        assert_eq!(s.gives(ANN, CLOAK, bad), Err(why), "{bad}");
    }
    let least = s.least(0);
    s.fill(who(FRESH), least - 1);
    assert_eq!(s.gives(ANN, CLOAK, who(FRESH)), no(StyleError::BadWallet));
    assert_eq!(s.has(CLOAK, who(ANN)), Some(1));
    s.fill(who(FRESH), least);
    s.gives(ANN, CLOAK, who(FRESH)).unwrap();
    assert_eq!(s.has(CLOAK, who(FRESH)), Some(1));
}

/// A prize for somebody: nothing extra is needed in the contract.
#[test]
fn the_game_gives_one_away_in_one_transaction() {
    let mut s = Stage::new();
    let a = who(ADMIN);
    let least = sunvale_style::LEAST;
    s.go(&[set_offer(a, CLOAK, least, true), buy(a, CLOAK, who(TREASURY), least), give(a, CLOAK, who(ANN)), set_offer(a, CLOAK, PRICE, true)]).unwrap();
    assert_eq!((s.has(CLOAK, who(ANN)), s.has(CLOAK, a), s.stand(CLOAK)), (Some(1), None, Stand { price: PRICE, on_sale: true, most: FEW, sold: 1 }));
    // And twice in one go, for two people.
    s.go(&[buy(a, CLOAK, who(TREASURY), PRICE), give(a, CLOAK, who(BEN)), buy(a, CLOAK, who(TREASURY), PRICE), give(a, CLOAK, who(CLEO))]).unwrap();
    assert_eq!((s.has(CLOAK, who(BEN)), s.has(CLOAK, who(CLEO)), s.stand(CLOAK).sold), (Some(2), Some(3), 3));
}
