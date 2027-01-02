//! Whose the land of Sunvale is. Every plot has one account here, which says who owns it, who rents it until when, and
//! what it is offered for. Money is native SOL only, and it never stays here: it goes from the buyer straight to the seller,
//! and when players deal with each other a small part of the price (`FEE`) to the purse of the game. What is built on land
//! is paid here too, and leaves a receipt.
//!
//! Three rules stand above all others:
//! 1. A plot that has an owner changes hands only by its owner's own offer or signature. The admin cannot touch it.
//! 2. Nobody is sold over the head of: until the last paid second a rented plot stays with its guest.
//! 3. Nobody pays more than they said, or for anything else than what they saw (`turn`).

use anchor_lang::prelude::*;
use anchor_lang::system_program::{transfer, Transfer};

pub mod state;
pub use state::*;

declare_id!("4XuKUAU3Sc39LAyc5K2K728X3Gt9vNhr6VHwJGffizfp");

#[program]
pub mod sunvale_land {
    use super::*;

    /// Once, by whoever may replace this program: nobody can come first and make themselves admin.
    pub fn initialize(ctx: Context<Initialize>) -> Result<()> {
        let config = &mut ctx.accounts.config;
        config.version = VERSION;
        config.bump = ctx.bumps.config;
        config.admin = ctx.accounts.admin.key();
        config.treasury = ctx.accounts.treasury.key();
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
        emit!(ConfigChanged::of(config));
        Ok(())
    }

    pub fn set_treasury(ctx: Context<SetTreasury>) -> Result<()> {
        ctx.accounts.config.treasury = ctx.accounts.treasury.key();
        emit!(ConfigChanged::of(&ctx.accounts.config));
        Ok(())
    }

    /// Stops everything that is paid and nothing else: whoever has land keeps it, takes offers back and gives it away as before.
    pub fn set_paused(ctx: Context<Admin>, paused: bool) -> Result<()> {
        ctx.accounts.config.paused = paused;
        emit!(ConfigChanged::of(&ctx.accounts.config));
        Ok(())
    }

    /// New land, which is the game's. There is no way to make one twice or to delete one.
    pub fn make_plot(ctx: Context<MakePlot>, id: [u8; ID_LEN], sale: u64, rent: u64) -> Result<()> {
        require!(proper(&id), LandError::BadId);
        let plot = &mut ctx.accounts.plot;
        plot.version = VERSION;
        plot.bump = ctx.bumps.plot;
        plot.id = id;
        plot.asks(sale, rent)?;
        plot.told(Why::Made, ctx.accounts.admin.key(), 0);
        Ok(())
    }

    /// What the game asks for land that is still its own. Whoever rents it keeps what is paid.
    pub fn set_price(ctx: Context<SetPrice>, turn: u64, sale: u64, rent: u64) -> Result<()> {
        let plot = &mut ctx.accounts.plot;
        require!(plot.is_the_games(), LandError::Owned);
        plot.turns(turn, now()?)?;
        plot.asks(sale, rent)?;
        plot.told(Why::Priced, ctx.accounts.admin.key(), 0);
        Ok(())
    }

    /// For good, from the game or from a player.
    pub fn buy(ctx: Context<Deal>, turn: u64, most: u64) -> Result<()> {
        let buyer = ctx.accounts.buyer.key();
        let plot = &mut ctx.accounts.plot;
        plot.turns(turn, now()?)?;
        require!(!plot.is_let(), LandError::Let);
        let sum = plot.sale;
        require!(sum > 0, LandError::NotOffered);
        plot.goes_to(buyer);
        ctx.accounts.pays(sum, most)?;
        ctx.accounts.plot.told(Why::Bought, buyer, sum);
        Ok(())
    }

    /// For some days, paid at once. Whoever rents it already can stay longer; for everybody else it must be free.
    pub fn rent(ctx: Context<Deal>, turn: u64, days: u8, most: u64) -> Result<()> {
        let now = now()?;
        let guest = ctx.accounts.buyer.key();
        let plot = &mut ctx.accounts.plot;
        plot.turns(turn, now)?;
        require!(!plot.is_let() || plot.guest == guest, LandError::Let);
        require!(plot.rent > 0, LandError::NotOffered);
        require!((1..=LONGEST).contains(&days), LandError::BadDays);
        let sum = plot.rent.checked_mul(u64::from(days)).ok_or(LandError::Sums)?;
        // After what is paid already, or from now on.
        let until = plot.rented_until.max(now).checked_add(i64::from(days) * DAY).ok_or(LandError::Sums)?;
        require!(until <= now + i64::from(LONGEST) * DAY, LandError::BadDays);
        plot.guest = guest;
        plot.rented_until = until;
        ctx.accounts.pays(sum, most)?;
        ctx.accounts.plot.told(Why::Rented, guest, sum);
        Ok(())
    }

    /// The owner says what it costs, or with zeros that it is not on offer. Whoever rents it is not touched.
    pub fn offer(ctx: Context<Offer>, turn: u64, sale: u64, rent: u64) -> Result<()> {
        let plot = &mut ctx.accounts.plot;
        plot.turns(turn, now()?)?;
        plot.asks(sale, rent)?;
        plot.told(Why::Offered, ctx.accounts.owner.key(), 0);
        Ok(())
    }

    /// Away for nothing and for good. Not while somebody rents it, or this would be the way to sell over their head.
    pub fn give(ctx: Context<Give>, turn: u64) -> Result<()> {
        let (owner, to) = (ctx.accounts.owner.key(), &ctx.accounts.to);
        require_keys_neq!(to.key(), owner, LandError::Yours);
        // An address has no check digits: a slip of the finger is another address, and nobody has its key. So it must
        // be one that is in use.
        require!(to.lamports() >= Rent::get()?.minimum_balance(0), LandError::BadWallet);
        let plot = &mut ctx.accounts.plot;
        plot.turns(turn, now()?)?;
        require!(!plot.is_let(), LandError::Let);
        plot.goes_to(to.key());
        plot.told(Why::Given, owner, 0);
        Ok(())
    }

    /// What somebody builds, paid to the game by whoever has the land at this moment. The game knows the pieces by their
    /// fingerprint and what they cost; here is written down for ever who paid how much for which. Once for each work.
    pub fn build(ctx: Context<Build>, print: [u8; 32], sum: u64) -> Result<()> {
        let (now, builder, plot) = (now()?, ctx.accounts.builder.key(), &ctx.accounts.plot);
        require_keys_eq!(plot.held_by(now), builder, LandError::NotAllowed);
        require!((LEAST..=MOST_SALE).contains(&sum), LandError::BadPrice);
        let id = plot.id;
        ctx.accounts.work.set_inner(Work { version: VERSION, bump: ctx.bumps.work, print, builder, id, paid: sum, time: now });
        moves(&ctx.accounts.system_program, &ctx.accounts.builder, &ctx.accounts.purse, sum)?;
        emit!(Built { id, print, builder, paid: sum });
        Ok(())
    }
}

fn now() -> Result<i64> {
    Ok(Clock::get()?.unix_timestamp)
}

/// The one place where money moves: from whoever signs to an account that was checked below.
fn moves<'info>(system: &Program<'info, System>, from: &Signer<'info>, to: &UncheckedAccount<'info>, sum: u64) -> Result<()> {
    transfer(CpiContext::new(system.key(), Transfer { from: from.to_account_info(), to: to.to_account_info() }), sum)
}

impl<'info> Deal<'info> {
    /// The buyer pays the price and nothing on top: the seller gets it, without the part of the game.
    fn pays(&self, sum: u64, most: u64) -> Result<()> {
        require!(sum <= most, LandError::TooDear);
        let fee = self.fee(sum)?;
        moves(&self.system_program, &self.buyer, &self.seller, sum - fee)?;
        if fee > 0 { moves(&self.system_program, &self.buyer, &self.purse, fee)?; }
        Ok(())
    }

    /// The game's part of a deal. When the game itself sells, both parts go to the same purse. It is nothing when that
    /// purse cannot take it, because it is empty and this would not open it, or is no wallet any more: what is wrong
    /// there never stands between two players.
    fn fee(&self, sum: u64) -> Result<u64> {
        let fee = sum.checked_mul(FEE).ok_or(LandError::Sums)? / 10_000;
        let takes = self.purse.owner != &crate::ID && !self.purse.executable && self.purse.lamports().saturating_add(fee) >= Rent::get()?.minimum_balance(0);
        Ok(if takes { fee } else { 0 })
    }
}

/// Who gets the money for a plot, before anything has changed.
fn seller_of(plot: &Plot, config: &Config) -> Pubkey {
    if plot.is_the_games() { config.treasury } else { plot.owner }
}

// Who may call what. Every `Account` is checked by Anchor to be of this program and of this kind, and every plot to
// be the one its own name leads to.

#[derive(Accounts)]
pub struct Initialize<'info> {
    #[account(mut)]
    pub admin: Signer<'info>,
    #[account(init, payer = admin, space = 8 + Config::INIT_SPACE, seeds = [b"config"], bump)]
    pub config: Account<'info, Config>,
    /// Before this step the settings are an empty account like any other, and money in them would be lost. And nobody buys
    /// from themselves: an admin who is the purse as well could not hand land over.
    #[account(constraint = !treasury.executable && treasury.key() != config.key() && treasury.key() != admin.key() @ LandError::BadWallet)]
    pub treasury: SystemAccount<'info>,
    #[account(constraint = program.programdata_address()? == Some(program_data.key()) @ LandError::NotAllowed)]
    pub program: Program<'info, program::SunvaleLand>,
    #[account(constraint = program_data.upgrade_authority_address == Some(admin.key()) @ LandError::NotAllowed)]
    pub program_data: Account<'info, ProgramData>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct Admin<'info> {
    #[account(mut, seeds = [b"config"], bump = config.bump, has_one = admin @ LandError::NotAllowed)]
    pub config: Account<'info, Config>,
    pub admin: Signer<'info>,
}

#[derive(Accounts)]
pub struct AcceptAdmin<'info> {
    #[account(mut, seeds = [b"config"], bump = config.bump, has_one = pending_admin @ LandError::NotAllowed)]
    pub config: Account<'info, Config>,
    /// The purse of the game cannot be its admin too; it has to be another one first.
    #[account(constraint = pending_admin.key() != config.treasury @ LandError::BadWallet)]
    pub pending_admin: Signer<'info>,
}

#[derive(Accounts)]
pub struct SetTreasury<'info> {
    #[account(mut, seeds = [b"config"], bump = config.bump, has_one = admin @ LandError::NotAllowed)]
    pub config: Account<'info, Config>,
    pub admin: Signer<'info>,
    #[account(constraint = !treasury.executable && treasury.key() != admin.key() @ LandError::BadWallet)]
    pub treasury: SystemAccount<'info>,
}

#[derive(Accounts)]
#[instruction(id: [u8; ID_LEN])]
pub struct MakePlot<'info> {
    #[account(seeds = [b"config"], bump = config.bump, has_one = admin @ LandError::NotAllowed)]
    pub config: Account<'info, Config>,
    #[account(init, payer = admin, space = 8 + Plot::INIT_SPACE, seeds = [b"plot", id.as_ref()], bump)]
    pub plot: Account<'info, Plot>,
    #[account(mut)]
    pub admin: Signer<'info>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct SetPrice<'info> {
    #[account(seeds = [b"config"], bump = config.bump, has_one = admin @ LandError::NotAllowed)]
    pub config: Account<'info, Config>,
    #[account(mut, seeds = [b"plot", plot.id.as_ref()], bump = plot.bump)]
    pub plot: Account<'info, Plot>,
    pub admin: Signer<'info>,
}

/// For buying and for renting.
#[derive(Accounts)]
pub struct Deal<'info> {
    #[account(seeds = [b"config"], bump = config.bump, constraint = !config.paused @ LandError::Paused)]
    pub config: Account<'info, Config>,
    #[account(mut, seeds = [b"plot", plot.id.as_ref()], bump = plot.bump)]
    pub plot: Account<'info, Plot>,
    /// Nobody deals with themselves: neither an owner nor the treasury.
    #[account(mut, constraint = buyer.key() != seller.key() @ LandError::Yours)]
    pub buyer: Signer<'info>,
    /// CHECK: it only receives, and it is the owner of this plot, or the treasury for a plot of the game. It is not asked
    /// to be an ordinary account: an owner who hands the wallet to some program is still paid. Only not to this one, where
    /// money would lie for ever.
    #[account(mut, constraint = seller.key() == seller_of(&plot, &config) @ LandError::WrongSeller, constraint = seller.owner != &crate::ID @ LandError::BadWallet)]
    pub seller: UncheckedAccount<'info>,
    /// CHECK: the purse of the game, which only receives. For land of the game it is the seller once more.
    #[account(mut, constraint = purse.key() == config.treasury @ LandError::WrongPurse)]
    pub purse: UncheckedAccount<'info>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct Offer<'info> {
    #[account(mut, seeds = [b"plot", plot.id.as_ref()], bump = plot.bump, has_one = owner @ LandError::NotAllowed)]
    pub plot: Account<'info, Plot>,
    pub owner: Signer<'info>,
}

#[derive(Accounts)]
pub struct Give<'info> {
    #[account(mut, seeds = [b"plot", plot.id.as_ref()], bump = plot.bump, has_one = owner @ LandError::NotAllowed)]
    pub plot: Account<'info, Plot>,
    pub owner: Signer<'info>,
    #[account(constraint = !to.executable @ LandError::BadWallet)]
    pub to: SystemAccount<'info>,
}

#[derive(Accounts)]
#[instruction(print: [u8; 32])]
pub struct Build<'info> {
    #[account(seeds = [b"config"], bump = config.bump, constraint = !config.paused @ LandError::Paused)]
    pub config: Account<'info, Config>,
    #[account(seeds = [b"plot", plot.id.as_ref()], bump = plot.bump)]
    pub plot: Account<'info, Plot>,
    /// The purse of the game would pay itself, and so get everything for nothing.
    #[account(mut, constraint = builder.key() != purse.key() @ LandError::Yours)]
    pub builder: Signer<'info>,
    /// CHECK: it only receives, it is the purse of the game, and money does not lie in it for ever.
    #[account(mut, constraint = purse.key() == config.treasury @ LandError::WrongPurse, constraint = purse.owner != &crate::ID && purse.key() != work.key() @ LandError::BadWallet)]
    pub purse: UncheckedAccount<'info>,
    /// It must not be there yet: nobody pays twice for the same.
    #[account(init, payer = builder, space = 8 + Work::INIT_SPACE, seeds = [b"work", builder.key().as_ref(), print.as_ref()], bump)]
    pub work: Account<'info, Work>,
    pub system_program: Program<'info, System>,
}
