# Phase 2: Aztec 6.2.0

## The released app against a verifying 6.2.0 network (2026-12-21, 21:33–21:40 UTC)

- **Server**: `presto-server` 1.2.2 for linux-x86_64 from the GitHub release, checksum equal to the release's asset digest. Its environment was `PRESTO_HOME` (empty directory) and a claimed port, with no `BB_BINARY_PATH` and no `AZTEC_BB_VERSION`.
- **Node**: Aztec 6.2.0 from its own installer, on Node 26.12.0, with the npm 12 recipe of `setup-aztec` (five allowed install scripts). The installer graph matched the reviewed list and the native modules loaded.
- **Real verification**: `DEBUG_FORCE_TX_PROOF_VERIFICATION=true`, `BB_BINARY_PATH` and `BB_WORKING_DIRECTORY` set, and one scratch-only patch: `proverEnabled: true` for the bootstrap wallet (`dest/local-network/local-network.js:170`), as in `presto-rc3`.
- **Result**: the server found no `bb` 6.2.0, downloaded it (10495294 bytes, digest verified) and proved with it. SDK e2e: 7 pass, 0 fail, the native path taken with no fallback. presto-noir e2e: 6 pass, 0 fail, each native proof equal to the committed reference. The node logged 6 `Chonk verification successful` (4 bootstrap transactions, 2 from the SDK) and no failure.

## Other gates

- `test:identity`: 4 pass. bb.js 6.2.0 reproduces the committed proofs and keys byte for byte.
- Tarball consumers: both adapters resolve, typecheck and load. presto brings one `@aztec-labs/stdlib`.
- Release planner: core 1.3.0 and banners 1.2.1 reused, noir 3.0.0 and presto 6.2.0 published.

## Review of the arc 2 diff

| Round | Codex (gpt-6.2-sol, high) | Gemini (neon, high) |
|---|---|---|
| 1 | `conditional approve` | `reject` |
| 2 | `conditional approve` | `approve` |
| 3 | `approve` | `approve` |

- `GEMINI: answered (neon high rev=9e67777 in=262744 out=33320 cached=4052069 tools=97 5m10s)`
- `GEMINI: answered (neon high rev=d13e382 in=16556 out=1974 cached=796719 tools=4 0m28s)`
- `GEMINI: answered (neon high rev=eab1eab in=5217 out=1339 cached=548347 tools=3 0m16s)`
- Adopted from both: `packages/sdk/.claude/skills/presto/SKILL.md`, which ships in the npm package, still installed 6.0.0 by a bare name; the READMEs now say that `latest` can trail the newest release; the cache-salt comment is shorter. The landing page, `llms.txt` and the app README had the same bare install. `scripts/integrator-docs.test.ts` now requires the pinned version in all six install docs and refuses a bare one.
- Not adopted as worded: "`latest` remains on its previous release". It would become false inside the published README on the day of the promotion.

## What bit us

- **ripgrep skips hidden folders.** The version sweep missed the packaged skill under `.claude/`. Use `git grep` for a sweep that must be complete.

- **The anonymous GitHub API limit is 60 calls an hour per address**, shared by everything on this machine. The first run failed on it: Presto answered 403 as a failed download and the SDK fell back to WASM. Check `https://api.github.com/rate_limit` (free) before a cold-download test.
