---
metadata_version: 1
artifact: spec
capability: delivery-wiki
---
# delivery-wiki Specification

## Purpose
Markdown release lanes and verified shipping history for Obsidian or text editors.

## Requirements

### Requirement: Keep release lanes and stable brief identity
One-page briefs SHALL keep lowercase ULIDs on move/propose/issue/ship
#### Scenario: Create and move a brief
- WHEN brief-new gets a slug
- THEN reject now and next
- AND if valid run trusted OpenSpec namer once, exclusively create briefs/{later,parked,contributed}/<change_id>.md with status/stage/null github_issue/prs/next_action/worktree_head/updated
- AND brief-move targets now, next, later, parked or contributed as permitted, keeping ID/lane aligned across moves/retries
#### Scenario: Propose from a brief
- WHEN pre-minted ID approved
- THEN verify filename/header/ULID, reject active/archive/issue clashes, reuse ID with verified issue or pending null
#### Scenario: Parked history
- WHEN lane/status parked
- THEN accept PR/date/commit history without external authority/tracking
- AND active submissions require contributed lane/status, external authority, matching PR, valid date/full SHA

### Requirement: Distil verified closeout

The wiki SHALL preserve brief identity, verify integration and archive evidence, and apply the receipt requirements of the project's merge authority before recording shipment. OpenSpec owns tasks, specs and proof. Only lasting decisions are promoted to `decisions/`.

#### Scenario: Verified release

- **WHEN** an authorized closeout has a verified brief ID, integration commit and archive, and satisfies the applicable receipt rule
- **THEN** record shipped status, date, integration commit and `receipt_sha256`, move the brief to `briefs/shipped/YYYY-MM/<change_id>.md`, and refresh the dashboards

#### Scenario: Operator-owned shipment omits a receipt

- **WHEN** `merge_authority` is omitted or is `operator`, the project permits omission, and shipment is requested without a receipt
- **THEN** accept the shipment with the other closeout evidence verified and record `receipt_sha256: none`

#### Scenario: Operator-owned shipment supplies a receipt

- **WHEN** an operator-owned shipment includes a receipt digest
- **THEN** verify the supplied receipt against the integration and archive evidence before shipping and record its 64-character hexadecimal SHA-256 digest

#### Scenario: External-authority shipment requires a receipt

- **WHEN** `merge_authority` is `external` and an authorized shipment is requested from the Contributed lane
- **THEN** require a verified 64-character hexadecimal SHA-256 receipt digest and the full verified integration commit before shipping
- **AND** reject an omitted receipt or the `none` sentinel

#### Scenario: Repeated or interrupted closeout

- **WHEN** closeout resumes after a repeat or interruption
- **THEN** verify the same immutable evidence, placement and header before treating a matching shipment as complete
- **AND** resolve duplicate briefs, shipments or logs only after proving one logical identity

#### Scenario: Stale or conflicting closeout evidence

- **WHEN** a required receipt is missing, a supplied digest is empty, malformed or no longer matches the verified receipt, the integration commit is missing, invalid or changed, or the archive evidence clashes
- **THEN** flag the failure before reporting shipment success and preserve the active brief and existing history

### Requirement: Reviewable Change Brief template
Portable template SHALL use testable goals/bounds, standard frontmatter, stable ID
#### Scenario: Author a brief for planning review
- WHEN bundled
- THEN fail-closed option; invariants vs flexible legacy assumptions; separate plan/run acceptance; native task/proof links; only needed safety/authority controls

### Requirement: Route documentation by intent
Wiki/repo contributor templates SHALL route commit-bound product docs/cross-project ops; numbered conflict Decision Cards
#### Scenario: Placement conflicts with the request or the intended outcome
- WHEN unclear/conflicting intent
- THEN explain trade-off; get decision pre-cross-scope

### Requirement: Read-only wave recommendations
Deterministic wave-plan SHALL offer project/cap/JSON/prompt/help and rank open Next by stable priority for maximal capped disjoint waves per deps/pairwise overlap/parallel companions
#### Scenario: Safe parallel wave
- WHEN complete disjoint eligible Next
- THEN separate wave from promotable wiki Later notes
#### Scenario: Unsafe or incomplete inputs
- WHEN eligible but no safe pair/full scope/deps
- THEN option 1 top eligible solo, exact clash/missing field, no guesses
#### Scenario: No eligible brief
- WHEN Next empty/blocked
- THEN reason only
#### Scenario: Unmet dependency
- WHEN dependencies unmet even in-wave
- THEN bar concurrency and cite blocker
#### Scenario: Prompt
- WHEN --emit-prompt
- THEN pasteable parallel/solo prompt with verified IDs only after overlap-check incl. Now, else blockers. Missing runbook uses Supervisor skill
#### Scenario: Read-only operation
- WHEN any mode/help/error
- THEN keep briefs/issues/authoritative Git, opt-in online refresh only private mirror/cache

### Requirement: Priority-aware safe wave planning
Favor eligible loop fixes in maximal dep/overlap-safe disjoint waves. Planner SHALL suggest concrete coarse-path splits, no grants
#### Scenario: Improvement competes with feature
- WHEN eligible loop fix vs feature
- THEN favor fix if safely disjoint; show clash/split options

### Requirement: Structured wave handover
Planner SHALL emit compact structured IDs/proof/tentative advice; no dispatch/Git edits
#### Scenario: Handover requested
- WHEN requested
- THEN hints; no grants/waivers

### Requirement: Evidence-based wave recap
Runtime SHALL audit saved checks/friction for structured recaps/scoped fixes; explicit recap/brief write flags
#### Scenario: Friction audit without write flags
- WHEN proved receipt retries/CLI/schema errors/shell startup races/near caps/overlaps
- THEN link metrics/candidates to proof; no Git/wiki edits
#### Scenario: Governance and operational observations
- WHEN governance/ops findings
- THEN human-required governance Later briefs; pair ops tips/Later candidates
#### Scenario: Missing friction log distinguishes unavailable from zero
- WHEN cited closed-wave log lost/unreadable
- THEN cite log; retry count unknown
#### Scenario: Complete friction log with zero retries
- WHEN complete readable log: 0 retries
- THEN measured 0 + source

### Requirement: Minimal train invocation guidance
New trains SHALL link short Wave-Train call, keep manual resume/grants; edits need wiki authority
#### Scenario: New project scaffold
- WHEN approved scaffold
- THEN link short skill call, omit evolving rules; manual resume; no grants
#### Scenario: Existing vault
- WHEN no vault upgrade grant
- THEN keep project trains

### Requirement: Coordinate parallel changes through Git
Guide SHALL cover change trees/clean primary/Git-proved lane/companion rebases; issues/PRs observers, progress only in OpenSpec tasks
#### Scenario: Concurrent wiki lane updates
- WHEN disjoint moves/ships share remote
- THEN refresh/rebase pre-edit; expected HEAD catches stale writes; doubt bars either success

### Requirement: Protected brief claim leases
Wiki SHALL store public-ID claims/authors/committers at `claims/<change_id>/<epoch>-<nonce>-<seq>.json` on canonical remote refs/heads/claims; max (epoch, seq) wins
#### Scenario: Verify protection
- WHEN pre-claim write/online protection check
- THEN gh api proves protected:true, `target: branch`, `enforcement: active` rulesets, matching conditions.ref_name.include/exclude, effective deletion/non_fast_forward, no required checks/PRs, bypass_actors:[], current_user_can_bypass:never; non-GitHub/gaps: pending-unverifiable
#### Scenario: An append competes for the ledger tip
- WHEN acquire/renew/steal/revoke/release/GC loses remote append CAS
- THEN bounded jitter retry only if change path unchanged; same-change race: claim-lost; keep records/terminal events
#### Scenario: A holder resumes after a lost acknowledgment
- WHEN private Git common-dir replay, exact checkpoint nonce/epoch
- THEN adopt uncertain push only at observed tip=pending OID; audit intervening change commits; foreign append/rewrite/lost record: claim-lost
#### Scenario: A lease is observed or renewed
- WHEN record check/eligible renewal, custody intact
- THEN check schema/time order/versioned TTLs: 2h working/publication, <=24h blocked. Independent remote clock/15min skew/explicit override if absent; Supervisor checks <=30m apart; failed renewals at risk until expiry
#### Scenario: A claim needs recovery
- WHEN expiry in Now/after unpublished shipment, revoke or Now end with push/open PR
- THEN need operator card bound to seen OID/successor/branch/PR; log/recover pushes, reuse open PRs, rebuild local proof; auto-replace/log only expired Parked/Later/Next leases without in-flight work

### Requirement: Roster-backed custody and publication
Wiki SHALL check roster handles/brief owner on canonical default branch; Supervisor renews for holder; no Driver claims
#### Scenario: Ownership or lane changes
- WHEN create/move/ship/owner edit
- THEN roster-check new owners except Shipped/unowned Later; bar direct Next/Now creation. Move/ship need matching live custody/local CAS; Later exit needs operator-confirmed bootstrap. wiki-check/pre-commit compare staged/working owners to `git show <shared-ref>:<path>`; need matching custody proof or bound operator card
#### Scenario: Dependencies and publication change
- WHEN claim admission/promotion/ship/dependent dispatch
- THEN transitive deps need valid shipped brief on shared main, proved merges or explicit proof of no declared PRs, shipped commit reachable from target default branch. Missing/duplicate/cyclic/unproved: pending; proved regression: dependency-blocked; allow renew/release; publication-pending until proved; bar published-work claims
#### Scenario: An authorized publication is imminent
- WHEN wiki/product push/PR merge due
- THEN recheck custody/deps online now; bar lost/unproved custody

### Requirement: Claim observations and refusals
Expose brief-claim/canonical remote single-branch mirror with explicit coverage/time. Online paths SHALL use separate network runner
#### Scenario: Read commands inspect custody
- WHEN reconcile/doctor/overlap-check/recap/wave-plan
- THEN default mirrors; online opt-in refresh only; ledger/target proof fresh 15min. Separate fresh absence/partial proof; flag foreign path appends/expired wave claims/stale recaps; omit live foreign claims
#### Scenario: A command refuses
- WHEN ordered admission/CAS-loss readback fails
- THEN proved pre-admission publication: already-published 1; else claimed 2, foreign-claim 3, owner-mismatch 4, pending-unverifiable 5, dependency-blocked 6, ttl-invalid 7, cas-conflict 8, claim-lost 9 or needs-operator-card 10. Keep briefs/commits/ledger

### Requirement: Ship a complete modular wiki runtime
Include all internal modules in skill/npm/starter vault. Scripts SHALL be ≤50,000 B (warn at 46,000 B). Wiki skill ≤60 files
#### Scenario: Exercise a packaged runtime
- WHEN packaged init then wiki command
- THEN all modules present; keep flags/output/exit codes/path checks
#### Scenario: Preview an upgrade from the previous runtime inventory
- WHEN prior inventory proved
- THEN accept, preview new managed modules, resolve unowned clashes pre-write

### Requirement: Private portfolio scheduling
Portfolio SHALL rank urgency/loop priority/dispatch age. Broken main CI: favor marked recovery only. Global cap counts Now; keep repo overlap checks. Private rolling budgets warn/pause; consecutive failures quarantine until reset/pass
#### Scenario: An affected project is isolated
- WHEN bad ledger/paused/quarantined project
- THEN exclude affected work; read-only plan healthy repos

### Requirement: Offline portfolio observations
Wiki SHALL check pause/checkout/budgets/circuits pre-advice on eligible Next dispatch. Idle: measure/dedupe deterministic signals; only explicit capped writes MAY stage qualifiers in Later. Digest SHALL list shipped IDs/measured deltas/budgets/circuits/pending decisions, no private text
#### Scenario: An idle scheduler reads the heartbeat
- WHEN no eligible Next
- THEN no-op/0 model calls; network reads need explicit online grant
#### Scenario: An operator requests a digest
- WHEN daily/weekly digest
- THEN stdout ledger; dated vault log only by explicit write grant

### Requirement: Trusted public GitHub issue intake
Intake SHALL offer offline read-only replay/opt-in live; check project approver account pins; need trusted current label event or unedited approval comment at/after last edit; match hash prefix to canonical title+body SHA-256; issue text: sanitized display data only.

#### Scenario: Approve an actionable issue

- WHEN pinned maintainer approves open actionable issue; live rev matches proof
- THEN write MAY create a Ready brief only in Later with issue URL/exact hash

#### Scenario: Quarantine unverified or sparse intake

- WHEN approval unproved, replay, active trusted hold or missing details and approved scope
- THEN writes SHALL keep new briefs in Later; separate detail gaps from triage

#### Scenario: Preserve bindings and reject stale promotion

- WHEN bound issue closed/held or live hash off pin
- THEN intake SHALL report cause, keep brief
- AND promotion/wave selection SHALL require live eligibility

#### Scenario: Bound intake writes

- WHEN eligible issues exceed cap
- THEN intake SHALL create <= cap new invariant-named brief files, keep existing issue bindings

### Requirement: Offline wave drift audit
Wiki SHALL request canonical capabilities deterministically in shipped wave brief scope, accept cited results without product edits and stage only confirmed drift with explicit brief authority.
#### Scenario: Select a wave
- WHEN wave has shipped_change_ids without audit flag
- THEN request each shipped capability once, ignore `none`, include untouched specs only with explicit --all-specs
#### Scenario: Cite missing behavior
- WHEN implementation missing
- THEN accept requirement citation with real line in intended tracked module
#### Scenario: Reject unsafe evidence
- WHEN any summary fails hygiene
- THEN reject even in read-only preview, no recap/brief, redact errors
#### Scenario: Reconcile results
- WHEN writer gets confirmed cited findings
- THEN retain in recap, quote checked summary linewise per new Later brief, deduplicate Now/Next/Later under writer lock
#### Scenario: Fail closed
- WHEN scope or product binding uncertain, responses incomplete or findings/citations invalid
- THEN stop before staging drift briefs
#### Scenario: Identify a malformed brief
- WHEN drift writer cannot read or verify a Now/Next/Later brief
- THEN stop before staging drift briefs, report vault-relative path
#### Scenario: Clean audit
- WHEN all requests clean
- THEN no drift briefs

### Requirement: Operational vault runtime
Preview-bound adoption/opt-in replacement SHALL keep unmanaged files, past inventories and default guards
#### Scenario: Adopt a fork
- WHEN writer confirms fresh preview and accepts edits
- THEN install runtime/ownership only, log provenance
#### Scenario: Upgrade dry run
- WHEN previewing either upgrade mode
- THEN flag possible strict regressions offline, no writes/exit changes
#### Scenario: Continue a wave
- WHEN ownerless solo brief moves without roster/claim config
- THEN check revisions, require shared custody leases, ignore only verified claims/README.md and claims/_probe/** scaffolds
- AND support online main CI checks/transcript thresholds/explicit nonempty plan rotation/shipped-fix pruning, validate all seven supplied recap retrospective answers
- AND recognize inline `[external]` outside fences and logs/wave-recaps/<project>/<wave>.md

### Requirement: Complete wiki runtime across domain splits

The wiki skill, plugin, npm CLI and starter vault SHALL include the host probe, document hygiene and contribution evidence helpers with their callers. The original entry points SHALL preserve their exports, CLI behavior and admission safeguards.

#### Scenario: Portable runtime loads independently

- **WHEN** a consumer loads the checker, environment probe or contribution intake from a distributed runtime
- **THEN** all three helpers resolve inside that runtime and the existing commands and imports remain usable

#### Scenario: Upgrade from a complete earlier inventory

- **WHEN** the operator previews and confirms an upgrade from the complete pre-split runtime
- **THEN** the vault installs all three helpers and records their hashes in runtime ownership while preserving unmanaged files

#### Scenario: Ambiguous ownership

- **WHEN** an upgrade encounters a partial helper inventory or an unowned file at a new helper path
- **THEN** the upgrade refuses replacement and preserves the existing runtime and manifest

#### Scenario: Admission checks the installed verifier

- **WHEN** only `wiki-contribution-verify.mjs` changes after the operator pins the wiki scripts
- **THEN** admission rejects the directory digest mismatch even though the intake module digest still matches

#### Scenario: Upgrade identifies existing hygiene rules

- **WHEN** a verified vault declares a rule only in `wiki-check-hygiene.mjs`
- **THEN** the upgrade preview recognizes the existing rule without executing vault code

### Requirement: Advisory wiki JSON handoffs
The wiki SHALL derive a one-line `nextHint` from completed operations without extra writes or grants.

#### Scenario: Brief milestones
- WHEN brief-new, brief-move or brief-ship succeeds
- THEN JSON suggests a skill for the resulting lane or wave planning after shipment while plain output remains the ID or status

#### Scenario: Plan inspection
- WHEN wave-plan emits JSON
- THEN its hint distinguishes parallel, single, empty and blocked selections without changing the recommendation

### Requirement: Offline backlog audit

The wiki SHALL report age, lane counts, wave order, dependencies, overlapping scope and possible supersession across Next, Later and Parked without writing. Prerequisites include both `depends_on` and links in dependency or prerequisite sections. Only verified Shipped evidence releases prerequisites.

#### Scenario: Review candidates

- **WHEN** a Later brief has all dependencies shipped and a Next brief has an unresolved prerequisite
- **THEN** the audit identifies the promotion candidate and the blocked brief with its unmet IDs
- **AND** it reports overlapping Next or Later pairs, shared supersession targets and identical paths in recent shipments for human verification

#### Scenario: Checkout unavailable

- **WHEN** the bound product lacks a clean checkout of its verified default branch
- **THEN** the audit reports the unavailable comparison and retains the other findings
- **AND** when available, comparison with the verified default branch reports missing declared paths

### Requirement: Guarded backlog changes

The wiki SHALL restrict drop and reprioritization to unique backlog identities, support SHA-256 preconditions, write-free previews and scoped local commits, and check vault invariants before success. The portable starter SHALL support upgrades from the previous complete inventory.

#### Scenario: Delete on supersede

- **WHEN** an operator drops a brief with an optional verified active or shipped replacement
- **THEN** Git stages only its deletion without producing shipment evidence
- **AND** active Now work, missing or ambiguous identities, open dependents and incoming wikilinks prevent removal with actionable diagnostics

#### Scenario: Revise the queue

- **WHEN** the operator changes priority or prerequisites
- **THEN** the wiki rejects invalid integers, unknown dependencies, self references, cycles and stale digests
- **AND** a valid edit atomically updates the selected fields and UTC date, preserves unrelated bytes and previews the refreshed ranking

### Requirement: Preserve verified destinations on shipment

The wiki SHALL verify containment with `safeVaultPath` and preserve target identity on shipment from all four active lanes and contributed under existing custody and contribution rules. Before link validation and depth rebasing, shipment SHALL redirect relative links into the brief's missing shadow OpenSpec change directory to the unique matching sibling archive, preserving the path within the change. Both modes SHALL reject unsafe or ambiguous substitutions.

#### Scenario: Preview matches live shipment
- **WHEN** an active or duly verified contributed brief ships one level deeper
- **THEN** read-only dry run lists the move and ordered edits applied live, adding one `../` only where needed and verified, retaining spelling, fragments and titles

#### Scenario: Protected spans
- **WHEN** Markdown appears in frontmatter, fences or inline code, or targets external URLs or pure fragments
- **THEN** preview and live shipment exclude it from rewrites

#### Scenario: Invalid target
- **WHEN** a target is missing, different after rebasing or escapes directly, by encoding or via symlink
- **THEN** both modes refuse without outside reads or mutation and missing source files retain the failing `Broken Markdown link` diagnostic

#### Scenario: Conflict or failed validation
- **WHEN** `--expected-sha`, `--expected-head` or destination checks conflict, or `checkVault` rejects a plain or committed shipment
- **THEN** fail without committing, restoring original bytes and removing only owned writes when safe, preserving concurrent edits for reconciliation

#### Scenario: Archived change ships one level deeper
- **GIVEN** the project's `openspec/changes/<change_id>/` is absent and only `archive/YYYY-MM-DD-<change_id>/` contains the archived change under that changes directory
- **WHEN** a brief links to `../../openspec/changes/<change_id>/proposal.md#why` with a title
- **THEN** dry run shows the archive substitution followed by the extra `../` without writing
- **AND** live shipment produces `../../../openspec/changes/archive/YYYY-MM-DD-<change_id>/proposal.md#why` with the title intact and validates the archived destination

#### Scenario: Unique alternate archive name
- **WHEN** the active directory is absent and exactly one archive directory matches `*-<change_id>` with the requested nested file
- **THEN** both modes select that directory and preserve the nested path and fragment

#### Scenario: Active directory takes precedence
- **WHEN** the active directory exists alongside an archive
- **THEN** shipment keeps active targets and refuses missing active files even if archived copies exist
- **AND** links to other changes and already archived destinations receive only ordinary portability checks and rebasing

#### Scenario: No verified replacement
- **WHEN** an eligible link has no matching archive, multiple matches, a missing archived file, an invalid anchor, traversal or a symlink escape
- **THEN** preview and live shipment fail without mutation or outside reads, even if one of several matches contains the file

### Requirement: Serialize shipment fields safely

The wiki SHALL quote inserted and replaced YAML strings containing hashes or special punctuation.

#### Scenario: Literal values
- **WHEN** writing `Fix #42: [ready]` or `item#section` repeatedly
- **THEN** parsing returns the exact string without extra quotes

### Requirement: Portable session rotation with verified terminal custody

The wiki skill, delivery operations plugin, npm CLI and starter vault SHALL supply session rotation with its adapter dependencies and preserve the existing exports, flags, results and exit codes.

#### Scenario: Isolated rotation entry point

- **WHEN** a consumer imports the installed entry point or runs a session check or rotation dry run without the source checkout
- **THEN** the adapter resolves locally and the operation preserves its existing output without launching or closing a terminal

#### Scenario: Upgrade with known ownership

- **WHEN** a vault with a complete previously supported runtime previews and confirms an upgrade with the new adapter path absent
- **THEN** preview leaves the vault unchanged and confirmation installs and hashes the adapter while preserving unmanaged files

#### Scenario: Unsafe replacement

- **WHEN** ownership is ambiguous or an unowned file occupies the adapter path
- **THEN** upgrade refuses replacement and preserves the runtime, occupant and manifest

#### Scenario: Unverified successor

- **WHEN** Core, standalone Herdr or Orca cannot establish the required successor evidence
- **THEN** rotation withholds permission to retire the predecessor and leaves unrelated terminals intact

#### Scenario: Verified Core handoff

- **WHEN** the direct successor proves an active turn in the verified space and all rotation guards still pass
- **THEN** the caller receives the verified result and optional cleanup excludes the caller, successor and unrelated terminals

### Requirement: Recap inputs
The wiki SHALL print matching v1 templates without writes and default new briefs to `scope_specs: none`.

#### Scenario: Empty scope
- WHEN frontmatter or prose declares `none`
- THEN overlap checks ignore it.

#### Scenario: Bad evidence
- WHEN verification, friction or shipped scope fails
- THEN report bad fields, expected formats and fixes for missing `scope_specs` without values or private paths.

### Requirement: Explain archive dependencies at closeout

Wiki closeout guidance SHALL describe how to make the archive tool's YAML dependency available in a linked worktree.

#### Scenario: Primary dependencies are available

- **WHEN** the operator prepares an archive worktree
- **THEN** the guide explains automatic linking and explicit `--link-node-modules` without prescribing `--no-link-node-modules` for scope checks

### Requirement: Preview structured feedback for Later

Intake SHALL preview deterministic `brief-new` payloads from pending JSON and Markdown in `inbox/` or legacy `feedback/` under the records root without writing the queue or hub. Use only validated fields and caller-selected routing. Notes cannot change scope, governance, authority or review.

Intake SHALL index Now, Next, Later, recursive `shipped/` history and the batch by short slug, normalized title and optional validated friction ID or SHA-256 hash. Any matching key suppresses creation.

#### Scenario: Generated title matches the note

- **WHEN** a note matches a `briefNew` fixture only by title
- **THEN** remove the exact leading `Change Brief — ` from the brief title before normalization and suppress the duplicate

#### Scenario: An existing title or slug wins

- **WHEN** a note matches a Now, Next or Later brief by slug without its minted suffix or by normalized title, or repeats either key in the pending batch
- **THEN** intake reports the duplicate and emits at most one candidate for each new slug and title

#### Scenario: Shipped fix under a nested path

- **WHEN** a note repeats the short slug of a dated shipped brief or matches a renamed shipped brief by normalized friction ID or hash
- **THEN** intake reports the shipped match and emits no candidate even if the title changed

#### Scenario: Retained identity after shipment

- **WHEN** a brief is created, shipped and renamed and a new note matches a validated `friction_id` or `friction_hash` in brief frontmatter or a retained intake record bound to the project and minted change ID
- **THEN** suppress re-intake even when both title and slug changed
- **AND** since `brief-new` does not persist these keys, rely only on slug and title when neither source supplies a key

#### Scenario: Deferred or contributed work

- **WHEN** any key matches a Parked or Contributed brief
- **THEN** intake flags the match for human review without creating, promoting or reopening a brief

#### Scenario: Clean hub and unique note

- **WHEN** a pending note supplies a valid short slug and single-line title and the project has all required ownership evidence
- **THEN** intake previews the selected project's Later payload and leaves ID minting and every write to separately authorized wiki operations

#### Scenario: Untrusted or incomplete input

- **WHEN** a note attempts to set `scope_paths`, inject options or route outside the queue, or the hub is dirty or its lane inventory cannot be verified
- **THEN** intake emits no candidate from that note or unverifiable hub and reports the reason without echoing unsafe content

### Requirement: Discover managed runtime upgrade targets safely

Propagation SHALL restrict discovery to real `*-delivery-wiki` checkout roots under caller-supplied locations. It SHALL default to a read-only managed runtime upgrade preview.

#### Scenario: Mixed checkouts

- **WHEN** roots overlap and contain a clean managed wiki, an untracked change, a failed Git status, a linked directory and an unmanaged runtime
- **THEN** only the clean managed wiki receives a preview, exactly once, and no checkout is changed or used to execute discovered code

### Requirement: Prioritize private inbox over legacy feedback

Intake SHALL scan private `inbox/` before legacy `feedback/` in filename-sorted order with a shared batch index, validate every existing directory as canonical and unlinked before scanning either, fail closed when either is unsafe or neither exists, and keep `intake/<project>/<change_id>.json` separate.

#### Scenario: Directory precedence and legacy fallback

- **WHEN** only inbox or only legacy feedback exists, or both contain pending notes
- **THEN** scan each existing directory in inbox-first, filename-sorted order, sharing the batch index and using caller-selected routing
- **AND** suppress legacy notes matching an accepted inbox note by slug, normalized title, validated friction ID or SHA-256 hash with `status: duplicate`, `lane: batch` and `reason: already_indexed`, while emitting unique legacy candidates
- **AND** preserve report item fields and `note_sha256` as SHA-256 of the filename

#### Scenario: Unsafe or absent directories

- **WHEN** either directory exists as a link, non-directory or unsafe path, even if the other is valid, or neither exists
- **THEN** validate every existing path as a canonical unlinked directory with safe parents before scanning either and reject intake without candidates

#### Scenario: Separate custody ledger

- **WHEN** retained identity exists under intake for a project and change
- **THEN** continue using it for deduplication without treating that ledger as a note directory

### Requirement: Shadow-store drift snapshots
Wiki SHALL audit a verified shadow store from clean vault Git HEAD, projecting project OpenSpec paths as canonical paths and retaining product code evidence. Dirty or unverifiable vaults SHALL fail closed.

#### Scenario: Audit shadow capabilities

- WHEN a shadow project requests shipped capabilities or all specs
- THEN requests SHALL use vault HEAD as store_head and validate spec and product code citations
- AND archived retirement evidence SHALL be resolved from the same vault HEAD

### Requirement: Shadow-store orphan exemption
Wiki SHALL limit the shadow-store orphan-page exemption to Markdown under `projects/<project>/openspec/specs/` and `projects/<project>/openspec/changes/` while retaining hygiene and broken-link checks.

#### Scenario: Check shadow planning artifacts

- WHEN strict wiki checking scans Markdown in canonical specs or active or archived changes
- THEN those artifacts SHALL not produce orphan-page warnings
- AND broken links or hygiene violations SHALL still fail the check

### Requirement: Structured private wiki settings

The wiki SHALL accept optional roles, downstream_wikis and hub_wiki alongside required projects in ignored, untracked, owner-private _meta/local.md. It SHALL preserve legacy binding semantics and treat local preferences and discovery hints as data without authority.

#### Scenario: Existing projects-only vault

- **WHEN** a vault uses canonical inline JSON or block YAML projects with platform overrides and Markdown notes
- **THEN** readers resolve bindings as before and rotation retains existing defaults without interpreting prose

#### Scenario: Structured preferences coexist with project registration

- **WHEN** a project is added to a document with Supervisor agent, model, effort, profile and boolean zero_touch, Driver and planning or mechanical presets, reviewer.second_opinion client, model and effort, downstream wiki identifiers and a hub identifier
- **THEN** registration preserves the optional sections and body without initiating dispatch or release propagation

#### Scenario: Invalid settings in an empty portfolio

- **WHEN** doctor or env-probe encounters duplicate keys, unknown fields, invalid tokens, a nonboolean zero_touch, malformed downstream list or invalid hub identifier even with empty projects
- **THEN** each reports a local configuration failure without exposing private paths, credentials or rejected values

### Requirement: Validated private configuration commands

The wiki SHALL provide local-config show and set using the same schema and privacy checks as configuration readers. Updates SHALL be atomic and owner-private.

#### Scenario: Inspect and change a preference

- **WHEN** an operator sets a Supervisor, Driver or reviewer second-opinion model or effort and runs show
- **THEN** show reflects the validated change without displaying project bindings or prose and unrelated fields and body bytes remain intact

#### Scenario: Unsafe or conflicting edit

- **WHEN** the target is tracked, unignored, linked, insufficiently private or changed during editing, or the requested key or value is invalid
- **THEN** set fails without publishing a replacement or exposing private contents

### Requirement: Supervisor preferences for session rotation

The builder and executor SHALL validate the full document before resolving CLI overrides over roles.supervisor over legacy defaults. They SHALL preserve policy, terminal custody and adapter safeguards. The effective stored agent defaults to agy when roles.supervisor.agent is absent. When --agent differs from that agent after alias normalization, model, effort and profile SHALL come only from explicit flags or target defaults. Switching to Hermes requires an explicit valid --profile.

#### Scenario: Switch away from the implicit agent

- **WHEN** roles.supervisor contains model, effort and profile without an agent and the operator supplies only --agent claude
- **THEN** the builder and CLI discard all three stored client fields and use Claude defaults

#### Scenario: Select the implicit agent explicitly

- **WHEN** roles.supervisor contains model and effort without an agent and the operator supplies only --agent agy
- **THEN** the builder and CLI retain the stored client fields and emit the configured model and effort

#### Scenario: Switch clients for one run

- **WHEN** a stored agy configuration includes model, effort, profile and zero_touch false and the operator selects Claude with only --model or Grok without client flags
- **THEN** Claude receives only the explicit model among those three client fields and Grok receives none
- **AND** both retain zero_touch false unless explicitly overridden

#### Scenario: Select an alias of the stored agent

- **WHEN** the stored agent is claude and --agent claude-code is supplied with only an effort override
- **THEN** the launch retains the stored model and uses the explicit effort

#### Scenario: One-run selection

- **WHEN** an operator overrides only model or effort for agy or Claude
- **THEN** the launch uses --model and --effort for the effective values, retains the other configured field and an explicit false zero_touch, and leaves the note unchanged

#### Scenario: Codex Core launch

- **WHEN** Codex has a model and effort configured
- **THEN** the adapter receives -m and a separate -c model_reasoning_effort assignment before the prompt delimiter while preserving Core startup flags and verification

#### Scenario: Profile-based rotation

- **WHEN** Hermes has a verified effective profile
- **THEN** the launch passes it with -p and retains verified pane delivery of the pointer

#### Scenario: Switch to Hermes

- **WHEN** the operator switches from a different agent to Hermes without an explicit valid --profile
- **THEN** rotation refuses before launch even if the stored profile is valid

#### Scenario: Invalid launch arguments

- **WHEN** a stored or explicit token contains shell syntax, traversal, controls or option injection, a required profile is missing, or agent options are unsupported
- **THEN** rotation refuses without starting a successor or closing the caller even if an override masks a malformed stored token

### Requirement: Independent zero-touch selection

Rotation SHALL select explicit --zero-touch first, then the stored zero_touch boolean, then the legacy default true. Stored true matches the default and grants no additional authority. Stored false narrows the launch. Running rotate SHALL still require a separate Supervisor grant.

#### Scenario: Explicit mode takes precedence across clients

- **WHEN** an authorized rotation supplies --zero-touch false with stored true or --zero-touch true with stored false
- **THEN** the launch uses the explicit boolean even when switching agents and leaves the stored setting unchanged

#### Scenario: Legacy mode without an override

- **WHEN** neither a stored boolean nor an explicit mode is present
- **THEN** rotation uses the legacy true setting without changing the grant requirement

### Requirement: Supervisor context
`wiki.mjs context --project <name|all> --stage <stage> [--change-id <id>] --json` SHALL return deterministic read-only JSON limited to the selected bindings, active and stage-relevant briefs, local reconciliation drift, holds, pause status, effective structured roles and policy references. Every projection SHALL include `complete`, `omitted`, `truncated`, `requiredReferences` and `missingInputs`. Recorded prose SHALL be labeled untrusted data and confer no authority.

#### Scenario: Reject invalid requests before access
- **WHEN** project, stage or JSON is missing, the stage is unknown, options are duplicate or malformed, or online or write flags such as `--online` or `--commit` are supplied
- **THEN** fail before reading vault, records or Git state, without defaulting the project

#### Scenario: Observe without side effects
- **WHEN** a query succeeds or fails
- **THEN** make no mutations, including vault, records or Git writes, take no locks, contact no network and issue no grants

#### Scenario: Repeat an observation
- **WHEN** identical requests observe unchanged inputs
- **THEN** return byte-identical JSON with sorted keys, stable collection order and no generated timestamps

#### Scenario: Boot without a change selector
- **WHEN** boot selects a project or all projects
- **THEN** include Now identities and status, list excluded contracts in omitted and point to their sources and mandatory policy in requiredReferences

#### Scenario: Full contracts
- **WHEN** a change is selected at any stage or plan, dispatch, monitor, review or finish selects Now briefs
- **THEN** preserve every selected Goal, Hard Invariants and Non-Goals verbatim, regardless of length

#### Scenario: Deferred reading
- **WHEN** closeout or rotate summarizes briefs without a change selector
- **THEN** identify each deferred contract in omitted and its source in requiredReferences

#### Scenario: Exact change selection
- **WHEN** exactly one brief in the requested scope matches the full `--change-id`
- **THEN** return only that brief and its applicable context

#### Scenario: Missing or ambiguous identity
- **WHEN** no brief or multiple briefs match the full ID within scope
- **THEN** set complete false, identify the problem in missingInputs and return no fallback brief

#### Scenario: Distinguish exclusions from missing evidence
- **WHEN** building a projection
- **THEN** list deliberate exclusions in omitted, leave truncated empty and never clip mandatory policy or contracts
- **AND** set complete true only when all required inputs and requiredReferences resolve, otherwise set it false and identify missing or invalid inputs, documents or anchors in missingInputs
