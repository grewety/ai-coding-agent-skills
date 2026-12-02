---
metadata_version: 1
artifact: proposal
change: xdg-records-standalone-config-and-ttl-01m8hz8x0zx2x4a0e427gpshs4
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/177
---
# Proposal

## Why
Durable reviewer configuration and large transient verification artifacts currently accumulate together. Separate their lifetimes without compromising evidence custody or deleting active work.

## What Changes
Resolve standalone config, per-change state and disposable cache roots across Linux, macOS and Windows; safely stage and quarantine scratch; and provide a conservative seven-day pruning command. Preserve pinned overrides and warn about legacy locations. Synchronize skill packages, documentation, versions and tests.

## Capabilities
### New Capabilities
- `xdg-records-layout`: cross-platform records, scratch and retention behavior.

### Modified Capabilities
None. Existing integration spec stays within its size ceiling.

## Impact
Both delivery and independent-review packages and their documented packaging companions are affected. Planning grants no implementation, publication or installation authority; local execution and protected finish require their own authority.

```openspec-goal-contract
{"schemaVersion":1,"outcome":"Adopt a deterministic cross-platform directory layout across Linux, macOS, and Windows so durable project and reviewer configuration lives under config, per-change verification records live under state with a seven-day post-ship TTL, and scratch worktrees live under cache and are cleaned up on finish.","scope":["skills/software-development/openspec-delivery","skills/autonomous-ai-agents/autonomous-implementation-review","openspec/specs/xdg-records-layout","docs/openspec-operator-runbook.md","docs/openspec-workflow.md","docs/claude-installation.md","docs/claude-reviewer.md","docs/openspec-installation.md","docs/worker-runtime.md","README.md","AGENTS.md",".claude-plugin/marketplace.json","tests"],"invariants":["Verification records and standalone config remain outside the target working tree.","Pruning never touches config, follows symlinks outside roots, or removes active or unshipped changes.","Explicit configuration and records overrides remain deterministic."],"nonGoals":["Deleting Git history, GitHub records, or shipped wiki briefs.","Automatically migrating or deleting legacy directories without explicit opt-in."],"adaptableAssumptions":["Legacy flat records and host-configs may remain readable with warnings without automatic migration."],"acceptance":["Cross-platform resolution, overrides, safe permissions, Windows guards, scratch quarantine and conservative TTL pruning satisfy the xdg-records-layout scenarios.","Existing pinned runs and retained evidence remain usable; config never defaults inside ephemeral records.","Delivery and review packages stay at or below 50 files; existing integration spec stays at or below 45000 bytes; skill and bundle versions and affected companions are synchronized.","Focused cross-platform and negative tests, full tests, build, strict OpenSpec and issue-required metadata validation pass."],"gates":[["node","--test","tests/xdg-records.test.mjs"],["npm","test"],["npm","run","build"],["openspec","validate","--all","--strict"],["npm","run","validate:openspec","--","--require-issue"]],"localAuthority":{"commits":true,"stop":"Material scope drift, weakened safeguards, missing authority or exhausted budget"},"budgets":{"minutes":120,"corrections":2}}
```
