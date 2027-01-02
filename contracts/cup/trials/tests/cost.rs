//! What it costs: compute units of each instruction with the fullest night there can be, and the SOL to put it on the chain.
//! `cargo test -p trials --test cost -- --nocapture` shows the table.

use trials::*;

#[test]
fn no_instruction_comes_near_the_limit() {
    let mut s = Stage::bare();
    let (host, server, n) = (who(HOST), who(SERVER), night_at(who(HOST), 1));
    let mut table: Vec<(&str, u64)> = vec![];
    let mut go = |s: &mut Stage, name, ix| {
        let units = s.go(&[ix]).unwrap_or_else(|e| panic!("{name}: {e:?}"));
        match table.iter_mut().find(|t| t.0 == name) {
            Some(t) => t.1 = t.1.max(units),
            None => table.push((name, units)),
        }
    };
    go(&mut s, "initialize", initialize(who(ADMIN), server, 5 * SOL, WAIT, WEEK));
    go(&mut s, "set_limits", set_limits(who(ADMIN), 5 * SOL, WAIT, WEEK));
    go(&mut s, "set_server", set_server(who(ADMIN), server));
    go(&mut s, "set_paused", set_paused(who(ADMIN), false));
    go(&mut s, "propose_admin", propose(who(ADMIN), who(ADMIN2)));
    go(&mut s, "accept_admin", accept(who(ADMIN2)));

    let all: Vec<_> = (0..40).map(|i| (player(i), true)).collect();
    let prizes = [SOL / 2; 8];
    let full = |s: &mut Stage, go: &mut dyn FnMut(&mut Stage, &'static str, solana_instruction::Instruction)| {
        let born = s.now();
        go(s, "create_night", create(host, 1, &prizes, 2, born + DAY));
        s.to(born + 1);
        go(s, "add_players", add(server, n, born, &all[..15]));
        go(s, "add_players", add(server, n, born, &all[15..]));
        born
    };
    let born = full(&mut s, &mut go);
    go(&mut s, "cancel_night", cancel(host, n));
    let born = { let _ = born; full(&mut s, &mut go) };
    go(&mut s, "call_off", call_off(server, n, born, host));
    let born = full(&mut s, &mut go);
    go(&mut s, "start_night", start(server, n, born));
    let won: Vec<(u8, u8)> = (0..10).map(|i| (39 - i, if i < 7 { i + 1 } else { 8 })).collect();
    go(&mut s, "submit_result", submit(server, n, born, 0, &won));
    go(&mut s, "stop_result", stop(host, n, 0));
    let look = s.look(&[n, host]);
    s.to(s.night(n).unwrap().expires_at);
    go(&mut s, "refund_expired", refund(n, host));
    s.back(&look);
    go(&mut s, "submit_result", submit(server, n, born, 1, &won));
    s.to(s.night(n).unwrap().dispute_until);
    for i in 0..5 {
        go(&mut s, "claim", claim(player(39 - i), n, i as u8, who(FRESH + i as u8)));
        go(&mut s, "pay", pay(n, 9 - i as u8, player(30 + i)));
    }
    go(&mut s, "close_night", close(n, host));

    for (name, units) in &table {
        println!("{name:15} {units:7} units");
        assert!(*units < 100_000, "{name}"); // 200,000 are given to an instruction that asks for nothing
    }
    assert_eq!(table.len(), 17);
}

#[test]
fn the_program_lies_on_the_chain_for_less_than_two_and_a_half() {
    let s = Stage::bare();
    let held = s.svm.get_account(&program_data()).unwrap();
    let (program, data) = (s.rent(36), s.rent(held.data.len()));
    println!("{} bytes: {} + {} lamports", held.data.len() - 45, program, data);
    println!("a night: {} bytes, {} lamports; the settings: {} lamports", 8 + <Night as anchor_lang::Space>::INIT_SPACE, s.night_rent(), s.rent(8 + <Config as anchor_lang::Space>::INIT_SPACE));
    // The program and its bytes only. The fee for writing them, and every night, come on top.
    assert!(program + data < 5 * SOL / 2);
}
