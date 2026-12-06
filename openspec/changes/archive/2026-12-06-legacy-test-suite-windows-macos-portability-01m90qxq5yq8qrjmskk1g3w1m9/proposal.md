---
metadata_version: 1
artifact: proposal
change: legacy-test-suite-windows-macos-portability-01m90qxq5yq8qrjmskk1g3w1m9
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/216
---

## Why

PR #195 observed one legacy macOS failure and 136 legacy Windows failures outside the earlier portable test inventory. The Windows delivery wave also exposed four reproducible review and security-evidence problems. The restricted CI inventory leaves those regressions undetected.

## What Changes

- Make trusted Python and Git discovery, canonical paths, filesystem synchronization and private fixture storage portable.
- Preserve review custody on long Windows paths, bound recovery accounting correctly, and carry forward only Git-backed citations through the Git verifier.
- Admit successful security baseline captures with at least three controls while retaining evidence validation.
- Run the full inventory on all three CI hosts, with platform-specific fixtures gated by their native prerequisites and synchronized package and operator documentation.

## Capabilities

### New Capabilities

- `native-delivery-portability` supports full native CI and portable delivery and review evidence.

## Impact

The scoped CI, delivery and reviewer packages, existing fixtures, and their listed distribution and documentation companions are affected. Shared modules and package limits constrain where helpers can live. Approval and execution remain separate from this Phase 1 plan. Live CI and protected finish require their own applicable authority.

## Goal Contract

```openspec-goal-contract
{
  "invariants": [
    "Preserve fail-closed privatePath, symlink and junction refusal, executable trust, and review containment on every host.",
    "Keep shared package modules byte-identical, openspec-delivery at most 50 files, autonomous-implementation-review at exactly 50 files without additions, the openspec-integration spec at most 45000 bytes, and Hermes addedFindings at zero.",
    "Complete all three CI jobs within the 20-minute job limit using bounded fixture parallelism.",
    "Preserve the parallel issue #217 ownership boundary."
  ],
  "nonGoals": [
    "Live paid model calls in CI or Linux kernel dependencies on Windows and macOS.",
    "Replacing Orca or Herdr runtime adapters.",
    "Phase 2 code changes, publication, integration, or finish under Phase 1 authority."
  ],
  "outcome": "Run the complete npm test suite successfully on Ubuntu, macOS, and Windows in GitHub Actions, with the six portability and reliability outcomes from issue #216.",
  "adaptableAssumptions": [
    "Fixture mechanisms may vary by host while preserving the behavior and negative controls.",
    "The security baseline count is a lower bound and exact paths for executable discovery are host-specific."
  ],
  "gates": [
    [
      "npm",
      "test"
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
    ]
  ],
  "schemaVersion": 1,
  "acceptance": [
    "Complete native test and build jobs on all three operating systems within the existing 20-minute limit.",
    "Pass all approved local gates and retain exact-candidate evidence for scanner and native CI checks when authorized.",
    "Cover all six issue outcomes with targeted tests, preserve package constraints and synchronize affected companions."
  ],
  "localAuthority": {
    "commits": true,
    "stop": "Stop at local candidate readiness before publication, or sooner on material drift, custody failure or exhausted authority."
  },
  "scope": [
    ".github/workflows/ci.yml",
    ".github/AGENTS.md",
    "skills/software-development/openspec-delivery",
    "skills/autonomous-ai-agents/autonomous-implementation-review",
    "skills/software-development/AGENTS.md",
    "skills/autonomous-ai-agents/AGENTS.md",
    "openspec/specs/native-delivery-portability/spec.md",
    ".claude-plugin/marketplace.json",
    "README.md",
    "AGENTS.md",
    "docs/openspec-installation.md",
    "docs/claude-installation.md",
    "docs/claude-reviewer.md",
    "docs/worker-runtime.md",
    "docs/openspec-workflow.md",
    "tests/agent-setup.test.mjs",
    "tests/agy-implementer-fixture.mjs",
    "tests/agy-implementer.test.mjs",
    "tests/approach-convergence.test.mjs",
    "tests/bounded-worker.test.mjs",
    "tests/change-guard.test.mjs",
    "tests/ci-supply-chain.test.mjs",
    "tests/claude-packaging.test.mjs",
    "tests/delivery-preflight.test.mjs",
    "tests/delivery-runtime-fixtures.mjs",
    "tests/delivery-runtime-setup.mjs",
    "tests/delivery-runtime.test.mjs",
    "tests/delivery-status.test.mjs",
    "tests/direct-edit-custody-fixtures.mjs",
    "tests/documentation.test.mjs",
    "tests/evidence-retention.test.mjs",
    "tests/executable-specs-and-tdd.test.mjs",
    "tests/external-verification.test.mjs",
    "tests/fixture-durations.json",
    "tests/fixture-shards.json",
    "tests/gate-capture.test.mjs",
    "tests/generator-safety.test.mjs",
    "tests/git-environment.test.mjs",
    "tests/git-fixture-template.mjs",
    "tests/herdr-lifecycle-watch.test.mjs",
    "tests/herdr-pane-state.test.mjs",
    "tests/implementer-claims.test.mjs",
    "tests/implementer-observations.test.mjs",
    "tests/implementer-runtime-fixtures.mjs",
    "tests/implementer-runtime.test.mjs",
    "tests/implementer-sandbox.test.mjs",
    "tests/intent-driven-adr.test.mjs",
    "tests/item55-finish-credits.test.mjs",
    "tests/item55-pr-fix-lineage.test.mjs",
    "tests/item55-review-concurrency.test.mjs",
    "tests/local-profile-installation.test.mjs",
    "tests/local-update-integration.mjs",
    "tests/low-touch-delivery.test.mjs",
    "tests/low-touch-review.test.mjs",
    "tests/native-installation.test.mjs",
    "tests/openspec-cli-compatibility.mjs",
    "tests/openspec-cli-lifecycle.mjs",
    "tests/openspec-delivery.test.mjs",
    "tests/openspec-integration.test.mjs",
    "tests/openspec-metadata.test.mjs",
    "tests/openspec-naming.test.mjs",
    "tests/openspec-orchestration-core.test.mjs",
    "tests/openspec-policy.test.mjs",
    "tests/openspec-references.test.mjs",
    "tests/openspec-routing.test.mjs",
    "tests/openspec-worker-continuation.test.mjs",
    "tests/openspec-workspace.test.mjs",
    "tests/operator-workflow.test.mjs",
    "tests/orca-environment-support.test.mjs",
    "tests/orchestration-corrections.test.mjs",
    "tests/pages-parity.test.mjs",
    "tests/planning-boundary.test.mjs",
    "tests/pr-watch.test.mjs",
    "tests/protected-finish.test.mjs",
    "tests/publishing.test.mjs",
    "tests/release-notes.test.mjs",
    "tests/review-candidate.test.mjs",
    "tests/review-command-fixture.mjs",
    "tests/review-direct-fixture.mjs",
    "tests/review-direct-windows-fixture.cs",
    "tests/review-direct.test.mjs",
    "tests/review-git-safety.test.mjs",
    "tests/review-incremental.test.mjs",
    "tests/run-implementer.test.mjs",
    "tests/security_scan_test.py",
    "tests/skills.test.mjs",
    "tests/terminal-adapters.test.mjs",
    "tests/test-shards.mjs",
    "tests/well-known-skills.test.mjs",
    "tests/wiki-bootstrap-installers.test.mjs",
    "tests/worker-handoff.test.mjs",
    "tests/workflow-hardening.test.mjs",
    "tests/xdg-records.test.mjs"
  ],
  "budgets": {
    "corrections": 3,
    "minutes": 120
  }
}
```
