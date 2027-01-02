//! Thousands of evenings by chance: every step, sensible or not, is done by the contract and by a plain model of the
//! rules beside it, and after each one every account has to agree to the lamport. Then the search for stuck money:
//! from every state that was reached, strangers alone bring every pot to its end.
//! `EVENINGS` is how many (3000 if nothing is said), `SEED` where to begin.

use rand::{rngs::SmallRng, seq::IndexedRandom, Rng, SeedableRng};
use std::collections::BTreeMap;
use trials::*;

const HOSTS: [u8; 2] = [HOST, HOST2];
const SERVERS: [u8; 2] = [SERVER, SERVER2];
const KEYS: usize = 44;

#[derive(Clone, Debug)]
struct Evening {
    state: u8, // 0 open, 1 started, 2 result
    born: i64,
    end: i64,
    prizes: Vec<u64>,
    least: u8,
    stops: u8,
    by: Option<usize>, // whose result it is
    list: Vec<(usize, bool)>,
    won: Vec<(usize, u8, u64, bool)>, // number on the list, place, sum, paid
    wait: i64,
    last: i64,
    extra: u64, // from strangers
}
impl Evening {
    fn owed(&self) -> u64 {
        self.prizes.iter().sum::<u64>() - self.won.iter().filter(|w| w.3).map(|w| w.2).sum::<u64>()
    }
}

#[derive(Clone)]
struct Model {
    now: i64,
    rent: u64,
    paused: bool,
    server: usize,
    limits: (u64, i64, i64),
    paid: (u64, u64),
    nights: BTreeMap<(usize, u64), Evening>,
    loose: BTreeMap<(usize, u64), u64>, // sent to where no night is
    money: BTreeMap<Address, u64>,
}

#[derive(Clone, Debug)]
enum Step {
    Wait(i64),
    Create { h: usize, n: u64, prizes: Vec<u64>, least: u8, end: i64 },
    Add { h: usize, n: u64, by: usize, born: i64, list: Vec<(usize, bool)> },
    Start { h: usize, n: u64, by: usize, born: i64 },
    Submit { h: usize, n: u64, by: usize, born: i64, stops: u8, ranks: Vec<(u8, u8)> },
    Stop { h: usize, n: u64, by: usize, stops: u8 },
    Claim { h: usize, n: u64, by: usize, slot: u8, to: Address },
    Pay { h: usize, n: u64, slot: u8, to: usize },
    Cancel { h: usize, n: u64, by: usize },
    CallOff { h: usize, n: u64, by: usize, born: i64 },
    Refund { h: usize, n: u64, to: usize },
    Close { h: usize, n: u64, to: usize },
    Donate { h: usize, n: u64, sum: u64 },
    Server(usize),
    Limits(u64, i64, i64),
    Pause(bool),
}

fn host(h: usize) -> Address {
    who(HOSTS[h])
}
fn at(h: usize, n: u64) -> Address {
    night_at(host(h), n)
}

/// Places and sums from nothing but the sentence "1, 1, 3, and those who share a place share the prizes".
fn sums(prizes: &[u64], players: usize, ranks: &[(u8, u8)]) -> Option<Vec<(usize, u8, u64, bool)>> {
    if ranks.is_empty() || ranks.len() > 10 {
        return None;
    }
    let mut out = vec![];
    for (i, (p, place)) in ranks.iter().enumerate() {
        let before = ranks.iter().filter(|q| q.1 < *place).count();
        let same = ranks.iter().filter(|q| q.1 == *place).count();
        let sorted = i == 0 || ranks[i - 1].1 <= *place;
        let once = ranks.iter().filter(|q| q.0 == *p).count() == 1;
        if *place as usize != before + 1 || *place as usize > prizes.len() || !sorted || !once || *p as usize >= players {
            return None;
        }
        let pool: u64 = (before..before + same).filter_map(|k| prizes.get(k)).sum();
        out.push((*p as usize, *place, pool / same as u64, false));
    }
    Some(out)
}

impl Model {
    fn ends(&mut self, h: usize, n: u64) {
        let e = self.nights.remove(&(h, n)).unwrap();
        *self.money.get_mut(&host(h)).unwrap() += self.rent + e.owed() + e.extra;
    }
    fn pays(&mut self, h: usize, n: u64, slot: u8, to: Address) {
        let w = &mut self.nights.get_mut(&(h, n)).unwrap().won[slot as usize];
        w.3 = true;
        *self.money.entry(to).or_default() += w.2;
        self.paid = (self.paid.0 + w.2, self.paid.1 + 1);
    }
    /// What the rules say. `false`: refused, and nothing has changed.
    fn step(&mut self, s: &Step) -> bool {
        let now = self.now;
        match s {
            Step::Wait(t) => {
                self.now += t;
                true
            }
            Step::Create { h, n, prizes, least, end } => {
                let pot = prizes.iter().try_fold(0u64, |a, b| a.checked_add(*b));
                let proper = !prizes.is_empty() && prizes.iter().all(|p| *p >= SOL / 100) && prizes.windows(2).all(|p| p[1] <= p[0]);
                if self.paused || self.nights.contains_key(&(*h, *n)) || !proper || pot.is_none_or(|p| p > self.limits.0) || *least < 2 || *least > 40 || end - now < HOUR || end - now > 14 * DAY {
                    return false;
                }
                let found = self.loose.remove(&(*h, *n)).unwrap_or(0);
                *self.money.get_mut(&host(*h)).unwrap() -= pot.unwrap() + self.rent.saturating_sub(found);
                let e = Evening { state: 0, born: now, end: *end, prizes: prizes.clone(), least: *least, stops: 0, by: None, list: vec![], won: vec![], wait: 0, last: 0, extra: found.saturating_sub(self.rent) };
                self.nights.insert((*h, *n), e);
                true
            }
            Step::Add { h, n, by, born, list } => {
                let server = self.server;
                let Some(e) = self.nights.get_mut(&(*h, *n)) else { return false };
                let mut all = e.list.clone();
                all.extend(list);
                let twice = (0..all.len()).any(|i| all[..i].iter().any(|q| q.0 == all[i].0));
                if *by != server || e.born != *born || e.state != 0 || now >= e.end || list.is_empty() || all.len() > 40 || twice {
                    return false;
                }
                e.list = all;
                true
            }
            Step::Start { h, n, by, born } => {
                let server = self.server;
                let Some(e) = self.nights.get_mut(&(*h, *n)) else { return false };
                if *by != server || e.born != *born || e.state != 0 || now >= e.end || e.list.len() < e.least as usize {
                    return false;
                }
                e.state = 1;
                true
            }
            Step::Submit { h, n, by, born, stops, ranks } => {
                let (server, limits) = (self.server, self.limits);
                let Some(e) = self.nights.get_mut(&(*h, *n)) else { return false };
                if *by != server || e.born != *born || e.state != 1 || now >= e.end || e.stops != *stops {
                    return false;
                }
                let Some(won) = sums(&e.prizes, e.list.len(), ranks) else { return false };
                let wait = DAY.min(limits.1 * [1, 4, 16, 64][e.stops as usize]);
                (e.won, e.state, e.by, e.wait, e.last) = (won, 2, Some(server), now + wait, now + wait + limits.2);
                true
            }
            Step::Stop { h, n, by, stops } => {
                let Some(e) = self.nights.get_mut(&(*h, *n)) else { return false };
                if by != h || e.state != 2 || e.stops != *stops || now >= e.wait || e.stops == 3 {
                    return false;
                }
                (e.won, e.state, e.by, e.wait, e.last, e.stops, e.end) = (vec![], 1, None, 0, 0, e.stops + 1, e.end.max(now + HOUR));
                true
            }
            Step::Claim { h, n, by, slot, to } => {
                let Some(e) = self.nights.get(&(*h, *n)) else { return false };
                let Some(w) = e.won.get(*slot as usize) else { return false };
                if e.list[w.0].0 != *by || w.3 || now < e.wait || now >= e.last {
                    return false;
                }
                self.pays(*h, *n, *slot, *to);
                true
            }
            Step::Pay { h, n, slot, to } => {
                let Some(e) = self.nights.get(&(*h, *n)) else { return false };
                let Some(w) = e.won.get(*slot as usize) else { return false };
                if e.list[w.0] != (*to, true) || w.3 || now < e.wait || now >= e.last {
                    return false;
                }
                self.pays(*h, *n, *slot, player(*to));
                true
            }
            Step::Cancel { h, n, by } => {
                let fine = self.nights.get(&(*h, *n)).is_some_and(|e| by == h && e.state == 0 && now > e.born);
                if fine {
                    self.ends(*h, *n)
                }
                fine
            }
            Step::CallOff { h, n, by, born } => {
                let fine = self.nights.get(&(*h, *n)).is_some_and(|e| *by == self.server && e.born == *born && now > e.born && (e.state < 2 || e.by != Some(*by) && now < e.wait));
                if fine {
                    self.ends(*h, *n)
                }
                fine
            }
            Step::Refund { h, n, to } => {
                let fine = self.nights.get(&(*h, *n)).is_some_and(|e| to == h && e.state < 2 && now >= e.end);
                if fine {
                    self.ends(*h, *n)
                }
                fine
            }
            Step::Close { h, n, to } => {
                let fine = self.nights.get(&(*h, *n)).is_some_and(|e| to == h && e.state == 2 && (now >= e.last || now >= e.wait && e.won.iter().all(|w| w.3)));
                if fine {
                    self.ends(*h, *n)
                }
                fine
            }
            Step::Donate { h, n, sum } => {
                match self.nights.get_mut(&(*h, *n)) {
                    Some(e) => e.extra += sum,
                    None => {
                        // So little cannot lie in an account of its own.
                        let there = self.loose.get(&(*h, *n)).copied().unwrap_or(0);
                        if there + sum < 890_880 {
                            return false;
                        }
                        self.loose.insert((*h, *n), there + sum);
                    }
                }
                *self.money.get_mut(&who(STRANGER)).unwrap() -= sum;
                true
            }
            Step::Server(k) => {
                self.server = *k;
                true
            }
            Step::Limits(pot, wait, claim) => {
                self.limits = (*pot, *wait, *claim);
                true
            }
            Step::Pause(p) => {
                self.paused = *p;
                true
            }
        }
    }
}

fn does(s: &mut Stage, step: &Step) -> bool {
    let ix = match step {
        Step::Wait(t) => {
            s.to(s.now() + t);
            return true;
        }
        Step::Create { h, n, prizes, least, end } => create(host(*h), *n, prizes, *least, *end),
        Step::Add { h, n, by, born, list } => add(who(SERVERS[*by]), at(*h, *n), *born, &list.iter().map(|p| (player(p.0), p.1)).collect::<Vec<_>>()),
        Step::Start { h, n, by, born } => start(who(SERVERS[*by]), at(*h, *n), *born),
        Step::Submit { h, n, by, born, stops, ranks } => submit(who(SERVERS[*by]), at(*h, *n), *born, *stops, ranks),
        Step::Stop { h, n, by, stops } => stop(host(*by), at(*h, *n), *stops),
        Step::Claim { h, n, by, slot, to } => claim(player(*by), at(*h, *n), *slot, *to),
        Step::Pay { h, n, slot, to } => pay(at(*h, *n), *slot, player(*to)),
        Step::Cancel { h, n, by } => cancel(host(*by), at(*h, *n)),
        Step::CallOff { h, n, by, born } => call_off(who(SERVERS[*by]), at(*h, *n), *born, host(*h)),
        Step::Refund { h, n, to } => refund(at(*h, *n), host(*to)),
        Step::Close { h, n, to } => close(at(*h, *n), host(*to)),
        Step::Donate { h, n, sum } => donate(who(STRANGER), at(*h, *n), *sum),
        Step::Server(k) => set_server(who(ADMIN), who(SERVERS[*k])),
        Step::Limits(a, b, c) => set_limits(who(ADMIN), *a, *b, *c),
        Step::Pause(p) => set_paused(who(ADMIN), *p),
    };
    s.go(&[ix]).is_ok()
}

fn agree(s: &Stage, m: &Model, all: u64, told: &str) {
    let mut sum = 0;
    for (a, lamports) in &m.money {
        assert_eq!(s.sol(*a), *lamports, "{a} {told}");
        sum += lamports;
    }
    for h in 0..2 {
        for n in 0..2 {
            let (a, e) = (at(h, n), m.nights.get(&(h, n)));
            let held = s.sol(a);
            sum += held;
            let Some(e) = e else {
                assert!(s.night(a).is_none(), "{told}");
                assert_eq!(held, m.loose.get(&(h, n)).copied().unwrap_or(0), "{told}");
                continue;
            };
            let x = s.night(a).unwrap_or_else(|| panic!("no night {told}"));
            assert_eq!(held, m.rent + e.owed() + e.extra, "{told}");
            assert!(held >= x.deposit + x.remaining);
            assert_eq!((x.state as u8, x.created_at, x.expires_at, x.stops, x.min_players), (e.state, e.born, e.end, e.stops, e.least), "{told}");
            assert_eq!((x.remaining, x.dispute_until, x.claim_until, x.places as usize), (e.owed(), e.wait, e.last, e.prizes.len()), "{told}");
            assert_eq!(x.result_by.to_bytes(), e.by.map_or([0; 32], |k| who(SERVERS[k]).to_bytes()), "{told}");
            assert!(x.prizes.iter().filter(|p| **p > 0).eq(e.prizes.iter()) && x.host.to_bytes() == host(h).to_bytes() && x.id == n);
            assert!(x.winners.iter().map(|w| (w.who as usize, w.place, w.amount, w.paid)).eq(e.won.iter().copied()), "{told}");
            assert!(x.roster.iter().map(|p| (p.key.to_bytes(), p.wallet)).eq(e.list.iter().map(|p| (player(p.0).to_bytes(), p.1))), "{told}");
        }
    }
    assert_eq!(sum, all, "money came or went {told}");
    let c = s.config();
    assert_eq!((c.paid_total, c.paid_count, c.paused, c.server.to_bytes()), (m.paid.0, m.paid.1, m.paused, who(SERVERS[m.server]).to_bytes()), "{told}");
    assert_eq!((c.max_pot, c.wait_seconds, c.claim_seconds), m.limits, "{told}");
}

fn prizes(r: &mut SmallRng) -> Vec<u64> {
    let mut all: Vec<u64> = (0..r.random_range(1..=8)).map(|_| *[SOL / 100, SOL / 100 + 7, SOL / 50, SOL / 7, r.random_range(SOL / 100..SOL)].choose(r).unwrap()).collect();
    all.sort_by(|a, b| b.cmp(a));
    match r.random_range(0..40) {
        0 => all.reverse(),
        1 => all.push(1),
        2 => all[0] = u64::MAX,
        3 => all.clear(),
        4 => all[0] = 6 * SOL,
        _ => (),
    }
    all.truncate(8);
    all
}
fn ranks(r: &mut SmallRng, places: usize, players: usize) -> Vec<(u8, u8)> {
    let mut who: Vec<u8> = (0..players as u8).collect();
    for i in (1..who.len()).rev() {
        who.swap(i, r.random_range(0..=i));
    }
    let ties = *[0.1, 0.5, 0.95].choose(r).unwrap();
    let (mut out, many): (Vec<(u8, u8)>, usize) = (vec![], r.random_range(1..=10));
    for (i, p) in who.into_iter().enumerate().take(many) {
        let place = if i > 0 && r.random_bool(ties) { out[i - 1].1 } else { i as u8 + 1 };
        if place as usize > places {
            break;
        }
        out.push((p, place));
    }
    if !out.is_empty() && r.random_bool(0.15) {
        let i = r.random_range(0..out.len());
        match r.random_range(0..3) {
            0 => out[i].0 = r.random_range(0..45),
            1 => out[i].1 = r.random_range(0..10),
            _ => out.push((r.random_range(0..40), i as u8 + 1)),
        }
    }
    out
}

fn invent(r: &mut SmallRng, m: &Model) -> Step {
    // Mostly the night that is furthest on its way, so that evenings also come to their end.
    let (h, n) = match m.nights.iter().max_by_key(|e| e.1.state) {
        Some((k, _)) if r.random_bool(0.6) => *k,
        _ => (r.random_range(0..2), r.random_range(0..2)),
    };
    let odd = r.random_bool(0.12);
    let by = if odd { r.random_range(0..2) } else { m.server };
    let hers = if odd { r.random_range(0..2) } else { h };
    let Some(e) = m.nights.get(&(h, n)) else {
        return match r.random_range(0..12) {
            0 => Step::Donate { h, n, sum: *[1, 890_880, SOL / 10].choose(r).unwrap() },
            1 => Step::Pause(r.random_bool(0.3)),
            2 => Step::Refund { h, n, to: h },
            3 => Step::Wait(r.random_range(1..100)),
            _ => Step::Create { h, n, prizes: prizes(r), least: if odd { r.random_range(0..50) } else { r.random_range(2..8) }, end: m.now + *[HOUR, 2 * HOUR, DAY, 14 * DAY, HOUR - 1, 14 * DAY + 1, r.random_range(HOUR..14 * DAY)].choose(r).unwrap() },
        };
    };
    let born = if odd && r.random_bool(0.3) { e.born - 1 } else { e.born };
    let stops = if odd && r.random_bool(0.3) { r.random_range(0..4) } else { e.stops };
    let slot = if e.won.is_empty() { 0 } else { r.random_range(0..e.won.len() as u8 + u8::from(odd)) };
    let right = e.won.get(slot as usize).map(|w| e.list[w.0].0).unwrap_or(0);
    let p = if odd { r.random_range(0..KEYS) } else { right };
    let to = *[player(r.random_range(0..KEYS)), who(FRESH + r.random_range(0..20)), host(0), who(STRANGER)].choose(r).unwrap();
    // To one of the seconds where something changes, or next to it.
    let edge = |r: &mut SmallRng, t: i64| Step::Wait((t - m.now + r.random_range(-1..=1)).max(1));
    // Now and then the key changes while a result of the old one can still be stopped, and the new one gives the evening up.
    if e.state == 2 && m.now < e.wait && r.random_bool(0.04) {
        return Step::Server(1 - m.server);
    }
    if e.state == 2 && e.by != Some(m.server) && r.random_bool(0.3) {
        return Step::CallOff { h, n, by, born };
    }
    match (r.random_range(0..100), e.state) {
        (0..2, _) => Step::Server(r.random_range(0..2)),
        (2..4, _) => Step::Limits(*[5 * SOL, SOL].choose(r).unwrap(), *[60, 300, DAY].choose(r).unwrap(), *[DAY, 30 * DAY].choose(r).unwrap()),
        (4..5, _) => Step::Pause(r.random_bool(0.3)),
        (5..9, _) => Step::Donate { h, n, sum: *[1, 1000, SOL / 10].choose(r).unwrap() },
        (9..14, _) => Step::Wait(r.random_range(1..200)),
        (14..16, _) => edge(r, e.end),
        (16..18, _) => Step::Cancel { h, n, by: hers },
        (18..20, _) => Step::CallOff { h, n, by, born },
        (20..24, _) => Step::Refund { h, n, to: hers },
        (24..27, _) => Step::Close { h, n, to: hers },
        (27..30, _) => Step::Claim { h, n, by: p, slot, to },
        (30..32, _) => Step::Submit { h, n, by, born, stops, ranks: ranks(r, e.prizes.len(), e.list.len()) },
        (32..34, _) => Step::Stop { h, n, by: hers, stops },
        (34..36, _) => Step::Start { h, n, by, born },
        (36..38, _) => Step::Create { h, n, prizes: prizes(r), least: 2, end: m.now + DAY },
        (38..70, 0) => {
            let many = r.random_range(0..=25usize);
            let fresh: Vec<usize> = (0..KEYS).filter(|k| odd || e.list.iter().all(|q| q.0 != *k)).collect();
            let from = r.random_range(0..fresh.len().max(1));
            Step::Add { h, n, by, born, list: fresh.iter().skip(from).take(many).map(|k| (*k, r.random_bool(0.5))).collect() }
        }
        (_, 0) => Step::Start { h, n, by, born },
        (_, 1) => Step::Submit { h, n, by, born, stops, ranks: ranks(r, e.prizes.len(), e.list.len()) },
        (38..46, _) => edge(r, e.wait),
        (46..49, _) => edge(r, e.last),
        (49..60, _) if m.now < e.wait => Step::Stop { h, n, by: hers, stops },
        (49..64, _) => Step::Claim { h, n, by: p, slot, to },
        (64..90, _) => Step::Pay { h, n, slot, to: p },
        _ => Step::Close { h, n, to: hers },
    }
}

fn name(s: &Step) -> String {
    format!("{s:?}").split([' ', '(']).next().unwrap().to_string()
}

/// Strangers alone, and nothing but time: no server, no admin, no host and no winner signs anything.
fn strangers_bring_it_to_an_end(s: &mut Stage, m: &mut Model, pays: bool) -> usize {
    let mut steps = 0;
    for (h, n) in m.nights.keys().copied().collect::<Vec<_>>() {
        let e = m.nights[&(h, n)].clone();
        let mut todo = vec![];
        if e.state < 2 {
            todo.extend([Step::Wait((e.end - m.now).max(0)), Step::Refund { h, n, to: h }]);
        } else {
            if pays && m.now < e.last {
                todo.push(Step::Wait((e.wait - m.now).max(0)));
                todo.extend(e.won.iter().enumerate().filter(|(_, w)| !w.3 && e.list[w.0].1).map(|(i, w)| Step::Pay { h, n, slot: i as u8, to: e.list[w.0].0 }));
            }
            todo.extend([Step::Wait((e.last - m.now).max(0)), Step::Close { h, n, to: h }]);
        }
        for step in todo {
            // While the first night waits, the time of another can run out: then its winners were late, which is no harm.
            let want = m.step(&step);
            assert_eq!(does(s, &step), want, "{step:?}");
            assert!(want || matches!(step, Step::Pay { .. } | Step::Wait(_)), "stuck: {step:?} {e:?}");
            steps += 1;
        }
        assert_eq!(s.sol(at(h, n)), 0, "money is stuck");
    }
    steps
}

#[test]
fn thousands_of_evenings_by_chance() {
    let number = |name: &str, or: u64| std::env::var(name).ok().and_then(|v| v.parse().ok()).unwrap_or(or);
    let (evenings, seed) = (number("EVENINGS", 3000), number("SEED", 1));
    let threads = std::thread::available_parallelism().map_or(4, |n| n.get() as u64).min(10);
    let parts: Vec<_> = (0..threads)
        .map(|t| {
            std::thread::spawn(move || {
                let (mut count, mut states, mut ways) = (BTreeMap::<String, [u64; 2]>::new(), BTreeMap::<String, u64>::new(), 0);
                for i in (0..evenings).filter(|i| i % threads == t) {
                    let mut r = SmallRng::seed_from_u64(seed * 1_000_003 + i);
                    let mut s = Stage::new();
                    let mut m = Model { now: T0, rent: s.night_rent(), paused: false, server: 0, limits: (5 * SOL, WAIT, WEEK), paid: (0, 0), nights: BTreeMap::new(), loose: BTreeMap::new(), money: BTreeMap::new() };
                    for a in [host(0), host(1), who(STRANGER), who(SERVER), who(SERVER2), who(ADMIN)].into_iter().chain((0..KEYS).map(player)).chain((0..20).map(|k| who(FRESH + k))) {
                        m.money.insert(a, s.sol(a));
                    }
                    let all = m.money.values().sum();
                    let watched: Vec<Address> = m.money.keys().copied().chain([config_at(), at(0, 0), at(0, 1), at(1, 0), at(1, 1)]).collect();
                    let mut past = vec![];
                    for k in 0..80 {
                        let step = invent(&mut r, &m);
                        past.push(step.clone());
                        let stood = matches!(&step, Step::CallOff { h, n, .. } if m.nights.get(&(*h, *n)).is_some_and(|e| e.state == 2));
                        let want = m.step(&step);
                        let got = does(&mut s, &step);
                        assert_eq!(got, want, "evening {i}, step {k}: {past:?}");
                        agree(&s, &m, all, &format!("evening {i}, step {k}: {step:?}"));
                        count.entry(if stood { "OffAgain".into() } else { name(&step) }).or_default()[got as usize] += 1;
                        for e in m.nights.values() {
                            let phase = if e.state < 2 { (m.now >= e.end) as u8 } else { (m.now >= e.wait) as u8 + (m.now >= e.last) as u8 };
                            let paid = e.won.iter().filter(|w| w.3).count();
                            *states.entry(format!("state {} phase {phase} stops {} paid {paid} of {}", e.state, e.stops, e.won.len())).or_default() += 1;
                        }
                        // From here strangers alone must find a way out; then back to where we were.
                        if r.random_bool(0.1) {
                            let (look, mut copy, pays) = (s.look(&watched), m.clone(), r.random_bool(0.5));
                            ways += strangers_bring_it_to_an_end(&mut s, &mut copy, pays);
                            agree(&s, &copy, all, "after the end");
                            s.back(&look);
                            agree(&s, &m, all, "back again");
                        }
                    }
                    strangers_bring_it_to_an_end(&mut s, &mut m, true);
                    agree(&s, &m, all, "at the end");
                }
                (count, states, ways)
            })
        })
        .collect();
    let (mut count, mut states, mut ways) = (BTreeMap::<String, [u64; 2]>::new(), BTreeMap::<String, u64>::new(), 0);
    for p in parts {
        let (c, t, w) = p.join().unwrap();
        for (k, v) in c {
            let all = count.entry(k).or_default();
            *all = [all[0] + v[0], all[1] + v[1]];
        }
        for (k, v) in t {
            *states.entry(k).or_default() += v;
        }
        ways += w;
    }
    println!("{evenings} evenings from seed {seed}, {} steps, {} different states, {ways} steps of strangers on the way out", count.values().map(|c| c[0] + c[1]).sum::<u64>(), states.len());
    for (k, [no, yes]) in &count {
        println!("{k:10} done {yes:7} refused {no:7}");
        assert!(*yes > evenings / 50, "{k} hardly ever happens, so this says nothing about it");
    }
    for stops in 0..4 {
        for phase in 0..3 {
            assert!(states.keys().any(|k| k.starts_with(&format!("state 2 phase {phase} stops {stops}"))) || evenings < 1000, "stops {stops} phase {phase} was never reached");
        }
    }
}

/// Not by chance: every state there is, one by one, and strangers bring each to its end.
#[test]
fn no_money_is_stuck_anywhere() {
    let mut tried = 0;
    for stops in 0..=3u8 {
        for (wallets, tickets) in [(3, 0), (0, 3), (2, 1)] {
            // Each bit: this winner has been paid already.
            for paid in 0..8u8 {
                for (start_from, phase) in [(0, 0), (0, 1), (1, 0), (1, 1), (2, 0), (2, 1), (2, 2)] {
                    if paid > 0 && (start_from, phase) != (2, 1) && (start_from, phase) != (2, 2) || stops > 0 && start_from == 0 {
                        continue;
                    }
                    let mut s = Stage::new();
                    let n = if start_from == 0 { s.open(&[SOL, SOL / 2, SOL / 3]) } else { s.started(&[SOL, SOL / 2, SOL / 3], wallets, tickets) };
                    for k in 0..stops {
                        s.result(n, &[(0, 1)]).unwrap();
                        s.go(&[stop(who(HOST), n, k)]).unwrap();
                    }
                    if start_from == 2 {
                        s.result(n, &[(0, 1), (1, 2), (2, 3)]).unwrap();
                    }
                    let x = s.night(n).unwrap();
                    if start_from == 2 && phase > 0 {
                        s.to(x.dispute_until);
                        for i in (0..3).filter(|i| paid >> i & 1 == 1) {
                            s.go(&[claim(player(i), n, i as u8, player(i))]).unwrap();
                        }
                    }
                    if phase == 1 && start_from < 2 { s.to(x.expires_at) }
                    if phase == 2 { s.to(x.claim_until) }
                    // Server and admin are gone for good.
                    for a in [SERVER, ADMIN] { s.give(who(a), 0) }
                    let mut ways = 0;
                    for t in [x.expires_at, x.dispute_until, x.claim_until] {
                        if t > s.now() { s.to(t) }
                        for end in [refund(n, who(HOST)), close(n, who(HOST))] {
                            ways += s.go(&[end]).is_ok() as u32;
                        }
                    }
                    assert_eq!((ways, s.sol(n)), (1, 0), "{stops} {wallets} {paid} {start_from} {phase}");
                    let won: u64 = (0..3).filter(|i| paid >> i & 1 == 1).map(|i| [SOL, SOL / 2, SOL / 3][i]).sum();
                    assert_eq!(s.sol(who(HOST)), 1000 * SOL - won);
                    tried += 1;
                }
            }
        }
    }
    println!("{tried} states, and a way out of each");
}
