//! A small Solana with the contract in it, and the people of an evening. Every test builds one of its own.
//! Needs the built program: `cargo-build-sbf` writes it to `target/deploy/sunvale_cup.so`, or `CUP_SO` says where it is.

use anchor_lang::{AccountDeserialize, InstructionData};
use litesvm::LiteSVM;
use solana_account::Account;
use solana_clock::Clock;
use solana_instruction::{error::InstructionError, AccountMeta, Instruction};
use solana_keypair::Keypair;
use solana_message::Message;
use solana_signer::Signer;
use solana_transaction::Transaction;
use solana_transaction_error::TransactionError;
use std::collections::HashMap;

pub use solana_address::Address;
pub use sunvale_cup::{Config, CupError, Night, Player, Rank, State, Winner};

pub const SOL: u64 = 1_000_000_000;
pub const T0: i64 = 1_800_000_000;
pub const HOUR: i64 = 3600;
pub const DAY: i64 = 86_400;
pub const WAIT: i64 = 300;
pub const WEEK: i64 = 7 * DAY;
pub const PLAN: [u8; 32] = [7; 32];
pub const SCORES: [u8; 32] = [9; 32];

// The people. Every one of them is a number, so that every run is the same.
pub const ADMIN: u8 = 1;
pub const SERVER: u8 = 2;
pub const HOST: u8 = 3;
pub const HOST2: u8 = 4;
pub const STRANGER: u8 = 5;
pub const PAYER: u8 = 6;
pub const ADMIN2: u8 = 7;
pub const SERVER2: u8 = 8;
/// Player `i` is `PLAYERS + i`, up to 60 of them.
pub const PLAYERS: u8 = 100;
/// Empty wallets that nobody has used.
pub const FRESH: u8 = 200;

pub fn keypair(n: u8) -> Keypair {
    Keypair::new_from_array([n; 32])
}
pub fn who(n: u8) -> Address {
    keypair(n).pubkey()
}
pub fn player(i: usize) -> Address {
    who(PLAYERS + i as u8)
}
pub fn id() -> Address {
    Address::new_from_array(sunvale_cup::ID.to_bytes())
}
pub const SYSTEM: Address = Address::new_from_array([0; 32]);
pub fn loader() -> Address {
    "BPFLoaderUpgradeab1e11111111111111111111111".parse().unwrap()
}
pub fn config_at() -> Address {
    Address::find_program_address(&[b"config"], &id()).0
}
pub fn night_at(host: Address, n: u64) -> Address {
    Address::find_program_address(&[b"night", host.as_ref(), &n.to_le_bytes()], &id()).0
}
pub fn program_data() -> Address {
    Address::find_program_address(&[id().as_ref()], &loader()).0
}
fn pk(a: Address) -> anchor_lang::prelude::Pubkey {
    anchor_lang::prelude::Pubkey::new_from_array(a.to_bytes())
}

/// Why something was refused: a number of the contract (from 6000) or of Anchor, or something else of Solana.
#[derive(Debug, PartialEq, Clone)]
pub enum No {
    Code(u32),
    Other(String),
}
pub fn cup(e: CupError) -> No {
    No::Code(e as u32 + 6000)
}
pub const NOT_SIGNED: No = No::Code(3010);
pub const WRONG_SEEDS: No = No::Code(2006);
pub const WRONG_OWNER: No = No::Code(3007);
pub const NOT_THERE: No = No::Code(3012);
pub const NOT_SYSTEM: No = No::Code(3011);
pub const WRONG_KIND: No = No::Code(3002);

pub struct Stage {
    pub svm: LiteSVM,
    ring: HashMap<Address, Keypair>,
}

impl Stage {
    /// The program is there, and may be replaced by ADMIN. Nothing is set up yet.
    pub fn bare() -> Self {
        let so = std::env::var("CUP_SO").unwrap_or_else(|_| {
            let target = std::env::var("CARGO_TARGET_DIR").unwrap_or_else(|_| concat!(env!("CARGO_MANIFEST_DIR"), "/../target").into());
            format!("{target}/deploy/sunvale_cup.so")
        });
        let mut svm = LiteSVM::new().with_transaction_history(0);
        svm.add_program_with_loader(id(), &std::fs::read(&so).unwrap_or_else(|_| panic!("{so}: build the program first")), loader()).unwrap();
        let mut s = Stage { svm, ring: (1..=255).map(|n| (who(n), keypair(n))).collect() };
        s.set_upgrader(Some(who(ADMIN)));
        for n in [ADMIN, SERVER, HOST, HOST2, STRANGER, PAYER, ADMIN2, SERVER2] {
            s.give(who(n), 1000 * SOL);
        }
        s.to(T0);
        s
    }
    /// Ready for evenings: 5 SOL at most, 5 minutes to stop a result, a week to take a prize.
    pub fn new() -> Self {
        let mut s = Self::bare();
        s.go(&[initialize(who(ADMIN), who(SERVER), 5 * SOL, WAIT, WEEK)]).unwrap();
        s
    }
    pub fn set_upgrader(&mut self, key: Option<Address>) {
        let mut a = self.svm.get_account(&program_data()).unwrap();
        a.data[12] = key.is_some() as u8;
        a.data[13..45].copy_from_slice(&key.unwrap_or(SYSTEM).to_bytes());
        self.svm.set_account(program_data(), a).unwrap();
    }
    pub fn give(&mut self, a: Address, lamports: u64) {
        self.svm.set_account(a, Account { lamports, ..Account::default() }).unwrap();
    }
    pub fn now(&self) -> i64 {
        self.svm.get_sysvar::<Clock>().unix_timestamp
    }
    pub fn to(&mut self, t: i64) {
        let mut c = self.svm.get_sysvar::<Clock>();
        c.unix_timestamp = t;
        self.svm.set_sysvar(&c);
    }
    /// One transaction. PAYER pays the fee, and everybody who has to sign does.
    pub fn go(&mut self, ixs: &[Instruction]) -> Result<u64, No> {
        self.go_by(ixs, who(PAYER))
    }
    pub fn go_by(&mut self, ixs: &[Instruction], payer: Address) -> Result<u64, No> {
        self.svm.expire_blockhash();
        let message = Message::new(ixs, Some(&payer));
        let keys: Vec<&Keypair> = message.account_keys[..message.header.num_required_signatures as usize].iter().map(|k| &self.ring[k]).collect();
        let tx = Transaction::new(&keys, message.clone(), self.svm.latest_blockhash());
        self.send(tx)
    }
    pub fn send(&mut self, tx: Transaction) -> Result<u64, No> {
        match self.svm.send_transaction(tx) {
            Ok(done) => Ok(done.compute_units_consumed),
            Err(e) => Err(match e.err {
                TransactionError::InstructionError(_, InstructionError::Custom(n)) => No::Code(n),
                e => No::Other(format!("{e:?}")),
            }),
        }
    }
    pub fn sol(&self, a: Address) -> u64 {
        self.svm.get_balance(&a).unwrap_or(0)
    }
    pub fn night(&self, a: Address) -> Option<Night> {
        let x = self.svm.get_account(&a).filter(|x| x.lamports > 0 && x.owner == id())?;
        Some(Night::try_deserialize(&mut &x.data[..]).unwrap())
    }
    pub fn config(&self) -> Config {
        Config::try_deserialize(&mut &self.svm.get_account(&config_at()).unwrap().data[..]).unwrap()
    }
    pub fn rent(&self, bytes: usize) -> u64 {
        self.svm.minimum_balance_for_rent_exemption(bytes)
    }
    /// What the account of a night keeps for itself.
    pub fn night_rent(&self) -> u64 {
        self.rent(8 + <Night as anchor_lang::Space>::INIT_SPACE)
    }
    pub fn look(&self, all: &[Address]) -> Look {
        Look(self.now(), all.iter().map(|a| (*a, self.svm.get_account(a).unwrap_or_default())).collect())
    }
    pub fn back(&mut self, look: &Look) {
        self.to(look.0);
        for (a, x) in &look.1 {
            self.svm.set_account(*a, x.clone()).unwrap();
        }
    }

    // The steps of an evening, as tests need them over and over.
    pub fn open(&mut self, prizes: &[u64]) -> Address {
        let now = self.now();
        self.go(&[create(who(HOST), 1, prizes, 2, now + DAY)]).unwrap();
        self.to(now + 1);
        night_at(who(HOST), 1)
    }
    /// `wallets` with a wallet and after them `tickets` without one.
    pub fn started(&mut self, prizes: &[u64], wallets: usize, tickets: usize) -> Address {
        let n = self.open(prizes);
        let born = self.night(n).unwrap().created_at;
        let list: Vec<_> = (0..wallets + tickets).map(|i| (player(i), i < wallets)).collect();
        for part in list.chunks(25) {
            self.go(&[add(who(SERVER), n, born, part)]).unwrap();
        }
        self.go(&[start(who(SERVER), n, born)]).unwrap();
        n
    }
    pub fn result(&mut self, n: Address, ranks: &[(u8, u8)]) -> Result<u64, No> {
        let x = self.night(n).unwrap();
        self.go(&[submit(who(SERVER), n, x.created_at, x.stops, ranks)])
    }
}

/// How some accounts were at some time.
#[derive(PartialEq, Clone)]
pub struct Look(pub i64, pub Vec<(Address, Account)>);

pub fn w(a: Address) -> AccountMeta {
    AccountMeta::new(a, false)
}
pub fn r(a: Address) -> AccountMeta {
    AccountMeta::new_readonly(a, false)
}
pub fn ws(a: Address) -> AccountMeta {
    AccountMeta::new(a, true)
}
pub fn rs(a: Address) -> AccountMeta {
    AccountMeta::new_readonly(a, true)
}
fn ix(accounts: Vec<AccountMeta>, what: impl InstructionData) -> Instruction {
    Instruction { program_id: id(), accounts, data: what.data() }
}
use sunvale_cup::instruction as say;

pub fn initialize(admin: Address, server: Address, max_pot: u64, wait_seconds: i64, claim_seconds: i64) -> Instruction {
    ix(vec![ws(admin), w(config_at()), r(id()), r(program_data()), r(SYSTEM)], say::Initialize { server: pk(server), max_pot, wait_seconds, claim_seconds })
}
pub fn propose(admin: Address, new: Address) -> Instruction {
    ix(vec![w(config_at()), rs(admin)], say::ProposeAdmin { admin: pk(new) })
}
pub fn accept(new: Address) -> Instruction {
    ix(vec![w(config_at()), rs(new)], say::AcceptAdmin {})
}
pub fn set_server(admin: Address, server: Address) -> Instruction {
    ix(vec![w(config_at()), rs(admin)], say::SetServer { server: pk(server) })
}
pub fn set_limits(admin: Address, max_pot: u64, wait_seconds: i64, claim_seconds: i64) -> Instruction {
    ix(vec![w(config_at()), rs(admin)], say::SetLimits { max_pot, wait_seconds, claim_seconds })
}
pub fn set_paused(admin: Address, paused: bool) -> Instruction {
    ix(vec![w(config_at()), rs(admin)], say::SetPaused { paused })
}
pub fn create(host: Address, n: u64, prizes: &[u64], min_players: u8, expires_at: i64) -> Instruction {
    let mut all = [0; 8];
    all[..prizes.len()].copy_from_slice(prizes);
    ix(vec![r(config_at()), w(night_at(host, n)), ws(host), r(SYSTEM)], say::CreateNight { id: n, prizes: all, min_players, expires_at, plan: PLAN })
}
pub fn add(server: Address, night: Address, born: i64, players: &[(Address, bool)]) -> Instruction {
    ix(vec![r(config_at()), w(night), rs(server)], say::AddPlayers { born, players: players.iter().map(|p| Player { key: pk(p.0), wallet: p.1 }).collect() })
}
pub fn start(server: Address, night: Address, born: i64) -> Instruction {
    ix(vec![r(config_at()), w(night), rs(server)], say::StartNight { born })
}
/// `ranks`: who, place.
pub fn submit(server: Address, night: Address, born: i64, stops: u8, ranks: &[(u8, u8)]) -> Instruction {
    ix(vec![r(config_at()), w(night), rs(server)], say::SubmitResult { born, stops, ranks: ranks.iter().map(|r| Rank { who: r.0, place: r.1 }).collect(), result: SCORES })
}
pub fn stop(host: Address, night: Address, stops: u8) -> Instruction {
    ix(vec![w(night), rs(host)], say::StopResult { stops })
}
pub fn claim(winner: Address, night: Address, slot: u8, to: Address) -> Instruction {
    ix(vec![w(config_at()), w(night), rs(winner), w(to)], say::Claim { slot })
}
pub fn pay(night: Address, slot: u8, to: Address) -> Instruction {
    ix(vec![w(config_at()), w(night), w(to)], say::Pay { slot })
}
pub fn cancel(host: Address, night: Address) -> Instruction {
    ix(vec![w(night), ws(host)], say::CancelNight {})
}
pub fn call_off(server: Address, night: Address, born: i64, host: Address) -> Instruction {
    ix(vec![r(config_at()), w(night), rs(server), w(host)], say::CallOff { born })
}
pub fn refund(night: Address, host: Address) -> Instruction {
    ix(vec![w(night), w(host)], say::RefundExpired {})
}
pub fn close(night: Address, host: Address) -> Instruction {
    ix(vec![w(night), w(host)], say::CloseNight {})
}
/// An ordinary transfer, which has nothing to do with the contract.
pub fn donate(from: Address, to: Address, lamports: u64) -> Instruction {
    Instruction { program_id: SYSTEM, accounts: vec![ws(from), w(to)], data: [&[2, 0, 0, 0], &lamports.to_le_bytes()[..]].concat() }
}
/// The account is no longer an ordinary one: its owner gives it to a program.
pub fn assign(from: Address, owner: Address) -> Instruction {
    Instruction { program_id: SYSTEM, accounts: vec![ws(from)], data: [&[1, 0, 0, 0], owner.as_ref()].concat() }
}
