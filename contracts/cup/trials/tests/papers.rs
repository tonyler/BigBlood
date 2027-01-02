//! Writes down every instruction and some accounts just as the contract's own code makes them, for the tests of
//! `v3/src/game/pot.js`: `cargo test -p trials --test papers -- --ignored --nocapture`, one line of JSON each.

use solana_instruction::Instruction;
use trials::*;

fn hex(b: &[u8]) -> String {
    b.iter().map(|x| format!("{x:02x}")).collect()
}
fn step(name: &str, ix: Instruction) {
    let keys: Vec<_> = ix.accounts.iter().map(|k| format!("[\"{}\",{},{}]", k.pubkey, k.is_signer, k.is_writable)).collect();
    println!("{{\"step\":\"{name}\",\"keys\":[{}],\"data\":\"{}\"}}", keys.join(","), hex(&ix.data));
}
fn account(s: &Stage, name: &str, a: Address) {
    let x = s.svm.get_account(&a).unwrap();
    println!("{{\"account\":\"{name}\",\"at\":\"{a}\",\"owner\":\"{}\",\"lamports\":{},\"data\":\"{}\"}}", x.owner, x.lamports, hex(&x.data));
}

#[test]
#[ignore = "prints, and checks nothing"]
fn papers() {
    let (admin, server, host, night) = (who(ADMIN), who(SERVER), who(HOST), night_at(who(HOST), 1));
    let list: Vec<_> = (0..25).map(|i| (player(i), i % 2 == 0)).collect();
    step("initialize", initialize(admin, server, 5 * SOL, WAIT, WEEK));
    step("offerAdmin", propose(admin, who(ADMIN2)));
    step("acceptAdmin", accept(who(ADMIN2)));
    step("setServer", set_server(admin, who(SERVER2)));
    step("setLimits", set_limits(admin, SOL, 60, DAY));
    step("setPaused", set_paused(admin, true));
    step("create", create(host, 1, &[SOL, SOL / 2, SOL / 4 + 1], 3, T0 + DAY));
    step("add", add(server, night, T0, &list));
    step("start", start(server, night, T0));
    step("result", submit(server, night, T0, 1, &[(4, 1), (2, 2), (3, 2)]));
    step("stop", stop(host, night, 1));
    step("claim", claim(player(3), night, 2, who(FRESH)));
    step("pay", pay(night, 0, player(4)));
    step("cancel", cancel(host, night));
    step("callOff", call_off(server, night, T0, host));
    step("refund", refund(night, host));
    step("close", close(night, host));

    let mut s = Stage::new();
    s.go(&[create(host, 1, &[SOL, SOL / 2, SOL / 4 + 1], 3, T0 + DAY)]).unwrap();
    account(&s, "open", night);
    s.go(&[add(server, night, T0, &list[..5])]).unwrap();
    s.go(&[start(server, night, T0)]).unwrap();
    s.to(T0 + 100);
    s.result(night, &[(0, 1), (1, 2), (2, 3)]).unwrap();
    s.go(&[stop(host, night, 0)]).unwrap();
    account(&s, "stopped", night);
    s.result(night, &[(4, 1), (2, 2), (3, 2)]).unwrap();
    s.to(T0 + 100 + 4 * WAIT);
    s.go(&[claim(player(3), night, 2, who(FRESH))]).unwrap();
    account(&s, "paying", night);
    account(&s, "settings", config_at());
}
