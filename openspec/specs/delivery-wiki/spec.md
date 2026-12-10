---
metadata_version: 1
artifact: spec
capability: delivery-wiki
---
# delivery-wiki Specification

## Purpose
Markdown release lanes and verified shipping history for Obsidian or text editors.

## Requirements

### Requirement: Scaffold a portable vault
Scaffolding SHALL manage lanes, derived views, voice, private settings and navigation; preserve user content and untracked local values.
#### Scenario: New project vault
- WHEN operator selects empty vault root/project
- THEN scaffold `index.md`, `hot.md`, `log.md`, `_meta/voice.md`, ignored `_meta/local.md`, `projects/<repo>/{PROJECT,TRAIN}.md`, project lanes, navigable `decisions/`/`runbooks/`, monthly logs
- AND track synthetic plain Markdown examples/navigation, no private paths
#### Scenario: Existing or public vault
- WHEN expected file exists
- THEN keep unrelated files; flag overwrite conflicts; verify ignored/untracked `_meta/local.md` pre-write
- AND tracked content/templates exclude personal paths/credentials/runtime pins

### Requirement: Discover the linked wiki and repository
Both roots SHALL use portable `AGENTS.md` and verify reciprocal identity via ignored `_meta/local.md` before intake. Track only portable instructions/IDs.
#### Scenario: Start intake from either root
- WHEN authorized intake from wiki or opting-in repo
- THEN verify canonical peer root, project registration, reciprocal pointers
- AND resolve same notes/lane/brief flow at either root; reuse matching briefs
#### Scenario: Untrusted or conflicting discovery
- WHEN missing/stale/tracked pointer or conflict with peer repo/project
- THEN keep both roots; verify pre-write; never execute pointers or infer authority

### Requirement: Keep release lanes and stable brief identity
One-page briefs in `briefs/{now,next,later,parked}` and `briefs/shipped/YYYY-MM` SHALL keep one lowercase ULID name through moves, proposal, issue and shipment.
#### Scenario: Create and move a brief
- WHEN operator creates brief with readable slug
- THEN trusted OpenSpec namer once; create `briefs/<lane>/<change_id>.md`; no overwrite
- AND set stable ID, lane, `status`, `stage`, null `github_issue`, `prs`, `next_action`, `worktree_head`, `updated`
- AND moves/retries keep ID/lane agreement
#### Scenario: Propose from a brief
- WHEN operator authorizes proposal for pre-minted new ID
- THEN verify filename/frontmatter/ULID, no active/archive conflicts; pass exact name
- AND bind verified issue after readback; null pending; halt on ID/issue conflict

### Requirement: Distil verified closeout
Wiki SHALL verify integration/receipt/archive before closeout, retain identity, stamp shipment and promote only durable decisions. OpenSpec SHALL retain progress/specs/evidence.
#### Scenario: Verified release
- WHEN immutable records verify exact change, shipped commit, receipt, archive
- THEN set `shipped`, ship date, commit, receipt SHA-256; move to `briefs/shipped/YYYY-MM/<change_id>.md`
- AND derived dashboards update; keep warranted durable decisions in `decisions/`
#### Scenario: Repeated or interrupted closeout
- WHEN replay evidence or resume closeout
- THEN reconcile verified placement/frontmatter; no duplicate briefs/ship entries/activity logs
#### Scenario: Stale or conflicting closeout evidence
- WHEN absent/changed receipt or conflict with integration/archive
- THEN keep active brief/history; report discrepancy before claiming completion

### Requirement: Reviewable Change Brief template
Portable template SHALL use verifiable outcomes/bounds, standard frontmatter and stable identity.
#### Scenario: Author a brief for planning review
- WHEN using bundled template
- THEN fail-closed option, hard invariants vs adaptable legacy assumptions, separate plan/execution acceptance
- AND link native tasks/evidence; require only necessary safety/authority mechanisms

### Requirement: Document vault tooling and hygiene
Guide SHALL cover compatible CLI, read-only views/checks, identity-safe writes, static dashboards and tracked hygiene. Only native OpenSpec tasks track progress.
#### Scenario: Operate the vault from a terminal
- WHEN using `brief-new`/`brief-move`/`brief-ship`/`log-new`
- THEN identify authorized brief/log writes and identity/evidence needs
- AND document read-only `view`/`recap`/`reconcile`/`doctor`; reconcile pre-governance
#### Scenario: Verify tracked hygiene
- WHEN documented `wiki-check` pre-publication or for template acceptance
- THEN check filename/frontmatter, uniqueness/placement, ship evidence, links, Dataview shape, tracked hygiene

### Requirement: Route documentation by intent
Wiki/repo contributor templates SHALL route commit-coupled product docs and cross-project operations; use numbered Decision Cards for conflicts.
#### Scenario: Placement conflicts with the request or the intended outcome
- WHEN ambiguous placement or intent conflict
- THEN explain trade-off; get placement decision pre-cross-scope edits

### Requirement: Package the vault lifecycle
Wiki SHALL ship portable runtime/hook and previewable init, project-add and upgrade.
#### Scenario: Initialize a vault
- WHEN initializing clean vault
- THEN create README, contributor instructions, index, hot/log views, glossary, voice/private settings, wiki project, runbooks, scripts, hook
- AND set hooks, pass strict checks; doctor reports Windows long-path config
#### Scenario: Register two projects
- WHEN add distinct project slugs with repo identities/absolute roots
- THEN create each index/train/lanes; register trains in hot; keep private bindings; run doctor/reconcile
- AND separate target onboarding preview; no silent edits
#### Scenario: Preview, conflict or repeat
- WHEN preview, existing files or repeat
- THEN preview writes; keep unrelated content; edit existing instructions/project/tracked files only with explicit per-root confirmation
- AND reject unsafe paths/ID conflicts; matching repeats idempotent
#### Scenario: Upgrade an existing vault
- WHEN upgrading
- THEN preview and refresh runtime/adapter runbooks; keep projects/decisions/logs/private settings
#### Scenario: Optional tools unavailable
- WHEN `gh` or optional reviewer CLI unavailable
- THEN scaffold safely offline; doctor/reconcile flag unavailable steps; no remote proof claim

### Requirement: Preserve private bindings across platforms
Runtime SHALL support native absolute paths on Linux/macOS/Windows and keep local values untracked.
#### Scenario: Local paths and hygiene
- WHEN registering/checking projects
- THEN accept native absolute paths incl. drive/UNC; pre-write check ignored/untracked `_meta/local.md`; detect tracked home/profile/AppData paths
- AND reject ambiguous/unsafe/mismatched bindings; never track private values
#### Scenario: Transient rename failure
- WHEN vault rename hits transient EPERM/EBUSY
- THEN bound retries; report exhaustion, no completion

### Requirement: Distribute a matching starter vault
The build SHALL produce `delivery-wiki-starter.zip` with the canonical scaffolder.
#### Scenario: Build and compare starter
- WHEN building
- THEN advertise ZIP; clean extraction matches clean scaffold, no private paths/credentials/profile state

### Requirement: Explain progressive onboarding
Starter/guide SHALL orient humans/agents to repo, shared wiki and private records with separate stage authority.
#### Scenario: Navigate and choose a stage
- WHEN opening starter README/getting-started guide
- THEN <250-word intro, architecture/delivery/routing diagrams, relative Markdown links, copyable single-repo setup/optional multi-project wiki/reviewer qualification prompts
- AND prompts require per-root preview/confirmation; explain intent-first routing; link deeper guidance
#### Scenario: Check navigation and authority
- WHEN strict static starter doc validation
- THEN check relative Markdown/change-ID wikilinks; only OpenSpec tasks own mutable task state

### Requirement: Preserve checked scaffold content
Lifecycle writes SHALL preserve concurrent edits and verify repo identity. Migrations SHALL preserve project customizations.
#### Scenario: Snapshot changes before mutation
- WHEN checked init snapshot or verified upgrade manifest/source hashes drift pre-locked write
- THEN stop with deterministic error; keep edits through write boundary
- AND no replacement without proven atomic conditional replace
#### Scenario: Distinct host-qualified identities
- WHEN repos share owner/name on different effective hosts
- THEN permit both
#### Scenario: Duplicate host-qualified identity
- WHEN effective host and owner/name match
- THEN reject duplicate
#### Scenario: Invalid present repository host
- WHEN unused identity has null/empty/malformed `repository_host`
- THEN reject; no default
#### Scenario: Legacy host migration
- WHEN hostless to host-qualified private binding upgrade
- THEN keep customized PROJECT.md/TRAIN.md bytes

### Requirement: Detect overlapping work against verified identity
Overlap checks SHALL verify identity and all matching verified proposal evidence, including canonical spec paths. Online opt-in checks open PRs/head branches against scope.
#### Scenario: Project identity missing or inconsistent
- WHEN `PROJECT.md` missing, no repo field or contradicts private binding
- THEN reject without assuming vault-only scope
#### Scenario: Multiple matching worktrees
- WHEN verified worktrees disagree on proposal
- THEN reject or require explicit authoritative pick; order grants no authority
#### Scenario: Spec scope and path scope overlap
- WHEN `scope_specs` matches another edit in canonical `openspec/specs/<capability>/`
- THEN report overlap
#### Scenario: Remote candidate conflicts
- WHEN online preflight finds open PR edits in scoped files/dirs/skills/capabilities
- THEN report PR/head branch/overlap paths; keep Git/GitHub state
#### Scenario: Incomplete online overlap evidence
- WHEN online query denied/incomplete or PR head/changed paths unverifiable
- THEN flag unavailable evidence; withhold clean verdict
#### Scenario: An independent remote claim is compared
- WHEN online results include own PR and independent PR renames on another claimed branch
- THEN exclude only verified own claims; compare both independent path versions to scope

### Requirement: Reconcile verified repository and checkout state
Reconciliation SHALL distinguish host-qualified queries, checkout availability and primary HEAD existence. Default to checking active briefs for local drift; exact change ID/public operator filters retain primary safety.
#### Scenario: Remote provider
- WHEN verified repo uses supported GitHub host
- THEN use host selector for issue/PR queries
#### Scenario: Unsupported remote provider
- WHEN unsupported verified provider
- THEN remote verification pending; skip supported-provider queries
#### Scenario: Unborn primary checkout
- WHEN verified primary unborn with linked worktrees
- THEN list linked worktrees; flag brief worktree_head mismatch
#### Scenario: Independent operators share active briefs
- WHEN exact change/public operator filter selects local work; teammate worktree remote-only
- THEN verify local ID; check selected worktrees for missing/orphaned/divergent custody
- AND show teammate brief in view/recap/overlap; remote-only worktree is no drift
#### Scenario: Local safety failure
- WHEN dirty primary, symlink/junction traversal or selected active change lacks matching worktree/HEAD
- THEN report drift even when scoped
#### Scenario: Relevant online references
- WHEN online reconcile finds declared active-brief issues/PRs and unrelated open items
- THEN verify declared repo/ref state/PR branch/applicable HEAD; flag unlinked open PRs on claimed branches without requiring global issue/PR equality

### Requirement: Report unsafe vault entries without losing findings
Vault inspection SHALL validate project keys and report tracked symlinks as structured unsafe paths.
#### Scenario: Invalid project directory name
- WHEN invalid single-component project key, incl. literal POSIX backslash
- THEN reject; never treat as nested
#### Scenario: Tracked symlink
- WHEN validation finds tracked symlink
- THEN flag unsafe path; continue

### Requirement: Keep hardening portable and verifiable
CLI hardening SHALL preserve supported platforms and security baseline.
#### Scenario: Verify hardened package
- WHEN verifying changes
- THEN wiki scripts ≤55,000 B, focused deterministic regressions, native Linux/macOS/Windows parity, zero changed-code OpenGrep findings, zero OpenGrep/skills-guard additions vs verified main
- AND align affected package/bundle version refs and inventory assertions

### Requirement: Read-only wave recommendations
Deterministic `wave-plan` SHALL offer project, driver cap, JSON, prompt and help; check open Next briefs, deps, pairwise overlap and parallel companions; recommend maximal safe disjoint waves within cap. Give stable priorities, explicit blockers and separate promotable wiki Later observations.
#### Scenario: Safe parallel wave
- WHEN eligible Next briefs: full metadata, met deps, no pairwise overlap
- THEN recommend deterministic maximal capped wave; identify separate wiki observations
#### Scenario: Unsafe or incomplete inputs
- WHEN eligible brief but no safely disjoint pair, or incomplete scope/dep metadata
- THEN option 1: highest eligible sequential brief, exact overlap/missing field; no guessing
#### Scenario: No eligible brief
- WHEN Next empty or blocked
- THEN no recommendation; give reason
#### Scenario: Unmet dependency
- WHEN unmet dep or one proposed Driver brief depends on another
- THEN bar concurrent launch; explain blocker
#### Scenario: Read-only operation
- WHEN supported output/help mode, even on error
- THEN keep briefs/issues/authoritative Git state; private mirror/cache refresh only on online opt-in

### Requirement: Priority-aware safe wave planning
Favor eligible loop improvements in maximal disjoint waves safe for deps/overlap. Planner SHALL give actionable coarse-path decoupling hints without authority.
#### Scenario: Improvement competes with feature
- WHEN eligible loop improvement conflicts with feature
- THEN favor improvement if safely disjoint; report collision/decoupling hints

### Requirement: Structured wave handover
Planner SHALL emit compact structured handover with identities, evidence and advisory provisional hints; forbid dispatch and Git mutations.
#### Scenario: Handover requested
- WHEN handover requested
- THEN include recommendation/provisional hints; no authority or waivers

### Requirement: Evidence-based wave recap
Wiki runtime SHALL audit retained wave verification/friction for structured recaps and scoped improvements. Explicit flags gate recap/brief writes.
#### Scenario: Friction audit without write flags
- WHEN evidence shows receipt retries, CLI/schema errors, shell startup races, near-cap events or overlaps
- THEN metrics/candidates with evidence links; no Git/wiki writes
#### Scenario: Governance and operational observations
- WHEN audit finds governance concerns/operational friction
- THEN governance Later briefs human-required; pair advisory operational hints/Later candidates
#### Scenario: Missing friction log distinguishes unavailable from zero
- WHEN closed-wave evidence cites missing/unreadable log
- THEN cite source; retry count unavailable
#### Scenario: Complete friction log with zero retries
- WHEN complete readable closed-wave log shows zero retries
- THEN report measured zero; cite source

### Requirement: Explicit scope and path hygiene
Valid explicit `scope_paths` SHALL define path scope. Conceptual code tokens are never unresolved paths. Distinguish generic Windows env examples from concrete private AppData paths.
#### Scenario: Explicit scope and generic example
- WHEN valid `scope_paths` with conceptual code tokens or docs use generic Windows env vars
- THEN skip unresolved-scope or AppData flags for those tokens; still block unsafe explicit and concrete private paths

### Requirement: Minimal train invocation guidance
New train guidance SHALL link short Wave-Train invocation and retain manual resume/authority. Vault edits require authorized wiki operations.
#### Scenario: New project scaffold
- WHEN authorized wiki operation creates guidance
- THEN link short skill invocation without copying evolving rules; manual plain resume; guidance grants no authority
#### Scenario: Existing vault
- WHEN upgrade lacks vault write authority
- THEN keep project train files

### Requirement: Record and inspect vault baseline provenance
Wiki lifecycle SHALL record portable secret-free baseline provenance and report verifiable baseline/drift offline.
#### Scenario: Initialize provenance
- WHEN confirmed clean vault init
- THEN record skill version, deterministic baseline revision and init time with package-relative paths; no local absolute/host paths, usernames, hostnames, secrets
#### Scenario: Inspect and preview offline
- WHEN offline doctor/upgrade dry-run inspects vault
- THEN report recorded/installed baselines, verifiable drift/customizations; flag unknown/unavailable history, no writes
#### Scenario: Legacy or invalid provenance
- WHEN provenance absent/malformed/unverifiable or conflicts with evidence
- THEN report uncertainty; guide manual reconciliation, no verification claims or silent overwrite
#### Scenario: Confirm an ordinary legacy upgrade
- WHEN confirmed manifest-only pre-provenance upgrade
- THEN keep provenance absent despite runtime upgrade
#### Scenario: Establish a legacy baseline separately
- WHEN preview pins installed skill version/deterministic manifest/revision, checks runtime-only ownership/hashes, compares candidate paths to vault bytes
- THEN non-runtime starter docs (e.g. `README.md`, `_meta/voice.md`) stay user-owned/unmanaged even on byte match; accept acknowledged differences as preserved customizations
- AND establishment needs separate candidate confirmation, resolved runtime/evidence conflicts, locked package/ownership/vault recheck
- AND on cancellation/drift/missing evidence/snapshot change keep original metadata; reconcile, re-preview
#### Scenario: Reconcile a customized legacy starter document
- WHEN verified clean owned runtime, customized `README.md`, operator acknowledgment of customization and separate preview confirmation
- THEN establish baseline; keep unmanaged bytes; cancellation or unresolved runtime drift preserves original metadata
#### Scenario: Deterministic baseline revision
- WHEN filesystem enumerates identical bytes in varied orders
- THEN versioned canonical manifest of `a.txt` = `alpha` + LF, `z.txt` = `zeta` + LF yields `8cb41043e24a3c74a0ed7e06e2fdb6af954132fcf5a7770bf7205227f8faa3d5`
#### Scenario: Upgrade updates provenance
- WHEN confirmed upgrade with verified provenance passes preview/source recheck
- THEN record new verified baseline/upgrade time; claim no migration success on failure

### Requirement: Guide authorized bootstrap and migration
Wiki skill SHALL ship portable executable bootstrap/migration guidance; operations guide offers copyable prompts stating authority.
#### Scenario: Bootstrap multiple projects
- WHEN using bootstrap guide
- THEN preview/confirm vault writes; cover registration, optional config, separate target preview/Operator approval, local/optional online checks
#### Scenario: Migrate a customized vault
- WHEN using upgrade guide
- THEN inspect baseline/dry-run drift; guide manual merges/checks; keep customized files/briefs/decisions/private bindings
#### Scenario: Copy a prompt
- WHEN copying either prompt
- THEN separate vault/repo previews and Operator authorizations; display grants no writes

### Requirement: Preserve customization in baseline-aware upgrades
Lifecycle SHALL refuse unsafe upgrades and preserve content through preview/write.
#### Scenario: Modified or unowned content
- WHEN modified/unowned managed content or unsafe path
- THEN report conflict; refuse overwrite, keep data, guide reconciliation
#### Scenario: Changes after preview
- WHEN verified baseline/source/target drifts after preview before write
- THEN fail closed; no changed content replacement or provenance advance

### Requirement: Verify hosted wiki bootstrap assets
Static/versioned distributions SHALL ship POSIX/PowerShell installers verifying the canonical ZIP before extraction/execution.
#### Scenario: Install from Pages or a pinned release
- WHEN supported platform with default source, valid `vX.Y.Z` pin or explicit base URL
- THEN check Node 22+/Git; stage `delivery-wiki-starter.zip`/checksums outside target
- AND require one exact SHA-256 match before private scratch extraction; canonical runtime runs vault actions
#### Scenario: Reject invalid prerequisites or assets
- WHEN failed prerequisites, missing/malformed/ambiguous checksum entry, digest mismatch or unsafe ZIP paths
- THEN report actionable failure; no target writes/downloaded execution; no extraction on absent/mismatched checksum
#### Scenario: Preview and authorize a fresh vault
- WHEN installer gets supported flags/env values/interactive settings
- THEN resolve target; canonical init dry run previews Git init/hooks/first-project actions
- AND pre-write explicit confirmation/affirmative option tied to canonical init preview
- AND keep target on dry run/refusal or unavailable input absent explicit affirmation
#### Scenario: Configure hooks and register a first project
- WHEN authorized bootstrap supplies project key/repo identity/checkout root and optional provider host
- THEN preview/delegate registration to canonical runtime; separate target onboarding grant
- AND set verified vault local `core.hooksPath` only if enabled/compatible
- AND reject incomplete project tuple pre-write; no-hooks keeps hook config

### Requirement: Provide a canonical npm bootstrap entry point
Workflow SHALL ship self-contained Node 22+ ESM `@grewety/delivery-wiki` with `delivery-wiki` executable and exact canonical scaffold/runtime.
#### Scenario: Run the CLI from a packed tarball
- WHEN npm on Linux/macOS/Windows
- THEN support `init`, `project-add`, `upgrade`, `doctor`, `reconcile`, `view`, `--version`, `--help`
- AND bundled runtime needs no Pages/shell installers/PowerShell; hosted routes need no npm
#### Scenario: Match the hosted and native scaffolds
- WHEN hosted installers/npm preview or initialize equivalent fresh vaults
- THEN canonical preview/confirmation/exclusive creation, ignored `_meta/local.md`; reject unsafe paths/collisions
- AND identical accepted inputs/clocks yield byte-identical hosted/npm/standalone vaults/provenance

### Requirement: Give each wiki onboarding topic a canonical owner
Repo SHALL document bootstrap routes; wiki skill keeps standalone portable workflow.
#### Scenario: Choose a bootstrap route and continue onboarding
- WHEN starting at repo README
- THEN shell/PowerShell/npm quick starts, download-and-inspect and `project-add`, `doctor`, `reconcile`
- AND getting-started: staged onboarding; operations: coordination/authority; wiki runbook: flags, preview/confirmation, upgrades, baseline establishment, offline checks
- AND sync package-relative guidance, checked examples, wiki skill/bundle version pins
- AND evidence distinguishes local verification from live publication

### Requirement: Verify portable wiki checkout identity
Wiki SHALL equate canonical Windows aliases, distinguish access denial from repo mismatch and retain both move endpoints through bounded transient rename retries.
#### Scenario: Equivalent registered paths
- WHEN Git/OS differ on Windows drive case, separators or equivalent 8.3/long paths
- THEN accept canonical equivalence; refuse symlink/junction traversal
- AND accept Git/private-binding short/long equivalence; check Git root/expected origin
#### Scenario: Equivalent registered path during project registration
- WHEN registering via Windows 8.3 vault alias/equivalent checkout alias
- THEN refuse self-binding; accept equivalent existing project binding
- AND idempotent registration keeps private binding bytes
#### Scenario: Denied access
- WHEN filesystem/Git inspection denies access to bound checkout
- THEN report access denied; claim no identity mismatch
#### Scenario: Transient or persistent rename failure
- WHEN untracked wiki move hits transient Windows EPERM/EBUSY/EACCES
- THEN bound retries; keep collision checks/atomic replace; persistent failure: report, claim no completion

### Requirement: Diagnose pre-dispatch readiness offline
Doctor SHALL flag missing Git author identity/deps and distinguish offline auth skip from online checks. Opt-in readiness lint flags unusable scope and unsequenced Next skill/capability overlaps.
#### Scenario: Fresh host
- WHEN effective Git author name/email unset or declared deps lack `node_modules`
- THEN flag missing identity/deps pre-dispatch
#### Scenario: Conflicting next briefs
- WHEN doctor/wave-plan lint finds dependency-independent Next briefs with skill/capability overlap
- THEN warn with pair/overlap
- AND distinguish absent path from declared new file under existing parent
#### Scenario: Shared category file
- WHEN otherwise disjoint Next briefs share category file (e.g. `skills/<domain>/AGENTS.md`)
- THEN file overlap only; no skill package overlap
#### Scenario: No online opt-in
- WHEN reconcile/doctor/overlap-check without online opt-in
- THEN no network; doctor skips `gh`, reports auth skipped, suggests `--online`
#### Scenario: Offline baseline object is missing
- WHEN offline partial-clone doctor lacks tracked baseline blob
- THEN report unverifiable baseline without Git transport
#### Scenario: Requested GitHub authentication check
- WHEN doctor with `--online`
- THEN report `gh auth status` success or actionable failure/startup warning
#### Scenario: Online option discoverability
- WHEN doctor/reconcile help requested
- THEN list `--online` in usage

### Requirement: Distinguish machine paths from prose
Wiki hygiene SHALL flag machine-local absolute paths and allow slash-separated prose.
#### Scenario: Prose and paths
- WHEN checked doc has `client/home/settings` prose and absolute user/home/mount path
- THEN flag absolute path; allow prose

### Requirement: Coordinate parallel changes through Git
Guide SHALL cover change worktrees, clean primary and lane/companion rebases on verified Git evidence. Issues/PRs are observations; OpenSpec tasks alone own progress.
#### Scenario: Concurrent wiki lane updates
- WHEN operators move/ship disjoint briefs against shared remote
- THEN pre-lane edit refresh/rebase; expected Git HEAD detects stale updates; stop on ambiguous conflicts before either claims success

### Requirement: Protected brief claim leases
Wiki SHALL store public-identity claim records/authors/committers on canonical wiki remote `refs/heads/claims` at `claims/<change_id>/<epoch>-<nonce>-<seq>.json`; highest `(epoch, seq)` wins.
#### Scenario: Verify protection
- WHEN preparing claim write or checking protection online
- THEN via `gh api` verify `protected: true`, rulesets `target: branch`, `enforcement: active`, matching `conditions.ref_name.include/exclude`, effective `deletion`/`non_fast_forward`, no required checks/PRs, `bypass_actors: []`, `current_user_can_bypass: never`
- AND non-GitHub remote/incomplete evidence: `pending-unverifiable`
#### Scenario: An append competes for the ledger tip
- WHEN acquire/renew/steal/revoke/release/GC loses remote append CAS
- THEN bounded jitter retry only if change path unchanged; same-change contention is `claim-lost`
- AND keep all records/terminal events
#### Scenario: A holder resumes after a lost acknowledgment
- WHEN replaying private Git common-directory checkpoint and exact nonce/epoch
- THEN adopt uncertain push only if observed tip equals pending OID
- AND audit intervening change commits; `claim-lost` on foreign append/rewrite/missing held record
#### Scenario: A lease is observed or renewed
- WHEN validating record or renewing eligible state with unchanged custody
- THEN enforce schema/timestamp order/versioned TTLs: 2h working/publication, ≤24h blocked
- AND independent remote clock, 15min skew, explicit override if missing; Supervisor checks at least every 30min; failed renewals at risk until expiry
#### Scenario: A claim needs recovery
- WHEN claim expires in Now/after unpublished shipment, is revoked or ends in Now with push/open PR
- THEN require operator card bound to observed OID/successor/branch/PR evidence
- AND log/recover pushed state; reuse open PRs; rebuild local evidence
- AND auto-replace only expired Parked/Later/Next leases without in-flight work; log it

### Requirement: Roster-backed custody and publication
Wiki SHALL verify roster handles/brief owner on canonical default branch. Supervisor renews for holder; Drivers lack claim authority.
#### Scenario: Ownership or lane changes
- WHEN creating/moving/shipping brief or changing owner
- THEN roster-check new owners; bar direct Next/Now creation; moves/ship need live matching custody and existing local CAS
- AND no owner validation for Shipped/unowned Later; leaving Later needs operator-confirmed bootstrap
- AND `wiki-check`/pre-commit compare staged/working owners to `git show <shared-ref>:<path>`; need verified matching custody or bound operator card
#### Scenario: Dependencies and publication change
- WHEN checking claim admission/promotion/shipment or dependent dispatch
- THEN traverse transitive deps; require valid shipped brief on shared main, verified merges or verified explicit absence of declared PRs, shipped commit reachable on target default branch
- AND missing/duplicate/cyclic/unverifiable evidence stays pending; verified regression is `dependency-blocked`; allow renew/release
- AND `publication-pending` until verified publication; refuse claims for published work
#### Scenario: An authorized publication is imminent
- WHEN wiki/product push or PR merge imminent
- THEN online custody/deps recheck immediately; refuse lost/unverifiable custody

### Requirement: Claim observations and refusals
Expose `brief-claim` and canonical remote's single-branch mirror with explicit coverage/time. Online paths SHALL use a separate networked runner.
#### Scenario: Read commands inspect custody
- WHEN running reconcile/doctor/overlap-check/recap/wave-plan
- THEN default mirrors; refresh only on online opt-in; ledger/target publication evidence fresh for 15min
- AND distinguish fresh absence/incomplete evidence; report foreign path appends, flag stale recaps, exclude live foreign claims, report expired wave claims
#### Scenario: A command refuses
- WHEN ordered admission or CAS-loss readback refuses
- THEN return `already-published` 1 for verified pre-admission publication; else applicable code `claimed` 2, `foreign-claim` 3, `owner-mismatch` 4, `pending-unverifiable` 5, `dependency-blocked` 6, `ttl-invalid` 7, `cas-conflict` 8, `claim-lost` 9 or `needs-operator-card` 10
- AND keep briefs/commits/ledger

### Requirement: Ship a complete modular wiki runtime
Ship all internal modules in skill, npm and starter vault. Runtime scripts SHALL be <46,000 bytes each and wiki skill ≤35 files.
#### Scenario: Exercise a packaged runtime
- WHEN init from supported distribution and run wiki commands
- THEN include all extracted modules; keep flags/output/exit codes/path validation
#### Scenario: Preview an upgrade from the previous runtime inventory
- WHEN verified vault uses prior inventory
- THEN recognize prior inventory; preview new modules as managed additions
- AND reconcile unowned conflicts pre-write

### Requirement: Offline host discovery

The wiki and npm CLIs SHALL report versioned local inventory for tools, multiplexers, SSH agent presence, registered projects, standalone defaults, private-note compliance and verification. Discovery SHALL be read-only and offline, use bounded direct version commands, and expose only a sanitized host configuration summary.

#### Scenario: Inspect a local vault

- **WHEN** an operator requests `env-probe --json`
- **THEN** the CLI prints schema version 1 with null workspace and per-project worktree policy fields
- **AND** tracked or linked private notes yield no bindings
- **AND** reports version-verified Worktrunk and Herdr plugin presence, skipping WindowsApps aliases

### Requirement: Agent-guided private onboarding

The wiki package SHALL guide agents to base private-note proposals on observed capabilities, preserve binding frontmatter, obtain approval for the proposed body, and recheck ignore, Git index and path safety before writing.

#### Scenario: Review an onboarding proposal

- **WHEN** an agent proposes a change to the private note
- **THEN** the operator sees the proposed diff before any write
- **AND** missing capabilities and pending verification are visible

### Requirement: Configuration overview

The wiki CLI SHALL print a configuration summary after confirmed initialization and a detailed report on demand. The report SHALL cover vault provenance and hooks, project pointers, local environment and note compliance, optional workspaces, and offline verification.

#### Scenario: Finish initializing a vault

- **WHEN** initialization writes the approved vault files
- **THEN** it prints a concise Configuration Overview Report with the detailed report command

### Requirement: Optional workspace onboarding

The wiki runtime SHALL report bounded read-only Orca and Herdr observations and product worktree policy in the version 1 environment inventory. Workspace setup SHALL require operator opt-in and separate target confirmation.

#### Scenario: An optional runtime is unavailable

- **WHEN** an optional runtime is absent, offline or inaccessible
- **THEN** the probe still reports vault and project evidence without changing runtime state

#### Scenario: An operator chooses workspace setup

- **WHEN** the operator opts in after reviewing private bindings
- **THEN** guidance keeps the wiki on its primary checkout and previews each product's owner and hook before any target change

### Requirement: Private portfolio scheduling
Portfolio planning SHALL rank urgency, loop priority and dispatch staleness, prioritizing only marked recovery for broken main CI. Count Now briefs in the global cap and preserve same-repo overlap checks. Private rolling budgets warn or pause. Consecutive failures quarantine work until reset or pass.
#### Scenario: An affected project is isolated
- WHEN a ledger is invalid or a project is paused or quarantined
- THEN exclude affected work and plan healthy repositories read-only.

### Requirement: Offline portfolio observations
The wiki SHALL check pause, checkout, budgets and circuits before advising dispatch from eligible Next briefs. When idle it SHALL measure and deduplicate deterministic signals. Only an explicit bounded write MAY stage qualifying signals in Later. The digest SHALL render shipped identities, measured deltas, budgets, circuits and pending decisions without private text.

#### Scenario: An idle scheduler reads the heartbeat
- **WHEN** no eligible Next brief exists
- **THEN** the heartbeat reports a no-op, performs zero model calls and requires explicit online authority for network reads.

#### Scenario: An operator requests a digest
- **WHEN** daily or weekly observations are requested
- **THEN** the ledger renders to stdout and writes a dated vault log only with explicit write authority.
