# Delivery wiki delta

## MODIFIED Requirements

### Requirement: Detect overlapping work against verified identity
Overlap checks SHALL verify project identity and inspect all matching verified proposal evidence, including canonical spec paths. With explicit online opt-in, they SHALL also inspect open PRs and their head branches for overlap with candidate scope.

#### Scenario: Project identity missing or inconsistent
- **WHEN** PROJECT.md is missing or its identity disagrees with an existing private binding, including a removed repository field
- **THEN** reject the check instead of treating the project as vault-only

#### Scenario: Multiple matching worktrees
- **WHEN** distinct verified worktrees for one change contain conflicting proposal evidence
- **THEN** reject the conflict or require an explicitly selected authoritative worktree rather than trusting inventory order

#### Scenario: Spec scope and path scope overlap
- **WHEN** one brief declares a scope_specs capability and another edits a path in its canonical openspec/specs/<capability>/ directory
- **THEN** report the overlap

#### Scenario: Remote candidate conflicts
- **WHEN** online preflight finds an open PR whose changed paths intersect a candidate brief's file, directory, skill or capability scope
- **THEN** report the PR, head branch and intersecting paths as a conflict
- **AND** leave Git and GitHub state untouched

#### Scenario: Incomplete online overlap evidence
- **WHEN** an online query is denied, incomplete or cannot establish the PR head and changed paths
- **THEN** report the unavailable evidence without a clean remote overlap verdict

#### Scenario: An independent remote claim is compared
- **WHEN** an online overlap query sees the candidate’s own PR and an independent PR on another claimed branch with renamed files
- **THEN** exclude only the positively identified own claim and compare both the old and new paths of the independent PR against the candidate scope

### Requirement: Reconcile verified repository and checkout state
Reconciliation SHALL keep host-qualified remote queries and checkout availability distinct from the existence of a primary HEAD. By default verify local worktree drift for all active briefs. Explicit change ID or public operator selection SHALL scope local worktree checks while preserving primary-checkout safety.

#### Scenario: Remote provider
- **WHEN** a verified repository uses a supported GitHub host
- **THEN** use that host in the repository selector for issue and pull request queries

#### Scenario: Unsupported remote provider
- **WHEN** a verified repository uses an unsupported provider
- **THEN** leave remote verification pending and issue no supported-provider query for that repository

#### Scenario: Unborn primary checkout
- **WHEN** a verified primary checkout has an unborn HEAD and linked worktrees exist
- **THEN** enumerate the linked worktrees and flag mismatched brief worktree_head values

#### Scenario: Independent operators share active briefs
- **WHEN** selection by exact change ID or public operator identifies locally active work and a teammate's worktree exists only on another machine
- **THEN** check selected worktrees for missing, orphaned or divergent custody using verified local identity
- **AND** keep the teammate's brief visible in view, recap and overlap checks without reporting their missing local worktree as drift

#### Scenario: Local safety failure
- **WHEN** the primary checkout is dirty, a relevant path traverses a symlink or junction, or a selected active change lacks a matching worktree or head
- **THEN** report the corresponding local drift even in scoped mode

#### Scenario: Relevant online references
- **WHEN** online reconciliation sees active briefs with declared issues and PRs and other unrelated open repository items
- **THEN** verify the declared repository, reference state, PR branch and applicable head
- **AND** flag unlinked open PRs on claimed change branches without requiring global issue or PR set equality

## ADDED Requirements

### Requirement: Verify portable wiki checkout identity
Wiki checkout and repository verification SHALL recognize equivalent Windows canonical paths and distinguish inaccessible custody from a verified remote identity mismatch. Wiki moves SHALL preserve source and destination custody during a bounded retry for transient Windows rename failures.

#### Scenario: Equivalent registered paths
- **WHEN** Git and the operating system report the same Windows checkout using different drive-letter casing or separators
- **THEN** accept the same canonical checkout while refusing traversal through symlinks or junctions

#### Scenario: Denied access
- **WHEN** filesystem or Git inspection returns an access denial for a bound checkout
- **THEN** report access denial without asserting repository identity mismatch

#### Scenario: Transient or persistent rename failure
- **WHEN** an untracked wiki file move encounters transient Windows EPERM, EBUSY or EACCES
- **THEN** retry within a fixed bound while preserving collision checks and atomic replacement rules
- **AND** surface persistent failure without reporting a completed move

### Requirement: Diagnose pre-dispatch readiness offline
Doctor SHALL report missing Git commit identity and warn when the bound target declares dependencies but lacks installed modules. Opt-in readiness lint SHALL report unusable scope paths and unsequenced skill or capability overlaps in next briefs.

#### Scenario: Fresh host
- **WHEN** the effective Git author name or email is unset or declared dependencies have no node_modules directory
- **THEN** report the missing identity or dependency installation as applicable before dispatch

#### Scenario: Conflicting next briefs
- **WHEN** doctor or wave-plan opts into readiness lint and two next briefs with no dependency overlap on a skill or capability
- **THEN** warn about the specific pair and overlap
- **AND** distinguish a missing path from a declared new file under an existing parent directory

#### Scenario: No online opt-in
- **WHEN** reconcile, doctor or overlap-check runs without explicit online opt-in
- **THEN** issue zero network calls

### Requirement: Distinguish machine paths from prose
Wiki hygiene SHALL flag real machine-local absolute paths and allow slash-separated prose containing the same directory words.

#### Scenario: Prose and paths
- **WHEN** a checked document contains prose such as `client/home/settings` and an absolute user, home or mount path
- **THEN** report the absolute path and allow the prose

### Requirement: Coordinate parallel changes through Git
The operator guidance SHALL describe separate per-change worktrees, a clean primary checkout, and rebasing shared wiki lane edits and parallel companions on verified Git evidence. Issues and PRs SHALL act as shared observations and OpenSpec tasks SHALL remain the sole task authority.

#### Scenario: Concurrent wiki lane updates
- **WHEN** two operators move or ship disjoint briefs against a shared remote
- **THEN** the documented workflow refreshes and rebases before lane mutations and uses the expected Git head to detect stale updates
- **AND** ambiguous conflicts stop for reconciliation before either operator reports success
