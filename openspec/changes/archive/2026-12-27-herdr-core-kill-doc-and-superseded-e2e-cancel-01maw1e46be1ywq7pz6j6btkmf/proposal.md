---
metadata_version: 1
artifact: proposal
change: herdr-core-kill-doc-and-superseded-e2e-cancel-01maw1e46be1ywq7pz6j6btkmf
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/1098
---

## Why

Supervisors can lose time trying an unavailable Core command or waiting for host E2E on a revision that independent review already rejected. Both operations require precise ownership checks because the Driver may still be needed for fixes and other jobs may be running alongside it.

## What Changes

- Document `hc kill <addr>` for a verified, authorized retirement of a live finished Driver, then `hc rm <addr>` after exit. Explain that `hc stop` does not exist.
- In both dispatch and CLI efficiency guidance, cancel only the matching in-flight host E2E on `REQUEST_CHANGES` before dispatching or awaiting fixes. Require fresh E2E on the updated candidate.
- Protect both rules with documentation tests and synchronize package pins and release guidance.

## Capabilities

No new or modified capabilities. This documentation clarification uses `skip_specs: true` and leaves current specs unchanged.

The Supervisor selected **Task-Guided** execution under a separate bounded grant. Follow the checklist in `tasks.md` after approval. The Goal-First delta requirement in `delivery-control.mjs` applies only to Goal-First execution.

## Impact

The Supervisor playbooks and their packaging evidence change together. Core, review protocols, existing terminal adapters and gate requirements remain compatible. The Operator retains execution and publication authority. Phase 1 covers only this change directory and its private handover.

## Goal Contract

```openspec-goal-contract
{
  "schemaVersion": 1,
  "outcome": "Make finished Core Driver retirement unambiguous and end superseded host E2E promptly without losing verification on the replacement candidate.",
  "scope": [
    "skills/delivery-operations/release-train-supervisor/references/herdr.md",
    "skills/delivery-operations/release-train-supervisor/references/dispatch.md",
    "skills/delivery-operations/release-train-supervisor/references/cli-efficiency.md",
    "skills/delivery-operations/release-train-supervisor/SKILL.md",
    ".claude-plugin/marketplace.json",
    "CHANGELOG.md",
    "README.md",
    "docs/delivery-operations.md",
    "docs/claude-installation.md",
    "docs/environment-preparation.md",
    "docs/openspec-workflow.md",
    "tests/claude-packaging.test.mjs",
    "tests/well-known-skills.test.mjs",
    "tests/documentation.test.mjs",
    "tests/release-notes.test.mjs"
  ],
  "invariants": [
    "Verify retirement authority, completion, ownership and terminal identity before teardown. Preserve active Drivers.",
    "Match candidate revision, independent review identity and running host task before cancellation. Hold on uncertainty or failed cancellation.",
    "Require all applicable gates and independent review on the updated exact candidate. Preserve existing grant and retry limits.",
    "Respect repository limits, including 24000 bytes and 500 lines for SKILL.md."
  ],
  "nonGoals": [
    "No CLI or runtime changes, automatic process cleanup, spec promotion or wiki work.",
    "Exclude sibling-exclusive tests. tests/release-notes.test.mjs is an approved shared companion for current version pins only. Preserve the historical #1094 assertion at line 28.",
    "No remote writes, live runs, installation changes or protected finish."
  ],
  "adaptableAssumptions": [
    "Reconcile shared companion pins with verified sibling changes on rebase while preserving both updates."
  ],
  "acceptance": [
    "Core guidance uses kill followed by removal after exit and no command suggests hc stop anywhere in skills, docs or tests.",
    "Both playbooks require cancellation before dispatching or awaiting the fix turn only for the verified rejected candidate, then fresh E2E on the replacement.",
    "Documentation regressions cover both rules and Supervisor and bundle versions agree across distribution companions."
  ],
  "gates": [
    ["openspec", "validate", "herdr-core-kill-doc-and-superseded-e2e-cancel-01maw1e46be1ywq7pz6j6btkmf", "--strict"],
    ["node", "scripts/validate-openspec-metadata.mjs", "--require-issue"],
    ["node", "--test", "tests/documentation.test.mjs", "tests/release-notes.test.mjs", "tests/claude-packaging.test.mjs", "tests/well-known-skills.test.mjs"],
    ["npm", "run", "build"],
    ["openspec", "validate", "--all", "--strict"],
    ["npm", "run", "check:candidate", "--", "--base", "origin/main", "--json"]
  ],
  "localAuthority": {
    "commits": false,
    "stop": "Stop at the planning handover for Supervisor charter-v1 review. Require approve and run with bounded authority before implementation."
  },
  "budgets": {
    "minutes": 120,
    "corrections": 4
  }
}
```

## Review charter

```json
{
  "github_issue": 1098,
  "charter": {
    "clauses": ["Verified Core retirement", "Candidate-bound host E2E cancellation", "Fresh replacement evidence"],
    "boundaries": [
      "Read-only sandbox cannot execute shell commands or rehash external files",
      "No terminal or task mutation during planning or review",
      "No scope expansion, skipped gates or remote writes"
    ],
    "tasks": ["1.1", "1.2", "1.3", "1.4"],
    "gates": ["Strict validation", "Issue metadata", "Documentation, release notes and packaging tests", "Build", "Strict inventory", "Candidate checks"]
  }
}
```

Respect the remaining ceilings of 1,000,000 tokens per invocation, 10,000,000 per run, 20,000,000 per change, 20 packets, four rounds and 120 minutes. Stop on exhausted authority, budget or material drift.
