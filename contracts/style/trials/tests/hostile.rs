//! What somebody would try who wants clothes for nothing, or more of them than there are; and chance, which tries
//! everything else against a simple model.

use rand::{rngs::SmallRng, Rng, SeedableRng};
use std::slice::from_ref;
use trials::*;

const FULL: u64 = 1000 * SOL;

#[test]
fn two_want_the_last_one() {
    let mut s = Stage::owned();
    s.go(&[lower(who(ADMIN), CLOAK, 2)]).unwrap();
    let (one, two) = (buy(who(BEN), CLOAK, who(TREASURY), PRICE), buy(who(CLEO), CLOAK, who(TREASURY), PRICE));
    assert!(s.go(&[one.clone(), two.clone()]).is_err(), "one after the other in one transaction");
    assert_eq!(s.stand(CLOAK).sold, 1);
    s.go(from_ref(&one)).unwrap();
    assert_eq!(s.go(&[two]), Err(shop(StyleError::SoldOut)));
    assert!(s.go(&[one]).is_err(), "the same once more");
    assert_eq!((s.has(CLOAK, who(BEN)), s.has(CLOAK, who(CLEO)), s.sol(who(CLEO)), s.sol(who(TREASURY))), (Some(2), None, FULL, FULL + 2 * PRICE));
}

#[test]
fn the_admin_changes_everything_in_front_of_the_buyer() {
    let signed = buy(who(BEN), CLOAK, who(TREASURY), PRICE);
    let a = who(ADMIN);
    for (before, why) in [
        (set_offer(a, CLOAK, PRICE + 1, true), StyleError::TooDear),
        (set_offer(a, CLOAK, PRICE, false), StyleError::NotOnSale),
        (lower(a, CLOAK, 1), StyleError::SoldOut),
        (set_paused(a, true), StyleError::Paused),
        (set_treasury(a, who(TREASURY2)), StyleError::WrongTreasury),
    ] {
        let mut s = Stage::owned();
        assert_eq!(s.go(&[before.clone(), signed.clone()]), Err(shop(why)));
        s.go(&[before]).unwrap();
        assert!(s.go(from_ref(&signed)).is_err());
        assert_eq!(s.sol(who(BEN)), FULL);
    }
}

/// An account is closed and opened again in the same transaction, with money put in between: nothing old comes back.
#[test]
fn what_is_given_away_does_not_come_back() {
    let mut s = Stage::owned();
    let (a, b, c) = (who(ANN), who(BEN), who(CLEO));
    let old = owned_at(CLOAK, a);
    s.go(&[give(a, CLOAK, b), send(a, old, SOL)]).unwrap();
    assert_eq!((s.has(CLOAK, a), s.has(CLOAK, b), s.sol(old)), (None, Some(1), SOL));
    assert!(s.gives(ANN, CLOAK, c).is_err());
    // Twice in one transaction: the second one has nothing to give.
    let mut s = Stage::owned();
    assert!(s.go(&[give(a, CLOAK, b), give(a, CLOAK, c)]).is_err());
    assert_eq!(s.has(CLOAK, a), Some(1));
    // There and back, and a new one bought in between by nobody: all still one piece.
    s.go(&[give(a, CLOAK, b), give(b, CLOAK, a), give(a, CLOAK, c)]).unwrap();
    assert_eq!((s.has(CLOAK, a), s.has(CLOAK, b), s.has(CLOAK, c), s.stand(CLOAK).sold), (None, None, Some(1), 1));
    // Given away and bought anew in one go: that is two, and both are paid.
    s.go(&[give(c, CLOAK, a), buy(c, CLOAK, who(TREASURY), PRICE)]).unwrap();
    assert_eq!((s.has(CLOAK, a), s.has(CLOAK, c), s.stand(CLOAK).sold, s.sol(who(TREASURY))), (Some(1), Some(2), 2, FULL + 2 * PRICE));
}

/// Money where something will lie, and wallets that are no wallets any more: nobody else notices.
#[test]
fn strangers_cannot_stand_in_the_way() {
    for gift in [SOL / 1000, SOL] {
        let mut s = Stage::new();
        s.go(&[send(who(CLEO), owned_at(CLOAK, who(ANN)), gift), send(who(CLEO), owned_at(CLOAK, who(BEN)), gift), send(who(CLEO), piece_at(CLOAK), gift)]).unwrap();
        s.buys(ANN, CLOAK).unwrap();
        s.gives(ANN, CLOAK, who(BEN)).unwrap();
        assert_eq!((s.has(CLOAK, who(ANN)), s.has(CLOAK, who(BEN))), (None, Some(1)));
    }
    let mut s = Stage::owned();
    // Ann hands her wallet to a program: she cannot pay for anything new, and nobody else is stopped.
    s.go(&[assign(who(ANN), who(77))]).unwrap();
    assert!(s.buys(ANN, CAP).is_err());
    assert_eq!(s.has(CLOAK, who(ANN)), Some(1));
    s.buys(BEN, CLOAK).unwrap();
    // An empty purse of the game is opened by the next sale, a wallet with too little pays nothing at all.
    s.fill(who(TREASURY), 0);
    s.buys(BEN, CAP).unwrap();
    assert_eq!(s.sol(who(TREASURY)), PRICE);
    s.fill(who(CLEO), PRICE);
    assert!(s.buys(CLEO, CLOAK).is_err());
    assert_eq!((s.sol(who(CLEO)), s.stand(CLOAK).sold), (PRICE, 2));
}

/// The purse is an empty address that only later becomes a piece: money would lie there for ever, so nothing is sold.
#[test]
fn nobody_pays_into_an_account_of_this_program() {
    let mut s = Stage::new();
    let later = piece_at("later");
    s.go(&[send(who(CLEO), later, SOL)]).unwrap();
    s.go(&[set_treasury(who(ADMIN), later)]).unwrap();
    s.go(&[make(who(ADMIN), "later", 1, PRICE, true)]).unwrap();
    let has = s.sol(who(ANN));
    for what in [CLOAK, CAP, "later"] { assert!(s.buys(ANN, what).is_err()) }
    assert_eq!(s.buys(ANN, CLOAK), Err(shop(StyleError::BadWallet)));
    assert_eq!((s.sol(who(ANN)), s.stand(CLOAK).sold), (has, 0));
    s.go(&[set_treasury(who(ADMIN), who(TREASURY))]).unwrap();
    s.buys(ANN, CLOAK).unwrap();
}

// ---- Chance ----

const PEOPLE: [u8; 7] = [ANN, BEN, CLEO, TREASURY, TREASURY2, ADMIN, ADMIN2];
const NAMES: [&str; 3] = [CLOAK, CAP, "medal"];

/// The book as somebody would keep it by hand: who has which number of what, and how much money.
struct Model {
    paused: bool,
    treasury: u8,
    pieces: Vec<Stand>,
    has: Vec<Vec<Option<u32>>>,
    money: Vec<u64>,
    least: u64,
    stays: u64,
}
fn spot(n: u8) -> usize {
    PEOPLE.iter().position(|p| *p == n).unwrap()
}

fn run(seed: u64, steps: usize, tally: &mut [[u64; 2]; 8]) {
    let mut g = SmallRng::seed_from_u64(seed);
    let mut s = Stage::bare();
    s.go(&[initialize(who(ADMIN), who(TREASURY))]).unwrap();
    for n in NAMES { s.go(&[make(who(ADMIN), n, g.random_range(1..=12), PRICE, true)]).unwrap(); }
    for n in PEOPLE { let has = [SOL / 10, 2 * SOL, 20 * SOL][g.random_range(0..3)]; s.fill(who(n), has); }
    let mut m = Model {
        paused: false,
        treasury: TREASURY,
        pieces: NAMES.iter().map(|n| s.stand(n)).collect(),
        has: NAMES.iter().map(|_| vec![None; PEOPLE.len()]).collect(),
        money: PEOPLE.iter().map(|n| s.sol(who(*n))).collect(),
        least: s.least(0),
        stays: s.least(62),
    };
    let all: u64 = m.money.iter().sum();
    for step in 0..steps {
        let i = g.random_range(0..NAMES.len());
        let (name, p) = (NAMES[i], m.pieces[i]);
        let (n, to) = (PEOPLE[g.random_range(0..PEOPLE.len())], PEOPLE[g.random_range(0..PEOPLE.len())]);
        let admin = if g.random_bool(0.9) { ADMIN } else { n };
        let price = match g.random_range(0..10) { 0 => 0, 1 => SOL, 2 => SOL + 1, 3 => SOL / 1000, 4 => SOL / 1000 - 1, 5 => g.random(), _ => g.random_range(SOL / 1000..=SOL / 10) };
        let kind = [0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 3, 4, 5, 6, 7, 7][g.random_range(0..18)];
        // First the model says whether it may be, and does it. Then the contract is asked.
        let (ix, may) = match kind {
            0 => {
                let purse = if g.random_bool(0.95) { m.treasury } else { to };
                let most = if g.random_bool(0.9) { p.price } else { g.random_range(0..=2 * p.price) };
                let costs = p.price + m.stays;
                let left = m.money[spot(n)] as i128 - costs as i128;
                let may = !m.paused && purse == m.treasury && n != purse && p.on_sale && p.sold < p.most && p.price <= most && m.has[i][spot(n)].is_none() && (left == 0 || left >= m.least as i128);
                if may {
                    m.money[spot(n)] -= costs;
                    m.money[spot(purse)] += p.price;
                    m.pieces[i].sold += 1;
                    m.has[i][spot(n)] = Some(p.sold + 1);
                }
                (buy(who(n), name, who(purse), most), may)
            }
            1 => {
                // Mostly somebody who has one.
                let by = PEOPLE.iter().copied().find(|n| g.random_bool(0.6) && m.has[i][spot(*n)].is_some()).unwrap_or(n);
                let (a, b) = (spot(by), spot(to));
                let left = m.money[a] as i128 - m.stays as i128;
                let may = a != b && m.has[i][a].is_some() && m.has[i][b].is_none() && m.money[b] >= m.least && left >= 0;
                if may { m.has[i][b] = m.has[i][a].take() }
                (give(who(by), name, who(to)), may)
            }
            2 => {
                let on = g.random_bool(0.85);
                let may = admin == ADMIN && (SOL / 1000..=SOL).contains(&price);
                if may { m.pieces[i].price = price; m.pieces[i].on_sale = on }
                (set_offer(who(admin), name, price, on), may)
            }
            3 => {
                let most = g.random_range(0..=p.most + 1);
                let may = admin == ADMIN && most < p.most && most >= p.sold.max(1);
                if may { m.pieces[i].most = most }
                (lower(who(admin), name, most), may)
            }
            4 => {
                let on = g.random_bool(0.2);
                if admin == ADMIN { m.paused = on }
                (set_paused(who(admin), on), admin == ADMIN)
            }
            5 => {
                let new = if g.random_bool(0.5) { TREASURY } else { TREASURY2 };
                if admin == ADMIN { m.treasury = new }
                (set_treasury(who(admin), who(new)), admin == ADMIN)
            }
            6 => (make(who(ADMIN), name, 50, PRICE, true), false),
            _ => {
                // Ordinary money between people, which the contract has nothing to do with.
                let (a, b) = (spot(n), spot(to));
                let sum = m.money[a] / 2;
                let may = a != b && (sum == 0 || m.money[a] - sum >= m.least && m.money[b] + sum >= m.least);
                if may { m.money[a] -= sum; m.money[b] += sum }
                (send(who(n), who(to), if a == b { 2 * sum + 2 } else { sum }), may)
            }
        };
        let got = s.go(&[ix]);
        assert_eq!(got.is_ok(), may, "seed {seed} step {step} kind {kind}: {got:?}, {p:?}");
        tally[kind][may as usize] += 1;
        // Everything is as the model says: every piece, who has which number of it, every purse, and nothing came or went.
        let mut out = 0;
        for (k, n) in NAMES.iter().enumerate() {
            let now = s.stand(n);
            assert_eq!(now, m.pieces[k], "seed {seed} step {step}");
            let has: Vec<_> = PEOPLE.iter().map(|x| s.has(n, who(*x))).collect();
            assert_eq!(has, m.has[k], "seed {seed} step {step}");
            // There are as many as were sold, each number once.
            let mut numbers: Vec<u32> = has.into_iter().flatten().collect();
            numbers.sort_unstable();
            assert_eq!(numbers, (1..=now.sold).collect::<Vec<_>>());
            assert!(now.sold <= now.most);
            out += numbers.len() as u64 * m.stays;
        }
        for (k, n) in PEOPLE.iter().enumerate() { assert_eq!(s.sol(who(*n)), m.money[k], "seed {seed} step {step} {n}") }
        assert_eq!(m.money.iter().sum::<u64>() + out, all);
        let c = s.config();
        assert_eq!((c.paused, c.treasury, c.admin), (m.paused, pk(who(m.treasury)), pk(who(ADMIN))));
    }
}

/// `RUNS` and `STEPS` make it longer, `SEED` begins elsewhere.
#[test]
fn chance_against_a_simple_book() {
    let read = |k: &str, d: u64| std::env::var(k).ok().and_then(|v| v.parse().ok()).unwrap_or(d);
    let (runs, steps, seed) = (read("RUNS", 200), read("STEPS", 200) as usize, read("SEED", 1));
    let tallies: Vec<_> = std::thread::scope(|scope| {
        let hands: Vec<_> = (0..6).map(|k| scope.spawn(move || {
            let mut tally = [[0; 2]; 8];
            for r in (k..runs).step_by(6) { run(seed + r, steps, &mut tally) }
            tally
        })).collect();
        hands.into_iter().map(|h| h.join().unwrap()).collect()
    });
    for (k, what) in ["buy", "give", "offer", "lower", "pause", "treasury", "make again", "send"].iter().enumerate() {
        let (no, yes) = tallies.iter().fold((0, 0), |a, t| (a.0 + t[k][0], a.1 + t[k][1]));
        println!("{what}: {yes} done, {no} refused");
        assert!((*what == "make again" || yes > 0) && no > 0, "{what} was not tried both ways");
    }
}
