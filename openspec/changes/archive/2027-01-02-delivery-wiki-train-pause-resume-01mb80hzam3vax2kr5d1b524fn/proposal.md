---
metadata_version: 1
artifact: proposal
change: delivery-wiki-train-pause-resume-01mb80hzam3vax2kr5d1b524fn
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/1318
---
# Pause and resume a project’s Wave-Train

## Why

Fleet snapshots show pauses, but an operator or cockpit currently has to locate private records and interpret grant files to clear them. A mistaken path can affect another project or expose machine details.

## What Changes

- Add `train-pause` and `train-resume` to the wiki runtime and packaged CLI. Accept one vault and project, an optional validated records root and optional JSON output.
- Confine changes to private pause markers and report the resulting marker state. Keep all other safety checks in force.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `delivery-wiki-fleet-status` adds explicit marker controls alongside the unchanged read-only snapshot.

## Impact

Plan wiki-delivery-sync and @grewety/delivery-wiki 1.51.0 → 1.52.0 and delivery-operations 1.70.0 → 1.71.0. Preserve existing commands and fleet schema v1. Coordinate shared version edits with the Supervisor for #1317. Restrict additional mechanical edits to integrated companion rules and stop for scope reconciliation if required guides or fixtures fall outside authority.

## Goal Contract

During Phase 1, `localAuthority.commits: false` prohibits implementation commits. The separate `planningGrant` permits one plan-only freeze commit after validation and accepted charter-v1 review. Phase 1 ends at that freeze and handover. Implementation requires separate authority.

For specification changes, Phase 2 edits only the change-local delta. The scope includes `openspec/specs/delivery-wiki-fleet-status/spec.md` as the synchronization target for `openspec archive`.

The limits are 120 minutes, 12 reviews, four rounds and 20 packets in tokens mode with 1,000,000 per invocation, 10,000,000 per run and 20,000,000 per change. They grant no review launch. Preserve the following review boundary.

```json
{"charter":{"boundaries":["Read-only sandbox cannot execute shell commands or rehash external files"]}}
```

```openspec-goal-contract
{
  "schemaVersion": 1,
  "outcome": "Let operators pause and resume one verified Wave-Train project through both delivery-wiki entry points with private, idempotent marker changes and immediate fleet visibility.",
  "scope": [
    "skills/delivery-operations/wiki-delivery-sync/scripts/wiki-fleet-status.mjs",
    "skills/delivery-operations/wiki-delivery-sync/scripts/wiki.mjs",
    "skills/delivery-operations/wiki-delivery-sync/scripts/wiki-help.mjs",
    "skills/delivery-operations/wiki-delivery-sync/scripts/lib.mjs",
    "skills/delivery-operations/wiki-delivery-sync/scripts/wiki-runtime.mjs",
    "skills/delivery-operations/wiki-delivery-sync/scripts/wiki-train-control.mjs",
    "skills/delivery-operations/wiki-delivery-sync/scripts/scaffold.mjs",
    "skills/delivery-operations/wiki-delivery-sync/SKILL.md",
    "packages/delivery-wiki-cli/bin/delivery-wiki.mjs",
    "packages/delivery-wiki-cli/README.md",
    "packages/delivery-wiki-cli/package.json",
    "openspec/specs/delivery-wiki-fleet-status/spec.md",
    "tests/wiki-fleet-status.mjs",
    "tests/delivery-operations.test.mjs",
    "tests/delivery-operations-env-probe.test.mjs",
    "tests/delivery-operations-portfolio.test.mjs",
    "tests/delivery-operations-wave-train.mjs",
    "tests/wiki-oss-pr-lifecycle.mjs",
    "tests/claude-packaging.test.mjs",
    "tests/well-known-skills.test.mjs",
    "tests/wiki-bootstrap-installers.test.mjs",
    "tests/release-notes.test.mjs",
    "tests/documentation.test.mjs",
    ".claude-plugin/marketplace.json",
    "README.md",
    "CHANGELOG.md",
    "AGENTS.md",
    "docs/environment-preparation.md",
    "docs/claude-installation.md",
    "docs/openspec-workflow.md",
    "docs/delivery-operations.md"
  ],
  "invariants": [
    "Resolve one canonical vault and registered project using fleet binding precedence and vault-scoped wiki defaults. Refuse ambiguous, redirected, unsafe or changed evidence before mutation.",
    "Create only the private default leaf when needed for pause. Exclusively create the standard marker and resume only the standard and validated grant markers. Preserve all independent stops.",
    "Redact paths, hosts and private data on every output channel. Preserve the subprocess-free read-only fleet v1 contract, existing runtime upgrades and repository limits."
  ],
  "nonGoals": [
    "No remote transport, daemon, scheduler installation, grant changes, budget or governance override, launch, publication or real installation edits."
  ],
  "adaptableAssumptions": [
    "Helper placement may vary within scope if privacy, exact output parity, manifest ownership and headroom hold."
  ],
  "acceptance": [
    "Exercise both commands through source, upgraded vault and built CLI against isolated POSIX and Windows fixtures. Check exact success payloads, repeats, concurrent creation, private modes, both marker families and immediate fleet readback for initialized default or configured roots. Inspect invocation-only overrides directly on disk.",
    "Prove no writes on validation failure or absent resume, no private output even on injected faults, no cross-project effects, no governance changes and no fleet subprocess or mutation. Preserve existing fleet cases.",
    "Verify package and bundle versions, both prior runtime inventories, isolated distribution, guides, test discovery and measured headroom. Report missing native platform evidence."
  ],
  "gates": [
    [
      "node",
      "--test",
      "tests/delivery-operations-env-probe.test.mjs",
      "tests/delivery-operations.test.mjs",
      "tests/delivery-operations-portfolio.test.mjs",
      "tests/claude-packaging.test.mjs",
      "tests/well-known-skills.test.mjs",
      "tests/wiki-bootstrap-installers.test.mjs",
      "tests/release-notes.test.mjs",
      "tests/documentation.test.mjs"
    ],
    [
      "node",
      "--test",
      "tests/wave-train-runner-tick-closeout.test.mjs",
      "tests/wave-train-runner-tick-custody.test.mjs",
      "tests/wave-train-runner-tick-guards.test.mjs",
      "tests/wave-train-runner-tick-recovery.test.mjs",
      "tests/wave-train-runner-tick-settlement.test.mjs",
      "tests/wave-train-runner-tick.test.mjs"
    ],
    [
      "node",
      "--test",
      "tests/documentation.test.mjs"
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
    ],
    [
      "npm",
      "test"
    ]
  ],
  "localAuthority": {
    "commits": false,
    "stop": "Phase 1 ends at one authorized freeze commit and handover. Hold before committing without freeze-ready, on drift, failed gates, missing custody or exhausted budgets. Require separate execution authority."
  },
  "budgets": {
    "minutes": 120,
    "corrections": 3
  }
}
```
