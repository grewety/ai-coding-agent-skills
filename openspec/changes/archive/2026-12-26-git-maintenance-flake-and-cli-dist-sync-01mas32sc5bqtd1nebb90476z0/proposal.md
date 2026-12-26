---
metadata_version: 1
artifact: proposal
change: git-maintenance-flake-and-cli-dist-sync-01mas32sc5bqtd1nebb90476z0
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/1061
---

## Why

Background Git maintenance can remove a lock while a test reads or removes its vault. The npm CLI imports a generated skill tree that can lag behind a source build. Git also reports a linked dependency directory as an unrelated archive change because the ignore rule matches directories only.

## What Changes

- Disable automatic maintenance and garbage collection in eligible disposable working and bare destinations created by `git init` or `git clone`.
- Refresh the CLI payload on the normal build and verify its complete contents against the canonical package on build and pack.
- Ignore the dependency link by name and exercise the real archive guard in a linked worktree.

## Capabilities

No new or modified capabilities. `scope_specs: none` covers repository tooling and fixture reliability. Use `skip_specs: true` without delta files.

## Impact and scope_paths

The contract's scope array lists the exact implementation paths. Within `packages/delivery-wiki-cli/` only the packer needs edits. The existing supply-chain suite is `tests/ci-supply-chain.test.mjs`, not the brief's `scripts/` path. The lifecycle suite owns both archive and dependency-link tests. Additional fixture edits cover disposable initialization and clone destinations. Preserve the minimal Git configurations used by immutable-store and review snapshot tests. Keep `tests/openspec-integration.test.mjs` and `tests/review-direct-fixture.mjs` unchanged while retaining their regression suites in the verification gate.

Sibling #1060 (`wave-headroom-near-miss-01maqtbb00nbjvgsmtsjbtqa97`) owns the skill, references and package version. Supervisor coordination treats `tests/wiki-bootstrap-installers.test.mjs` as a `parallel_companions` path. Limit edits there to maintenance suppression at disposable `git init` calls. Leave every version string, including `1.39.3`, untouched. The Supervisor owns the `PROJECT.md` rebase/union-merge procedure at finish. Keep parity checks in the supply-chain suite and stop on any additional overlap.

Update `CONTRIBUTING.md` and `scripts/AGENTS.md` to document how `npm run build` refreshes and verifies `packages/delivery-wiki-cli/dist/` alongside the distribution. Preserve public commands, installation steps, versions and published package selection.

Nest regressions in existing `fixtureTest` registrations in calibrated suites such as `tests/delivery-operations-briefs.test.mjs`, or use an uncalibrated suite. Preserve `tests/fixture-durations.json` and `tests/fixture-shards.json` unchanged.

## Authority

Phase 1 ends uncommitted at plan-ready for Supervisor charter-v1 review. The proposed local authority below takes effect only after exact approval and a separate bounded grant permitting Driver commits. Require independent exact-candidate review before finish-ready. Protected finish is separate. Stop on material drift, missing custody, uncertain authority or exhausted limits.

Allow 120 minutes, four rounds including at most three corrections, 20 packets and token ceilings of 1,000,000 per invocation, 10,000,000 per run and 20,000,000 per change.

## Goal Contract

```openspec-goal-contract
{
  "schemaVersion": 1,
  "outcome": "Prevent automatic Git maintenance races in eligible disposable repositories, stale delivery-wiki package files after build or pack, and false archive scope failures for linked node_modules.",
  "scope": [
    ".gitignore",
    "CONTRIBUTING.md",
    "scripts/AGENTS.md",
    "packages/delivery-wiki-cli/pack.mjs",
    "scripts/build-distribution.mjs",
    "tests/delivery-operations-fixture.mjs",
    "tests/delivery-operations-supervisor.test.mjs",
    "tests/wiki-issue-intake.mjs",
    "tests/delivery-operations-briefs.test.mjs",
    "tests/ci-supply-chain.test.mjs",
    "tests/worktree-lifecycle.test.mjs",
    "tests/git-fixture-maintenance.mjs",
    "tests/agy-implementer.test.mjs",
    "tests/change-guard.test.mjs",
    "tests/check-candidate.test.mjs",
    "tests/delivery-preflight.test.mjs",
    "tests/delivery-runtime-setup.mjs",
    "tests/delivery-runtime.test.mjs",
    "tests/gate-capture.test.mjs",
    "tests/git-environment.test.mjs",
    "tests/implementer-claims.test.mjs",
    "tests/implementer-runtime-fixtures.mjs",
    "tests/implementer-sandbox.test.mjs",
    "tests/intent-driven-adr.test.mjs",
    "tests/low-touch-delivery.test.mjs",
    "tests/low-touch-review.test.mjs",
    "tests/openspec-cli-compatibility.mjs",
    "tests/openspec-delivery.test.mjs",
    "tests/openspec-workspace.test.mjs",
    "tests/planning-boundary.test.mjs",
    "tests/protected-finish.test.mjs",
    "tests/review-candidate.test.mjs",
    "tests/run-readonly-review.test.mjs",
    "tests/xdg-records.test.mjs",
    "tests/wiki-bootstrap-installers.test.mjs"
  ],
  "invariants": [
    "Set maintenance.auto=false and gc.auto=0 locally in eligible disposable working and bare git init and git clone destinations only. Leave host configuration and clone sources untouched. Preserve shard isolation, calibrated registrations, templates and coverage.",
    "Preserve simpleConfig and the minimal .git/config sections used by inspectImmutableStore and reviewGitRoots().simple fixtures. Keep [core], [user] and other required allowlisted settings free of [maintenance] and [gc] overrides.",
    "Keep canonical discovery, version checks, path safety and prepack validation. Preserve archive rejection of unrelated changes.",
    "Restrict #1060's shared installer suite to maintenance suppression at disposable git init calls. Preserve all version strings and canonical skill files."
  ],
  "nonGoals": [
    "No capability, CLI interface, archive policy, test scheduling or installation changes.",
    "No host configuration, installed profile edits, publication or remote runs."
  ],
  "adaptableAssumptions": [
    "Helper placement and parity comparison strategy may vary within scope. Reuse shared initializers wherever they cover callers."
  ],
  "acceptance": [
    "Before use, read back both local settings in eligible working and bare destinations for git init and git clone, including explicit targets. Verify unchanged clone source, unrelated repository and isolated host configuration.",
    "Verify that minimal configurations qualify for immutable planning and review snapshots and that deliberate topology or configuration changes are still detected.",
    "Validate CLI inputs before npm run build creates or replaces root dist/ or packages/delivery-wiki-cli/dist/ and before prepack writes CLI output. Invalid inputs leave absent outputs absent and existing outputs unchanged.",
    "Build and prepack each repair stale, missing and extra files and produce the exact canonical file set and bytes on repeated runs. CONTRIBUTING.md and scripts/AGENTS.md document the CLI refresh and verification.",
    "A lifecycle-created dependency link is absent from porcelain status and passes archive scope checks. A separate untracked file still fails."
  ],
  "gates": [
    [
      "node",
      "--test",
      "tests/delivery-operations-briefs.test.mjs",
      "tests/ci-supply-chain.test.mjs",
      "tests/worktree-lifecycle.test.mjs",
      "tests/agy-implementer.test.mjs",
      "tests/change-guard.test.mjs",
      "tests/check-candidate.test.mjs",
      "tests/delivery-preflight.test.mjs",
      "tests/delivery-runtime.test.mjs",
      "tests/gate-capture.test.mjs",
      "tests/git-environment.test.mjs",
      "tests/implementer-claims.test.mjs",
      "tests/implementer-sandbox.test.mjs",
      "tests/intent-driven-adr.test.mjs",
      "tests/low-touch-delivery.test.mjs",
      "tests/low-touch-review.test.mjs",
      "tests/openspec-delivery.test.mjs",
      "tests/openspec-integration.test.mjs",
      "tests/openspec-workspace.test.mjs",
      "tests/planning-boundary.test.mjs",
      "tests/protected-finish.test.mjs",
      "tests/review-candidate.test.mjs",
      "tests/run-readonly-review.test.mjs",
      "tests/xdg-records.test.mjs",
      "tests/wiki-bootstrap-installers.test.mjs",
      "tests/test-shard.test.mjs",
      "tests/delivery-operations.test.mjs",
      "tests/delivery-operations-supervisor.test.mjs",
      "tests/documentation.test.mjs",
      "tests/record-io-containment.test.mjs",
      "tests/implementer-runtime.test.mjs",
      "tests/review-direct-runtime.test.mjs",
      "tests/review-direct-receipts.test.mjs",
      "tests/review-git-safety.test.mjs",
      "tests/review-incremental.test.mjs",
      "tests/operator-workflow.test.mjs",
      "tests/item55-pr-fix-lineage-goal-first.test.mjs",
      "tests/item55-pr-fix-lineage-task-guided.test.mjs",
      "tests/claude-packaging.test.mjs",
      "tests/publishing.test.mjs",
      "tests/release-notes.test.mjs",
      "tests/delivery-operations-env-probe.test.mjs",
      "tests/delivery-operations-portfolio.test.mjs",
      "tests/openspec-metadata.test.mjs"
    ],
    [
      "npm",
      "run",
      "build"
    ],
    [
      "openspec",
      "validate",
      "--all",
      "--strict"
    ],
    [
      "npm",
      "run",
      "validate:openspec",
      "--",
      "--require-issue"
    ],
    [
      "npm",
      "run",
      "check:candidate",
      "--",
      "--base",
      "origin/main",
      "--json"
    ]
  ],
  "localAuthority": {
    "commits": true,
    "stop": "finish-ready"
  },
  "budgets": {
    "minutes": 120,
    "corrections": 3
  }
}
```
