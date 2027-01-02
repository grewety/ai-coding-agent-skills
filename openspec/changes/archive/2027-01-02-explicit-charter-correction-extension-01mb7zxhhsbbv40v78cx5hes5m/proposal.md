---
metadata_version: 1
artifact: proposal
change: explicit-charter-correction-extension-01mb7zxhhsbbv40v78cx5hes5m
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/1301
---
# Proposal

## Why

After three corrections, an operator may authorize a remedy that requires changing an already reviewed plan. In #1289 the retained plan still limits implementation corrections, and the existing charter cannot admit another amended draft.

## What Changes

- Let the Supervisor present a separate operator amendment for one exact successor after three consumed planning corrections. Preserve the ordinary stop and every narrower limit.
- Bind the amendment to sealed review evidence and compare it with independent custody at delivery. Require fresh review and new approval for changed planning bytes.
- Keep #1289 and #1300 on hold. This draft uses the existing policy and confers no operational authority.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `openspec-planning-and-freeze` gains a single explicit exception after ordinary exhaustion.

## Impact

The portable reviewer and delivery verifier must agree on evidence and replay. Existing approvals and ordinary packets retain their original semantics. Coordinate package versions, guidance and inventory tests. No new service or dependency is required.

During authorized local execution, set the `openspec-development` bundle version in `.claude-plugin/marketplace.json` to `1.34.0`. In the five manifests (`.agents/plugins/marketplace.json`, `.cursor-plugin/marketplace.json`, `plugin.json`, `.codex-plugin/plugin.json`, `.cursor-plugin/plugin.json`), change only the version pins from `1.33.0` to `1.34.0` to match `.claude-plugin/marketplace.json`. Sync only the approved delta into `openspec/specs/openspec-planning-and-freeze/spec.md` locally.

## Authority

This phase authorizes drafting only and ends before freeze. It grants no review launch, implementation, commit or external write.

The proposed execution terms apply only after separate freeze authority, verified exact approval and a verified bounded local execution grant. The Driver may preview and make local commits only if the grant permits them. Any narrower restrictions prevail. Protected publication requires separate authority.

## Goal Contract

```openspec-goal-contract
{
  "schemaVersion": 1,
  "outcome": "Admit one separately authorized fourth charter correction through portable review and OpenSpec delivery with verifiable offline replay.",
  "scope": [
    "skills/autonomous-ai-agents/autonomous-implementation-review/scripts/orchestration-core.mjs",
    "skills/autonomous-ai-agents/autonomous-implementation-review/scripts/review-schemas.mjs",
    "skills/autonomous-ai-agents/autonomous-implementation-review/scripts/review-inputs.mjs",
    "skills/autonomous-ai-agents/autonomous-implementation-review/scripts/review-candidate.mjs",
    "skills/software-development/openspec-delivery/scripts/operator-planning.mjs",
    "tests/approach-convergence.test.mjs",
    "tests/operator-workflow.test.mjs",
    "tests/review-direct-receipts.test.mjs",
    "tests/review-candidate.test.mjs",
    "tests/orchestration-corrections.test.mjs",
    "skills/autonomous-ai-agents/autonomous-implementation-review/references/worker-handoff.md",
    "skills/software-development/openspec-delivery/references/delivery-policy.md",
    "openspec/specs/openspec-planning-and-freeze/spec.md",
    "skills/autonomous-ai-agents/autonomous-implementation-review/SKILL.md",
    "skills/software-development/openspec-delivery/SKILL.md",
    "skills/autonomous-ai-agents/AGENTS.md",
    "skills/software-development/AGENTS.md",
    "README.md",
    "AGENTS.md",
    "CHANGELOG.md",
    ".claude-plugin/marketplace.json",
    "docs/environment-preparation.md",
    "docs/claude-installation.md",
    "docs/claude-reviewer.md",
    "docs/openspec-installation.md",
    "docs/openspec-workflow.md",
    "docs/worker-runtime.md",
    "docs/openspec-operator-runbook.md",
    "tests/claude-packaging.test.mjs",
    "tests/well-known-skills.test.mjs",
    "tests/release-notes.test.mjs",
    "tests/documentation.test.mjs",
    ".agents/plugins/marketplace.json",
    ".cursor-plugin/marketplace.json",
    "plugin.json",
    ".codex-plugin/plugin.json",
    ".cursor-plugin/plugin.json"
  ],
  "invariants": [
    "Keep the three-cycle default, narrower grants, all prior entries, ledger dispositions, counts, reviewer terms and spend intact.",
    "Require independent operator authority bound to the exhausted change, fixed charter, complete history, exact before and after inputs and verified integrated policy. Consume once across resumes.",
    "Keep strict validation, sealed fresh independent review, exact approval, bounded execution and protected publication separate. Changed covered bytes require new approval.",
    "Use inherited rules for this change and original policy for existing approvals. Only a verified integrated version may admit a later amendment."
  ],
  "nonGoals": [
    "No additional time, spend, tokens, implementation corrections, freeze, Git or remote authority. No automatic retry or alternative route.",
    "No test runner, candidate promotion, vault isolation, live grant, archive or installed profile changes. Limit mechanical companions to affected pins, metadata, guidance, release notes and inventory checks."
  ],
  "adaptableAssumptions": [],
  "acceptance": [
    "First reproduce refusal of an authorized fourth correction with a retained three-cycle fixture. Demonstrate one fresh reviewed successor and deterministic offline verification through both packages.",
    "Reject implicit, forged, stale, mismatched, repeated and fifth corrections. Preserve ordinary records, packet-only repairs and failed launch accounting.",
    "Ship coherent package versions, current guidance and regression coverage within the declared paths. Require independent exact-candidate review before requesting publication."
  ],
  "gates": [
    [
      "node",
      "--test",
      "tests/approach-convergence.test.mjs",
      "tests/operator-workflow.test.mjs",
      "tests/review-direct-receipts.test.mjs",
      "tests/review-candidate.test.mjs",
      "tests/orchestration-corrections.test.mjs"
    ],
    [
      "node",
      "--test",
      "tests/documentation.test.mjs"
    ],
    [
      "node",
      "--test",
      "tests/claude-packaging.test.mjs",
      "tests/well-known-skills.test.mjs",
      "tests/release-notes.test.mjs"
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
      "test"
    ],
    [
      "npm",
      "run",
      "test:security"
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
    "stop": "Local commits require later verified exact Goal Contract approval and a separate verified local execution grant permitting commits. Stop at local finish-ready or earlier on conflict, drift, failed preflight or exhaustion."
  },
  "budgets": {
    "minutes": 120,
    "corrections": 3
  }
}
```
