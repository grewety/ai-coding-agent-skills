---
metadata_version: 1
artifact: proposal
change: multi-model-review-cross-critique-round-01maye6m0nh59m0key46h04yd1
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/1160
---

# Bounded cross-critique for independent reviews

## Why

Material disagreement between reviewers needs grounded resolution without weakening snapshot custody or silently discarding blocking defects.

## What Changes

- Add an opt-in, single cross-critique round after two independent, sealed reviews of the same snapshot. Skip it on agreement; reject mismatches and inadequate allowance before any critique launch.
- Anonymize proposals, validate structured critiques and sealed diff anchors, then converge on evidenced agreement or escalate with a side-by-side Decision Card. Preserve legacy receipts and the existing second-opinion flow when omitted.
- Ship deterministic offline coverage, a modular helper, package inventory and version/documentation synchronization within existing headroom.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

None. `scope_specs: none` and `skip_specs: true`; prescribed sequencing and staged authority require Task-Guided execution.

## Impact

Prospective exact `scope_paths` (some companions may require no edit after verification):

- `openspec/changes/multi-model-review-cross-critique-round-01maye6m0nh59m0key46h04yd1/**`
- `skills/autonomous-ai-agents/autonomous-implementation-review/scripts/review-cross-critique.mjs`
- `skills/autonomous-ai-agents/autonomous-implementation-review/scripts/review-candidate.mjs`
- `skills/autonomous-ai-agents/autonomous-implementation-review/scripts/review-direct-supervisor.mjs`
- `skills/autonomous-ai-agents/autonomous-implementation-review/SKILL.md`
- `skills/autonomous-ai-agents/autonomous-implementation-review/references/worker-handoff.md`
- `skills/autonomous-ai-agents/AGENTS.md`
- `.claude-plugin/marketplace.json`
- `CHANGELOG.md`
- `README.md`
- `docs/claude-installation.md`
- `docs/claude-reviewer.md`
- `docs/environment-preparation.md`
- `docs/openspec-installation.md`
- `docs/openspec-review-configuration.md`
- `docs/openspec-operator-runbook.md`
- `docs/openspec-workflow.md`
- `docs/worker-runtime.md`
- `tests/review-cross-critique.mjs`
- `tests/review-candidate.test.mjs`
- `tests/claude-packaging.test.mjs`
- `tests/release-notes.test.mjs`
- `tests/well-known-skills.test.mjs`
- `tests/documentation.test.mjs`

No edits to the shared 13 scripts, `skills/software-development/openspec-delivery/**`, `skills/delivery-operations/**`, archived changes, shard weights, or new top-level `tests/*.test.mjs`. No external runs or publication are authorized. Phase 1 writes only this change directory and leaves drafts uncommitted. Accepted charter review, exact plan approval and a separate bounded grant precede implementation; protected finish requires separate authority. Stop on material drift, missing custody, ambiguous authority or unknown usage.

Standing brief-seal ceilings: `maxMinutes: 120`, `maxReviews: 12`, 1,000,000 tokens per invocation, 10,000,000 per run, 20,000,000 per change, 20 packets and four rounds, subject to tighter remaining limits.

## Review charter

```json
{
  "charter": {
    "clauses": ["Independent sealed snapshots and legacy compatibility", "Anonymized bounded critiques and accounting", "Grounded synthesis and escalation", "Packaging headroom and offline verification"],
    "boundaries": ["Read-only sandbox cannot execute shell commands or rehash external files", "Planning only until reviewed and separately authorized; no scope or grant expansion."],
    "tasks": ["1.1", "1.2"],
    "gates": ["Affected suites", "Build", "Strict OpenSpec", "Issue metadata", "Candidate"]
  }
}
```

## Verification

`openspec validate --all --strict` uses the approved host OpenSpec 2.4.2 CLI per root `AGENTS.md`; all other verification commands invoke `node` directly.

```sh
node --test tests/review-candidate.test.mjs tests/review-direct-receipts.test.mjs tests/review-direct-runtime.test.mjs tests/review-incremental.test.mjs tests/run-readonly-review.test.mjs tests/claude-packaging.test.mjs tests/well-known-skills.test.mjs tests/release-notes.test.mjs tests/documentation.test.mjs tests/skills.test.mjs tests/check-candidate.test.mjs
node scripts/build-distribution.mjs
openspec validate --all --strict
node scripts/validate-openspec-metadata.mjs --require-issue
node scripts/check-candidate.mjs --base origin/main --json
```
