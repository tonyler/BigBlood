#!/bin/bash
# weaken.sh: takes one rule after the other out of the contract and looks whether the tests notice. They must, each time.
# Works on a copy beside the real one (../land-weak); needs the tests built (cargo test -p trials).
cd "$(dirname "$0")" && here=$PWD && weak=$here/../land-weak && target=${CARGO_TARGET_DIR:-$here/target}
rules=(
  'lib.rs|require!(plot.is_the_games(), LandError::Owned);|'
  'lib.rs|require!(!plot.is_let(), LandError::Let);\n        let sum|let sum'
  'lib.rs|require!(sum > 0, LandError::NotOffered);|'
  'lib.rs|require!(!plot.is_let() \|\| plot.guest == guest, LandError::Let);|'
  'lib.rs|require!(plot.rent > 0, LandError::NotOffered);|'
  'lib.rs|(1..=LONGEST).contains(&days)|(0..=LONGEST).contains(&days)'
  'lib.rs|require!(until <= now + i64::from(LONGEST) * DAY, LandError::BadDays);|'
  'lib.rs|plot.rented_until.max(now)|now'
  'lib.rs|require_keys_neq!(to.key(), owner, LandError::Yours);|'
  'lib.rs|require!(to.lamports() >= Rent::get()?.minimum_balance(0), LandError::BadWallet);|'
  'lib.rs|require!(!plot.is_let(), LandError::Let);\n        plot.goes_to(to|plot.goes_to(to'
  'lib.rs|require!(sum <= most, LandError::TooDear);|'
  'lib.rs|if plot.is_the_games() { config.treasury } else { plot.owner }|config.treasury'
  'lib.rs|, constraint = !config.paused @ LandError::Paused|'
  'lib.rs|#[account(mut, constraint = buyer.key() != seller.key() @ LandError::Yours)]|#[account(mut)]'
  'lib.rs|constraint = seller.key() == seller_of(&plot, &config) @ LandError::WrongSeller, |'
  'lib.rs|, constraint = seller.owner != &crate::ID @ LandError::BadWallet|'
  'lib.rs|constraint = program_data.upgrade_authority_address == Some(admin.key()) @ LandError::NotAllowed|'
  'lib.rs|constraint = program.programdata_address()? == Some(program_data.key()) @ LandError::NotAllowed|'
  'lib.rs| && treasury.key() != config.key()|'
  'lib.rs|config.key() && treasury.key() != admin.key()|config.key()'
  'lib.rs|!treasury.executable && treasury.key() != admin.key()|!treasury.executable'
  'lib.rs|#[account(constraint = pending_admin.key() != config.treasury @ LandError::BadWallet)]|'
  'lib.rs|config.pending_admin = Pubkey::default();|'
  'lib.rs|require!(proper(&id), LandError::BadId);|'
  'lib.rs|bump = config.bump, has_one = pending_admin @ LandError::NotAllowed|bump = config.bump'
  'lib.rs|, has_one = owner @ LandError::NotAllowed|'
  'lib.rs|, has_one = admin @ LandError::NotAllowed|'
  'lib.rs|pub to: SystemAccount|pub to: UncheckedAccount'
  'lib.rs|#[account(mut, seeds = [b"plot", plot.id.as_ref()], bump = plot.bump|#[account(mut'
  'lib.rs|#[account(seeds = [b"config"], bump = config.bump, c|#[account(c'
  'lib.rs|&& self.seller.key() != self.purse.key() { fee }|{ fee }'
  'lib.rs|takes && self.seller.key()|self.seller.key()'
  'lib.rs|self.purse.owner != &crate::ID && |'
  'lib.rs|self.purse.lamports().saturating_add(fee)|self.purse.lamports()'
  'lib.rs|sum - fee)?|sum)?'
  'lib.rs|#[account(mut, constraint = purse.key() == config.treasury @ LandError::WrongPurse)]|#[account(mut)]'
  'lib.rs|#[account(mut, constraint = purse.key() == config.treasury @ LandError::WrongPurse, |#[account(mut, '
  'lib.rs|WrongPurse, constraint = purse.owner != &crate::ID @ LandError::BadWallet)|WrongPurse)'
  'lib.rs|#[account(mut, constraint = builder.key() != purse.key() @ LandError::Yours)]|#[account(mut)]'
  'lib.rs|require_keys_eq!(plot.held_by(now), builder, LandError::NotAllowed);|'
  'lib.rs|require!((LEAST..=MOST_SALE).contains(&sum), LandError::BadPrice);|'
  'lib.rs|builder.key().as_ref(), print.as_ref()|print.as_ref()'
  'state.rs|now < self.rented_until|now <= self.rented_until'
  'state.rs|FEE: u64 = 250|FEE: u64 = 0'
  'state.rs|require!(self.turn == seen, LandError::Changed);|'
  'state.rs|self.turn.checked_add(1).ok_or(LandError::Sums)?|self.turn.wrapping_add(1)'
  'state.rs|now >= self.rented_until|now > self.rented_until'
  'state.rs|require!(sale == 0 \|\| (LEAST..=MOST_SALE).contains(&sale), LandError::BadPrice);|'
  'state.rs|require!(rent == 0 \|\| (LEAST..=MOST_RENT).contains(&rent), LandError::BadPrice);|'
  'state.rs|self.sale = 0;|'
  'state.rs|        self.rent = 0;\n|'
)
# Builds the copy as it stands, and puts it through everything.
builds() { (cd "$weak" && CARGO_TARGET_DIR=$target-weak cargo-build-sbf --manifest-path program/Cargo.toml --features no-log-ix-name >"$target/weak.log" 2>&1); }
passes() { LAND_SO=$target-weak/deploy/sunvale_land.so cargo test -q -p trials --no-fail-fast >"$target/weak.log" 2>&1; }
copy() { rm -rf "$weak"; mkdir -p "$weak"; cp -r Cargo.toml Cargo.lock program trials "$weak"; }
# Untouched it has to pass, or else what follows would mean nothing.
copy; builds && passes || { echo "FAILS UNTOUCHED"; tail -20 "$target/weak.log"; exit 1; }
echo "passes untouched"
missed=0
for rule in "${rules[@]}"; do
  copy
  RULE=$rule perl -0777 -i -pe 'BEGIN { ($f, $a, $b) = split /(?<!\\)\|/, $ENV{RULE}, 3; s/\\\|/|/g, s/\\n/\n/g for $a, $b } $n += s/\Q$a\E/$b/g; END { exit !$n }' "$weak/program/src/${rule%%|*}" || { echo "NOT FOUND $rule"; missed=1; continue; }
  builds || { echo "DOES NOT BUILD $rule"; grep -m3 '^error' "$target/weak.log"; missed=1; continue; }
  if passes; then echo "NOT NOTICED $rule"; missed=1; else echo "noticed by $(grep -c '^---- ' "$target/weak.log") | $rule"; fi
done
rm -rf "$weak"; echo "${#rules[@]} rules"; exit $missed
