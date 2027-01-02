//! A small Solana with the contract in it, the real program of Metaplex Core beside it, and the people who build. Every test
//! has one of its own. Needs both programs: `BUILDING_SO` or `target/deploy/sunvale_building.so`, and `CORE_SO`, which
//! `solana program dump` takes from Devnet or from the chain with real money.

use anchor_lang::{AccountDeserialize, AccountSerialize, InstructionData};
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
pub use sunvale_building::{token::day, BuildingError as E, Config, Design, Place, Plan, Record, HEAD};
pub use sunvale_land::Plot;
use sunvale_building::instruction as say;

pub const SOL: u64 = 1_000_000_000;
pub const T0: i64 = 1_800_000_000;
pub const DAY: i64 = 86_400;
pub const PRICE: u64 = SOL / 50;
pub const SITE: &str = "https://sunvale.example/building/";

// The people. Every one of them is a number, so that every run is the same.
pub const ADMIN: u8 = 1;
pub const TREASURY: u8 = 2;
pub const ANN: u8 = 3;
pub const BEN: u8 = 4;
pub const CLEO: u8 = 5;
pub const PAYER: u8 = 6;
pub const OFFICE: u8 = 7;
pub const ADMIN2: u8 = 8;

pub fn keypair(n: u8) -> Keypair { Keypair::new_from_array([n; 32]) }
pub fn who(n: u8) -> Address { keypair(n).pubkey() }
pub fn id() -> Address { Address::new_from_array(sunvale_building::ID.to_bytes()) }
pub fn land() -> Address { Address::new_from_array(sunvale_land::ID.to_bytes()) }
pub fn core() -> Address { Address::new_from_array(sunvale_building::token::CORE.to_bytes()) }
pub const NOBODY: Address = Address::new_from_array([0; 32]);
pub const SYSTEM: Address = NOBODY;
pub fn loader() -> Address { "BPFLoaderUpgradeab1e11111111111111111111111".parse().unwrap() }
fn pda(seeds: &[&[u8]]) -> Address { Address::find_program_address(seeds, &id()).0 }
pub fn config_at() -> Address { pda(&[b"config"]) }
pub fn collection_at() -> Address { pda(&[b"collection"]) }
pub fn asset_at(n: u8) -> Address { pda(&[b"building", &[n; 16]]) }
pub fn record_at(asset: Address) -> Address { pda(&[b"record", asset.as_ref()]) }
pub fn design_at(asset: Address, edition: u32) -> Address { pda(&[b"design", asset.as_ref(), &edition.to_le_bytes()]) }
pub fn program_data() -> Address { Address::find_program_address(&[id().as_ref()], &loader()).0 }
pub fn name(text: &str) -> [u8; 16] {
    let mut out = [0; 16];
    out[..text.len()].copy_from_slice(text.as_bytes());
    out
}
pub fn plot_at(text: &str) -> Address { Address::find_program_address(&[b"plot", &name(text)], &land()).0 }
pub fn pk(a: Address) -> anchor_lang::prelude::Pubkey { anchor_lang::prelude::Pubkey::new_from_array(a.to_bytes()) }
pub fn at(k: anchor_lang::prelude::Pubkey) -> Address { Address::new_from_array(k.to_bytes()) }
pub const HOME: &str = "sunvale-r-003";
pub const SHOP: &str = "sunvale-c-001";

/// Bytes that look like a design, and what belongs to them.
pub fn design(length: usize, seed: u8) -> (Vec<u8>, Plan) {
    let bytes: Vec<u8> = (0..length).map(|i| (i as u64 * 31 + (i as u64 / 251) * 7 + seed as u64) as u8).collect();
    let plan = Plan { print: solana_sha256_hasher::hash(&bytes).to_bytes(), length: length as u32, size: [6_000, 12_340, 8_000] };
    (bytes, plan)
}
pub fn place(plot: &str, title: &str) -> Place { Place { plot: name(plot), at: [1_250, -3_400], turn: 1, title: title.into() } }
pub fn packed(title: &str) -> Place { place("", title) }

/// Why something was refused: a number of the contract (from 6000) or of Anchor or Core, or something else of Solana.
#[derive(Debug, PartialEq, Clone)]
pub enum No {
    Code(u32),
    Other(String),
}
pub fn no(e: E) -> No { No::Code(e as u32 + 6000) }
pub const NOT_SIGNED: No = No::Code(3010);
pub const WRONG_SEEDS: No = No::Code(2006);
pub const WRONG_OWNER: No = No::Code(3007);
pub const WRONG_KIND: No = No::Code(3002);
pub const WRONG_ADDRESS: No = No::Code(2012);
pub const NOT_THERE: No = No::Code(3012);

fn file(var: &str, or: &str) -> Vec<u8> {
    let so = std::env::var(var).unwrap_or_else(|_| {
        let target = std::env::var("CARGO_TARGET_DIR").unwrap_or_else(|_| concat!(env!("CARGO_MANIFEST_DIR"), "/../target").into());
        format!("{target}/deploy/{or}")
    });
    std::fs::read(&so).unwrap_or_else(|_| panic!("{so}: not there; see README.md"))
}

pub struct Stage {
    pub svm: LiteSVM,
    ring: HashMap<Address, Keypair>,
}
impl Default for Stage {
    fn default() -> Self { Self::new() }
}
impl Stage {
    pub fn bare() -> Self {
        let mut svm = LiteSVM::new().with_transaction_history(0);
        svm.add_program_with_loader(id(), &file("BUILDING_SO", "sunvale_building.so"), loader()).unwrap();
        svm.add_program_with_loader(core(), &file("CORE_SO", "core.so"), loader()).unwrap();
        let mut s = Stage { svm, ring: (1..=255).map(|n| (who(n), keypair(n))).collect() };
        s.set_upgrader(Some(who(ADMIN)));
        for n in [ADMIN, TREASURY, ANN, BEN, CLEO, PAYER, ADMIN2, OFFICE] { s.fill(who(n), 1000 * SOL); }
        s.to(T0);
        s
    }
    /// Open, and the home is Ann's.
    pub fn new() -> Self {
        let mut s = Self::bare();
        s.go(&[initialize(who(ADMIN))]).unwrap();
        s.land(HOME, who(ANN), None);
        s.land(SHOP, NOBODY, None);
        s
    }
    /// And Ann's first building stands there, whole, from `design(2000, 1)`.
    pub fn built() -> Self {
        let mut s = Self::new();
        let (bytes, plan) = design(2000, 1);
        s.builds(ANN, 1, HOME, plan).unwrap();
        s.brings(asset_at(1), 1, &bytes).unwrap();
        s.seals(asset_at(1)).unwrap();
        s
    }
    /// A plot as the contract of the land writes it down.
    pub fn land(&mut self, text: &str, owner: Address, guest: Option<(Address, i64)>) {
        let (guest, until) = guest.unwrap_or((NOBODY, 0));
        let p = Plot { version: 1, bump: 0, id: name(text), turn: 1, owner: pk(owner), sale: 0, rent: 0, guest: pk(guest), rented_until: until };
        let mut data = vec![];
        p.try_serialize(&mut data).unwrap();
        self.svm.set_account(plot_at(text), Account { lamports: SOL, data, owner: land(), ..Account::default() }).unwrap();
    }
    pub fn set_upgrader(&mut self, key: Option<Address>) {
        let mut a = self.svm.get_account(&program_data()).unwrap();
        a.data[12] = key.is_some() as u8;
        a.data[13..45].copy_from_slice(&key.unwrap_or(NOBODY).to_bytes());
        self.svm.set_account(program_data(), a).unwrap();
    }
    pub fn becomes_a_program(&mut self, a: Address) { self.svm.add_program_with_loader(a, &file("CORE_SO", "core.so"), loader()).unwrap(); }
    pub fn fill(&mut self, a: Address, lamports: u64) { self.svm.set_account(a, Account { lamports, ..Account::default() }).unwrap(); }
    pub fn now(&self) -> i64 { self.svm.get_sysvar::<Clock>().unix_timestamp }
    pub fn to(&mut self, t: i64) {
        let mut c = self.svm.get_sysvar::<Clock>();
        c.unix_timestamp = t;
        self.svm.set_sysvar(&c);
    }
    /// One transaction. PAYER pays the fee, and everybody who has to sign does.
    pub fn go(&mut self, ixs: &[Instruction]) -> Result<u64, No> { self.go_by(ixs, who(PAYER)) }
    pub fn go_by(&mut self, ixs: &[Instruction], payer: Address) -> Result<u64, No> {
        self.svm.expire_blockhash();
        // As much work as the page asks for.
        let all: Vec<Instruction> = [limit(600_000)].iter().chain(ixs).cloned().collect();
        let message = Message::new(&all, Some(&payer));
        let keys: Vec<&Keypair> = message.account_keys[..message.header.num_required_signatures as usize].iter().map(|k| &self.ring[k]).collect();
        let tx = Transaction::new(&keys, message.clone(), self.svm.latest_blockhash());
        match self.svm.send_transaction(tx) {
            Ok(done) => Ok(done.compute_units_consumed),
            Err(e) => {
                if std::env::var("LOGS").is_ok() { eprintln!("{:?}\n{}", e.err, e.meta.logs.join("\n")); }
                Err(match e.err {
                    TransactionError::InstructionError(_, InstructionError::Custom(n)) => No::Code(n),
                    e => No::Other(format!("{e:?}")),
                })
            }
        }
    }
    pub fn sol(&self, a: Address) -> u64 { self.svm.get_balance(&a).unwrap_or(0) }
    pub fn least(&self, bytes: usize) -> u64 { self.svm.minimum_balance_for_rent_exemption(bytes) }
    pub fn config(&self) -> Config { Config::try_deserialize(&mut &self.svm.get_account(&config_at()).unwrap().data[..]).unwrap() }
    pub fn record(&self, asset: Address) -> Option<Record> {
        self.svm.get_account(&record_at(asset)).filter(|a| a.owner == id()).map(|a| Record::try_deserialize(&mut &a.data[..]).unwrap())
    }
    pub fn design(&self, asset: Address, edition: u32) -> Option<Vec<u8>> {
        self.svm.get_account(&design_at(asset, edition)).filter(|a| a.owner == id()).map(|a| a.data[HEAD..].to_vec())
    }
    /// Whose the token is, by the first bytes of its account; nobody: there is none.
    pub fn owner(&self, asset: Address) -> Address {
        self.svm.get_account(&asset).filter(|a| a.data.len() > 33 && a.data[0] == 1).map_or(NOBODY, |a| Address::new_from_array(a.data[1..33].try_into().unwrap()))
    }
    /// What a wallet shows of it, all the words in one piece.
    pub fn card(&self, asset: Address) -> String { String::from_utf8_lossy(&self.svm.get_account(&asset).unwrap().data).into_owned() }
    pub fn turn(&self, asset: Address) -> u64 { self.record(asset).unwrap().turn }

    // What a page and the office do together.
    pub fn builds(&mut self, n: u8, number: u8, plot: &str, plan: Plan) -> Result<u64, No> { self.go_by(&[build(who(n), number, place(plot, "Ann's tower"), plan, PRICE)], who(n)) }
    pub fn brings(&mut self, asset: Address, edition: u32, bytes: &[u8]) -> Result<(), No> {
        for (i, part) in bytes.chunks(900).enumerate() { self.go_by(&[write(asset, edition, i as u32 * 900, part)], who(OFFICE))?; }
        Ok(())
    }
    pub fn seals(&mut self, asset: Address) -> Result<u64, No> {
        let r = self.record(asset).unwrap();
        let old = (r.whole != 0).then(|| (r.whole, self.payer_of(asset, r.whole)));
        self.go_by(&[seal(asset, r.edition, old, who(OFFICE))], who(OFFICE))
    }
    pub fn payer_of(&self, asset: Address, edition: u32) -> Address {
        self.svm.get_account(&design_at(asset, edition)).map_or(NOBODY, |a| at(Design::try_deserialize(&mut &a.data[..]).unwrap().payer))
    }
    pub fn rebuilds(&mut self, n: u8, asset: Address, place: Place, plan: Plan) -> Result<u64, No> {
        let r = self.record(asset).unwrap();
        let stale = (r.whole != r.edition).then(|| (r.edition, self.payer_of(asset, r.edition)));
        self.go_by(&[rebuild(who(n), asset, r.turn, r.edition + 1, stale, place, plan, PRICE)], who(n))
    }
    pub fn alters(&mut self, n: u8, asset: Address, place: Place) -> Result<u64, No> {
        let turn = self.turn(asset);
        self.go_by(&[alter(who(n), asset, turn, place)], who(n))
    }
    pub fn lists(&mut self, n: u8, asset: Address, editors: &[Address]) -> Result<u64, No> {
        let turn = self.turn(asset);
        self.go(&[set_editors(who(n), asset, turn, editors)])
    }
    pub fn scraps(&mut self, n: u8, asset: Address) -> Result<u64, No> {
        let ix = self.scrap_of(who(n), asset);
        self.go_by(&[ix], who(n))
    }
    pub fn scrap_of(&self, by: Address, asset: Address) -> Instruction {
        let r = self.record(asset).unwrap();
        let one = |e: u32| (e, self.payer_of(asset, e));
        scrap(by, asset, r.turn, (r.whole != 0).then(|| one(r.whole)), (r.whole != r.edition).then(|| one(r.edition)))
    }
}

pub fn w(a: Address) -> AccountMeta { AccountMeta::new(a, false) }
pub fn r(a: Address) -> AccountMeta { AccountMeta::new_readonly(a, false) }
pub fn ws(a: Address) -> AccountMeta { AccountMeta::new(a, true) }
pub fn rs(a: Address) -> AccountMeta { AccountMeta::new_readonly(a, true) }
/// Somebody who is not there.
fn none() -> AccountMeta { r(id()) }
fn ix(accounts: Vec<AccountMeta>, what: impl InstructionData) -> Instruction { Instruction { program_id: id(), accounts, data: what.data() } }

pub fn initialize(admin: Address) -> Instruction {
    ix(vec![ws(admin), w(config_at()), w(collection_at()), r(who(TREASURY)), r(who(OFFICE)), r(id()), r(program_data()), r(SYSTEM), r(core())], say::Initialize { site: SITE.into() })
}
pub fn propose(admin: Address, new: Address) -> Instruction { ix(vec![w(config_at()), rs(admin)], say::ProposeAdmin { admin: pk(new) }) }
pub fn accept(new: Address) -> Instruction { ix(vec![w(config_at()), rs(new)], say::AcceptAdmin {}) }
pub fn set_keys(admin: Address, treasury: Address, office: Address) -> Instruction { ix(vec![w(config_at()), rs(admin), r(treasury), r(office)], say::SetKeys {}) }
pub fn set_paused(admin: Address, paused: bool) -> Instruction { ix(vec![w(config_at()), rs(admin)], say::SetPaused { paused }) }
pub fn set_site(admin: Address, site: &str) -> Instruction { ix(vec![w(config_at()), rs(admin)], say::SetSite { site: site.into() }) }
fn plot_of(p: &Place) -> Address { Address::find_program_address(&[b"plot", &p.plot], &land()).0 }
pub fn build(by: Address, number: u8, place: Place, plan: Plan, sum: u64) -> Instruction {
    let a = asset_at(number);
    ix(vec![r(config_at()), r(plot_of(&place)), w(collection_at()), w(a), w(record_at(a)), w(design_at(a, 1)), ws(by), ws(who(OFFICE)), w(who(TREASURY)), r(SYSTEM), r(core())], say::Build { id: [number; 16], place, plan, sum })
}
pub fn rebuild(by: Address, a: Address, turn: u64, edition: u32, stale: Option<(u32, Address)>, place: Place, plan: Plan, sum: u64) -> Instruction {
    let (s, b) = pair(a, stale);
    ix(vec![r(config_at()), r(plot_of(&place)), w(collection_at()), w(a), w(record_at(a)), w(design_at(a, edition)), s, b, ws(by), ws(who(OFFICE)), w(who(TREASURY)), r(SYSTEM), r(core())], say::Rebuild { turn, place, plan, sum })
}
fn pair(a: Address, d: Option<(u32, Address)>) -> (AccountMeta, AccountMeta) { d.map_or((none(), none()), |(e, back)| (w(design_at(a, e)), w(back))) }
pub fn alter(by: Address, a: Address, turn: u64, place: Place) -> Instruction {
    let plot = if place.plot == [0; 16] { none() } else { r(plot_of(&place)) };
    ix(vec![r(config_at()), plot, w(collection_at()), w(a), w(record_at(a)), ws(by), rs(who(OFFICE)), r(SYSTEM), r(core())], say::Alter { turn, place })
}
pub fn pack(by: Address, a: Address, plot: &str) -> Instruction { ix(vec![r(config_at()), r(plot_at(plot)), w(collection_at()), w(a), w(record_at(a)), ws(by), r(SYSTEM), r(core())], say::Pack {}) }
pub fn write(a: Address, edition: u32, offset: u32, bytes: &[u8]) -> Instruction { ix(vec![r(config_at()), r(record_at(a)), w(design_at(a, edition)), rs(who(OFFICE))], say::Write { offset, bytes: bytes.to_vec() }) }
pub fn seal(a: Address, edition: u32, old: Option<(u32, Address)>, by: Address) -> Instruction {
    let (o, b) = pair(a, old);
    ix(vec![w(record_at(a)), r(design_at(a, edition)), o, b, ws(by)], say::Seal {})
}
pub fn set_editors(owner: Address, a: Address, turn: u64, editors: &[Address]) -> Instruction { ix(vec![r(a), w(record_at(a)), rs(owner)], say::SetEditors { turn, editors: editors.iter().map(|e| pk(*e)).collect() }) }
pub fn scrap(by: Address, a: Address, turn: u64, whole: Option<(u32, Address)>, open: Option<(u32, Address)>) -> Instruction {
    let ((d, b), (o, c)) = (pair(a, whole), pair(a, open));
    ix(vec![w(collection_at()), w(a), w(record_at(a)), d, b, o, c, ws(by), none(), r(SYSTEM), r(core())], say::Scrap { turn })
}
pub fn sweep(by: Address, a: Address, maker: Address, whole: Option<(u32, Address)>, open: Option<(u32, Address)>) -> Instruction {
    let mut i = scrap(by, a, 0, whole, open);
    i.accounts[8] = w(maker);
    i.data = say::Sweep {}.data();
    i
}

// Straight to Core, past our contract, as any wallet or market does it.
fn straight(accounts: Vec<AccountMeta>, data: Vec<u8>) -> Instruction { Instruction { program_id: core(), accounts, data } }
pub fn hands_over(owner: Address, a: Address, to: Address) -> Instruction { straight(vec![w(a), w(collection_at()), ws(owner), rs(owner), r(to), r(SYSTEM), r(core())], vec![14, 0]) }
pub fn burns(owner: Address, a: Address) -> Instruction { straight(vec![w(a), w(collection_at()), ws(owner), rs(owner), r(SYSTEM), r(core())], vec![12, 0]) }
pub fn renames(by: Address, a: Address, new: &str) -> Instruction {
    let data = [vec![30, 1], (new.len() as u32).to_le_bytes().to_vec(), new.as_bytes().to_vec(), vec![0, 0]].concat();
    straight(vec![w(a), w(collection_at()), ws(by), rs(by), r(core()), r(SYSTEM), r(core())], data)
}
pub fn send(from: Address, to: Address, lamports: u64) -> Instruction {
    Instruction { program_id: SYSTEM, accounts: vec![ws(from), w(to)], data: [&[2, 0, 0, 0], &lamports.to_le_bytes()[..]].concat() }
}
pub fn limit(units: u32) -> Instruction {
    Instruction { program_id: "ComputeBudget111111111111111111111111111111".parse().unwrap(), accounts: vec![], data: [&[2], &units.to_le_bytes()[..]].concat() }
}
