---
metadata_version: 1
artifact: tasks
change: rescue-retrospective-across-mid-wave-rotations-01mawt3jh98q80vs8aexwaq9km
---

# Tasks

## 1. Preserve observations through rotation and recap

Only the Driver advances these tasks in order after charter-v1 review, frozen approval and a separate bounded execution grant. Local completion excludes integration, publication and installation.

- [x] 1.1 Deliver the private append-only ledger, exported helper and `retro-note` CLI. Test validation, sanitization, concurrent writes and stale guard refusal. Document crash recovery.
- [x] 1.2 Integrate rotation flush and carryover. Verify explicit mid-wave and strict default preflight, automatic detection, no dry-run writes, multibyte limits and safe failure before retirement.
- [x] 1.3 Merge and deduplicate all sessions in `wave-recap`. Verify counts, grouped context, explicit answer precedence, missing and malformed evidence and two-session continuity.
- [x] 1.4 Synchronize authorized mechanical companions, including only the skill version pin at `tests/delivery-operations-wave-train.mjs:539`. Check package file count, script and skill headroom, unchanged shared helpers and fixture duration parity.
- [x] 1.5 Run the gates below and obtain independent review of the exact local candidate. Record results before local completion.

Nest all new delivery cases with `await t.test(...)` inside existing `fixtureTest` blocks in the two calibrated suites. The Supervisor suite is run-only.

```sh
node --test tests/delivery-operations-briefs.test.mjs tests/delivery-operations.test.mjs tests/delivery-operations-supervisor.test.mjs tests/claude-packaging.test.mjs tests/well-known-skills.test.mjs tests/wiki-bootstrap-installers.test.mjs tests/delivery-operations-env-probe.test.mjs tests/delivery-operations-portfolio.test.mjs tests/release-notes.test.mjs tests/documentation.test.mjs
npm run build
openspec validate --all --strict
node scripts/validate-openspec-metadata.mjs --require-issue
npm run check:candidate -- --base origin/main --json
```
