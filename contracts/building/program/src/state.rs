//! What is written down, the hard limits, and what is told.

use anchor_lang::prelude::*;
pub use sunvale_land::{proper, ID_LEN};

pub const VERSION: u8 = 1;
/// What a new building costs at least, and the most that anything here can cost at once.
pub const LEAST: u64 = 1_000_000;
pub const MOST: u64 = 5_000_000_000;
/// How long a design may be: 60,000 letters of a page are 45,000 bytes.
pub const LONGEST: u32 = 45_000;
/// So many signs in a title; each takes up to four bytes.
pub const SIGNS: usize = 40;
pub const TITLE: usize = 160;
pub const EDITORS: usize = 8;
pub const SITE: usize = 96;
/// Millimetres: a side of a building, its height, and how far its middle can be from the middle of the plot.
pub const SIDE: u32 = 200_000;
pub const HIGH: u32 = 10_000_000;
pub const FAR: i32 = 200_000;
/// What the office spends to put a design on the chain: one signature for so many bytes, and a few more.
pub const SIGNATURE: u64 = 5_000;
pub const PART: u32 = 900;
pub const MORE: u64 = 4;

/// One for all buildings.
#[account]
#[derive(InitSpace)]
pub struct Config {
    pub version: u8,
    pub bump: u8,
    pub paused: bool,
    pub admin: Pubkey,
    /// All zeros: nobody is asked.
    pub pending_admin: Pubkey,
    /// Where the money for what is built goes.
    pub treasury: Pubkey,
    /// The key of the game's server. It says that a building fits and what it costs; it can move no money and no building.
    pub office: Pubkey,
    /// Where the card of a building can be read: this, its address and ".json".
    #[max_len(SITE)]
    pub site: String,
}

/// How a building stands: what its owner can change without building.
#[derive(AnchorSerialize, AnchorDeserialize, InitSpace, Clone, PartialEq, Eq, Debug)]
pub struct Place {
    /// As in the contract of the land. All zeros: packed away.
    pub plot: [u8; ID_LEN],
    /// Its middle, from the middle of the plot, in millimetres: to the right, and to the front where the gate is.
    pub at: [i32; 2],
    /// In quarters.
    pub turn: u8,
    #[max_len(TITLE)]
    pub title: String,
}

/// A design: its bytes are in an account of their own, as the game packs them.
#[derive(AnchorSerialize, AnchorDeserialize, InitSpace, Clone, Copy, PartialEq, Eq, Debug)]
pub struct Plan {
    /// SHA-256 of the bytes.
    pub print: [u8; 32],
    pub length: u32,
    /// Wide, high, deep, in millimetres.
    pub size: [u32; 3],
}

/// One building. Whose it is, the token says and nothing else.
/// The page and the server read it byte by byte: nothing in here may move. Title and editors, which differ in length, are last.
#[account]
#[derive(InitSpace)]
pub struct Record {
    pub version: u8,
    pub bump: u8,
    pub asset: Pubkey,
    /// Who built it first, and when. That never changes.
    pub maker: Pubkey,
    pub made: i64,
    pub changed: i64,
    /// One more with every change. Whoever signs says which one they saw.
    pub turn: u64,
    /// How often it was built: 1 is the first design.
    pub edition: u32,
    /// The design that is complete on the chain; 0: none yet.
    pub whole: u32,
    /// All that was ever paid for it.
    pub paid: u64,
    pub plan: Plan,
    pub place: Place,
    /// Who made the list of editors. It counts only as long as the building is theirs.
    pub editors_of: Pubkey,
    #[max_len(EDITORS)]
    pub editors: Vec<Pubkey>,
}

impl Record {
    /// Begins every change: it must be the building as the signer saw it.
    pub fn turns(&mut self, seen: u64, now: i64) -> Result<()> {
        require!(self.turn == seen, BuildingError::Changed);
        self.turn = self.turn.checked_add(1).ok_or(BuildingError::Sums)?;
        self.changed = now;
        Ok(())
    }

    pub fn is_packed(&self) -> bool {
        self.place.plot == [0; ID_LEN]
    }

    /// May `by` change it, now that it is `owner`'s?
    pub fn edited_by(&self, by: Pubkey, owner: Pubkey) -> bool {
        by == owner || self.editors_of == owner && self.editors.contains(&by)
    }
}

/// The head of an account with a design; its bytes follow at once, as many as `plan.length` once it is whole.
#[account]
#[derive(InitSpace)]
pub struct Design {
    pub version: u8,
    pub bump: u8,
    pub asset: Pubkey,
    pub edition: u32,
    /// Whoever paid for its room, and gets that back.
    pub payer: Pubkey,
    pub plan: Plan,
}
/// Where the bytes begin.
pub const HEAD: usize = 8 + Design::INIT_SPACE;

impl Plan {
    pub fn check(&self) -> Result<()> {
        let [w, h, d] = self.size;
        require!((1..=LONGEST).contains(&self.length), BuildingError::BadDesign);
        require!((1..=SIDE).contains(&w) && (1..=HIGH).contains(&h) && (1..=SIDE).contains(&d), BuildingError::BadPlace);
        Ok(())
    }

    /// What the office gets for putting the bytes on the chain: its own expenses.
    pub fn carriage(&self) -> u64 {
        (u64::from(self.length.div_ceil(PART)) + MORE) * SIGNATURE
    }
}

impl Place {
    pub fn check(&self) -> Result<()> {
        require!(self.at.iter().all(|v| (-FAR..=FAR).contains(v)) && self.turn < 4, BuildingError::BadPlace);
        require!(self.title.len() <= TITLE && (1..=SIGNS).contains(&self.title.chars().count()) && !self.title.chars().any(char::is_control), BuildingError::BadTitle);
        Ok(())
    }
}

#[derive(AnchorSerialize, AnchorDeserialize, Clone, Copy, PartialEq, Eq, Debug)]
pub enum Why {
    Built,
    Rebuilt,
    Altered,
    Packed,
    Whole,
    Editors,
    Scrapped,
}

/// What was done by whom, and what was paid for it. Good for a history; what counts is the record itself.
#[event]
pub struct Deed {
    pub asset: Pubkey,
    pub turn: u64,
    pub why: Why,
    pub by: Pubkey,
    pub paid: u64,
    pub edition: u32,
    pub print: [u8; 32],
}

#[event]
pub struct ConfigChanged {
    pub admin: Pubkey,
    pub pending_admin: Pubkey,
    pub treasury: Pubkey,
    pub office: Pubkey,
    pub paused: bool,
}

impl ConfigChanged {
    pub fn of(c: &Config) -> Self {
        Self { admin: c.admin, pending_admin: c.pending_admin, treasury: c.treasury, office: c.office, paused: c.paused }
    }
}

#[error_code]
pub enum BuildingError {
    #[msg("This key may not do that")]
    NotAllowed,
    #[msg("Nothing is built at the moment")]
    Paused,
    #[msg("The building has changed since you looked")]
    Changed,
    #[msg("Not on land of its owner")]
    NotYourLand,
    #[msg("Something is paid for that, 0.001 to 5 SOL")]
    BadPrice,
    #[msg("A design is 1 to 45000 bytes")]
    BadDesign,
    #[msg("No such place")]
    BadPlace,
    #[msg("A title is 1 to 40 signs")]
    BadTitle,
    #[msg("Up to 8 other wallets, each once")]
    BadEditors,
    #[msg("This is not what was signed for")]
    WrongPrint,
    #[msg("It is whole already, or not the newest")]
    NotOpen,
    #[msg("Not the token of this building")]
    WrongAsset,
    #[msg("Not the one who paid for it")]
    WrongBack,
    #[msg("Not an ordinary wallet")]
    BadWallet,
    #[msg("The sums do not add up")]
    Sums,
    #[msg("It stands where it may")]
    StandsWell,
    #[msg("Not the purse of the game")]
    WrongPurse,
}
