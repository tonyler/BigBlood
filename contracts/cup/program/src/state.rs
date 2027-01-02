//! What is written down, the hard limits, and the sums.

use anchor_lang::prelude::*;

pub const VERSION: u8 = 2;
pub const PLACES: usize = 8;
pub const MIN_PLAYERS: usize = 2;
pub const MAX_ROSTER: usize = 40;
pub const MAX_WINNERS: usize = 10;
pub const MAX_STOPS: u8 = 3;
/// Every stop makes the wait for the next result so many times as long.
pub const PATIENCE: i64 = 4;

// The ceilings. The admin can only be stricter than these.
pub const MAX_POT: u64 = 5_000_000_000;
/// Ten who share one prize of this size still get 0.001 SOL each, which is enough to open an empty wallet.
pub const MIN_PRIZE: u64 = 10_000_000;
const MINUTE: i64 = 60;
const HOUR: i64 = 60 * MINUTE;
const DAY: i64 = 24 * HOUR;
pub const MIN_WAIT: i64 = MINUTE;
pub const MAX_WAIT: i64 = DAY;
pub const MIN_CLAIM: i64 = DAY;
pub const MAX_CLAIM: i64 = 30 * DAY;
/// How long a night lives without a result; the shorter one is also what is left at least after a stopped result.
pub const MIN_LIFE: i64 = HOUR;
pub const MAX_LIFE: i64 = 14 * DAY;

/// One for all nights.
#[account]
#[derive(InitSpace)]
pub struct Config {
    pub version: u8,
    pub bump: u8,
    pub paused: bool,
    pub admin: Pubkey,
    /// All zeros: nobody is asked.
    pub pending_admin: Pubkey,
    pub server: Pubkey,
    pub max_pot: u64,
    pub wait_seconds: i64,
    pub claim_seconds: i64,
    /// Lamports that winners got, and how many prizes that were.
    pub paid_total: u64,
    pub paid_count: u64,
}

impl Config {
    pub fn check(&self) -> Result<()> {
        require!((MIN_PRIZE..=MAX_POT).contains(&self.max_pot), CupError::BadLimits);
        require!((MIN_WAIT..=MAX_WAIT).contains(&self.wait_seconds), CupError::BadLimits);
        require!((MIN_CLAIM..=MAX_CLAIM).contains(&self.claim_seconds), CupError::BadLimits);
        // The admin's key is there for the day the server's key is stolen, so they are never the same one.
        require!(self.server != Pubkey::default() && self.server != self.admin, CupError::BadKey);
        Ok(())
    }
}

#[derive(AnchorSerialize, AnchorDeserialize, InitSpace, Clone, Copy, PartialEq, Eq, Debug)]
pub enum State {
    /// The pot is locked, players are being listed.
    Open,
    /// The evening is on, the list stands.
    Started,
    /// A result stands; first it can be stopped, then it is paid.
    Result,
}

/// `wallet`: the key is a wallet of its own, and may be paid without asking. Otherwise it is a ticket that a browser
/// made for one evening, and its owner says where the prize goes.
#[derive(AnchorSerialize, AnchorDeserialize, InitSpace, Clone, Copy, PartialEq, Eq, Debug)]
pub struct Player {
    pub key: Pubkey,
    pub wallet: bool,
}

/// What the server sends: number `who` of the list came to `place`.
#[derive(AnchorSerialize, AnchorDeserialize, Clone, Copy, PartialEq, Eq, Debug)]
pub struct Rank {
    pub who: u8,
    pub place: u8,
}

#[derive(AnchorSerialize, AnchorDeserialize, InitSpace, Clone, Copy, PartialEq, Eq, Debug)]
pub struct Winner {
    pub who: u8,
    pub place: u8,
    pub amount: u64,
    pub paid: bool,
}

/// One evening. Its pot lies in this account, on top of `deposit`. The two lists stand last, so that everything else
/// always lies at the same place.
#[account]
#[derive(InitSpace)]
pub struct Night {
    pub version: u8,
    pub host: Pubkey,
    pub id: u64,
    pub state: State,
    pub bump: u8,
    pub places: u8,
    pub min_players: u8,
    pub stops: u8,
    pub prizes: [u64; PLACES],
    /// The pot without what was paid already.
    pub remaining: u64,
    /// What the account must keep besides, until it is closed.
    pub deposit: u64,
    pub created_at: i64,
    pub expires_at: i64,
    pub dispute_until: i64,
    pub claim_until: i64,
    pub plan: [u8; 32],
    pub result: [u8; 32],
    /// The server's key that sent this result. All zeros while there is none.
    pub result_by: Pubkey,
    #[max_len(MAX_WINNERS)]
    pub winners: Vec<Winner>,
    #[max_len(MAX_ROSTER)]
    pub roster: Vec<Player>,
}

impl Night {
    /// The very night the server means, in the state this needs.
    pub fn is(&self, born: i64, state: State) -> Result<()> {
        require!(self.created_at == born, CupError::OtherNight);
        require!(self.state == state, CupError::WrongState);
        Ok(())
    }

    /// Not in the second it was made in: so two nights of the same host and number are never of the same second.
    pub fn grown(&self) -> Result<()> {
        require!(Clock::get()?.unix_timestamp > self.created_at, CupError::TooEarly);
        Ok(())
    }

    pub fn player(&self, slot: u8) -> Result<Player> {
        let w = self.winners.get(usize::from(slot)).ok_or(CupError::NoSuchSlot)?;
        Ok(*self.roster.get(usize::from(w.who)).ok_or(CupError::NoSuchSlot)?)
    }
}

/// How long a result can be stopped: after every stop four times as long as before, and never longer than a day. Who has
/// to say no again and again gets more and more time to find out why.
pub fn wait_of(seconds: i64, stops: u8) -> Result<i64> {
    let wait = PATIENCE.checked_pow(u32::from(stops)).and_then(|times| seconds.checked_mul(times)).ok_or(CupError::Sums)?;
    Ok(wait.min(MAX_WAIT))
}

/// How many places have a prize, and what all of them come to.
pub fn pot_of(prizes: &[u64; PLACES]) -> Result<(u8, u64)> {
    let places = prizes.iter().take_while(|p| **p > 0).count();
    require!(places > 0, CupError::BadPrizes);
    let (given, none) = prizes.split_at(places);
    require!(none.iter().all(|p| *p == 0), CupError::BadPrizes);
    require!(given.iter().all(|p| *p >= MIN_PRIZE), CupError::BadPrizes);
    require!(given.windows(2).all(|p| p[0] >= p[1]), CupError::BadPrizes);
    let pot = given.iter().try_fold(0u64, |sum, p| sum.checked_add(*p)).ok_or(CupError::PotTooBig)?;
    Ok((places as u8, pot))
}

/// Who gets what. Places count as in sport: 1, 1, 3. Those who share a place share its prize and the prizes of the
/// places behind it that stay empty because of them, in equal parts; what does not divide is left for the host.
pub fn share(prizes: &[u64; PLACES], places: u8, players: usize, ranks: &[Rank]) -> Result<Vec<Winner>> {
    require!(!ranks.is_empty() && ranks.len() <= MAX_WINNERS, CupError::BadRanks);
    let mut winners: Vec<Winner> = Vec::with_capacity(ranks.len());
    let mut i = 0;
    while i < ranks.len() {
        let place = ranks[i].place;
        require!(usize::from(place) == i + 1 && place <= places, CupError::BadRanks);
        let tied = ranks[i..].iter().take_while(|r| r.place == place).count();
        let sum = prizes.iter().skip(i).take(tied).try_fold(0u64, |sum, p| sum.checked_add(*p)).ok_or(CupError::Sums)?;
        let amount = sum / tied as u64;
        for r in &ranks[i..i + tied] {
            require!(usize::from(r.who) < players && winners.iter().all(|w| w.who != r.who), CupError::BadRanks);
            winners.push(Winner { who: r.who, place, amount, paid: false });
        }
        i += tied;
    }
    Ok(winners)
}

// Everything that changes is told, so that the page and the players can follow every lamport.

#[event]
pub struct ConfigChanged {
    pub admin: Pubkey,
    pub pending_admin: Pubkey,
    pub server: Pubkey,
    pub max_pot: u64,
    pub wait_seconds: i64,
    pub claim_seconds: i64,
    pub paused: bool,
}

impl ConfigChanged {
    pub fn of(c: &Config) -> Self {
        Self { admin: c.admin, pending_admin: c.pending_admin, server: c.server, max_pot: c.max_pot, wait_seconds: c.wait_seconds, claim_seconds: c.claim_seconds, paused: c.paused }
    }
}

#[event]
pub struct NightCreated {
    pub night: Pubkey,
    pub host: Pubkey,
    pub id: u64,
    pub pot: u64,
    pub prizes: [u64; PLACES],
    pub min_players: u8,
    pub expires_at: i64,
    pub plan: [u8; 32],
}

#[event]
pub struct PlayersAdded {
    pub night: Pubkey,
    /// The number of the first of them on the list.
    pub first: u8,
    pub players: Vec<Player>,
}

#[event]
pub struct NightStarted {
    pub night: Pubkey,
    pub players: u8,
}

#[event]
pub struct ResultIn {
    pub night: Pubkey,
    pub result: [u8; 32],
    pub stops: u8,
    pub winners: Vec<Winner>,
    pub dispute_until: i64,
    pub claim_until: i64,
}

#[event]
pub struct ResultStopped {
    pub night: Pubkey,
    pub result: [u8; 32],
    pub stops: u8,
    pub expires_at: i64,
}

#[event]
pub struct PrizePaid {
    pub night: Pubkey,
    pub slot: u8,
    pub amount: u64,
    pub to: Pubkey,
}

#[derive(AnchorSerialize, AnchorDeserialize, Clone, Copy, PartialEq, Eq, Debug)]
pub enum Why {
    Cancelled,
    CalledOff,
    Expired,
    Done,
}

#[event]
pub struct NightClosed {
    pub night: Pubkey,
    pub why: Why,
    /// Everything that was left in the account, its own deposit too.
    pub back: u64,
}

#[error_code]
pub enum CupError {
    #[msg("This key may not do that")]
    NotAllowed,
    #[msg("Outside the limits of the contract")]
    BadLimits,
    #[msg("This key cannot be used here")]
    BadKey,
    #[msg("No new nights at the moment")]
    Paused,
    #[msg("Prizes start at 0.01 SOL and never grow with the place")]
    BadPrizes,
    #[msg("The pot is too big")]
    PotTooBig,
    #[msg("Too few or too many players")]
    BadPlayers,
    #[msg("A night runs out after one hour to 14 days")]
    BadExpiry,
    #[msg("This player cannot be listed, or is already")]
    BadPlayer,
    #[msg("Not in this state of the night")]
    WrongState,
    #[msg("The night was made anew since")]
    OtherNight,
    #[msg("A result was stopped since")]
    OldResult,
    #[msg("The night has run out")]
    Expired,
    #[msg("Not a proper ranking")]
    BadRanks,
    #[msg("Too early")]
    TooEarly,
    #[msg("Too late")]
    TooLate,
    #[msg("Three results were stopped already, this one stands")]
    NoStopsLeft,
    #[msg("No such winner")]
    NoSuchSlot,
    #[msg("This prize belongs to somebody else")]
    NotYours,
    #[msg("This player chooses where the prize goes")]
    NotAWallet,
    #[msg("This prize is paid already")]
    AlreadyPaid,
    #[msg("Prizes go to ordinary accounts only")]
    BadDestination,
    #[msg("The sums do not add up")]
    Sums,
}
