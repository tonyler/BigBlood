#!/bin/bash
# weaken.sh [part/of]: takes one rule after the other out of the contract and looks whether the tests notice. They must, each
# time. Works on a copy beside the real one; needs the tests built (cargo test -p trials). `weaken.sh 1/4` to `4/4` at once
# are done four times as fast. Two rules are not in the list, for nothing can come of it without them: the address of Core (only
# Core is ever called) and that of a record (only this contract makes records).
part=${1:-1/1}; n=${part%/*}; of=${part#*/}
cd "$(dirname "$0")" && here=$PWD && weak=$here/../building-weak-$n && target=${CARGO_TARGET_DIR:-$here/target}
log=$target/weak-$n.log
export CORE_SO=${CORE_SO:-$target/deploy/core.so}
rules=(
  'lib.rs|require!(site.len() <= SITE && site.starts_with("https://"), BuildingError::BadTitle);|'
  'lib.rs|config.pending_admin = Pubkey::default();|'
  'lib.rs|place.check()?;|'
  'lib.rs|plan.check()?;|'
  'lib.rs|require!((LEAST..=MOST).contains(&sum), BuildingError::BadPrice);|'
  'lib.rs|require!(a.plot.id == place.plot && |require!('
  'lib.rs|place.plot && a.plot.held_by(now) == by|place.plot'
  'lib.rs|may(record, &a.asset, by, &place, Some(&a.plot), now)?;|'
  'lib.rs|record.turns(turn, now)?;\n        // Only|// Only'
  'lib.rs|require!(a.stale.is_some() == (record.edition != record.whole), BuildingError::NotOpen);|'
  'lib.rs|require!(stale.asset == record.asset && |require!('
  'lib.rs|stale.asset == record.asset && stale.edition == record.edition|stale.asset == record.asset'
  'lib.rs|pays(&a.by, &a.purse, &a.office, &a.design, &a.system_program, sum)?;|'
  'lib.rs|may(&a.record, &a.asset, by, &place, a.plot.as_ref(), now)?;|'
  'lib.rs|        a.record.turns(turn, now)?;\n        a.record.place = place;|        a.record.place = place;'
  'lib.rs|require!(plot.id == a.record.place.plot, BuildingError::NotYourLand);|'
  'lib.rs|require!(plot.owner != owner && |require!('
  'lib.rs| && !(plot.guest == owner && now < plot.rented_until)|'
  'lib.rs|guest == owner && now < plot.rented_until|guest == owner'
  'lib.rs|now < plot.rented_until), BuildingError::StandsWell|now <= plot.rented_until), BuildingError::StandsWell'
  'lib.rs|require!(a.record.edition == a.design.edition && a.record.whole != a.design.edition, BuildingError::NotOpen);|'
  'lib.rs|require!(a.record.edition == a.design.edition && a.record.whole != a.design.edition,|require!(a.record.edition == a.design.edition,'
  'lib.rs|require!(to <= whole, BuildingError::BadDesign);|'
  'lib.rs|require!(record.edition == a.design.edition && record.whole != a.design.edition, BuildingError::NotOpen);|'
  'lib.rs|data.len() == HEAD + record.plan.length as usize && |'
  'lib.rs| && solana_sha256_hasher::hash(&data[HEAD..]).to_bytes() == record.plan.print|'
  'lib.rs|require!(a.old.is_some() == (record.whole != 0), BuildingError::NotOpen);|'
  'lib.rs|require!(old.asset == record.asset && old.edition == record.whole, BuildingError::NotOpen);|'
  'lib.rs|require!(old.asset == record.asset && |require!('
  'lib.rs|require_keys_eq!(owner_of(&a.asset)?, owner, BuildingError::NotAllowed);|'
  'lib.rs|*e == owner \|\| |'
  'lib.rs|*e == Pubkey::default() \|\| |'
  'lib.rs| \|\| editors[..i].contains(e)|'
  'lib.rs|editors.len() <= EDITORS && |'
  'lib.rs|a.record.turns(turn, now()?)?;\n        a.record.editors_of|a.record.editors_of'
  'lib.rs|a.record.editors_of = owner;|'
  'lib.rs|a.record.turns(turn, now()?)?;\n        let (payer|let (payer'
  'lib.rs|require!(is_burned(&a.asset), BuildingError::NotAllowed);|'
  'lib.rs|require_keys_eq!(maker.key(), a.record.maker, BuildingError::WrongBack);|'
  'lib.rs|if maker.executable { a.by.to_account_info() } else { maker.to_account_info() }|maker.to_account_info()'
  'lib.rs|require!(record.edited_by(by, owner), BuildingError::NotAllowed);|'
  'lib.rs|require!(by == owner \|\| !record.is_packed() && place.plot == record.place.plot, BuildingError::NotAllowed);|'
  'lib.rs|!record.is_packed() && place.plot|place.plot'
  'lib.rs|plot.id == place.plot && plot.held_by(now) == owner|plot.held_by(now) == owner'
  'lib.rs|plot.id == place.plot && plot.held_by(now) == owner|plot.id == place.plot'
  'lib.rs|None => require!(place.plot == PACKED, BuildingError::NotYourLand)|None => ()'
  'lib.rs|(office.to_account_info(), design.plan.carriage()), |'
  'lib.rs|require_keys_eq!(back.key(), design.payer, BuildingError::WrongBack);|'
  'lib.rs|if back.executable { by.to_account_info() } else { back.to_account_info() }|back.to_account_info()'
  'lib.rs|require!(design.is_some() == (edition != 0), BuildingError::NotOpen);|'
  'lib.rs|require!(design.asset == r.asset && design.edition == edition, BuildingError::NotOpen);|'
  'lib.rs|design.asset == r.asset && design.edition|design.edition'
  'lib.rs|#[account(constraint = program.programdata_address()? == Some(program_data.key()) @ BuildingError::NotAllowed)]|'
  'lib.rs|#[account(constraint = program_data.upgrade_authority_address == Some(admin.key()) @ BuildingError::NotAllowed)]|'
  'lib.rs|, has_one = admin @ BuildingError::NotAllowed|'
  'lib.rs|, has_one = pending_admin @ BuildingError::NotAllowed|'
  'lib.rs|pending_admin.key() != config.treasury && |'
  'lib.rs|office.key() != treasury.key() @|true @'
  'lib.rs|, has_one = office @ BuildingError::NotAllowed|'
  'lib.rs|, constraint = !config.paused @ BuildingError::Paused|'
  'lib.rs|by.key() != purse.key() && by.key() != office.key()|by.key() != office.key()'
  'lib.rs|by.key() != purse.key() && by.key() != office.key()|by.key() != purse.key()'
  'lib.rs|, constraint = purse.key() == config.treasury @ BuildingError::WrongPurse|'
  'lib.rs|, address = record.asset @ BuildingError::WrongAsset|'
  'lib.rs|#[account(address = record.asset @ BuildingError::WrongAsset)]|'
  'lib.rs|#[account(mut, seeds = [b"collection"], bump)]\n    pub collection: UncheckedAccount<'"'"'info>,\n    /// CHECK: looked|#[account(mut)]\n    pub collection: UncheckedAccount<'"'"'info>,\n    /// CHECK: looked'
  'lib.rs|seeds = [b"record", design.asset.as_ref()], bump = record.bump|constraint = true'
  'state.rs|require!(self.turn == seen, BuildingError::Changed);|'
  'state.rs|self.turn.checked_add(1).ok_or(BuildingError::Sums)?|self.turn'
  'state.rs|self.editors_of == owner && |'
  'state.rs|(1..=LONGEST)|(0..=LONGEST)'
  'state.rs|(1..=LONGEST)|(1..)'
  'state.rs|(1..=SIDE).contains(&w) && |'
  'state.rs|(1..=HIGH).contains(&h) && |'
  'state.rs| && (1..=SIDE).contains(&d)|'
  'state.rs|self.at.iter().all(\|v\| (-FAR..=FAR).contains(v)) && |'
  'state.rs| && self.turn < 4|'
  'state.rs| && !self.title.chars().any(char::is_control)|'
  'state.rs|(1..=SIGNS)|(0..=SIGNS)'
  'state.rs|(1..=SIGNS)|(1..)'
  'token.rs|require_keys_eq!(*asset.owner, CORE, crate::BuildingError::WrongAsset);|'
  'token.rs|data.len() > 33 && data[0] == ASSET|data.len() > 33'
)
# A word as second: only the rules with it.
[ -z "$2" ] || { some=(); for r in "${rules[@]}"; do [[ $r =~ $2 ]] && some+=("$r"); done; rules=("${some[@]}"); }
builds() { (cd "$weak" && CARGO_TARGET_DIR=$target-weak-$n cargo-build-sbf --manifest-path program/Cargo.toml --features no-log-ix-name >"$log" 2>&1); }
passes() { BUILDING_SO=$target-weak-$n/deploy/sunvale_building.so cargo test -q -p trials --no-fail-fast >"$log" 2>&1; }
copy() { rm -rf "$weak"; mkdir -p "$weak"; cp -r Cargo.toml Cargo.lock program trials "$weak"; }
# Untouched it has to pass, or else what follows would mean nothing.
copy; builds && passes || { echo "FAILS UNTOUCHED"; tail -20 "$log"; exit 1; }
echo "passes untouched"
missed=0 done=0
for ((i = n - 1; i < ${#rules[@]}; i += of)); do
  rule=${rules[i]}; done=$((done + 1))
  copy
  RULE=$rule perl -0777 -i -pe 'BEGIN { ($f, $a, $b) = split /(?<!\\)\|/, $ENV{RULE}, 3; s/\\\|/|/g, s/\\n/\n/g for $a, $b } $n += s/\Q$a\E/$b/g; END { exit !$n }' "$weak/program/src/${rule%%|*}" || { echo "NOT FOUND $rule"; missed=1; continue; }
  builds || { echo "DOES NOT BUILD $rule"; grep -m3 '^error' "$log"; missed=1; continue; }
  if passes; then echo "NOT NOTICED $rule"; missed=1; else echo "noticed by $(grep -c '^---- ' "$log") | $rule"; fi
done
rm -rf "$weak"; echo "$done of ${#rules[@]} rules"; exit $missed
