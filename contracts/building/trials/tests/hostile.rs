//! Everything somebody could try who wants what is not theirs. Each line is one attempt; none may get through, and after all
//! of them everything is as it was.
use trials::*;

fn picture(s: &Stage, a: Address) -> (Vec<u8>, Vec<u8>, Option<Vec<u8>>, [u64; 4]) {
    (s.svm.get_account(&record_at(a)).unwrap().data, s.svm.get_account(&a).unwrap().data, s.design(a, 1), [ANN, TREASURY, CLEO, OFFICE].map(|n| s.sol(who(n))))
}

#[test]
fn nobody_signs_for_somebody_else() {
    let (mut s, a) = (Stage::built(), asset_at(1));
    let was = picture(&s, a);
    let (plan, turn) = (design(500, 2).1, s.turn(a));
    let deeds = [
        (build(who(ANN), 2, place(HOME, "x"), plan, PRICE), vec![6, 7]),
        (rebuild(who(ANN), a, turn, 2, None, place(HOME, "x"), plan, PRICE), vec![8, 9]),
        (alter(who(ANN), a, turn, place(HOME, "x")), vec![5, 6]),
        (write(a, 1, 0, &[1]), vec![3]),
        (set_editors(who(ANN), a, turn, &[who(CLEO)]), vec![2]),
        (s.scrap_of(who(ANN), a), vec![7]),
        (set_paused(who(ADMIN), true), vec![1]),
        (set_keys(who(ADMIN), who(CLEO), who(CLEO)), vec![1]),
        (propose(who(ADMIN), who(CLEO)), vec![1]),
        (set_site(who(ADMIN), SITE), vec![1]),
    ];
    for (n, (deed, signers)) in deeds.iter().enumerate() {
        for i in signers {
            let mut d = deed.clone();
            d.accounts[*i].is_signer = false;
            assert!(matches!(s.go(&[d]), Err(No::Code(3010))), "{n}: unsigned {i}");
            // Or Cleo signs in that place.
            let mut d = deed.clone();
            d.accounts[*i].pubkey = who(CLEO);
            assert!(s.go(&[d]).is_err(), "{n}: Cleo as {i}");
        }
    }
    assert_eq!(picture(&s, a), was);
}

#[test]
fn neither_admin_nor_office_gets_at_a_building() {
    let (mut s, a) = (Stage::built(), asset_at(1));
    let was = picture(&s, a);
    for n in [ADMIN, OFFICE, CLEO] {
        for deed in [hands_over(who(n), a, who(n)), burns(who(n), a), renames(who(n), a, "Mine")] { assert!(s.go(&[deed]).is_err()); }
        let scraps = s.scrap_of(who(n), a);
        assert_eq!(s.go(&[scraps]), Err(no(E::NotAllowed)));
        assert_eq!(s.lists(n, a, &[who(CLEO)]), Err(no(E::NotAllowed)));
        assert_eq!(s.go(&[pack(who(n), a, HOME)]), Err(no(E::StandsWell)));
    }
    // Nor does its owner change past us what the token says.
    assert!(s.go(&[renames(who(ANN), a, "The palace")]).is_err());
    assert_eq!(picture(&s, a), was);
}

#[test]
fn other_accounts_in_place_of_the_right_ones() {
    let (mut s, a) = (Stage::built(), asset_at(1));
    s.land(SHOP, who(CLEO), None);
    let (bytes, plan) = design(700, 7);
    s.go(&[build(who(CLEO), 3, place(SHOP, "Cleo's"), plan, PRICE)]).unwrap();
    let c = asset_at(3);
    s.brings(c, 1, &bytes).unwrap();
    s.seals(c).unwrap();
    let was = picture(&s, a);
    let turn = s.turn(a);
    // For every step, each account changed for each of these. Only what means the same gets through.
    let others = [who(CLEO), config_at(), collection_at(), a, c, record_at(a), record_at(c), design_at(a, 1), design_at(c, 1), plot_at(HOME), plot_at(SHOP), id(), core(), land(), SYSTEM, who(TREASURY), who(OFFICE), who(ANN)];
    let deeds = [
        ("build", build(who(CLEO), 9, place(SHOP, "x"), plan, PRICE)),
        ("rebuild", rebuild(who(CLEO), c, s.turn(c), 2, None, place(SHOP, "x"), plan, PRICE)),
        ("rebuild of Ann's", rebuild(who(CLEO), a, turn, 2, None, place(HOME, "x"), plan, PRICE)),
        ("alter", alter(who(CLEO), c, s.turn(c), place(SHOP, "x"))),
        ("alter of Ann's", alter(who(CLEO), a, turn, place(SHOP, "x"))),
        ("pack", pack(who(CLEO), a, HOME)),
        ("editors", set_editors(who(CLEO), a, turn, &[who(CLEO)])),
        ("write", write(a, 1, 0, &[9])),
        ("seal", seal(a, 1, None, who(CLEO))),
        ("scrap", s.scrap_of(who(CLEO), a)),
        ("scrap of her own", s.scrap_of(who(CLEO), c)),
        ("sweep", sweep(who(CLEO), a, who(CLEO), Some((1, who(CLEO))), None)),
    ];
    let snap = s.svm.clone();
    let mut tried = 0;
    for (what, deed) in &deeds {
        for i in 0..deed.accounts.len() {
            for o in others {
                if deed.accounts[i].pubkey == o || deed.accounts[i].is_signer && ![who(CLEO), who(OFFICE), who(ANN), who(TREASURY)].contains(&o) { continue }
                // That Ann or the office would sign for Cleo is not what is asked here.
                if deed.accounts[i].is_signer && o != who(CLEO) { continue }
                let mut d = deed.clone();
                d.accounts[i].pubkey = o;
                let went = s.go(&[d]);
                tried += 1;
                assert_eq!(s.svm.get_account(&record_at(a)).unwrap().data, was.0, "{what} {i} {o}: {went:?}");
                assert_eq!(s.svm.get_account(&a).unwrap().data, was.1, "{what} {i} {o}");
                assert_eq!(s.design(a, 1), was.2, "{what} {i} {o}");
                assert!(s.sol(who(ANN)) >= was.3[0] && s.sol(who(TREASURY)) >= was.3[1], "{what} {i} {o}");
                // Whom a deposit would go back to, where there is none, is not looked at.
                let idle = deed.accounts[i].pubkey == id() && matches!((*what, i), ("rebuild", 7) | ("scrap of her own", 6 | 8));
                assert!(went.is_err() || idle, "{what}: account {i} as {o} went through");
                s.svm = snap.clone();
            }
        }
    }
    println!("{tried} exchanges, none went through");
}

#[test]
fn accounts_that_only_look_right() {
    let (mut s, a) = (Stage::built(), asset_at(1));
    let turn = s.turn(a);
    // A plot that says it is Cleo's, but is not of the contract of the land.
    let real = s.svm.get_account(&plot_at(HOME)).unwrap();
    let mut fake = real.clone();
    fake.owner = id();
    s.land(SHOP, who(CLEO), None);
    s.svm.set_account(plot_at(SHOP), fake).unwrap();
    assert_eq!(s.go(&[build(who(CLEO), 4, place(SHOP, "x"), design(10, 1).1, PRICE)]), Err(WRONG_OWNER));
    // A token that says it is Cleo's, but is not of Core.
    let mut t = s.svm.get_account(&a).unwrap();
    let good = t.clone();
    t.data[1..33].copy_from_slice(who(CLEO).as_ref());
    t.owner = SYSTEM;
    s.svm.set_account(a, t).unwrap();
    assert_eq!(s.go(&[set_editors(who(CLEO), a, turn, &[])]), Err(no(E::WrongAsset)));
    // One that is a collection, or empty.
    let mut t = good.clone();
    t.data[0] = 5;
    s.svm.set_account(a, t).unwrap();
    assert_eq!(s.go(&[set_editors(who(ANN), a, turn, &[])]), Err(no(E::WrongAsset)));
    s.svm.set_account(a, good).unwrap();
    s.go(&[set_editors(who(ANN), a, turn, &[])]).unwrap();
}

#[test]
fn what_was_seen_is_what_is_signed() {
    let (mut s, a) = (Stage::built(), asset_at(1));
    let turn = s.turn(a);
    let plan = design(300, 2).1;
    for seen in [0, turn - 1, turn + 1, u64::MAX] {
        assert_eq!(s.go(&[alter(who(ANN), a, seen, place(HOME, "x"))]), Err(no(E::Changed)));
        assert_eq!(s.go(&[rebuild(who(ANN), a, seen, 2, None, place(HOME, "x"), plan, PRICE)]), Err(no(E::Changed)));
        assert_eq!(s.go(&[set_editors(who(ANN), a, seen, &[])]), Err(no(E::Changed)));
        assert_eq!(s.go(&[scrap(who(ANN), a, seen, Some((1, who(ANN))), None)]), Err(no(E::Changed)));
    }
}

#[test]
fn nonsense_is_refused() {
    let (mut s, a) = (Stage::built(), asset_at(1));
    let plan = design(300, 2).1;
    let was = picture(&s, a);
    let good = place(HOME, "x");
    let long = "a".repeat(41);
    for p in [Place { at: [200_001, 0], ..good.clone() }, Place { at: [0, i32::MIN], ..good.clone() }, Place { turn: 4, ..good.clone() }] { assert_eq!(s.alters(ANN, a, p), Err(no(E::BadPlace))); }
    for t in ["", "two\nlines", &long, "\u{0}"] { assert_eq!(s.alters(ANN, a, place(HOME, t)), Err(no(E::BadTitle))); }
    s.land(SHOP, who(ANN), None);
    let n = |sum, plan| build(who(ANN), 5, place(HOME, "x"), plan, sum);
    for sum in [0, 999_999, 5 * SOL + 1, u64::MAX] { assert_eq!(s.go(&[n(sum, plan)]), Err(no(E::BadPrice))); }
    for length in [0, 45_001, u32::MAX] { assert_eq!(s.go(&[n(PRICE, Plan { length, ..plan })]), Err(no(E::BadDesign))); }
    for size in [[0, 1, 1], [1, 0, 1], [1, 1, 200_001], [1, 10_000_001, 1]] { assert_eq!(s.go(&[n(PRICE, Plan { size, ..plan })]), Err(no(E::BadPlace))); }
    let is = picture(&s, a);
    assert_eq!((is.0, is.1, is.2), (was.0, was.1, was.2));
}

#[test]
fn a_design_is_just_what_was_signed_for() {
    let (mut s, a) = (Stage::new(), asset_at(1));
    let (bytes, plan) = design(2000, 1);
    s.builds(ANN, 1, HOME, plan).unwrap();
    assert_eq!(s.seals(a), Err(no(E::WrongPrint)));
    assert_eq!(s.go(&[write(a, 1, 2000, &[1])]), Err(no(E::BadDesign)));
    assert!(s.go(&[write(a, 1, u32::MAX, &[1])]).is_err());
    let mut other = bytes.clone();
    other[1234] ^= 1;
    s.brings(a, 1, &other).unwrap();
    assert_eq!(s.seals(a), Err(no(E::WrongPrint)));
    // Mended, and then closed for everybody.
    s.go(&[write(a, 1, 1234, &[bytes[1234]])]).unwrap();
    s.seals(a).unwrap();
    assert_eq!(s.go(&[write(a, 1, 0, &[1])]), Err(no(E::NotOpen)));
    assert_eq!(s.go(&[seal(a, 1, None, who(CLEO))]), Err(no(E::NotOpen)));
    assert_eq!(s.design(a, 1).unwrap(), bytes);
    // A length that is not that of what was signed for.
    s.builds(ANN, 2, HOME, Plan { length: 2001, ..plan }).unwrap();
    s.brings(asset_at(2), 1, &bytes).unwrap();
    assert_eq!(s.seals(asset_at(2)), Err(no(E::WrongPrint)));
}

#[test]
fn deposits_go_only_to_whoever_paid_them() {
    let (mut s, a) = (Stage::built(), asset_at(1));
    s.lists(ANN, a, &[who(BEN)]).unwrap();
    let (bytes, plan) = design(900, 3);
    s.rebuilds(BEN, a, place(HOME, "Ben's wing"), plan).unwrap();
    s.brings(a, 2, &bytes).unwrap();
    assert_eq!(s.go(&[seal(a, 2, Some((1, who(CLEO))), who(CLEO))]), Err(no(E::WrongBack)));
    assert_eq!(s.go(&[seal(a, 2, None, who(CLEO))]), Err(no(E::NotOpen)));
    assert_eq!(s.go(&[seal(a, 2, Some((2, who(BEN))), who(CLEO))]), Err(no(E::NotOpen)));
    let turn = s.turn(a);
    for (whole, open) in [(None, None), (Some((1, who(ANN))), None), (None, Some((2, who(BEN)))), (Some((2, who(BEN))), Some((1, who(ANN)))), (Some((2, who(BEN))), Some((2, who(BEN))))] {
        // The same one twice: Anchor itself does not take that.
        let why = if whole == open && whole.is_some() { No::Code(2040) } else { no(E::NotOpen) };
        assert_eq!(s.go(&[scrap(who(ANN), a, turn, whole, open)]), Err(why), "{whole:?} {open:?}");
    }
    assert_eq!(s.go(&[scrap(who(ANN), a, turn, Some((1, who(ANN))), Some((2, who(ANN))))]), Err(no(E::WrongBack)));
    // A wallet that has become a program in the meantime is not in the way of anybody.
    s.becomes_a_program(who(BEN));
    let (ben, had) = (who(BEN), s.sol(who(CLEO)));
    let has = s.sol(ben);
    s.seals(a).unwrap();
    s.scraps(ANN, a).unwrap();
    assert_eq!((s.sol(ben), s.sol(who(CLEO))), (has, had));
}

#[test]
fn land_and_designs_of_others_do_not_count() {
    let (mut s, a, c) = (Stage::built(), asset_at(1), asset_at(3));
    let plan = design(700, 7).1;
    // Her own plot beside the name of another.
    let mut d = build(who(ANN), 2, place(SHOP, "x"), plan, PRICE);
    d.accounts[1].pubkey = plot_at(HOME);
    assert_eq!(s.go(&[d]), Err(no(E::NotYourLand)));
    let mut d = alter(who(ANN), a, s.turn(a), place(SHOP, "x"));
    d.accounts[1].pubkey = plot_at(HOME);
    assert_eq!(s.go(&[d]), Err(no(E::NotYourLand)));
    // Who owns one building has no say about the list of another.
    s.land(SHOP, who(BEN), None);
    s.builds(BEN, 5, SHOP, plan).unwrap();
    let mut d = set_editors(who(BEN), asset_at(5), s.turn(a), &[who(BEN)]);
    d.accounts[1].pubkey = record_at(a);
    assert_eq!(s.go(&[d]), Err(no(E::WrongAsset)));
    // Two buildings with a design on its way: each brings its own along, and the unfinished one.
    s.builds(ANN, 3, HOME, plan).unwrap();
    s.rebuilds(ANN, a, place(HOME, "x"), plan).unwrap();
    let turn = s.turn(a);
    let (one, two) = (Some((1, who(ANN))), Some((2, who(ANN))));
    assert_eq!(s.go(&[rebuild(who(ANN), a, turn, 3, None, place(HOME, "x"), plan, PRICE)]), Err(no(E::NotOpen)));
    assert_eq!(s.go(&[rebuild(who(ANN), a, turn, 3, one, place(HOME, "x"), plan, PRICE)]), Err(no(E::NotOpen)));
    let mut d = rebuild(who(ANN), c, s.turn(c), 2, one, place(HOME, "x"), plan, PRICE);
    d.accounts[6].pubkey = design_at(a, 1);
    assert_eq!(s.go(&[d]), Err(no(E::NotOpen)));
    let mut d = scrap(who(ANN), a, turn, one, two);
    d.accounts[3].pubkey = design_at(c, 1);
    assert_eq!(s.go(&[d]), Err(no(E::NotOpen)));
    // The same design for both, brought for one: the other is not whole by that.
    let mut s = Stage::new();
    let (bytes, same) = design(700, 7);
    s.builds(ANN, 1, HOME, same).unwrap();
    s.builds(ANN, 3, HOME, same).unwrap();
    s.brings(c, 1, &bytes).unwrap();
    let mut d = seal(c, 1, None, who(CLEO));
    d.accounts[0].pubkey = record_at(a);
    assert_eq!(s.go(&[d]), Err(WRONG_SEEDS));
    s.seals(c).unwrap();
    // The old design that makes way is its own, not that of the neighbour.
    s.brings(a, 1, &bytes).unwrap();
    s.seals(a).unwrap();
    s.rebuilds(ANN, a, place(HOME, "x"), same).unwrap();
    s.brings(a, 2, &bytes).unwrap();
    let mut d = seal(a, 2, one, who(CLEO));
    d.accounts[2].pubkey = design_at(c, 1);
    assert_eq!(s.go(&[d]), Err(no(E::NotOpen)));
    s.seals(a).unwrap();
    assert!(s.design(c, 1).is_some() && s.design(a, 1).is_none());
    // One that is whole is not sealed again, which would throw it out as the old one.
    let mut s = Stage::built();
    assert_eq!(s.go(&[seal(a, 1, one, who(CLEO))]), Err(no(E::NotOpen)));
    // Who built it has become a program: whoever sweeps gets what is left.
    s.go(&[burns(who(ANN), a)]).unwrap();
    s.becomes_a_program(who(ANN));
    let (ann, cleo) = (s.sol(who(ANN)), s.sol(who(CLEO)));
    s.go(&[sweep(who(CLEO), a, who(ANN), one, None)]).unwrap();
    assert!(s.sol(who(ANN)) == ann && s.sol(who(CLEO)) > cleo + s.least(HEAD + 2000));
}

#[test]
fn nobody_builds_for_nothing() {
    let mut s = Stage::new();
    let plan = design(300, 1).1;
    for n in [TREASURY, OFFICE] {
        s.land(HOME, who(n), None);
        assert_eq!(s.builds(n, 1, HOME, plan), Err(no(E::BadWallet)));
    }
    s.land(HOME, who(ANN), None);
    let mut b = build(who(ANN), 1, place(HOME, "x"), plan, PRICE);
    b.accounts[8].pubkey = who(CLEO);
    assert_eq!(s.go(&[b]), Err(no(E::WrongPurse)));
    s.fill(who(ANN), PRICE);
    assert!(s.builds(ANN, 1, HOME, plan).is_err());
}

#[test]
fn only_whoever_may_replace_the_program_opens_it_and_once() {
    let mut s = Stage::bare();
    assert_eq!(s.go(&[initialize(who(CLEO))]), Err(no(E::NotAllowed)));
    s.set_upgrader(None);
    assert_eq!(s.go(&[initialize(who(ADMIN))]), Err(no(E::NotAllowed)));
    // Cleo has a program too, and may replace that one.
    s.set_upgrader(Some(who(CLEO)));
    let (hers, page) = (who(77), s.svm.get_account(&program_data()).unwrap());
    s.svm.set_account(hers, page).unwrap();
    s.set_upgrader(Some(who(ADMIN)));
    let mut d = initialize(who(CLEO));
    d.accounts[6].pubkey = hers;
    assert_eq!(s.go(&[d]), Err(no(E::NotAllowed)));
    s.go(&[initialize(who(ADMIN))]).unwrap();
    assert!(s.go(&[initialize(who(ADMIN))]).is_err());
    // Two steps to another admin.
    assert_eq!(s.go(&[accept(who(CLEO))]), Err(no(E::NotAllowed)));
    s.go(&[propose(who(ADMIN), who(TREASURY))]).unwrap();
    assert_eq!(s.go(&[accept(who(TREASURY))]), Err(no(E::BadWallet)));
    s.go(&[propose(who(ADMIN), who(ADMIN2))]).unwrap();
    assert_eq!(s.go(&[accept(who(CLEO))]), Err(no(E::NotAllowed)));
    s.go(&[accept(who(ADMIN2))]).unwrap();
    assert_eq!(s.go(&[set_paused(who(ADMIN), true)]), Err(no(E::NotAllowed)));
    assert_eq!(at(s.config().pending_admin), NOBODY);
    s.go(&[set_site(who(ADMIN2), "https://new.example/")]).unwrap();
    assert_eq!(s.go(&[set_site(who(ADMIN2), "http://new.example/")]), Err(no(E::BadTitle)));
    assert_eq!(s.go(&[set_keys(who(ADMIN2), who(OFFICE), who(OFFICE))]), Err(no(E::BadWallet)));
    s.go(&[set_keys(who(ADMIN2), who(BEN), who(CLEO))]).unwrap();
    assert_eq!((at(s.config().treasury), at(s.config().office)), (who(BEN), who(CLEO)));
}
