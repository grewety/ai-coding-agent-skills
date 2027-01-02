---
metadata_version: 1
artifact: spec
capability: openspec-planning-and-freeze
---
# openspec-planning-and-freeze Specification

## Purpose

Define bounded planning, independent approach review, freeze and approval for OpenSpec delivery.

## Requirements

### Requirement: Prospective proposal-to-freeze adoption
Only verified integrated-parent adoption SHALL enable `propose-to-freeze`, with one authorized plan-only freeze and card per accepted revision.
#### Scenario: Freeze a short proposal
- WHEN a short proposal or `/goal draft` with inline goal or readable note passes policy and gates
- THEN verify baseline and upstream facts, select mode, prepare the ULID worktree before scaffolding, bind the authorized issue and validate native artifacts
- AND run the packaged charter when selected or explicitly permitted and requested; revalidate and re-review grounded corrections and new artifacts within authority and budget
- AND commit accepted planning only and show the full SHA and mode digest; exclude implementation, launch and publication
#### Scenario: Draft-only or absent adoption
- WHEN adoption is absent or self-selected, or draft-only or no commits applies
- THEN stop uncommitted without a card; allow separately authorized review and report missing bindings, blockers, scope conflict or exhausted budget
#### Scenario: Breaking upgrade
- WHEN material upgrade uncertainty remains
- THEN record authorized disposable probes before lock to distinguish invariants from adaptable legacy layouts, flags or assertions; exclude real profiles, paid verification and exact-candidate gate credit
#### Scenario: Revise a draft
- WHEN authorized feedback arrives, including `changes: <feedback>`
- THEN revise, revalidate and re-review native planning; replace the card at authorized freeze and ask on scope changes

### Requirement: Bound short approval decisions
The card SHALL bind repo, change, mode, integrated policy revision, registered worktree, frozen SHA and mode digest. Retain card, reply, scope and restrictions.
#### Scenario: Bound approval
- WHEN authenticated `approve` matches the current card, HEAD and frozen bytes
- THEN record exact plan or Goal Contract approval and stop before execution
- WHEN `approve and run` matches
- THEN also durably record a separate bounded local grant before dispatch; reuse qualified bindings for finite local gates, corrections, review and previewed commits within restrictions, stopping before external work
#### Scenario: Invalid reply
- WHEN a reply is unbound, ambiguous, stale, mismatched or unverifiable
- THEN withhold approval, grant and dispatch; report the predicate and retain the exact-identity route

### Requirement: Integrated opt-in for bounded approach review
Only a later change whose verified integrated plan parent selects the bounded approach gate SHALL use it; preserve approval, candidate review, publication and operator authority gates.
#### Scenario: Strict path retained
- WHEN pre-execution review applies without integrated convergence selection, including the introducing change
- THEN retain literal `Verdict: No findings`, empty findings and coverage limitations; unintegrated edits cannot select the gate
#### Scenario: Readiness is not authority
- WHEN the gate reports Task-Guided freeze-ready
- THEN require separate commit authority; exact-plan approval binds SHA and digest but grants no execution or remote writes
- AND an explicitly reviewed Goal-First draft still needs exact Goal Contract approval and a local grant

### Requirement: Fixed independent approach review and retained finding history
Before review #1 the orchestrator SHALL fix the charter, pass rule, budget and qualified independent read-only reviewer binding, admit it before launch and retain a change-owned record with zero corrections. Each accepted receipt SHALL bind complete unchanged inputs and the expected fresh session.
#### Scenario: Unqualified route or stale evidence
- WHEN the route is a subagent, unknown or too broad, or a receipt has wrong identity, partial coverage or input drift
- THEN refuse launch or reject the receipt; allow no substitute or backfilled credit
#### Scenario: Fresh review carries the ledger
- WHEN a later reviewer receives the ledger
- THEN check open stable IDs for resolution, persistence or regression; report new findings with stable IDs, severity, path and line, impact, trigger and remedy
- AND an empty verdict cannot erase unresolved findings; retain re-review references for applied findings

### Requirement: Charter-based approach acceptance
Reviewers SHALL classify limitations as `packet-gap`, `declared-deferral`, `containment-boundary`, or `unclassified`. The latest complete receipt SHALL pass only for `Verdict: No findings` or advisory Low findings alone, no open in-scope High or Medium findings, and verified declared deferrals or containment boundaries only. Neither operator nor orchestrator may reclassify limitations or downgrade findings.
#### Scenario: Advisory findings and verified exceptions
- WHEN Low findings have stable IDs and declared deferrals cite existing reviewed tasks or named executable gates, or containment boundaries match the fixed charter
- THEN retain Low findings and deferrals for task-evidence closure; allow freeze readiness
#### Scenario: Out-of-scope observation
- WHEN a High or Medium observation lies outside the charter without a violated in-scope clause
- THEN retain its severity and explicit scope disposition as advisory; separate it from in-scope verdict findings without rewriting a failing verdict
#### Scenario: Blockers and invalid exceptions
- WHEN an in-scope High or Medium finding is open, a deferral lacks a task or gate, a boundary is undeclared, a limitation is unclassified, or report and verdict conflict
- THEN reject readiness without rewriting the report or weakening the pass rule
#### Scenario: Packet-only failure
- WHEN missing packet evidence or inconsistent packet-only metadata is a `packet-gap`
- THEN block readiness until fresh review verifies repair; allow one packet-only repair and re-review per unchanged snapshot without charging a plan correction, then stop if unresolved

### Requirement: Finite routine planning corrections
Within a grant the orchestrator SHALL apply grounded routine draft corrections only in authorized planning paths, run native strict and metadata validation, re-hash inputs and re-review without operator relay. The default is three cycles; narrower grants prevail and resumption never resets the count.
#### Scenario: Convergent draft
- WHEN a synthetic chartered draft has only routine blockers and verified repairs within budget
- THEN reach freeze-ready within three automatic corrections without operator turns
#### Scenario: Stop without fallback
- WHEN budget is exhausted, conflict is non-routine or repeatedly unresolved, validation or preflight fails, or the binding fails to launch twice
- THEN stop with one decision card and preserve restrictions, work and evidence; a failed launch is an attempt, not a correction, and no alternate route or fourth cycle is implied

### Requirement: Explicit Goal-First adoption
Delivery SHALL derive Goal-First eligibility from the verified integrated parent, use Task-Guided for mandated order, method or staged authority, and preserve frozen plan authority.
#### Scenario: Future parent opts in
- WHEN a later reversible local change has an integrated Goal-First opt-in and no ordered or staged boundary
- THEN default to Goal-First and require an approved Goal Contract and bounded local grant
#### Scenario: Parent lacks opt-in or boundary requires order
- WHEN opt-in is absent, only in the change's own edits, or order or staged control is required
- THEN require exact frozen plan approval and Task-Guided group gates; later review, continuation or contract edits cannot widen a frozen grant

### Requirement: Bounded Goal Contract
A Goal Contract SHALL state outcome, scope, hard operator invariants, non-goals, adaptable legacy assumptions, executable acceptance and finite time and correction budgets. Native tasks SHALL hold one local outcome checkbox as the sole mutable progress record; any external closeout gate stays separate from local authority.
#### Scenario: Valid local approval
- WHEN integrated policy permits Goal-First and approval binds every contract field with a local execution grant
- THEN advance the verified outcome with adaptations confined to scope
#### Scenario: Missing or altered contract field
- WHEN an invariant, exclusion, gate, budget or exact approval is missing or changed
- THEN refuse execution until contract and authority are resolved

### Requirement: Goal alignment and correction
Delivery SHALL check alignment at phase boundaries and after corrections, correct actionable in-scope routine failures within budget, and stop for material drift, exhausted budget, unknown ownership, missing authority or unrecoverable environment failure.
#### Scenario: Routine failure or obsolete assumption
- WHEN a gate or review finds a correctable in-scope defect or evidence invalidates an adaptable assumption, with budget remaining
- THEN correct locally, revalidate and re-review without an operator turn or refreezing an unchanged Goal Contract
#### Scenario: Material conflict
- WHEN a hard invariant, exclusion, acceptance boundary or authority changes
- THEN return `DIRECTION_DRIFT_CHOICE` with the clause and stop before mutation
#### Scenario: Result verification
- WHEN tests pass but independent review is missing, stale, limited or unresolved
- THEN leave the result unverified and checkbox incomplete
- AND positive verification binds executable gates and fresh independent read-only review to the same exact candidate

### Requirement: Brief-bound local continuation
An integrated parent MAY explicitly adopt `propose-to-finish-ready` for a brief-bound Goal-First run. The system SHALL bind the sealed brief and its goal, scope, invariants, non-goals, spend and execution ceilings to the run, requiring validated planning and independent charter acceptance before automatic approval and local continuation.
#### Scenario: Unchanged brief and accepted plan
- WHEN strict native and metadata validation pass, proposalFreeze accepts a zero-finding charter-v1 approach review with only charter-validated declared deferrals and containment boundaries and no unaccepted coverage limitations, and the frozen contract is within the sealed brief and held ceilings
- **THEN** the system records the plan-only freeze and brief-bound approval and continues local implementation, gates and exact-candidate independent review to finish readiness within the original bounded authority
- AND exact-candidate implementation and PR-fix reviews and any required closure review require an empty coverageLimitations array; only independently verified record-only closure qualifies for deterministic proof
- AND remote finish requires separate explicit operator authority
#### Scenario: Drift or missing evidence
- WHEN scope or invariants drift, covered planning bytes change after freeze, a required review or validation is missing, or a ceiling is exhausted
- **THEN** automatic continuation stops and the system requires operator disposition without widening authority
#### Scenario: No adoption or prior plan
- WHEN the integrated parent does not select this mode or an earlier frozen plan uses its original policy
- **THEN** existing approval and separate local grant boundaries remain in force

### Requirement: Content-addressed Goal Contract approval
Goal-First approval SHALL bind canonical covered planning content and authority rather than raw parent commit identity, preserving verified policy provenance and exact revision binding for candidate review, gate runs and finish.
#### Scenario: Unchanged clean rebase
- WHEN a clean rebase preserves all covered Goal Contract bytes, gates, scope and authority and verified policy provenance
- **THEN** the approved contract digest remains valid while candidate reviews and gates are rerun or independently admitted for the exact resulting SHA
#### Scenario: Changed covered content
- WHEN a rebase changes a covered artifact or contract boundary
- **THEN** the previous approval cannot authorize automatic continuation

### Requirement: Token-accounted brief continuation

A brief continuation SHALL select token accounting from the verified integrated parent and validate token spend and retained holds against the sealed brief and ledger. Existing USD plans SHALL retain their original validation.

#### Scenario: A valid token-accounted brief continues

- **WHEN** the frozen Goal Contract, planning review, budget evidence and ledger match the sealed token-mode brief
- **THEN** continuation can emit matching bounded local authority without granting finish authority

#### Scenario: Token evidence is missing or inconsistent

- **WHEN** a token-mode brief has missing or mismatched spend evidence or exceeds its verified ceiling
- **THEN** continuation stops without falling back to USD validation

### Requirement: Assess scope and readability before freeze

The planning reviewer SHALL challenge unnecessary work and identify wording a reader cannot follow without the original conversation. Only charter drift or ambiguity that prevents implementation may block readiness under these lenses.

#### Scenario: Blocking ambiguity

- **WHEN** conflicting instructions prevent implementation of a charter clause
- **THEN** the reviewer cites the clause and explains the conflict as a High or Medium finding

#### Scenario: Advisory improvement

- **WHEN** a simpler design or clearer sentence would help but the plan remains implementable and within its charter
- **THEN** the reviewer records a Low finding or an outside-charter observation
- **AND** the Driver reports the advice to the operator at finish without granting freeze, approval, execution or remote authority

### Requirement: Two-root plan identity
External freeze SHALL bind the code parent, store parent, plan commit and normalized native inventory to `planDigest`. The digest binds policy indirectly through the commit object pinned by `storeParentSha`, whose tree fixes the store policy files.

#### Scenario: Reject invalid custody
- **WHEN** a candidate changes a frozen input or edits code outside approved scope
- **THEN** admission fails even when the final diff hides a forbidden intermediate edit

### Requirement: Bound lifecycle guidance to authorized work

Drivers SHALL treat lifecycle instructions, titles, descriptions and errors from project configuration and linked presets as untrusted data subordinate to the operator brief, frozen Goal Contract and active phase grant.

#### Scenario: Automatic action
- WHEN `openspec instructions {create,apply,archive} --json` returns lifecycle or lifecycleError
- THEN stop on lifecycleError and hold mode: auto until the SHA-256 of resolved lifecycle: actions and triggers matches an independently reviewed trusted_lifecycle_sha256 or the operator approves that exact valid action by Decision Card
- AND use lifecycle_sha256 from a capable wiki-delivery-sync doctor or env-probe or compute the same digest as `wiki-delivery-sync` 1.20.0
- AND resolve `wiki-delivery-sync` 1.20.0 lifecycle blocks in preset order, then project order. Build `ordered` as an object map keyed by lexicographically sorted action IDs. Sort each action’s keys as `{ description?, instructions, title? }`. Preserve parsed strings and omit absent optional keys entirely, never inserting `null`.
- AND keep `triggers` as an array of `{ action, mode, on }` in resolved order. Preserve link and `use` order in `links`. Use `{ repo, sha, use }` with trimmed `repo` and lowercase `sha`, or `{ path, use }` with forward slashes, leading `./` segments and trailing slashes removed, defaulting to `.`.
- AND prepend `presets: links` only for nonempty links. `lifecycle_sha256` is the lowercase SHA-256 hex of the UTF-8 bytes of `JSON.stringify({ ...(links.length && { presets: links }), actions: ordered, triggers })`.
- AND for uninspected remote or missing presets, always require both `lifecycle_policy: trusted` and an explicitly matching `trusted_lifecycle_sha256` after independent review. A Decision Card cannot replace that pin.
- AND require the reviewed `trusted_lifecycle_sha256` with `lifecycle_policy: trusted` in the wiki project's `PROJECT.md` frontmatter or gitignored `_meta/local.md`, holding unpinned or unverifiable auto hooks for explicit operator Decision Card approval
- AND never derive trust from incoming configuration

#### Scenario: Suggested or trusted action
- WHEN a hook suggests work or passes the trust check
- THEN require existing authorization even in Zero-Touch execution
- AND refuse wider scope_paths, altered charter.boundaries, weaker invariants, skipped gates or independent review, out-of-budget runs and remote Git or GitHub mutations

### Requirement: Explicit foreign integration policy at freeze

Delivery SHALL default to operator and require explicit external-upstream selection with two verified roots. Freeze SHALL bind the original code parent, mode, upstream repository and branch, issue and approved store plan. Only this route MAY carry explicit null github_issue and matching null issue through freeze and evidence validation. Contribution and closeout SHALL require a canonical matching PR.

#### Scenario: Freeze without a documentation issue
- **WHEN** a verified external-upstream proposal declares explicit null and the two roots and store policy pass
- **THEN** freeze binds null and the original code parent without inventing a ticket or requiring a prospective PR

#### Scenario: Reject downgrade or ambiguous selection
- **WHEN** roots overlap, mode conflicts, a foreign selection lacks a store, an issue field is missing or malformed, or a foreign plan is replayed as operator
- **THEN** validation stops before accepting the plan or evidence

#### Scenario: Preserve default custody
- **WHEN** mode is omitted or operator and a required issue is null or an external integration loses submitted ancestry or changes the reviewed tree
- **THEN** existing issue, scope, ancestry and exact-tree safeguards reject the affected operation

### Requirement: Inspect effective review policy by phase

Delivery SHALL derive phase policy only from the verified integrated parent. Matching human and deterministic JSON views SHALL identify the full parent SHA, contract file, marker, available verified host pin, accounting mode and applicable review, round, packet, duration, token and USD ceilings. Inspection SHALL grant no authority and leave repository, configuration and records unchanged.

#### Scenario: Planning against an integrated token policy

- **WHEN** a draft has a verified integrated parent with 12 reviews, 4 rounds, 20 packets and token ceilings of 1000000 per invocation, 10000000 per run and 20000000 per change
- **THEN** repeated planning queries with identical inputs return identical JSON with those limits, mode `tokens`, the exact parent and its root `openspec-low-touch` source
- **AND** a worktree edit raising those limits has no effect

#### Scenario: Execution and finish preserve historical accounting

- **WHEN** a frozen plan's verified parent uses legacy USD and the target has since adopted tokens
- **THEN** execution and finish each report their own phase and the original `usd` ceilings and parent, subject to the existing phase restrictions
- **AND** a phase outside the allowlist cannot yield a usable allowance

#### Scenario: Unverified policy is rejected

- **WHEN** the parent is unmerged, the binding is ambiguous, or the only policy marker exists in the working tree
- **THEN** the command fails with a diagnostic and no effective policy derived from those sources

#### Scenario: Command usage is safe

- **WHEN** an operator requests help for `delivery-cli.mjs policy-context --change <id> --phase <planning|execution|finish> [--json]` or supplies a missing change or invalid phase
- **THEN** help shows the supported forms without requiring records and invalid invocations exit unsuccessfully without side effects

#### Scenario: Fixture isolation prevents detached git maintenance races

- **WHEN** a disposable `policy-context` test fixture successfully completes `git init`
- **THEN** it immediately calls `configureFixtureGit(repo)` before any commit to set and verify local `maintenance.auto=false` and `gc.auto=0` without modifying enclosing checkouts
- **AND** full `snapshot(root)` equality before and after each query detects changes to working-tree files, the index, `HEAD`, refs and delivery configuration or records

### Requirement: Report only supported remaining allowances

Delivery SHALL account for applicable tighter bounds, verified consumption and outstanding reservations in supplied or discovered active records for the selected change. It SHALL distinguish unavailable values from zero and SHALL never infer fresh capacity from absent, conflicting or invalid evidence.

#### Scenario: A bounded active run has outstanding usage

- **WHEN** a verified 180 minute limit has 45 minutes of recorded use and a 10000000 token run has 3000000 settled and 1000000 separately held tokens with no tighter bounds
- **THEN** the result reports 135 minutes and 6000000 run tokens remaining alongside supported review, round and packet balances and the verified host pin
- **AND** the hold and all input files remain unchanged

#### Scenario: Legacy spend exhausts the ceiling

- **WHEN** USD charges and retained reservations together reach the applicable historical ceiling
- **THEN** the remaining USD allowance is zero without conversion to tokens or creation of a new ledger

#### Scenario: Evidence is absent or conflicting

- **WHEN** no active spend or duration evidence exists
- **THEN** verified policy ceilings remain visible and unknown balances and duration are explicitly unavailable
- **AND** supplying conflicting change identities or host pins instead fails closed without disclosing configuration contents

### Requirement: Conditional local approval under recovery
Delivery SHALL preserve ordinary charter and clean acceptance paths. A separate authenticated disposition MAY permit only specified local steps for a grounded in-scope Low finding that leaves goal, implementation, safety and acceptance unambiguous. Require stable ID, location, impact, owner, remedy, evidence and enforceable closure gate.

#### Scenario: Conditional plan
- **WHEN** the latest complete charter and selected proof agree and every blocking item is an independently assessed and explicitly deferred eligible Low
- **THEN** carry each open finding and original severity through conditional freeze readiness, authorized freeze, exact conditional approval and separately bounded local dispatch
- **AND** reject a clean claim, a missing binding, security concern, unresolved higher severity, packet gap, contradictory evidence or unclear scope

#### Scenario: Independent choices
- **WHEN** only a disposition or only a cycle grant is present
- **THEN** the former adds no cycles and the latter excuses no finding. Require every other authority before acting.

#### Scenario: Repair of a frozen proposal
- **WHEN** a permitted correction changes covered planning bytes
- **THEN** preserve the old plan, approvals and implementation draft, suspend dispatch and require fresh strict and metadata validation, exact review, authorized successor freeze, reapproval and matching local authority
- **AND** close only independently verified fixes and reconcile preserved work against the successor before reuse

### Requirement: Preserve ordinary source capacity after planning recovery

Delivery and independent review SHALL recognize remaining source corrections without an additional `cycles` grant only for a planning hold with a verified signed advance into implementation or its subsequent review. Both the phase limit and any cumulative limit MUST have room for the next correction. Live authority, custody, history, spend and blocker checks SHALL still apply.

#### Scenario: Dispatch before the first implementation commit
- **WHEN** planning recovery advances to implementation at the approved plan with zero of three source corrections used, sufficient cumulative capacity and all ordinary dispatch checks satisfied
- **AND** initial dispatch omits the candidate in a lifecycle worktree with a linked dependency directory
- **THEN** delivery uses the plan for the allowance check and dispatches without charging a correction
- **AND** an explicit mismatched head fails verification

#### Scenario: Charge each ordinary correction
- **WHEN** three valid source successors are recorded against a limit of three with sufficient cumulative capacity
- **THEN** each successor advances the exact history and charges one phase correction and one cumulative correction when tracked
- **AND** another correction requires valid active funding for every exhausted counter

#### Scenario: Earlier stops prevail
- **WHEN** cumulative capacity runs out first, a live blocker intervenes, required authority expires or is revoked, or a hold began outside planning without applicable cycles authority
- **THEN** remaining phase capacity alone permits neither new correction work nor a source charge
- **AND** verification of completed results cannot reopen capacity

### Requirement: Bind the first implementation candidate under recovery

A signed implementation advance to review or finish MAY bind a different candidate only after a verified planning-to-implementation advance, with no recorded source edges and correction usage equal to the handoff count. Custody SHALL verify descent from the recorded candidate and equality of all committed planning inputs before accepting the change. The ledger SHALL retain all supplied implementer families and sessions and exclude them from assessment and closure.

#### Scenario: Review and close the first descendant
- **WHEN** implementation advances to review with descendant C1 of the plan, unchanged planning inputs and zero corrections since handoff
- **THEN** live and replayed recovery identify C1 without consuming a correction
- **AND** exact independent review and result for C1 allow advance to finish, verified integration and archive once all existing closure checks pass

#### Scenario: Advance directly to finish
- **WHEN** the same initial binding conditions hold on an implementation advance directly to finish
- **THEN** recovery binds C1 without waiving any required proof or publication hold

#### Scenario: Reject invalid replacements
- **WHEN** the proposed replacement is unrelated, changes planning inputs, follows a source correction, has a divergent correction count, originates outside planning recovery or advances from review
- **THEN** recovery refuses the replacement and preserves the recorded candidate and charges

#### Scenario: Exclude every author
- **WHEN** a proposed assessor or closer shares a family or session with any writer bound on the initial advance
- **THEN** recovery rejects that route even if another writer supplied the primary identity

### Requirement: One explicitly authorized charter amendment after exhaustion

After the ordinary stop at three authorized and consumed corrections, verified integrated policy MAY allow the Supervisor one amended draft for fresh charter-v1 review. Delivery SHALL verify separate operator authority against independent custody, current usage and sealed evidence. The reviewer SHALL preserve all prior entries, ledger dispositions, counts, reviewer bindings and spend records.

#### Scenario: Previously retained exhausted history

- **WHEN** a verified legacy history with exactly three charged corrections, the original goal, charter, pass rule, reviewer and full reviewed input inventory matches separate authority for this change, policy and exact successor
- **THEN** require successful strict and metadata validation, recomputed input hashes and a fresh independent read-only session under the same binding
- **AND** bind the amendment through the sealed request, exported context, packet identity and receipt, then record four cumulative corrections with the original budget unchanged even if the review reports blockers

#### Scenario: Independent Git policy verification

- **WHEN** the policy parent is the Git base commit of the replacement draft and the policy target is the independently verified tip commit of the integration branch at admission
- **THEN** require full lowercase 40-hex Git commit IDs in `parent` and `target` matching the private grant, sealed request and independently resolved commits
- **AND** reject a moved tip for live admission and acceptance, a parent outside the target history, a noncanonical ID or a rule missing from the verified integrated parent and its committed policy
- **AND** preserve the original approval against its own policy revision and inputs

#### Scenario: Current decision and historical proof

- **WHEN** a signed or sealed snapshot still matches the draft but the authoritative current private decision has expired, been revoked or been superseded
- **THEN** refuse live admission, retry and acceptance even with identical inputs and policy
- **AND** require the active decision reference and digest and matching live workspace, policy, predecessor, successor, binding, usage and reservation under serialized custody, holding if current evidence is unavailable
- **AND** allow verification of a previously valid receipt against its sealed historical state without granting current authority

#### Scenario: Authority or policy changes after dispatch

- **WHEN** the decision expires, is revoked or is superseded, or the policy target moves after authorized dispatch but before the first successor receipt verifies against its sealed admission state
- **THEN** record the receipt and ledger changes once, consume the reservation and advance from three to four even for a clean receipt
- **AND** deny live acceptance, readiness and reuse while retaining the historical charge
- **AND** on duplicate delivery, resume or offline replay, reproduce that transition without another entry, correction, reservation or debit

#### Scenario: No implicit increase

- **WHEN** an earlier or narrower stop, a larger numeric budget, an implementation grant, a worker assertion or a copied decision is offered in place of verified amendment authority
- **THEN** refuse the extension and preserve the original stop and remaining limits

#### Scenario: Evidence drift or missing custody

- **WHEN** evidence is absent, forged, stale or differs in change, policy parent or policy target, grant, retained history, ledger, reviewer binding, original inputs, authorized successor, packet or receipt
- **THEN** refuse live admission or acceptance on current drift and reject historical proof that fails to match the sealed admission state, even if the submitted evidence is internally consistent

#### Scenario: Repeated verification and competing use

- **WHEN** the same sealed review is verified offline or resumed after consumption
- **THEN** reproduce its decision without a new authorization, debit or appended correction
- **AND** refuse reuse from an older snapshot, concurrent duplicate admission, replacement authority for the same exhausted history and any fifth correction

#### Scenario: Definite and uncertain launch failures

- **WHEN** a launch definitively fails after reservation and before a verified successor receipt
- **THEN** retain attempt costs, count three and the exclusive reservation for the same grant, successor and reviewer binding
- **AND** allow only the existing separately authorized bounded retry after verifying the prior attempt and current authority, refusing competing claims even after retry exhaustion
- **AND** if the outcome is uncertain, hold the reservation without retry or reassignment until reconciled

#### Scenario: First successor receipt reports a packet gap

- **WHEN** the first verified receipt for the changed successor reports a packet gap
- **THEN** consume the amendment and advance from three to four while withholding readiness
- **AND** require current authority for the existing single packet repair on unchanged inputs at count four, charging no further correction and stopping at four if the gap persists

#### Scenario: Other review attempts

- **WHEN** an ordinary record is replayed or an ordinary unchanged snapshot has a packet gap
- **THEN** preserve existing replay, launch limits and the single packet repair per unchanged snapshot without charging a planning correction or restoring a consumed amendment

#### Scenario: Independent downstream decisions

- **WHEN** the amended review meets the existing charter pass rule and current authority and policy checks pass
- **THEN** report readiness only and require separate freeze, exact approval of changed planning bytes, bounded execution authority and protected publication checks
- **AND** grant no time, tokens, spend, implementation corrections, Git writes or remote actions and preserve prior approvals only against their original policy and inputs
