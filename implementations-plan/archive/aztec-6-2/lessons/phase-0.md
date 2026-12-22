# Phase 0: recon and plan audit

## Consults (2026-12-21)

| Round | Codex (gpt-6.2-sol, high) | Gemini (neon, high) |
|---|---|---|
| 1 | `reject` | `conditional approve` |
| 2 | `conditional approve` | `approve` |
| 3 | `approve` | `approve` |

- `GEMINI: answered (neon high rev=99211a3-dirty in=329225 out=51980 cached=4005164 tools=113 7m8s)`
- `GEMINI: answered (neon high rev=99211a3-dirty in=33851 out=7304 cached=685399 tools=3 1m0s)`
- `GEMINI: answered (neon high rev=99211a3-dirty in=8750 out=2215 cached=362825 tools=0 0m21s)`

Dispositions are in plan.md, "Audit verdicts".

## What bit us

- **Bun 1.4 re-resolves the whole lockfile when one entry cannot resolve.** Deleting entries by hand moved 268 packages, `@logtape/logtape` among them, and `release-plan.ts` then refused to reuse presto-core 1.3.0. What worked: change the manifests and install; pin the exact version, install, then loosen the range; add overrides together with their finished lock entries. Compare the lock before and after, and run the release planner.
- **Cargo has no release-age gate.** `cargo update -p tauri-plugin-updater` took five crates younger than seven days. Check each moved crate's date, and pin the older one with `cargo update --precise`.
- **A caret range moves a Tauri package past the crate's minor version.** `^2.12.6` resolved to CLI 2.13.1; the CLI refuses a minor mismatch. `~2.12.6` holds it.
- **`src-tauri` builds without system packages**: extract the WebKitGTK development `.deb` files into a private prefix, relink the broken `.so` links, and point `PKG_CONFIG_PATH` and `LIBRARY_PATH` at it.
- **An `src-tauri` target directory is about 9 GB with debug info.** On a shared disk, build with `CARGO_PROFILE_DEV_DEBUG=0` and one shared `CARGO_TARGET_DIR`, and delete it after the run.
