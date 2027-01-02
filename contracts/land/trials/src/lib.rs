//! A small Solana with the contract in it, and the people who deal in land. Every test builds one of its own.
//! Needs the built program: `cargo-build-sbf` writes it to `target/deploy/sunvale_land.so`, or `LAND_SO` says where it is.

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
pub use sunvale_land::{Config, LandError, Plot, Work, FEE};

pub const SOL: u64 = 1_000_000_000;
pub const T0: i64 = 1_800_000_000;
pub const DAY: i64 = 86_400;
/// What the game asks in most tests.
pub const SALE: u64 = SOL / 4;
pub const RENT: u64 = SOL / 200;

// The people. Every one of them is a number, so that every run is the same.
pub const ADMIN: u8 = 1;
pub const TREASURY: u8 = 2;
pub const ANN: u8 = 3;
pub const BEN: u8 = 4;
pub const CLEO: u8 = 5;
pub const PAYER: u8 = 6;
pub const ADMIN2: u8 = 7;
pub const TREASURY2: u8 = 8;
/// An empty wallet that nobody has used.
pub const FRESH: u8 = 200;

pub fn keypair(n: u8) -> Keypair {
    Keypair::new_from_array([n; 32])
}
pub fn who(n: u8) -> Address {
    keypair(n).pubkey()
}
pub fn id() -> Address {
    Address::new_from_array(sunvale_land::ID.to_bytes())
}
pub const NOBODY: Address = Address::new_from_array([0; 32]);
pub const SYSTEM: Address = NOBODY;
pub fn loader() -> Address {
    "BPFLoaderUpgradeab1e11111111111111111111111".parse().unwrap()
}
pub fn config_at() -> Address {
    Address::find_program_address(&[b"config"], &id()).0
}
/// A name as it is written down: with zeros behind it.
pub fn name(text: &str) -> [u8; 16] {
    let mut out = [0; 16];
    out[..text.len()].copy_from_slice(text.as_bytes());
    out
}
pub fn plot_at(text: &str) -> Address {
    plot_of(name(text))
}
pub fn plot_of(id16: [u8; 16]) -> Address {
    Address::find_program_address(&[b"plot", &id16], &id()).0
}
/// Where the receipt for a work lies.
pub fn work_at(builder: Address, print: [u8; 32]) -> Address {
    Address::find_program_address(&[b"work", builder.as_ref(), &print], &id()).0
}
/// What is left of a price for a player who sells, and what the game gets of it.
pub const fn part(sum: u64) -> u64 {
    sum * FEE / 10_000
}
pub const fn rest(sum: u64) -> u64 {
    sum - part(sum)
}
pub const HOME: &str = "sunvale-r-003";
pub const SHOP: &str = "sunvale-c-001";
pub fn program_data() -> Address {
    Address::find_program_address(&[id().as_ref()], &loader()).0
}
pub fn pk(a: Address) -> anchor_lang::prelude::Pubkey {
    anchor_lang::prelude::Pubkey::new_from_array(a.to_bytes())
}

/// Why something was refused: a number of the contract (from 6000) or of Anchor, or something else of Solana.
#[derive(Debug, PartialEq, Clone)]
pub enum No {
    Code(u32),
    Other(String),
}
pub fn land(e: LandError) -> No {
    No::Code(e as u32 + 6000)
}
pub const NOT_SIGNED: No = No::Code(3010);
pub const WRONG_SEEDS: No = No::Code(2006);
pub const WRONG_OWNER: No = No::Code(3007);
pub const NOT_THERE: No = No::Code(3012);
pub const NOT_SYSTEM: No = No::Code(3011);
pub const WRONG_KIND: No = No::Code(3002);
pub const WRONG_PROGRAM: No = No::Code(3008);
pub const NOT_WRITABLE: No = No::Code(2000);

/// How a plot stands, in a form that is easy to compare.
#[derive(Debug, PartialEq, Clone, Copy)]
pub struct Stand {
    pub turn: u64,
    pub owner: Address,
    pub sale: u64,
    pub rent: u64,
    pub guest: Address,
    pub until: i64,
}

/// The program as it was built.
pub fn built() -> Vec<u8> {
    let so = std::env::var("LAND_SO").unwrap_or_else(|_| {
        let target = std::env::var("CARGO_TARGET_DIR").unwrap_or_else(|_| concat!(env!("CARGO_MANIFEST_DIR"), "/../target").into());
        format!("{target}/deploy/sunvale_land.so")
    });
    std::fs::read(&so).unwrap_or_else(|_| panic!("{so}: build the program first"))
}
pub struct Stage {
    pub svm: LiteSVM,
    ring: HashMap<Address, Keypair>,
}

impl Default for Stage {
    fn default() -> Self { Self::new() }
}

impl Stage {
    /// The program is there, and may be replaced by ADMIN. Nothing is set up yet.
    pub fn bare() -> Self {
        let mut svm = LiteSVM::new().with_transaction_history(0);
        svm.add_program_with_loader(id(), &built(), loader()).unwrap();
        let mut s = Stage { svm, ring: (1..=255).map(|n| (who(n), keypair(n))).collect() };
        s.set_upgrader(Some(who(ADMIN)));
        for n in [ADMIN, TREASURY, ANN, BEN, CLEO, PAYER, ADMIN2, TREASURY2] {
            s.fill(who(n), 1000 * SOL);
        }
        s.to(T0);
        s
    }
    /// Open for deals, with two plots of the game.
    pub fn new() -> Self {
        let mut s = Self::bare();
        s.go(&[initialize(who(ADMIN), who(TREASURY)), make(who(ADMIN), HOME, SALE, RENT), make(who(ADMIN), SHOP, SALE, RENT)]).unwrap();
        s
    }
    /// The same, and the home is Ann's and not on offer.
    pub fn owned() -> Self {
        let mut s = Self::new();
        s.buys(ANN, HOME).unwrap();
        s
    }
    pub fn set_upgrader(&mut self, key: Option<Address>) {
        let mut a = self.svm.get_account(&program_data()).unwrap();
        a.data[12] = key.is_some() as u8;
        a.data[13..45].copy_from_slice(&key.unwrap_or(NOBODY).to_bytes());
        self.svm.set_account(program_data(), a).unwrap();
    }
    pub fn fill(&mut self, a: Address, lamports: u64) {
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
    pub fn plot(&self, text: &str) -> Plot {
        Plot::try_deserialize(&mut &self.svm.get_account(&plot_at(text)).unwrap().data[..]).unwrap()
    }
    pub fn stand(&self, text: &str) -> Stand {
        let p = self.plot(text);
        let a = |k: anchor_lang::prelude::Pubkey| Address::new_from_array(k.to_bytes());
        Stand { turn: p.turn, owner: a(p.owner), sale: p.sale, rent: p.rent, guest: a(p.guest), until: p.rented_until }
    }
    pub fn config(&self) -> Config {
        Config::try_deserialize(&mut &self.svm.get_account(&config_at()).unwrap().data[..]).unwrap()
    }
    pub fn least(&self, bytes: usize) -> u64 {
        self.svm.minimum_balance_for_rent_exemption(bytes)
    }
    pub fn work(&self, n: u8, print: [u8; 32]) -> Option<Work> {
        self.svm.get_account(&work_at(who(n), print)).filter(|a| a.owner == id()).map(|a| Work::try_deserialize(&mut &a.data[..]).unwrap())
    }
    pub fn purse(&self) -> Address {
        Address::new_from_array(self.config().treasury.to_bytes())
    }
    pub fn seller(&self, text: &str) -> Address {
        let p = self.stand(text);
        if p.owner == NOBODY { self.purse() } else { p.owner }
    }

    // What a page does: it looks at the plot and asks for just that.
    pub fn buys(&mut self, n: u8, text: &str) -> Result<u64, No> {
        let p = self.stand(text);
        self.go(&[with_purse(buy(who(n), text, self.seller(text), p.turn, p.sale), self.purse())])
    }
    pub fn rents(&mut self, n: u8, text: &str, days: u8) -> Result<u64, No> {
        let p = self.stand(text);
        self.go(&[with_purse(rent(who(n), text, self.seller(text), p.turn, days, p.rent * days as u64), self.purse())])
    }
    pub fn offers(&mut self, n: u8, text: &str, sale: u64, rent: u64) -> Result<u64, No> {
        let turn = self.stand(text).turn;
        self.go(&[offer(who(n), text, turn, sale, rent)])
    }
    pub fn gives(&mut self, n: u8, text: &str, to: Address) -> Result<u64, No> {
        let turn = self.stand(text).turn;
        self.go(&[give(who(n), text, turn, to)])
    }
    pub fn builds(&mut self, n: u8, text: &str, print: [u8; 32], sum: u64) -> Result<u64, No> {
        self.go(&[build(who(n), text, self.purse(), print, sum)])
    }
    pub fn prices(&mut self, text: &str, sale: u64, rent: u64) -> Result<u64, No> {
        let turn = self.stand(text).turn;
        self.go(&[set_price(who(ADMIN), text, turn, sale, rent)])
    }
}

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
use sunvale_land::instruction as say;

pub fn initialize(admin: Address, treasury: Address) -> Instruction {
    ix(vec![ws(admin), w(config_at()), r(treasury), r(id()), r(program_data()), r(SYSTEM)], say::Initialize {})
}
pub fn propose(admin: Address, new: Address) -> Instruction {
    ix(vec![w(config_at()), rs(admin)], say::ProposeAdmin { admin: pk(new) })
}
pub fn accept(new: Address) -> Instruction {
    ix(vec![w(config_at()), rs(new)], say::AcceptAdmin {})
}
pub fn set_treasury(admin: Address, treasury: Address) -> Instruction {
    ix(vec![w(config_at()), rs(admin), r(treasury)], say::SetTreasury {})
}
pub fn set_paused(admin: Address, paused: bool) -> Instruction {
    ix(vec![w(config_at()), rs(admin)], say::SetPaused { paused })
}
pub fn make(admin: Address, text: &str, sale: u64, rent: u64) -> Instruction {
    make_raw(admin, name(text), sale, rent)
}
pub fn make_raw(admin: Address, id: [u8; 16], sale: u64, rent: u64) -> Instruction {
    ix(vec![r(config_at()), w(plot_of(id)), ws(admin), r(SYSTEM)], say::MakePlot { id, sale, rent })
}
pub fn set_price(admin: Address, text: &str, turn: u64, sale: u64, rent: u64) -> Instruction {
    ix(vec![r(config_at()), w(plot_at(text)), rs(admin)], say::SetPrice { turn, sale, rent })
}
/// For buying and renting. The purse is the one of TREASURY, unless `with_purse` says another.
pub fn buy(buyer: Address, text: &str, seller: Address, turn: u64, most: u64) -> Instruction {
    ix(vec![r(config_at()), w(plot_at(text)), ws(buyer), w(seller), w(who(TREASURY)), r(SYSTEM)], say::Buy { turn, most })
}
pub fn rent(guest: Address, text: &str, seller: Address, turn: u64, days: u8, most: u64) -> Instruction {
    ix(vec![r(config_at()), w(plot_at(text)), ws(guest), w(seller), w(who(TREASURY)), r(SYSTEM)], say::Rent { turn, days, most })
}
pub fn with_purse(mut deal: Instruction, purse: Address) -> Instruction {
    deal.accounts[4].pubkey = purse;
    deal
}
pub fn build(builder: Address, text: &str, purse: Address, print: [u8; 32], sum: u64) -> Instruction {
    ix(vec![r(config_at()), r(plot_at(text)), ws(builder), w(purse), w(work_at(builder, print)), r(SYSTEM)], say::Build { print, sum })
}
pub fn offer(owner: Address, text: &str, turn: u64, sale: u64, rent: u64) -> Instruction {
    ix(vec![w(plot_at(text)), rs(owner)], say::Offer { turn, sale, rent })
}
pub fn give(owner: Address, text: &str, turn: u64, to: Address) -> Instruction {
    ix(vec![w(plot_at(text)), rs(owner), r(to)], say::Give { turn })
}
/// An ordinary transfer, which has nothing to do with the contract.
pub fn send(from: Address, to: Address, lamports: u64) -> Instruction {
    Instruction { program_id: SYSTEM, accounts: vec![ws(from), w(to)], data: [&[2, 0, 0, 0], &lamports.to_le_bytes()[..]].concat() }
}
/// The account is no longer an ordinary one: its owner gives it to a program.
pub fn assign(from: Address, owner: Address) -> Instruction {
    Instruction { program_id: SYSTEM, accounts: vec![ws(from)], data: [&[1, 0, 0, 0], owner.as_ref()].concat() }
}
