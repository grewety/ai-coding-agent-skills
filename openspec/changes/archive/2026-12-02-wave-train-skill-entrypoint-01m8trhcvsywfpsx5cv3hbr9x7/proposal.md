---
metadata_version: 1
artifact: proposal
change: wave-train-skill-entrypoint-01m8trhcvsywfpsx5cv3hbr9x7
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/174
---
# Proposal

## Why

Hand-maintained Wave-Train prompts duplicate evolving operational rules and drift between vaults. A named skill entrypoint can hold the defaults and preserve the existing safety and phase boundaries.

## What Changes

- Add explicit `/release-train-supervisor wave-train [<project>]` and `$release-train-supervisor wave-train [<project>]` with bounded defaults and explicit overrides. Plain supervisor resume remains manual.
- Resolve the project, vault and private pause-file root from verified evidence or stop with a manual Decision Card. Start from the structured wave handover and retain recap, promotion, safety checks and fresh-session rotation.
- Align generated and template resume guidance, package versions, installation documentation and focused tests. Preserve existing long-form grants and existing vault files unless an authorized wiki operation changes them.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `release-train-supervision`: explicit short train invocation, bounded defaults and fail-closed resolution.
- `delivery-wiki`: minimal generated train guidance pointing to the explicit invocation.

## Impact

The two delivery-operations packages, their tests, marketplace bundle and installation/workflow documentation are in scope. Existing long-form overrides and valid grants remain supported. Invocation is a bounded train request only when the adopting project permits it; phase-specific, external, spending and governance authority remains independently verified. This plan grants no implementation, publication, installation-profile or external write authority.

```openspec-goal-contract
{
  "schemaVersion": 1,
  "outcome": "Replace hand-maintained Wave-Train launch prompts with an explicit short skill invocation that owns bounded defaults and preserves fail-closed authority and manual resume.",
  "scope": ["skills/delivery-operations/release-train-supervisor", "skills/delivery-operations/wiki-delivery-sync", "skills/delivery-operations/AGENTS.md", "openspec/specs/release-train-supervision", "openspec/specs/delivery-wiki", "docs/delivery-operations.md", "docs/claude-installation.md", "docs/openspec-installation.md", "docs/openspec-workflow.md", "README.md", "AGENTS.md", ".claude-plugin/marketplace.json", "tests/delivery-operations.test.mjs", "tests/delivery-operations-wave-train.mjs", "tests/claude-packaging.test.mjs", "tests/well-known-skills.test.mjs", "tests/documentation.test.mjs"],
  "invariants": ["Plain supervisor invocation never grants Wave-Train authority.", "Explicit Wave-Train retains bounded stops, human governance and phase grants.", "Capability specs remain within 45000 bytes and packages within 50 files.", "Synchronize affected documentation, versions and packaging tests."],
  "nonGoals": ["Remove explicit long-form overrides.", "Automatically modify existing adopter vaults outside authorized wiki commands."],
  "adaptableAssumptions": ["Existing pause-<id> validation and generated resume wording can be extended compatibly to support the new defaults."],
  "acceptance": ["Explicit invocation, defaults, overrides and ambiguous-context stops meet both delta specs while plain resume stays manual.", "Existing grants and explicit overrides continue to work; affected package inventories, versions, documentation and tests agree.", "The declared local gates pass."],
  "gates": [["npm", "test"], ["npm", "run", "build"], ["openspec", "validate", "--all", "--strict"], ["npm", "run", "validate:openspec", "--", "--require-issue"]],
  "localAuthority": {"commits": true, "stop": "Stop for scope or invariant drift, unresolved safety or authority ambiguity, or exhausted budget."},
  "budgets": {"minutes": 120, "corrections": 3}
}
```
