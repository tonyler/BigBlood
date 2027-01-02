//! What is built in Sunvale. Every building is a token of its own (Metaplex Core), so that it lies in its owner's wallet like
//! any other and can be given away or sold. Beside each token this contract keeps its record: where the building stands, how
//! large it is, who may change it, and its whole design, byte for byte.
//!
//! Four rules stand above all others:
//! 1. A building is its owner's. Neither the admin nor the office can move, change, freeze or burn it, and nobody is asked
//!    when its owner gives it away.
//! 2. It is changed by its owner or by a wallet on the owner's list, never without their signature, and it stands on land
//!    that its owner holds at that moment. With a new owner the list is void.
//! 3. The office of the game signs too: it has looked whether the building fits, and what it costs. On its own it can only
//!    bring the bytes of a design that somebody has signed for.
//! 4. Money never stays here. The price goes to the purse of the game; the deposit for room on the chain comes back to whoever
//!    paid it when a design is replaced or a building is scrapped.

use anchor_lang::prelude::*;
use anchor_lang::system_program::{transfer, Transfer};
use sunvale_land::Plot;

pub mod token;
pub mod state;
use crate::token::{is_burned, owner_of, Cast, CORE, PACKED};
pub use state::*;

declare_id!("BaZUtHWkUzc7JQFb7hVzAiNhttr5X5J9sgc19YAAHu7e");

#[program]
pub mod sunvale_building {
    use super::*;

    /// Once, by whoever may replace this program. The collection of all buildings is made with it.
    pub fn initialize(ctx: Context<Initialize>, site: String) -> Result<()> {
        require!(site.len() <= SITE && site.starts_with("https://"), BuildingError::BadTitle);
        let a = ctx.accounts;
        a.config.set_inner(Config { version: VERSION, bump: ctx.bumps.config, paused: false, admin: a.admin.key(), pending_admin: Pubkey::default(), treasury: a.treasury.key(), office: a.office.key(), site });
        let (payer, system, core) = (a.admin.to_account_info(), a.system_program.to_account_info(), a.core.to_account_info());
        let cast = Cast { asset: &a.collection, collection: &a.collection, payer: &payer, config: &a.config.to_account_info(), system: &system, core: &core };
        cast.collects("Sunvale Buildings", &format!("{}collection.json", a.config.site), &[&[b"collection", &[ctx.bumps.collection]]])?;
        emit!(ConfigChanged::of(&a.config));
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

    /// Who is paid, and the key of the game's server.
    pub fn set_keys(ctx: Context<SetKeys>) -> Result<()> {
        let a = ctx.accounts;
        a.config.treasury = a.treasury.key();
        a.config.office = a.office.key();
        emit!(ConfigChanged::of(&a.config));
        Ok(())
    }

    /// Stops what is paid for and nothing else: a building can still be moved, packed away, given away and scrapped.
    pub fn set_paused(ctx: Context<Admin>, paused: bool) -> Result<()> {
        ctx.accounts.config.paused = paused;
        emit!(ConfigChanged::of(&ctx.accounts.config));
        Ok(())
    }

    /// Where the cards of the buildings can be read. A building shows it from its next change on.
    pub fn set_site(ctx: Context<Admin>, site: String) -> Result<()> {
        require!(site.len() <= SITE && site.starts_with("https://"), BuildingError::BadTitle);
        ctx.accounts.config.site = site;
        Ok(())
    }

    /// Something new, on land that whoever signs holds at this moment. `id` is any number nobody has used yet.
    pub fn build(ctx: Context<Build>, id: [u8; 16], place: Place, plan: Plan, sum: u64) -> Result<()> {
        place.check()?;
        plan.check()?;
        require!((LEAST..=MOST).contains(&sum), BuildingError::BadPrice);
        let (now, a) = (now()?, ctx.accounts);
        let by = a.by.key();
        require!(a.plot.id == place.plot && a.plot.held_by(now) == by, BuildingError::NotYourLand);
        let asset = a.asset.key();
        a.record.set_inner(Record { version: VERSION, bump: ctx.bumps.record, asset, maker: by, made: now, changed: now, turn: 1, edition: 1, whole: 0, paid: sum, plan, place, editors_of: by, editors: vec![] });
        a.design.set_inner(Design { version: VERSION, bump: ctx.bumps.design, asset, edition: 1, payer: by, plan });
        pays(&a.by, &a.purse, &a.office, &a.design, &a.system_program, sum)?;
        let (payer, system, core, config) = (a.by.to_account_info(), a.system_program.to_account_info(), a.core.to_account_info(), a.config.to_account_info());
        let cast = Cast { asset: &a.asset, collection: &a.collection, payer: &payer, config: &config, system: &system, core: &core };
        cast.makes(&a.record, &a.config.card(asset), &[&[b"config", &[a.config.bump]], &[b"building", &id, &[ctx.bumps.asset]]])?;
        told(&a.record, Why::Built, by, sum);
        Ok(())
    }

    /// A new design for what is there, and a new place if one likes. One that was never finished makes way for it.
    pub fn rebuild(ctx: Context<Rebuild>, turn: u64, place: Place, plan: Plan, sum: u64) -> Result<()> {
        place.check()?;
        plan.check()?;
        require!((LEAST..=MOST).contains(&sum), BuildingError::BadPrice);
        let (now, a) = (now()?, ctx.accounts);
        let by = a.by.key();
        let record = &mut a.record;
        may(record, &a.asset, by, &place, Some(&a.plot), now)?;
        record.turns(turn, now)?;
        // Only the newest can be unfinished.
        require!(a.stale.is_some() == (record.edition != record.whole), BuildingError::NotOpen);
        if let Some(stale) = &a.stale {
            require!(stale.asset == record.asset && stale.edition == record.edition, BuildingError::NotOpen);
        }
        record.edition = record.edition.checked_add(1).ok_or(BuildingError::Sums)?;
        record.paid = record.paid.checked_add(sum).ok_or(BuildingError::Sums)?;
        record.plan = plan;
        record.place = place;
        a.design.set_inner(Design { version: VERSION, bump: ctx.bumps.design, asset: record.asset, edition: record.edition, payer: by, plan });
        pays(&a.by, &a.purse, &a.office, &a.design, &a.system_program, sum)?;
        shows(&a.config, &a.record, &a.asset, &a.collection, &a.by, &a.system_program, &a.core)?;
        // Last of all: while other programs are called, what came out of an account they do not see would count as missing.
        if let Some(stale) = &a.stale { returns(stale, a.stale_back.as_ref(), &a.by)?; }
        told(&a.record, Why::Rebuilt, by, sum);
        Ok(())
    }

    /// Another place or another title for the same design, or packed away: with no plot at all. It costs nothing.
    pub fn alter(ctx: Context<Alter>, turn: u64, place: Place) -> Result<()> {
        place.check()?;
        let (now, a) = (now()?, ctx.accounts);
        let by = a.by.key();
        may(&a.record, &a.asset, by, &place, a.plot.as_ref(), now)?;
        a.record.turns(turn, now)?;
        a.record.place = place;
        shows(&a.config, &a.record, &a.asset, &a.collection, &a.by, &a.system_program, &a.core)?;
        told(&a.record, Why::Altered, by, 0);
        Ok(())
    }

    /// Anybody may pack away what stands on land its owner neither owns nor rents any more.
    pub fn pack(ctx: Context<Pack>) -> Result<()> {
        let (now, a) = (now()?, ctx.accounts);
        let (owner, plot) = (owner_of(&a.asset)?, &a.plot);
        require!(plot.id == a.record.place.plot, BuildingError::NotYourLand);
        require!(plot.owner != owner && !(plot.guest == owner && now < plot.rented_until), BuildingError::StandsWell);
        let turn = a.record.turn;
        a.record.turns(turn, now)?;
        a.record.place.plot = PACKED;
        shows(&a.config, &a.record, &a.asset, &a.collection, &a.by, &a.system_program, &a.core)?;
        told(&a.record, Why::Packed, a.by.key(), 0);
        Ok(())
    }

    /// The office brings a part of a design. In what order does not matter, as long as the account grows step by step.
    pub fn write(ctx: Context<Write>, offset: u32, bytes: Vec<u8>) -> Result<()> {
        let a = ctx.accounts;
        require!(a.record.edition == a.design.edition && a.record.whole != a.design.edition, BuildingError::NotOpen);
        let (from, whole) = (HEAD + offset as usize, HEAD + a.design.plan.length as usize);
        let to = from.checked_add(bytes.len()).ok_or(BuildingError::Sums)?;
        require!(to <= whole, BuildingError::BadDesign);
        let info = a.design.to_account_info();
        if info.data_len() < to { info.resize(to)?; }
        info.try_borrow_mut_data()?[from..to].copy_from_slice(&bytes);
        Ok(())
    }

    /// The design is complete and is what was signed for: from now on it is the one, and the one before makes way.
    /// Nobody has to be trusted with that, so anybody may do it.
    pub fn seal(ctx: Context<Seal>) -> Result<()> {
        let a = ctx.accounts;
        let record = &mut a.record;
        require!(record.edition == a.design.edition && record.whole != a.design.edition, BuildingError::NotOpen);
        let info = a.design.to_account_info();
        {
            let data = info.try_borrow_data()?;
            require!(data.len() == HEAD + record.plan.length as usize && solana_sha256_hasher::hash(&data[HEAD..]).to_bytes() == record.plan.print, BuildingError::WrongPrint);
        }
        require!(a.old.is_some() == (record.whole != 0), BuildingError::NotOpen);
        if let Some(old) = &a.old {
            require!(old.asset == record.asset && old.edition == record.whole, BuildingError::NotOpen);
            returns(old, a.old_back.as_ref(), &a.by)?;
        }
        record.whole = record.edition;
        let turn = record.turn;
        record.turns(turn, now()?)?;
        told(record, Why::Whole, a.by.key(), 0);
        Ok(())
    }

    /// Who else may change it, besides its owner: all of them at once, an empty list for nobody.
    pub fn set_editors(ctx: Context<SetEditors>, turn: u64, editors: Vec<Pubkey>) -> Result<()> {
        let a = ctx.accounts;
        let owner = a.owner.key();
        require_keys_eq!(owner_of(&a.asset)?, owner, BuildingError::NotAllowed);
        let twice = |(i, e): (usize, &Pubkey)| *e == owner || *e == Pubkey::default() || editors[..i].contains(e);
        require!(editors.len() <= EDITORS && !editors.iter().enumerate().any(twice), BuildingError::BadEditors);
        a.record.turns(turn, now()?)?;
        a.record.editors_of = owner;
        a.record.editors = editors;
        told(&a.record, Why::Editors, owner, 0);
        Ok(())
    }

    /// Gone for good, with its token. The deposits come back.
    pub fn scrap(ctx: Context<Scrap>, turn: u64) -> Result<()> {
        let a = ctx.accounts;
        require_keys_eq!(owner_of(&a.asset)?, a.by.key(), BuildingError::NotAllowed);
        a.record.turns(turn, now()?)?;
        let (payer, system, core) = (a.by.to_account_info(), a.system_program.to_account_info(), a.core.to_account_info());
        Cast { asset: &a.asset, collection: &a.collection, payer: &payer, config: &payer, system: &system, core: &core }.burns()?;
        a.clears(payer)
    }

    /// An owner can burn the token without asking here. What is left of the building then, anybody may clear away.
    pub fn sweep(ctx: Context<Scrap>) -> Result<()> {
        let a = ctx.accounts;
        require!(is_burned(&a.asset), BuildingError::NotAllowed);
        let maker = a.maker.as_ref().ok_or(BuildingError::WrongBack)?;
        require_keys_eq!(maker.key(), a.record.maker, BuildingError::WrongBack);
        let to = if maker.executable { a.by.to_account_info() } else { maker.to_account_info() };
        a.clears(to)
    }
}

fn now() -> Result<i64> {
    Ok(Clock::get()?.unix_timestamp)
}

fn told(r: &Record, why: Why, by: Pubkey, paid: u64) {
    emit!(Deed { asset: r.asset, turn: r.turn, why, by, paid, edition: r.edition, print: r.plan.print });
}

impl Config {
    fn card(&self, asset: Pubkey) -> String {
        format!("{}{}.json", self.site, asset)
    }
}

/// May `by` have it stand like that? The owner has to hold the land, whoever signs; an editor only changes what stands
/// there and takes it nowhere else.
fn may(record: &Record, asset: &AccountInfo, by: Pubkey, place: &Place, plot: Option<&Box<Account<Plot>>>, now: i64) -> Result<()> {
    let owner = owner_of(asset)?;
    require!(record.edited_by(by, owner), BuildingError::NotAllowed);
    require!(by == owner || !record.is_packed() && place.plot == record.place.plot, BuildingError::NotAllowed);
    match plot {
        Some(plot) => require!(plot.id == place.plot && plot.held_by(now) == owner, BuildingError::NotYourLand),
        None => require!(place.plot == PACKED, BuildingError::NotYourLand),
    }
    Ok(())
}

/// The price to the purse, the expenses to the office, and the deposit for the whole design into its account.
fn pays<'info>(by: &Signer<'info>, purse: &UncheckedAccount<'info>, office: &Signer<'info>, design: &Account<'info, Design>, system: &Program<'info, System>, sum: u64) -> Result<()> {
    let whole = Rent::get()?.minimum_balance(HEAD + design.plan.length as usize);
    let room = design.to_account_info();
    let missing = whole.saturating_sub(room.lamports());
    for (to, n) in [(purse.to_account_info(), sum), (office.to_account_info(), design.plan.carriage()), (room, missing)] {
        transfer(CpiContext::new(system.key(), Transfer { from: by.to_account_info(), to }), n)?;
    }
    Ok(())
}

/// Closes a design; its deposit goes back to whoever paid it. An account that has become a program cannot be paid, and must
/// not be in the way: then whoever signs gets it.
fn returns<'info>(design: &Account<'info, Design>, back: Option<&UncheckedAccount<'info>>, by: &Signer<'info>) -> Result<()> {
    let back = back.ok_or(BuildingError::WrongBack)?;
    require_keys_eq!(back.key(), design.payer, BuildingError::WrongBack);
    design.close(if back.executable { by.to_account_info() } else { back.to_account_info() })
}

fn shows<'info>(config: &Account<'info, Config>, record: &Record, asset: &AccountInfo<'info>, collection: &AccountInfo<'info>, by: &Signer<'info>, system: &Program<'info, System>, core: &AccountInfo<'info>) -> Result<()> {
    let (payer, system, signs) = (by.to_account_info(), system.to_account_info(), config.to_account_info());
    Cast { asset, collection, payer: &payer, config: &signs, system: &system, core }.shows(record, &config.card(record.asset), &[&[b"config", &[config.bump]]])
}

impl<'info> Scrap<'info> {
    /// Every design that is there has to come along, or its deposit would lie there for ever.
    fn clears(&self, to: AccountInfo<'info>) -> Result<()> {
        let r = &self.record;
        for (design, back, edition) in [(&self.whole, &self.whole_back, r.whole), (&self.open, &self.open_back, if r.edition == r.whole { 0 } else { r.edition })] {
            require!(design.is_some() == (edition != 0), BuildingError::NotOpen);
            if let Some(design) = design {
                require!(design.asset == r.asset && design.edition == edition, BuildingError::NotOpen);
                returns(design, back.as_ref(), &self.by)?;
            }
        }
        told(r, Why::Scrapped, self.by.key(), 0);
        r.close(to)
    }
}

// Who may call what. Every `Account` is checked by Anchor to be of its program and of its kind; records and designs are the
// ones their own words lead to, and a plot is one that the contract of the land has made.

#[derive(Accounts)]
pub struct Initialize<'info> {
    #[account(mut)]
    pub admin: Signer<'info>,
    #[account(init, payer = admin, space = 8 + Config::INIT_SPACE, seeds = [b"config"], bump)]
    pub config: Box<Account<'info, Config>>,
    /// CHECK: made here, by Core.
    #[account(mut, seeds = [b"collection"], bump)]
    pub collection: UncheckedAccount<'info>,
    #[account(constraint = !treasury.executable && treasury.key() != config.key() && treasury.key() != admin.key() @ BuildingError::BadWallet)]
    pub treasury: SystemAccount<'info>,
    #[account(constraint = !office.executable && office.key() != config.key() && office.key() != treasury.key() @ BuildingError::BadWallet)]
    pub office: SystemAccount<'info>,
    #[account(constraint = program.programdata_address()? == Some(program_data.key()) @ BuildingError::NotAllowed)]
    pub program: Program<'info, program::SunvaleBuilding>,
    #[account(constraint = program_data.upgrade_authority_address == Some(admin.key()) @ BuildingError::NotAllowed)]
    pub program_data: Box<Account<'info, ProgramData>>,
    pub system_program: Program<'info, System>,
    /// CHECK: only this one.
    #[account(address = CORE)]
    pub core: UncheckedAccount<'info>,
}

#[derive(Accounts)]
pub struct Admin<'info> {
    #[account(mut, seeds = [b"config"], bump = config.bump, has_one = admin @ BuildingError::NotAllowed)]
    pub config: Account<'info, Config>,
    pub admin: Signer<'info>,
}

#[derive(Accounts)]
pub struct AcceptAdmin<'info> {
    #[account(mut, seeds = [b"config"], bump = config.bump, has_one = pending_admin @ BuildingError::NotAllowed)]
    pub config: Account<'info, Config>,
    #[account(constraint = pending_admin.key() != config.treasury && pending_admin.key() != Pubkey::default() @ BuildingError::BadWallet)]
    pub pending_admin: Signer<'info>,
}

#[derive(Accounts)]
pub struct SetKeys<'info> {
    #[account(mut, seeds = [b"config"], bump = config.bump, has_one = admin @ BuildingError::NotAllowed)]
    pub config: Account<'info, Config>,
    pub admin: Signer<'info>,
    #[account(constraint = !treasury.executable && treasury.key() != admin.key() @ BuildingError::BadWallet)]
    pub treasury: SystemAccount<'info>,
    #[account(constraint = !office.executable && office.key() != treasury.key() @ BuildingError::BadWallet)]
    pub office: SystemAccount<'info>,
}

#[derive(Accounts)]
#[instruction(id: [u8; 16])]
pub struct Build<'info> {
    #[account(seeds = [b"config"], bump = config.bump, has_one = office @ BuildingError::NotAllowed, constraint = !config.paused @ BuildingError::Paused)]
    pub config: Box<Account<'info, Config>>,
    pub plot: Box<Account<'info, Plot>>,
    /// CHECK: the address says what it is.
    #[account(mut, seeds = [b"collection"], bump)]
    pub collection: UncheckedAccount<'info>,
    /// CHECK: made here, by Core, which refuses one that is there already.
    #[account(mut, seeds = [b"building", id.as_ref()], bump)]
    pub asset: UncheckedAccount<'info>,
    #[account(init, payer = by, space = 8 + Record::INIT_SPACE, seeds = [b"record", asset.key().as_ref()], bump)]
    pub record: Box<Account<'info, Record>>,
    #[account(init, payer = by, space = HEAD, seeds = [b"design", asset.key().as_ref(), 1u32.to_le_bytes().as_ref()], bump)]
    pub design: Box<Account<'info, Design>>,
    /// The purse and the office would pay themselves, and so get everything for nothing.
    #[account(mut, constraint = by.key() != purse.key() && by.key() != office.key() @ BuildingError::BadWallet)]
    pub by: Signer<'info>,
    #[account(mut)]
    pub office: Signer<'info>,
    /// CHECK: it only receives, and it is the purse of the game.
    #[account(mut, constraint = purse.key() == config.treasury @ BuildingError::WrongPurse)]
    pub purse: UncheckedAccount<'info>,
    pub system_program: Program<'info, System>,
    /// CHECK: only this one.
    #[account(address = CORE)]
    pub core: UncheckedAccount<'info>,
}

#[derive(Accounts)]
pub struct Rebuild<'info> {
    #[account(seeds = [b"config"], bump = config.bump, has_one = office @ BuildingError::NotAllowed, constraint = !config.paused @ BuildingError::Paused)]
    pub config: Box<Account<'info, Config>>,
    pub plot: Box<Account<'info, Plot>>,
    /// CHECK: the address says what it is.
    #[account(mut, seeds = [b"collection"], bump)]
    pub collection: UncheckedAccount<'info>,
    /// CHECK: looked at in `may`.
    #[account(mut, address = record.asset @ BuildingError::WrongAsset)]
    pub asset: UncheckedAccount<'info>,
    #[account(mut, seeds = [b"record", record.asset.as_ref()], bump = record.bump)]
    pub record: Box<Account<'info, Record>>,
    #[account(init, payer = by, space = HEAD, seeds = [b"design", record.asset.as_ref(), (record.edition + 1).to_le_bytes().as_ref()], bump)]
    pub design: Box<Account<'info, Design>>,
    #[account(mut)]
    pub stale: Option<Box<Account<'info, Design>>>,
    /// CHECK: whoever paid for the stale design; compared in `returns`.
    #[account(mut)]
    pub stale_back: Option<UncheckedAccount<'info>>,
    #[account(mut, constraint = by.key() != purse.key() && by.key() != office.key() @ BuildingError::BadWallet)]
    pub by: Signer<'info>,
    #[account(mut)]
    pub office: Signer<'info>,
    /// CHECK: it only receives, and it is the purse of the game.
    #[account(mut, constraint = purse.key() == config.treasury @ BuildingError::WrongPurse)]
    pub purse: UncheckedAccount<'info>,
    pub system_program: Program<'info, System>,
    /// CHECK: only this one.
    #[account(address = CORE)]
    pub core: UncheckedAccount<'info>,
}

#[derive(Accounts)]
pub struct Alter<'info> {
    #[account(seeds = [b"config"], bump = config.bump, has_one = office @ BuildingError::NotAllowed)]
    pub config: Box<Account<'info, Config>>,
    /// Not there: to be packed away.
    pub plot: Option<Box<Account<'info, Plot>>>,
    /// CHECK: the address says what it is.
    #[account(mut, seeds = [b"collection"], bump)]
    pub collection: UncheckedAccount<'info>,
    /// CHECK: looked at in `may`.
    #[account(mut, address = record.asset @ BuildingError::WrongAsset)]
    pub asset: UncheckedAccount<'info>,
    #[account(mut, seeds = [b"record", record.asset.as_ref()], bump = record.bump)]
    pub record: Box<Account<'info, Record>>,
    #[account(mut)]
    pub by: Signer<'info>,
    pub office: Signer<'info>,
    pub system_program: Program<'info, System>,
    /// CHECK: only this one.
    #[account(address = CORE)]
    pub core: UncheckedAccount<'info>,
}

#[derive(Accounts)]
pub struct Pack<'info> {
    #[account(seeds = [b"config"], bump = config.bump)]
    pub config: Box<Account<'info, Config>>,
    pub plot: Box<Account<'info, Plot>>,
    /// CHECK: the address says what it is.
    #[account(mut, seeds = [b"collection"], bump)]
    pub collection: UncheckedAccount<'info>,
    /// CHECK: looked at in `owner_of`.
    #[account(mut, address = record.asset @ BuildingError::WrongAsset)]
    pub asset: UncheckedAccount<'info>,
    #[account(mut, seeds = [b"record", record.asset.as_ref()], bump = record.bump)]
    pub record: Box<Account<'info, Record>>,
    #[account(mut)]
    pub by: Signer<'info>,
    pub system_program: Program<'info, System>,
    /// CHECK: only this one.
    #[account(address = CORE)]
    pub core: UncheckedAccount<'info>,
}

#[derive(Accounts)]
pub struct Write<'info> {
    #[account(seeds = [b"config"], bump = config.bump, has_one = office @ BuildingError::NotAllowed)]
    pub config: Box<Account<'info, Config>>,
    #[account(seeds = [b"record", design.asset.as_ref()], bump = record.bump)]
    pub record: Box<Account<'info, Record>>,
    #[account(mut, seeds = [b"design", design.asset.as_ref(), design.edition.to_le_bytes().as_ref()], bump = design.bump)]
    pub design: Box<Account<'info, Design>>,
    pub office: Signer<'info>,
}

#[derive(Accounts)]
pub struct Seal<'info> {
    #[account(mut, seeds = [b"record", design.asset.as_ref()], bump = record.bump)]
    pub record: Box<Account<'info, Record>>,
    #[account(seeds = [b"design", design.asset.as_ref(), design.edition.to_le_bytes().as_ref()], bump = design.bump)]
    pub design: Box<Account<'info, Design>>,
    #[account(mut)]
    pub old: Option<Box<Account<'info, Design>>>,
    /// CHECK: whoever paid for the old design; compared in `returns`.
    #[account(mut)]
    pub old_back: Option<UncheckedAccount<'info>>,
    #[account(mut)]
    pub by: Signer<'info>,
}

#[derive(Accounts)]
pub struct SetEditors<'info> {
    /// CHECK: looked at in `owner_of`.
    #[account(address = record.asset @ BuildingError::WrongAsset)]
    pub asset: UncheckedAccount<'info>,
    #[account(mut, seeds = [b"record", record.asset.as_ref()], bump = record.bump)]
    pub record: Box<Account<'info, Record>>,
    pub owner: Signer<'info>,
}

/// For scrapping and for sweeping.
#[derive(Accounts)]
pub struct Scrap<'info> {
    /// CHECK: the address says what it is.
    #[account(mut, seeds = [b"collection"], bump)]
    pub collection: UncheckedAccount<'info>,
    /// CHECK: looked at in `owner_of` or `is_burned`.
    #[account(mut, address = record.asset @ BuildingError::WrongAsset)]
    pub asset: UncheckedAccount<'info>,
    #[account(mut, seeds = [b"record", record.asset.as_ref()], bump = record.bump)]
    pub record: Box<Account<'info, Record>>,
    #[account(mut)]
    pub whole: Option<Box<Account<'info, Design>>>,
    /// CHECK: compared in `returns`.
    #[account(mut)]
    pub whole_back: Option<UncheckedAccount<'info>>,
    #[account(mut)]
    pub open: Option<Box<Account<'info, Design>>>,
    /// CHECK: compared in `returns`.
    #[account(mut)]
    pub open_back: Option<UncheckedAccount<'info>>,
    #[account(mut)]
    pub by: Signer<'info>,
    /// CHECK: only for sweeping: who built it first.
    #[account(mut)]
    pub maker: Option<UncheckedAccount<'info>>,
    pub system_program: Program<'info, System>,
    /// CHECK: only this one.
    #[account(address = CORE)]
    pub core: UncheckedAccount<'info>,
}
