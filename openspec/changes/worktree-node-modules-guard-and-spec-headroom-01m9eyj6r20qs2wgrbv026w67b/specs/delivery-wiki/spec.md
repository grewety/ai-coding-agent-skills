## MODIFIED Requirements

### Requirement: Scaffold a portable vault
Scaffolding SHALL manage layout & keep user content/untracked local values.
#### Scenario: New project vault
- WHEN operator selects empty vault root/project
- THEN create index.md, derived hot.md/log.md, `_meta/voice.md`, ignored private `_meta/local.md`, `projects/<repo>/{PROJECT,TRAIN}.md`, project lanes, navigable `decisions/`/`runbooks/`, monthly logs. Tracked examples/navigation: synthetic plain Markdown, no private paths.
#### Scenario: Existing or public vault
- WHEN expected file exists
- THEN keep unrelated files; flag overwrite conflicts; verify ignored/untracked private note pre-write. Tracked content/templates omit personal paths/credentials/runtime pins.

### Requirement: Discover the linked wiki and repository
Each root SHALL use portable AGENTS.md, track only portable instructions/IDs & verify reciprocity before intake via ignored `_meta/local.md`.
#### Scenario: Start intake from either root
- WHEN authorized wiki/opted-in repo intake
- THEN verify canonical peer root/registration/reciprocity; reuse notes/lane/brief matches
#### Scenario: Untrusted or conflicting discovery
- WHEN pointer missing/stale/tracked / peer repo/project conflict
- THEN keep both roots; verify pre-write; no pointer-derived authority/execution

### Requirement: Keep release lanes and stable brief identity
One-page `briefs/{now,next,later,parked}`/`briefs/shipped/YYYY-MM` SHALL keep lowercase ULID name through move/proposal/issue/shipment.
#### Scenario: Create and move a brief
- WHEN operator creates brief from readable slug
- THEN trusted OpenSpec namer once; exclusively create `briefs/<lane>/<change_id>.md`: stable ID/lane, status, stage, null github_issue, prs, next_action, worktree_head, updated. Moves/retries keep ID/lane agreement.
#### Scenario: Propose from a brief
- WHEN authorized proposal with new pre-minted ID
- THEN verify filename/frontmatter/ULID; reject active/archive conflicts; pass exact name; verified issue readback or null pending; halt on ID/issue conflict

### Requirement: Distil verified closeout
Wiki SHALL verify integration/receipt/archive pre-ship; only promote durable decisions. OpenSpec retains progress/specs/evidence.
#### Scenario: Verified release
- WHEN immutable closeout proves exact change/shipped commit
- THEN keep ID; set shipped/ship date/commit/receipt SHA-256; move to `briefs/shipped/YYYY-MM/<change_id>.md`; refresh derived dashboards; warranted decisions in `decisions/`
#### Scenario: Repeated or interrupted closeout
- WHEN replay/resume
- THEN reconcile placement/frontmatter; no duplicate briefs/ship entries/activity logs
#### Scenario: Stale or conflicting closeout evidence
- WHEN missing/changed receipt / closeout mismatch
- THEN keep active brief/history; report discrepancy pre-closeout

### Requirement: Reviewable Change Brief template
Portable template SHALL use provable outcomes/bounds, standard frontmatter, stable ID.
#### Scenario: Author a brief for planning review
- WHEN via bundled template
- THEN fail-closed option, hard invariants vs adaptable legacy assumptions, separate plan/execution acceptance, native task/evidence links; necessary safety/authority only

### Requirement: Document vault tooling and hygiene
Guide SHALL cover compatible CLI, read-only views/checks, identity-safe writes, static dashboards & tracked hygiene. Native OpenSpec tasks alone track progress.
#### Scenario: Operate the vault from a terminal
- WHEN `brief-new`/`brief-move`/`brief-ship`/`log-new`
- THEN brief/log authority & identity/evidence; read-only `view`/`recap`/`reconcile`/`doctor`; reconcile pre-governance
#### Scenario: Verify tracked hygiene
- WHEN documented `wiki-check` before publication/template acceptance
- THEN filename/frontmatter, uniqueness/placement, ship evidence, links, Dataview shape & tracked hygiene checks

### Requirement: Route documentation by intent
Wiki/repo contributor templates SHALL route commit-coupled product docs/cross-project operations; conflicts need numbered Decision Cards.
#### Scenario: Placement conflicts with the request or the intended outcome
- WHEN ambiguous/intent-conflicting placement
- THEN explain trade-off; decide pre-edit

### Requirement: Package the vault lifecycle
Wiki SHALL ship portable runtime/hook, previewable init/project-add/upgrade.
#### Scenario: Initialize a vault
- WHEN clean init
- THEN create README, contributor instructions, index, hot/log views, glossary, voice/private settings, wiki project, runbooks, scripts/hook; set hooks, pass strict checks; doctor shows Windows long-path config
#### Scenario: Register two projects
- WHEN distinct project slugs, repo identities/absolute roots
- THEN create indexes/trains/lanes; register trains in hot; keep private bindings; doctor/reconcile; separate target preview; no silent edits
#### Scenario: Preview, conflict or repeat
- WHEN preview/existing files/repeat
- THEN preview writes; keep unrelated content; confirm existing instructions/project/tracked edits explicitly per root; reject unsafe paths/ID conflicts; matching repeats idempotent
#### Scenario: Upgrade an existing vault
- WHEN vault upgrade
- THEN preview/refresh runtime/adapter runbooks; keep projects/decisions/logs/private settings
#### Scenario: Optional tools unavailable
- WHEN missing `gh`/optional reviewer CLI
- THEN safe offline scaffold; doctor/reconcile flag unavailable steps; no remote proof

### Requirement: Preserve private bindings across platforms
Runtime SHALL support native absolute Linux/macOS/Windows paths; local values untracked.
#### Scenario: Local paths and hygiene
- WHEN project registration/check
- THEN drive/UNC; verify ignored/untracked `_meta/local.md` pre-write; flag tracked home/profile/AppData paths; reject ambiguous/unsafe/mismatched bindings
#### Scenario: Transient rename failure
- WHEN transient vault rename EPERM/EBUSY
- THEN bound retries; report exhaustion, no completion

### Requirement: Distribute a matching starter vault
Build SHALL package canonical scaffold as delivery-wiki-starter.zip.
#### Scenario: Build and compare starter
- WHEN build
- THEN advertise ZIP; clean extraction matches scaffold; no private paths/credentials/profile state

### Requirement: Explain progressive onboarding
Starter/guide SHALL orient humans/agents to repo/shared wiki/private records & separate stage authority.
#### Scenario: Navigate and choose a stage
- WHEN starter README/getting-started opened
- THEN <250-word intro, architecture/delivery/routing diagrams, relative Markdown links, copyable single-repo setup/optional multi-project wiki/reviewer qualification prompts, per-root preview/confirmation, intent-first routing/deeper links
#### Scenario: Check navigation and authority
- WHEN strict static docs check
- THEN verify relative Markdown/change-ID wikilinks & sole mutable OpenSpec task authority

### Requirement: Preserve checked scaffold content
Lifecycle writes SHALL verify repo identity & keep concurrent edits; migrations keep customizations.
#### Scenario: Snapshot changes before mutation
- WHEN checked init snapshot or verified upgrade manifest/source hashes drift pre-locked write
- THEN deterministic failure; keep edits through write; proven atomic conditional replace only
#### Scenario: Distinct host-qualified identities
- WHEN same owner/name, distinct effective hosts
- THEN permit both
#### Scenario: Duplicate host-qualified identity
- WHEN same effective host/owner/name
- THEN reject duplicate
#### Scenario: Invalid present repository host
- WHEN unused identity has null/empty/malformed repository_host
- THEN reject; no default
#### Scenario: Legacy host migration
- WHEN host-qualifying hostless private binding
- THEN keep customized PROJECT.md/TRAIN.md bytes

### Requirement: Detect overlapping work against verified identity
Overlap SHALL verify identity & all matching proposal evidence incl. canonical spec paths; opt-in online checks open PRs/head branches against scope.
#### Scenario: Project identity missing or inconsistent
- WHEN PROJECT.md/repo field absent / private binding conflict
- THEN reject; no vault-only fallback
#### Scenario: Multiple matching worktrees
- WHEN verified worktrees disagree on proposal
- THEN reject or demand explicit authoritative pick; order grants no authority
#### Scenario: Spec scope and path scope overlap
- WHEN scope_specs overlaps canonical `openspec/specs/<capability>/` edit
- THEN report overlap
#### Scenario: Remote candidate conflicts
- WHEN online open PR edits cross file/dir/skill/capability scope
- THEN PR/head branch/overlap paths; Git/GitHub read-only
#### Scenario: Incomplete online overlap evidence
- WHEN query denied/incomplete, PR head/changed paths unverifiable
- THEN missing evidence; no clean verdict
#### Scenario: An independent remote claim is compared
- WHEN own/independent PR renames on separate claimed branches
- THEN exclude only verified own claims; compare both independent path versions

### Requirement: Reconcile verified repository and checkout state
Reconciliation SHALL separate host-qualified queries/checkout availability/primary HEAD existence; default local active-brief drift checks. Exact change ID/public operator filters keep primary safety.
#### Scenario: Remote provider
- WHEN supported GitHub host verified
- THEN host selector for issue/PR queries
#### Scenario: Unsupported remote provider
- WHEN unsupported provider verified
- THEN pending; skip supported-provider queries
#### Scenario: Unborn primary checkout
- WHEN verified unborn primary, linked worktrees
- THEN list linked worktrees; flag worktree_head mismatch
#### Scenario: Independent operators share active briefs
- WHEN exact change/public operator selects local work; teammate remote-only
- THEN verify local ID; flag missing/orphaned/divergent selected custody; teammate brief in view/recap/overlap; no remote-only worktree drift
#### Scenario: Local safety failure
- WHEN dirty primary, symlink/junction traversal / unmatched active worktree/HEAD
- THEN flag drift despite filters
#### Scenario: Relevant online references
- WHEN online reconcile: declared active-brief issue/PR refs & unrelated items
- THEN verify declared repo/ref state/PR branch/applicable HEAD; flag unlinked open PRs on claimed branches; no global equality

### Requirement: Report unsafe vault entries without losing findings
Vault inspection SHALL validate project keys & report tracked symlinks as structured unsafe paths.
#### Scenario: Invalid project directory name
- WHEN invalid one-component key incl. POSIX literal backslash
- THEN reject; no nesting
#### Scenario: Tracked symlink
- WHEN symlink tracked
- THEN flag & continue

### Requirement: Keep hardening portable and verifiable
CLI hardening SHALL keep platform support/security baseline.
#### Scenario: Verify hardened package
- WHEN verifying package
- THEN wiki scripts ≤55,000 B, focused deterministic regressions, native Linux/macOS/Windows parity, zero changed-code OpenGrep findings & OpenGrep/skills-guard additions vs verified main; align affected package/bundle version refs/inventory assertions

### Requirement: Read-only wave recommendations
Deterministic `wave-plan` SHALL offer project/cap/JSON/prompt/help; check open Next/deps/pairwise overlap/parallel companions; recommend maximal safe disjoint waves within driver cap; stable priorities/exact blockers/separate promotable wiki Later observations.
#### Scenario: Safe parallel wave
- WHEN eligible Next with complete metadata/met deps/no pairwise overlap
- THEN report wave/separate observations
#### Scenario: Unsafe or incomplete inputs
- WHEN eligible brief lacks safe pair / incomplete scope/dep metadata
- THEN option 1: highest eligible sequential brief; exact overlap/missing field; no guesses
#### Scenario: No eligible brief
- WHEN Next empty/blocked
- THEN reason only
#### Scenario: Unmet dependency
- WHEN unmet dep incl. between proposed Driver briefs
- THEN block concurrent launch; state blocker
#### Scenario: Read-only operation
- WHEN supported mode/help, even errors
- THEN keep briefs/issues/authoritative Git; online opt-in alone refreshes private mirror/cache

### Requirement: Priority-aware safe wave planning
Planner SHALL favor eligible loop improvements in maximal disjoint waves safe for deps/overlap; actionable coarse-path decoupling hints grant no authority.
#### Scenario: Improvement competes with feature
- WHEN eligible loop improvement conflicts with feature
- THEN favor safely disjoint improvement; collision/decoupling hints

### Requirement: Structured wave handover
Planner SHALL emit compact structured handover: identities/evidence/provisional advisory hints; no dispatch/Git mutation.
#### Scenario: Handover requested
- WHEN requested
- THEN recommendation/hints; no authority/waivers

### Requirement: Evidence-based wave recap
Wiki runtime SHALL audit retained verification/friction for structured wave recaps/scoped improvements; explicit flags gate recap/brief writes.
#### Scenario: Friction audit without write flags
- WHEN evidence of receipt retries/CLI / schema errors/shell startup races/near-cap events/overlaps
- THEN evidence-linked metrics/candidates; no Git/wiki writes
#### Scenario: Governance and operational observations
- WHEN audit sees governance/operational friction
- THEN human-required governance Later briefs; pair advisory operational hints/Later candidates
#### Scenario: Missing friction log distinguishes unavailable from zero
- WHEN cited closed-wave log missing/unreadable
- THEN cite source; retries unavailable
#### Scenario: Complete friction log with zero retries
- WHEN complete readable closed-wave log: zero retries
- THEN measured zero with source

### Requirement: Explicit scope and path hygiene
Valid explicit scope_paths SHALL define path scope; conceptual code tokens aren't unresolved paths. Distinguish generic Windows env examples/concrete private AppData paths.
#### Scenario: Explicit scope and generic example
- WHEN valid scope_paths with conceptual code tokens/generic Windows env examples
- THEN suppress only those unresolved-scope/AppData flags; block unsafe explicit/concrete private paths

### Requirement: Minimal train invocation guidance
New train guidance SHALL link short Wave-Train invocation & keep manual resume/authority; vault edits require authorized wiki operations.
#### Scenario: New project scaffold
- WHEN authorized wiki scaffolding
- THEN link without copying rules; plain resume manual; no authority
#### Scenario: Existing vault
- WHEN upgrade lacks vault write authority
- THEN keep project train files

### Requirement: Record and inspect vault baseline provenance
Wiki lifecycle SHALL record portable secret-free baseline provenance & report provable baseline/drift offline.
#### Scenario: Initialize provenance
- WHEN confirmed clean init
- THEN skill version, deterministic baseline revision, init time, package-relative paths; no absolute local/host paths/usernames/hostnames/secrets
#### Scenario: Inspect and preview offline
- WHEN offline doctor/upgrade dry-run
- THEN recorded/installed baselines, provable drift/customizations, unknown/unavailable history; no writes
#### Scenario: Legacy or invalid provenance
- WHEN provenance missing/malformed/unverifiable / evidence conflict
- THEN uncertain; reconcile manually; no verification claim/silent overwrite
#### Scenario: Confirm an ordinary legacy upgrade
- WHEN confirmed manifest-only pre-provenance upgrade
- THEN upgrade runtime; provenance stays absent
#### Scenario: Establish a legacy baseline separately
- WHEN preview pins installed skill version/deterministic manifest/revision; checks runtime-only ownership/hashes & candidates vs vault bytes
- THEN non-runtime starter docs (README.md, `_meta/voice.md`, etc.) remain unmanaged/user-owned even on byte match; keep acknowledged customizations. Require separate candidate confirmation, resolved runtime/evidence conflicts, locked package/ownership/vault recheck. Cancel/drift/missing evidence/snapshot change: keep original metadata; reconcile/re-preview.
#### Scenario: Reconcile a customized legacy starter document
- WHEN clean owned runtime verified, README.md customization acknowledged, separate preview confirmed
- THEN establish baseline; keep unmanaged bytes; cancel/unresolved runtime drift keeps original metadata
#### Scenario: Deterministic baseline revision
- WHEN identical bytes, varied enumeration
- THEN canonical versioned manifest `a.txt` = `alpha` + LF, `z.txt` = `zeta` + LF: `8cb41043e24a3c74a0ed7e06e2fdb6af954132fcf5a7770bf7205227f8faa3d5`
#### Scenario: Upgrade updates provenance
- WHEN confirmed upgrade, verified provenance, passing preview/source recheck
- THEN verified new baseline/upgrade time; no migration success on failure

### Requirement: Guide authorized bootstrap and migration
Wiki skill SHALL ship portable exe bootstrap/migration guidance; operations guide: copyable prompts stating authority.
#### Scenario: Bootstrap multiple projects
- WHEN via bootstrap guide
- THEN preview/confirm vault writes, registration/optional config, separate target preview/Operator approval, local/optional online checks
#### Scenario: Migrate a customized vault
- WHEN via upgrade guide
- THEN inspect baseline/dry-run drift; guide manual merges/checks; keep custom files/briefs/decisions/private bindings
#### Scenario: Copy a prompt
- WHEN copying either prompt
- THEN separate vault/repo previews & Operator grants; display grants no writes

### Requirement: Preserve customization in baseline-aware upgrades
Lifecycle SHALL refuse unsafe upgrades & keep content through preview/write.
#### Scenario: Modified or unowned content
- WHEN modified/unowned managed content / unsafe path
- THEN report conflict; refuse overwrite; keep data; guide reconciliation
#### Scenario: Changes after preview
- WHEN verified baseline/source/target drifts post-preview, pre-write
- THEN fail closed; keep changed content & provenance

### Requirement: Verify hosted wiki bootstrap assets
Static/versioned releases SHALL ship POSIX/PowerShell installers verifying canonical ZIP pre-extraction/execution.
#### Scenario: Install from Pages or a pinned release
- WHEN supported platform, default source/valid `vX.Y.Z` pin/explicit base URL
- THEN require Node 22+/Git; stage delivery-wiki-starter.zip/checksums off-target; exact SHA-256 (one match); private scratch extraction; canonical vault actions
#### Scenario: Reject invalid prerequisites or assets
- WHEN failed prerequisite, missing/malformed/ambiguous checksum entry, digest mismatch or unsafe ZIP path
- THEN actionable error; no target writes/downloaded execution; no extraction on missing/mismatched checksum
#### Scenario: Preview and authorize a fresh vault
- WHEN supported flags/env/interactive settings
- THEN resolve target; canonical init dry run previews Git init/hooks/first project. Pre-write: preview-bound explicit confirmation/affirmative option. Keep target on dry run/refusal or unavailable input without affirmation.
#### Scenario: Configure hooks and register a first project
- WHEN authorized bootstrap: project key/repo identity/checkout root, optional provider host
- THEN preview/delegate registration; separate target onboarding grant; verified vault-local `core.hooksPath` only if enabled/compatible. Refuse incomplete tuple pre-write; no-hooks keeps hook config.

### Requirement: Provide a canonical npm bootstrap entry point
Workflow SHALL ship self-contained Node 22+ ESM `@grewety/delivery-wiki`, `delivery-wiki` exe & exact canonical scaffold/runtime.
#### Scenario: Run the CLI from a packed tarball
- WHEN Linux/macOS/Windows npm
- THEN `init`, `project-add`, `upgrade`, `doctor`, `reconcile`, `view`, `--version`, `--help`; runtime needs no Pages/shell installer/PowerShell; hosted routes npm-free
#### Scenario: Match the hosted and native scaffolds
- WHEN hosted installer/npm previews/inits equivalent fresh vaults
- THEN canonical preview/confirmation/exclusive creation, ignored `_meta/local.md`, reject unsafe paths/collisions; same accepted input/clock: byte-identical hosted/npm/standalone vaults/provenance

### Requirement: Give each wiki onboarding topic a canonical owner
Repo SHALL document bootstrap routes; wiki skill owns portable standalone workflow.
#### Scenario: Choose a bootstrap route and continue onboarding
- WHEN repo README
- THEN shell/PowerShell/npm quick starts, download-and-inspect, `project-add`, `doctor`, `reconcile`; getting-started: stages; operations: coordination/authority; wiki runbook: flags/preview/confirmation/upgrades/baseline establishment/offline checks. Sync package-relative guidance/checked examples/wiki skill/bundle version pins; distinguish local verification/live publication.

### Requirement: Verify portable wiki checkout identity
Wiki SHALL equate canonical Windows aliases, separate access denial/repo mismatch & keep both move endpoints on bounded transient rename retries.
#### Scenario: Equivalent registered paths
- WHEN Windows Git/OS differ by drive case/separators/8.3 aliases
- THEN accept Git/private-binding short/long equivalents; bar symlink/junction traversal; verify Git root/origin
#### Scenario: Equivalent registered path during project registration
- WHEN registering with Windows 8.3 vault/equivalent checkout alias
- THEN reject self-binding; accept equivalent project binding idempotently; keep private binding bytes
#### Scenario: Denied access
- WHEN FS/Git denies bound checkout access
- THEN report denial only
#### Scenario: Transient or persistent rename failure
- WHEN transient Windows EPERM/EBUSY/EACCES on untracked move
- THEN bound retries; keep collision checks/atomic replace; report exhaustion, no completion

### Requirement: Diagnose pre-dispatch readiness offline
Doctor SHALL flag missing Git author identity/deps, separate offline auth skip/online checks. Opt-in readiness lint flags unusable scope/unsequenced Next skill/capability overlap.
#### Scenario: Fresh host
- WHEN effective Git author name/email unset / declared deps lack node_modules
- THEN pre-dispatch identity/deps findings
#### Scenario: Conflicting next briefs
- WHEN doctor/wave-plan lint sees dependency-independent Next skill/capability overlap
- THEN pair/overlap; separate absent path from declared new file under existing parent
#### Scenario: Shared category file
- WHEN disjoint Next briefs share a category file (e.g. `skills/<domain>/AGENTS.md`)
- THEN only file overlap, no skill package overlap
#### Scenario: No online opt-in
- WHEN reconcile/doctor/overlap-check lacks online opt-in
- THEN offline; doctor skips `gh`, shows auth skip, suggests `--online`
#### Scenario: Offline baseline object is missing
- WHEN offline partial-clone doctor lacks tracked baseline blob
- THEN unverifiable baseline; no Git transport
#### Scenario: Requested GitHub authentication check
- WHEN doctor `--online`
- THEN `gh auth status`: success or actionable failure/startup warning
#### Scenario: Online option discoverability
- WHEN doctor/reconcile help
- THEN usage lists `--online`

### Requirement: Distinguish machine paths from prose
Wiki hygiene SHALL flag machine-local absolute paths, allow slash-separated prose.
#### Scenario: Prose and paths
- WHEN doc has `client/home/settings` prose & absolute user/home/mount path
- THEN flag only absolute path

### Requirement: Coordinate parallel changes through Git
Guide SHALL cover clean primary, change worktrees, verified Git-based lane/companion rebases. Issues/PRs observe; OpenSpec tasks alone track progress.
#### Scenario: Concurrent wiki lane updates
- WHEN disjoint brief moves/shipments on shared remote
- THEN refresh/rebase pre-edit; expected Git HEAD detects stale updates; ambiguity bars both success claims

### Requirement: Protected brief claim leases
Wiki SHALL keep public-identity claim records/authors/committers at `claims/<change_id>/<epoch>-<nonce>-<seq>.json` on canonical wiki remote `refs/heads/claims`; highest `(epoch, seq)` wins.
#### Scenario: Verify protection
- WHEN pre-write / online protection check
- THEN `gh api`: `protected: true`, rulesets `target: branch`, `enforcement: active`, matching `conditions.ref_name.include/exclude`, effective `deletion`/non_fast_forward, no required checks/PRs, `bypass_actors: []`, `current_user_can_bypass: never`; non-GitHub remote/incomplete proof: `pending-unverifiable`
#### Scenario: An append competes for the ledger tip
- WHEN acquire/renew/steal/revoke/release/GC loses remote append CAS
- THEN bounded jitter retry only on unchanged change path; same-change contention `claim-lost`; keep records/terminal events
#### Scenario: A holder resumes after a lost acknowledgment
- WHEN private Git common-directory checkpoint replay, exact nonce/epoch
- THEN adopt uncertain push only on observed tip/pending OID match; audit intervening change commits; foreign append/rewrite/missing held record: `claim-lost`
#### Scenario: A lease is observed or renewed
- WHEN validation / eligible renewal with unchanged custody
- THEN enforce schema/timestamp order/versioned TTLs (2h working/publication, ≤24h blocked); independent remote clock/15min skew/explicit override if missing; Supervisor checks ≥every 30min; failed renewals at risk until expiry
#### Scenario: A claim needs recovery
- WHEN Now expiry, unpublished shipment expiry, revocation / Now end with push/open PR
- THEN operator card bound to observed OID/successor/branch/PR evidence required; log/recover pushed state, reuse open PRs, rebuild local evidence; auto-replace/log only expired Parked/Later/Next leases without in-flight work

### Requirement: Roster-backed custody and publication
Wiki SHALL verify roster handles/brief owner on canonical default branch; Supervisor renews for holder; no Driver claim authority.
#### Scenario: Ownership or lane changes
- WHEN brief creation/move/shipment/owner change
- THEN roster-check new owners; no direct Next/Now creation; moves/shipment: live matching custody/local CAS; no owner check Shipped/unowned Later; operator-confirmed bootstrap to leave Later. `wiki-check`/pre-commit compare staged/working owners to `git show <shared-ref>:<path>`; verified matching custody/bound operator card required.
#### Scenario: Dependencies and publication change
- WHEN claim admission/promotion/shipment/dependent dispatch
- THEN transitive deps: valid shipped brief on shared main, verify merges/explicit absence of declared PRs, shipped commit reachable on target default branch; missing/duplicate/cyclic/unverifiable evidence: pending; verified regression `dependency-blocked`; allow renew/release; `publication-pending` until verified publication; refuse published claims
#### Scenario: An authorized publication is imminent
- WHEN imminent wiki/product push/PR merge
- THEN online custody/deps recheck now; refuse lost/unverifiable custody

### Requirement: Claim observations and refusals
Expose `brief-claim` & canonical remote single-branch mirror, explicit coverage/time. Online paths SHALL use separate networked runner.
#### Scenario: Read commands inspect custody
- WHEN reconcile/doctor/overlap-check/recap/wave-plan
- THEN default mirrors, online opt-in refresh only, 15min ledger/target publication freshness; distinguish fresh absence/incomplete evidence; report foreign path appends/expired wave claims; flag stale recaps; exclude live foreign claims
#### Scenario: A command refuses
- WHEN ordered admission/CAS-loss readback refuses
- THEN verified pre-admission publication: `already-published` 1; else `claimed` 2, `foreign-claim` 3, `owner-mismatch` 4, `pending-unverifiable` 5, `dependency-blocked` 6, `ttl-invalid` 7, `cas-conflict` 8, `claim-lost` 9 or `needs-operator-card` 10; keep briefs/commits/ledger.

### Requirement: Ship a complete modular wiki runtime
Include all internal modules in skill/npm/starter vault. Scripts SHALL be <46,000 B each; wiki skill ≤35 files.
#### Scenario: Exercise a packaged runtime
- WHEN supported distribution init then wiki command
- THEN all extracted modules; keep flags/output/exit codes/path validation
#### Scenario: Preview an upgrade from the previous runtime inventory
- WHEN verified vault has prior inventory
- THEN recognize prior inventory; preview new managed modules; reconcile unowned conflicts pre-write

### Requirement: Offline host discovery
Wiki/npm CLIs SHALL report versioned inventory: local tools/multiplexers/SSH agent presence, registered projects, standalone defaults, private-note compliance/verification. Offline/read-only: bounded direct version commands; sanitized host config summary only.
#### Scenario: Inspect a local vault
- WHEN `env-probe --json`
- THEN schema version 1, null workspace & per-project worktree policy fields; no bindings from tracked/linked private notes; version-verify Worktrunk/Herdr plugin presence; skip WindowsApps aliases

### Requirement: Agent-guided private onboarding
Wiki package SHALL guide observed-capability private-note proposals; keep binding frontmatter, obtain body approval & recheck ignore/Git index/path safety pre-write.
#### Scenario: Review an onboarding proposal
- WHEN agent proposes private-note edit
- THEN pre-write show operator diff, missing capabilities & pending verification

### Requirement: Configuration overview
Wiki CLI SHALL summarize confirmed init & detail on demand: provenance/hooks, project pointers, local env/note compliance, optional workspaces, offline verification.
#### Scenario: Finish initializing a vault
- WHEN approved vault init writes
- THEN concise Configuration Overview Report & detail command

### Requirement: Optional workspace onboarding
Version 1 inventory SHALL report bounded read-only Orca/Herdr observations & product worktree policy. Setup needs operator opt-in & separate target confirmation.
#### Scenario: An optional runtime is unavailable
- WHEN optional runtime absent/offline/inaccessible
- THEN vault/project evidence; keep runtime state
#### Scenario: An operator chooses workspace setup
- WHEN operator opts in after private binding review
- THEN keep wiki primary; preview each product owner/hook pre-target edit

### Requirement: Private portfolio scheduling
Portfolio planning SHALL rank urgency/loop priority/dispatch staleness; broken main CI: marked recovery only. Global cap counts Now briefs; keep same-repo overlap checks. Private rolling budgets warn/pause; consecutive failures quarantine until reset/pass.
#### Scenario: An affected project is isolated
- WHEN invalid ledger / paused/quarantined project
- THEN exclude affected work; plan healthy repos read-only

### Requirement: Offline portfolio observations
Wiki SHALL check pause/checkout/budgets/circuits pre-advice on eligible Next dispatch. Idle: measure/deduplicate deterministic signals; only explicit bounded writes MAY stage qualifiers in Later. Digest SHALL show shipped identities/measured deltas/budgets/circuits/pending decisions, no private text.
#### Scenario: An idle scheduler reads the heartbeat
- WHEN no eligible Next brief
- THEN heartbeat no-op, zero model calls; explicit online authority for network reads
#### Scenario: An operator requests a digest
- WHEN daily/weekly observation request
- THEN stdout ledger; dated vault log needs explicit write authority
