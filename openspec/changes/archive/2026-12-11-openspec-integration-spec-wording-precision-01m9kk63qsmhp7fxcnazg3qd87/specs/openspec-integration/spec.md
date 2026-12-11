## MODIFIED Requirements

### Requirement: Queryable identity metadata
Proposal/design/tasks/current specs MUST use versioned YAML frontmatter. Validate frontmatter-free delta paths separately. Digest identity/navigation in plan. Omit progress/approval/PR state.
#### Scenario: Identity and validation
- WHEN reading issue
- THEN proposal-only full URL, reapprove edits
- WHEN archive
- THEN keep change identity/capability-only specs. Query vault archives, no second tracker
- WHEN duplicate keys/bad types/unknown fields/path conflicts/delta frontmatter
- THEN refuse read-only. No repair/bypass
#### Scenario: Scenario list bullets
- WHEN current-spec/active-delta scenario unfenced
- THEN bar malformed WHEN/THEN/AND: bad/no bullet, no bullet space, suffix colon
- **AND** skip archived deltas

### Requirement: Bounded paid contained-review authorization
Eligible reviews MUST verify integrated mode/phase/ceilings/external host pin via durable accounting. Auto/separate grants. New budgets: tokens/explicit unlimited. Keep frozen pins.
#### Scenario: Default mode and configured ceilings
- WHEN verified parent selects budgets
- THEN one durable cross-run ledger per change: finite review/packet/applicable token caps or tighter grants
#### Scenario: Concurrent or resumed automatic use
- WHEN eligible auto-launch
- THEN check identity/phase/host hash/scope, serialize pre-contact accounting, bar replay/over-allocation
#### Scenario: Missing or exceeded automatic bounds
- WHEN unproved/exceeded phase/pin/bound/accounting
- THEN refuse except eligible cap increases via matching signed extensions within integrated ceiling
#### Scenario: Single-run authority
- WHEN admission/retry/inherited single-run policy
- THEN exact separate budget/exposure grant. No execution/approval/finish/profile writes

### Requirement: Optional candidate-bound local pre-PR harness
Optional external CLI/MCP harness MUST check exact candidate in standalone detached clone pre-final-review/PR push. Seal `schemaVersion`, `harnessId`, `candidate`, `verdict`, `findings`, `observedAt`.
#### Scenario: Configured harness for the committed SHA
- WHEN required pre-review/push
- THEN bind cwd/target to clean standalone detached candidate clone. Run harness. Host checks seal/schema/ID/SHA/verdict. Both must pass. New SHA: rerun
#### Scenario: Reject a linked or mismatched checkout
- WHEN linked/attached/dirty/source-alias/wrong-SHA clone
- THEN no launch. Reject dirty/mismatched results
#### Scenario: Harness disabled
- WHEN disabled
- THEN existing independent review/protected finish rules apply
#### Scenario: Configured check needs separate authority
- WHEN data exposure/cost/automation trigger
- THEN separate prelaunch grant+independent review
#### Scenario: Repository-local harness example
- WHEN illustrating harness/standing $0 triggers
- THEN local Aikido/aikido_deep_review, detached clone/result contracts, linked-worktree `git ls-files` failure. Portable skills: no Aikido adapters/deps

### Requirement: Synchronized Direct-CLI review distribution
Workflow MUST default to one Direct-CLI route, sync setup/docs for both complete skills and Claude bundles, keep pins.
#### Scenario: Verify the exact build and documentation inventory
- WHEN exact candidate
- THEN check exports/shared bytes/versions/links/runnable examples. Sync README/root+skill contracts/Claude+OpenSpec install/workflow/review config/backends/worker runtime/reviewer/runbook/tutorial. Spec ≤63,488 UTF-8 B. Keep archives/essential documented retired receipt refs
#### Scenario: Review governed by an existing plan parent
- WHEN original parent pins plan/run/finish reviewer
- THEN keep exact policy/pins/captures/zero-waiver checks/authority. Defaults need adoption. Migration blocks admission/finish: verify/keep minimal exact field, document where used. Bar mixed/unknown replay schemas

### Requirement: Verified checkbox-only gate inheritance
Task-child gate reuse MUST prove full direct-parent passes+authorized checkbox-only completion.
#### Scenario: Proven task-only child
- WHEN full exact-parent passes, only eligible tasks.md ticks proved
- THEN child SHA: strict OpenSpec/issue-required metadata/task proof. Keep parent bundle/both SHAs. Claim only child gates run
#### Scenario: Any unproved edge
- WHEN child code/mode/other path/ineligible task edits, or missing/stale parent proof
- THEN no reuse; need full exact-child bundle

### Requirement: Archive and candidate CLI help
Both CLIs MUST support `--help`. Any `--repo` MUST name a Git worktree root. Archive defaults CWD, hints missing-dep bootstrap pre-mutation.
#### Scenario: Discover local CLI usage
- WHEN --help
- THEN stdout usage, zero exit pre-deps/inspection/writes
#### Scenario: Candidate default
- WHEN no --repo
- THEN audit script checkout from any CWD
#### Scenario: Invalid repository
- WHEN --repo fails worktree root check
- THEN fail closed, no writes/fallback
