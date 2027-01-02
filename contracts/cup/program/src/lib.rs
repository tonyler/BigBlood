//! The prizes of a Cup Night. A host locks the whole pot before the evening begins, the game server names the players
//! and the result, the host has a short time to stop a wrong result, and then the winners take their prizes.
//! What nobody won goes back to the host. Money is native SOL only, and it lies in the account of its own night.
//!
//! Three rules stand above all others:
//! 1. Prizes go only to keys that stood on the list of the night before it began.
//! 2. Every night comes to an end without the server and without the admin: no pot can be stuck for ever.
//! 3. Money that strangers send to a night never changes what anybody gets, and never blocks anything.

use anchor_lang::prelude::*;
use anchor_lang::system_program::{transfer, Transfer};

pub mod state;
pub use state::*;

declare_id!("43GVZJtgcS2i7h8SWggbjQbnYDJSvdyUkoPFqYspYovG");

#[program]
pub mod sunvale_cup {
    use super::*;

    /// Once, by whoever may replace this program: nobody can come first and make themselves admin.
    pub fn initialize(ctx: Context<Initialize>, server: Pubkey, max_pot: u64, wait_seconds: i64, claim_seconds: i64) -> Result<()> {
        let config = &mut ctx.accounts.config;
        config.version = VERSION;
        config.bump = ctx.bumps.config;
        config.admin = ctx.accounts.admin.key();
        config.server = server;
        config.max_pot = max_pot;
        config.wait_seconds = wait_seconds;
        config.claim_seconds = claim_seconds;
        config.check()?;
        emit!(ConfigChanged::of(config));
        Ok(())
    }

    /// Two steps, so that a mistyped key cannot lock the admin out. The key of nobody (all zeros) takes an offer back.
    pub fn propose_admin(ctx: Context<Admin>, admin: Pubkey) -> Result<()> {
        ctx.accounts.config.pending_admin = admin;
        emit!(ConfigChanged::of(&ctx.accounts.config));
        Ok(())
    }

    pub fn accept_admin(ctx: Context<AcceptAdmin>) -> Result<()> {
        let config = &mut ctx.accounts.config;
        config.admin = ctx.accounts.pending_admin.key();
        config.pending_admin = Pubkey::default();
        config.check()?;
        emit!(ConfigChanged::of(config));
        Ok(())
    }

    /// The old server key is worth nothing from this moment on, for nights that are already running too. What it has said
    /// last can be taken back by the new one (`call_off`).
    pub fn set_server(ctx: Context<Admin>, server: Pubkey) -> Result<()> {
        let config = &mut ctx.accounts.config;
        config.server = server;
        config.check()?;
        emit!(ConfigChanged::of(config));
        Ok(())
    }

    /// Only within the hard limits that stand in the code. Pots that are already locked stay as they are.
    pub fn set_limits(ctx: Context<Admin>, max_pot: u64, wait_seconds: i64, claim_seconds: i64) -> Result<()> {
        let config = &mut ctx.accounts.config;
        config.max_pot = max_pot;
        config.wait_seconds = wait_seconds;
        config.claim_seconds = claim_seconds;
        config.check()?;
        emit!(ConfigChanged::of(config));
        Ok(())
    }

    /// Stops new nights and nothing else: what is locked can always be won, paid and given back.
    pub fn set_paused(ctx: Context<Admin>, paused: bool) -> Result<()> {
        ctx.accounts.config.paused = paused;
        emit!(ConfigChanged::of(&ctx.accounts.config));
        Ok(())
    }

    /// The host locks the whole pot. `plan` is the fingerprint of the rules of the evening. Places without a prize are
    /// zeros at the end of `prizes`.
    pub fn create_night(ctx: Context<CreateNight>, id: u64, prizes: [u64; PLACES], min_players: u8, expires_at: i64, plan: [u8; 32]) -> Result<()> {
        let now = now()?;
        let config = &ctx.accounts.config;
        require!(!config.paused, CupError::Paused);
        let (places, pot) = pot_of(&prizes)?;
        require!(pot <= config.max_pot && pot <= MAX_POT, CupError::PotTooBig);
        require!((MIN_PLAYERS..=MAX_ROSTER).contains(&usize::from(min_players)), CupError::BadPlayers);
        require!(expires_at >= now + MIN_LIFE && expires_at <= now + MAX_LIFE, CupError::BadExpiry);

        let info = ctx.accounts.night.to_account_info();
        // What the account itself must keep. Asked for once and written down, so that our own sums never change. Should
        // Solana ask for more while a night is on, anybody can send the account what is missing.
        let deposit = Rent::get()?.minimum_balance(info.data_len());
        transfer(CpiContext::new(ctx.accounts.system_program.key(), Transfer { from: ctx.accounts.host.to_account_info(), to: info.clone() }), pot)?;
        require!(info.lamports() >= deposit.checked_add(pot).ok_or(CupError::Sums)?, CupError::Sums);

        ctx.accounts.night.set_inner(Night {
            version: VERSION,
            host: ctx.accounts.host.key(),
            id,
            state: State::Open,
            bump: ctx.bumps.night,
            places,
            min_players,
            stops: 0,
            prizes,
            remaining: pot,
            deposit,
            created_at: now,
            expires_at,
            dispute_until: 0,
            claim_until: 0,
            plan,
            result: [0; 32],
            result_by: Pubkey::default(),
            winners: vec![],
            roster: vec![],
        });
        emit!(NightCreated { night: ctx.accounts.night.key(), host: ctx.accounts.host.key(), id, pot, prizes, min_players, expires_at, plan });
        Ok(())
    }

    /// The server lists who plays, in as many calls as it needs. Whether a key belongs to a player is checked by the
    /// server: here only that it can stand on a list.
    /// `born` is the `created_at` of the night that is meant: a host who takes a night back and makes another one with
    /// the same number gets a new one, and nothing the server signed for the old one fits it.
    pub fn add_players(ctx: Context<ByServer>, born: i64, players: Vec<Player>) -> Result<()> {
        let key = ctx.accounts.night.key();
        let night = &mut ctx.accounts.night;
        night.is(born, State::Open)?;
        require!(now()? < night.expires_at, CupError::Expired);
        require!(!players.is_empty() && night.roster.len() + players.len() <= MAX_ROSTER, CupError::BadPlayers);
        let first = night.roster.len() as u8;
        for p in players {
            require!(p.key != Pubkey::default() && p.key != key && night.roster.iter().all(|q| q.key != p.key), CupError::BadPlayer);
            night.roster.push(p);
        }
        emit!(PlayersAdded { night: key, first, players: night.roster[usize::from(first)..].to_vec() });
        Ok(())
    }

    /// From here on nobody is added, and the host can no longer take the night back.
    pub fn start_night(ctx: Context<ByServer>, born: i64) -> Result<()> {
        let night = &mut ctx.accounts.night;
        night.is(born, State::Open)?;
        require!(now()? < night.expires_at, CupError::Expired);
        require!(night.roster.len() >= usize::from(night.min_players), CupError::BadPlayers);
        night.state = State::Started;
        emit!(NightStarted { night: night.key(), players: night.roster.len() as u8 });
        Ok(())
    }

    /// Who came where. The server sends places, never sums: those are worked out here from the prizes of the host.
    /// `stops` is how many results of this night were stopped before: a stopped result that is sent once more does
    /// not fit any longer. Every stop also makes the wait for the next one longer.
    pub fn submit_result(ctx: Context<ByServer>, born: i64, stops: u8, ranks: Vec<Rank>, result: [u8; 32]) -> Result<()> {
        let now = now()?;
        let config = &ctx.accounts.config;
        let night = &mut ctx.accounts.night;
        night.is(born, State::Started)?;
        require!(now < night.expires_at, CupError::Expired);
        require!(stops == night.stops, CupError::OldResult);
        night.winners = share(&night.prizes, night.places, night.roster.len(), &ranks)?;
        night.result = result;
        night.result_by = ctx.accounts.server.key();
        night.dispute_until = now.checked_add(wait_of(config.wait_seconds, stops)?).ok_or(CupError::Sums)?;
        night.claim_until = night.dispute_until.checked_add(config.claim_seconds).ok_or(CupError::Sums)?;
        night.state = State::Result;
        emit!(ResultIn { night: night.key(), result, stops, winners: night.winners.clone(), dispute_until: night.dispute_until, claim_until: night.claim_until });
        Ok(())
    }

    /// The host says that the result is wrong. That moves no money: the server can send a corrected one, and if it
    /// does not, the pot goes back when the night runs out. `stops` as in `submit_result`.
    pub fn stop_result(ctx: Context<ByHost>, stops: u8) -> Result<()> {
        let now = now()?;
        let night = &mut ctx.accounts.night;
        require!(night.state == State::Result, CupError::WrongState);
        require!(stops == night.stops, CupError::OldResult);
        require!(now < night.dispute_until, CupError::TooLate);
        require!(night.stops < MAX_STOPS, CupError::NoStopsLeft);
        let stopped = night.result;
        night.stops += 1;
        night.state = State::Started;
        night.winners = vec![];
        night.result = [0; 32];
        night.result_by = Pubkey::default();
        night.dispute_until = 0;
        night.claim_until = 0;
        // Time enough for the server to do it again.
        night.expires_at = night.expires_at.max(now + MIN_LIFE);
        emit!(ResultStopped { night: night.key(), result: stopped, stops: night.stops, expires_at: night.expires_at });
        Ok(())
    }

    /// A winner takes the prize to any ordinary account they like. Somebody else may pay the fee.
    pub fn claim(ctx: Context<Claim>, slot: u8) -> Result<()> {
        let Claim { config, night, winner, to } = ctx.accounts;
        require_keys_eq!(night.player(slot)?.key, winner.key(), CupError::NotYours);
        pay_out(config, night, slot, to)
    }

    /// Anybody can send a prize on its way, but only to the wallet that won it.
    pub fn pay(ctx: Context<Pay>, slot: u8) -> Result<()> {
        let Pay { config, night, to } = ctx.accounts;
        let player = night.player(slot)?;
        require!(player.wallet, CupError::NotAWallet);
        require_keys_eq!(player.key, to.key(), CupError::NotYours);
        pay_out(config, night, slot, to)
    }

    /// The host takes the night back before it has started.
    pub fn cancel_night(ctx: Context<HostCloses>) -> Result<()> {
        let night = &ctx.accounts.night;
        require!(night.state == State::Open, CupError::WrongState);
        night.grown()?;
        closes(night, Why::Cancelled)
    }

    /// The server gives the evening up, and the host gets everything back. Its own result it cannot take back. But when the
    /// admin has changed the server's key, the new key may give up a night whose result came from the old one, as long as
    /// that result could still be stopped: from then on nothing but the prizes leaves the pot, and nothing has left it before.
    pub fn call_off(ctx: Context<ServerCloses>, born: i64) -> Result<()> {
        let night = &ctx.accounts.night;
        require!(night.created_at == born, CupError::OtherNight);
        if night.state == State::Result {
            require_keys_neq!(night.result_by, ctx.accounts.server.key(), CupError::WrongState);
            require!(now()? < night.dispute_until, CupError::TooLate);
        }
        night.grown()?;
        closes(night, Why::CalledOff)
    }

    /// The server never brought a result: anybody can send the pot back to the host.
    pub fn refund_expired(ctx: Context<AnybodyCloses>) -> Result<()> {
        let night = &ctx.accounts.night;
        require!(night.state != State::Result, CupError::WrongState);
        require!(now()? >= night.expires_at, CupError::TooEarly);
        closes(night, Why::Expired)
    }

    /// Everybody has their prize, or the time for it is over: anybody can send the rest to the host.
    pub fn close_night(ctx: Context<AnybodyCloses>) -> Result<()> {
        let night = &ctx.accounts.night;
        require!(night.state == State::Result, CupError::WrongState);
        let now = now()?;
        let all_paid = now >= night.dispute_until && night.winners.iter().all(|w| w.paid);
        require!(all_paid || now >= night.claim_until, CupError::TooEarly);
        closes(night, Why::Done)
    }
}

fn now() -> Result<i64> {
    Ok(Clock::get()?.unix_timestamp)
}

/// The one place where a prize leaves a night.
fn pay_out<'info>(config: &mut Account<'info, Config>, night: &mut Account<'info, Night>, slot: u8, to: &AccountInfo<'info>) -> Result<()> {
    let now = now()?;
    require!(night.state == State::Result, CupError::WrongState);
    require!(now >= night.dispute_until, CupError::TooEarly);
    require!(now < night.claim_until, CupError::TooLate);
    let (key, deposit) = (night.key(), night.deposit);
    let w = night.winners.get_mut(usize::from(slot)).ok_or(CupError::NoSuchSlot)?;
    require!(!w.paid, CupError::AlreadyPaid);
    w.paid = true;
    let amount = w.amount;
    night.remaining = night.remaining.checked_sub(amount).ok_or(CupError::Sums)?;
    // These two are for show. They stop at the top instead of failing, so that they never stand in the way of a prize.
    config.paid_total = config.paid_total.saturating_add(amount);
    config.paid_count = config.paid_count.saturating_add(1);

    night.sub_lamports(amount)?;
    to.add_lamports(amount)?;
    // `>=` and never `==`: anybody can send money to this account.
    require!(night.get_lamports() >= deposit.checked_add(night.remaining).ok_or(CupError::Sums)?, CupError::Sums);
    emit!(PrizePaid { night: key, slot, amount, to: to.key() });
    Ok(())
}

/// The account itself is emptied and closed by `close = host` of each of these instructions.
fn closes(night: &Account<Night>, why: Why) -> Result<()> {
    emit!(NightClosed { night: night.key(), why, back: night.get_lamports() });
    Ok(())
}

// Who may call what. Every `Account` is checked by Anchor to be of this program and of this kind, and every night to
// be the one its own host and number lead to.

#[derive(Accounts)]
pub struct Initialize<'info> {
    #[account(mut)]
    pub admin: Signer<'info>,
    #[account(init, payer = admin, space = 8 + Config::INIT_SPACE, seeds = [b"config"], bump)]
    pub config: Account<'info, Config>,
    #[account(constraint = program.programdata_address()? == Some(program_data.key()) @ CupError::NotAllowed)]
    pub program: Program<'info, program::SunvaleCup>,
    #[account(constraint = program_data.upgrade_authority_address == Some(admin.key()) @ CupError::NotAllowed)]
    pub program_data: Account<'info, ProgramData>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct Admin<'info> {
    #[account(mut, seeds = [b"config"], bump = config.bump, has_one = admin @ CupError::NotAllowed)]
    pub config: Account<'info, Config>,
    pub admin: Signer<'info>,
}

#[derive(Accounts)]
pub struct AcceptAdmin<'info> {
    #[account(mut, seeds = [b"config"], bump = config.bump, has_one = pending_admin @ CupError::NotAllowed)]
    pub config: Account<'info, Config>,
    pub pending_admin: Signer<'info>,
}

#[derive(Accounts)]
#[instruction(id: u64)]
pub struct CreateNight<'info> {
    #[account(seeds = [b"config"], bump = config.bump)]
    pub config: Account<'info, Config>,
    #[account(init, payer = host, space = 8 + Night::INIT_SPACE, seeds = [b"night", host.key().as_ref(), &id.to_le_bytes()], bump)]
    pub night: Box<Account<'info, Night>>,
    #[account(mut)]
    pub host: Signer<'info>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct ByServer<'info> {
    #[account(seeds = [b"config"], bump = config.bump, has_one = server @ CupError::NotAllowed)]
    pub config: Account<'info, Config>,
    #[account(mut, seeds = [b"night", night.host.as_ref(), &night.id.to_le_bytes()], bump = night.bump)]
    pub night: Box<Account<'info, Night>>,
    pub server: Signer<'info>,
}

#[derive(Accounts)]
pub struct ByHost<'info> {
    #[account(mut, seeds = [b"night", night.host.as_ref(), &night.id.to_le_bytes()], bump = night.bump, has_one = host @ CupError::NotAllowed)]
    pub night: Box<Account<'info, Night>>,
    pub host: Signer<'info>,
}

#[derive(Accounts)]
pub struct Claim<'info> {
    #[account(mut, seeds = [b"config"], bump = config.bump)]
    pub config: Account<'info, Config>,
    #[account(mut, seeds = [b"night", night.host.as_ref(), &night.id.to_le_bytes()], bump = night.bump)]
    pub night: Box<Account<'info, Night>>,
    pub winner: Signer<'info>,
    /// An ordinary account, which may still be empty: never one of a program, where the money could be out of reach.
    #[account(mut, constraint = !to.executable @ CupError::BadDestination)]
    pub to: SystemAccount<'info>,
}

#[derive(Accounts)]
pub struct Pay<'info> {
    #[account(mut, seeds = [b"config"], bump = config.bump)]
    pub config: Account<'info, Config>,
    #[account(mut, seeds = [b"night", night.host.as_ref(), &night.id.to_le_bytes()], bump = night.bump)]
    pub night: Box<Account<'info, Night>>,
    #[account(mut, constraint = !to.executable @ CupError::BadDestination)]
    pub to: SystemAccount<'info>,
}

#[derive(Accounts)]
pub struct HostCloses<'info> {
    #[account(mut, close = host, seeds = [b"night", night.host.as_ref(), &night.id.to_le_bytes()], bump = night.bump, has_one = host @ CupError::NotAllowed)]
    pub night: Box<Account<'info, Night>>,
    #[account(mut)]
    pub host: Signer<'info>,
}

#[derive(Accounts)]
pub struct ServerCloses<'info> {
    #[account(seeds = [b"config"], bump = config.bump, has_one = server @ CupError::NotAllowed)]
    pub config: Account<'info, Config>,
    #[account(mut, close = host, seeds = [b"night", night.host.as_ref(), &night.id.to_le_bytes()], bump = night.bump, has_one = host @ CupError::NotAllowed)]
    pub night: Box<Account<'info, Night>>,
    pub server: Signer<'info>,
    /// CHECK: it only receives, and `has_one` says that it is the host of this night. It is not asked to be an ordinary
    /// account: a host who hands the wallet to some program must not block the way back.
    #[account(mut)]
    pub host: UncheckedAccount<'info>,
}

#[derive(Accounts)]
pub struct AnybodyCloses<'info> {
    #[account(mut, close = host, seeds = [b"night", night.host.as_ref(), &night.id.to_le_bytes()], bump = night.bump, has_one = host @ CupError::NotAllowed)]
    pub night: Box<Account<'info, Night>>,
    /// CHECK: as in `ServerCloses`.
    #[account(mut)]
    pub host: UncheckedAccount<'info>,
}
