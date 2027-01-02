//! What a page has to send and what it will find, as the contract's own code and Solana's own libraries write it:
//! `v3/tests/wares.test.js` compares with it. `cargo test --test papers -- --nocapture`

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
        ("make", make(a, CLOAK, 50, PRICE, true)),
        ("setOffer", set_offer(a, CLOAK, SOL, false)),
        ("lowerMost", lower(a, CLOAK, 300)),
        ("buy", buy(who(ANN), CLOAK, t, PRICE)),
        ("give", give(who(ANN), CLOAK, who(CLEO))),
    ] {
        println!("PAPER {what} {}", paper(&[ix]));
    }
    println!("PAPER handOver {}", paper(&[set_offer(a, CLOAK, SOL / 1000, true), buy(a, CLOAK, t, SOL / 1000), give(a, CLOAK, who(ANN)), set_offer(a, CLOAK, PRICE, true)]));

    let mut s = Stage::new();
    let lies = |s: &Stage, what: &str, at: Address| {
        let d = s.svm.get_account(&at).unwrap().data;
        println!("LIES {what} {at} {}", hex(&d));
    };
    lies(&s, "settings", config_at());
    lies(&s, "new", piece_at(CLOAK));
    s.buys(BEN, CLOAK).unwrap();
    s.buys(ANN, CLOAK).unwrap();
    lies(&s, "anns", owned_at(CLOAK, who(ANN)));
    s.go(&[propose(a, who(ADMIN2)), set_paused(a, true), set_offer(a, CLOAK, SOL, false), lower(a, CLOAK, 2)]).unwrap();
    lies(&s, "asked", config_at());
    lies(&s, "soldOut", piece_at(CLOAK));
    lies(&s, "plenty", piece_at(CAP));
}
