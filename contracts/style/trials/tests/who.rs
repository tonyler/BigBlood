//! Every instruction by every wrong signer, without a signature, and with every wrong account.

use solana_instruction::Instruction;
use trials::*;

/// How things are when somebody tries: the first cloak is Ann's, and ADMIN2 is asked to become admin.
fn stage() -> Stage {
    let mut s = Stage::owned();
    s.go(&[propose(who(ADMIN), who(ADMIN2))]).unwrap();
    s
}
const KEYS: [u8; 8] = [ADMIN, TREASURY, ANN, BEN, CLEO, PAYER, ADMIN2, TREASURY2];

/// Every instruction that is not open to everybody, made for the signer `n`.
fn closed(n: u8) -> Vec<(&'static str, u8, Instruction)> {
    let x = who(n);
    // Ann's piece, and somebody else signs for it.
    let mut gift = give(who(ANN), CLOAK, who(PAYER));
    gift.accounts[1].pubkey = x;
    vec![
        ("propose", ADMIN, propose(x, who(CLEO))),
        ("accept", ADMIN2, accept(x)),
        ("treasury", ADMIN, set_treasury(x, who(CLEO))),
        ("pause", ADMIN, set_paused(x, true)),
        ("make", ADMIN, make(x, "x", 1, PRICE, true)),
        ("offer", ADMIN, set_offer(x, CLOAK, PRICE, false)),
        ("lower", ADMIN, lower(x, CLOAK, 1)),
        ("give", ANN, gift),
    ]
}

#[test]
fn only_the_right_key_may() {
    for n in KEYS {
        for (what, right, ix) in closed(n) {
            let got = stage().go(&[ix]);
            // A gift is found by the address made of its owner's key, and that is looked at first.
            let why = if what == "give" { WRONG_SEEDS } else { shop(StyleError::NotAllowed) };
            if n == right { got.map(|_| ()).unwrap() } else { assert_eq!(got, Err(why), "{what} by {n}") }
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
    // Nobody is made to pay for a piece of somebody else, or for their own.
    let mut ix = buy(who(BEN), CLOAK, who(TREASURY), PRICE);
    ix.accounts[3].is_signer = false;
    assert_eq!(stage().go(&[ix]), Err(NOT_SIGNED));
    let mut ix = initialize(who(ADMIN), who(TREASURY));
    ix.accounts[0].is_signer = false;
    assert!(Stage::bare().go(&[ix]).is_err());
}

/// The admin with every instruction there is: not a byte of what Ann has changes, and the purse gets nothing for nothing.
#[test]
fn the_admin_cannot_touch_what_somebody_has() {
    let mut s = stage();
    let a = who(ADMIN);
    let before = s.svm.get_account(&owned_at(CLOAK, who(ANN))).unwrap();
    for to in [a, who(CLEO)] {
        let mut ix = give(who(ANN), CLOAK, to);
        ix.accounts[1].pubkey = a;
        assert!(s.go(&[ix]).is_err());
        assert!(s.gives(ADMIN, CLOAK, to).is_err());
    }
    s.go(&[set_offer(a, CLOAK, SOL, false), lower(a, CLOAK, 1), set_paused(a, true), set_treasury(a, who(TREASURY2))]).unwrap();
    assert!(s.go(&[make(a, CLOAK, 9, PRICE, true)]).is_err());
    assert!(s.svm.get_account(&owned_at(CLOAK, who(ANN))).unwrap() == before);
    // Who holds the purse would pay themselves.
    let mut s = stage();
    assert_eq!(s.buys(TREASURY, CLOAK), Err(shop(StyleError::Yours)));
    // The admin pays like everybody.
    s.buys(ADMIN, CLOAK).unwrap();
    assert_eq!(s.sol(who(TREASURY)), 1000 * SOL + 2 * PRICE);
}

#[test]
fn the_money_goes_to_the_purse_or_nowhere() {
    for wrong in [who(CLEO), who(ANN), who(ADMIN), config_at(), piece_at(CLOAK), owned_at(CLOAK, who(ANN)), id(), SYSTEM, who(FRESH), who(BEN), owned_at(CLOAK, who(BEN))] {
        let mut s = stage();
        assert!(s.go(&[buy(who(BEN), CLOAK, wrong, PRICE)]).is_err(), "{wrong}");
        assert_eq!((s.sol(who(BEN)), s.stand(CLOAK).sold), (1000 * SOL, 1));
    }
    // What has to be written to must be open for it.
    let unchanged = |ix: Instruction, why| {
        let mut s = stage();
        let reads = |s: &Stage| ix.accounts.iter().map(|a| s.svm.get_account(&a.pubkey)).collect::<Vec<_>>();
        let before = reads(&s);
        assert_eq!(s.go(std::slice::from_ref(&ix)), Err(why));
        assert!(reads(&s) == before);
    };
    for at in [1, 2, 4] {
        let mut ix = buy(who(BEN), CLOAK, who(TREASURY), PRICE);
        ix.accounts[at].is_writable = false;
        unchanged(ix, if at == 2 { No::ReadOnlyInit } else { NOT_WRITABLE });
    }
    for at in [0, 3] {
        let mut ix = give(who(ANN), CLOAK, who(CLEO));
        ix.accounts[at].is_writable = false;
        unchanged(ix, if at == 3 { No::ReadOnlyInit } else { NOT_WRITABLE });
    }
}

/// Accounts that look right and are not: of another program, of another kind, at another place, or not there at all.
#[test]
fn accounts_that_are_not_what_they_seem() {
    let fake = who(150);
    // Where the piece stands in it, and where the settings do.
    let deals = || [(1, 0, buy(who(BEN), CLOAK, who(TREASURY), PRICE)), (1, 0, set_offer(who(ADMIN), CLOAK, PRICE, true)), (1, 0, lower(who(ADMIN), CLOAK, 2))];
    for (piece, config, ix) in deals() {
        let tries = |s: &mut Stage, at: usize, key: Address, want: &[No]| {
            let mut ix = ix.clone();
            ix.accounts[at].pubkey = key;
            let got = s.go(&[ix]).unwrap_err();
            assert!(want.contains(&got), "{at} {key} {got:?}");
        };
        let mut s = stage();
        let real = s.svm.get_account(&piece_at(CLOAK)).unwrap();
        // The same bytes at another place, of our program: cannot be made, but if it could, the place is checked.
        s.svm.set_account(fake, real.clone()).unwrap();
        tries(&mut s, piece, fake, &[WRONG_SEEDS]);
        // The same bytes, of another program.
        let mut theirs = real.clone();
        theirs.owner = who(77);
        s.svm.set_account(fake, theirs).unwrap();
        tries(&mut s, piece, fake, &[WRONG_OWNER]);
        // The settings or what Ann has in the place of the piece, and somebody's wallet, and nothing.
        tries(&mut s, piece, config_at(), &[WRONG_KIND]);
        tries(&mut s, piece, owned_at(CLOAK, who(ANN)), &[WRONG_KIND]);
        tries(&mut s, piece, who(CLEO), &[WRONG_OWNER]);
        tries(&mut s, piece, who(FRESH), &[NOT_THERE]);
        // Settings in which a stranger is everything.
        let mut mine = s.svm.get_account(&config_at()).unwrap();
        mine.data[11..43].copy_from_slice(who(CLEO).as_ref());
        mine.data[75..107].copy_from_slice(who(CLEO).as_ref());
        s.svm.set_account(fake, mine.clone()).unwrap();
        tries(&mut s, config, fake, &[WRONG_SEEDS]);
        mine.owner = who(77);
        s.svm.set_account(fake, mine).unwrap();
        tries(&mut s, config, fake, &[WRONG_OWNER]);
        tries(&mut s, config, piece_at(CLOAK), &[WRONG_KIND]);
    }
    // What is bought can only lie in its one place: not in that of another piece or of another wallet, nor where one likes.
    for wrong in [owned_at(CAP, who(BEN)), owned_at(CLOAK, who(CLEO)), owned_at(CLOAK, who(ANN)), who(FRESH), piece_at(CLOAK), config_at()] {
        let mut ix = buy(who(BEN), CLOAK, who(TREASURY), PRICE);
        ix.accounts[2].pubkey = wrong;
        assert!(stage().go(&[ix]).is_err(), "{wrong}");
    }
    // The cheap piece paid, the dear one taken: the place follows from the piece.
    let mut s = stage();
    s.go(&[set_offer(who(ADMIN), CAP, SOL / 1000, true)]).unwrap();
    let mut ix = buy(who(BEN), CAP, who(TREASURY), PRICE);
    ix.accounts[2].pubkey = owned_at(CLOAK, who(BEN));
    assert!(s.go(&[ix]).is_err());
    // A gift out of a made-up account, out of one of another kind, and into a wrong place.
    let real = s.svm.get_account(&owned_at(CLOAK, who(ANN))).unwrap();
    let mut mine = real.clone();
    mine.data[26..58].copy_from_slice(who(CLEO).as_ref());
    s.svm.set_account(fake, mine.clone()).unwrap();
    let from = |key: Address| { let mut ix = give(who(CLEO), CLOAK, who(BEN)); ix.accounts[0].pubkey = key; ix };
    assert_eq!(s.go(&[from(fake)]), Err(WRONG_SEEDS));
    mine.owner = who(77);
    s.svm.set_account(fake, mine).unwrap();
    assert_eq!(s.go(&[from(fake)]), Err(WRONG_OWNER));
    assert_eq!(s.go(&[from(piece_at(CLOAK))]), Err(WRONG_KIND));
    assert_eq!(s.go(&[from(owned_at(CLOAK, who(CLEO)))]), Err(NOT_THERE));
    for wrong in [owned_at(CAP, who(BEN)), owned_at(CLOAK, who(CLEO)), owned_at(CLOAK, who(ANN)), who(FRESH)] {
        let mut ix = give(who(ANN), CLOAK, who(BEN));
        ix.accounts[3].pubkey = wrong;
        assert!(s.go(&[ix]).is_err(), "{wrong}");
    }
    assert!(s.svm.get_account(&owned_at(CLOAK, who(ANN))).unwrap() == real);
    // Another program where the system should be: it could say "paid" and pay nothing.
    for (at, mut ix) in [(5, buy(who(BEN), CLOAK, who(TREASURY), PRICE)), (4, give(who(ANN), CLOAK, who(BEN))), (3, make(who(ADMIN), "x", 1, PRICE, true))] {
        ix.accounts[at].pubkey = id();
        assert!(stage().go(&[ix]).is_err());
    }
    let mut ix = make(who(ADMIN), "x", 1, PRICE, true);
    ix.accounts[1].pubkey = piece_at("y");
    assert_eq!(stage().go(&[ix]), Err(WRONG_SEEDS));
    // Fewer accounts than needed, cut or unknown words.
    for ix in deals().into_iter().map(|d| d.2).chain([give(who(ANN), CLOAK, who(BEN))]) {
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
