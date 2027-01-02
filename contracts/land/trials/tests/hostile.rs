//! What somebody would try who wants land or money for nothing, or only wants to stand in the way; and chance, which
//! tries everything else against a simple model.

use rand::{rngs::SmallRng, Rng, SeedableRng};
use trials::*;

const FULL: u64 = 1000 * SOL;

#[test]
fn two_want_the_same_plot() {
    let mut s = Stage::new();
    let (one, two) = (buy(who(ANN), HOME, who(TREASURY), 0, SALE), buy(who(BEN), HOME, who(TREASURY), 0, SALE));
    assert!(s.go(&[one.clone(), two.clone()]).is_err(), "one after the other in one transaction");
    assert_eq!(s.stand(HOME).owner, NOBODY);
    s.go(std::slice::from_ref(&one)).unwrap();
    // The second pays nobody: neither the game nor Ann.
    assert!(s.go(&[two]).is_err());
    assert!(s.go(&[buy(who(BEN), HOME, who(ANN), 0, SALE)]).is_err());
    assert!(s.go(&[one]).is_err(), "the same once more");
    assert_eq!((s.sol(who(ANN)), s.sol(who(BEN)), s.sol(who(TREASURY))), (FULL - SALE, FULL, FULL + SALE));
}

#[test]
fn the_owner_changes_the_price_in_front_of_the_buyer() {
    let mut s = Stage::owned();
    s.offers(ANN, HOME, SOL, RENT).unwrap();
    let signed = buy(who(BEN), HOME, who(ANN), 2, SOL);
    // In the same transaction, in front of it: dearer, cheaper, let to a friend, given away and back.
    for before in [
        vec![offer(who(ANN), HOME, 2, 5 * SOL, RENT)],
        vec![offer(who(ANN), HOME, 2, SOL / 2, RENT)],
        vec![rent(who(CLEO), HOME, who(ANN), 2, 30, SOL)],
        vec![give(who(ANN), HOME, 2, who(CLEO)), give(who(CLEO), HOME, 3, who(ANN)), offer(who(ANN), HOME, 4, SOL, RENT)],
    ] {
        let mut all = before;
        all.push(signed.clone());
        assert_eq!(s.go(&all), Err(land(LandError::Changed)));
    }
    s.go(&[signed]).unwrap();
}

/// Money on a plot, or a wallet that is no wallet any more: nothing else notices.
#[test]
fn wallets_that_went_wrong_block_only_themselves() {
    let mut s = Stage::owned();
    s.offers(ANN, HOME, SOL, RENT).unwrap();
    for gift in [1, SOL] {
        s.go(&[send(who(CLEO), plot_at(HOME), gift), send(who(CLEO), config_at(), gift)]).unwrap();
    }
    let has = s.sol(plot_at(HOME));
    // Ann gives her wallet to a program. She is paid all the same.
    s.go(&[assign(who(ANN), who(77))]).unwrap();
    s.rents(BEN, HOME, 1).unwrap();
    s.to(T0 + DAY);
    s.buys(BEN, HOME).unwrap();
    assert_eq!((s.sol(who(ANN)), s.stand(HOME).owner, s.sol(plot_at(HOME))), (FULL - SALE + rest(RENT) + rest(SOL), who(BEN), has));
    // Somebody whose wallet belongs to a program cannot pay, and so cannot buy.
    assert!(s.buys(ANN, SHOP).is_err());
    // A wallet that becomes a program: whether it can be paid is up to the chain. It is paid in full or keeps its land, nothing
    // in between, and the others do not notice.
    let mut a = s.svm.get_account(&id()).unwrap();
    assert!(a.executable);
    a.lamports = s.sol(who(BEN));
    s.offers(BEN, HOME, SOL, 0).unwrap();
    s.svm.set_account(who(BEN), a).unwrap();
    let (before, ben, cleo) = (s.stand(HOME), s.sol(who(BEN)), s.sol(who(CLEO)));
    match s.buys(CLEO, HOME) {
        Ok(_) => assert_eq!((s.stand(HOME).owner, s.sol(who(BEN)), s.sol(who(CLEO))), (who(CLEO), ben + rest(SOL), cleo - SOL)),
        Err(_) => assert_eq!((s.stand(HOME), s.sol(who(BEN)), s.sol(who(CLEO))), (before, ben, cleo)),
    }
    s.buys(CLEO, SHOP).unwrap();
}

/// What belongs to this program has no way to give money out again. So nobody pays anything to it.
#[test]
fn an_account_owned_by_this_program_can_sell_nothing() {
    let mut s = Stage::owned();
    s.offers(ANN, HOME, SOL, RENT).unwrap();
    s.go(&[assign(who(ANN), id())]).unwrap();
    let (before, ann, cleo) = (s.stand(HOME), s.sol(who(ANN)), s.sol(who(CLEO)));
    assert_eq!(s.buys(CLEO, HOME), Err(land(LandError::BadWallet)));
    assert_eq!(s.rents(CLEO, HOME, 1), Err(land(LandError::BadWallet)));
    assert_eq!((s.stand(HOME), s.sol(who(ANN)), s.sol(who(CLEO))), (before, ann, cleo));
    // It is still hers: she takes the offer back and gives it to somebody with a wallet, and that one sells.
    s.offers(ANN, HOME, 0, 0).unwrap();
    s.gives(ANN, HOME, who(BEN)).unwrap();
    s.offers(BEN, HOME, SOL, 0).unwrap();
    s.buys(CLEO, HOME).unwrap();
    // The purse of the game is an account that only later becomes a plot: then the game sells nothing, until it has another purse.
    let later = plot_at("later");
    s.go(&[send(who(CLEO), later, SOL)]).unwrap();
    s.go(&[set_treasury(who(ADMIN), later), make(who(ADMIN), "later", SALE, RENT)]).unwrap();
    assert_eq!(s.buys(CLEO, SHOP), Err(land(LandError::BadWallet)));
    assert_eq!(s.rents(CLEO, SHOP, 1), Err(land(LandError::BadWallet)));
    assert!(s.buys(CLEO, "later").is_err() && s.rents(CLEO, "later", 1).is_err());
    // Nothing can be built either. But players deal with each other as before, and the seller gets all of it.
    assert_eq!(s.builds(CLEO, HOME, [1; 32], SOL), Err(land(LandError::BadWallet)));
    s.offers(CLEO, HOME, SOL, RENT).unwrap();
    let (has, ben) = (s.sol(later), s.sol(who(BEN)));
    s.rents(BEN, HOME, 1).unwrap();
    s.to(T0 + DAY);
    s.buys(BEN, HOME).unwrap();
    assert_eq!((s.sol(later), s.sol(who(BEN))), (has, ben - RENT - SOL));
    s.go(&[set_treasury(who(ADMIN), who(TREASURY))]).unwrap();
    s.buys(CLEO, "later").unwrap();
}

#[test]
fn a_broken_treasury_is_replaced() {
    let mut s = Stage::new();
    // The wallet is emptied altogether: the next sale opens it again.
    s.fill(who(TREASURY), 0);
    s.buys(ANN, HOME).unwrap();
    assert_eq!(s.sol(who(TREASURY)), SALE);
    s.go(&[set_treasury(who(ADMIN), who(TREASURY2))]).unwrap();
    s.buys(ANN, SHOP).unwrap();
    assert_eq!((s.sol(who(TREASURY)), s.sol(who(TREASURY2))), (SALE, FULL + SALE));
}

/// The turn is at its very end: then the plot stands still, and does not begin again at zero.
#[test]
fn sums_never_run_over() {
    let mut s = Stage::owned();
    let mut a = s.svm.get_account(&plot_at(HOME)).unwrap();
    a.data[26..34].copy_from_slice(&u64::MAX.to_le_bytes());
    s.svm.set_account(plot_at(HOME), a).unwrap();
    assert_eq!(s.offers(ANN, HOME, 0, 0), Err(land(LandError::Sums)));
}

// ---- Chance ----

const PEOPLE: [u8; 6] = [ANN, BEN, CLEO, TREASURY, TREASURY2, ADMIN];
const NAMES: [&str; 4] = [HOME, SHOP, "sunvale-h-001", "sunvale-r-017"];

/// The book as somebody would keep it by hand. It knows nothing of accounts, only who has what.
struct Model {
    now: i64,
    paused: bool,
    treasury: u8,
    plots: Vec<Stand>,
    money: Vec<(Address, u64)>,
    least: u64,
}
impl Model {
    fn purse(&mut self, a: Address) -> &mut u64 {
        &mut self.money.iter_mut().find(|m| m.0 == a).unwrap().1
    }
    fn seller(&self, i: usize) -> Address {
        if self.plots[i].owner == NOBODY { who(self.treasury) } else { self.plots[i].owner }
    }
    fn let_to(&self, i: usize) -> Option<Address> {
        (self.plots[i].guest != NOBODY && self.now < self.plots[i].until).then_some(self.plots[i].guest)
    }
    fn can_pay(&mut self, a: Address, to: Address, sum: u64) -> bool {
        let (has, back, least) = (*self.purse(a), if a == who(self.treasury) { self.fee(to, sum) } else { 0 }, self.least);
        has >= sum && (has - sum + back == 0 || has - sum + back >= least)
    }
    fn fee(&mut self, seller: Address, sum: u64) -> u64 {
        let (game, least) = (who(self.treasury), self.least);
        if seller == game || *self.purse(game) + part(sum) < least { 0 } else { part(sum) }
    }
    /// What is paid for land: the seller gets it, and the game its part.
    fn deals(&mut self, from: Address, seller: Address, sum: u64) {
        let (fee, game) = (self.fee(seller, sum), who(self.treasury));
        self.pays(from, seller, sum - fee);
        self.pays(from, game, fee);
    }
    fn pays(&mut self, from: Address, to: Address, sum: u64) {
        *self.purse(from) -= sum;
        *self.purse(to) += sum;
    }
    /// Something on this plot has happened.
    fn done(&mut self, i: usize) {
        if self.let_to(i).is_none() {
            self.plots[i].guest = NOBODY;
            self.plots[i].until = 0;
        }
        self.plots[i].turn += 1;
    }
}
fn price_ok(p: u64, most: u64) -> bool {
    p == 0 || (SOL / 1000..=most).contains(&p)
}

fn run(seed: u64, steps: usize, tally: &mut [[u64; 2]; 10]) {
    let mut g = SmallRng::seed_from_u64(seed);
    let mut s = Stage::bare();
    s.go(&[initialize(who(ADMIN), who(TREASURY))]).unwrap();
    for n in NAMES { s.go(&[make(who(ADMIN), n, SALE, RENT)]).unwrap(); }
    for n in PEOPLE { let has = [SOL / 10, 2 * SOL, 20 * SOL][g.random_range(0..3)]; s.fill(who(n), has); }
    let mut m = Model {
        now: T0,
        paused: false,
        treasury: TREASURY,
        plots: NAMES.iter().map(|n| s.stand(n)).collect(),
        money: PEOPLE.iter().map(|n| (who(*n), s.sol(who(*n)))).collect(),
        least: s.least(0),
    };
    let mut all: u64 = m.money.iter().map(|x| x.1).sum();
    let land_has: Vec<u64> = NAMES.iter().map(|n| s.sol(plot_at(n))).collect();
    // The receipts are for ever, and so are their deposits.
    let (receipt, mut built) = (s.least(106), vec![]);
    for step in 0..steps {
        // Time goes on: often not at all, sometimes just to the edge of a rent.
        let i = g.random_range(0..NAMES.len());
        let t = match g.random_range(0..10) {
            0 => m.now + 1,
            1 => m.now + g.random_range(0..DAY),
            2 => m.now + g.random_range(0..12 * DAY),
            3 if m.plots[i].until > m.now + 1 => m.plots[i].until + g.random_range(-1..=1),
            _ => m.now,
        };
        m.now = t;
        s.to(t);
        let (n, p) = (PEOPLE[g.random_range(0..PEOPLE.len())], m.plots[i]);
        // Mostly the right one asks, or else nearly everything would be refused.
        let owner = PEOPLE.iter().copied().find(|n| who(*n) == p.owner);
        let by = if g.random_bool(0.75) { owner.unwrap_or(n) } else { n };
        let turn = if g.random_bool(0.95) { p.turn } else { p.turn.wrapping_add(g.random_range(0..3)).wrapping_sub(1) };
        let fresh = turn == p.turn;
        let seller = if g.random_bool(0.95) { m.seller(i) } else { who(PEOPLE[g.random_range(0..PEOPLE.len())]) };
        let price = |g: &mut SmallRng, top: u64| match g.random_range(0..10) { 0 => 0, 1 => top, 2 => top + 1, 3 => SOL / 1000, 4 => SOL / 1000 - 1, 5 => g.random(), _ => g.random_range(SOL / 1000..=top / 10) };
        let (sale, day) = (price(&mut g, 5 * SOL), price(&mut g, SOL * 15 / 100));
        let name = NAMES[i];
        let kind = [0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 4, 4, 5, 6, 7, 8, 9, 9][g.random_range(0..20)];
        let (me, right, game) = (who(n), seller == m.seller(i), who(m.treasury));
        // First the model says whether it may be, and does it. Then the contract is asked.
        let (ix, may) = match kind {
            0 => {
                let most = if g.random_bool(0.9) { p.sale } else { g.random_range(0..=p.sale) };
                let may = !m.paused && fresh && right && seller != me && m.let_to(i).is_none() && p.sale > 0 && p.sale <= most && m.can_pay(me, seller, p.sale);
                if may {
                    m.deals(me, seller, p.sale);
                    m.plots[i] = Stand { turn: p.turn + 1, owner: me, sale: 0, rent: 0, guest: NOBODY, until: 0 };
                }
                (with_purse(buy(me, name, seller, turn, most), game), may)
            }
            1 => {
                let days = [1, 1, 2, 7, 29, 30, 31, 0][g.random_range(0..8)];
                let guest = m.let_to(i);
                let me = if g.random_bool(0.5) { guest.unwrap_or(me) } else { me };
                let sum = p.rent * days as u64;
                let most = if g.random_bool(0.9) { sum } else { g.random_range(0..=sum) };
                let end = if guest.is_some() { p.until } else { m.now } + days as i64 * DAY;
                let may = !m.paused && fresh && right && seller != me && guest.is_none_or(|x| x == me) && p.rent > 0 && (1..=30).contains(&days) && end <= m.now + 30 * DAY && sum <= most && m.can_pay(me, seller, sum);
                if may {
                    m.deals(me, seller, sum);
                    m.plots[i] = Stand { turn: p.turn + 1, guest: me, until: end, ..p };
                }
                (with_purse(rent(me, name, seller, turn, days, most), game), may)
            }
            2 => {
                let may = fresh && who(by) == p.owner && price_ok(sale, 5 * SOL) && price_ok(day, SOL * 15 / 100);
                if may { m.done(i); m.plots[i].sale = sale; m.plots[i].rent = day }
                (offer(who(by), name, turn, sale, day), may)
            }
            3 => {
                let to = who(n);
                let may = fresh && who(by) == p.owner && to != p.owner && m.let_to(i).is_none() && *m.purse(to) >= m.least;
                if may { m.plots[i] = Stand { turn: p.turn + 1, owner: to, sale: 0, rent: 0, guest: NOBODY, until: 0 } }
                (give(who(by), name, turn, to), may)
            }
            4 => {
                let may = fresh && p.owner == NOBODY && price_ok(sale, 5 * SOL) && price_ok(day, SOL * 15 / 100);
                if may { m.done(i); m.plots[i].sale = sale; m.plots[i].rent = day }
                (set_price(who(ADMIN), name, turn, sale, day), may)
            }
            5 => {
                let on = g.random_bool(0.2);
                let may = n == ADMIN || g.random_bool(0.5);
                if may { m.paused = on }
                (set_paused(if may { who(ADMIN) } else { me }, on), may)
            }
            6 => {
                let to = if g.random_bool(0.5) { TREASURY } else { TREASURY2 };
                m.treasury = to;
                (set_treasury(who(ADMIN), who(to)), true)
            }
            7 => (make(who(ADMIN), name, SALE, RENT), false),
            9 => {
                // Something is built: by whoever has the land, or somebody else, and sometimes the same once more.
                let holds = m.let_to(i).unwrap_or(p.owner);
                let me = if holds != NOBODY && g.random_bool(0.75) { holds } else { me };
                let print = [g.random_range(0..3); 32];
                let (new, left) = (!built.contains(&(me, print)), m.purse(me).checked_sub(receipt).and_then(|x| x.checked_sub(sale)));
                let may = !m.paused && me == holds && me != game && price_ok(sale, 5 * SOL) && sale > 0 && new && left.is_some_and(|x| x == 0 || x >= m.least);
                if may {
                    m.pays(me, game, sale);
                    *m.purse(me) -= receipt;
                    all -= receipt;
                    built.push((me, print));
                }
                (build(me, name, game, print, sale), may)
            }
            _ => {
                // Ordinary money between people, which the contract has nothing to do with.
                let to = PEOPLE[g.random_range(0..PEOPLE.len())];
                let has = *m.purse(me);
                let sum = has / 2;
                // Half of nothing is nothing, and nobody minds.
                let may = to != n && (sum == 0 || has - sum >= m.least && *m.purse(who(to)) + sum >= m.least);
                if may { m.pays(me, who(to), sum) }
                (send(me, who(to), if to == n { has + 1 } else { sum }), may)
            }
        };
        let got = s.go(&[ix]);
        assert_eq!(got.is_ok(), may, "seed {seed} step {step} kind {kind}: {got:?}, {p:?}");
        tally[kind][may as usize] += 1;
        // Everything is as the model says: every plot, every purse, and nothing came or went.
        for (k, n) in NAMES.iter().enumerate() {
            let x = s.stand(n);
            assert_eq!(x, m.plots[k], "seed {seed} step {step}");
            assert_eq!(s.sol(plot_at(n)), land_has[k]);
            assert!(x.guest == NOBODY || x.guest != x.owner && x.until > 0);
        }
        for (a, has) in &m.money { assert_eq!(s.sol(*a), *has, "seed {seed} step {step}") }
        assert_eq!(m.money.iter().map(|x| x.1).sum::<u64>(), all);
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
        let hands: Vec<_> = (0..8).map(|k| scope.spawn(move || {
            let mut tally = [[0; 2]; 10];
            for r in (k..runs).step_by(8) { run(seed + r, steps, &mut tally) }
            tally
        })).collect();
        hands.into_iter().map(|h| h.join().unwrap()).collect()
    });
    for (k, what) in ["buy", "rent", "offer", "give", "price", "pause", "treasury", "make again", "send", "build"].iter().enumerate() {
        let (no, yes) = tallies.iter().fold((0, 0), |a, t| (a.0 + t[k][0], a.1 + t[k][1]));
        println!("{what}: {yes} done, {no} refused");
        assert!((*what == "make again" || yes > 0) && (*what == "treasury" || no > 0), "{what} was not tried both ways");
    }
}
