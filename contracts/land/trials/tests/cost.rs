//! What each deed costs: units of work, and the deposit of each account. `cargo test --test cost -- --nocapture`

use trials::*;

#[test]
fn every_deed_is_cheap() {
    let mut s = Stage::bare();
    let (a, t) = (who(ADMIN), who(TREASURY));
    let mut costs = vec![];
    let mut does = |s: &mut Stage, what: &str, ix| costs.push((what.to_string(), s.go(&[ix]).unwrap()));
    does(&mut s, "initialize", initialize(a, t));
    does(&mut s, "make_plot", make(a, HOME, SALE, RENT));
    does(&mut s, "set_price", set_price(a, HOME, 0, SALE, RENT));
    does(&mut s, "rent (game)", rent(who(ANN), HOME, t, 1, 1, RENT));
    does(&mut s, "rent longer", rent(who(ANN), HOME, t, 2, 1, RENT));
    s.to(T0 + 2 * DAY);
    does(&mut s, "buy (game)", buy(who(ANN), HOME, t, 3, SALE));
    does(&mut s, "offer", offer(who(ANN), HOME, 4, SOL, RENT));
    does(&mut s, "buy (player)", buy(who(BEN), HOME, who(ANN), 5, SOL));
    does(&mut s, "give", give(who(BEN), HOME, 6, who(CLEO)));
    does(&mut s, "build", build(who(CLEO), HOME, t, [1; 32], SOL));
    does(&mut s, "set_paused", set_paused(a, true));
    does(&mut s, "set_treasury", set_treasury(a, who(TREASURY2)));
    does(&mut s, "propose_admin", propose(a, who(ADMIN2)));
    does(&mut s, "accept_admin", accept(who(ADMIN2)));
    for (what, units) in &costs {
        println!("{what}: {units} units");
        assert!(*units < 40_000, "{what}: {units}");
    }
    println!("plot {} lamports, config {} lamports, receipt {} lamports", s.least(122), s.least(107), s.least(106));
}
