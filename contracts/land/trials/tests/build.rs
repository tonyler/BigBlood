//! What is built is paid to the game, by whoever has the land, and written down once for ever.

use trials::*;

const FULL: u64 = 1000 * SOL;
const PRINT: [u8; 32] = [7; 32];
fn no(e: LandError) -> Result<u64, No> {
    Err(land(e))
}

#[test]
fn it_is_paid_in_full_and_written_down() {
    let mut s = Stage::owned();
    let (before, deposit) = (s.stand(HOME), s.least(106));
    s.to(T0 + 5);
    s.builds(ANN, HOME, PRINT, SOL / 20).unwrap();
    let w = s.work(ANN, PRINT).unwrap();
    assert_eq!((w.version, w.print, w.builder, w.id, w.paid, w.time), (1, PRINT, pk(who(ANN)), name(HOME), SOL / 20, T0 + 5));
    let account = s.svm.get_account(&work_at(who(ANN), PRINT)).unwrap();
    assert_eq!((account.data.len(), account.lamports), (106, deposit));
    assert_eq!((s.sol(who(ANN)), s.sol(who(TREASURY))), (FULL - SALE - SOL / 20 - deposit, FULL + SALE + SOL / 20));
    // The plot is not touched, so an offer somebody is looking at stays good.
    assert_eq!(s.stand(HOME), before);
}

#[test]
fn nobody_pays_twice_for_the_same() {
    let mut s = Stage::owned();
    s.builds(ANN, HOME, PRINT, SOL).unwrap();
    let has = s.sol(who(ANN));
    for sum in [SOL, SOL / 2, 2 * SOL] { assert_eq!(s.builds(ANN, HOME, PRINT, sum), Err(No::Code(0)), "it is there already") }
    assert_eq!((s.sol(who(ANN)), s.work(ANN, PRINT).unwrap().paid), (has, SOL));
    // Something else, or the same by somebody else, is another work.
    s.builds(ANN, HOME, [8; 32], SOL).unwrap();
    s.buys(BEN, SHOP).unwrap();
    s.builds(BEN, SHOP, PRINT, SOL / 2).unwrap();
    assert_eq!((s.work(ANN, PRINT).unwrap().paid, s.work(BEN, PRINT).unwrap().paid, s.work(BEN, PRINT).unwrap().id), (SOL, SOL / 2, name(SHOP)));
    // Also not twice in one transaction.
    let twice = build(who(ANN), HOME, who(TREASURY), [9; 32], SOL);
    assert!(s.go(&[twice.clone(), twice]).is_err());
    assert!(s.work(ANN, [9; 32]).is_none());
}

#[test]
fn only_who_has_the_land_builds_on_it() {
    let mut s = Stage::owned();
    for n in [BEN, CLEO, ADMIN] { assert_eq!(s.builds(n, HOME, PRINT, SOL), no(LandError::NotAllowed)) }
    assert_eq!(s.builds(TREASURY, HOME, PRINT, SOL), no(LandError::Yours));
    // Land of the game is nobody's to build on.
    for n in [ANN, ADMIN] { assert_eq!(s.builds(n, SHOP, PRINT, SOL), no(LandError::NotAllowed)) }
    assert_eq!(s.builds(TREASURY, SHOP, PRINT, SOL), no(LandError::Yours));
    // A guest to the last paid second, and until then not the owner. Afterwards the owner again.
    s.offers(ANN, HOME, 0, RENT).unwrap();
    s.rents(BEN, HOME, 1).unwrap();
    s.rents(CLEO, SHOP, 1).unwrap();
    s.to(T0 + DAY - 1);
    assert_eq!(s.builds(ANN, HOME, PRINT, SOL), no(LandError::NotAllowed));
    s.builds(BEN, HOME, PRINT, SOL).unwrap();
    s.builds(CLEO, SHOP, PRINT, SOL).unwrap();
    s.to(T0 + DAY);
    for n in [BEN, CLEO] { for at in [HOME, SHOP] { assert_eq!(s.builds(n, at, [8; 32], SOL), no(LandError::NotAllowed)) } }
    s.builds(ANN, HOME, PRINT, SOL).unwrap();
    // Sold is sold.
    s.offers(ANN, HOME, SOL, 0).unwrap();
    s.buys(CLEO, HOME).unwrap();
    assert_eq!(s.builds(ANN, HOME, [8; 32], SOL), no(LandError::NotAllowed));
    s.builds(CLEO, HOME, [8; 32], SOL).unwrap();
}

#[test]
fn a_price_has_its_bounds_and_a_pause_stops_it() {
    let mut s = Stage::owned();
    for bad in [0, 1, sunvale_land::LEAST - 1, 5 * SOL + 1, u64::MAX] { assert_eq!(s.builds(ANN, HOME, PRINT, bad), no(LandError::BadPrice), "{bad}") }
    s.go(&[set_paused(who(ADMIN), true)]).unwrap();
    assert_eq!(s.builds(ANN, HOME, PRINT, SOL), no(LandError::Paused));
    s.go(&[set_paused(who(ADMIN), false)]).unwrap();
    s.builds(ANN, HOME, PRINT, sunvale_land::LEAST).unwrap();
    s.builds(ANN, HOME, [8; 32], 5 * SOL).unwrap();
}

#[test]
fn whoever_cannot_pay_has_built_nothing() {
    let mut s = Stage::new();
    let (deposit, least) = (s.least(106), s.least(0));
    s.go(&[set_treasury(who(ADMIN), who(TREASURY2))]).unwrap();
    s.buys(ANN, HOME).unwrap();
    for has in [deposit, SOL, SOL + deposit - 1, SOL + deposit + least - 1] {
        s.fill(who(ANN), has);
        assert!(s.builds(ANN, HOME, PRINT, SOL).is_err(), "{has}");
        assert!(s.work(ANN, PRINT).is_none() && s.sol(who(ANN)) == has && s.sol(who(TREASURY2)) == FULL + SALE);
    }
    // To the last lamport, and into an empty purse, the least there is.
    s.fill(who(ANN), sunvale_land::LEAST + deposit);
    s.fill(who(TREASURY2), 0);
    s.builds(ANN, HOME, PRINT, sunvale_land::LEAST).unwrap();
    assert_eq!((s.sol(who(ANN)), s.sol(who(TREASURY2))), (0, sunvale_land::LEAST));
}

#[test]
fn a_receipt_lies_only_where_it_belongs() {
    let mut s = Stage::owned();
    let good = build(who(ANN), HOME, who(TREASURY), PRINT, SOL);
    for wrong in [work_at(who(ANN), [8; 32]), work_at(who(BEN), PRINT), plot_at(SHOP), plot_at("new"), config_at(), who(FRESH)] {
        let mut ix = good.clone();
        ix.accounts[4].pubkey = wrong;
        assert!(s.go(&[ix]).is_err(), "{wrong}");
    }
    let mut ix = good.clone();
    ix.accounts[2].is_signer = false;
    assert_eq!(s.go(&[ix]), Err(NOT_SIGNED));
    let mut ix = good.clone();
    ix.accounts[5].pubkey = id();
    assert!(s.go(&[ix]).is_err());
    for at in [3, 4] {
        let mut ix = good.clone();
        ix.accounts[at].is_writable = false;
        assert!(s.go(&[ix]).is_err(), "{at}");
    }
    // Money that lies there already does not stop anybody.
    for (k, gift) in [SOL / 1000, SOL].into_iter().enumerate() {
        let print = [20 + k as u8; 32];
        s.go(&[send(who(CLEO), work_at(who(ANN), print), gift)]).unwrap();
        s.builds(ANN, HOME, print, SOL).unwrap();
        assert_eq!(s.work(ANN, print).unwrap().paid, SOL);
    }
    s.go(&[good]).unwrap();
    // A receipt is no plot and no settings.
    let w = work_at(who(ANN), PRINT);
    let mut ix = offer(who(ANN), HOME, 1, 0, 0);
    ix.accounts[0].pubkey = w;
    assert_eq!(s.go(&[ix]), Err(WRONG_KIND));
    let mut ix = set_paused(who(ADMIN), true);
    ix.accounts[0].pubkey = w;
    assert_eq!(s.go(&[ix]), Err(WRONG_KIND));
}

/// Money that lay in a receipt would lie there for ever.
#[test]
fn no_receipt_is_the_purse_it_pays_into() {
    let mut s = Stage::owned();
    s.go(&[set_treasury(who(ADMIN), work_at(who(ANN), PRINT))]).unwrap();
    assert_eq!(s.builds(ANN, HOME, PRINT, SOL), no(LandError::BadWallet));
    assert!(s.work(ANN, PRINT).is_none());
}
