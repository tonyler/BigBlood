# Legacy Blood toolchain (historical)

The deployed Sunvale demo uses Blood 0.0.23; these instructions are only for reproducing that release or comparing a specific benchmark. The redesign uses JavaScript + Three.js and does not require this toolchain.


## Current baseline
- Release: 0.0.23, 2026-12-25; tag v0.0.23; source commit f3fc22cb0beab5bef698feaf274a7d472deb61af.
- Official [release assets and hashes](https://github.com/anomalyco/blood/releases/tag/v0.0.23); keep compiler and its bundled standard-library store together. Read the upstream [installation instructions](https://github.com/anomalyco/blood/blob/v0.0.23/README.md#get-started) and [agent skill](upstream/blood/SKILL.md).
- Pre-alpha: no backwards-compatibility commitment before 1.0; known checker gaps and compiler defects. No unaudited Blood crypto/TLS in production. No mainnet, keys or payments in scope.

### Install on your actual agent host
Linux x86_64: glibc >= 2.27, Clang >= 16, AVX2-capable host by default. Linux ARM64: check official platform floor. macOS Apple Silicon 15+: CLT, separate LLVM/LLD for wasm. Windows experimental. Browser target requires a Clang supporting wasm32 and wasm-ld; inspect path and versions. Do not mistake native platform minimums for mobile/browser support.

On a trusted Linux x86_64 host, these are **reviewable setup instructions**, not an automatic install action. Download official release archive into a scratch directory, verify the release checksum, then unpack into a new version-specific location. Refuse mismatches and never overwrite an installed toolchain.
```sh
version=0.0.23
asset=blood-$version-linux-x86_64.tar.gz
base=https://github.com/anomalyco/blood/releases/download/v$version
curl -fLS "$base/$asset" -o "$asset"
printf '%s  %s\n' 22bc7b4896607dfc0d69dab91db54416b94367b81646e77d12054f682866ec9a "$asset" | sha256sum -c -
```
For Linux arm64 or macOS arm64 use the corresponding archive and checksum from release notes. Check archive filenames and extract into a fresh user-controlled version directory; keep blood and std-store adjacent and prepend that directory to PATH for the agent session. Do not use a floating curl|sh installer in reproducibility-sensitive CI. If blood is already installed, its toolchain manager supports `blood toolchain install 0.0.23`, `blood toolchain list`. Check actual output rather than assuming.

```sh
blood --version
blood --help
blood guide list
clang --version
wasm-ld --version
```

The actual app package lives in `walk/package.blood`, with `walk/package.lock`; keep the existing 0.0.23 pin and committed lockfile. Use official version-matched packages, pin external Git dependencies to reviewed commits, and avoid unneeded capabilities. Example manifest shape is in the local official [packages guide](upstream/blood/docs/guide/packages.md). Run `sh build.sh` from the repository root to verify the pinned compiler, fetch locked packages, check/lint/test the existing package, build `site/walk.wasm` and stamp both routes. Then serve `python3 -m http.server 8000` and test `/site/`, the active game. `/site/v2/` is historical concept art, not a feature parity or routine gameplay test target. Python 3 is required for build stamps; Pillow only for offline art generation when artwork changes. Use a disposable smoke package outside this repo only to isolate a compiler issue. Never claim commands passed unless executed. Check tool help because releases change quickly.

## Tools by use
| Need | Tool |
|---|---|
| Learn current language offline | `blood guide`, `blood guide language`, `blood guide ownership`, `blood guide ffi` |
| Inspect declarations instead of guessing APIs | `blood map --sig <path-or-glob>`, `blood map --outline <path>`, `blood show --docs <symbol>`, `blood show --callers <symbol>` |
| Diagnose syntax/types/ownership | `blood check <path>`, `blood --json check <path>` if supported |
| Fast edit-test cycle | `blood test <target>`, `blood test -k '<test name>'`, `blood test --list` |
| Formatting/quality | `blood lint`; inspect any `--fix --dry-run` before applying |
| Measure native kernels | `blood bench`, `blood profile <entry> --alloc` |
| Browser runtime performance | Chrome/Firefox devtools; frame timing, CPU/GPU, network payloads, memory. Native profiling is not browser profiling. |
| Editor assistance | official Blood VS Code/Neovim integrations, `blood lsp`. CLI output remains authoritative. |
| Reproducibility | `blood pkg lock`, `blood pkg fetch`, `blood --frozen check` only after a locked/fetched workspace; verify behavior with help. |
| Upgrade assistance | release UPGRADE.md, api-diff.txt, `blood rewrite` (only documented migration passes and reviewed diff). |

## Legacy demo sessions
Agents reproducing the legacy demo use the same release and lockfiles. Scope context by task, not a massive pasted language manual. The repo vendors the official MIT-licensed skill snapshot and selected supporting reference files; prefer installed release docs for actual signatures. The upstream skill's inline note still names v0.0.22 syntax in this snapshot: use compiler as tie-breaker, not dev branch docs. Warm Blood's on-disk cache; 0.0.23 moved default cache out of checkout into user cache. Distinct worktrees should not race on a manually shared BLOOD_DB; never commit caches, temporary native binaries or logs by default. The project intentionally commits the deployable `site/walk.wasm`, version stamps and runtime assets with corresponding source changes; do not delete those tracked release outputs. Opt-in daemon for repeated checks only after measuring.

## Controlled upgrades
For an approved legacy benchmark only, Director opens one compiler-update branch. Read release notes, record old/new versions and intended benefit, update pin and dependencies/lock together, refresh vendored documentation from exact tag and preserve license, run native and WASM gates plus known reproducible examples and benchmark against baseline. Revert if correctness or mobile performance regresses. No agent independently floats to dev or latest.
