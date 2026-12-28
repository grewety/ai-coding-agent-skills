---
metadata_version: 1
artifact: proposal
change: annotated-diff-review-grounding-and-rubric-01maye6m0ncn6q6q7h6a21w3cc
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/1149
---

# Ground review findings in annotated diffs

## Why

Reviewers can cite guessed lines outside a reviewed diff, while reviews lack explicit guidance for comment quality, test quality and V0 scope. Repository-specific conventions need a bounded, subordinate input without weakening sealed review or safety guarantees.

## What Changes

- Annotate packet diffs with exact old and new line anchors and validate inline findings against a packet-bound index; preserve legacy receipt replay.
- Add a concise V0, comments and tests rubric and an opt-in, fail-closed repository-local specialization limited to approved categories.
- Cover rendering, admission, containment and packaging with offline deterministic tests and synchronize release companions.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

None. This additive review-tool hardening and documentation preserves existing sealed packet and receipt contracts; `skip_specs: true` and prescribed steps select Task-Guided execution, with no capability delta.

## Impact and authority

Phase 1 permits only planning files in this change, uncommitted. Future implementation requires accepted charter-v1 review, a frozen approved plan and a separate bounded grant. Protected finish and external runs remain separately authorized. Stop on material drift, missing custody, unclear authority or exhausted budget. No shared delivery helper, OpenSpec delivery package, installed profile or shard inventory changes are in scope. Preserve existing receipts, sandbox, output schema, signing and security gates.

The exact prospective `scope_paths` are:

```json
[
  "openspec/changes/annotated-diff-review-grounding-and-rubric-01maye6m0ncn6q6q7h6a21w3cc/**",
  "skills/autonomous-ai-agents/autonomous-implementation-review/scripts/review-inputs.mjs",
  "skills/autonomous-ai-agents/autonomous-implementation-review/scripts/review-candidate.mjs",
  "skills/autonomous-ai-agents/autonomous-implementation-review/scripts/review-schemas.mjs",
  "skills/autonomous-ai-agents/autonomous-implementation-review/scripts/review-direct-receipt.mjs",
  "skills/autonomous-ai-agents/autonomous-implementation-review/references/worker-handoff.md",
  "skills/autonomous-ai-agents/autonomous-implementation-review/SKILL.md",
  "tests/review-annotated-diff.mjs",
  "tests/review-candidate.test.mjs",
  "tests/release-notes.test.mjs",
  ".claude-plugin/marketplace.json",
  "CHANGELOG.md",
  "README.md",
  "AGENTS.md",
  "skills/autonomous-ai-agents/AGENTS.md",
  "docs/claude-installation.md",
  "docs/claude-reviewer.md",
  "docs/environment-preparation.md",
  "docs/openspec-installation.md",
  "docs/openspec-workflow.md",
  "docs/worker-runtime.md",
  "tests/claude-packaging.test.mjs",
  "tests/well-known-skills.test.mjs",
  "tests/documentation.test.mjs"
]
```

## Goal Contract scope

The prospective scope is exactly the `scope_paths` above, including `tests/release-notes.test.mjs`; runtime inventory and delivery-runtime implementation remain unchanged.

## Review charter

```json
{
  "charter": {
    "clauses": [
      "Exact packet-bound diff grounding",
      "Review rubric and subordinate local conventions",
      "Compatibility, containment and distribution"
    ],
    "boundaries": [
      "Read-only sandbox cannot execute shell commands or rehash external files",
      "Phase 1 is planning only"
    ],
    "tasks": [
      "1.1",
      "1.2",
      "2.1",
      "2.2",
      "3.1",
      "3.2",
      "4.1",
      "4.2"
    ],
    "gates": [
      "node --test tests/review-candidate.test.mjs tests/release-notes.test.mjs tests/delivery-runtime.test.mjs tests/implementer-runtime.test.mjs tests/review-direct-receipts.test.mjs tests/review-direct-runtime.test.mjs tests/review-incremental.test.mjs tests/run-readonly-review.test.mjs tests/claude-packaging.test.mjs tests/well-known-skills.test.mjs tests/documentation.test.mjs tests/check-candidate.test.mjs",
      "node scripts/build-distribution.mjs",
      "openspec validate --all --strict",
      "node scripts/validate-openspec-metadata.mjs --require-issue",
      "node scripts/check-candidate.mjs --base origin/main --json"
    ]
  }
}
```

Standing brief-seal ceilings: `maxMinutes: 120`, `maxReviews: 12`, `budget: {schemaVersion: 2, mode: tokens, maxInvocationTokens: 1000000, maxRunTokens: 10000000, maxChangeTokens: 20000000, maxPackets: 20, maxRounds: 4}`; stricter remaining limits apply. These are ceilings, not authority to execute or spend.

`openspec validate --all --strict` is the approved OpenSpec CLI exception alongside the direct `node` commands.

## Future verification gates

```sh
node --test tests/review-candidate.test.mjs tests/release-notes.test.mjs tests/delivery-runtime.test.mjs tests/implementer-runtime.test.mjs tests/review-direct-receipts.test.mjs tests/review-direct-runtime.test.mjs tests/review-incremental.test.mjs tests/run-readonly-review.test.mjs tests/claude-packaging.test.mjs tests/well-known-skills.test.mjs tests/documentation.test.mjs tests/check-candidate.test.mjs
node scripts/build-distribution.mjs
openspec validate --all --strict
node scripts/validate-openspec-metadata.mjs --require-issue
node scripts/check-candidate.mjs --base origin/main --json
```
