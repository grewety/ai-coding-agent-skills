---
metadata_version: 1
artifact: proposal
change: openspec-policy-context-git-maintenance-race-fix-01mb5nwcv90r09nqbeqrg1gb3e
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/1277
---
# Keep policy-context fixture snapshots deterministic

## Why

The brief reports three Git 2.55 Linux failures. Detached maintenance after a fixture commit can remove `maintenance.lock` between enumeration and inspection or change directory timestamps. Either event can fail the read-only check independently of the command under test.

## What Changes

- Call the existing `configureFixtureGit(repo)` immediately after successful initialization, before the first commit.
- Verify both local settings and demonstrate that real edits, staging and HEAD changes still fail snapshot equality.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `openspec-planning-and-freeze` adds a fixture isolation scenario to “Inspect effective review policy by phase” while preserving the read-only guarantee.

## Impact

Only disposable test repositories change. Runtime behavior, dependencies, installation, distribution and verification instructions remain compatible. The current spec stays untouched until authorized archive synchronization.

## Goal Contract

Phase 1 permits uncommitted drafts under `openspec/changes/openspec-policy-context-git-maintenance-race-fix-01mb5nwcv90r09nqbeqrg1gb3e/**` and the private handover. The implementation scope below applies only after separate authorization. The brief ceilings are 120 minutes, 12 reviews, four rounds and 20 packets. Unlimited budget mode grants no spend or override of integrated policy.

```openspec-goal-contract
{
  "schemaVersion": 1,
  "outcome": "Make policy-context snapshot comparisons deterministic on Linux, macOS and Windows while detecting real repository and delivery state mutations.",
  "scope": [
    "tests/openspec-policy-context.test.mjs",
    "openspec/specs/openspec-planning-and-freeze/spec.md"
  ],
  "invariants": [
    "Reuse configureFixtureGit(repo) immediately after git init and before any commit. Preserve GIT_CONFIG_GLOBAL and GIT_CONFIG_NOSYSTEM isolation and leave enclosing checkouts untouched.",
    "Keep full snapshot(root) equality for working files, index, HEAD, refs and all OPENSPEC_DELIVERY_* paths. Preserve names, modes, timestamps, file digests and filesystem errors."
  ],
  "nonGoals": [
    "No changes to delivery-cli.mjs, the shared Git helper, AGENTS.md, shard tooling, weights, inventory, CI or the wave-train tests under #1276."
  ],
  "adaptableAssumptions": [
    "The tracked fixture file and repetition count may vary if each mutation has independent evidence."
  ],
  "acceptance": [
    "Read back maintenance.auto=false and gc.auto=0 locally in the initialized fixture.",
    "Prove that a working file edit, staging and a HEAD switch each break equality against their own baseline and change the expected file digest.",
    "Pass repeated serial and concurrent suite runs without maintenance.lock ENOENT or directory mtimeMs drift. Record Git versions and distinguish local evidence from Git 2.55+ native CI results."
  ],
  "gates": [
    ["node", "--test", "tests/openspec-policy-context.test.mjs"],
    ["node", "--test", "tests/documentation.test.mjs"],
    ["npm", "run", "build"],
    ["openspec", "validate", "--all", "--strict"],
    ["npm", "run", "validate:openspec", "--", "--require-issue"],
    ["npm", "run", "check:candidate", "--", "--base", "origin/main", "--json"]
  ],
  "localAuthority": {
    "commits": false,
    "stop": "Stop after strict draft validation and private handover. Require separate approval and grant before execution. Stop on scope drift, uncertain custody, gate failure or exhausted ceilings."
  },
  "budgets": {"minutes": 120, "corrections": 3}
}
```
