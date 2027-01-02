//! Every instruction by every wrong signer, without a signature, and with every wrong account.

use solana_instruction::Instruction;
use trials::*;

/// How the land stands when somebody tries: HOME is Ann's and on offer, let to nobody; SHOP is the game's.
fn stage() -> Stage {
    let mut s = Stage::owned();
    s.offers(ANN, HOME, SOL, RENT).unwrap();
    s.go(&[propose(who(ADMIN), who(ADMIN2))]).unwrap();
    s
}
const KEYS: [u8; 8] = [ADMIN, TREASURY, ANN, BEN, CLEO, PAYER, ADMIN2, TREASURY2];

/// Every instruction that is not open to everybody, made for the signer `n`.
fn closed(n: u8) -> Vec<(&'static str, u8, Instruction)> {
    let x = who(n);
    vec![
        ("propose", ADMIN, propose(x, who(CLEO))),
        ("accept", ADMIN2, accept(x)),
        ("treasury", ADMIN, set_treasury(x, who(CLEO))),
        ("pause", ADMIN, set_paused(x, true)),
        ("make", ADMIN, make(x, "x", SALE, RENT)),
        ("price", ADMIN, set_price(x, SHOP, 0, SALE, RENT)),
        ("offer", ANN, offer(x, HOME, 2, 0, 0)),
        ("give", ANN, give(x, HOME, 2, who(PAYER))),
    ]
}

#[test]
fn only_the_right_key_may() {
    for n in KEYS {
        for (what, right, ix) in closed(n) {
            let mut s = stage();
            let got = s.go(&[ix]);
            if n == right { got.map(|_| ()).unwrap() } else { assert_eq!(got, Err(land(LandError::NotAllowed)), "{what} by {n}") }
        }
    }
}

#[test]
fn a_name_without_a_signature_is_nothing() {
    for (what, right, _) in closed(CLEO) {
        let mut ix = closed(right).into_iter().find(|c| c.0 == what).unwrap().2;
        let at = ix.accounts.iter().position(|a| a.is_signer).unwrap();
        ix.accounts[at].is_signer = false;
        assert_eq!(stage().go(&[ix]), Err(NOT_SIGNED), "{what}");
    }
    for mut ix in [buy(who(BEN), HOME, who(ANN), 2, SOL), rent(who(BEN), HOME, who(ANN), 2, 1, RENT)] {
        ix.accounts[2].is_signer = false;
        assert_eq!(stage().go(&[ix]), Err(NOT_SIGNED));
    }
    let mut ix = initialize(who(ADMIN), who(TREASURY));
    ix.accounts[0].is_signer = false;
    assert!(Stage::bare().go(&[ix]).is_err());
}

/// The admin with every instruction there is, on land that is somebody's: not a byte of it changes.
#[test]
fn the_admin_cannot_touch_land_with_an_owner() {
    let mut s = stage();
    let a = who(ADMIN);
    let before = s.svm.get_account(&plot_at(HOME)).unwrap();
    for turn in 0..4 {
        for (sale, rent_) in [(0, 0), (SALE, RENT), (1, 1)] {
            assert_eq!(s.go(&[set_price(a, HOME, turn, sale, rent_)]), Err(land(LandError::Owned)));
            assert_eq!(s.go(&[offer(a, HOME, turn, sale, rent_)]), Err(land(LandError::NotAllowed)));
        }
        assert_eq!(s.go(&[give(a, HOME, turn, who(CLEO))]), Err(land(LandError::NotAllowed)));
        assert!(s.go(&[buy(a, HOME, who(TREASURY), turn, 5 * SOL)]).is_err());
    }
    assert!(s.go(&[make(a, HOME, 0, 0)]).is_err());
    assert!(s.svm.get_account(&plot_at(HOME)).unwrap() == before);
}

#[test]
fn the_money_goes_to_the_seller_or_nowhere() {
    for wrong in [who(CLEO), who(TREASURY), who(ADMIN), config_at(), plot_at(HOME), plot_at(SHOP), id(), SYSTEM, who(FRESH)] {
        let mut s = stage();
        for ix in [buy(who(BEN), HOME, wrong, 2, SOL), rent(who(BEN), HOME, wrong, 2, 1, RENT)] {
            assert!(s.go(&[ix]).is_err(), "{wrong}");
        }
        if wrong != who(TREASURY) { assert!(s.go(&[buy(who(BEN), SHOP, wrong, 0, SALE)]).is_err()) }
        assert_eq!((s.sol(who(BEN)), s.stand(HOME).turn, s.stand(SHOP).turn), (1000 * SOL, 2, 0));
    }
    // The buyer in the place of the seller.
    assert_eq!(stage().go(&[buy(who(BEN), HOME, who(BEN), 2, SOL)]), Err(land(LandError::Yours)));
    // The seller must be open for writing, and so must the plot.
    for at in [1, 3] {
        let mut ix = buy(who(BEN), HOME, who(ANN), 2, SOL);
        ix.accounts[at].is_writable = false;
        assert_eq!(stage().go(&[ix]), Err(NOT_WRITABLE));
    }
}

/// Accounts that look right and are not: of another program, of another kind, at another place, or not there at all.
#[test]
fn accounts_that_are_not_what_they_seem() {
    let fake = who(150);
    let deals = || vec![
        (1, 0, buy(who(BEN), HOME, who(ANN), 2, SOL)),
        (1, 0, rent(who(BEN), HOME, who(ANN), 2, 1, RENT)),
        (0, 9, offer(who(ANN), HOME, 2, 0, 0)),
        (0, 9, give(who(ANN), HOME, 2, who(PAYER))),
        (1, 0, set_price(who(ADMIN), SHOP, 0, SALE, RENT)),
    ];
    for (plot, config, ix) in deals() {
        let mut tries = |s: &mut Stage, at: usize, key: Address, want: No| {
            let mut ix = ix.clone();
            ix.accounts[at].pubkey = key;
            assert_eq!(s.go(&[ix]), Err(want), "{at} {key}");
        };
        let mut s = stage();
        let real = s.svm.get_account(&plot_at(HOME)).unwrap();
        // The same bytes at another place, of our program: cannot be made, but if it could, the place is checked.
        s.svm.set_account(fake, real.clone()).unwrap();
        tries(&mut s, plot, fake, WRONG_SEEDS);
        // The same bytes, of another program.
        let mut theirs = real.clone();
        theirs.owner = who(77);
        s.svm.set_account(fake, theirs).unwrap();
        tries(&mut s, plot, fake, WRONG_OWNER);
        // The config in the place of the plot, and somebody's wallet, and nothing.
        tries(&mut s, plot, config_at(), WRONG_KIND);
        tries(&mut s, plot, who(CLEO), WRONG_OWNER);
        tries(&mut s, plot, who(FRESH), NOT_THERE);
        if config == 9 { continue }
        // A config in which a stranger is everything.
        let mut mine = s.svm.get_account(&config_at()).unwrap();
        mine.data[11..43].copy_from_slice(who(CLEO).as_ref());
        mine.data[75..107].copy_from_slice(who(CLEO).as_ref());
        s.svm.set_account(fake, mine.clone()).unwrap();
        tries(&mut s, config, fake, WRONG_SEEDS);
        mine.owner = who(77);
        s.svm.set_account(fake, mine).unwrap();
        tries(&mut s, config, fake, WRONG_OWNER);
        tries(&mut s, config, plot_at(HOME), WRONG_KIND);
    }
    // Another program where the system should be: it could say "paid" and pay nothing.
    for mut ix in [buy(who(BEN), HOME, who(ANN), 2, SOL), rent(who(BEN), HOME, who(ANN), 2, 1, RENT)] {
        ix.accounts[4].pubkey = id();
        assert_eq!(stage().go(&[ix]), Err(WRONG_PROGRAM));
    }
    let mut ix = make(who(ADMIN), "x", 0, 0);
    ix.accounts[1].pubkey = plot_at("y");
    assert_eq!(stage().go(&[ix]), Err(WRONG_SEEDS));
    // Fewer accounts than needed, cut or unknown words.
    for (_, _, ix) in deals() {
        let mut few = ix.clone();
        few.accounts.pop();
        assert!(stage().go(&[few]).is_err());
        let mut short = ix.clone();
        short.data.pop();
        assert!(stage().go(&[short]).is_err());
        let mut odd = ix;
        odd.data[0] ^= 1;
        assert!(stage().go(&[odd]).is_err());
    }
}
