//! What is said to Metaplex Core, by whose rules the tokens live: wallets, markets and explorers know them. Its steps are
//! written by hand here, as its own library asks for other versions of everything. They follow its published description
//! (mpl-core 0.15), and the trials speak to the real program.

use crate::state::{Record, ID_LEN};
use anchor_lang::prelude::*;
use anchor_lang::solana_program::{instruction::Instruction, program::invoke_signed};

/// The program of Metaplex, the same on every chain.
pub const CORE: Pubkey = pubkey!("CoREENxT6tW1HoK8ypY1SxRMZTcVPm7R94rH4PZNhX7d");
const CREATE: u8 = 20;
const CREATE_COLLECTION: u8 = 21;
const UPDATE: u8 = 30;
const UPDATE_PLUGIN: u8 = 6;
const BURN: u8 = 12;
/// Of its plugins only this one: a list of words that every wallet shows.
const ATTRIBUTES: u8 = 6;
const ASSET: u8 = 1;

/// Whose a token is at this moment, or an error if it is none (any more).
pub fn owner_of(asset: &AccountInfo) -> Result<Pubkey> {
    require_keys_eq!(*asset.owner, CORE, crate::BuildingError::WrongAsset);
    let data = asset.try_borrow_data()?;
    require!(data.len() > 33 && data[0] == ASSET, crate::BuildingError::WrongAsset);
    Ok(Pubkey::try_from(&data[1..33]).unwrap())
}
/// Burned tokens leave one empty byte behind, so that none can come back.
pub fn is_burned(asset: &AccountInfo) -> bool {
    *asset.owner == CORE && asset.data_len() <= 1
}

fn text(out: &mut Vec<u8>, s: &str) {
    out.extend_from_slice(&(s.len() as u32).to_le_bytes());
    out.extend_from_slice(s.as_bytes());
}
const fn named(key: Pubkey) -> AccountMeta {
    AccountMeta { pubkey: key, is_signer: false, is_writable: false }
}
/// How Core is told that somebody is not there.
const NONE: AccountMeta = named(CORE);

/// Who takes part in a step: the collection, who pays for room, and the key of this contract that speaks for the collection.
pub struct Cast<'a, 'info> {
    pub asset: &'a AccountInfo<'info>,
    pub collection: &'a AccountInfo<'info>,
    pub payer: &'a AccountInfo<'info>,
    pub config: &'a AccountInfo<'info>,
    pub system: &'a AccountInfo<'info>,
    pub core: &'a AccountInfo<'info>,
}

impl<'info> Cast<'_, 'info> {
    fn says(&self, accounts: Vec<AccountMeta>, data: Vec<u8>, seeds: &[&[&[u8]]]) -> Result<()> {
        let all = [self.asset, self.collection, self.payer, self.config, self.system, self.core].map(|a| a.clone());
        Ok(invoke_signed(&Instruction { program_id: CORE, accounts, data }, &all, seeds)?)
    }

    /// The collection all buildings belong to. `asset` is not there yet and not asked for.
    pub fn collects(&self, name: &str, uri: &str, seeds: &[&[&[u8]]]) -> Result<()> {
        let mut data = vec![CREATE_COLLECTION];
        text(&mut data, name);
        text(&mut data, uri);
        data.extend_from_slice(&[0, 0]);
        self.says(vec![AccountMeta::new(self.collection.key(), true), named(self.config.key()), AccountMeta::new(self.payer.key(), true), named(self.system.key())], data, seeds)
    }

    /// A new token, which is the payer's.
    pub fn makes(&self, record: &Record, uri: &str, seeds: &[&[&[u8]]]) -> Result<()> {
        // Its state is kept in the account itself, and it has one plugin, which its collection looks after.
        let mut data = vec![CREATE, 0];
        text(&mut data, &record.place.title);
        text(&mut data, uri);
        data.extend_from_slice(&[1, 1, 0, 0, 0]);
        traits(&mut data, record);
        data.extend_from_slice(&[0, 0]);
        let by = AccountMeta::new_readonly(self.config.key(), true);
        self.says(vec![AccountMeta::new(self.asset.key(), true), AccountMeta::new(self.collection.key(), false), by, AccountMeta::new(self.payer.key(), true), named(self.payer.key()), NONE, named(self.system.key()), NONE], data, seeds)
    }

    /// What wallets show of it is as the record has it.
    pub fn shows(&self, record: &Record, uri: &str, seeds: &[&[&[u8]]]) -> Result<()> {
        let mut data = vec![UPDATE_PLUGIN];
        traits(&mut data, record);
        let head = || vec![AccountMeta::new(self.asset.key(), false), AccountMeta::new(self.collection.key(), false), AccountMeta::new(self.payer.key(), true), AccountMeta::new_readonly(self.config.key(), true)];
        let mut accounts = head();
        accounts.extend([named(self.system.key()), NONE]);
        self.says(accounts, data, seeds)?;
        let mut data = vec![UPDATE, 1];
        text(&mut data, &record.place.title);
        data.push(1);
        text(&mut data, uri);
        data.push(0);
        let mut accounts = head();
        accounts.extend([NONE, named(self.system.key()), NONE]);
        self.says(accounts, data, seeds)
    }

    /// Gone for good. The payer is its owner and signs.
    pub fn burns(&self) -> Result<()> {
        let me = || AccountMeta::new(self.payer.key(), true);
        self.says(vec![AccountMeta::new(self.asset.key(), false), AccountMeta::new(self.collection.key(), false), me(), me(), named(self.system.key()), NONE], vec![BURN, 0], &[])
    }
}

fn metres(mm: i64) -> String {
    format!("{}{}.{:02} m", if mm < 0 { "-" } else { "" }, mm.abs() / 1000, mm.abs() % 1000 / 10)
}
/// The plugin with everything a wallet shows: the same words for every building, in the same order.
fn traits(out: &mut Vec<u8>, r: &Record) {
    let (p, [w, h, d]) = (&r.place, r.plan.size);
    let plot = if r.is_packed() { "packed away".into() } else { p.plot.iter().take_while(|b| **b != 0).map(|b| *b as char).collect::<String>() };
    let hex: String = r.plan.print.iter().flat_map(|b| [b >> 4, b & 15]).map(|n| char::from_digit(n.into(), 16).unwrap()).collect();
    let all = [
        ("Plot", plot),
        ("Width", metres(w.into())),
        ("Height", metres(h.into())),
        ("Depth", metres(d.into())),
        ("From the middle, right", metres(p.at[0].into())),
        ("From the middle, front", metres(p.at[1].into())),
        ("Turned", format!("{} degrees", u16::from(p.turn) * 90)),
        ("Edition", r.edition.to_string()),
        ("First built by", r.maker.to_string()),
        ("First built on", day(r.made)),
        ("Design SHA-256", hex),
    ];
    out.push(ATTRIBUTES);
    out.extend_from_slice(&(all.len() as u32).to_le_bytes());
    for (key, value) in &all {
        text(out, key);
        text(out, value);
    }
}
/// The day of a time in seconds, as 2027-01-31: counted in eras of 400 years that begin in March.
pub fn day(time: i64) -> String {
    let z = time.div_euclid(86_400) + 719_468;
    let (era, doe) = (z.div_euclid(146_097), z.rem_euclid(146_097));
    let yoe = (doe - doe / 1460 + doe / 36_524 - doe / 146_096) / 365;
    let doy = doe - (365 * yoe + yoe / 4 - yoe / 100);
    let mp = (5 * doy + 2) / 153;
    let (d, m) = (doy - (153 * mp + 2) / 5 + 1, if mp < 10 { mp + 3 } else { mp - 9 });
    format!("{:04}-{:02}-{:02}", yoe + era * 400 + i64::from(m <= 2), m, d)
}
/// A plot with no name is no plot.
pub const PACKED: [u8; ID_LEN] = [0; ID_LEN];
