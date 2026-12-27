---
metadata_version: 1
artifact: spec
capability: delivery-wiki
---
# delivery-wiki Specification

## Purpose
Markdown release lanes and verified shipping history for Obsidian or text editors.

## Requirements

### Requirement: Discover the linked wiki and repository
Both roots SHALL use portable AGENTS.md; track only portable guidance/IDs; check ignored _meta/local.md reciprocity pre-intake
#### Scenario: Start intake from either root
- WHEN approved wiki/opted-in repo intake
- THEN verify canonical peer root/registration/two-way links; same notes/lane/brief flow; reuse matches
#### Scenario: Untrusted or conflicting discovery
- WHEN absent/stale/tracked link or peer repo/project clash
- THEN keep roots; check pre-write; links grant no authority/execution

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

### Requirement: Preserve private bindings across platforms
Wiki SHALL resolve private absolute roots without rewriting notes
#### Scenario: Local paths and hygiene
- WHEN reading
- THEN prefer win32/linux/darwin repo and store roots over defaults, require repo, allow drive/UNC, bar unsafe/ambiguous/wrong bindings and tracked personal paths
- WHEN writing
- THEN verify _meta/local.md ignored/untracked
#### Scenario: Transient rename failure
- WHEN EPERM/EBUSY
- THEN bound retries, report exhaustion

### Requirement: Detect overlapping work against verified identity
Overlap SHALL check ID/all proved matching proposals incl. canonical spec paths; opt-in online open PR/head branch scope
#### Scenario: Project identity missing or inconsistent
- WHEN PROJECT.md/repo absent or bindings clash
- THEN reject; no vault-only fallback
#### Scenario: Multiple matching worktrees
- WHEN proved proposals differ by tree
- THEN reject or need explicit authoritative pick; order grants no authority
#### Scenario: Spec scope and path scope overlap
- WHEN scope_specs meets `openspec/specs/<capability>/` edit
- THEN flag overlap
#### Scenario: Remote candidate conflicts
- WHEN online: open PR in file/dir/skill/capability scope
- THEN list PR/head branch/path; no Git/GitHub edits
#### Scenario: Incomplete online overlap evidence
- WHEN denied/partial query or PR head/paths unproved
- THEN flag gap; no clean verdict
#### Scenario: An independent remote claim is compared
- WHEN online: own PR + other claimed branch's independent PR rename
- THEN skip only proved own claims; check both rename paths

### Requirement: Reconcile verified repository and checkout state
Reconcile SHALL separate host queries/checkout access/primary HEAD existence; local active-brief drift default; protect primary under exact ID/public operator filters
#### Scenario: Remote provider
- WHEN proved supported GitHub host
- THEN select issue/PR host
#### Scenario: Unsupported remote provider
- WHEN unsupported provider proved
- THEN skip queries; remote proof pending
#### Scenario: Unborn primary checkout
- WHEN proved unborn primary + linked trees
- THEN list trees; flag worktree_head mismatch
#### Scenario: Independent operators share active briefs
- WHEN filtered local + remote-only teammate work
- THEN check local ID/selected tree custody (absent/orphan/divergent); remote-only teammate: view/recap/overlap, no drift
#### Scenario: Local safety failure
- WHEN dirty primary, link/junction traversal or active tree/HEAD absent/wrong
- THEN flag drift even filtered
#### Scenario: Relevant online references
- WHEN online: active refs + unrelated issues/PRs
- THEN check declared repo/refs/PR branch/relevant HEAD; flag claimed branches' unlinked open PRs; no global parity needed

### Requirement: Report unsafe vault entries without losing findings
Wiki SHALL check project keys and round-trip scalars
#### Scenario: Invalid project directory name
- WHEN bad key incl. POSIX backslash
- THEN reject, no nesting
#### Scenario: Tracked symlink
- WHEN indexed link
- THEN flag unsafe path, continue
#### Scenario: Markdown frontmatter
- WHEN log/claim/brief/Later text has YAML indicators, `: `, ` #`, quotes or backslashes
- THEN quote losslessly. wiki-check rejects malformed/duplicate/unclosed/comment-truncated headers in all vault Markdown

### Requirement: Keep hardening portable and verifiable
CLI hardening SHALL keep platforms/security baseline
#### Scenario: Verify hardened package
- WHEN changed
- THEN scripts <=55,000 B, focused deterministic tests, native Linux/macOS/Windows parity, 0 changed-code OpenGrep findings/0 new OpenGrep & skills-guard vs verified main; sync affected package/bundle pins/inventory checks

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

### Requirement: Explicit scope and path hygiene
Valid scope_paths SHALL set scope; code concepts aren't path gaps. Distinguish Windows env/private AppData paths
#### Scenario: Explicit scope and generic example
- WHEN valid scope_paths + code concepts/generic Windows env docs
- THEN skip those scope/AppData flags; bar unsafe explicit/private paths

### Requirement: Minimal train invocation guidance
New trains SHALL link short Wave-Train call, keep manual resume/grants; edits need wiki authority
#### Scenario: New project scaffold
- WHEN approved scaffold
- THEN link short skill call, omit evolving rules; manual resume; no grants
#### Scenario: Existing vault
- WHEN no vault upgrade grant
- THEN keep project trains

### Requirement: Verify portable wiki checkout identity
Wiki SHALL equate canonical Windows aliases, separate denial/mismatch, keep endpoints on bounded transient rename retries
#### Scenario: Equivalent registered paths
- WHEN Git/OS vary by drive case/separators/8.3 vs long
- THEN accept canonical Git/binding aliases; bar links/junctions; check Git root/expected origin
#### Scenario: Equivalent registered path during project registration
- WHEN registering 8.3 vault/equivalent alias
- THEN bar self-binding; accept match without changing private bytes
#### Scenario: Denied access
- WHEN FS/Git denies checkout access
- THEN report denial, no mismatch
#### Scenario: Transient or persistent rename failure
- WHEN Windows untracked move: EPERM/EBUSY/EACCES
- THEN bounded retries, collision checks/atomic replace; flag exhaustion, no success

### Requirement: Diagnose pre-dispatch readiness offline
Doctor SHALL flag absent Git author/deps, separate offline auth skip/online checks; opt-in lint: bad scope/unsequenced Next skill/capability overlap
#### Scenario: Fresh host
- WHEN effective Git name/email unset or deps lack node_modules
- THEN flag gaps pre-dispatch
#### Scenario: Conflicting next briefs
- WHEN doctor/wave-plan lint: independent Next skill/capability clash
- THEN warn pair/overlap; distinguish absent path vs new file declared under existing parent
#### Scenario: Shared category file
- WHEN disjoint Next share category file (e.g. `skills/<domain>/AGENTS.md`)
- THEN file overlap only, no package clash
#### Scenario: No online opt-in
- WHEN reconcile/doctor/overlap-check default
- THEN no network; doctor flags auth skip (no gh), suggests --online
#### Scenario: Offline baseline object is missing
- WHEN partial clone lacks tracked baseline blob
- THEN offline doctor: unproved baseline; no Git transport
#### Scenario: Requested GitHub authentication check
- WHEN doctor --online
- THEN gh auth status success/actionable error/startup warning
#### Scenario: Online option discoverability
- WHEN doctor/reconcile help
- THEN list --online

### Requirement: Distinguish machine paths from prose
Hygiene SHALL flag local absolute paths, allow slash-separated prose
#### Scenario: Prose and paths
- WHEN client/home/settings prose + absolute user/home/mount path
- THEN flag only absolute path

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
- THEN write MAY create Ready Next brief with issue URL/exact hash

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

### Requirement: External OpenSpec evidence
Wiki SHALL resolve store IDs by verified private root or unique local registration. Reject links and stores overlapping product or vault
#### Scenario: Missing store metadata
- WHEN .openspec-store/store.yaml is absent or lacks exactly one valid id matching any openspec_store
- THEN reject pre-read
#### Scenario: Fork work starts before planning
- WHEN verified worktree lacks external change
- THEN allow, reciprocity N/A, no product writes
#### Scenario: Planning evidence exists
- WHEN external store selected
- THEN overlap/readiness use store proposals/specs, headroom store specs, product paths checkout
#### Scenario: Ordinary repository
- WHEN matching local worktree lacks in-repo change
- THEN overlap reports missing directory

### Requirement: Resolve and diagnose OpenSpec relationships offline
Wiki SHALL verify identity offline, honor config-only pointers and keep local planning/vault-only bindings
#### Scenario: Shared planning
- WHEN no planning dirs, string/shared map pointer
- THEN overlap/planner use matching private/registered store, reject ID clashes
#### Scenario: Dedicated worktree
- WHEN unsafe or missing canonical project/store binding
- THEN fail without shared fallback
#### Scenario: Relationship health
- WHEN malformed or locally shadowed pointers or inert references/presets/lifecycle/context/rules/operations
- THEN doctor/reconcile/env report locally, reject malformed config-only routes
#### Scenario: Effective configuration
- WHEN pointer sets skillsScope/githubCopilot
- THEN keep local, doctor/env show scope/store operations, skip self references, flag invalid/unavailable governing references
#### Scenario: CLI readiness
- WHEN env finds OpenSpec
- THEN show origin/store, shell-free doctor/context readiness only on 2.4.2+

### Requirement: Offline OpenSpec 2.4 inspection
Wiki SHALL keep nested capability IDs, check drift at governing revisions and inspect plans without preset fetch/action runs
#### Scenario: Audit a shipped change
- WHEN separate planning checkout
- THEN bind archived/current spec requests to clean store SHA, code to product SHA. Missing specs need committed retirement/removal proof
#### Scenario: Inspect planning scope
- WHEN scaffold/custom schema lacks root proposal
- THEN valid schema/preset metadata permits nested discovery. Flag bad metadata, skipped specs with deltas, invalid/unlinked presets and nested change namespaces in readiness
#### Scenario: Review automation
- WHEN lifecycle declared
- THEN report deterministic digest offline for valid definitions, flag invalid config and readiness gaps for untrusted auto triggers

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

### Requirement: Diagnose brief link portability

For later, next, now and parked the wiki SHALL report depth-sensitive links by file and line, retaining strict broken-link and heading checks.

#### Scenario: Automatic repair
- **WHEN** prepending `../` on ship preserves the target of `../../PROJECT.md`
- **THEN** wiki-check advises that brief-ship rebases automatically and warns against manually entering `../../../PROJECT.md` in the active lane
- **AND** this info allows both `wiki-check --strict` and `brief-move --commit` to succeed

#### Scenario: Manual repair
- **WHEN** a valid sibling link like `peer.md` would break or change target even with the prefix
- **THEN** wiki-check emits a warning recommending a repo-relative path in backticks or a common-ancestor intra-vault link
- **AND** strict checks, committed moves and shipment reject the unresolved risk

#### Scenario: Wave readiness
- **WHEN** `wave-plan --readiness-lint` finds portability issues
- **THEN** readiness retains them even with empty Next or alongside missing-repository diagnostics
- **AND** an automatic repair alone is labeled advisory with the inspect-readiness `nextHint`, unchanged selection and no new blocker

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

### Requirement: Check active XDG storage before dispatch

On POSIX, wiki readiness SHALL check existing active XDG state and cache base directories for mode 0700 without changing the filesystem or exposing private paths.

#### Scenario: An active base permits group access

- **WHEN** either XDG_STATE_HOME or XDG_CACHE_HOME selects a directory at 0775
- **THEN** env-probe reports a pending action and doctor fails readiness before dispatch
- **AND** each identifies the affected variable, observed mode and required 0700 mode

#### Scenario: Permissions cannot be verified

- **WHEN** an active base is a link, a non-directory or inaccessible
- **THEN** readiness reports the variable as unverifiable and blocks dispatch without following the link or printing raw errors

#### Scenario: Relative XDG value

- **WHEN** either XDG_STATE_HOME or XDG_CACHE_HOME is set to `relative/dir` on POSIX
- **THEN** readiness treats that value as inactive and retains the home fallback without inspecting the relative path
- **AND** an unsafe active absolute base for the other variable still blocks dispatch

#### Scenario: Existing private bases and inactive settings

- **WHEN** existing active bases have mode 0700
- **THEN** this check passes and all other readiness checks still apply
- **AND** Windows, unset or empty variables, absent bases and variables superseded by explicit delivery roots introduce no new permission failure

### Requirement: Explain archive dependencies at closeout

Wiki closeout guidance SHALL describe how to make the archive tool's YAML dependency available in a linked worktree.

#### Scenario: Primary dependencies are available

- **WHEN** the operator prepares an archive worktree
- **THEN** the guide explains automatic linking and explicit `--link-node-modules` without prescribing `--no-link-node-modules` for scope checks

### Requirement: Preview structured feedback for Later

Intake SHALL preview deterministic `brief-new` payloads from pending JSON and Markdown in `feedback/` under the records root without writing the queue or hub. Use only validated fields and caller-selected routing. Notes cannot change scope, governance, authority or review.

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

### Requirement: Shadow store readiness
Readiness lint SHALL report per-project store evidence and unexpected product OpenSpec directories without modifying either store.

#### Scenario: Vault holds the specs
- **WHEN** the project vault contains `openspec/specs/` and Git tracks no product `openspec/` tree
- **THEN** lint identifies a shadow store and warns if a local directory exists, even when ignored

#### Scenario: Explicit external store
- **WHEN** external mode is configured and the product has no tracked specs
- **THEN** lint identifies the guard even without a vault mirror

#### Scenario: Product owns the specs
- **WHEN** a normal in-repository project tracks its specs
- **THEN** a vault mirror alone does not activate the guard

#### Scenario: Inspection is uncertain
- **WHEN** a link is unsafe or a required read fails
- **THEN** block selection and report uncertainty without assuming absence

#### Scenario: Conflicting ownership
- **WHEN** explicit external mode conflicts with tracked product specs
- **THEN** block selection and escalate the conflict

### Requirement: Check declared capabilities in their owning store
Readiness lint SHALL resolve `scope_specs` against the verified external store, guarded vault shadow or standard product as applicable. Unsafe, conflicting or unverifiable evidence SHALL block selection without fallback.

#### Scenario: Capability lookup
- **WHEN** a Next brief declares a capability
- **THEN** only an absent `openspec/specs/<cap>/spec.md` in the owning store warrants a missing-spec warning, regardless of mirrors

### Requirement: Isolate unrelated edits during project planning
Read-only `wave-plan --project <name>` SHALL tolerate confirmed sibling-only vault dirt. Diagnostics SHALL use exact repository-relative paths.

#### Scenario: Sibling move
- **WHEN** only another project's brief moved in a shared vault
- **THEN** scoped planning continues with both paths in text and structured warnings even without lint and leaves the edits untouched

#### Scenario: Relevant changes
- **WHEN** either move endpoint or any dirty path affects the target, shared files or product
- **THEN** block and identify blocking paths. Uncertain classification also blocks

#### Scenario: Strict callers
- **WHEN** sibling edits exist during vault-wide `wave-plan` or `reconcile`
- **THEN** retain full primary checkout checks and report exact relative dirty paths

#### Scenario: Existing safeguards
- **WHEN** running `wiki-check` or mutating transitions
- **THEN** preserve existing checks, including touched-path protection for committed transitions
