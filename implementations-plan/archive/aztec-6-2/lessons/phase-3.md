# Phase 3: the release

## Sequence

Host role: GitHub Actions in this repository, publishing through npm's trusted publisher. Both foreign families reviewed the exact commands (`~/.cache/consult/codex-fxPHaUqd`, `~/.cache/consult/gemini-tKp6BWyr`). No waiver.

| Version of the sequence | Codex | Gemini | Result |
|---|---|---|---|
| 1. By hand: check `main`, dispatch, compare, cancel | `reject` | `reject` | not run |
| 2. One script, cancels on a wrong commit or plan | `reject` | `reject` | not run |
| 3. Reads that fail are retried, calls bounded, playground pin watched | `approve` | `approve` | run 50926453941, cancelled by the script |
| 4. The clock starts when the plan can have ended | `approve` | `approve` | run 50928124095, published |

- **Dry run** 50924225711 on 26fec6f: core 1.3.0 and banners 1.2.1 reused, noir 3.0.0 and presto 6.2.0 published. The real run printed the same plan on the same commit.
- **First dispatch**: the first job got no runner for three minutes, because another repository of the account had 35 runs queued. The script's 180 s limit counted that wait and cancelled the run. Nothing was published.
- **Second dispatch**: every publish, verify and record job passed. `Bump playground SDK pin` failed on the hold PR #202, as planned.

## Checks after the publish

- npm: `testnet` serves presto 6.2.0 and presto-noir 3.0.0, with exact pins and provenance. `latest` did not move.
- Both git tags name 26fec6f, and both GitHub releases exist.
- An empty npm project with both packages and bb.js 6.2.0: 24 Aztec packages, all at 6.2.0, one `@aztec-labs/stdlib`, both adapters load.
- `scripts/install-legacy-sdk.ts` packs presto 6.2.0 with the integrities in `audit/fixtures/interop-sdk.json` and is no longer dormant.

## Not run

The testnet smoke. The 6.2.0 SponsoredFPC is neither deployed nor funded on testnet, and the throwaway signer file was missing. See #203.

## Panel on the close-out

`GEMINI: answered (neon high rev=1a3c85c in=230018 out=48935 cached=2636209 tools=90 6m41s)`. The decisions are in `panel-log.md`.
