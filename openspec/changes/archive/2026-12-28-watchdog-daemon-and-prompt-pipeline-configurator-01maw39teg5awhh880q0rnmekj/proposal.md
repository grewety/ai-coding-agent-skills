---
metadata_version: 1
artifact: proposal
change: watchdog-daemon-and-prompt-pipeline-configurator-01maw39teg5awhh880q0rnmekj
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/1182
---

# Watchdog and project pipeline configurator

## Why

A stopped runner currently needs operator attention to discover eligible work and reconcile custody. Pipeline changes also lack a project-scoped, reviewable prompt-to-patch workflow. Both need durable safety boundaries before unattended operation.

## What Changes

- Add an enrolled, private external watchdog with bounded patrol, verified recovery, optional loopback status and portable service templates.
- Add deterministic prompt-driven pipeline proposals, authority-aware preview, explicit atomic apply and rollback.
- Extend release-train supervision specifications, isolated tests, package inventory and operator guidance.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `release-train-supervision`: private watchdog patrol and safe project pipeline configuration.

## Impact and authority

Phase 1 permits only these uncommitted planning artifacts. Future implementation requires accepted charter review, frozen approval and a separate bounded grant; external runs and protected finish remain separately authorized. Stop on material drift, unverified custody or ambiguous authority. Existing grant, Decision Card, admission and Driver custody boundaries remain binding. No installed profile, live vault, shard weights or fixture duration inventory changes are authorized by this draft.

The exact prospective `scope_paths` are:

```json
[
  "openspec/changes/watchdog-daemon-and-prompt-pipeline-configurator-01maw39teg5awhh880q0rnmekj/.openspec.yaml",
  "openspec/changes/watchdog-daemon-and-prompt-pipeline-configurator-01maw39teg5awhh880q0rnmekj/proposal.md",
  "openspec/changes/watchdog-daemon-and-prompt-pipeline-configurator-01maw39teg5awhh880q0rnmekj/design.md",
  "openspec/changes/watchdog-daemon-and-prompt-pipeline-configurator-01maw39teg5awhh880q0rnmekj/specs/release-train-supervision/spec.md",
  "openspec/changes/watchdog-daemon-and-prompt-pipeline-configurator-01maw39teg5awhh880q0rnmekj/tasks.md",
  "openspec/specs/release-train-supervision/spec.md",
  "skills/delivery-operations/release-train-supervisor/scripts/wave-train-watchdog.mjs",
  "skills/delivery-operations/release-train-supervisor/scripts/wave-train-pipeline.mjs",
  "skills/delivery-operations/release-train-supervisor/scripts/wave-train-runner.mjs",
  "skills/delivery-operations/release-train-supervisor/scripts/wave-train-runner-stages.mjs",
  "skills/delivery-operations/release-train-supervisor/scripts/pipeline-schema.mjs",
  "skills/delivery-operations/release-train-supervisor/scripts/wave-train.mjs",
  "skills/delivery-operations/release-train-supervisor/scripts/pr-watch-snapshot.mjs",
  "skills/delivery-operations/release-train-supervisor/scripts/agent-adapters.mjs",
  "skills/delivery-operations/release-train-supervisor/scripts/herdr-core-launch.mjs",
  "skills/delivery-operations/release-train-supervisor/scripts/decision-gate-bridge.mjs",
  "skills/delivery-operations/release-train-supervisor/scripts/wave-train-lifecycle.mjs",
  "skills/delivery-operations/release-train-supervisor/scripts/wave-train-extensions.mjs",
  "skills/delivery-operations/release-train-supervisor/scripts/triage-recovery.mjs",
  "skills/delivery-operations/release-train-supervisor/SKILL.md",
  "skills/delivery-operations/release-train-supervisor/references/wave-train.md",
  "skills/delivery-operations/release-train-supervisor/references/handover.md",
  "skills/delivery-operations/AGENTS.md",
  ".claude-plugin/marketplace.json",
  "README.md",
  "CHANGELOG.md",
  "AGENTS.md",
  "docs/claude-installation.md",
  "docs/delivery-operations.md",
  "docs/environment-preparation.md",
  "docs/openspec-workflow.md",
  "tests/delivery-operations-wave-train.mjs",
  "tests/delivery-operations-supervisor.test.mjs",
  "tests/delivery-operations-supervisor-runner.test.mjs",
  "tests/claude-packaging.test.mjs",
  "tests/well-known-skills.test.mjs",
  "tests/release-notes.test.mjs",
  "tests/documentation.test.mjs"
]
```

## Goal Contract

Deliver the watchdog and configurator described in the delta specification within the exact scope above, preserving all existing lifecycle, grant and review guarantees. Use Goal-First execution with one native outcome task. Unsupported prompt interpretations fail closed; authority-expansion confirmation never itself grants remote write, deploy or spend authority. Existing pipeline hashes and grant bindings must not silently change. Refuse pipeline apply and rollback while a runner lease or active uncommitted wave checkpoint exists, preserving immediate approval revocation without canceling an active wave. If safe delivery requires a file outside this list or incompatible runtime behavior, stop for scope review.

## Review charter

```json
{
  "charter": {
    "clauses": ["Watchdog enrollment, patrol and custody-safe recovery", "Deterministic pipeline preview, authority and rollback", "Specification, isolated verification and distribution"],
    "boundaries": ["Pause, grant and Decision Card stops are never bypassed", "Unverified runner or Driver custody blocks replacement", "Phase 1 is uncommitted planning only"],
    "tasks": ["1.1"]
  }
}
```

## Verification

For implementation, run `node --test tests/delivery-operations-supervisor.test.mjs tests/delivery-operations-supervisor-runner.test.mjs tests/delivery-operations-supervisor-runner-boundary.test.mjs tests/delivery-operations-supervisor-runner-preclaim.test.mjs tests/delivery-operations-supervisor-runner-recovery.test.mjs tests/delivery-operations-supervisor-evaluation.test.mjs tests/delivery-operations-supervisor-lifecycle.test.mjs tests/pr-watch-snapshot.test.mjs tests/claude-packaging.test.mjs tests/well-known-skills.test.mjs tests/release-notes.test.mjs tests/documentation.test.mjs`, `npm run build`, `openspec validate --all --strict`, `npm run validate:openspec -- --require-issue`, and `npm run check:candidate -- --base origin/main --json`.
