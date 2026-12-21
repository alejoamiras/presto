# @alejoamiras/presto

TypeScript SDK that routes Aztec private kernel proving to a local native presto, bypassing browser WASM throttling. Zero-config — auto-detects the [Presto](../../packages/presto) desktop app on localhost, falls back to WASM if unavailable.

[![SDK](https://github.com/alejoamiras/presto/actions/workflows/sdk.yml/badge.svg)](https://github.com/alejoamiras/presto/actions/workflows/sdk.yml)
[![npm version](https://img.shields.io/npm/v/@alejoamiras/presto)](https://www.npmjs.com/package/@alejoamiras/presto)
[![npm downloads](https://img.shields.io/npm/dm/@alejoamiras/presto)](https://www.npmjs.com/package/@alejoamiras/presto)
[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)

> **Before you integrate.** Presto's app version is not an Aztec version: Presto proves with the
> `bb` release this SDK sends with every request, and fetches that `bb` on first use
> ([Presto and Aztec versions](https://github.com/alejoamiras/presto#presto-and-aztec-versions)).
> To ask users to install or connect Presto, use `<presto-banner>` from
> [`@alejoamiras/presto-banners`](https://github.com/alejoamiras/presto/tree/main/packages/banners)
> instead of designing your own prompt.

## Installation

```bash
# Aztec 6.2.0
npm install @alejoamiras/presto@6.2.0
# Aztec 6.0.0
npm install @alejoamiras/presto@6.0.0-revision.1
# Aztec v5 (5.2.0, `@aztec/*` packages)
npm install @alejoamiras/presto@5.2.0-revision.5
```

> The SDK's version mirrors the Aztec line it targets — SDK `X.Y.Z` is built against Aztec `X.Y.Z`. A bare install resolves npm `latest`, the release promoted as current-stable; `testnet` carries the newest release. `latest` can trail it, so install the version for your Aztec release by name. Native proving for Aztec v6 needs the Presto app **1.1.3 or later**: older apps cannot fetch a v6 `bb` and the SDK falls back to WASM.

The SDK ships its Aztec packages (`@aztec-labs/*` and `@aztec-foundation/*` from v6, `@aztec/*` through v5) as exact-pinned **dependencies** (not peer dependencies), so it installs standalone. When your project already depends on the same exact Aztec version — the normal case for an Aztec dApp — npm/Bun dedupe them to a single graph.

The transport and fallback policy live in [`@alejoamiras/presto-core`](../sdk-core/README.md), an
exact-pinned dependency shared with [`@alejoamiras/presto-noir`](../sdk-noir/README.md) — the
adapter for proving **any Noir circuit** (bb.js `UltraHonkBackend` surface) through the same app.
Nothing from core needs importing for Aztec proving; this package re-exports the types it uses.

## Quick Start

```typescript
import { PrestoProver } from "@alejoamiras/presto";

const prover = new PrestoProver(); // zero-config; constructing it sends nothing
prover.setForceLocal(true); // proves in WASM until the visitor connects Presto
```

Inject `prover` into your wallet through the PXE `proverOrOptions` option — see [Embedded Wallet](#embedded-wallet-browser-dapps) below. In a browser, the first request to Presto makes Chrome and Firefox ask the visitor for permission, so connect only when the visitor asks to, as shown in [Ask before you probe](#ask-before-you-probe). From then on every transaction proves natively when the [Presto](https://github.com/alejoamiras/presto/releases) desktop app is running, and falls back to in-browser WASM automatically.

### Embedded Wallet (Browser dApps)

For browser-based dApps using Aztec's embedded wallet, inject the prover via the unified `pxe` option:

```typescript
import { PrestoProver } from "@alejoamiras/presto";
import { EmbeddedWallet } from "@aztec-labs/wallets/embedded";

const prover = new PrestoProver();
prover.setForceLocal(true); // until the visitor connects, see "Ask before you probe"

const wallet = await EmbeddedWallet.create("http://localhost:8080", {
  pxe: {
    proverEnabled: true,
    proverOrOptions: prover,
  },
});
```

Once the visitor has connected Presto, every transaction sent through this wallet proves natively when the presto is available, and falls back to WASM otherwise.

## Ask before you probe

Chrome 142+ and Firefox 153+ ask the visitor before a public site first reaches an app on their
device ("Access other apps and services on this device"). `checkPrestoStatus()` and every proof are
such requests. A page that checks on load therefore shows that prompt before the visitor has done
anything, and a site asking to reach your computer the moment it opens is exactly what a careful
visitor should refuse. Ask first. The UI for every step below already exists: `<presto-banner>` from
[`@alejoamiras/presto-banners`](https://github.com/alejoamiras/presto/tree/main/packages/banners)
renders the install pitch, the connect ask and the blocked-site help, so don't design your own. Which
Aztec version Presto proves is covered in
[Presto and Aztec versions](https://github.com/alejoamiras/presto#presto-and-aztec-versions).

1. **Keep the prover local.** `setForceLocal(true)` proves in WASM and sends nothing to Presto.
   Constructing a prover sends nothing either.
2. **Read the stored decision on load.** `loopbackPermission()` never prompts and never contacts
   Presto. It returns `"granted" | "prompt" | "denied" | "unsupported"`. Only `granted` may connect
   without a click.
3. **Offer a Connect button that explains the prompt before the browser shows it.** Suggested copy:
   > **Connect Presto?** Presto proves on your computer, much faster than this tab can. To reach it,
   > your browser will ask for permission to connect to apps on this device. This site only uses that
   > permission to talk to Presto, and you can turn it off in your browser's site settings.

   Use "may ask" when the decision reads `unsupported` (Safari, older browsers): the browser may not
   prompt at all.
4. **On the click**, turn force-local off and check status. The browser may prompt now.
5. **Watch the decision.** `watchLoopbackPermission()` reports a late answer to the prompt, a
   site-settings edit, or a decision made in another tab. On `denied`, or on `prompt` after a grant
   (the visitor reset it), force local again and ignore any check still in flight.
6. **Re-read before each proof** where the browser cannot report changes.

[`examples/consent.ts`](https://github.com/alejoamiras/presto/blob/main/packages/sdk/examples/consent.ts)
does all six; the SDK's tests run it, and this block is that file:

```typescript
import {
  type LoopbackPermissionState,
  loopbackPermission,
  type PrestoProver,
  type PrestoStatus,
  watchLoopbackPermission,
} from "@alejoamiras/presto";

/** "ask": offer Connect. "blocked": explain how to allow this site again. Otherwise a status check. */
export type PrestoView = "ask" | "blocked" | PrestoStatus;

/**
 * Keeps `prover` away from Presto until the visitor opts in, and reports what to show. Call
 * `connect()` only from a click that first says the browser may ask to let this site reach apps on
 * this device, and `beforeProving()` before each proof.
 */
export async function askBeforeConnecting(prover: PrestoProver, show: (view: PrestoView) => void) {
  prover.setForceLocal(true); // before the first await, so no proof goes native while this starts
  let consented = false; // the visitor clicked Connect, or the browser reports "granted"
  let granted = false; // "granted" seen since then, so a later "prompt" means it was reset
  let epoch = 0; // bumped on revocation: a check that started earlier is dropped

  /** Follows the browser's decision. Returns true for a grant not seen before, which needs a check. */
  function apply(state: LoopbackPermissionState): boolean {
    const newGrant = state === "granted" && !granted;
    if (state === "granted") consented = granted = true;
    else if (state === "denied" || (state === "prompt" && granted)) {
      if (consented) epoch++;
      consented = granted = false;
    }
    prover.setForceLocal(!consented);
    if (!consented) show(state === "denied" ? "blocked" : "ask");
    return newGrant;
  }

  let lastCheck: Promise<void> = Promise.resolve();
  function check() {
    lastCheck = (async () => {
      const started = epoch;
      const status = await prover.checkPrestoStatus({ forceRefresh: true }); // the browser may ask now
      if (epoch !== started) return;
      const newGrant = apply(await loopbackPermission()); // records the answer given at the prompt
      if (epoch !== started || !consented) return;
      if (newGrant && !status.available) return check(); // granted after this probe failed
      show(status);
    })();
    return lastCheck;
  }

  async function sync(state: LoopbackPermissionState) {
    if (!apply(state)) return;
    await lastCheck; // a forced check joins a probe already in flight, whose answer predates this grant
    if (consented) await check(); // allowed earlier, in site settings, or in another tab
  }

  async function connect() {
    const state = await loopbackPermission(); // never prompts, never contacts Presto
    if (state === "denied") return void apply(state);
    consented = true;
    granted = state === "granted";
    await check();
  }

  /** Catches a reset or a grant in browsers that report no changes. */
  const beforeProving = async () => sync(await loopbackPermission());

  const stop = await watchLoopbackPermission((state) => void sync(state));
  await sync(await loopbackPermission());
  return { connect, beforeProving, stop };
}
```

Wire it to your UI:

```typescript
const prover = new PrestoProver(); // pass this same instance to your wallet
const presto = await askBeforeConnecting(prover, (view) => {
  if (view === "ask") showConnectButton(); // with the explanation above
  else if (view === "blocked") showSiteSettingsHelp();
  else renderPrestoStatus(view); // a PrestoStatus
});
connectButton.addEventListener("click", () => presto.connect());
// Before sending each transaction:
await presto.beforeProving();
```

`"blocked"` means the visitor blocked this site: show how to allow it again in site settings (Chrome
calls the toggle **Apps on device**), then call `connect()`. With
[`@alejoamiras/presto-banners`](../banners/README.md), `banner.state = "connect"` renders the ask,
`"permission-blocked"` the help, and `banner.status = view` the rest.

Known limits: permission reads are asynchronous, so a decision that changes while one is in flight
can be applied out of order. The view can then stay stale even across later reads, until the visitor
clicks Connect again (`connect()` re-checks and repaints), and a request may meet the browser's
prompt again. The browser still decides every request, so a site it blocks is never reached.

## API Reference

### `PrestoProver`

The main class. Extends `BBLazyPrivateKernelProver` from `@aztec-labs/bb-prover`.

```typescript
const prover = new PrestoProver(options?: PrestoProverOptions);
```

| Method | Returns | Description |
|--------|---------|-------------|
| `checkPrestoStatus(options?)` | `Promise<PrestoStatus>` | Probe the presto's health endpoint. `{ forceRefresh: true }` bypasses a settled cached status but still joins a current probe. |
| `setPrestoConfig(config)` | `void` | Update connection and transport policy. Resets cached protocol/status. |
| `setOnPhase(callback)` | `void` | Register a phase transition callback for UI animation. |
| `createChonkProof(steps)` | `Promise<ChonkProofWithPublicInputs>` | Generate a proof — routes to presto or falls back to WASM. |
| `setForceLocal(force)` | `void` | Prove in WASM and send nothing to Presto. Use it until the visitor connects ([Ask before you probe](#ask-before-you-probe)). Does not gate `checkPrestoStatus()`. |

### `PrestoProverOptions`

```typescript
interface PrestoProverOptions {
  simulator?: CircuitSimulator;  // Defaults to lazy-loaded WASMSimulator
  presto?: PrestoConfig;
  onPhase?: (phase: PrestoPhase, data?: PrestoPhaseData) => void;
}

interface PrestoStatusCheckOptions {
  forceRefresh?: boolean;
}
```

### `PrestoConfig`

```typescript
interface PrestoConfig {
  port?: number;       // HTTP port. Default: 59833
  httpsPort?: number;  // HTTPS port. Default: 59834
  host?: string;       // Host — must be loopback. Default: "127.0.0.1"
  httpsOnly?: boolean; // Never send /prove or a witness over HTTP. Browser default: true; server default: false
  allowInsecureDowngrade?: boolean; // Permit later plaintext retry when httpsOnly is false. Default: false
}
```

### `PrestoStatus`

Returned by `checkPrestoStatus()`. A **discriminated union** on `available` — narrow on `available`
first (and on `reason` for the unavailable cases) so you only access fields valid for that state. (The
prior flat interface let illegal field combinations typecheck; this is the post-Q12 shape — see
[MIGRATION.md](./MIGRATION.md).)

```typescript
type PrestoStatus =
  | {
      available: true;
      needsDownload: boolean;        // must download the bb release the SDK sends before proving
      nativeAztecVersion?: string;   // from /health (single-version protocol)
      availableVersions?: string[];  // cached versions (multi-version protocol)
      sdkAztecVersion?: string;
      appVersion?: string;
      apiVersion?: number;
      schemes?: readonly string[];   // proving schemes served ("chonk", "ultra_honk"); absent on an app older than 1.1.0
      versions?: readonly { aztecVersion: string; bbVersion: string }[]; // cached bb releases, the same string under both keys (detailed body only)
      protocol: PrestoProtocol; // "http" | "https"
    }
  | { available: false; reason: "offline"; sdkAztecVersion?: string }
  | { available: false; reason: "permission-blocked"; sdkAztecVersion?: string }
  | {
      available: false;
      reason: "secure-connection-unavailable";
      diagnosis:
        | "https-disabled"
        | "tls-or-trust-failure"
        | "presto-reachable"
        | "unconfirmed";
      sdkAztecVersion?: string;
    }
  | { available: false; reason: "error"; sdkAztecVersion?: string; protocol: PrestoProtocol }
  | {
      available: false;
      reason: "version-mismatch";
      nativeAztecVersion: string;
      sdkAztecVersion?: string;
      protocol: PrestoProtocol;
    };
```

`permission-blocked` means the browser explicitly reports that this origin's loopback-network permission
is denied; it does **not** mean the presto is installed or healthy. It has no `protocol` because
neither endpoint answered. Use a forced refresh after the user changes the site permission:

```typescript
const status = await prover.checkPrestoStatus({ forceRefresh: true }); // after the user connects
```

The refresh preserves the endpoint configuration, protocol pin, HTTPS history, and an existing
same-generation probe. Results, including `permission-blocked`, otherwise use the normal ten-second
status cache.

`secure-connection-unavailable` means HTTPS could not establish a connection and the current policy
will not send private proving data over HTTP. The SDK then performs at most one bounded HTTP
`GET /health` diagnostic. It sends no witness, never calls HTTP `/prove`, never pins HTTP, and never
makes that endpoint eligible for proving. The diagnosis is best-effort:

| Diagnosis | Meaning | Suggested recovery |
|-----------|---------|--------------------|
| `https-disabled` | A detailed Presto health response says HTTPS is disabled | Open Presto from the tray, open Settings, and enable **Encrypted Connection** |
| `tls-or-trust-failure` | Presto advertises HTTPS, but the browser could not connect securely | Re-run certificate setup in Presto Settings, then restart the affected browser if required |
| `presto-reachable` | A privacy-limited health response confirms Presto is reachable | Enable/check **Encrypted Connection**; approval gating prevents a more exact diagnosis |
| `unconfirmed` | The diagnostic failed, was blocked, or did not match Presto's health contract | Ensure Presto is installed and running, then check Encrypted Connection and browser permissions |

Keep Local Network Access recovery separate: an explicit permission denial is
`permission-blocked`, not a secure-connection diagnosis.

> **Origin approval affects `/health` detail.** Before the user approves your dApp's origin in the
> presto popup, `/health` returns a *minimal* body, so `needsDownload` / `availableVersions` /
> `nativeAztecVersion` may be absent (and `needsDownload` can read `false` even though `bb` will
> download on first use). After the user clicks **Allow**, the full status is reported. Proving works
> in both cases — an unapproved-origin proof triggers an on-demand `bb` download rather than surfacing
> the hint up front. (Applies to prestos from the 2026-06 security-hardening release onward.)

### `PrestoProtocol`

```typescript
type PrestoProtocol = "http" | "https";
```

### `PrestoPhase`

```typescript
type PrestoPhase =
  | "detect" | "secure-connection-unavailable" | "serialize" | "transmit" | "proving"
  | "proved" | "receive" | "fallback" | "downloading" | "denied" | "version-mismatch";
```

### `PrestoPhaseData`

```typescript
interface PrestoPhaseData {
  durationMs: number;  // Actual proving duration in milliseconds
}
```

## How It Works

```
1. detect       SDK probes the configured loopback health endpoint
2. serialize    Execution steps serialized to msgpack
3. transmit     POST /prove with x-aztec-version header
4. proving      Presto runs bb binary natively
5. proved       Proof returned with x-prove-duration-ms header
6. receive      SDK deserializes proof buffer
```

If browser HTTPS cannot connect at step 1, the SDK reports
`secure-connection-unavailable`, emits `"secure-connection-unavailable"` immediately before
`"fallback"`, and proves via WASM instead. This condition does not throw and HTTP proving is not
activated automatically. Other unreachable cases continue to emit `"fallback"` and use WASM.

If the user denies your site at step 3 (or authorization times out), the SDK emits `"denied"` → `"fallback"` and falls back to WASM automatically. Use the `onPhase` callback to show a hint like "Approve in the Presto app for faster proving". If the presto refuses this SDK's Aztec version (`403 version_not_allowed`), you get `"version-mismatch"` → `"fallback"` instead.

**When proving throws.** The presto is an optimisation, so recognised failures — a denial, a version mismatch, an authorization cooldown, capacity/transient errors (408/413/429/503, and `500 prove_failed`), and a failed `bb` download (`500 download_failed`, logged as `download-failed` through LogTape under the `["presto"]` category) — all degrade to WASM silently. What DOES throw — surfaced as a typed [`PrestoHttpError`](https://github.com/alejoamiras/presto) (`.status`, `.code`) instead of masked as "slow but working" — is a `400` misconfiguration (`invalid_version`/`invalid_origin`), a `500` with an **unrecognised** code, or any other unexpected status. Note the degrade set is matched by status, not exhaustively by code: **every** `403` and **every** `408`/`413`/`429`/`503` falls back regardless of its `code`, so only genuinely unexpected responses reach your `catch`. Catch it if you integrate against a specific presto version:

```ts
import { PrestoHttpError } from "@alejoamiras/presto";
// after the user connects
try { await prover.createChonkProof(steps); }
catch (e) { if (e instanceof PrestoHttpError) { /* e.status, e.code */ } }
```

`checkPrestoStatus()` additionally surfaces the presto's `appVersion` and `apiVersion` on an available result, plus `schemes` (the proving schemes its routes serve — `chonk` for `/prove`, `ultra_honk` for `/prove/ultra-honk`) and, once the origin is approved, `versions` (the cached `bb` releases; `aztecVersion` and `bbVersion` carry the same bb.js version, under historical names). A presto that predates the scheme list omits `schemes`; `PrestoProver` treats that as `chonk` only.

## Configuration

### Default Ports

| Protocol | Port | Use Case |
|----------|------|----------|
| HTTP | 59833 | Server-side clients by default; witness-free browser diagnosis; explicit browser session fallback |
| HTTPS | 59834 | Default private proving transport in browsers |

### Protocol policy (HTTP vs HTTPS)

Browser page and Web Worker instances default to `httpsOnly: true`. They probe HTTPS normally,
including one bounded startup retry. A healthy response pins HTTPS for `/prove`. An HTTPS response
that is non-`2xx`, malformed, foreign, or version-incompatible retains its existing `error` or
`version-mismatch` classification; only a connection failure triggers the witness-free HTTP
diagnostic described above.

Node, Bun, and SSR instances default to `httpsOnly: false` for compatibility with the TLS-free
headless CI server. In that mode the existing dual probe prefers a healthy HTTPS endpoint and may
select HTTP when HTTPS has never worked. An explicit option overrides the environment, and
`PRESTO_HTTPS_ONLY` overrides the runtime default.

Once HTTPS has answered successfully at an endpoint, the preference becomes a commitment: the SDK
does not quietly re-pin HTTP if HTTPS later disappears. Changing the configured address resets that
history; changing only a policy flag does not.

The pinned protocol also drives the subsequent `/prove` request. If a pinned-HTTPS `/prove` later
fails at the network layer (trust removed, listener stopped), the SDK falls back to WASM rather than
retrying the same private witness over plaintext HTTP — **once HTTPS has worked at an endpoint, the
SDK will not downgrade it.** Any local account can bind `127.0.0.1:59833`, and the health-contract
check is collision resistance rather than authentication, so that plaintext retry was reachable by a
different user on the same machine. A deliberate HTTP opt-in must set both policy flags as described
below.

**Every connection setting is validated at runtime, not just by its type.** TypeScript types are
erased at runtime, so a value that arrives from JSON, an env var, or plain JavaScript is whatever it
is — and `/prove` carries the private witness, so a setting that re-points the URL sends it off the
machine.

- `host` is parsed with `URL` and rejected if it carries a port, path, query, fragment, or
  credentials, or resolves anywhere but `127.0.0.0/8`, `::1`, or `localhost`. The presto's CA is
  name-constrained to loopback, so a remote host could not present a certificate this SDK's trust
  model would accept anyway.
- `port` and `httpsPort` must be integers in 1–65535. A string here is not harmless: `"80@evil.com"`
  turns `http://127.0.0.1:80@evil.com/prove` into an authority of `evil.com`, with `127.0.0.1`
  demoted to a username — past the host check entirely.
- `httpsOnly` and `allowInsecureDowngrade` must be actual booleans. `"false"` is truthy, so coercing
  it would switch the opt-out **on** via a value that reads as off.

A rejected setting throws and changes nothing at all — the transport is left exactly as it was,
including its cached status and negotiated protocol.

**Private transport policy (`httpsOnly`).** Browser dApps get this policy by default. An
unreachable/untrusted HTTPS presto (or a mid-proof network failure) degrades to WASM rather
than sending the witness over plaintext.

```typescript
const prover = new PrestoProver({ presto: { httpsOnly: true } });
```

> **What `httpsOnly` does and doesn't guarantee.** It guarantees no private proving payload and no
> `/prove` request is ever sent over HTTP. After an HTTPS connection failure, the SDK may send one
> witness-free HTTP `GET /health` diagnostic under the same timeout, response-size, redirect, host,
> CORS, and health-shape protections. That response can only improve the diagnosis; it cannot select
> HTTP for proving. TLS + the name-constrained local CA authenticate that the endpoint presented a
> certificate your browser trusts for `127.0.0.1`. It is **not** cryptographic pairing with a
> specific presto install: any same-machine process that obtained a browser-trusted certificate
> for localhost and squats the HTTPS port is past this line. The health-contract check is collision
> resistance against accidental squatters, not authentication of a deliberate one.

### Environment Variables

| Variable | Default | Description |
|----------|---------|-------------|
| `PRESTO_PORT` | `59833` | Override the HTTP port |
| `PRESTO_HTTPS_PORT` | `59834` | Override the HTTPS port |
| `PRESTO_HTTPS_ONLY` | Browser: `true`; Node/Bun/SSR: `false` | `1`/`true` or `0`/`false` overrides the runtime default |
| `PRESTO_ALLOW_INSECURE_DOWNGRADE` | `false` | `1`/`true` → after a healthy HTTPS endpoint fails mid-proof, allow the plaintext HTTP retry |

### Programmatic Configuration

```typescript
const prover = new PrestoProver({
  presto: { port: 51337, host: "127.0.0.1" },
});

// Or update later
prover.setPrestoConfig({ port: 51337 });
```

### Explicit HTTP fallback for the current session

A browser dApp may offer HTTP only after an informed user confirmation. Apply the choice to the
current prover instance, then force-refresh status:

```typescript
prover.setPrestoConfig({
  httpsOnly: false,
  allowInsecureDowngrade: true,
});
await prover.checkPrestoStatus({ forceRefresh: true }); // after the user connects
```

Use a warning such as: “HTTP can expose private proving data to another local user or process. Use
it only if you accept this risk for the current tab.” Do not store the decision in local storage,
cookies, URL parameters, or desktop configuration. A reload or new `PrestoProver` restores the
browser HTTPS-only default. There is intentionally no production `?httpsOnly=false` switch.

## Phase Callbacks

Register a callback to animate proof progress in your UI:

```typescript
const prover = new PrestoProver({
  onPhase: (phase, data) => {
    console.log(`Phase: ${phase}`, data);
  },
});
```

| Phase | Meaning |
|-------|---------|
| `detect` | Probing presto health endpoint |
| `secure-connection-unavailable` | HTTPS could not connect; emitted immediately before WASM `fallback` |
| `serialize` | Serializing execution steps to msgpack |
| `transmit` | Sending proof request to presto |
| `proving` | Presto (or WASM fallback) is proving |
| `proved` | Proof complete — `data.durationMs` has the timing |
| `downloading` | Presto is downloading the `bb` release this SDK sends |
| `receive` | Deserializing proof from response |
| `fallback` | Presto unavailable, falling back to WASM |
| `denied` | User denied this site access to the presto (403) — falling back to WASM |
| `version-mismatch` | Presto refused this SDK's Aztec version (403) — falling back to WASM |

## Browser Compatibility

| Browser | Works | Notes |
|---------|-------|-------|
| Chrome | Yes* | Uses trusted HTTPS by default; Chrome 142+ shows a Local Network Access permission prompt (see below) |
| Firefox | Yes* | Uses trusted HTTPS by default; Firefox 153+ enables Local Network Access prompting by default (see below) |
| Safari | Yes* | Requires Encrypted Connection (HTTPS) in the presto app |

All browsers require a trusted [Encrypted Connection
(HTTPS)](../presto/README.md#encrypted-connection-https) for native proving by default. Chrome
and Firefox can use HTTP only after the dApp obtains explicit, session-scoped consent. Safari may
block the HTTP diagnostic and fallback entirely when the dApp itself is served over HTTPS.

### Browser Local Network Access (Chrome 142+, Firefox 153+)

Current Chrome and Firefox gate requests from a public website to loopback addresses behind a **Local Network Access permission prompt**. Chrome introduced the prompt in 142 and split it into `local-network` and `loopback-network` permissions in 145; Firefox enables its corresponding protection by default in 153. This applies to the SDK's health probe and prove requests:

- If the user **allows**, the HTTPS path can proceed.
- If the browser's permission state is explicitly **denied**, status is `{ available: false, reason: "permission-blocked" }`; proving still falls back to WASM. Under the browser HTTPS-only default, a prompt that remains open, is dismissed without a persisted denial, or cannot be queried is inconclusive and normally appears as `secure-connection-unavailable` with `diagnosis: "unconfirmed"`.
- The usual recovery is to open the site's permissions beside the address bar, allow local network or device access, then call `checkPrestoStatus({ forceRefresh: true })`. This is not guaranteed: managed policy may require an administrator, and an iframe may need top-level access or an appropriate Permissions Policy delegation.

Because the first request prompts, never check status or prove on page load before the visitor
asks to connect; see [Ask before you probe](#ask-before-you-probe).

The SDK adds `targetAddressSpace: "loopback"` to supported plaintext Fetch requests. That declares
intent so supporting browsers can apply their mixed-content/LNA flow; it does **not** grant or bypass permission.
The gate is about the destination address space, not the scheme, so HTTPS is not an escape hatch.

## Security: local service discovery is shape-matched, not authenticated

The SDK discovers the presto by probing fixed loopback ports and accepting any `/health`
response matching `{"status":"ok","api_version":1}`. That is a **shape check, not server
authentication**: while the presto app is *not running*, any local process can bind the port,
answer the probe, and receive whatever your dApp sends to `/prove` (the witness data). This
inherits from the unauthenticated-localhost-service model every browser extension and dev tool
shares; it is documented as an accepted trust boundary in the project's
[security model](../../docs/SECURITY_MODEL.md#2-accept-unauthenticated-loopback-discovery-and-explicit-plaintext-proving).

Practical guidance for integrators:

- **Run the presto** — and keep Encrypted Connection enabled and trusted.
- **Prefer the encrypted path**: when HTTPS mode is enabled in the presto app, its TLS
  leaf certificate chains to a name-constrained local CA and its private key is stored owner-only,
  so another *user* on a shared machine cannot impersonate the HTTPS endpoint by merely squatting
  the port. Same-user malware is out of scope for any localhost service.
- Browser SDK instances are HTTPS-only by default. The only automatic HTTP request after an HTTPS
  connection failure is the witness-free liveness diagnostic; it can never lead to HTTP `/prove`.
- If a dApp offers plaintext proving, require informed consent and set both `httpsOnly: false` and
  `allowInsecureDowngrade: true` only on the current prover instance.

## Version Compatibility

The SDK sends the `bb` release it proves with, its exact `@aztec-foundation/bb.js` pin, as the `x-aztec-version` header on prove requests. The presto uses it to select (or download) the matching `bb` binary, so no manual version matching is needed. Since Aztec 6.0.0-rc.3 that number can differ from the `@aztec-labs/*` one; the header and `status.sdkAztecVersion` keep their historical names. The SDK reads the version from its own manifest, so an override, alias or forced dedupe that gives `@aztec-labs/bb-prover` a different bb.js is unsupported: Presto would still prove with the pinned release.

## Claude Code Skill

This SDK ships with a [Claude Code](https://claude.com/claude-code) skill at `.claude/skills/presto/`. If you're using Claude Code in a project that depends on this SDK, the `/presto` slash command gives Claude full context on the integration patterns — EmbeddedWallet wiring, phase callbacks, Safari compatibility, Vite config, and more.

To use it in your own project, copy the skill directory:

```bash
mkdir -p .claude/skills
cp -r node_modules/@alejoamiras/presto/.claude/skills/presto .claude/skills/
```

Then use `/presto` in Claude Code for guided integration.

## Development

```bash
bun run --cwd packages/sdk build   # Build the SDK
bun run --cwd packages/sdk test:unit   # Run unit tests
bun run --cwd packages/sdk test:lint   # Typecheck
bun run --cwd packages/sdk test:e2e    # Run e2e tests (requires local Aztec sandbox)
```

## License

[MIT](LICENSE). All four `@alejoamiras/presto*` npm packages are MIT. The Presto desktop app and the rest of the repository are AGPL-3.0-only; the [repository README](https://github.com/alejoamiras/presto#license) explains the split.
