---
metadata_version: 1
artifact: proposal
change: test-suite-in-process-speedup-and-hygiene-01m8ky0ahcn8q6yameqegxt4q2
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/110
---
# Proposal

## Why

The full suite spends much of its time starting cold processes and unevenly distributes expensive fixtures. Coverage and test hygiene gaps also leave replay, contention and cleanup behavior inadequately exercised.

## What Changes

- S1: Move repeated decision and replay assertions in process, eliminate redundant Git child bootstraps and exhaustive CLI loops while retaining positive and negative real-process smoke coverage.
- S2: Shard serial multi-client review scenarios and reuse isolated copies of read-only Git templates and prepared exports.
- S3: Assign fixtures using duration-weighted LPT, sanitize applicable Linux worker paths, and consolidate retired-package absence checks.
- S4: Cover Pi stream replay, stabilize finish journal contention and local-update cleanup, retire historical archive archaeology, derive version expectations from canonical sources, and align verification guidance and the existing performance requirement.
- S5: Bound immutable Git object, tree, diff and ancestry memoization and batch object reads in delivery and independent-review helpers, with live topology, environment and workspace checks; synchronize affected package and plugin versions and documentation.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `openspec-integration`: Govern comparable performance and coverage evidence, equivalence refactoring and test hygiene.

## Impact

The implementation scope covers tests, the delivery and independent-review skills, the marketplace manifest, README, docs, root AGENTS.md and the current openspec-integration spec. Root scripts, external dependencies, CLI flags and external contracts remain unchanged. Serial and cross-platform behavior remain supported. Publication and integration require separate authority.

## Goal Contract

```openspec-goal-contract
{
  "schemaVersion": 1,
  "outcome": "Deliver a faster, reliable test suite with equivalent behavioral and security coverage and current verification guidance.",
  "scope": ["tests", "skills/software-development/openspec-delivery", "skills/autonomous-ai-agents/autonomous-implementation-review", ".claude-plugin/marketplace.json", "README.md", "docs", "AGENTS.md", "openspec/specs/openspec-integration/spec.md"],
  "invariants": [
    "Preserve all security, symlink, environment-sanitization, graft/replace-ref/alternate rejection, live working-tree cleanliness, spend-cap, exact-SHA and receipt-verification guarantees; memoize only immutable full-hex-OID Git object/tree/diff/ancestry reads keyed by verified physical object-store identity after live root/topology/env checks, keep scripts/** untouched, keep each skill package at most 50 files and each script at most 65536 bytes with byte-identical low-touch-policy.mjs copies, and synchronize affected skill and plugin versions.",
    "Keep real subprocess positive and negative exit smoke tests for delivery-cli.mjs, evidence-cli.mjs, delivery-preflight.mjs, change-guard.mjs, change-workspace.mjs, next.mjs, review-candidate.mjs, run-implementer.mjs, detect-agents.mjs, validate-openspec-metadata.mjs and install-local-skills.mjs.",
    "Preserve isolated scratch roots and no shared mutable Git worktrees; preserve serial and cross-platform operation.",
    "Aggregate V8 line, branch and function coverage across scripts and skills meets or exceeds the pre-change eda0a643 baseline; review-preflight.mjs line coverage is at least 90 percent.",
    "The promoted openspec-integration spec is at most 63488 bytes."
  ],
  "nonGoals": ["Change CLI flags or external contracts", "Add third-party test runners or npm dependencies", "Unattended remote finish publication"],
  "adaptableAssumptions": ["Historical archive archaeology and duplicated literal version pins can be replaced while retaining active/archive metadata validation, export budgets and synthetic promotion coverage.", "Redundant subprocess matrices can move in process while retaining representative CLI smoke and all security guarantees."],
  "acceptance": [
    "On the same comparable 32-core Linux baseline host, full npm test wall time falls by at least 50 percent to at most 26 seconds and user plus system CPU time falls by at least 55 percent to at most 380 CPU-seconds against the 848.17 CPU-second (53.14-second wall) baseline; retain before and after full-suite and top-five slowest suite timings. Verify locally with four-core affinity (taskset -c 0-3 npm test) at most 58 seconds wall and at most 240 CPU-seconds (at least 70 percent lower CPU); observe GitHub Actions 4-vCPU CI during separately authorized finish.",
    "Capture and compare aggregate V8 line, branch and function coverage against eda0a643 before edits and establish at least 90 percent review-preflight.mjs line coverage.",
    "npm test and npm test -- --serial pass completely and repeatedly; npm run test:local-update exits zero; item55-finish-credits.test.mjs passes three consecutive stress runs.",
    "All five scope slices and the executable scenarios in the delta spec are satisfied, with no weakened guarantees; delivery 1.14.8, reviewer 0.29.6 and orchestration plugin 1.19.6 inventories and affected documentation are synchronized."
  ],
  "gates": [["openspec", "validate", "--all", "--strict"], ["npm", "run", "validate:openspec", "--", "--require-issue"], ["npm", "test"], ["npm", "run", "build"], ["npm", "run", "test:security"], ["git", "diff", "--check"]],
  "localAuthority": {"commits": true, "stop": "Stop on material drift, failed gates, exhausted budgets or the verified local outcome; publication requires separate authority."},
  "budgets": {"minutes": 30, "corrections": 3}
}
```
