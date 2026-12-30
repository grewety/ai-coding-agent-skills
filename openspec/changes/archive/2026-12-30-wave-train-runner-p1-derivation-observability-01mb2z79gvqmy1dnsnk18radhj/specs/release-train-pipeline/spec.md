## ADDED Requirements

### Requirement: Protect runner checkpoints

The runner SHALL be sole writer of two pretty-printed JSON formats under the private records root. No database or new cursor journal is permitted.

#### Scenario: Checkpoint contents
- **WHEN** the runner records a wave and its slots
- **THEN** each change's `runner-slot.json` binds change and wave to host_id, boot ID, PID, opaque process start token, launch_id, state, stage, head, deadline_at, last_tick_at, cumulative attempts and spend, planCommit and planDigest, and runner-captured gate and review receipts
- **AND** `waves/<wave_id>.json` freezes grant_id, wave_ordinal, members and started_at with idempotent closeout checklist pointers

#### Scenario: Unsafe storage
- **WHEN** a path crosses a link, junction, reparse point or WSL2 DrvFs mount, or owner custody and POSIX 0700 directories and 0600 files or private NTFS ACLs cannot be verified
- **THEN** reject access before reading payloads or publishing

#### Scenario: Replacement interrupted
- **WHEN** the writer replaces a checkpoint
- **THEN** sync a private sibling temporary file before atomic rename, retry only transient Windows EPERM or EBUSY within a finite bound and preserve the previous checkpoint on publication failure

### Requirement: Derive one safe slot outcome

Inspection SHALL apply safety guards before exact-HEAD prerequisites and return one advisory outcome. Driver handover claims SHALL never establish authority, merge, gate or review success, deadlines or process termination.

#### Scenario: Required observations
- **WHEN** inspecting a slot
- **THEN** verify wiki brief `change_id`, `lane`, `stage` and `scope_paths` for admission and use that scope for dirty diffs
- **AND** under a verified approved frozen plan, read OpenSpec `tasks.md` at exact candidate HEAD. Treat the candidate as implemented only when all required tasks are checked. Any unchecked required task selects phase2-apply when guards pass and PR absence is confirmed
- **AND** hold on missing or contradictory evidence from any required source

#### Scenario: Unsafe or incomplete evidence
- **WHEN** required records are missing, unreadable or corrupt, identities or host disagree, exit is unproven for an inactive owner, limits are exhausted, Git is rebasing, merging, cherry-picking or index-locked, or GitHub evidence is unavailable, incomplete or contradictory
- **THEN** hold without dispatch, including on snapshot errors that might conceal a PR

#### Scenario: Existing launch
- **WHEN** ownership is proven live or launching intent remains unresolved
- **THEN** report running for a verified live owner with valid evidence and hold otherwise, even after deadline expiry

#### Scenario: Interrupted work
- **WHEN** a proven dead owner leaves dirty work
- **THEN** suggest inspect-and-recover only for an unambiguous in-scope diff and hold otherwise

#### Scenario: Matching PR
- **WHEN** a unique PR matches the candidate and guards pass
- **THEN** suggest closeout only for merged state with verified merge commit, never from ancestry alone
- **AND** hold merged without proof, closed-unmerged, draft, CONFLICTING or DIRTY cases
- **AND** for open PRs take the first match in order, even when BLOCKED
  1. review-fix for failed checks or REQUEST_CHANGES
  2. update-branch for BEHIND with a clear Refinery lock
  3. wait for pending or RUNNING checks
  4. merge-ready for CLEAN with passing required checks, satisfied reviews, zero unresolved threads and a clear Refinery lock
  5. hold otherwise, including unexplained BLOCKED, unresolved threads alone or unknown mergeability

#### Scenario: Refinery lock
- **WHEN** evaluating BEHIND or an otherwise merge-ready PR
- **THEN** check the `wave-train.mjs` Refinery lock record read-only before suggesting update-branch or merge-ready
- **AND** stop without falling through if the lock is unclear or held. Wait without dispatch for another slot's verified legitimate repository claim and hold for any other held, unreadable or mismatched claim

#### Scenario: Confirmed absence
- **WHEN** complete all-state PR discovery proves absence and guards pass
- **THEN** suggest push-and-pr for passing gates and approved review, review-fix for actionable findings after passing gates, dispatch-review for passing gates awaiting review, run-gates for an implemented candidate awaiting gates, phase2-apply for an approved frozen plan awaiting implementation, or phase1-propose for positively verified fresh work
- **AND** require runner receipts for the exact candidate and matching plan for every claimed pass and hold unmatched or conflicting evidence

### Requirement: Inspect without effects

The runner SHALL support human and equivalent `--json` output without writing records, Git, worktrees, wiki or GitHub, dispatching work or changing legacy command semantics.

#### Scenario: Explain a slot
- **WHEN** an operator uses `status` or `explain-slot <change_id>`
- **THEN** show all slots or the named slot with derived state, HEAD, owner PID, age, deadline, last_tick_at, next action and redacted supporting evidence, marking unavailable values explicitly

#### Scenario: Scheduler environment
- **WHEN** an operator uses `doctor --timer-context`
- **THEN** report effective PATH tool availability, gh authentication, noninteractive SSH or keychain access, DrvFs and private custody checks without revealing credentials or repairing failures
- **AND** report unsuccessful readiness on failed or unverifiable checks
