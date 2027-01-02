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

- **WHEN** authorized checks and reviews pass on the reviewed SHA
- **THEN** perform protected merge, integrated gates, scope-bound spec promotion, record-only archive, acceptance-bound issue closure and cleanup, skipping completed merges.
- **AND** run full tests and exact closure gates before archive publication and require fresh exact-closure review unless the integrated policy admits the verified schema-2 deterministic record-only proof.

#### Scenario: Wait stops

- **WHEN** required checks or deploy gates fail, human action is needed, the head changes or time expires
- **THEN** pause with exact head, evidence, reason and protection or ruleset checks, and seek bounded disposition for optional queues without requiring or rerunning them.

#### Scenario: External verification and preview

- **WHEN** a push could trigger external automation, external or paid tests are requested, or a preview needs review
- **THEN** require a per-run grant before activation with target, cases, built-artifact-only exposure and cost or credits, show the preview URL and honor human pauses.
- **AND** use loopback, tear down tunnels immediately and separately authorize retries.

#### Scenario: Supervisor-coordinated wave closeout

- **WHEN** verified integrated policy explicitly adopts the Supervisor route and separate authority covers a wave of at least two implementations
- **THEN** the exact-head reviewed and gated implementation PRs may merge through protection with `Refs #<issue>`, deferring archive, spec promotion and issue closure to the separately authorized batch after all members merge.
- **AND** require full local gates and fresh independent read-only factual Direct-CLI worktree review of the exact closure SHA and publish the protected closure PR with factual `Refs #<issue>` and no closing keywords in its body or commits.
- **AND** require protected `verify` and Aikido checks as applicable, default-branch merge readback and verified per-member spec, archive and receipt readback before explicitly closing each verified issue with `gh issue close` under the closure grant and reading back its closed disposition.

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
- THEN retain the installation and report options; target-project work SHALL NOT edit shared installations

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

#### Scenario: Competing writers attempt the same sequence slot

- **WHEN** two contenders attempt to reserve the same slot from empty journal snapshots
- **THEN** one contender publishes a valid reservation, the other reports a conflict, and the reopened journal contains exactly one reservation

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

#### Scenario: A required aggregate check has yet to appear
- **WHEN** the invocation includes `--settle-all`, a required check has zero matches, and an observed exact-head check is pending
- **THEN** the watcher continues polling within its original deadline and evaluates the required check once it appears
- **AND** if all observed checks settle while the required check is still absent, the watcher returns `unverified`

#### Scenario: Multiple matches for a required check
- **WHEN** the invocation includes `--settle-all` and a required name has multiple matches
- **THEN** the watcher returns `unverified` immediately, including while other checks are pending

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

### Requirement: Review an implementation candidate before publication

Protected integration SHALL require passing local gates and independent read-only review of the exact implementation SHA before the first push or PR. The Driver SHALL settle locally fixable findings and renew exact-head gates and independent review for a changed head before publishing it.

#### Scenario: An unpublished candidate changes

- **WHEN** a finding, target rebase or companion reconciliation changes the candidate SHA before publication
- **THEN** the Driver renews exact-candidate gates, independent review and the applicable readiness evidence before publication.

#### Scenario: Cosmetic follow-up after publication

- **WHEN** an edit only changes wording or formatting and contributes no runtime signal or acceptance correction
- **THEN** the Driver holds the edit without another push, preserving the existing candidate and required checks.

#### Scenario: Hosted-only measurement

- **WHEN** local execution cannot provide a required hosted measurement
- **THEN** a separate bounded grant identifies the reason, exact experiment head, permitted triggers, spend and deadline before activation
- **AND** the final implementation head still requires passing gates, independent review and protected checks.

### Requirement: Verify one protected closure for an authorized wave

An adopting project SHALL require separate batch authority after at least two Supervisor-coordinated implementation PRs have merged to `main`. The batch SHALL preserve each member's exact implementation and integrated gate evidence, receipt, spec promotion, archive and issue acceptance. The closure SHALL contain only verified OpenSpec records and committed delta promotions.

#### Scenario: Wave members qualify for one closure

- **WHEN** every wave member has verified protected integration and passing gates at the named shared base
- **THEN** the Driver runs `openspec archive <id> --yes` for every member, verifies the authorized committed delta promotions, stamps identity on newly created specs, verifies the canonical byte-preserving archive moves and includes each member's independently pinned factual receipt.
- **AND** the Driver verifies the exact `openspec/**`-only closure history and diff, runs `openspec validate --all --strict`, `npm run validate:openspec -- --require-issue`, `npm test` and `npm run build` on the exact closure SHA, then obtains fresh independent read-only Direct-CLI worktree review of that SHA covering every member's archive, receipt and promotion before publication.
- **AND** the protected closure PR uses factual `Refs #<issue>` for each verified issue, with no closing keywords in its body or commits, and requires exact-head `verify`, applicable Aikido and review checks, and default-branch merge readback.
- **AND** after protected merge and verified readback of matching specs, archive and receipt for every member, the Driver explicitly closes each verified issue with `gh issue close` under the closure grant and reads back its closed disposition.

#### Scenario: Batch proof or protection is incomplete

- **WHEN** authority, member identity, merge and integrated-gate evidence, a receipt, archive move, expected promotion, exact closure evidence or protection is missing, mismatched or uncertain
- **THEN** finish stops at the affected boundary, retains the known evidence and reconciles the existing batch before retrying.
- **AND** the two-PR single-change route and historical replay retain their existing `finish-readiness.mjs`, `change-guard.mjs`, `protected-finish.mjs` and `review-candidate.mjs` `relocatedPlan` behavior.

### Requirement: Promotion-aware archive closeout

Authorized closeout SHALL select archive skip-specs only when all delta operations are already reflected in current specs. Closeout with promotion SHALL add version-1 spec identity frontmatter to newly created current specs and run strict OpenSpec and repository metadata validation.

#### Scenario: All requirements were promoted before archive

- **WHEN** the current specs already reflect every delta operation
- **THEN** archive relocates the change without reapplying the deltas

#### Scenario: Archive creates a capability

- **WHEN** authorized archive creates a current spec
- **THEN** it receives the capability's spec identity frontmatter and passes both required validation gates

### Requirement: Safe linked worktree lifecycle

The repository worktree CLI SHALL create a linked checkout from a clean primary Git checkout and SHALL retire only a clean registered linked checkout. When linking shared dependencies, the CLI SHALL use a native directory link and SHALL remove only that link before Git removes the checkout. Normal branch deletion SHALL verify branch ancestry against the selected integration commit before unlinking dependencies or removing the worktree.

#### Scenario: A linked checkout retires

- **WHEN** a clean registered checkout contains the expected dependency link
- **THEN** the CLI removes the link without traversing it, removes the worktree without force, and verifies the primary YAML package remains intact

#### Scenario: Dependency link removal cannot be verified

- **WHEN** the dependency path is a real directory, points outside the expected target, or remains after unlink
- **THEN** the CLI exits unsuccessfully before Git removes the worktree

#### Scenario: The topic branch is absent from integration ancestry

- **WHEN** a retirement requests ordinary branch deletion and the integration commit does not contain the topic tip
- **THEN** the CLI preserves the branch, checkout and dependency link
- **AND** the error identifies the explicit force option for a verified squash merge

### Requirement: Validated OpenSpec archive output

The repository archive CLI SHALL support one or more active change IDs, check that Git changes are scoped to OpenSpec, and validate the resulting OpenSpec tree and its repository metadata.

#### Scenario: A capability is newly promoted

- **WHEN** archive creates a current spec without frontmatter or with a missing or generated placeholder purpose
- **THEN** the CLI adds the missing required metadata or purpose without changing valid frontmatter or archived artifacts

#### Scenario: Archive output exceeds its scope or size limit

- **WHEN** a diff path falls outside OpenSpec or a touched current spec exceeds the shared 100,000-byte ceiling before or after metadata repair
- **THEN** the CLI exits unsuccessfully without reporting successful validation

#### Scenario: Preserve room for acceptance scenarios
- **WHEN** a valid touched spec measures 45,000 or 100,000 UTF-8 bytes before or after repair
- **THEN** archive SHALL continue validation and, once validation succeeds, emit one plain-text warning line to `stderr` per affected spec in text mode while keeping existing `--json` `stdout` keys unchanged (reporting structured `warnings` only on `--json` success, and keeping `--json` `stderr` purely valid `{ ok: false, error }` JSON on failure without pre-failure plain-text warnings). A repair that would produce 100,001 bytes SHALL fail before writing the oversized repair.

### Requirement: Reject reservations while a finish trigger outcome is pending

A finish-credit decision SHALL refuse a new reservation when the reopened journal contains a pending reservation.

#### Scenario: Late reader observes a winning reservation

- **WHEN** a reader opens the journal after another writer has published a reservation and before its outcome is settled
- **THEN** the reader observes the pending reservation and returns `FINISH_TRIGGER_OUTCOME_PENDING`
- **AND** the journal still contains exactly the original reservation

### Requirement: External archive custody
External finish SHALL verify integrated product ancestry, completed native tasks, immutable archive relocation and promoted requirements in the store.

#### Scenario: Reject invalid custody
- **WHEN** a promoted requirement differs from its frozen delta
- **THEN** finish rejects the archive

### Requirement: Verify maintainer integration against a contributed submission

External-upstream finish SHALL verify the latest approved submission, exact merged PR head, explicit merge, squash or rebase strategy, complete landing range and ancestry of integrated in verified. It SHALL require all declared gates on a clean detached verified checkout before archive and retain task completion, promotion, immutable relocation and receipt-only successor checks.

#### Scenario: Maintainer squashes while upstream advances
- **WHEN** the verified PR lands as a squash and unrelated upstream paths differ before and after the integration
- **THEN** a verified integration and passing target gates permit archive without requiring submitted-head ancestry or whole-tree equality

#### Scenario: Inspect every replayed commit
- **WHEN** an intermediate rebase commit adds a nested delivery file and the last commit removes it
- **THEN** closeout rejects the entire integration even when the final tree appears clean

#### Scenario: Reject uncertain integration
- **WHEN** strategy is missing or unknown, PR evidence refers to another head, integrated is outside verified history, or gates ran on an attached, dirty or different checkout
- **THEN** archive and receipt creation are blocked

#### Scenario: Ordinary merge
- **WHEN** a merge commit matches both recorded parents, reviewed changes and PR evidence and passes containing-target gates
- **THEN** the same external-upstream archive checks apply as for squash and rebase
