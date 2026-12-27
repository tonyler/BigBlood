# Legacy Blood language reference

Historical reference only for the existing demo or specifically approved benchmarks. The new game is JavaScript + Three.js; agents do not need to learn Blood for it.


For legacy Blood work only, this is a compact orientation, not a replacement for the compiler or the [official skill](upstream/blood/SKILL.md). Sunvale now provides working project examples: `walk/walk.blood` for terrain, movement and collisions, `walk/item.blood` for item rules, and `walk/paw.blood` for shapes/poses. Read the relevant existing function and tests before inventing a new interface. Blood is a systems language in its own right; familiarity with Rust, Go or C does not authorize assuming their syntax.

## Core patterns
- Source files use .blood; package.blood declares the package; workspace.blood coordinates multiple packages. Use namespaces and explicit visibility (`pub` / `priv`). Favor small functions with explicit types at boundaries.
- Functions start with `fn`. Return type follows `->`. A `let` local can be reassigned; do not insert Rust's `let mut`. Prefer explicit numeric types at boundaries and avoid blindly pasting syntax from older snapshots.
- A plain parameter borrows for reading, `mut` grants exclusive access and `move` transfers ownership. Pass explicit mut/move for direct calls; do not use a moved value. Copy only when intended, clone only when necessary. A view borrows backing storage; it cannot outlive or prevent safe mutation of its owner.
- Model domain states with structs, enums and exhaustive match; distinguish absence from failure. Use .Some/.None, checked failure and documented catch forms; never turn a compiler trap into routine control flow.
- Declare external capabilities through `needs` and failures through `fails`. Provide real services at composition roots, substitute deterministic ones in tests. Keep simulation independent of system clocks and random sources.
- Prefer tests with reproducible seeds and invariant checks. Avoid allocations per frame; measure before using SIMD or specialized layouts. No unchecked arithmetic or unsafe FFI merely to silence a diagnostic.
- FFI is explicitly declared in the manifest and source; browser boundaries require verified ABI, not guessed pointer layout.

### Small illustrative example
Original, based on the pinned guide forms; compile as part of the actual package before trusting it. This is a conceptual standalone example, not part of the production package. Prefer the actual tests in `walk/` for project changes.
```blood
namespace bigblood;

pub fn chunk_count(items: u64, per_chunk: u64) -> u64 {
    if per_chunk == 0 { return 0 }
    let full = items / per_chunk
    if items % per_chunk == 0 { full } else { full + 1 }
}

test "partial chunk is retained" {
    assert chunk_count(7, 3) == 3
    assert chunk_count(0, 3) == 0
}
```
The official examples under [upstream/blood/examples](upstream/blood/examples) show language constructs and deterministic testing. Prefer copying a *pattern* to inventing a language feature. Test both the native path and target when code will actually run in WASM.

## Common failure modes
- Unknown method or inference: inspect current signatures using map/show, annotate one side of ambiguous literals, minimize a reproduction.
- Ownership, alias or escaped view: shorten loan lifetime, use an owned value only when necessary, avoid mutually aliasing mutable parameters.
- Bounds/overflow: validate external input and use checked operations; do not globally disable safety checks.
- Target mismatch: check compiler target and imports, not just native compilation.
- Compiler suspected incorrect: simplify to an independent example, preserve version/platform/input and actual diagnostics; file a report only with owner approval; do not treat every compile failure as a compiler bug.
- Tests returning zero matches or testing a stale artifact: correct selector and rerun; check exit and target output.

## Local reference index (MIT upstream snapshot)
- [Official skill](upstream/blood/SKILL.md) (read first; contains command and syntax tables).
- [Language](upstream/blood/references/language.md), [errors](upstream/blood/references/errors.md), [traps](upstream/blood/references/traps.md).
- [Ownership](upstream/blood/docs/guide/ownership.md), [packages](upstream/blood/docs/guide/packages.md), [FFI/WASM](upstream/blood/docs/guide/ffi.md), [testing](upstream/blood/docs/guide/testing.md), [performance](upstream/blood/docs/guide/perf.md).
- [Target profiles](upstream/blood/docs/targets.md), [browser UI adapter](upstream/blood/pkg/ui/web/README.md).
- [Official complete tag](https://github.com/anomalyco/blood/tree/v0.0.23) for any reference not vendored here. Use `blood guide list` for current compiler topics. Local docs are references, not extra project mandates to build the Blood compiler itself.
