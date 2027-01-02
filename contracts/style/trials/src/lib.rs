//! A small Solana with the contract in it, and the people who shop there. Every test builds one of its own.
//! Needs the built program: `cargo-build-sbf` writes it to `target/deploy/sunvale_style.so`, or `STYLE_SO` says where it is.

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
pub use sunvale_style::{Config, Owned, Piece, StyleError};

pub const SOL: u64 = 1_000_000_000;
pub const T0: i64 = 1_800_000_000;
/// What the game asks in most tests, and how many there are of the limited one.
pub const PRICE: u64 = SOL / 20;
pub const FEW: u32 = 3;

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
    Address::new_from_array(sunvale_style::ID.to_bytes())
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
pub fn piece_at(text: &str) -> Address {
    piece_of(name(text))
}
pub fn piece_of(id16: [u8; 16]) -> Address {
    Address::find_program_address(&[b"piece", &id16], &id()).0
}
pub fn owned_at(text: &str, wallet: Address) -> Address {
    Address::find_program_address(&[b"owned", &name(text), wallet.as_ref()], &id()).0
}
/// A piece there are only a few of, and one there are plenty of.
pub const CLOAK: &str = "royal";
pub const CAP: &str = "pilot";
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
    ReadOnlyInit,
    Other(String),
}
pub fn shop(e: StyleError) -> No {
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

/// How a piece stands, in a form that is easy to compare.
#[derive(Debug, PartialEq, Clone, Copy)]
pub struct Stand {
    pub price: u64,
    pub on_sale: bool,
    pub most: u32,
    pub sold: u32,
}

pub struct Stage {
    pub svm: LiteSVM,
    ring: HashMap<Address, Keypair>,
}

impl Default for Stage {
    fn default() -> Self {
        Self::new()
    }
}

impl Stage {
    /// The program is there, and may be replaced by ADMIN. Nothing is set up yet.
    pub fn bare() -> Self {
        let so = std::env::var("STYLE_SO").unwrap_or_else(|_| {
            let target = std::env::var("CARGO_TARGET_DIR").unwrap_or_else(|_| concat!(env!("CARGO_MANIFEST_DIR"), "/../target").into());
            format!("{target}/deploy/sunvale_style.so")
        });
        let mut svm = LiteSVM::new().with_transaction_history(0);
        svm.add_program_with_loader(id(), &std::fs::read(&so).unwrap_or_else(|_| panic!("{so}: build the program first")), loader()).unwrap();
        let mut s = Stage { svm, ring: (1..=255).map(|n| (who(n), keypair(n))).collect() };
        s.set_upgrader(Some(who(ADMIN)));
        for n in [ADMIN, TREASURY, ANN, BEN, CLEO, PAYER, ADMIN2, TREASURY2] {
            s.fill(who(n), 1000 * SOL);
        }
        s.to(T0);
        s
    }
    /// Open, with two pieces: three cloaks, and as many caps as anybody wants.
    pub fn new() -> Self {
        let mut s = Self::bare();
        s.go(&[initialize(who(ADMIN), who(TREASURY)), make(who(ADMIN), CLOAK, FEW, PRICE, true), make(who(ADMIN), CAP, sunvale_style::PLENTY, PRICE, true)]).unwrap();
        s
    }
    /// The same, and Ann has the first cloak.
    pub fn owned() -> Self {
        let mut s = Self::new();
        s.buys(ANN, CLOAK).unwrap();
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
                // A new account is created through the system program before Anchor checks the other writable accounts.
                TransactionError::InstructionError(_, InstructionError::PrivilegeEscalation) => No::ReadOnlyInit,
                e => No::Other(format!("{e:?}")),
            }),
        }
    }
    pub fn sol(&self, a: Address) -> u64 {
        self.svm.get_balance(&a).unwrap_or(0)
    }
    pub fn piece(&self, text: &str) -> Piece {
        Piece::try_deserialize(&mut &self.svm.get_account(&piece_at(text)).unwrap().data[..]).unwrap()
    }
    pub fn stand(&self, text: &str) -> Stand {
        let p = self.piece(text);
        Stand { price: p.price, on_sale: p.on_sale, most: p.most, sold: p.sold }
    }
    /// What lies where the piece of this wallet would: nothing, or something of the contract that fits its place.
    pub fn has(&self, text: &str, wallet: Address) -> Option<u32> {
        let a = self.svm.get_account(&owned_at(text, wallet)).filter(|a| a.owner == id())?;
        let o = Owned::try_deserialize(&mut &a.data[..]).unwrap();
        assert_eq!((o.version, o.id, o.owner, a.data.len()), (1, name(text), pk(wallet), 62));
        Some(o.serial)
    }
    pub fn config(&self) -> Config {
        Config::try_deserialize(&mut &self.svm.get_account(&config_at()).unwrap().data[..]).unwrap()
    }
    pub fn least(&self, bytes: usize) -> u64 {
        self.svm.minimum_balance_for_rent_exemption(bytes)
    }
    pub fn treasury(&self) -> Address {
        Address::new_from_array(self.config().treasury.to_bytes())
    }

    // What a page does: it looks at the piece and asks for just that.
    pub fn buys(&mut self, n: u8, text: &str) -> Result<u64, No> {
        let price = self.stand(text).price;
        self.go(&[buy(who(n), text, self.treasury(), price)])
    }
    pub fn gives(&mut self, n: u8, text: &str, to: Address) -> Result<u64, No> {
        self.go(&[give(who(n), text, to)])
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
use sunvale_style::instruction as say;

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
pub fn make(admin: Address, text: &str, most: u32, price: u64, on_sale: bool) -> Instruction {
    make_raw(admin, name(text), most, price, on_sale)
}
pub fn make_raw(admin: Address, id: [u8; 16], most: u32, price: u64, on_sale: bool) -> Instruction {
    ix(vec![r(config_at()), w(piece_of(id)), ws(admin), r(SYSTEM)], say::MakePiece { id, most, price, on_sale })
}
pub fn set_offer(admin: Address, text: &str, price: u64, on_sale: bool) -> Instruction {
    ix(vec![r(config_at()), w(piece_at(text)), rs(admin)], say::SetOffer { price, on_sale })
}
pub fn lower(admin: Address, text: &str, most: u32) -> Instruction {
    ix(vec![r(config_at()), w(piece_at(text)), rs(admin)], say::LowerMost { most })
}
pub fn buy(buyer: Address, text: &str, treasury: Address, pay_most: u64) -> Instruction {
    ix(vec![r(config_at()), w(piece_at(text)), w(owned_at(text, buyer)), ws(buyer), w(treasury), r(SYSTEM)], say::Buy { pay_most })
}
pub fn give(owner: Address, text: &str, to: Address) -> Instruction {
    ix(vec![w(owned_at(text, owner)), ws(owner), r(to), w(owned_at(text, to)), r(SYSTEM)], say::Give {})
}
/// An ordinary transfer, which has nothing to do with the contract.
pub fn send(from: Address, to: Address, lamports: u64) -> Instruction {
    Instruction { program_id: SYSTEM, accounts: vec![ws(from), w(to)], data: [&[2, 0, 0, 0], &lamports.to_le_bytes()[..]].concat() }
}
/// The account is no longer an ordinary one: its owner gives it to a program.
pub fn assign(from: Address, owner: Address) -> Instruction {
    Instruction { program_id: SYSTEM, accounts: vec![ws(from)], data: [&[1, 0, 0, 0], owner.as_ref()].concat() }
}
