---
metadata_version: 1
artifact: proposal
change: wiki-delivery-sync-adversarial-cli-hardening-01m8s2z0z36qn9aq2sxnz77swc
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/138
---

# Proposal

## Why

Deferred local CLI edge cases can overwrite vault content, hide overlapping work, misidentify repositories or prevent complete validation. Address the deferred decisions from issue #133 and PR #134.

## What Changes

- Bind scaffold writes to checked snapshots under the lock, distinguish host-qualified repositories, preserve customized migration files, and reject invalid present hosts.
- Fail closed on missing or conflicting project identity and proposal evidence, and compare canonical spec paths with declared paths.
- Use verified hosts for supported remote queries, enumerate linked worktrees even with an unborn primary HEAD, validate enumerated project keys, and return structured tracked-symlink findings.
- Add focused deterministic regressions and synchronize affected package versions, inventories and documentation.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `delivery-wiki`: Safe vault operations, identity, overlap checks, reconciliation and validation.

## Impact

The wiki skill scripts, package metadata, delivery-operations marketplace bundle, affected documentation and tests change. Existing vault layout and starter ZIP schema remain compatible; invalid or ambiguous inputs fail closed. Linux, macOS and Windows support remains required. This Phase 1 grant authorizes planning, issue creation, validation, draft commit and review preparation only; implementation and publication require separate authority.

## Scope

The wiki-delivery-sync package, focused delivery-operations tests, relevant package and documentation inventories, marketplace version and delivery-wiki specification are in scope. Mechanical companions are updated as necessary for the changed package and bundle.

## Hard Invariants

- Keep every wiki-delivery-sync script at or below 55,000 bytes.
- Preserve Linux, macOS and Windows behavior and zero-finding opengrep and skills-guard status.

## Non-Goals

- No vault layout changes.
- No starter ZIP schema changes.
- No OpenSpec delivery control plane changes.

## Goal Contract

```openspec-goal-contract
{
  "schemaVersion": 1,
  "outcome": "Harden local-CLI edge cases in wiki-delivery-sync deferred from issue #133 and PR #134.",
  "scope": ["skills/delivery-operations/wiki-delivery-sync", "tests/delivery-operations.test.mjs", "tests/claude-packaging.test.mjs", "tests/well-known-skills.test.mjs", "tests/documentation.test.mjs", "tests/publishing.test.mjs", ".claude-plugin/marketplace.json", "README.md", "docs", "openspec/specs/delivery-wiki"],
  "invariants": ["Keep every wiki-delivery-sync script at or below 55,000 bytes.", "Preserve Linux, macOS and Windows behavior and zero-finding opengrep and skills-guard status."],
  "nonGoals": ["No vault layout changes.", "No starter ZIP schema changes.", "No OpenSpec delivery control plane changes."],
  "adaptableAssumptions": ["Implementation may use equivalent fail-closed mechanisms that preserve the specified observable behavior and existing platform support."],
  "acceptance": ["All specified scaffold, overlap, reconciliation, path and validation cases have deterministic focused regression coverage, preserve user content and fail closed on ambiguity.", "Synchronize package and bundle versions and all affected documentation and inventory assertions.", "Pass the specified local gates, preserve zero security findings and obtain independent exact-candidate review before finish readiness."],
  "gates": [["node", "--test", "tests/delivery-operations.test.mjs"], ["npm", "test"], ["npm", "run", "build"], ["openspec", "validate", "wiki-delivery-sync-adversarial-cli-hardening-01m8s2z0z36qn9aq2sxnz77swc", "--strict"], ["npm", "run", "validate:openspec", "--", "--require-issue"], ["sh", "-c", "test -n \"$OPENGREP_RULES\" && opengrep scan --config \"$OPENGREP_RULES\" --error ."], ["npm", "run", "test:security"], ["git", "diff", "--check"]],
  "localAuthority": {"commits": true, "stop": "Stop at verified local finish readiness or on scope, authority, evidence or budget drift; protected finish requires separate authorization."},
  "budgets": {"minutes": 30, "corrections": 3}
}
```

The scanner gates run against the exact candidate in a clean standalone detached checkout. `OPENGREP_RULES` names the trusted, pinned local rules configuration and its successful `--error` scan must report zero findings. `HERMES_SOURCE` names the trusted scanner checkout for `npm run test:security`; retain its version and hash, the complete report, and verify zero skills-guard findings for the candidate. Missing tools, rules, scanner source or evidence blocks acceptance; these gates do not authorize a network scan or publication.
