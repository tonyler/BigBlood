//! What a page has to send and what it will find, as the contract's own code and Solana's own libraries write it:
//! `v3/tests/deeds.test.js` compares with it. `cargo test --test papers -- --nocapture`

use solana_instruction::Instruction;
use solana_message::{Hash, Message};
use trials::*;

fn hex(b: &[u8]) -> String {
    b.iter().map(|x| format!("{x:02x}")).collect()
}
/// A transaction nobody has signed yet: PAYER pays, and the newest block is called 50.
fn paper(ixs: &[Instruction]) -> String {
    let m = Message::new_with_blockhash(ixs, Some(&who(PAYER)), &Hash::new_from_array(who(50).to_bytes()));
    let n = m.header.num_required_signatures;
    hex(&[&[n][..], &vec![0; 64 * n as usize], &m.serialize()].concat())
}

#[test]
fn papers() {
    let (a, t) = (who(ADMIN), who(TREASURY));
    for (what, ix) in [
        ("initialize", initialize(a, t)),
        ("offerAdmin", propose(a, who(ADMIN2))),
        ("acceptAdmin", accept(who(ADMIN2))),
        ("setTreasury", set_treasury(a, who(TREASURY2))),
        ("setPaused", set_paused(a, true)),
        ("make", make(a, HOME, SALE, RENT)),
        ("setPrice", set_price(a, HOME, 7, SALE, 0)),
        ("buy", buy(who(ANN), HOME, t, 3, SALE)),
        ("rent", rent(who(BEN), HOME, who(ANN), 300, 30, 30 * RENT)),
        ("offer", offer(who(ANN), HOME, u64::MAX - 1, 5 * SOL, RENT)),
        ("give", give(who(ANN), HOME, 4, who(CLEO))),
        ("build", build(who(ANN), HOME, t, who(50).to_bytes(), 60 * SOL / 1000)),
    ] {
        println!("PAPER {what} {}", paper(&[ix]));
    }
    println!("PAPER handOver {}", paper(&[set_price(a, HOME, 0, SOL / 1000, 0), buy(a, HOME, t, 1, SOL / 1000), give(a, HOME, 2, who(ANN))]));

    let mut s = Stage::new();
    let lies = |s: &Stage, what: &str, at: Address| {
        let d = s.svm.get_account(&at).unwrap().data;
        println!("LIES {what} {at} {}", hex(&d));
    };
    lies(&s, "settings", config_at());
    lies(&s, "new", plot_at(HOME));
    s.rents(BEN, HOME, 3).unwrap();
    lies(&s, "let", plot_at(HOME));
    s.to(T0 + 3 * DAY);
    s.buys(ANN, HOME).unwrap();
    s.offers(ANN, HOME, SOL, RENT).unwrap();
    s.rents(CLEO, HOME, 30).unwrap();
    lies(&s, "letByAnn", plot_at(HOME));
    s.builds(CLEO, HOME, who(50).to_bytes(), 60 * SOL / 1000).unwrap();
    lies(&s, "work", work_at(who(CLEO), who(50).to_bytes()));
    s.go(&[propose(a, who(ADMIN2)), set_paused(a, true)]).unwrap();
    lies(&s, "asked", config_at());
    lies(&s, "shop", plot_at(SHOP));
}
