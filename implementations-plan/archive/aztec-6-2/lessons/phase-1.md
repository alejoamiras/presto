# Phase 1: the audit

## Review of the arc 1 diff

| Round | Codex (gpt-6.2-sol, high) | Gemini (neon, high) |
|---|---|---|
| 1 | `reject` | `conditional approve` |
| 2 | `approve` | `approve` |
| 3, the macOS smoke fix | `conditional approve` | no answer (`limit`) |
| 3, follow-up | `approve` | `approve` |

- `GEMINI: answered (neon high rev=9c292aa in=237066 out=42226 cached=4046180 tools=72 6m54s conf=changed)`. The `conf` change is the branch's upstream entry in `.git/config`, written by our own `git push -u` during the call.
- `GEMINI: answered (neon high rev=07276ec in=27746 out=5908 cached=967109 tools=7 0m50s)`
- `GEMINI: unavailable (limit in=56034 out=17094 cached=2264754)`
- `GEMINI: answered (neon high rev=a296cf8 in=17514 out=897 cached=627924 tools=1 0m18s)`
- Codex's first answer reviewed nothing: it ran no command and asked for access. It counted for nothing, and the resume quoted the source inline.

Adopted: `tauri-plugin-webdriver` 0.2.4 (0.2.1 binds WebView2 0.38 while Tauri 2.12 binds 0.39, which only a Windows build shows); Node 24.22.1 pinned in `_e2e-webdriver.yml` (WebdriverIO 10 requires it); the `tar` reason names CI's repeat of the production build and the deploy token; a comment on the updater floor.

Round 3: adopted a README note that a macOS update drops `BB_BINARY_PATH`. Not adopted: waiting for the file log before the read-only check (the warning is written at `main.rs:1159`, before the server binds, and the check runs after `/health` answers), and clearing old app logs (needs a runner that keeps state). Gemini's worry about the HTTPS port was already covered by `bind_with_retry` in `tls.rs`.

## What bit us

- **An advisory can land mid-review.** GHSA-wp8c-jm64-5g84 (`parse5`) entered the npm feed two hours after the first clean audit. Rerun the audit right before a release dispatch.
- **`parse5` 8 works under a `cheerio` that asks for 7** when the importer is an ES module. The override is tested with the advisory's own crash input.
- **A Linux build cannot show a Windows type mismatch.** After a Tauri minor, compare the `webview2-com` versions in `Cargo.lock`: two of them mean that a plugin is behind.
- **Tauri 2.12 relaunches a macOS app through LaunchServices** (`open -n -g`, `tauri` `src/process.rs`), so an updated app is no longer in the old one's process group and has no stdout. The macOS `rc-lifecycle` smoke failed on its leg B: R was installed and served `/health`, but the smoke's group kill could not reach it. The smoke now also stops the listener on `/health` when its executable is the installed app's, and looks for `running read-only` in the app's own log files, which a relaunch no longer writes to the captured stdout. The app needs no change: `bind_with_retry` waits up to 5 s for the old instance's port, and the autostart agent restarts only a failed exit.
- **`presto-server` has no `--help`**: an unknown flag starts the server on the default port.
- **An exported `NARGO_HOME` leaks into an "isolated" Aztec install.** Run the installer under `env -i`.
- **`pack-candidate.ts` cannot run twice at once in one tree**: it rewrites manifests in place.
