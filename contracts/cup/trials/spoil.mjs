// Do the trials notice when a rule is missing? This takes one rule after another out of a copy of the program, builds it and runs the trials
// against it. Every line it prints should say "caught"; what "survived" is a rule without a trial, or a change that changes nothing.
//   cargo-build-sbf --manifest-path program/Cargo.toml && cargo test --locked -p trials --no-run
//   node trials/spoil.mjs <folder for the copies> [part] [of]       part 0 of 4, 1 of 4 ...: several at once
//   node trials/spoil.mjs --list                                    only says what it would do
// It builds nearly 200 times, which takes an hour or two. The sources here are only read.
import { spawnSync } from 'node:child_process'
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'

const CUP = resolve(import.meta.dirname, '..'), FILES = ['lib.rs', 'state.rs'], TRIALS = ['rules', 'who', 'hostile', 'evenings'], NO = ', CupError::\\w+\\);'
const src = f => readFileSync(join(CUP, 'program/src', f), 'utf8')

// Each: in which file and line, what is done, and how the line reads then.
export function ways() {
  const all = []
  for (const f of FILES) {
    const lines = src(f).split('\n'), end = f === 'state.rs' ? lines.findIndex(l => l.startsWith('// Everything that changes is told')) : lines.length
    lines.slice(0, end).forEach((l, i) => {
      const code = l.trim(); if (code.startsWith('//')) return
      const put = (what, now) => { if (now !== l) all.push({ f, i, what, now }) }
      if (/^require/.test(code)) {
        put('no check', '')
        // Each half of a condition alone.
        const m = code.match(RegExp(`^(require!\\()(.*)(${NO})$`))
        if (m) for (const op of [' && ', ' || ']) { const p = m[2].split(op); if (p.length > 1) p.forEach((_, k) => put('without: ' + p[k], m[1] + p.filter((_, j) => j !== k).join(op) + m[3])) }
      }
      // The second before, and the second after.
      if (!/^pub (fn|struct)|^fn|#\[|=>/.test(code)) for (const [a, b] of [[' >= ', ' > '], [' <= ', ' < '], [' < ', ' <= '], [' > ', ' >= ']]) for (let at = -1; (at = l.indexOf(a, at + 1)) >= 0;) put(`${a}to${b}@${at}`, l.slice(0, at) + b + l.slice(at + a.length))
      if (/has_one/.test(l)) put('no has_one', l.replace(/, has_one = \w+ @ CupError::NotAllowed/, ''))
      if (/close = host/.test(l)) put('no close', l.replace('close = host, ', ''))
      if (/constraint =/.test(l)) put('no constraint', l.replace(/, constraint = .* @ CupError::\w+\)/, ')').replace(/#\[account\(constraint = .* @ CupError::\w+\)\]/, ''))
      if (/SystemAccount/.test(l)) put('any account', l.replace('SystemAccount', 'UncheckedAccount'))
      if (f === 'lib.rs' && /pub \w+: Signer/.test(l)) put('no signature', l.replace('Signer', 'UncheckedAccount'))
      if (/^(night|config|w)\.\w+ (=|-=|\+=) /.test(code)) put('not written', '')
      if (/sub_lamports|add_lamports|grown\(\)\?;|check\(\)\?;|night\.is\(/.test(code)) put('left out', '')
      if (/^if night\.state == /.test(code)) { put('never', l.replace(/if .* \{$/, 'if false {')); put('always', l.replace(/if .* \{$/, 'if true {')) }
      // The wait: that it grows, and that it ends.
      put('the wait does not grow', l.replace('wait_of(config.wait_seconds, stops)?', 'config.wait_seconds'))
      put('the wait has no end', l.replace('wait.min(MAX_WAIT)', 'wait'))
      if (/^pub const \w+: (i64|u64|usize|u8) = /.test(code) && !/VERSION|PLACES|MAX_ROSTER|MAX_WINNERS/.test(code)) put('bigger', l.replace(/;$/, ' + 1;'))
      if (/MAX_ROSTER|MAX_WINNERS/.test(code) && /^require/.test(code)) put('one more', l.replace(/(MAX_ROSTER|MAX_WINNERS)/, '$1 + 1'))
    })
  }
  return all
}

const [folder, part = 0, of = 1] = process.argv.slice(2), all = ways()
if (!folder) { console.error('node trials/spoil.mjs <folder for the copies> [part] [of]'); process.exit(1) }
if (folder === '--list') { for (const { f, i, what } of all) console.log(`${f}:${i + 1} ${what} | ${src(f).split('\n')[i].trim().slice(0, 150)}`); console.log(all.length, 'in all'); process.exit(0) }

const dir = resolve(folder, String(part)), copy = join(dir, 'cup'), target = join(dir, 'target'), so = join(target, 'deploy/sunvale_cup.so'), deps = join(process.env.CARGO_TARGET_DIR ?? join(CUP, 'target'), 'debug/deps')
const runs = (what, more, env) => spawnSync(what, more, { cwd: join(copy, 'program'), env: { ...process.env, ...env }, encoding: 'utf8', timeout: 400_000, maxBuffer: 1 << 28 })
rmSync(copy, { recursive: true, force: true }); mkdirSync(dir, { recursive: true }); cpSync(CUP, copy, { recursive: true, filter: f => !/[\\/]target$/.test(f) })
const made = TRIALS.map(t => readdirSync(deps).filter(f => RegExp(`^${t}-[0-9a-f]+$`).test(f)).map(f => join(deps, f)).sort((a, b) => statSync(b).mtimeMs - statSync(a).mtimeMs)[0] ?? (console.error(`${t}: build the trials first`), process.exit(1)))
console.log(all.length, 'in all')
all.forEach((m, k) => {
  if (k % of !== +part) return
  const lines = src(m.f).split('\n'), was = lines[m.i].trim(); lines[m.i] = m.now
  for (const f of FILES) writeFileSync(join(copy, 'program/src', f), f === m.f ? lines.join('\n') : src(f))
  rmSync(so, { force: true })
  const { stdout, stderr } = runs('cargo-build-sbf', ['--offline'], { CARGO_TARGET_DIR: target })
  const by = existsSync(so) && TRIALS.find((_, j) => runs(made[j], [], { CUP_SO: so, EVENINGS: '400', RUST_BACKTRACE: '0' }).status !== 0)
  console.log(`${!existsSync(so) ? 'NOT BUILT ' + ((stdout + stderr).match(/error.*/)?.[0] ?? '') : by ? 'caught by ' + by : 'SURVIVED'} | ${m.f}:${m.i + 1} ${m.what} | ${was.slice(0, 150)}`)
})
console.log('done')
