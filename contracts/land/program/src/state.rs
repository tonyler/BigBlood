//! What is written down, the hard limits, and what is told.

use anchor_lang::prelude::*;

pub const VERSION: u8 = 1;
pub const ID_LEN: usize = 16;
pub const DAY: i64 = 86_400;
/// So many days at once, and never more than so many ahead.
pub const LONGEST: u8 = 30;

/// More than an empty wallet needs to exist (0.00089 SOL at the most): a sale never fails because the seller has nothing yet.
pub const LEAST: u64 = 1_000_000;
pub const MOST_SALE: u64 = 5_000_000_000;
/// 30 days of it are 4.5 SOL, so no deal moves more than 5.
pub const MOST_RENT: u64 = 150_000_000;
/// The part of the game when players deal with each other, in ten-thousandths of the price: 2.5 %.
pub const FEE: u64 = 250;

/// One for all plots.
#[account]
#[derive(InitSpace)]
pub struct Config {
    pub version: u8,
    pub bump: u8,
    pub paused: bool,
    pub admin: Pubkey,
    /// All zeros: nobody is asked.
    pub pending_admin: Pubkey,
    /// Where the game's own sales go, what is built, and the part of the game when players deal.
    pub treasury: Pubkey,
}

/// One piece of land. It holds no money but its own deposit, and it is never closed.
/// The page and the server read it byte by byte: nothing in here may move.
#[account]
#[derive(InitSpace)]
pub struct Plot {
    pub version: u8,
    pub bump: u8,
    /// As in `docs/zoning/sunvale.json`, filled up with zeros.
    pub id: [u8; ID_LEN],
    /// One more with every change. Whoever signs says which one they saw.
    pub turn: u64,
    /// All zeros: the game's.
    pub owner: Pubkey,
    /// Lamports for good; 0: not for sale.
    pub sale: u64,
    /// Lamports for a day; 0: not to rent.
    pub rent: u64,
    /// All zeros: nobody.
    pub guest: Pubkey,
    /// Seconds. The guest has it as long as the clock shows less than this.
    pub rented_until: i64,
}

impl Plot {
    pub fn is_the_games(&self) -> bool {
        self.owner == Pubkey::default()
    }

    /// Begins every change: it must be the plot as the signer saw it. A rent that has run out is wiped on the way.
    pub fn turns(&mut self, seen: u64, now: i64) -> Result<()> {
        require!(self.turn == seen, LandError::Changed);
        self.turn = self.turn.checked_add(1).ok_or(LandError::Sums)?;
        if now >= self.rented_until {
            self.guest = Pubkey::default();
            self.rented_until = 0;
        }
        Ok(())
    }

    /// Only true after `turns`, which wipes what has run out.
    pub fn is_let(&self) -> bool {
        self.guest != Pubkey::default()
    }

    /// Who has it at this moment: the guest to the last paid second, and otherwise the owner.
    pub fn held_by(&self, now: i64) -> Pubkey {
        if now < self.rented_until { self.guest } else { self.owner }
    }

    pub fn asks(&mut self, sale: u64, rent: u64) -> Result<()> {
        require!(sale == 0 || (LEAST..=MOST_SALE).contains(&sale), LandError::BadPrice);
        require!(rent == 0 || (LEAST..=MOST_RENT).contains(&rent), LandError::BadPrice);
        self.sale = sale;
        self.rent = rent;
        Ok(())
    }

    /// Somebody else has it from now on, and has not said yet whether it is on offer.
    pub fn goes_to(&mut self, owner: Pubkey) {
        self.owner = owner;
        self.sale = 0;
        self.rent = 0;
    }

    pub fn told(&self, why: Why, by: Pubkey, paid: u64) {
        emit!(Deed { id: self.id, turn: self.turn, why, by, paid, owner: self.owner, sale: self.sale, rent: self.rent, guest: self.guest, rented_until: self.rented_until });
    }
}

/// The receipt for something built: who paid how much, on which plot. It is never closed, or the same could be paid twice.
/// The server reads it byte by byte: nothing in here may move.
#[account]
#[derive(InitSpace)]
pub struct Work {
    pub version: u8,
    pub bump: u8,
    /// SHA-256 over the order as the game wrote it down: the pieces, the plot and the place.
    pub print: [u8; 32],
    pub builder: Pubkey,
    pub id: [u8; ID_LEN],
    pub paid: u64,
    /// Seconds.
    pub time: i64,
}

/// Small letters, digits and lines, then only zeros: one way to write each name, and one plot for it.
pub fn proper(id: &[u8; ID_LEN]) -> bool {
    let long = id.iter().take_while(|b| **b != 0).count();
    let (name, rest) = id.split_at(long);
    long > 0 && name.iter().all(|b| matches!(b, b'a'..=b'z' | b'0'..=b'9' | b'-')) && rest.iter().all(|b| *b == 0)
}

#[derive(AnchorSerialize, AnchorDeserialize, Clone, Copy, PartialEq, Eq, Debug)]
pub enum Why {
    Made,
    Priced,
    Bought,
    Rented,
    Offered,
    Given,
}

/// What was done by whom, what was paid for it, and how the plot stands since. Good for a history; what counts is
/// the plot itself, for the chain may cut long logs short.
#[event]
pub struct Deed {
    pub id: [u8; ID_LEN],
    pub turn: u64,
    pub why: Why,
    pub by: Pubkey,
    pub paid: u64,
    pub owner: Pubkey,
    pub sale: u64,
    pub rent: u64,
    pub guest: Pubkey,
    pub rented_until: i64,
}

#[event]
pub struct Built {
    pub id: [u8; ID_LEN],
    pub print: [u8; 32],
    pub builder: Pubkey,
    pub paid: u64,
}

#[event]
pub struct ConfigChanged {
    pub admin: Pubkey,
    pub pending_admin: Pubkey,
    pub treasury: Pubkey,
    pub paused: bool,
}

impl ConfigChanged {
    pub fn of(c: &Config) -> Self {
        Self { admin: c.admin, pending_admin: c.pending_admin, treasury: c.treasury, paused: c.paused }
    }
}

#[error_code]
pub enum LandError {
    #[msg("This key may not do that")]
    NotAllowed,
    #[msg("No deals at the moment")]
    Paused,
    #[msg("Not a proper name for a plot")]
    BadId,
    #[msg("A price is 0.001 to 5 SOL, a day 0.001 to 0.15 SOL")]
    BadPrice,
    #[msg("The plot has changed since you looked")]
    Changed,
    #[msg("This plot has an owner")]
    Owned,
    #[msg("Somebody rents it")]
    Let,
    #[msg("It is not on offer")]
    NotOffered,
    #[msg("It costs more than you said")]
    TooDear,
    #[msg("Not the seller of this plot")]
    WrongSeller,
    #[msg("It is yours already")]
    Yours,
    #[msg("1 to 30 days, and never more than 30 ahead")]
    BadDays,
    #[msg("Not an ordinary wallet that is in use")]
    BadWallet,
    #[msg("The sums do not add up")]
    Sums,
    #[msg("Not the purse of the game")]
    WrongPurse,
}
