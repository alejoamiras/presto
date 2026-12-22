---
plan: aztec-6-2
tier: light
status: completed 2026-12-22
base: main @ 99211a3
trunk: main
driver: claude-code
claude_model: opus (main-work subagents, if any)
codex_model: gpt-6.2-sol
gemini_model: neon
code_review: off
explainer: off
eli5_mode: artifact
decision_panel: on (no open Ask for it)
---

## Outcome

- **Closed** 2026-12-22, `completed`. The `/goal` seed below is retired: never run it.
- **Shipped**
  - PR #200: the dependency audit is green (87 blocked findings to 0). Tauri 2.12.7, `tauri-plugin-updater` 2.14.1, WebdriverIO 10, `vite` 8.3.8, `wrangler` 4.173.1. Exceptions remain for `tar` (npm bundles it) and `@opentelemetry/propagator-jaeger` (Aztec pins it), both until 2027-01-31.
  - PR #201: Aztec 6.2.0, the Windows `bb` pin, exact versions in every install command.
  - npm, 2026-12-22, under `testnet`, from 26fec6f: `@alejoamiras/presto` 6.2.0 and `@alejoamiras/presto-noir` 3.0.0, both with provenance. presto-core 1.3.0 and presto-banners 1.2.1 are reused.
  - No app release: the released Presto 1.2.2 downloads `bb` 6.2.0 and proves with it.
- **Changed on the way**: Tauri 2.12 relaunches an updated macOS app through LaunchServices, so the macOS updater smoke now stops and reads that app differently. The testnet smoke did not run, because the signer that funds the 6.2.0 sponsor contract was not on the machine. By the owner's rule, the SDK shipped and the playground stays on its last build.
- **With the owner**: npm `latest`, which still serves presto 6.0.0-revision.1 and presto-noir 2.1.0.
- **Known limits**: none new. `tauri-plugin-updater` 2.14.1 tries the next directory when one is missing, so #192 ends for updates made from the next app release; an update out of 1.2.2 can still hit it.
- **Open items**: #203 (the playground, held by draft PR #202).

# Aztec 6.2.0 and SDK 6.2.0

## Owner decisions (2026-12-21)

- **Authority**: "Merge and publish". The owner approved this plan in advance if both reviewers approve it and the scope stays as described: two PRs (the audit, then Aztec 6.2.0), then `release-sdk`, no app release. The driver merges each PR once CI and both reviews are green, and publishes. The playground PR is held unless a real 6.2.0 run passes on testnet. npm `latest` stays with the owner.
- **Audit exceptions**: allowed until 2027-01-31, only where no fixed version can be installed **and** the vulnerable code is test-only, build-only or unreachable by an attacker. Each gets a written reason. Anything else stops and waits.
- **Reviews**: Codex GPT-6.2 Sol and Gemini 4 Neon on the plan and on each diff.

## Outcome & Quality Bar

- **For whom**: a dApp or wallet developer on Aztec 6.2.0 (Nulo is waiting for it), and that dApp's users, who run the released Presto 1.2.2.
- **Excellent looks like**:
  1. `npm install @alejoamiras/presto@6.2.0` brings exactly one Aztec generation, 6.2.0.
  2. The released Presto 1.2.2, with no `bb` 6.2.0 cached, downloads it and returns proofs that a verifying 6.2.0 node accepts. No silent WASM fallback.
  3. The dependency audit on `main` is green because versions moved. Each exception left names why no fix can be installed.
- **Good enough**: docs change only where they name the current target.

## Architecture & Implementation

Recon: [recon.md](recon.md). No new module, script or workflow.

### Arc 1: the audit (PR 1)

1. **npm lock and overrides**: `cross-spawn` 7.1.2, `follow-redirects` 1.16.3, `vite` 8.3.8, overrides `ws` 8.23.2, `systeminformation` 5.33.34, `parse5` 8.1.1 (advisory added during the review) and `zod` 4.6.7 (arc 2 deletes the last). Move only the affected lock entries. Bun re-resolves the whole lock when one entry cannot resolve; that moved `@logtape/logtape` in a trial, and `release-plan.ts` then refuses to reuse presto-core 1.3.0.
2. **wrangler 4.173.1**, with `worker-configuration.d.ts` regenerated; **npm 11.21.3** in the playground.
3. **WebdriverIO 10.2.0** (`expect-webdriverio` 8.1.0): removes `extract-zip`, `basic-ftp`, `deepmerge-ts` 7 and `serialize-javascript` 6. Dev tooling of the desktop e2e only. It needs Node 24.22.1, now pinned in `_e2e-webdriver.yml`.
4. **Cargo locks**: `url` 2.5.9, `serde_json` 1.0.157, `quinn-udp` 0.5.16 in all three; `cookie` 0.18.4 in `src-tauri`.
5. **`tauri-plugin-updater` 2.14.1 with tauri 2.12.7**: the only way to `zip` 9. A fix exists, so the owner's rule allows no exception. Raise the plugin's floor in `Cargo.toml`, update the version in the comment on `RC_ENDPOINT_TIMEOUT` (2.14.1 still builds the `Update` with no timeout), and move `@tauri-apps/api` and `@tauri-apps/cli` to 2.12, since the CLI refuses a minor mismatch. `tauri-plugin-webdriver` moves to 0.2.4, whose WebView2 bindings match. Cargo has no age gate, so pin the crates it would take too new: `zip` 9.9.0, `dom_query` 0.30.0, `brotli` 9.1.5, `ctor` 1.0.14, `link-section` 0.19.4. This changes the next app release, not a released one.
6. **Allowlist**: rewritten. Two packages keep exceptions, both until 2027-01-31. `tar`: only npm depends on it, npm bundles it, and no npm release carries a fix; the pinned npm runs only in the production playground build. There it installs our own published adapters and their dependencies without scripts, audits their signatures, and packs them (`auditSignatures`, `published-playground.ts`). So it unpacks registry tarballs before their provenance is checked, beside the Workers deploy token. The reason says so. `propagator-jaeger`: Aztec's OpenTelemetry 1 pins it exactly, and nothing configures the Jaeger propagator.

If step 3 or 5 cannot pass its gate, the fix is not installable today: stop that step, keep the rest, and ask the owner. Do not widen the exceptions.

### Arc 2: Aztec 6.2.0 (PR 2, on `main` after PR 1)

1. Delete the `zod` override. Run `bun scripts/update-aztec-version.ts 6.2.0` and `bun install`, and read the lock diff: Aztec names and `zod` only.
2. `TESTED_BB_VERSIONS = ["6.2.0"]`, and every test that names the version: `public-contract.test.ts`, `peer.test.ts`, `presto-ultra-honk-backend.test.ts`, and the consumer's `runtime-check.mjs`. In the three fixture manifests, edit only `bbJs`: `noir-fixture.ts --regenerate` would recompile the circuits with Noir 1.0.0, and `test:identity` already proves the bytes. A changed proof or key byte stops the arc.
3. **`@alejoamiras/presto-noir` 3.0.0.** The exact peer moves from bb.js 6.0.0 to 6.2.0. A `^2.1.0` range with bb.js 6.0.0 would otherwise take it: npm fails with a peer conflict, and Bun only warns, then native proofs come from 6.2.0 and WASM proofs from 6.0.0. That is a breaking change, so a minor version is wrong.
4. The reviewed Windows `bb.exe` pin for 6.2.0 (evidence in recon).
5. `setup-aztec`: Node 26.15.0 (the installer refuses below 26.12.0), the step name and comments, the five script-bearing packages at the versions already pinned, and a cache salt that names Node 26. `npm@12.0.2` stays: Node 26.15.0 bundles npm 11.21.3, which lacks the exclusion setting. Every other workflow stays on Node 24.22.1, which 6.2.0's packages accept.
6. Docs that name the current target: README, `CLAUDE.md`, the SDK's README, `AGENTS.md`, `SKILL.md` and `MIGRATION.md`, the Noir README, `llms.txt`, the app README. `latest` still serves 6.0.0 after the publish, so every 6.2.0 install command names its version: `presto@6.2.0`, and `presto-noir@3.0.0` with `bb.js@6.2.0`. A bare name stays described as npm `latest`. Versions in history, tests and pins stay.

### Release

1. Deploy and fund the 6.2.0 SponsoredFPC on testnet (recon: unpublished) with the repository's scripts and the owner's throwaway Sepolia signer. Codex and Gemini approve the exact commands first. The playground cannot send on testnet without it.
2. Run `smoke-playground.yml` from `main`: it sends 6.2.0 proofs to testnet. (`test:e2e:remote` only reads the node's info, so it is a reachability check, run before step 1.)
3. `release-sdk.yml packages=all dry_run=true`. Expected plan: core 1.3.0 and banners 1.2.1 reused, noir 3.0.0 and presto 6.2.0 published. Any other plan stops. The publish jobs refuse a version other than the planned one. Record this run's commit.
4. The owner authorized the publish whatever step 2 says, and holds only the playground. If step 2 failed or did not run, hold the playground pin first: an open draft PR on a `chore/playground-sdk-pin-*` branch makes `bump-playground` stop before it pushes (used for 6.0.0). Until the pin moves, production keeps serving the last build.
5. `release-sdk.yml packages=all`, dispatched only while `origin/main` is still the dry run's commit. Its plan job ends minutes before its first publish job starts. In that time, compare its `headSha` and its plan with the dry run's, and cancel the run on any difference. Then check npm (`testnet` tag, exact pins, provenance) and the two GitHub releases.
6. Open the close-out PR at once: `main`'s SDK e2e stays red until `interop-sdk.json` names 6.2.0 (`scripts/install-legacy-sdk.ts`).
7. If the pin PR merged, check that `playground.presto.build` serves 6.2.0 and proves.

### Alternatives not taken

- **Exceptions for `zip` and the WebdriverIO findings**: cheaper, but fixes exist, so the owner's rule excludes them.
- **One PR for everything**: a red Tauri or WebdriverIO lane would block the bump, and a revert would take both.
- **A peer range `6.0.0 || 6.2.0` for presto-noir**: the adapter asks Presto for one fixed `bb`, so a 6.0.0 host would mix releases.
- **An app release that bundles `bb` 6.2.0**: it saves users one download of about 10 MB. The owner scoped it out.

## Security & Adversarial Considerations

- **Supply chain**: every non-Aztec version we lock is at least 7 days old, crates included (checked by hand). The Aztec installer's own lock is Aztec's choice: its newest third-party package dates from 2026-10-12, and every one carries an integrity hash. Aztec names are exempt by exact name. Installs stay frozen in CI. `setup-aztec` allows install scripts for exactly five pinned packages.
- **The updater** runs what it downloads. The plugin still verifies Ed25519 before it extracts, and Presto checks its signed manifest first. The ephemeral smokes must show it: `positive`, `negative` (a bad signature is refused) and `rc-lifecycle`.
- **A swapped `bb`**: Presto checks the release digest before it unpacks. The Windows pin compares a hand-reviewed hash.
- **Publishing**: trusted publisher and provenance; no token. A publication without a verified identity gets no release record, and promotion refuses it. npm versions cannot be withdrawn, so the dry run and the plan check come first.
- **The testnet signer** is a throwaway Sepolia key in a mode-600 file. Only the funding script reads it, never the agent. The script refuses a chain, portal, token, handler or FPC other than the approved ones, before it reads the key.
- **Least privilege**: no workflow permission changes.

## Assumptions

**Facts**: recon.md holds the evidence. The load-bearing ones: (1) `bb` 6.2.0 is on the repository released apps use; (2) the private kernel circuits are byte-identical from 6.0.0 to 6.2.0; (3) typechecks pass on 6.2.0 with no source change; (4) `test:identity` passes on 6.2.0; (5) both Aztec name lists still match; (6) npm's current releases, 11.21.3 and 12.2.3, bundle `tar` 7.5.22; (7) the app crate compiles on tauri 2.12.7 with no source change, clippy clean.

**Inferences**
- I1. A 6.2.0 client works against testnet's 6.1.0 node. The matching circuits support it; only `smoke-playground.yml` proves it.
- I2. Released Presto 1.2.2 proves with `bb` 6.2.0: the CLI flags and output files did not change. Arc 2's gate proves it.
- I3. The Tauri 2.12 app behaves as before on macOS and Windows. Only CI can show it.
- I4. The Aztec local network starts on Node 26.15.0 with the current recipe. Arc 2's CI proves it.

**Asks**: none open. After the release, the owner decides on npm `latest` and merges the close-out PR.

## Phases

### Phase 1: arc 1
Gate: `bun run audit:dependencies`, `bun run test`, `bun run lint:clippy` and `bun run lint:actions`, each exit 0; `frontend:build`, then `cargo test --locked` in `core`, `server` and `src-tauri`; `bun scripts/release-plan.ts --packages all --dry-run` still reuses core and banners. On the pushed branch, by dispatch, before the PR: `presto.yml` (WebDriver on three systems, Windows build), `smoke-updater-unix.yml` (`positive`, `negative`, `rc-lifecycle`) and `smoke-updater-windows.yml` (the same three), all green. Layers: lint, types, unit, integration, e2e.

### Phase 2: arc 2
Gate: `bun run audit:dependencies`, `bun run test` and `bun run lint:actions`, each exit 0; `test:identity`; `scripts/sdk-tarball-consumer.sh` for both adapters; the release planner prints core 1.3.0 and banners 1.2.1 reused, noir 3.0.0 and presto 6.2.0 published; a local 6.2.0 network with `DEBUG_FORCE_TX_PROOF_VERIFICATION=true`, where the **released** presto-server 1.2.2 starts with an empty home, downloads `bb` 6.2.0, and passes the SDK e2e and presto-noir's `test:e2e`; the node's log shows verified proofs and no failure. Layers: all, plus live network.

### Phase 3: release
Gate: the release steps above, each with its result in `lessons/phase-3.md`.

## Post-implementation

1. **Per arc, before its PR**: one prompt file with the diff goes to Codex (`run-codex.sh <file> <worktree> high read-only gpt-6.2-sol`) and Gemini (`run-agy.sh <file> <worktree> high open neon`). Ask for an adversarial review, and include these two rules word for word. *"Report bugs and small, targeted improvements only. Do not propose speculative abstractions, extra configuration surface, new layers, or rewrites — the smallest change that fixes each real problem. If code works and is clear, leave it alone."* *"Audit the comments for value per character. Flag any comment that narrates what the code visibly does, restates its line, references implementation plans / phases / reviews, or spends a paragraph where a sentence works — and flag places where a non-obvious invariant or constraint deserves a comment it doesn't have. Comments are permanent context every future reader, human or LLM, pays to re-read: they must be few, dense, and exact."*
2. Verify each finding in the code, fix the real ones, log the round in `lessons/`, and resume both sessions. Stop when neither has a new verified material finding. After 3 rounds, stop and ask the owner. A fix that adds state, a lifecycle, a protocol, a recovery policy or a public contract also stops for the owner. Freeze the worktree while a reviewer reads it.
3. Open the PR, wait for green checks, squash-merge.
4. **Close-out**, in a third PR the owner merges: re-arm `audit/fixtures/interop-sdk.json` on presto 6.2.0; write the Outcome; promote lessons; file open items as issues (a suspected exploitable weakness as a private draft advisory); move this folder to `archive/` and its index line to `archive/index.md`.
5. **Teardown** once `git fetch -q origin main && git cat-file -e FETCH_HEAD:implementations-plan/archive/aztec-6-2/plan.md` succeeds: `ExitWorktree` with `keep`, then `agent-worktree done aztec-6-2 --merged`. Relay a refusal; never force.

## Delivery

| Arc | Phases | Branch | Base | `/code-review` |
|---|---|---|---|---|
| 1. Audit | 1 | `worktree-aztec-6-2` | `main` | off |
| 2. Aztec 6.2.0 | 2 | `aztec-6-2-bump` | `main` after PR 1 | off |
| 3. Close-out | after 3 | `aztec-6-2-close-out` | `main` after the release | off |

Three PRs in sequence, not a stack: `main` requires up-to-date branches, so a stack would land one level at a time anyway. Arc 2 is built while PR 1's checks run, then rebased onto its squash. No parallel lanes: arc 2 deletes an override arc 1 writes, and both edit `bun.lock`.

## Audit verdicts

Round 1, on revision 1:
- **Codex** (gpt-6.2-sol, high): `reject`. H2 adopted: the `zod` exception broke the owner's rule, since a hostile RPC can reach it; an override replaces it. H1 rejected: the smoke serves the workspace through `vite` (`playwright.config.ts:15`), never `published-sdk.json`. H3 rejected: `_publish-npm.yml` compares each version with the planned one (`PLANNED`), and both runs name the same commit. M1 adopted as a gate. M2 adopted: claim narrowed, ages measured. M3 needs no change: `packages=all` raises both pins at once.
- **Gemini** (neon, high): `conditional approve`. F1, F2, F5, F6, F7, F9 and F10 adopted. F3 adopted in part: npm is the lock's only `tar` consumer, and the reason now says what npm does. F4 adopted in part: the no-op check moved, the close-out PR opens at once, and the owner's answer already covers a failed smoke (publish, hold the playground). F8: the gate now runs the three-system WebDriver suite before the PR.

Round 2, on revision 2:
- **Codex**: `conditional approve`. All three conditions adopted. H3: `PLANNED` binds a run to its own plan, not to the dry run, so release step 5 now compares the two runs. M4: the `tar` reason names the `npm install`. M5: install commands name 6.2.0 and 3.0.0 while `latest` serves 6.0.0.
- **Gemini**: `approve`. R1 adopted: the override goes before the install. R2 adopted: read in the 2.14.1 source, the download still has no timeout; only the comment's version moves.

Round 3, on revision 3: **Codex** `approve`, **Gemini** `approve`.

## Seeds

ELI5: https://claude.ai/artifact/6Y4rPbQoP7tXrgGUpKzEVH (private to the owner; source `eli5.html`, not committed).

Retired on 2026-12-22. Kept as a record:

```
/goal Phases 1-3 of implementations-plan/aztec-6-2/plan.md carry a ✓ backed by their gates in the transcript; each arc's Codex and Gemini loop converged (or a GEMINI: unavailable line stands in); PRs 1 and 2 merged; npm shows presto 6.2.0 and presto-noir 3.0.0 under testnet with verified provenance; the close-out PR is open and green.
```
