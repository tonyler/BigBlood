//! What each deed costs: units of work, and the deposit of each account. `cargo test --test cost -- --nocapture`

use trials::*;

#[test]
fn every_deed_is_cheap() {
    let mut s = Stage::bare();
    let (a, t) = (who(ADMIN), who(TREASURY));
    let mut costs = vec![];
    let mut does = |s: &mut Stage, what: &str, ix| costs.push((what.to_string(), s.go(&[ix]).unwrap()));
    does(&mut s, "initialize", initialize(a, t));
    does(&mut s, "make_piece", make(a, CLOAK, 50, PRICE, true));
    does(&mut s, "set_offer", set_offer(a, CLOAK, PRICE, true));
    does(&mut s, "lower_most", lower(a, CLOAK, 40));
    does(&mut s, "buy", buy(who(ANN), CLOAK, t, PRICE));
    does(&mut s, "give", give(who(ANN), CLOAK, who(BEN)));
    does(&mut s, "set_paused", set_paused(a, true));
    does(&mut s, "set_treasury", set_treasury(a, who(TREASURY2)));
    does(&mut s, "propose_admin", propose(a, who(ADMIN2)));
    does(&mut s, "accept_admin", accept(who(ADMIN2)));
    for (what, units) in &costs {
        println!("{what}: {units} units");
        assert!(*units < 50_000, "{what}: {units}");
    }
    println!("owned {} lamports, piece {} lamports, config {} lamports", s.least(62), s.least(43), s.least(107));
}
