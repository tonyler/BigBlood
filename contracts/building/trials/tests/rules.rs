//! What the contract is for, one thing after the other, with the real program of Metaplex Core.
use trials::*;

#[test]
fn a_building_from_the_first_stone_to_the_last() {
    let mut s = Stage::new();
    let a = asset_at(1);
    let (bytes, plan) = design(4000, 1);
    let (ann, purse, office) = (s.sol(who(ANN)), s.sol(who(TREASURY)), s.sol(who(OFFICE)));
    s.builds(ANN, 1, HOME, plan).unwrap();
    // The token is hers, and says everything about it.
    assert_eq!(s.owner(a), who(ANN));
    let card = s.card(a);
    for word in ["Ann's tower", HOME, "6.00 m", "12.34 m", "8.00 m", "1.25 m", "-3.40 m", "90 degrees", "2027-01-15", &who(ANN).to_string(), &format!("{SITE}{a}.json")] { assert!(card.contains(word), "{word}: {card}"); }
    let r = s.record(a).unwrap();
    assert_eq!((at(r.maker), r.made, r.turn, r.edition, r.whole, r.paid, r.plan, r.place), (who(ANN), T0, 1, 1, 0, PRICE, plan, place(HOME, "Ann's tower")));
    // The price went to the purse, the expenses to the office.
    assert_eq!(s.sol(who(TREASURY)) - purse, PRICE);
    assert_eq!(s.sol(who(OFFICE)) - office, plan.carriage());
    let spent = ann - s.sol(who(ANN));
    println!("4000 bytes: {} lamports besides the price", spent - PRICE);
    s.brings(a, 1, &bytes).unwrap();
    s.seals(a).unwrap();
    assert_eq!(s.design(a, 1).unwrap(), bytes);
    assert_eq!(s.record(a).unwrap().whole, 1);
    // Scrapped, and the deposits are back; the small fee of Metaplex, the expenses and the fees are not.
    s.scraps(ANN, a).unwrap();
    assert_eq!((s.owner(a), s.record(a).is_none(), s.design(a, 1)), (NOBODY, true, None));
    let lost = ann - s.sol(who(ANN)) - PRICE - plan.carriage();
    println!("lost for good besides the price: {lost}");
    assert!(lost < 3_000_000, "{lost}");
    // Nothing of it can come back at the same address.
    assert!(s.builds(ANN, 1, HOME, plan).is_err());
}

#[test]
fn the_longest_design_there_is() {
    let mut s = Stage::new();
    let (a, (bytes, plan)) = (asset_at(1), design(45_000, 9));
    s.builds(ANN, 1, HOME, plan).unwrap();
    // First the account grows, in steps; then the parts come in any order.
    for end in [10_200u32, 20_400, 30_600, 40_800, 45_000] { s.go(&[write(a, 1, end, &[])]).unwrap(); }
    for (i, part) in bytes.chunks(900).enumerate().collect::<Vec<_>>().into_iter().rev() { s.go(&[write(a, 1, i as u32 * 900, part)]).unwrap(); }
    println!("sealing the longest: {} units", s.seals(a).unwrap());
    assert_eq!(s.design(a, 1).unwrap(), bytes);
    assert!(s.go(&[write(a, 1, 0, &[0])]).is_err());
}

#[test]
fn a_new_design_takes_the_place_of_the_old() {
    let (mut s, a) = (Stage::built(), asset_at(1));
    let (bytes, plan) = design(3000, 2);
    println!("rebuilding: {} units", s.rebuilds(ANN, a, place(HOME, "Ann's castle"), plan).unwrap());
    let r = s.record(a).unwrap();
    assert_eq!((r.edition, r.whole, r.paid, r.made, r.plan), (2, 1, 2 * PRICE, T0, plan));
    // While the new one is on its way the old one is still there.
    assert!(s.design(a, 1).is_some() && s.card(a).contains("Ann's castle"));
    s.brings(a, 2, &bytes).unwrap();
    let before = s.sol(who(ANN));
    s.seals(a).unwrap();
    assert_eq!(s.sol(who(ANN)) - before, s.least(HEAD + 2000));
    assert_eq!((s.design(a, 1), s.design(a, 2)), (None, Some(bytes)));
}

#[test]
fn one_that_was_never_finished_makes_way() {
    let (mut s, a) = (Stage::built(), asset_at(1));
    s.rebuilds(ANN, a, place(HOME, "Second"), design(3000, 2).1).unwrap();
    let (bytes, plan) = design(1000, 3);
    s.rebuilds(ANN, a, place(HOME, "Third"), plan).unwrap();
    assert_eq!((s.design(a, 1).is_some(), s.design(a, 2), s.record(a).unwrap().edition), (true, None, 3));
    s.brings(a, 3, &bytes).unwrap();
    s.seals(a).unwrap();
    assert_eq!((s.design(a, 1), s.design(a, 3)), (None, Some(bytes)));
    // And scrapping in the middle of it brings both deposits back.
    s.rebuilds(ANN, a, place(HOME, "Fourth"), design(3000, 4).1).unwrap();
    let before = s.sol(who(ANN));
    s.scraps(ANN, a).unwrap();
    assert!(s.sol(who(ANN)) - before > s.least(HEAD + 1000) + s.least(HEAD + 3000));
}

#[test]
fn moved_named_and_packed_away_for_nothing() {
    let (mut s, a) = (Stage::built(), asset_at(1));
    let (purse, office) = (s.sol(who(TREASURY)), s.sol(who(OFFICE)));
    let was = s.turn(a);
    let moved = Place { at: [-5_000, 20], turn: 3, ..place(HOME, "Élan 🏰") };
    println!("altering: {} units", s.alters(ANN, a, moved.clone()).unwrap());
    assert_eq!(s.record(a).unwrap().place, moved);
    // Every change is counted, so a deed signed for what was there before is void.
    assert_eq!(s.turn(a), was + 1);
    assert_eq!(s.go(&[alter(who(ANN), a, was, place(HOME, "Back"))]), Err(no(E::Changed)));
    assert!(s.card(a).contains("Élan 🏰") && s.card(a).contains("-5.00 m") && s.card(a).contains("270 degrees"));
    s.alters(ANN, a, packed("In the store")).unwrap();
    assert!(s.card(a).contains("packed away"));
    // Up again, on other land of hers.
    s.land(SHOP, who(ANN), None);
    s.alters(ANN, a, place(SHOP, "Shop")).unwrap();
    assert!(s.card(a).contains(SHOP));
    assert_eq!((s.sol(who(TREASURY)), s.sol(who(OFFICE))), (purse, office));
}

#[test]
fn sold_or_given_away_like_any_token() {
    let (mut s, a) = (Stage::built(), asset_at(1));
    s.lists(ANN, a, &[who(CLEO)]).unwrap();
    s.go(&[hands_over(who(ANN), a, who(BEN))]).unwrap();
    assert_eq!(s.owner(a), who(BEN));
    // It is not Ann's any more, nor is her friend of any use; and Ben needs land of his own for it.
    for n in [ANN, CLEO] { assert_eq!(s.alters(n, a, place(HOME, "Mine")), Err(no(E::NotAllowed))); }
    assert_eq!(s.alters(BEN, a, place(HOME, "Ben's")), Err(no(E::NotYourLand)));
    s.land(SHOP, who(BEN), None);
    s.alters(BEN, a, place(SHOP, "Ben's")).unwrap();
    // Who built it stays written down. When he scraps it, Ann gets back what she had left for the design.
    assert_eq!(at(s.record(a).unwrap().maker), who(ANN));
    let ann = s.sol(who(ANN));
    s.scraps(BEN, a).unwrap();
    assert_eq!(s.sol(who(ANN)) - ann, s.least(HEAD + 2000));
}

#[test]
fn whoever_is_on_the_list_may_change_it_there() {
    let (mut s, a) = (Stage::built(), asset_at(1));
    assert_eq!(s.alters(BEN, a, place(HOME, "Ben was here")), Err(no(E::NotAllowed)));
    s.lists(ANN, a, &[who(BEN), who(CLEO)]).unwrap();
    s.alters(BEN, a, place(HOME, "Ben was here")).unwrap();
    let (bytes, plan) = design(1500, 5);
    s.rebuilds(CLEO, a, place(HOME, "Cleo's wing"), plan).unwrap();
    s.brings(a, 2, &bytes).unwrap();
    s.seals(a).unwrap();
    // It is still Ann's. The deposit is Cleo's until the next design.
    assert_eq!((s.owner(a), s.payer_of(a, 2)), (who(ANN), who(CLEO)));
    // They take it nowhere, pack nothing away, scrap nothing and invite nobody.
    s.land(SHOP, who(ANN), None);
    assert_eq!(s.alters(BEN, a, place(SHOP, "Away")), Err(no(E::NotAllowed)));
    assert_eq!(s.alters(BEN, a, packed("Away")), Err(no(E::NotAllowed)));
    assert_eq!(s.scraps(BEN, a), Err(no(E::NotAllowed)));
    assert_eq!(s.lists(BEN, a, &[who(BEN)]), Err(no(E::NotAllowed)));
    s.alters(ANN, a, packed("Stored")).unwrap();
    assert_eq!(s.alters(BEN, a, packed("Mine")), Err(no(E::NotAllowed)));
    s.alters(ANN, a, place(HOME, "Back")).unwrap();
    // And from the list again.
    s.lists(ANN, a, &[]).unwrap();
    assert_eq!(s.alters(BEN, a, place(HOME, "Once more")), Err(no(E::NotAllowed)));
}

#[test]
fn a_list_that_comes_back_is_void_until_its_owner_has_it_again() {
    let (mut s, a) = (Stage::built(), asset_at(1));
    s.lists(ANN, a, &[who(CLEO)]).unwrap();
    s.go(&[hands_over(who(ANN), a, who(BEN))]).unwrap();
    s.land(SHOP, who(BEN), None);
    s.alters(BEN, a, place(SHOP, "Ben's")).unwrap();
    assert_eq!(s.alters(CLEO, a, place(SHOP, "Cleo's")), Err(no(E::NotAllowed)));
    s.lists(BEN, a, &[who(ANN)]).unwrap();
    s.alters(ANN, a, place(SHOP, "A friend")).unwrap();
    for (list, what) in [(vec![who(BEN)], "the owner"), (vec![who(ANN), who(ANN)], "twice"), (vec![NOBODY], "nobody"), ((20..29).map(who).collect(), "nine")] { assert_eq!(s.lists(BEN, a, &list), Err(no(E::BadEditors)), "{what}"); }
    s.lists(BEN, a, &(20..28).map(who).collect::<Vec<_>>()).unwrap();
}

#[test]
fn on_rented_land_as_long_as_it_is_paid() {
    let (mut s, a) = (Stage::new(), asset_at(1));
    let (bytes, plan) = design(1200, 1);
    let until = T0 + 3 * DAY;
    s.land(HOME, who(ANN), Some((who(BEN), until)));
    assert_eq!(s.builds(ANN, 1, HOME, plan), Err(no(E::NotYourLand)));
    s.builds(BEN, 1, HOME, plan).unwrap();
    s.brings(a, 1, &bytes).unwrap();
    s.seals(a).unwrap();
    assert_eq!(s.go(&[pack(who(CLEO), a, HOME)]), Err(no(E::StandsWell)));
    s.to(until - 1);
    s.alters(BEN, a, place(HOME, "Last day")).unwrap();
    s.to(until);
    assert_eq!(s.alters(BEN, a, place(HOME, "A day too many")), Err(no(E::NotYourLand)));
    // Anybody may clear the land then, and the building waits for Ben.
    s.go(&[pack(who(CLEO), a, HOME)]).unwrap();
    assert_eq!((s.record(a).unwrap().place.plot, s.owner(a)), ([0; 16], who(BEN)));
    assert!(s.card(a).contains("packed away"));
    assert_eq!(s.go(&[pack(who(CLEO), a, HOME)]), Err(no(E::NotYourLand)));
}

#[test]
fn what_an_owner_has_built_stays_while_the_land_is_let() {
    let (mut s, a) = (Stage::built(), asset_at(1));
    s.land(HOME, who(ANN), Some((who(BEN), T0 + DAY)));
    assert_eq!(s.go(&[pack(who(BEN), a, HOME)]), Err(no(E::StandsWell)));
    assert_eq!(s.alters(ANN, a, place(HOME, "Not now")), Err(no(E::NotYourLand)));
}

#[test]
fn burned_past_us_and_swept_up() {
    let (mut s, a) = (Stage::built(), asset_at(1));
    let whole = Some((1, who(ANN)));
    assert_eq!(s.go(&[sweep(who(CLEO), a, who(ANN), whole, None)]), Err(no(E::NotAllowed)));
    s.go(&[burns(who(ANN), a)]).unwrap();
    assert_eq!(s.alters(ANN, a, place(HOME, "A ghost")), Err(no(E::WrongAsset)));
    assert_eq!(s.go(&[sweep(who(CLEO), a, who(CLEO), whole, None)]), Err(no(E::WrongBack)));
    assert_eq!(s.go(&[sweep(who(CLEO), a, who(ANN), None, None)]), Err(no(E::NotOpen)));
    let (ann, cleo) = (s.sol(who(ANN)), s.sol(who(CLEO)));
    s.go(&[sweep(who(CLEO), a, who(ANN), whole, None)]).unwrap();
    assert!(s.sol(who(ANN)) > ann && s.sol(who(CLEO)) == cleo && s.record(a).is_none());
}

#[test]
fn a_pause_stops_only_what_is_paid() {
    let (mut s, a) = (Stage::built(), asset_at(1));
    s.go(&[set_paused(who(ADMIN), true)]).unwrap();
    assert_eq!(s.builds(ANN, 2, HOME, design(100, 1).1), Err(no(E::Paused)));
    assert_eq!(s.rebuilds(ANN, a, place(HOME, "x"), design(100, 1).1), Err(no(E::Paused)));
    s.alters(ANN, a, packed("Stored")).unwrap();
    s.lists(ANN, a, &[who(BEN)]).unwrap();
    s.go(&[hands_over(who(ANN), a, who(BEN))]).unwrap();
    s.scraps(BEN, a).unwrap();
}

#[test]
fn days() {
    for (t, text) in [(0, "1970-01-01"), (951_782_400, "2000-02-29"), (1_798_675_200, "2026-12-31"), (1_798_761_600, "2027-01-01"), (4_107_542_400, "2100-03-01")] { assert_eq!(day(t), text); }
}
