---
metadata_version: 1
artifact: proposal
change: skill-specialization-and-merge-risk-rubric-01maye6m0nmmpnn0pd4enkzgjw
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/1150
---

# Skill specialization and merge-risk rubric

## Why

Repositories need bounded local conventions without changing a base skill's authority, and reviewers need consistent, evidence-aware merge-risk summaries. Existing delivery readiness should retain its safeguards while exposing these optional observations.

## What Changes

- Add an offline, opt-in specialization contract and fail-closed validator to delivery preflight.
- Add an offline, weighted advisory merge-risk assessment to finish readiness and protected finish outputs.
- Test deterministic validation and rubric boundaries, and synchronize the portable package, versions and documentation.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

None. The supplied brief selects `scope_specs: none` and `skip_specs: true` for these additive tooling contracts; no delta or current spec is planned. Prescribed methods, dependencies and staged authority select Task-Guided execution.

## Impact and authority

Phase 1 writes only this change directory and leaves drafts uncommitted. Charter review, matching frozen-plan approval and a separate bounded grant precede implementation; protected finish and external runs retain separate authority. Stop on material drift, uncertain custody, exhausted limits or unclear authority. The advisory risk result never grants or replaces readiness, review or finish authority.

The prospective exact `scope_paths` are:

- `openspec/changes/skill-specialization-and-merge-risk-rubric-01maye6m0nmmpnn0pd4enkzgjw/**`
- `skills/software-development/openspec-delivery/SKILL.md`
- `skills/software-development/openspec-delivery/references/delivery-policy.md`
- `skills/software-development/openspec-delivery/references/integration.md`
- `skills/software-development/openspec-delivery/scripts/delivery-policy.mjs`
- `skills/software-development/openspec-delivery/scripts/delivery-preflight.mjs`
- `skills/software-development/openspec-delivery/scripts/finish-readiness.mjs`
- `skills/software-development/openspec-delivery/scripts/protected-finish.mjs`
- `skills/software-development/openspec-delivery/scripts/skill-specialization.mjs`
- `skills/software-development/openspec-delivery/scripts/merge-risk.mjs`
- `tests/openspec-specialization.mjs`
- `tests/openspec-delivery.test.mjs`
- `CHANGELOG.md`
- `README.md`
- `AGENTS.md`
- `skills/software-development/AGENTS.md`
- `.claude-plugin/marketplace.json`
- `plugin.json`
- `.codex-plugin/plugin.json`
- `.cursor-plugin/plugin.json`
- `.cursor-plugin/marketplace.json`
- `.agents/plugins/marketplace.json`
- `docs/claude-installation.md`
- `docs/environment-preparation.md`
- `docs/openspec-installation.md`
- `docs/openspec-operator-runbook.md`
- `docs/openspec-workflow.md`
- `docs/worker-runtime.md`
- `tests/claude-packaging.test.mjs`
- `tests/well-known-skills.test.mjs`
- `tests/documentation.test.mjs`
- `tests/release-notes.test.mjs`

The companion files are limited to synchronized guidance, packaging and tests. Existing release history remains historical. Exclude all shared scripts and `skills/autonomous-ai-agents/**`.

## Review charter

```json
{
  "charter": {
    "clauses": [
      "Validate opt-in specialization without changing delivery safeguards",
      "Provide deterministic advisory merge-risk and readable reasons",
      "Synchronize complete portable package and deterministic tests"
    ],
    "boundaries": [
      "Read-only sandbox cannot execute shell commands or rehash external files",
      "Phase 1 is uncommitted planning only",
      "No shared script, autonomous-ai-agents or spec changes; no external runs or protected finish"
    ],
    "tasks": [
      "1.1",
      "1.2",
      "2.1",
      "2.2",
      "3.1",
      "3.2",
      "4.1"
    ],
    "gates": [
      "Affected tests",
      "Distribution build",
      "Strict OpenSpec",
      "Issue metadata",
      "Candidate"
    ]
  }
}
```

Standing brief-seal ceilings: `maxMinutes: 120`, `maxReviews: 12`, 1,000,000 tokens per invocation, 10,000,000 per run, 20,000,000 per change, 20 packets and 4 rounds; apply tighter remaining limits.

## Goal Contract

```openspec-goal-contract
{
  "schemaVersion": 1,
  "outcome": "Provide opt-in fail-closed skill specialization and an offline advisory merge-risk assessment without weakening delivery authority.",
  "scope": [
    "openspec/changes/skill-specialization-and-merge-risk-rubric-01maye6m0nmmpnn0pd4enkzgjw/**",
    "skills/software-development/openspec-delivery/SKILL.md",
    "skills/software-development/openspec-delivery/references/delivery-policy.md",
    "skills/software-development/openspec-delivery/references/integration.md",
    "skills/software-development/openspec-delivery/scripts/delivery-policy.mjs",
    "skills/software-development/openspec-delivery/scripts/delivery-preflight.mjs",
    "skills/software-development/openspec-delivery/scripts/finish-readiness.mjs",
    "skills/software-development/openspec-delivery/scripts/protected-finish.mjs",
    "skills/software-development/openspec-delivery/scripts/skill-specialization.mjs",
    "skills/software-development/openspec-delivery/scripts/merge-risk.mjs",
    "tests/openspec-specialization.mjs",
    "tests/openspec-delivery.test.mjs",
    "CHANGELOG.md",
    "README.md",
    "AGENTS.md",
    "skills/software-development/AGENTS.md",
    ".claude-plugin/marketplace.json",
    "plugin.json",
    ".codex-plugin/plugin.json",
    ".cursor-plugin/plugin.json",
    ".cursor-plugin/marketplace.json",
    ".agents/plugins/marketplace.json",
    "docs/claude-installation.md",
    "docs/environment-preparation.md",
    "docs/openspec-installation.md",
    "docs/openspec-operator-runbook.md",
    "docs/openspec-workflow.md",
    "docs/worker-runtime.md",
    "tests/claude-packaging.test.mjs",
    "tests/well-known-skills.test.mjs",
    "tests/documentation.test.mjs",
    "tests/release-notes.test.mjs"
  ],
  "invariants": [
    "Preserve existing freeze, digests, native task authority, change guard, evidence, preflight and protected finish contracts; absent opt-in preserves behavior.",
    "Keep shared delivery scripts byte-identical and do not edit shared scripts or autonomous-ai-agents.",
    "Keep script limits and package publication completeness; preserve README below 15,200 bytes.",
    "No new top-level *.test.mjs inventory entry; use isolated synthetic fixtures."
  ],
  "nonGoals": [
    "Change shared specifications or protected publication authority.",
    "Edit installed skills, launch external runs, push, publish or close issues."
  ],
  "adaptableAssumptions": [
    "Two focused package-local helpers are planned; no out-of-scope extraction is authorized."
  ],
  "acceptance": [
    "Specialization rejects unapproved categories, forbidden mutations and escaping paths; absence leaves existing behavior unchanged.",
    "The deterministic five-dimension weighted rubric reports tiers and reasons without changing readiness or finish decisions.",
    "Synchronize canonical package, bundle version, documentation and inventory; pass every listed gate."
  ],
  "gates": [
    [
      "node",
      "--test",
      "tests/openspec-delivery.test.mjs",
      "tests/delivery-preflight.test.mjs",
      "tests/protected-finish.test.mjs",
      "tests/openspec-policy.test.mjs",
      "tests/claude-packaging.test.mjs",
      "tests/well-known-skills.test.mjs",
      "tests/documentation.test.mjs",
      "tests/release-notes.test.mjs",
      "tests/check-candidate.test.mjs"
    ],
    [
      "node",
      "scripts/build-distribution.mjs"
    ],
    [
      "openspec",
      "validate",
      "--all",
      "--strict"
    ],
    [
      "node",
      "scripts/validate-openspec-metadata.mjs",
      "--require-issue"
    ],
    [
      "node",
      "scripts/check-candidate.mjs",
      "--base",
      "origin/main",
      "--json"
    ]
  ],
  "localAuthority": {
    "commits": false,
    "stop": "Phase 1 uncommitted planning only; implementation requires separate grant"
  },
  "budgets": {
    "minutes": 120,
    "corrections": 3
  }
}
```

## Directly runnable verification

```sh
node --test tests/openspec-delivery.test.mjs tests/delivery-preflight.test.mjs tests/protected-finish.test.mjs tests/openspec-policy.test.mjs tests/claude-packaging.test.mjs tests/well-known-skills.test.mjs tests/documentation.test.mjs tests/release-notes.test.mjs tests/check-candidate.test.mjs
node scripts/build-distribution.mjs
openspec validate --all --strict
node scripts/validate-openspec-metadata.mjs --require-issue
node scripts/check-candidate.mjs --base origin/main --json
```
