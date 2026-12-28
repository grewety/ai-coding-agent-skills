---
metadata_version: 1
artifact: proposal
change: fix-win-lease-flake-and-readme-headroom-01mayk1677kz2q8yprqmyegjmy
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/1158
---
# Proposal

## Why

A recently exited child PID can still appear live or be reused on Windows, making the stale-lease recovery fixture flaky. The README is only 14 bytes below its 15,200-byte warning threshold, leaving insufficient headroom for future changes.

## What Changes

- Select a high, valid, unallocated PID by a bounded liveness probe for the stale-owner fixture; preserve the preceding live-owner rejection and all lease checks.
- Tighten redundant README prose to at most 14,750 bytes while preserving every skill and bundle table row, version pin, link target, quick-start command and tested assertion.
- Preserve the exact 84-file test shard inventory, fixture isolation, duration parity and behavioral, security and aggregate coverage evidence.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

None. This is a test-fixture reliability and documentation-only change with no capability requirement change. `skip_specs: true` and Task-Guided execution are appropriate because the prescribed fixture method, ordered live-owner assertion and documentation invariants are binding.

## Impact

`scope_paths`:
- `openspec/changes/fix-win-lease-flake-and-readme-headroom-01mayk1677kz2q8yprqmyegjmy/**`
- `tests/delivery-operations-wave-train.mjs`
- `README.md`

No edits to `skills/**`, `.claude-plugin/marketplace.json`, `CHANGELOG.md`, the lease runner, shard weights, or test-file names. No package or skill version changes, APIs, dependencies or runtime lease behavior are intended. Existing documentation and quick-start compatibility remains intact.

## Charter boundaries and authority

Phase 1 permits only uncommitted planning artifacts. Later implementation needs matching plan approval and a separate bounded local grant; review, commits, external runs, retries, publication and closure remain subject to their own authority. Stop on material scope or invariant drift, uncertain custody, or exhausted ceilings. Read-only sandbox cannot execute shell commands or rehash external files.

Standing brief-seal ceilings: `maxMinutes: 120`, `maxReviews: 12`, token budget mode with `maxInvocationTokens: 1000000`, `maxRunTokens: 10000000`, `maxChangeTokens: 20000000`. These ceilings do not grant execution or review authority.

## Verification

Run in the linked worktree after authorized implementation:

```sh
node --test tests/delivery-operations-supervisor-runner-preclaim.test.mjs tests/documentation.test.mjs tests/release-notes.test.mjs tests/skills.test.mjs tests/claude-packaging.test.mjs tests/well-known-skills.test.mjs tests/check-candidate.test.mjs
node scripts/build-distribution.mjs
openspec validate --all --strict
node scripts/validate-openspec-metadata.mjs --require-issue
node scripts/check-candidate.mjs --base origin/main --json
```

Also verify README byte count and unchanged 84-file inventory; use appropriate native Windows targeted verification when separately authorized and available. Do not claim Windows validation from Linux results.
