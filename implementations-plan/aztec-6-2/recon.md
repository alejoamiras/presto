# Recon: Aztec 6.2.0 and SDK 6.2.0 (2026-12-21, base 99211a3)

## Reuse map

| Capability | What exists | Verdict |
|---|---|---|
| Move every Aztec pin | `scripts/update-aztec-version.ts` (3 manifests, the consumer host file, `CRS_CACHE_VERSION`) | reuse as is |
| Aztec age exemptions | `bunfig.toml` (41 names), `installer-aztec-packages.txt` (61 names), each checked against its graph | reuse as is: both graphs keep the same names at 6.2.0 |
| Windows `bb.exe` pin | `WINDOWS_BB_CHECKSUMS` in `packages/presto/scripts/copy-bb.ts` | add one reviewed entry |
| Noir pairing gate | `TESTED_BB_VERSIONS` in `packages/sdk-noir/src/lib/tested-versions.ts` | adapt: `["6.2.0"]` |
| Proof fixtures | `scripts/noir-fixture.ts`, `test:identity` | reuse as is |
| Audit exceptions | `scripts/dependency-audit-allowlist.json` | rewrite the entries |
| Release | `release-sdk.yml` (`packages=all`, `dry_run`) | reuse as is |
| Testnet sponsor | `packages/playground/scripts/{fpc-state,deploy-sponsored-fpc,batch-fund-fpc}.ts` | reuse as is |
| Published-SDK gate | `audit/fixtures/interop-sdk.json`, re-armed after a release (as #166 did) | reuse as is |

No new code is needed. Searched: `rg '6\.0\.0'` over the tree without locks and plans, `.github/**`, `scripts/**`.

## Aztec 6.2.0

- `@aztec-labs/*` 6.2.0 (2026-12-15) and `@aztec-foundation/*` 6.2.0 (2026-12-10) are npm `latest`, and they share one number again.
- `bb` 6.2.0 is on `AztecProtocol/barretenberg`, the repository every released app since 1.1.3 downloads from, for all five platforms.
- In a throwaway clone, `update-aztec-version.ts 6.2.0` and `bun install` changed no Aztec name and left no old copy. Every typecheck passed, the playground's deploy scripts included.
- `test:identity` passed unchanged: bb.js 6.2.0's WASM reproduces the committed Noir proofs byte for byte.
- Three unit tests failed, each a deliberate review gate: the Noir tested-version list, the Windows pin and the fixture manifests' bb.js label. Four more files name the tested version and move with it.
- The private kernel circuits' bytecode is identical in 6.0.0, 6.1.0 and 6.2.0 (init, inner, reset, tail, hiding).
- `bb_private_kernel_prover.ts` changed only its gzip helper. The Chonk input layout is the same.
- The 6.2.0 installer script differs from 6.0.0's only in `VERSION`. Its `versions` file asks for Node 26.12.0 (24.15.0 before), foundry 1.8.5 (same) and noir 1.0.0. Its lock has five script-bearing packages, at the versions already pinned: `unrs-resolver` is gone.
- Windows asset: sha256 `38424ecb…cfd6`, equal to GitHub's digest; one `bb.exe`, 47400960 bytes, embeds 6.2.0, the same 16 imported DLLs as 6.0.0; `.text` grew 0.5 MB, and the npm-attested linux `bb` grew 0.3 MB.
- Testnet's node reports 6.1.0. The 6.2.0 SponsoredFPC at salt 0 (`0x2fd1…8fa6`) is neither published nor funded there: `noir-contracts.js` recompiled it.

## Dependency audit

`main` fails with 87 blocked findings (42 distinct advisories by package); all 15 exceptions expired on 2026-11-30 or went stale.

| Finding | Fix found | Where |
|---|---|---|
| `cross-spawn` (critical), `follow-redirects`, `vite` (critical) | 7.1.2, 1.16.3, 8.3.8 or newer | lock only |
| `ws`, `systeminformation` | 8.23.2, 5.33.34 | the two root overrides |
| `undici` | wrangler 4.173.1 pins 8.13.1; npm 11.21.3 bundles 6.29.1 | root and playground manifests |
| `extract-zip`, `basic-ftp`, `deepmerge-ts`, `serialize-javascript` | WebdriverIO 10.2.0, all four gone | `packages/presto` dev tooling |
| `zod` | Aztec 6.2.0 takes `~4.6.7` | the bump |
| `url`, `serde_json`, `quinn-udp`, `cookie` | 2.5.9, 1.0.157, 0.5.16, 0.18.4 | three Cargo locks |
| `zip` (6 advisories) | tauri-plugin-updater 2.14.1 takes `zip ^9`; it needs tauri 2.12 | `src-tauri` |
| `tar` (22 advisories) | none: npm 11.21.3 and 12.2.3 both bundle 7.5.22 | the playground's pinned npm |
| `@opentelemetry/propagator-jaeger` | none: Aztec 6.2.0 still asks for OpenTelemetry `^1.28.0` | Aztec's telemetry client |

Every version above is at least seven days old. A `zod` 4.6.7 override passes on Aztec 6.0.0 too. In a throwaway clone the npm fixes left only `tar` and `propagator-jaeger`, and the release-feed, testnet-rpc, presto, playground, landing, banners and root script checks passed. The wrangler bump rewrites `worker-configuration.d.ts`.

## Does the released app (1.2.2) need a release?

No. What a website can send does not reach the advisories in its locks. Traced by caller:

- `serde_json` (nesting limit bypass) needs a parse into `Value`. `POST /prove/ultra-honk` parses into a hand-written visitor of strings and `IgnoredAny` (`core/src/server/ultra_honk.rs:117-170`). `Value` parses read local files, GitHub's release metadata, and two inputs parsed before they are trusted: the update feed over TLS (`src-tauri/src/updater.rs:512-520`) and whatever answers on Presto's port (`core/src/server/probe.rs:45`, `owner.rs:190`). The feed's host or a local process could crash the app. Both can already deny it service.
- `url` (stack overflow in `Url::origin()` on nested `blob:`) has one caller, the webview navigation guard, which runs only for a development origin (`src-tauri/src/windows.rs:55-65`). Origin checks use `Url::parse` and the host (`core/src/authorization.rs:24`).
- `quinn-udp` is not driven: no HTTP/3 client is configured. `cookie` needs a forking server.
- `zip` runs only on an update that already passed its Ed25519 check.

Cost of not releasing: a user's first 6.2.0 proof downloads about 10 MB of `bb`. An app release would bundle it.

## Collisions

- Dependabot PRs #198 (`cookie`) and #199 (Actions) are open. This work supersedes #198.
- Nulo waits for presto 6.2.0 with exact 6.2.0 pins, which this publishes.
- No open issue covers this work.
