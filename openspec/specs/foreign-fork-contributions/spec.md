---
metadata_version: 1
artifact: spec
capability: foreign-fork-contributions
---
# foreign-fork-contributions Specification

## Purpose

Track published fork contributions while external maintainers control integration and preserve the evidence required to release dependent work.

## Requirements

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

#### Scenario: Resume the same PR
- **WHEN** maintainers request changes or a rebase, or a required upstream check fails on contributed_commit
- **THEN** moving to now preserves upstream_pr, sets lane to now and status to active and removes contributed_date and contributed_commit
- **AND** resubmission requires a fresh contributed_date and contributed_commit matching the newly submitted head

#### Scenario: Park a closed or superseded submission
- **WHEN** a PR closes unmerged or is superseded and the writer moves contributed to parked
- **THEN** the writer preserves upstream_pr for audit, sets lane and status to parked and removes contributed_date and contributed_commit

#### Scenario: Validate contribution fields by lane
- **WHEN** wiki-check scans the vault
- **THEN** it requires and validates status contributed, upstream_pr, contributed_date and contributed_commit in briefs/contributed/
- **AND** upstream_pr is optional in briefs/now/, briefs/parked/ and briefs/shipped/YYYY-MM/ and forbidden in briefs/next/ and briefs/later/
- **AND** wherever present, upstream_pr must be a portable HTTPS pull request URL matching upstream_repository
- **AND** it rejects status contributed or either contribution date or commit field in every other lane

#### Scenario: Ship after integration
- **WHEN** upstream merge, integration evidence, receipt and sibling-store archive are verified
- **THEN** brief-ship moves the contribution to shipped/YYYY-MM/ with shipped status and the integrated commit, preserves upstream_pr, removes contributed_date and contributed_commit and releases dependencies
- **AND** ordinary brief-move cannot bypass shipment checks

#### Scenario: Upstream rewrites commit history
- **WHEN** a squash or rebase merge prevents existing closeout checks from verifying commit custody
- **THEN** shipment stops with the brief in contributed and dependencies blocked until separate custody support verifies integration

### Requirement: Upstream observations

Reconcile and doctor SHALL avoid missing-worktree and fork-PR drift findings for waiting contributions. Wiki GitHub inspection SHALL require explicit --online and SHALL never create, modify or merge PRs.

#### Scenario: Inspect upstream
- **WHEN** online inspection reads the bound upstream PR and target branch for an external project
- **THEN** it reports MERGED, CLOSED or CHANGES_REQUESTED when observed and assesses target CI on upstream
- **AND** unavailable or inconsistent evidence cannot advance the lane

#### Scenario: A required check fails after handoff
- **WHEN** reconcile --online or doctor --online inspects upstream_pr for a waiting contribution
- **THEN** each SHALL verify that the PR head equals contributed_commit and inspect required checks on that exact SHA separately from upstream target branch CI
- **AND** a failed required check on that head produces a resume-required finding recommending contributed to now even if target CI is green, without moving the brief
- **AND** a changed head is reported as drift without attributing another revision's checks to the submitted commit

### Requirement: Supervisor submission boundary

Supervisor and Wave-Train SHALL separate external submission from operator integration and retain all phase and writer controls.

#### Scenario: Hand off a verified contribution
- **WHEN** external work is authorized
- **THEN** the Driver starts from the verified configured or default upstream branch fetched separately from origin, publishes the feature branch to origin under publication authority and targets the upstream PR
- **AND** after contributor gates, independent review and verified review-ready publication the writer moves now to contributed and Supervisor retires active Driver timers without a Refinery merge claim

#### Scenario: Verify the minimum handoff evidence
- **WHEN** admitting a submission from now or recording one directly
- **THEN** Supervisor SHALL require passing local contributor gates and independent review on contributed_commit and a fresh observation of an open non-draft upstream PR with that exact head SHA
- **AND** the PR base must match upstream_repository and the configured upstream_branch or resolved upstream default branch
- **AND** missing, stale or conflicting evidence withholds handoff

#### Scenario: Maintainers control the remaining work
- **WHEN** minimum evidence passes and upstream workflows are pending, require maintainer approval via ACTION_REQUIRED or mergeStateStatus is BLOCKED awaiting review
- **THEN** those conditions permit handoff without waiting for CLEAN
- **AND** given passing handoff evidence, Supervisor treats RUNNING with maintainerWait true as eligible, stops polling and coordinates the authorized now to contributed move

#### Scenario: A required upstream check fails
- **WHEN** any required upstream check is red, even alongside pending or maintainer-gated work
- **THEN** Supervisor SHALL withhold handoff until the failure is fixed and fresh evidence passes

### Requirement: Seal and renew contributed custody

OpenSpec Delivery SHALL seal a portable contributed checkpoint only after verifying the approved two-root foreign plan, fresh open review-ready upstream PR observation, exact candidate scope, passing contributor gates and independent read-only worktree acceptance. It SHALL check every submitted commit for forbidden delivery paths at every depth and stop without merging, archiving, closing issues or marking release or shipment.

#### Scenario: Hand off with existing upstream governance
- **WHEN** a scoped candidate leaves inherited AGENTS.md untouched and the observed PR base, head, checks and review meet handoff policy
- **THEN** the checkpoint records contributed and permits no dependency release or automatic wiki write

#### Scenario: Reject concealed edits
- **WHEN** any submitted commit changes openspec, .openspec.yaml, AGENTS.md or _meta as a path component at any depth, even transiently or by rename
- **THEN** submission fails even if the ultimate diff is in scope

#### Scenario: Renew after feedback or base advancement
- **WHEN** the prior chain verifies, the same PR has a newly reviewed head based on the refreshed upstream tip and the frozen contract is unchanged
- **THEN** renewal appends a digest-linked checkpoint with the refreshed pair, new exact gates and review and the original plan digest

#### Scenario: Preserve the previous submission on failure
- **WHEN** the previous seal is invalid, PR identity changes, gates or review are stale, or approved planning content drifts
- **THEN** no successor is admitted and plan drift requires refreeze and fresh approval
