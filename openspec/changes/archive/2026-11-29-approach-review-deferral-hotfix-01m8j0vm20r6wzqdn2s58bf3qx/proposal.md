---
metadata_version: 1
artifact: proposal
change: approach-review-deferral-hotfix-01m8j0vm20r6wzqdn2s58bf3qx
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/99
---
# Fix approach review replay for declared deferrals

## Why

Approach-mode Direct-CLI replay blocks freeze-ready reviews with valid declared deferrals or containment boundaries even though charter-v1 admits them. This prevents the planning review of parallel-gates-and-incremental-review-speedup-01m8hr9dsxmnrvz3ate0esbq6p (#98) from reaching verifier-native readiness.

## What Changes

- Preserve freeze-ready when the admitted approach receipt contains only valid declared deferrals and containment boundaries and has no open in-scope ledger item; keep actual gaps blocking.
- Add focused regressions for both proof levels and negative controls, update the contained review requirement and synchronize affected package versions and pins.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `contained-independent-review`: distinguish admitted approach deferrals from actual coverage gaps during offline replay.

## Impact

The change affects Direct-CLI replay, its tests, the contained-review spec and paired package version references. Existing sealed reviews retain their original verifier. Implementation, profile update, publication and integration require separate authority; this proposal authorizes planning only.

## Goal Contract

```openspec-goal-contract
{
  "schemaVersion": 1,
  "outcome": "Restore approach-mode freeze readiness for valid declared deferrals and containment boundaries while retaining all review coverage and identity protections.",
  "scope": [
    ".claude-plugin/marketplace.json", "README.md", "docs/claude-installation.md", "docs/claude-reviewer.md", "docs/openspec-installation.md", "docs/openspec-workflow.md", "docs/worker-runtime.md", "openspec/specs/contained-independent-review/spec.md", "skills/autonomous-ai-agents/autonomous-implementation-review/SKILL.md", "skills/autonomous-ai-agents/autonomous-implementation-review/scripts/review-candidate.mjs", "tests/claude-packaging.test.mjs", "tests/openspec-metadata.test.mjs", "tests/openspec-routing.test.mjs", "tests/review-candidate.test.mjs", "tests/review-direct.test.mjs"
  ],
  "invariants": [
    "Do not weaken candidate-mode zero-waiver coverage, packet-gap or open in-scope ledger blocking, exact identity and receipt framing, or whole-file proof.",
    "Keep the unmodified Hermes skills-guard-v16 scanner and negative controls; candidate adds no findings, severity or occurrences versus the verified main baseline."
  ],
  "nonGoals": [
    "Changes to openspec/specs/openspec-integration/spec.md, delivery policy, proof selection, historic evidence or reviewer packet limits.",
    "Implementation before exact plan approval and a separate local grant; profile updates, publication, integration and issue closure during planning."
  ],
  "adaptableAssumptions": ["Regression fixture layout may adapt within the declared scope; existing sealed evidence retains its original verifier."],
  "acceptance": [
    "For whole-file and receipt-only proof, zero-finding approach receipts containing valid declared-deferral and containment-boundary entries remain freeze-ready. Packet-gap and open in-scope ledger items remain blocked. Candidate zero-waiver, identity, framing and whole-file proof controls continue to pass.",
    "Promote the contained-review delta and bump the core skill from 0.28.0 to 0.28.1 and autonomous-orchestration from 1.18.0 to 1.18.1; synchronize affected guides and assertions, including the routing version assertion and current-spec promotion coverage.",
    "Compare full package scans at the exact verified main and candidate using the same unmodified scanner and negative controls; retain reports and a finding-level diff with no new findings, severity, occurrences or package verdict increases.",
    "The complete exact candidate and required context must fit one review packet under the pinned verifier; verify offline before launch and stop if it does not. Require exact identity, selected proof and zero unresolved findings or waivers."
  ],
  "gates": [["npm", "test"], ["npm", "run", "build"], ["openspec", "validate", "--all", "--strict"], ["npm", "run", "validate:openspec", "--", "--require-issue"], ["python3", "-B", "tests/security_scan_test.py"]],
  "localAuthority": {"commits": true, "stop": "After separate exact approval and local grant, stop at the independently accepted exact local candidate or on scope drift, a failed gate, infeasible one-packet review or exhausted authority. Protected finish and profile sync require separate authorization."},
  "budgets": {"minutes": 30, "corrections": 3}
}
```
