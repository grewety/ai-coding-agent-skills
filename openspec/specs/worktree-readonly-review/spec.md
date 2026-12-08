---
metadata_version: 1
artifact: spec
capability: worktree-readonly-review
---
# worktree-readonly-review Specification

## Purpose

Provide a cross-family independent review of a clean worktree revision with a
verifiable write boundary and structured review results.

## Requirements

### Requirement: Independent read-only worktree review

The reviewer SHALL run a fresh, cross-family Direct-CLI review against an exact clean worktree revision, with a bound client and model, a verified read-only boundary, and stdin or file prompt transport. It SHALL handle native POSIX and Windows Git paths, including WSL-linked Git metadata on Windows.

#### Scenario: Review succeeds on a clean exact candidate

- **WHEN** a supported reviewer returns a valid result and the exact worktree revision remains clean
- **THEN** the runner emits a receipt with client, model, session identifier, turns, cost, error status, verdict, findings and coverage limitations

#### Scenario: The worktree changes during review

- **WHEN** revision or workspace integrity differs from the pre-review check
- **THEN** the runner fails the review and withholds an accepted receipt

### Requirement: Deterministic worktree review pre-digest

The repository runner SHALL prepare an exact-candidate prompt from canonical base and head commit IDs. It SHALL read the diff and mechanical inventory from committed objects and identify any supplied candidate-check summary as operator input.

#### Scenario: First-round prompt is reproducible

- **WHEN** the operator prepares a review twice with identical commits and inputs
- **THEN** the prompts contain identical diff statistics, changed paths, skill file and character counts, changed script and current spec sizes, and skill and marketplace version pins
- **AND** a dry run completes without launching a reviewer

### Requirement: Focused delta follow-up

The repository runner SHALL bind a supplied prior verdict to its exact head and require that head to precede the current candidate within the review range.

#### Scenario: Review a correction

- **WHEN** a prior verdict and its head are supplied for a newer candidate
- **THEN** the prompt lists the prior findings as verification items, gives the incremental diff and directs the reviewer to check for regressions

#### Scenario: Reject a mismatched predecessor

- **WHEN** the prior verdict names a different head or falls outside the review range
- **THEN** the runner fails before launching a reviewer

### Requirement: Strict exact-candidate verdict

The repository runner SHALL require a read-only launch and a structured verdict naming the exact candidate with an approve or changes-requested disposition, findings and coverage limitations.

#### Scenario: Return a valid verdict

- **WHEN** the read-only reviewer settles successfully with a valid verdict for the candidate and the workspace identity remains unchanged
- **THEN** the runner emits the validated verdict

#### Scenario: Refuse unsafe or invalid review evidence

- **WHEN** the worktree is dirty without an explicit override, the worktree identity changes, the transport fails or the result is malformed or names a different commit
- **THEN** the runner exits unsuccessfully and withholds the verdict

### Requirement: Worktree-scoped checkout integrity

The repository runner SHALL verify the reviewed worktree HEAD, checked-out branch ref, status and content before and after review. The selected base commit SHALL remain unchanged and an ancestor of the candidate.

#### Scenario: A sibling worktree commits

- **WHEN** a sibling branch outside the review range advances during review
- **THEN** an otherwise unchanged candidate remains eligible for a verdict

#### Scenario: The review checkout or base changes

- **WHEN** the current branch identity, worktree state, or selected base changes
- **THEN** the runner fails the review and withholds the verdict

### Requirement: Explicit Claude host OAuth

The repository runner SHALL accept `--host-auth` only for Claude. A live host-auth launch SHALL prefer the explicit environment token and otherwise read a nonempty `claudeAiOauth.accessToken` from the host Claude credentials file. It SHALL launch in plan mode, keep file-write denial and pre- and post-review integrity checks, and keep the default isolated authentication path supported.

#### Scenario: Run a sandboxed Claude OAuth review

- **WHEN** the operator opts in and provides a Claude OAuth token
- **THEN** the sandboxed Claude client uses that token in plan mode with editing tools disabled
- **AND** the sandbox probe and recorded review evidence contain no OAuth token

#### Scenario: Use existing host credentials

- **WHEN** the operator opts in without an explicit token
- **THEN** the runner reads the regular credentials file from the selected Claude configuration directory or default host profile
- **AND** missing, malformed, or linked credentials fail before the review launches

### Requirement: Prior approval advisories

The repository runner SHALL accept non-blocking low findings on an approved prior verdict and reject findings of any severity on a fresh approval.

#### Scenario: Follow up on an approved prior review

- **WHEN** a prior direct or Claude-enveloped approval at the matched predecessor includes a valid low finding
- **THEN** the follow-up prompt carries the finding into its checklist
