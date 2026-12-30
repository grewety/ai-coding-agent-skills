## MODIFIED Requirements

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
- **AND** hold merged without proof, closed-unmerged, draft, CONFLICTING or DIRTY cases. For open PRs hold UNKNOWN mergeability or unknown merge state before failed checks, change requests, BEHIND or pending checks
- **AND** for remaining mergeable open PRs take the first match in order, even when BLOCKED
  1. review-fix for failed checks or REQUEST_CHANGES
  2. update-branch for BEHIND with a clear Refinery lock
  3. wait for pending or RUNNING checks
  4. merge-ready for CLEAN with passing required checks, satisfied reviews, zero unresolved threads and a clear Refinery lock
  5. hold otherwise, including unexplained BLOCKED or unresolved threads alone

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
- **THEN** show all current slots or the named slot when available with derived state, HEAD, owner PID, age, deadline, last_tick_at, next action and redacted supporting evidence, marking unavailable values explicitly

#### Scenario: Scheduler environment
- **WHEN** an operator uses `doctor --timer-context`
- **THEN** report effective PATH tool availability, gh authentication, noninteractive SSH or keychain access, DrvFs and private custody checks without revealing credentials or repairing failures
- **AND** report unsuccessful readiness on failed or unverifiable checks

#### Scenario: Exhausted grant without a current wave
- **WHEN** legacy status is exhausted and omits the wave
- **THEN** status preserves that summary without slots, while explain-slot checks the named member of the final allowed wave and reports inactive authority on valid evidence
- **AND** reject missing or inconsistent named membership

## ADDED Requirements

### Requirement: Reconcile one bounded tick

The runner SHALL serialize `tick --once` by OS exclusive creation per canonical records root, bind the lock to host, boot, PID and native start token, and bound inline commands and tick duration.

#### Scenario: Contention
- **WHEN** ticks race for a live or abandoned lock
- **THEN** return exit 0 and `{"status":"busy"}` for contention and admit at most one successor after proven local owner death and atomic custody revalidation
- **AND** hold on uncertain identity or foreign custody

#### Scenario: Held or overdue work
- **WHEN** a tick owns the lock, even under pause, grant expiry or pending decisions
- **THEN** inspect every active lease and result, ingest matching receipts once and update last_tick_at independently of dispatch
- **AND** terminate overdue verified local workloads under containment and require proof of full exit before clearing custody or replacing work. Retain custody and raise a Decision Card on uncertainty
- **AND** never judge or signal foreign owners. Use boot-local monotonic elapsed time, conservative UTC across boots and at most one bounded sleep grace per launch. Halt actions on material rollback

### Requirement: Fence detached launches

The runner SHALL persist unique launching intent, stage, HEAD, host, cumulative attempt and spend reservation before spawn and preserve them across retries.

#### Scenario: Interrupted spawn
- **WHEN** the detached wrapper competes with startup grace expiry
- **THEN** allow only one exclusive claim or revocation for that launch_id and forbid late work after revocation
- **AND** require PID, native start token and containment evidence before work, retain supervision through descendant exit, stream private logs and atomically publish a bound result.json
- **AND** revoke unclaimed intent after bounded grace before retry or escalation and hold any ambiguous claim

#### Scenario: Dirty work after verified death
- **WHEN** branch, HEAD, index, tracked and untracked evidence show unambiguous in-scope edits
- **THEN** privately snapshot status and binary changes before at most one governed same-stage recovery launch
- **AND** require a Decision Card for ambiguity, scope escape, failed snapshot or repeated recovery. Never reset, clean, stash or auto-commit edits
