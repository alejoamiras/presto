# Updater testing

The release pipeline exercises the real N-1 → N updater path before publishing an presto release. All release-time updater smokes consume artifacts and feed fragments signed by the isolated `sign-updater-artifacts` job; no smoke job can read the production updater private key.

## Signing boundary

Desktop build jobs generate a throwaway updater key because Tauri requires one while producing updater bundles. Those signatures are excluded from the uploaded build artifacts.

After all four desktop builds finish, the `release-signing` environment exposes the production key to one short job. Before the key is available, that job checks out the intended commit, installs pinned tooling, builds the locked Rust verifier, and downloads the exact build outputs. The current key-scoped step performs only:

- sign the four updater payloads;
- verify every payload signature against the public key embedded in `tauri.conf.json`;
- assemble and verify the production feed: `latest.json` (v1) for a stable release,
  `latest-rc.json` (`rc-v1`) for a prerelease;
- assemble and verify one-platform `smoke-latest.json` feeds, plus `rc-v1` `smoke-latest-rc.json`
  twins for a prerelease, whose downloads name the reserved `updater-smoke.test` host.

It never builds, installs, launches, or smoke-tests an application. Downstream jobs receive only signed artifacts and feeds.

This is secret scoping, not an independent security sandbox: repository code in the signing job is still trusted. In the solo-maintainer setup, protect `main`, restrict the environment to `main`, and inspect signing-workflow changes before release. Add an independent environment reviewer or external signing service only if protection against a compromised maintainer or malicious code already merged to `main` becomes part of the threat model.

The throwaway build keys therefore test whether a new binary can be produced. The production key is tested by signature verification and by the N-1 clients accepting the signed N payloads in the updater smokes.

## Release-blocking automated coverage

`release-presto.yml` blocks draft creation unless all of these pass:

- **macOS Apple Silicon and Intel, positive:** install the current stable N-1 DMG, serve the production-signed N payload from a local TLS endpoint impersonating the configured production host and `updater-smoke.test`, then require the app to update, relaunch, and report N from `/health`.
- **macOS Apple Silicon, negative:** append a byte to the genuine payload while retaining its signature and require N-1 to reject it and still answer `/health`.
- **Linux x86_64, positive:** run the N-1 AppImage natively under FUSE/Xvfb, update the file in place, require its checksum to change, then require the relaunched app to report N.
- **Windows x86_64, positive and negative:** install the pinned real N-1 NSIS fixture, require a production-signed N update to apply, and separately require a tampered payload to be rejected with N-1 still running.

For a prerelease N the positive lanes run two legs on one N-1 install. The refusal leg seeds N-1 on the stable channel with developer mode off, serves N's rc-v1 feed on both `latest.json` and `latest-rc.json`, and requires no download and the refusal N-1 logs: `update refused on channel stable: CandidateOffChannel` from a build with the channel, `update-manifest verification failed` from one before it (read from whether N-1's check line names a `channel=`). It is the only real-binary proof that installs from before the channel refuse a candidate. The install leg then turns developer mode on with the `rc` channel and serves the v1 twin on `latest.json` and the rc-v1 feed on `latest-rc.json`; N-1 must request the route its check line names first and install N. A prerelease N runs only these modes and `negative`. No launch in any release lane may log `running read-only`.

Every positive run then requires N's own update check on disk: `assert-update-schedule.ts` accepts `~/.presto/update-schedule.json` only if N wrote it after `/health` first reported N. N-1 writes the same file before it installs, so the version and the time are both checked.
- **Bundle/notarization checks:** enforce the macOS bundle shape and verify both DMGs' code signatures and stapled notarization tickets.

## Ephemeral smokes (manual dispatch)

`smoke-updater-unix.yml` (macOS and Linux) and `smoke-updater-windows.yml` build both ends from the dispatched ref: a synthetic N-1 at 0.0.1 and N at `n-version`, signed with a run-local throwaway key. Both prepare that chain with `scripts/ephemeral-updater.sh` (`keygen`, `build n-1`, `build n`, `feed`, and for `rc-lifecycle` also `build r` and `rc-feeds`); only the Windows barrier sentinel is injected by its workflow, just before N's build. They are the only lanes where unreleased updater code runs as the old side of an update, so dispatch them before merging a change to the updater, its schedule, or these scripts:

```bash
gh workflow run smoke-updater-unix.yml --ref <branch> -f mode=<positive|negative|prompt|stall|rc-lifecycle>
gh workflow run smoke-updater-windows.yml --ref <branch> -f mode=<positive|negative|prompt|barrier|copy-initiator|rc-lifecycle>
```

- `positive`, `negative`: as in the release lanes. A prerelease `n-version` takes the prerelease legs, against a synthetic N-1 that has the channel; the other modes refuse one.
- `prompt`: auto-update off. N-1 must log `Update prompt presented version=N`. After a restart with a schedule file snoozing N, it must log `Update snoozed; prompt suppressed` and show nothing for 30 s. On Linux, the smoke then clicks the tray's **Check for Updates…** through the menu libappindicator exports on the session bus (`scripts/tray-menu.ts`, via `busctl`). The same menu event a desktop tray host sends, in the hook-free release binary. N must then be presented despite the snooze, and the item must return to its idle label. macOS and Windows expose no scriptable tray menu, so they skip that step. With the snooze moved to another version, it must present again. Each launch is judged only on its own lines: its stdout on macOS and Linux, the Windows log read from an offset recorded before the launch. A daily log rotation during a launch fails the run.
- `stall` (macOS and Linux): `updater-feed-server.ts --stall-after 65536` sends a genuine prefix of N and holds the connection open. N-1 must log `Update download stalled; aborting` 60–120 s after the last byte, keep serving `/health` from the same PID, and record no pending install in `updater-state.json`.
- `barrier`, `copy-initiator` (Windows): the update-window marker lifecycle; the workflow's header describes both.
- `rc-lifecycle`: a third build, R = `<n-version>-rc.1` (so `n-version` must be stable), and four more feeds signed over R's payload: R's rc-v1 feed, its v1 twin, an rc-v1 `rc.2`, and a v1 `0.0.1`. The feed server's `--feed-dir` answers `latest.json` and `latest-rc.json` each from its own file or status code, read per request. One install then runs five legs, each judged on the feed requests and log lines after its own launch:
  - A1, A2: a config without a developer block refuses R's rc-v1 feed (`CandidateOffChannel`) and its v1 twin (`PrereleaseNotCandidate`). The app requests only `latest.json`, downloads nothing, and still serves N-1 60 s on. The refusal line is read last, so a build that admits the feed fails on its download.
  - B: with developer mode on and the `rc` channel, the launch check installs R from `latest-rc.json`. `latest.json` serves `0.0.1`, so a check that read the endpoints in reverse would install nothing. The developer block survives the update.
  - C1: with developer mode off, R refuses the `rc.2` feed as A1 refused R.
  - C2: back on `rc`, `latest-rc.json` answers 503 and R takes N from `latest.json`. No launch may log `running read-only`. On Windows, B and C2 also require the update transaction files gone.

The macOS and Linux scripts share `updater-smoke-modes.sh`, which launches the app as its own process group and stops exactly that app. On macOS an updated app is relaunched by LaunchServices, outside that group and with no stdout: the script stops it by its executable path and reads its lines from the app's own log files. Every script refuses a mode its workflow does not allow, and `release-contract.test.ts` pins each list to its workflow's. `ephemeral-updater.sh build` fails a build of N-1 or N that contains any `PRESTO_E2E_` name (`assert-no-test-hooks.sh`), so the WebDriver-only hooks never reach a binary built like a release; `release-presto.yml`'s `build` job runs the same scan over the bundles it uploads (the `.app.tar.gz`, the AppImage and `.deb`, and `Presto.exe`).

The local feed is never public and never writes the production KV feed. A prerelease publish is also safe for installed users: its signed feed is an rc-v1 `latest-rc.json`, which only an install on the release-candidate channel admits, and publishing never writes either live key. Release smoke feeds are production-signed (ephemeral ones use a throwaway key), so their downloads name `updater-smoke.test`: RFC 6761 reserves `.test`, it is never delegated and no public CA issues certificates for it, so no server reachable through public DNS and trusted by a stock trust store, the release-feed Worker included, can serve those downloads. The release-contract tests and `scripts/release-signer-roundtrip.sh` (run by `presto.yml`) pin both properties.

## What remains manual

For a release that changes Windows trust, certificate installation, onboarding, or the HTTPS listener, complete the real-Windows composed-proof procedure in the [presto README](README.md#windows-composed-proof--manual-pre-ga-check). GitHub-hosted Windows runners cannot approve the interactive root-CA consent dialog.

For a high-risk macOS updater change, a manual installed-app check is still useful as a final sanity check:

1. Install the current stable N-1 DMG in `/Applications` and confirm `/health` reports N-1.
2. Publish N without promoting it.
3. Serve or temporarily select N through a controlled local updater test setup; do not hand-edit the production feed.
4. Trigger the update and confirm the app relaunches, the tray returns, and `/health` reports N.
5. If it hangs or fails to relaunch, do not promote the release.

The automated gates are authoritative for ordinary releases; this manual check is not a substitute for a failed CI gate.
