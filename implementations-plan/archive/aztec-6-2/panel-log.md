# Panel log

Members: Codex (`gpt-6.2-sol`), Claude (Opus 5.6), Gemini (`neon`), each at `high` where the effort can be set.

## 2026-12-22 15:35Z · close-out · merging PR #204 and PR #202

- Q2 the playground pin, PR #202: **(b) one more check before the merge**, 3 of 3, against the plan. Why: `smoke-playground.yml` runs workspace code on Vite's dev server, so nothing proves on testnet with the bundle that production serves. Codex and Claude name the testnet smoke against the production build of the published packages; Gemini names the production smoke against that build. Both run.

| Question | Options | Codex | Claude | Gemini | Decision |
|---|---|---|---|---|---|
| Q1 the close-out, PR #204 | (a) merge as it is (b) fix a named defect first (c) do not merge | b: three removed lessons are still in force | a: the gate and the records hold, and only prose is wrong | b: four removed lessons are still in force | **(b), 2 of 3**, against Claude and the plan. Why: the four lessons are true today, so pruning them for size loses them |

All three confirmed both integrity hashes against npm. Codex and Claude read the CI log and saw the published SDK prove natively; Gemini could not read it.

The four restored lessons: Wrangler's missing KV key, `.test` hosts, the XDG cache dir (Codex called this one retired, but the released 1.2.2 still ships tauri-plugin-updater 2.11), and the two Windows behaviours. Claude's finding on #192 is corrected in the plan's Outcome.

To the owner: nothing. Unconfirmed: whether a failed production check needs the owner's Cloudflare login to roll back (Claude).
