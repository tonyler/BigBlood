//! Who owns the special clothes of Sunvale, and how many of each there can ever be. Money is native SOL only, and it
//! never stays here: it goes from the buyer straight to the purse of the game.
//!
//! Three rules stand above all others:
//! 1. What somebody has leaves them only with their own signature. The admin cannot touch it.
//! 2. There are never more of a piece than was said. That number can go down and never up.
//! 3. Nobody pays more than they said.

use anchor_lang::prelude::*;
use anchor_lang::system_program::{transfer, Transfer};

pub mod state;
pub use state::*;

declare_id!("2nr64LAR6QDFq3WaWRoQf5ymgQLxmD5weAVynJLWKDBw");

#[program]
pub mod sunvale_style {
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

    /// Stops buying and nothing else: whoever has something keeps it and gives it away as before.
    pub fn set_paused(ctx: Context<Admin>, paused: bool) -> Result<()> {
        ctx.accounts.config.paused = paused;
        emit!(ConfigChanged::of(&ctx.accounts.config));
        Ok(())
    }

    /// A new piece. There is no way to make one twice or to delete one, so what is counted here is never counted anew.
    pub fn make_piece(ctx: Context<MakePiece>, id: [u8; ID_LEN], most: u32, price: u64, on_sale: bool) -> Result<()> {
        require!(proper(&id), StyleError::BadId);
        require!((1..=PLENTY).contains(&most), StyleError::BadNumber);
        let piece = &mut ctx.accounts.piece;
        piece.version = VERSION;
        piece.bump = ctx.bumps.piece;
        piece.id = id;
        piece.most = most;
        piece.asks(price, on_sale)
    }

    /// What the next one costs, and whether it can be had at the moment.
    pub fn set_offer(ctx: Context<ChangePiece>, price: u64, on_sale: bool) -> Result<()> {
        ctx.accounts.piece.asks(price, on_sale)
    }

    /// Fewer than was said before. Never more, and never fewer than there are.
    pub fn lower_most(ctx: Context<ChangePiece>, most: u32) -> Result<()> {
        let piece = &mut ctx.accounts.piece;
        require!(most < piece.most && most >= piece.sold && most > 0, StyleError::BadNumber);
        piece.most = most;
        piece.told();
        Ok(())
    }

    /// One for each wallet. The number of the new one is how many there are now.
    pub fn buy(ctx: Context<Buy>, pay_most: u64) -> Result<()> {
        let buyer = ctx.accounts.buyer.key();
        let piece = &mut ctx.accounts.piece;
        require!(piece.on_sale, StyleError::NotOnSale);
        require!(piece.sold < piece.most, StyleError::SoldOut);
        require!(piece.price <= pay_most, StyleError::TooDear);
        piece.sold = piece.sold.checked_add(1).ok_or(StyleError::BadNumber)?;
        let (id, price, serial, most) = (piece.id, piece.price, piece.sold, piece.most);
        ctx.accounts.owned.set_inner(Owned { version: VERSION, bump: ctx.bumps.owned, id, owner: buyer, serial });
        // The one place where money moves: from whoever signs to the purse of the game.
        transfer(CpiContext::new(ctx.accounts.system_program.key(), Transfer { from: ctx.accounts.buyer.to_account_info(), to: ctx.accounts.treasury.to_account_info() }), price)?;
        emit!(Sold { id, serial, most, owner: buyer, paid: price });
        Ok(())
    }

    /// Away for nothing and for good, with its number. The old account is closed, and the deposit in it goes back to the giver.
    pub fn give(ctx: Context<Give>) -> Result<()> {
        let to = &ctx.accounts.to;
        // An address has no check digits: a slip of the finger is another address, and nobody has its key. So it must
        // be one that is in use.
        require!(to.lamports() >= Rent::get()?.minimum_balance(0), StyleError::BadWallet);
        let (id, serial, from, to) = (ctx.accounts.owned.id, ctx.accounts.owned.serial, ctx.accounts.owner.key(), to.key());
        ctx.accounts.theirs.set_inner(Owned { version: VERSION, bump: ctx.bumps.theirs, id, owner: to, serial });
        emit!(Given { id, serial, from, to });
        Ok(())
    }
}

// Who may call what. Every `Account` is checked by Anchor to be of this program and of this kind, and each to lie at
// the address that its own name leads to.

#[derive(Accounts)]
pub struct Initialize<'info> {
    #[account(mut)]
    pub admin: Signer<'info>,
    #[account(init, payer = admin, space = 8 + Config::INIT_SPACE, seeds = [b"config"], bump)]
    pub config: Account<'info, Config>,
    /// Before this step the settings are an empty account like any other, and money in them would be lost.
    /// And the admin's own key is another one: what the admin buys for somebody has to cost something.
    #[account(constraint = !treasury.executable && treasury.key() != config.key() && treasury.key() != admin.key() @ StyleError::BadWallet)]
    pub treasury: SystemAccount<'info>,
    pub program: Program<'info, program::SunvaleStyle>,
    /// CHECK: `upgrader` only believes the one that the loader keeps for this program.
    #[account(constraint = upgrader(&program_data) == Some(admin.key()) @ StyleError::NotAllowed)]
    pub program_data: UncheckedAccount<'info>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct Admin<'info> {
    #[account(mut, seeds = [b"config"], bump = config.bump, has_one = admin @ StyleError::NotAllowed)]
    pub config: Account<'info, Config>,
    pub admin: Signer<'info>,
}

#[derive(Accounts)]
pub struct AcceptAdmin<'info> {
    #[account(mut, seeds = [b"config"], bump = config.bump, has_one = pending_admin @ StyleError::NotAllowed, constraint = config.treasury != pending_admin.key() @ StyleError::BadWallet)]
    pub config: Account<'info, Config>,
    pub pending_admin: Signer<'info>,
}

#[derive(Accounts)]
pub struct SetTreasury<'info> {
    #[account(mut, seeds = [b"config"], bump = config.bump, has_one = admin @ StyleError::NotAllowed)]
    pub config: Account<'info, Config>,
    pub admin: Signer<'info>,
    #[account(constraint = !treasury.executable && treasury.key() != admin.key() @ StyleError::BadWallet)]
    pub treasury: SystemAccount<'info>,
}

#[derive(Accounts)]
#[instruction(id: [u8; ID_LEN])]
pub struct MakePiece<'info> {
    #[account(seeds = [b"config"], bump = config.bump, has_one = admin @ StyleError::NotAllowed)]
    pub config: Account<'info, Config>,
    #[account(init, payer = admin, space = 8 + Piece::INIT_SPACE, seeds = [b"piece", id.as_ref()], bump)]
    pub piece: Account<'info, Piece>,
    #[account(mut)]
    pub admin: Signer<'info>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct ChangePiece<'info> {
    #[account(seeds = [b"config"], bump = config.bump, has_one = admin @ StyleError::NotAllowed)]
    pub config: Account<'info, Config>,
    #[account(mut, seeds = [b"piece", piece.id.as_ref()], bump = piece.bump)]
    pub piece: Account<'info, Piece>,
    pub admin: Signer<'info>,
}

#[derive(Accounts)]
pub struct Buy<'info> {
    #[account(seeds = [b"config"], bump = config.bump, has_one = treasury @ StyleError::WrongTreasury, constraint = !config.paused @ StyleError::Paused)]
    pub config: Account<'info, Config>,
    #[account(mut, seeds = [b"piece", piece.id.as_ref()], bump = piece.bump)]
    pub piece: Account<'info, Piece>,
    /// It must not be there yet: who has one already, or has just bought it, gets no second one.
    #[account(init, payer = buyer, space = 8 + Owned::INIT_SPACE, seeds = [b"owned", piece.id.as_ref(), buyer.key().as_ref()], bump)]
    pub owned: Account<'info, Owned>,
    /// The purse of the game would pay itself, and so get everything for nothing.
    #[account(mut, constraint = buyer.key() != treasury.key() @ StyleError::Yours)]
    pub buyer: Signer<'info>,
    /// CHECK: it only receives, and it is the one of the settings. Not one of this program, where money would lie for ever.
    #[account(mut, constraint = treasury.owner != &crate::ID @ StyleError::BadWallet)]
    pub treasury: UncheckedAccount<'info>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct Give<'info> {
    #[account(mut, close = owner, seeds = [b"owned", owned.id.as_ref(), owner.key().as_ref()], bump = owned.bump, has_one = owner @ StyleError::NotAllowed)]
    pub owned: Account<'info, Owned>,
    #[account(mut)]
    pub owner: Signer<'info>,
    #[account(constraint = !to.executable @ StyleError::BadWallet)]
    pub to: SystemAccount<'info>,
    /// It must not be there yet: whoever has one already keeps their own. That also covers giving it to oneself.
    #[account(init, payer = owner, space = 8 + Owned::INIT_SPACE, seeds = [b"owned", owned.id.as_ref(), to.key().as_ref()], bump)]
    pub theirs: Account<'info, Owned>,
    pub system_program: Program<'info, System>,
}
