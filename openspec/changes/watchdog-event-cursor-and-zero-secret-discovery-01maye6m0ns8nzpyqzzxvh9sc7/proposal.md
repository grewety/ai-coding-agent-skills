---
metadata_version: 1
artifact: proposal
change: watchdog-event-cursor-and-zero-secret-discovery-01maye6m0ns8nzpyqzzxvh9sc7
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/1185
---

# Proposal

## Why

A runner restart can lose child event delivery progress, and local discovery needs a minimal, private contract. Recovery must preserve existing custody and authorization controls while replaying events safely.

## What Changes

- Persist and validate per-parent, per-child event cursors and terminal states in the wave checkpoint; restore active and recent children, isolate unreachable children, and reconcile terminal events without duplicate side effects.
- Provide owner-private, zero-secret loopback discovery and retain the strictly read-only state endpoint; prune records only after process identity checks.
- Cover crash boundaries, sibling isolation, orphan custody, endpoint and discovery security with offline fixtures. Synchronize package versions and current operator documentation.

## Capabilities

### New Capabilities

None. This task-guided change uses `skip_specs: true` and no spec delta.

### Modified Capabilities

None in this planning scope; the current release-train-supervision spec remains untouched.

## Impact

The existing runner, watchdog, custody adapters and their offline tests are affected. Existing checkpoints must remain readable under a conservative migration; unverified child custody continues to block replacement. Discovery uses only local loopback and introduces no service-installation, launch, publication, or external access authority. No dependency, spec, CI workflow, shard inventory or package file-count increase is planned. The brief ceiling is 120 minutes, unlimited token budget and 12 reviews; these are not execution authority.

Non-goals: changing the public spec, modifying installed skills, automatic service installation, protected finish, live external runs or relaxing existing grants. Local implementation requires subsequent authorization and applicable repository workflow checks.

## scope_paths

The exact planned modified or created files, including these planning artifacts:

- `skills/delivery-operations/release-train-supervisor/scripts/wave-train-watchdog.mjs`
- `skills/delivery-operations/release-train-supervisor/scripts/wave-train-runner.mjs`
- `skills/delivery-operations/release-train-supervisor/scripts/wave-train-runner-stages.mjs`
- `skills/delivery-operations/release-train-supervisor/scripts/agent-adapters.mjs`
- `skills/delivery-operations/release-train-supervisor/references/handover.md`
- `skills/delivery-operations/release-train-supervisor/references/wave-train.md`
- `skills/delivery-operations/release-train-supervisor/SKILL.md`
- `.claude-plugin/marketplace.json`
- `CHANGELOG.md`
- `README.md`
- `docs/claude-installation.md`
- `docs/delivery-operations.md`
- `docs/environment-preparation.md`
- `docs/openspec-workflow.md`
- `tests/delivery-operations-wave-train.mjs`
- `tests/documentation.test.mjs`
- `tests/delivery-operations-supervisor-runner.test.mjs`
- `tests/delivery-operations-supervisor-lifecycle.test.mjs`
- `tests/delivery-operations-supervisor-runner-preclaim.test.mjs`
- `tests/claude-packaging.test.mjs`
- `tests/well-known-skills.test.mjs`
- `tests/release-notes.test.mjs`
- `openspec/changes/watchdog-event-cursor-and-zero-secret-discovery-01maye6m0ns8nzpyqzzxvh9sc7/.openspec.yaml`
- `openspec/changes/watchdog-event-cursor-and-zero-secret-discovery-01maye6m0ns8nzpyqzzxvh9sc7/proposal.md`
- `openspec/changes/watchdog-event-cursor-and-zero-secret-discovery-01maye6m0ns8nzpyqzzxvh9sc7/design.md`
- `openspec/changes/watchdog-event-cursor-and-zero-secret-discovery-01maye6m0ns8nzpyqzzxvh9sc7/tasks.md`
