---
metadata_version: 1
artifact: proposal
change: wave5-friction-reduction-and-headroom-recovery-01m8tegp23n4mn1cdnj4jheg1r
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/165
---
# Proposal

## Why
Wave 5 exposed manual review-admission and finish-check friction, and the delivery package has exhausted its file allowance and nearly exhausted its guard byte allowance.

## What Changes
- Recover delivery package and guard headroom without changing existing custody behavior.
- Author and verify a token-budget review admission in one offline command.
- Extend the existing bounded PR watcher with `--settle-all` to settle all active checks, including Aikido Deep Review, and report compact exact-head observations; preserve default behavior.
- Stamp valid identity frontmatter on newly promoted current specs before closure metadata validation.
- Synchronize focused tests, capability deltas, documentation and affected packaging companions.

## Capabilities
### New Capabilities
None.

### Modified Capabilities
- `openspec-protected-finish`: bounded complete-check observation and promoted-spec identity.
- `contained-independent-review`: deterministic offline admission authoring and verification.

## Impact
The two portable skill packages, their selected documentation and tests, and mechanical packaging companions are affected. Existing interfaces and security guarantees remain compatible. Sibling Driver exclusive paths are excluded. Planning alone authorizes neither execution nor publication; local execution and protected finish remain separate decisions. The Supervisor independently verified issue #165 against the repository and change.

```openspec-goal-contract
{"schemaVersion":1,"outcome":"Eliminate Wave 5 review and protected-finish friction while recovering safe delivery package headroom.","scope":["skills/software-development/openspec-delivery","skills/autonomous-ai-agents/autonomous-implementation-review","skills/software-development/AGENTS.md","skills/autonomous-ai-agents/AGENTS.md","docs/openspec-workflow.md","docs/claude-reviewer.md","openspec/specs/openspec-protected-finish","openspec/specs/contained-independent-review","tests/delivery-preflight.test.mjs","tests/review-candidate.test.mjs",".claude-plugin/marketplace.json","README.md","AGENTS.md","tests/claude-packaging.test.mjs","tests/well-known-skills.test.mjs"],"invariants":["Preserve review independence, charter-v1, budget caps and custody invariants.","Keep shared planning-inventory and low-touch-policy copies byte-identical.","Preserve existing behavior and enforce package, script and spec size limits."],"nonGoals":["Edit sibling Driver exclusive paths.","Publish, integrate or modify installed profiles."],"adaptableAssumptions":["Existing settle-all behavior can be extended without weakening its bounded exact-head checks."],"acceptance":["Delivery has at most 46 files and change-guard.mjs at most 50000 bytes; other core scripts and skills remain within 55000 bytes and 50 files and promoted specs within 45000 bytes.","One offline command writes mode-0600 schema-2 token admission with positive overhead and verifies it against the exact runtime and ledger.","With --settle-all the bounded PR watcher waits for all active checks including Aikido and reports merge state, checks and unresolved threads without weakening head or ambiguity checks; without it existing required-check completion behavior remains unchanged.","Newly promoted current specs receive valid capability identity before metadata validation without overwriting existing invalid metadata.","Focused tests, full tests, build, strict OpenSpec and issue-required metadata validation pass; documentation and package companions match."],"gates":[["npm","test"],["npm","run","build"],["npm","run","validate:openspec","--","--require-issue"],["openspec","validate","wave5-friction-reduction-and-headroom-recovery-01m8tegp23n4mn1cdnj4jheg1r","--strict"]],"localAuthority":{"commits":true,"stop":"Material scope drift, weakened safeguards, missing authority or exhausted budget"},"budgets":{"minutes":120,"corrections":2}}
```
