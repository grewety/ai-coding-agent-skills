# Spec Delta

## Purpose

Track published fork contributions while external maintainers control integration and preserve the evidence required to release dependent work.

## ADDED Requirements

### Requirement: Explicit merge authority

The wiki SHALL validate PROJECT.md and project-add options --merge-authority, --upstream-repository and --upstream-branch together. Omitted merge_authority SHALL preserve operator behavior. External authority SHALL require a distinct portable upstream_repository in owner/name form and accept an optional valid upstream_branch.

#### Scenario: Register a fork offline
- **WHEN** a writer previews external registration without a branch
- **THEN** preview makes no network calls or writes and confirmation records the fork and upstream separately
- **AND** authorized inspection resolves the upstream default branch

#### Scenario: Conflicting topology
- **WHEN** authority is unknown, external lacks upstream, operator declares upstream fields or the repository or branch is malformed
- **THEN** check reports invalid metadata and registration refuses writes

### Requirement: Contribution inventory and evidence

The wiki SHALL include contributed immediately before shipped in view and template and generated TRAIN.md boards. Starter and registration SHALL seed briefs/contributed/.gitkeep and upgrade SHALL support older vaults additively.

#### Scenario: Upgrade an existing vault
- **WHEN** the writer confirms the preview and repeats upgrade
- **THEN** the lane exists once, unmanaged content survives and legacy operator projects keep their workflow

#### Scenario: Record a published submission
- **WHEN** brief-new imports a review-ready external PR directly or brief-move moves it from now with --lane contributed
- **THEN** briefs/contributed/<change_id>.md records lane and status contributed, a canonical HTTPS upstream_pr matching the upstream repository, a real contributed_date and the full submitted commit SHA in contributed_commit

#### Scenario: Reject invalid contributions
- **WHEN** evidence is missing or malformed, the PR belongs elsewhere, work is incomplete or authority is operator
- **THEN** the writer refuses admission and check flags invalid stored records

### Requirement: Waiting and disposition

The wiki SHALL enforce global change_id uniqueness including monthly shipment directories, use git mv with unchanged filenames across lanes and preserve existing custody and shipment checks.

#### Scenario: Wait without dispatch
- **WHEN** a contribution waits more than fourteen days
- **THEN** it remains visible without stale-brief warnings, active slots, active overlap reservations, wave dispatch or shippedIds membership
- **AND** depends_on remains unsatisfied and any duplicate copy fails validation

#### Scenario: Resume or park
- **WHEN** maintainers request changes or rebase
- **THEN** the authorized writer may move contributed to now and require fresh publication evidence for resubmission
- **AND** closure without merge or supersession permits moving to parked instead

#### Scenario: Ship after integration
- **WHEN** upstream merge, integration evidence, receipt and sibling-store archive are verified
- **THEN** brief-ship moves the contribution to shipped/YYYY-MM/ with the integrated commit and releases dependencies
- **AND** ordinary brief-move cannot bypass shipment checks

### Requirement: Upstream observations

Reconcile and doctor SHALL avoid missing-worktree and fork-PR drift findings for waiting contributions. Wiki GitHub inspection SHALL require explicit --online and SHALL never create, modify or merge PRs.

#### Scenario: Inspect upstream
- **WHEN** online inspection reads the bound upstream PR and target branch for an external project
- **THEN** it reports MERGED, CLOSED or CHANGES_REQUESTED when observed and assesses target CI on upstream
- **AND** unavailable or inconsistent evidence cannot advance the lane

### Requirement: Supervisor submission boundary

Supervisor and Wave-Train SHALL separate external submission from operator integration and retain all phase and writer controls.

#### Scenario: Hand off a verified contribution
- **WHEN** external work is authorized
- **THEN** the Driver starts from the verified configured or default upstream branch fetched separately from origin, publishes the feature branch to origin under publication authority and targets the upstream PR
- **AND** after contributor gates, independent review and verified review-ready publication the writer moves now to contributed and Supervisor retires active Driver timers without a Refinery merge claim

#### Scenario: Publication is incomplete
- **WHEN** the PR is draft, publication is unverified or a required gate or review is missing
- **THEN** Supervisor withholds handoff and cannot claim external merge authority
