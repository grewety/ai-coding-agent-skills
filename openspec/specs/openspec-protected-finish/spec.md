---
metadata_version: 1
artifact: spec
capability: openspec-protected-finish
---
# openspec-protected-finish Specification

## Purpose

Define independently verified protected finish, integration and closeout for OpenSpec delivery.

## Requirements

### Requirement: Bounded protected closeout resume
Under `finish`, delivery SHALL bound waits for exact reviewed PR head checks, reuse PRs and advance eligible chapters once. `continue` reuses the grant and verified remote state.
#### Scenario: Same-head checks complete
- WHEN authorized checks and reviews pass on the reviewed SHA
- THEN perform protected merge, integrated gates, scope-bound spec promotion, record-only archive, acceptance-bound issue closure and cleanup; skip completed merges
- AND run full tests and exact closure gates before archive publication; require fresh exact-closure review unless the integrated policy admits the verified schema-2 deterministic record-only proof
#### Scenario: Wait stops
- WHEN required checks or deploy gates fail, human action is needed, head changes or time expires
- THEN pause with exact head, evidence, reason and protection/ruleset checks; seek bounded disposition for optional queues without requiring or rerunning them
#### Scenario: External verification and preview
- WHEN a push could trigger external automation, external or paid tests are requested, or a preview needs review
- THEN require a per-run grant before activation with target, cases, built-artifact-only exposure and cost/credits; show the preview URL and honor human pauses
- AND use loopback, tear down tunnels immediately and separately authorize retries

### Requirement: Retire verified worktrees across resumed runs
Authorized `finish` SHALL retire eligible same-change worktrees after verified archive and authorized issue closure, preserving evidence, refs and restrictions.
#### Scenario: Retire earlier worktrees
- WHEN finish finds earlier dedicated worktrees
- THEN match repository, change, canonical path, role and ref/detached SHA to live registration and creation/handoff evidence
- AND check exact HEAD, closure reachability, no writers, tracked/untracked cleanliness, ignored data and submodules; remove without force and verify paths, registrations and refs
#### Scenario: Preserve protected worktrees
- WHEN ownership is unproved or the worktree is primary, independent, unrelated, live, locked, dirty, unmerged, operator-retained or holds valuable ignored data
- THEN preserve it and its refs; suffix, role or ancestry alone cannot prove ownership
- AND report removed, retained and blocked paths with reasons separately from archive/issue state; resume cleanup without publication or new checkouts

### Requirement: Separate post-release skill sync
After canonical release or accepted non-deployed integration, `sync-skills` SHALL require explicit client/profile, revision and scope authority.
#### Scenario: Approved sync
- WHEN authorized
- THEN use the supported route with collision checks, backups and Hermes scanning or Codex copy provenance; verify bytes and versions against immutable source and load in a fresh session
- AND test with scratch profiles/homes and commit-pinned upstream
#### Scenario: Blocked sync
- WHEN authority is absent or drift, curator conflict, scans or collisions block sync
- THEN retain the installation and report options; target-project work MUST NOT edit shared installations

### Requirement: Finish readiness for current specs
Before finish readiness, the orchestrator SHALL verify promotion of the candidate's native delta requirements into corresponding current specs with valid identity metadata.
#### Scenario: Missing or mismatched promotion
- WHEN a delta remains unapplied, is semantically mismatched, or its current spec has invalid identity metadata
- THEN readiness reports exact deficiency and blocks terminal delivery until the implementation candidate is corrected and reverified
- AND record-only closure preserves product and current-spec content

### Requirement: Standing zero-cost finish triggers
Under separately granted protected finish, delivery SHALL recognize only named, verified zero-cost repository triggers adopted by integrated-parent policy. Before activation it SHALL match repository, event, target, trigger identity, configuration and authorized exposure against a current complete inventory.
#### Scenario: Verified standing repository automation
- WHEN an authorized push or integration event will activate solely matching configured zero-cost repository jobs within their verified standing exposure
- **THEN** finish can proceed without requesting a second grant for those jobs and retains the inventory and match
- AND repository-local bindings can document a verified example such as this repository's Aikido PR/main checks using the same tool-agnostic contract.
#### Scenario: Scope or cost is unknown
- WHEN any live trigger differs from the verified standing entry or is paid, unknown, a tunnel, or a deploy preview
- **THEN** it needs separate single-run authority before activation unless the exact action qualifies under Bundled finish trigger reservations. Missing or stale inventory blocks activation.
#### Scenario: Verified public repository triggers
- **WHEN** authorized finish has verified the repository is public and the current event inventory identifies public GitHub Actions and configured zero-cost check apps
- **THEN** matching triggers qualify as standing zero-cost triggers without requiring personal installation or billing endpoint access; unknown visibility, trigger identity or cost still blocks activation.

### Requirement: Bundled finish trigger reservations
A separate named finish grant SHALL support finite selected credit reservations for verified paid triggers across both protected PR chapters and at most one authorized zero-cost CI retry for the same SHA under the verified transient-failure predicate.
#### Scenario: Reserve paid PR trigger credits
- WHEN a finish grant specifies a positive finite credit cap for an identified paid trigger and current complete inventory confirms identity, configuration, exposure, repository, chapter, event, target, exact SHA and cost
- **THEN** durably reserve the matching credits before activation and account for both implementation and closure PRs against the same cap, including across resume and uncertain outcomes.
- AND a grant can cover two Aikido Deep Review credits across the two PRs if the observed inventory matches. Membership in the cap supplies no authority for unrelated triggers or other product operations.
#### Scenario: Retry a proved transient CI failure
- WHEN the grant includes `maxZeroCostCiRetries: 1`, a known zero-cost check has a verified transient failure, and a verified equivalent push run for the identical expected SHA has passed
- **THEN** reserve and perform one specifically scoped retry of that check and verify exact-head results before progress. A changed SHA, unknown cost, exceeded balance, repeated retry, missing evidence or deterministic test failure blocks the bundled action.

### Requirement: Verified post-review PR-fix lineage
Protected finish SHALL verify post-review PR corrections through exact non-waived review coverage, Git ancestry and candidate evidence. The reviewed SHA SHALL remain truthful through finish readiness, protected finish and archived receipt readback.
#### Scenario: Exact-head disposition or delta re-review
- WHEN a narrowly scoped PR security or CI fix follows an independently accepted zero-waiver ancestor on the same approved plan
- **THEN** verify the exact ancestor and ordered SHA chain, real fix reasons and finding dispositions, and an independent evidence-backed determination for the exact delta and final head
- AND require complete postimage coverage and re-review of changed or impacted evidence where necessary, zero unresolved or waived findings, the actual final head's disposable gates, promoted specs and separately held finish authority for that head
- AND retain the exact ancestor, final head, range and verification references in the finish and receipt chain, and replay them against actual integration and archive custody.
#### Scenario: Insufficient or mismatched lineage
- WHEN ancestry is ambiguous, changes escape the fix scope, a disposition tries to waive a finding, or exact evidence or coverage cannot be verified
- **THEN** the targeted route fails closed. An eligible changed head requires ordinary full exact-candidate re-review before it can advance.

### Requirement: Bounded finish remediation
An adopted low-touch finish grant SHALL admit one local fix, regression-test and independent re-review cycle for a genuine in-scope PR logic or custody finding within frozen file scope and held spend, preserving exact-head gates, lineage, untouched-worktree integrity and zero-waiver coverage.
#### Scenario: Eligible fix
- WHEN the finding and fix are verified within scope and do not weaken a safeguard
- **THEN** the system performs the bounded cycle and admits the resulting head only with the required exact-head evidence and independent review
#### Scenario: Ineligible or repeated finding
- WHEN a finding needs scope expansion, weakens a safeguard, requires false-positive disposition, or exceeds the one-cycle allowance
- **THEN** the system stops for operator disposition without silencing the finding

### Requirement: Distinguish duplicate check runs
The finish watcher SHALL identify required check runs by verified run identity and details URL in addition to their names and SHALL fail closed on unresolved ambiguity.
#### Scenario: Duplicate check names
- WHEN distinct push and pull-request runs share a check name
- **THEN** the watcher associates each observation with its actual run and head and does not substitute one run for another

### Requirement: Settle all active pull request checks
When invoked with `--settle-all`, the bounded read-only finish watcher SHALL observe the exact PR head until every active check, including `Aikido Security: Deep Review` and all required checks, settles, and SHALL report merge state, check outcomes and unresolved review threads. Without `--settle-all`, it SHALL preserve existing required-check completion behavior.

#### Scenario: Default invocation with pending optional check
- **WHEN** the invocation omits `--settle-all`, required checks are complete, and the optional `Aikido Security: Deep Review` check remains pending
- **THEN** the watcher returns settled based on the required checks without waiting for that optional check

#### Scenario: Settle all with the same pending optional check
- **WHEN** the invocation includes `--settle-all`, required checks are complete, and the optional `Aikido Security: Deep Review` check remains pending
- **THEN** the watcher waits within its finite deadline until all active checks including that optional check reach `COMPLETED`, and reports their outcomes and thread observations without granting merge authority

#### Scenario: Evidence is insufficient
- **WHEN** the head changes, check identity or inventory is ambiguous, observation fails or the deadline expires
- **THEN** the watcher stops with the corresponding non-success state and does not infer a passed check

### Requirement: Stamp newly promoted spec identity
Authorized promotion tooling SHALL add valid identity frontmatter to newly promoted current capability specs lacking it before metadata validation.

#### Scenario: New current spec
- **WHEN** a new capability spec is promoted without a header
- **THEN** it receives `metadata_version: 1`, `artifact: spec`, and its exact path-derived `capability` before validation

#### Scenario: Existing invalid identity
- **WHEN** existing frontmatter is malformed or conflicts with the capability path
- **THEN** the tooling fails closed without replacing it or weakening promotion and archive custody checks
