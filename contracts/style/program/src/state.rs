//! What is written down, the hard limits, and what is told.

use anchor_lang::prelude::*;
use anchor_lang::solana_program::bpf_loader_upgradeable as loader;

pub const VERSION: u8 = 1;
pub const ID_LEN: usize = 16;

/// More than an empty wallet needs to exist (0.00089 SOL at the most): a sale never fails because the purse is empty.
/// And no piece is ever free by mistake.
pub const LEAST: u64 = 1_000_000;
pub const MOST_PRICE: u64 = 1_000_000_000;
/// So many are as many as anybody wants: the shop shows no number then.
pub const PLENTY: u32 = 1_000_000;

/// One for the whole shop.
#[account]
#[derive(InitSpace)]
pub struct Config {
    pub version: u8,
    pub bump: u8,
    pub paused: bool,
    pub admin: Pubkey,
    /// All zeros: nobody is asked.
    pub pending_admin: Pubkey,
    /// Where the money goes.
    pub treasury: Pubkey,
}

/// One kind of piece. It is never closed.
/// The page and the server read it byte by byte, like `Owned`: nothing in here may move.
#[account]
#[derive(InitSpace)]
pub struct Piece {
    pub version: u8,
    pub bump: u8,
    /// The word of the game for it, filled up with zeros.
    pub id: [u8; ID_LEN],
    /// Lamports.
    pub price: u64,
    pub on_sale: bool,
    /// So many there can ever be. It only goes down, and never below `sold`.
    pub most: u32,
    /// So many there are.
    pub sold: u32,
}

/// That one wallet has one piece. Where it lies follows from both, so to ask is to look there.
#[account]
#[derive(InitSpace)]
pub struct Owned {
    pub version: u8,
    pub bump: u8,
    pub id: [u8; ID_LEN],
    pub owner: Pubkey,
    /// 1 is the first one that was sold.
    pub serial: u32,
}

impl Piece {
    pub fn asks(&mut self, price: u64, on_sale: bool) -> Result<()> {
        require!((LEAST..=MOST_PRICE).contains(&price), StyleError::BadPrice);
        self.price = price;
        self.on_sale = on_sale;
        self.told();
        Ok(())
    }

    pub fn told(&self) {
        emit!(PieceChanged { id: self.id, price: self.price, on_sale: self.on_sale, most: self.most, sold: self.sold });
    }
}

/// Small letters, digits and lines, then only zeros: one way to write each name, and one piece for it.
pub fn proper(id: &[u8; ID_LEN]) -> bool {
    let long = id.iter().take_while(|b| **b != 0).count();
    let (name, rest) = id.split_at(long);
    long > 0 && name.iter().all(|b| matches!(b, b'a'..=b'z' | b'0'..=b'9' | b'-')) && rest.iter().all(|b| *b == 0)
}

/// Who may replace this program, as the loader has it written down; nobody, once it can never be replaced again.
/// Read by hand, for the reader that comes with Anchor makes the whole program a third bigger. What lies there is the number 3 for
/// this kind of account, the slot, whether there is somebody, and who.
pub fn upgrader(data: &AccountInfo) -> Option<Pubkey> {
    if *data.key != loader::get_program_data_address(&crate::ID) || *data.owner != loader::ID {
        return None;
    }
    let data = data.try_borrow_data().ok()?;
    match (data.get(..4)?, data.get(12)?) {
        ([3, 0, 0, 0], 1) => Pubkey::try_from(data.get(13..45)?).ok(),
        _ => None,
    }
}

// Good for a history; what counts are the accounts, for the chain may cut long logs short.

#[event]
pub struct PieceChanged {
    pub id: [u8; ID_LEN],
    pub price: u64,
    pub on_sale: bool,
    pub most: u32,
    pub sold: u32,
}

#[event]
pub struct Sold {
    pub id: [u8; ID_LEN],
    pub serial: u32,
    pub most: u32,
    pub owner: Pubkey,
    pub paid: u64,
}

#[event]
pub struct Given {
    pub id: [u8; ID_LEN],
    pub serial: u32,
    pub from: Pubkey,
    pub to: Pubkey,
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
pub enum StyleError {
    #[msg("This key may not do that")]
    NotAllowed,
    #[msg("Nothing is sold at the moment")]
    Paused,
    #[msg("Not a proper name for a piece")]
    BadId,
    #[msg("A price is 0.001 to 1 SOL")]
    BadPrice,
    #[msg("1 to 1,000,000, never more than before and never fewer than there are")]
    BadNumber,
    #[msg("It is not on sale")]
    NotOnSale,
    #[msg("There are no more of it")]
    SoldOut,
    #[msg("It costs more than you said")]
    TooDear,
    #[msg("Not the purse of the game")]
    WrongTreasury,
    #[msg("The purse of the game cannot buy from itself")]
    Yours,
    #[msg("Not an ordinary wallet that is in use")]
    BadWallet,
}
