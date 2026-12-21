import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import type {
  LoopbackPermissionState,
  PrestoPhase,
  PrestoProtocol,
  PrestoStatusCheckOptions,
  SecureConnectionDiagnosis,
} from "../index.js";
import * as sdk from "../index.js";

// F-05 — doc-sync guard. Pins the published contract so source ↔ barrel ↔ docs can't silently drift
// again: the README had documented the obsolete *flat* `PrestoStatus`, `PrestoProtocol` was
// missing from the barrel (so a documented import failed), and `setForceLocal` + the `denied` phase
// were undocumented.

const read = (rel: string) => readFileSync(fileURLToPath(new URL(rel, import.meta.url)), "utf8");

describe("public contract (F-05 doc-sync guard)", () => {
  test("barrel exports the runtime + type surface", () => {
    expect(typeof sdk.PrestoProver).toBe("function");
    // B7: the typed error + the api-version constant are runtime values on the barrel.
    expect(typeof sdk.PrestoHttpError).toBe("function");
    expect(sdk.PRESTO_API_VERSION).toBe(1);
    expect(typeof sdk.loopbackPermission).toBe("function");
    expect(typeof sdk.watchLoopbackPermission).toBe("function");
    const permission: LoopbackPermissionState = "prompt";
    expect(permission).toBe("prompt");
    // Typed consts force the type-only barrel exports to resolve — dropping one from the barrel
    // (how PrestoProtocol went missing) becomes a `tsc --noEmit` compile error right here.
    const protocol: PrestoProtocol = "https";
    const phase: PrestoPhase = "proving";
    // B7: pins the new `version-mismatch` phase into the barrel's type surface.
    const versionPhase: PrestoPhase = "version-mismatch";
    const securePhase: PrestoPhase = "secure-connection-unavailable";
    const diagnosis: SecureConnectionDiagnosis = "tls-or-trust-failure";
    const statusOptions: PrestoStatusCheckOptions = { forceRefresh: true };
    expect(protocol).toBe("https");
    expect(phase).toBe("proving");
    expect(versionPhase).toBe("version-mismatch");
    expect(securePhase).toBe("secure-connection-unavailable");
    expect(diagnosis).toBe("tls-or-trust-failure");
    expect(statusOptions.forceRefresh).toBe(true);
  });

  test("README documents the discriminated union, not the obsolete flat interface", () => {
    const readme = read("../../README.md");
    expect(readme).not.toContain("interface PrestoStatus {");
    expect(readme).toContain('reason: "offline"');
    expect(readme).toContain('reason: "permission-blocked"');
    expect(readme).toContain("forceRefresh: true");
    expect(readme).toContain("setForceLocal");
  });

  test("README + MIGRATION + packaged SKILL install the version built for the pinned Aztec", () => {
    const { dependencies } = JSON.parse(read("../../package.json"));
    for (const doc of ["README.md", "MIGRATION.md", ".claude/skills/presto/SKILL.md"]) {
      expect(read(`../../${doc}`)).toContain(
        `npm install @alejoamiras/presto@${dependencies["@aztec-labs/stdlib"]}`,
      );
    }
  });

  test("README + SKILL phase tables both document the `denied` phase", () => {
    expect(read("../../README.md")).toContain("`denied`");
    expect(read("../../.claude/skills/presto/SKILL.md")).toContain("`denied`");
  });

  test("README + SKILL document the B7 surface (typed error, version-mismatch) and NOT peer-deps", () => {
    const readme = read("../../README.md");
    const skill = read("../../.claude/skills/presto/SKILL.md");
    // The typed error + the new phase must be documented in BOTH (F14 doc-sync).
    for (const doc of [readme, skill]) {
      expect(doc).toContain("PrestoHttpError");
      expect(doc).toContain("version-mismatch");
    }
    // F13 verdict is KEEP DEPS — the docs must NOT claim peer-dependency semantics the manifest doesn't
    // have (they used to name Aztec packages as peer dependencies).
    expect(readme).not.toContain("Peer dependency");
    expect(skill).not.toContain("Peer dependency");
  });

  test("README + MIGRATION + packaged SKILL document permission-blocked and forced Retry", () => {
    for (const doc of [
      read("../../README.md"),
      read("../../MIGRATION.md"),
      read("../../.claude/skills/presto/SKILL.md"),
    ]) {
      expect(doc).toContain("permission-blocked");
      expect(doc).toContain("forceRefresh: true");
    }
  });

  test("README + MIGRATION + packaged SKILL document secure recovery and session-only HTTP consent", () => {
    for (const doc of [
      read("../../README.md"),
      read("../../MIGRATION.md"),
      read("../../.claude/skills/presto/SKILL.md"),
    ]) {
      expect(doc).toContain("secure-connection-unavailable");
      expect(doc).toContain("tls-or-trust-failure");
      expect(doc).toContain("httpsOnly: false");
      expect(doc).toContain("allowInsecureDowngrade: true");
      expect(doc).toContain("forceRefresh: true");
    }
  });

  test("MIGRATION references PrestoProtocol + the typed error, and SHIPS in the tarball (F15)", () => {
    const migration = read("../../MIGRATION.md");
    expect(migration).toContain("PrestoProtocol");
    expect(migration).toContain("PrestoHttpError");
    expect(migration).toContain("source-breaking for exhaustive TypeScript switches");
    expect(migration).toContain('reason: "permission-blocked"');
    // F15: MIGRATION.md must be in `files` — otherwise npm never packs it and consumers never see it.
    const pkg = JSON.parse(read("../../package.json"));
    expect(pkg.files).toContain("MIGRATION.md");
    expect(pkg.files).toEqual(expect.arrayContaining(["!src/**/*.test.ts", "!src/test-setup.ts"]));
  });

  test("README + packaged SKILL teach asking before the first request, and AGENTS.md ships", () => {
    for (const doc of [read("../../README.md"), read("../../.claude/skills/presto/SKILL.md")]) {
      expect(doc).toContain("Ask before you probe");
      expect(doc).toContain("loopbackPermission");
      expect(doc).toContain("watchLoopbackPermission");
    }
    expect(read("../../AGENTS.md")).toContain(".claude/skills/presto/SKILL.md");
    expect(JSON.parse(read("../../package.json")).files).toContain("AGENTS.md");
  });
});

test("agent-facing openings carry the Aztec version model and presto-banners", () => {
  const readme = read("../../README.md");
  const skill = read("../../.claude/skills/presto/SKILL.md");
  const section = (doc: string, heading: string) =>
    doc.split(`\n## ${heading}\n`)[1]?.split("\n## ")[0] ?? "";
  const lead = (doc: string) => doc.split("\n## ")[0] ?? "";
  for (const opening of [
    lead(readme),
    section(readme, "Ask before you probe"),
    lead(read("../../AGENTS.md")),
    section(skill, "Key facts"),
  ]) {
    expect(opening).toContain("github.com/alejoamiras/presto#presto-and-aztec-versions");
    expect(opening).toContain("@alejoamiras/presto-banners");
  }
});
