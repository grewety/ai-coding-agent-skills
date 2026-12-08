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
Scaffolding SHALL manage lanes, derived views, voice, private settings and navigation. Keep user content and untracked local values.
#### Scenario: New project vault
- WHEN operator picks empty vault root and project
- THEN scaffold `index.md`, `hot.md`, `log.md`, `_meta/voice.md`, ignored `_meta/local.md`, `projects/<repo>/{PROJECT,TRAIN}.md`, project lanes, navigable `decisions/`/`runbooks/` and monthly logs
- AND tracked synthetic examples/navigation use plain Markdown; no private paths
#### Scenario: Existing or public vault
- WHEN vault has any expected files
- THEN keep unrelated content, report overwrite conflicts and verify ignored/untracked `_meta/local.md` before local writes
- AND keep personal paths, credentials and runtime pins out of tracked content/templates

### Requirement: Discover the linked wiki and repository
Both roots SHALL document portable `AGENTS.md` and verify reciprocal identity via ignored `_meta/local.md` before intake. Track only portable instructions/IDs.
#### Scenario: Start intake from either root
- WHEN authorized intake starts from wiki or opting-in repo
- THEN verify pointer against canonical counterpart root, project registration and reciprocity
- AND both roots resolve same notes, lane and brief flow; reuse matching briefs
#### Scenario: Untrusted or conflicting discovery
- WHEN pointer is missing, stale, tracked or conflicts with counterpart repo/project
- THEN preserve both roots; route no writes before verification
- AND never execute pointers or infer write authority

### Requirement: Keep release lanes and stable brief identity
Keep one-page briefs in `briefs/{now,next,later,parked}` and `briefs/shipped/YYYY-MM`. Each new brief SHALL retain one lowercase ULID name through moves, proposal, issue and shipment.
#### Scenario: Create and move a brief
- WHEN operator creates genuinely new brief with readable slug
- THEN use trusted OpenSpec namer once; create `briefs/<lane>/<change_id>.md` without overwriting
- AND set stable identity, lane, `status`, `stage`, null `github_issue`, `prs`, `next_action`, `worktree_head` and `updated`
- AND moves/retries preserve identity and placement/lane agreement
#### Scenario: Propose from a brief
- WHEN operator authorizes proposal for new pre-minted ID
- THEN verify filename/frontmatter/ULID and no active/archive conflict; pass exact name
- AND bind verified issue after readback; use null while pending; halt on identity/issue conflict

### Requirement: Distil verified closeout
Wiki SHALL close out on verified integration/receipt/archive, keep brief identity, stamp shipment on brief and promote only durable decisions. OpenSpec SHALL keep progress/specs/evidence.
#### Scenario: Verified release
- WHEN immutable delivery records verify exact change, shipped commit, receipt and archive
- THEN set `shipped`, ship date, commit and receipt SHA-256; move brief to `briefs/shipped/YYYY-MM/<change_id>.md`
- AND static dashboards derive updates; keep warranted durable decisions in `decisions/`
#### Scenario: Repeated or interrupted closeout
- WHEN replaying evidence or resuming interrupted closeout
- THEN reconcile verified placement/frontmatter without duplicate briefs, ship entries or activity logs
#### Scenario: Stale or conflicting closeout evidence
- WHEN receipt is absent, changed or conflicts with integrated/archive record
- THEN retain active brief/history; report discrepancy before claiming completion

### Requirement: Reviewable Change Brief template
Portable template SHALL use verifiable outcomes/bounds, standard frontmatter and stable identity.
#### Scenario: Author a brief for planning review
- WHEN operator uses bundled brief template
- THEN show fail-closed option, hard invariants vs adaptable legacy assumptions, and separate plan/execution acceptance
- AND link native tasks/evidence; use only necessary safety/authority mechanisms

### Requirement: Document vault tooling and hygiene
Guidance SHALL cover compatible vault CLI, read-only views/checks, identity-safe writes, static dashboards and tracked hygiene. Only native OpenSpec tasks track progress.
#### Scenario: Operate the vault from a terminal
- WHEN adopter uses `brief-new`/`brief-move`/`brief-ship`/`log-new`
- THEN identify authorized brief/log writes and identity/evidence needs
- AND document read-only `view`/`recap`/`reconcile`/`doctor`; require reconciliation before governance
#### Scenario: Verify tracked hygiene
- WHEN adopter runs documented `wiki-check` before publication or template acceptance
- THEN check filename/frontmatter, uniqueness, placement, ship evidence, links, Dataview shape and tracked hygiene

### Requirement: Route documentation by intent
Wiki/repo contributor templates SHALL route commit-coupled product docs and cross-project operations; use numbered Decision Cards for conflicts.
#### Scenario: Placement conflicts with the request or the intended outcome
- WHEN placement is ambiguous or conflicts with operator intent
- THEN explain trade-off and get placement decision before cross-scope edits

### Requirement: Package the vault lifecycle
Wiki SHALL ship portable runtime/hook and previewable init, project-add and upgrade.
#### Scenario: Initialize a vault
- WHEN operator inits selected clean vault
- THEN create README, contributor instructions, index, hot/log views, glossary, voice/private settings, wiki project, runbooks, scripts and hook; configure hooks and pass strict checks
- AND doctor reports Windows long-path config
#### Scenario: Register two projects
- WHEN operator adds two distinct project slugs with repo identities and absolute roots
- THEN create each index/train/lanes, register trains in hot, maintain private bindings, run doctor and reconcile
- AND preview target onboarding separately; no silent edits
#### Scenario: Preview, conflict or repeat
- WHEN lifecycle run uses `--dry-run`, hits existing file or repeats
- THEN preview writes; keep unrelated content; require explicit per-root confirmation to edit existing instructions, project or tracked files
- AND reject unsafe paths/identity conflicts; matching repeats are idempotent
#### Scenario: Upgrade an existing vault
- WHEN operator upgrades a vault
- THEN preview and refresh runtime/adapter runbooks; preserve projects, decisions, logs and private settings
#### Scenario: Optional tools unavailable
- WHEN bootstrap lacks GitHub CLI or optional reviewer CLI
- THEN finish safe offline scaffold. Doctor/reconcile flag unavailable optional steps; claim no remote verification

### Requirement: Preserve private bindings across platforms
Runtime SHALL support native absolute paths on Linux/macOS/Windows and keep local values untracked.
#### Scenario: Local paths and hygiene
- WHEN registering/checking project on supported platform
- THEN accept native absolute paths incl. drive/UNC; verify `_meta/local.md` ignored/untracked before writes; detect tracked home/profile/AppData paths
- AND reject ambiguous/unsafe/mismatched bindings; never track private values
#### Scenario: Transient rename failure
- WHEN vault mutation hits transient EPERM or EBUSY on rename
- THEN bound retries; report exhaustion without claiming completion

### Requirement: Distribute a matching starter vault
The build SHALL use the canonical skill scaffolder to make `delivery-wiki-starter.zip`.
#### Scenario: Build and compare starter
- WHEN distribution is built
- THEN advertise ZIP; clean extraction matches clean scaffold without private paths, credentials or profile state

### Requirement: Explain progressive onboarding
Starter/guide SHALL orient humans/agents to repo, shared wiki and private records in separately authorized stages.
#### Scenario: Navigate and choose a stage
- WHEN reader opens starter README or getting-started guide
- THEN include <250-word intro, architecture/delivery/routing diagrams, relative Markdown links and copyable prompts for single-repo setup, optional multi-project wiki and reviewer qualification
- AND prompts require preview/confirmation per root, distinguish intent-first routing and link deeper guidance
#### Scenario: Check navigation and authority
- WHEN strict wiki validation checks static starter docs
- THEN check relative Markdown and change-identity wikilinks; guide gives sole mutable task authority to OpenSpec tasks

### Requirement: Preserve checked scaffold content
All vault lifecycle writes SHALL keep concurrent user edits and verify repo identity. Migrations SHALL keep project customizations.
#### Scenario: Snapshot changes before mutation
- WHEN checked init snapshot or verified upgrade manifest/source hashes drift before locked write
- THEN stop with deterministic error; keep changed user content
- AND preserve edits after final check at write boundary
- AND fail closed without replacement if atomic conditional replace is unproved
#### Scenario: Distinct host-qualified identities
- WHEN repos share owner/name across distinct effective hosts
- THEN permit both identities
#### Scenario: Duplicate host-qualified identity
- WHEN repo matches existing effective host and owner/name
- THEN reject duplicate identity
#### Scenario: Invalid present repository host
- WHEN unused identity has null, empty or malformed `repository_host`
- THEN reject invalid values without defaulting
#### Scenario: Legacy host migration
- WHEN migrating hostless legacy binding to host-qualified private binding
- THEN keep customized PROJECT.md and TRAIN.md bytes

### Requirement: Detect overlapping work against verified identity
Overlap checks SHALL verify identity and all matching verified proposal evidence, including canonical spec paths. Online opt-in checks open PRs/head branches against scope.
#### Scenario: Project identity missing or inconsistent
- WHEN `PROJECT.md` is absent, conflicts with private binding or lacks repo field
- THEN reject; never assume vault-only project
#### Scenario: Multiple matching worktrees
- WHEN verified worktrees disagree on a change's proposal evidence
- THEN reject or require explicit authoritative worktree selection; inventory order grants no authority
#### Scenario: Spec scope and path scope overlap
- WHEN `scope_specs` matches another edit in canonical `openspec/specs/<capability>/`
- THEN report overlap
#### Scenario: Remote candidate conflicts
- WHEN online preflight finds open PR edits touching scoped files, directories, skills or capabilities
- THEN report conflict with PR, head branch and intersecting paths
- AND preserve Git and GitHub state
#### Scenario: Incomplete online overlap evidence
- WHEN online query is denied, incomplete or cannot verify PR head/changed paths
- THEN report unavailable evidence; withhold clean verdict
#### Scenario: An independent remote claim is compared
- WHEN online query finds own PR and independent PR renames on another claimed branch
- THEN exclude only verified own claims; compare both independent PR path versions to scope

### Requirement: Reconcile verified repository and checkout state
Reconciliation SHALL distinguish host-qualified queries, checkout availability and primary HEAD existence. Check all active briefs for local drift by default; exact change ID/public operator filters preserve primary checkout safety.
#### Scenario: Remote provider
- WHEN verified repo uses supported GitHub host
- THEN use its repo selector for issue/PR queries
#### Scenario: Unsupported remote provider
- WHEN verified repo uses unsupported provider
- THEN keep remote verification pending; no supported-provider query
#### Scenario: Unborn primary checkout
- WHEN verified primary is unborn and linked worktrees exist
- THEN enumerate linked worktrees; flag mismatched brief worktree_head
#### Scenario: Independent operators share active briefs
- WHEN exact change/public operator filter finds local work and teammate's worktree is remote-only
- THEN check selected worktrees for missing, orphaned or divergent custody using verified local identity
- AND show teammate's brief in view/recap/overlap; missing local worktree is no drift
#### Scenario: Local safety failure
- WHEN dirty primary, symlink/junction traversal or selected active change without matching worktree/HEAD
- THEN report drift even when scoped
#### Scenario: Relevant online references
- WHEN online reconcile sees declared active brief issues/PRs and unrelated open items
- THEN verify declared repo, reference state, PR branch and applicable HEAD
- AND flag unlinked open PRs on claimed branches; don't require global issue/PR equality

### Requirement: Report unsafe vault entries without losing findings
Vault inspection SHALL check project keys, flag tracked symlinks as structured unsafe paths and continue.
#### Scenario: Invalid project directory name
- WHEN project directory violates single-component grammar, incl. literal POSIX backslash
- THEN reject without treating as nested path
#### Scenario: Tracked symlink
- WHEN validation finds tracked symlink
- THEN flag unsafe path and continue

### Requirement: Keep hardening portable and verifiable
CLI hardening SHALL keep supported platform behavior and security baseline.
#### Scenario: Verify hardened package
- WHEN verifying changed package
- THEN require wiki scripts ≤55,000 bytes, focused deterministic regressions, Linux/macOS/Windows parity, zero changed-code OpenGrep findings and zero OpenGrep/skills-guard additions vs verified main
- AND affected package/bundle version refs and inventory assertions agree

### Requirement: Read-only wave recommendations
Deterministic `wave-plan` SHALL offer project, driver cap, JSON, prompt and help; check open Next briefs, deps, pairwise overlap and parallel companions; and recommend maximal safe disjoint waves within cap. Give stable priorities, explicit blockers and separate promotable wiki Later observations.
#### Scenario: Safe parallel wave
- WHEN eligible Next briefs have full metadata, met deps and pass pairwise overlap checks
- THEN recommend deterministic maximal wave within driver cap; identify separate wiki observations
#### Scenario: Unsafe or incomplete inputs
- WHEN a brief qualifies but no pair is safely disjoint or scope/dep metadata is incomplete
- THEN option 1 gives highest eligible sequential brief and exact overlap/missing field; no guesses
#### Scenario: No eligible brief
- WHEN Next is empty or fully blocked
- THEN recommend none and explain why
#### Scenario: Unmet dependency
- WHEN brief has unmet dep or depends on/is needed by another proposed Driver's brief
- THEN exclude concurrent launch; explain blocker
#### Scenario: Read-only operation
- WHEN any supported output/help mode runs, even on error
- THEN preserve briefs, issues and authoritative Git state; refresh private mirrors/caches only with explicit online opt-in

### Requirement: Priority-aware safe wave planning
Favor eligible loop improvements in maximal disjoint waves safe for deps/overlap. Planner SHALL give actionable coarse-path decoupling hints without authority.
#### Scenario: Improvement competes with feature
- WHEN eligible loop improvement conflicts with regular feature brief
- THEN favor improvement if safely disjoint; report collision and any decoupling hint

### Requirement: Structured wave handover
Planner SHALL emit compact structured handover with identities, evidence and advisory provisional hints. No dispatch or Git mutations.
#### Scenario: Handover requested
- WHEN caller requests handover
- THEN include recommendation and provisional hints; grant no authority, keep all gates

### Requirement: Evidence-based wave recap
Wiki runtime SHALL audit retained wave verification/friction for structured recaps and scoped improvements. Explicit flags gate recap/brief writes.
#### Scenario: Friction audit without write flags
- WHEN evidence retained shows receipt retries, CLI/schema errors, shell startup races, near-cap events or overlaps
- THEN report metrics and candidates with evidence links; no Git/wiki writes
#### Scenario: Governance and operational observations
- WHEN audit classifies governance concerns and operational friction
- THEN mark governance Later briefs human-required; pair advisory operational hints with Later candidates
#### Scenario: Missing friction log distinguishes unavailable from zero
- WHEN retained closed-wave verification cites missing/unreadable friction log
- THEN identify missing source; report retry count unavailable
#### Scenario: Complete friction log with zero retries
- WHEN closed wave has complete readable log with zero retries
- THEN report measured zero and cite source

### Requirement: Explicit scope and path hygiene
Valid explicit `scope_paths` SHALL define path scope. Conceptual code tokens are never unresolved paths. Distinguish generic Windows env examples from concrete private AppData paths.
#### Scenario: Explicit scope and generic example
- WHEN brief has valid explicit `scope_paths` and conceptual code tokens, or docs use generic Windows env variables
- THEN skip unresolved-scope or AppData flags for those tokens; still block unsafe explicit and concrete private paths

### Requirement: Minimal train invocation guidance
New train guidance SHALL link short Wave-Train invocation and retain manual resume/authority. Existing vault edits need authorized wiki operations.
#### Scenario: New project scaffold
- WHEN authorized wiki operation creates project train guidance
- THEN link short skill invocation without duplicating evolving rules
- AND plain Supervisor resume stays manual; guidance grants no authority
#### Scenario: Existing vault
- WHEN upgrading skill without vault write authority
- THEN preserve existing project train files

### Requirement: Record and inspect vault baseline provenance
Wiki lifecycle SHALL record portable secret-free baseline provenance and report verifiable baseline/drift offline.
#### Scenario: Initialize provenance
- WHEN clean vault init is confirmed
- THEN track skill version, deterministic baseline revision and init time with package-relative paths (e.g. `_meta/voice.md`); omit local absolute/host paths, usernames, hostnames and secrets
#### Scenario: Inspect and preview offline
- WHEN doctor/upgrade dry-run inspects vault offline
- THEN report recorded/installed baselines, verifiable changes and customizations; flag unknown/unavailable history without writes
#### Scenario: Legacy or invalid provenance
- WHEN provenance is absent, malformed, unverifiable or inconsistent with available baseline evidence
- THEN report uncertainty; guide manual reconciliation without claiming verification or silently overwriting
#### Scenario: Confirm an ordinary legacy upgrade
- WHEN operator confirms ordinary upgrade of manifest-only pre-provenance vault
- THEN neither establish nor change provenance metadata, even if runtime upgrades
#### Scenario: Establish a legacy baseline separately
- WHEN preview pins installed skill version and deterministic manifest/revision, checks runtime-only ownership/hashes and compares candidate paths to vault bytes
- THEN keep non-runtime starter docs (e.g. `README.md`, `_meta/voice.md`) unmanaged/user-owned even on byte match; accept explicit acknowledgment of differences as preserved customizations
- AND require separate candidate confirmation, resolved runtime/evidence conflicts and locked package/ownership/vault recheck before establishment
- AND on cancellation, drift, missing evidence or snapshot changes keep original metadata; reconcile and preview again
#### Scenario: Reconcile a customized legacy starter document
- WHEN legacy fixture has clean verified owned runtime and customized `README.md`; operator acknowledges customization and separately confirms preview
- THEN establish baseline and keep unmanaged doc bytes; cancellation or unresolved runtime drift keeps original metadata
#### Scenario: Deterministic baseline revision
- WHEN filesystem enumerates identical bytes in different orders
- THEN versioned canonical manifest of `a.txt` = `alpha` + LF and `z.txt` = `zeta` + LF yields `8cb41043e24a3c74a0ed7e06e2fdb6af954132fcf5a7770bf7205227f8faa3d5`
#### Scenario: Upgrade updates provenance
- WHEN confirmed upgrade with verified provenance passes preview/source recheck
- THEN record new verified baseline and upgrade time; on failure claim no migration success

### Requirement: Guide authorized bootstrap and migration
Wiki skill SHALL ship portable executable bootstrap/migration guidance; operations guide offers copyable prompts with explicit authority.
#### Scenario: Bootstrap multiple projects
- WHEN following bootstrap guidance
- THEN preview/confirm vault writes; cover registration, optional config, separate target previews/Operator approval and local/optional online checks
#### Scenario: Migrate a customized vault
- WHEN following upgrade guidance
- THEN inspect baseline/dry-run drift, guide manual merges/checks and keep customized files, briefs, decisions and private bindings
#### Scenario: Copy a prompt
- WHEN copying either prompt
- THEN display grants no writes; require separate vault/repo previews and Operator authorizations

### Requirement: Preserve customization in baseline-aware upgrades
Lifecycle SHALL refuse unsafe upgrades and preserve content from preview through write.
#### Scenario: Modified or unowned content
- WHEN upgrade encounters modified/unowned managed content or unsafe path
- THEN report conflict, refuse overwrite, preserve data and guide reconciliation
#### Scenario: Changes after preview
- WHEN verified baseline, source or target drifts after preview before write
- THEN fail closed without replacing changed content or advancing provenance

### Requirement: Verify hosted wiki bootstrap assets
Static/versioned distributions SHALL ship POSIX/PowerShell installers verifying canonical starter ZIP before extraction/execution.
#### Scenario: Install from Pages or a pinned release
- WHEN operator picks default source, valid `vX.Y.Z` pin or explicit base URL on supported platform
- THEN check Node 22+/Git; stage `delivery-wiki-starter.zip` and checksums outside target
- AND before private scratch extraction require exactly one matching SHA-256 entry; delegate vault actions to canonical runtime
#### Scenario: Reject invalid prerequisites or assets
- WHEN missing prerequisite/checksum entry, malformed/ambiguous entry, mismatched ZIP digest or unsafe entries
- THEN give actionable failure; no target writes or downloaded runtime execution
- AND never extract if entry is absent or digest mismatches
#### Scenario: Preview and authorize a fresh vault
- WHEN installer receives supported flags, env values or interactive settings
- THEN resolve target; show canonical init dry run and preview Git init, hooks and first-project actions
- AND require explicit confirmation/affirmative option tied to canonical init preview before writes
- AND preserve target on dry run, refusal or unavailable input without explicit affirmation
#### Scenario: Configure hooks and register a first project
- WHEN authorized bootstrap supplies project key, repo identity, checkout root and optional provider host
- THEN preview/delegate registration to canonical runtime; target onboarding needs separate authority
- AND set verified vault's local `core.hooksPath` only if enabled and compatible with existing value
- AND reject incomplete project tuple before writes; no-hooks preserves local hook config

### Requirement: Provide a canonical npm bootstrap entry point
Workflow SHALL ship self-contained Node 22+ ESM `@grewety/delivery-wiki` with `delivery-wiki` executable and exact canonical scaffold/runtime.
#### Scenario: Run the CLI from a packed tarball
- WHEN operator uses npm entry point on Linux/macOS/Windows
- THEN support `init`, `project-add`, `upgrade`, `doctor`, `reconcile`, `view`, `--version` and `--help`
- AND delegate to bundled runtime without Pages, shell installers or PowerShell; hosted routes need no npm
#### Scenario: Match the hosted and native scaffolds
- WHEN hosted installers and npm preview or initialize equivalent fresh vaults
- THEN use canonical preview, confirmation, exclusive creation, unsafe path/collision refusal and ignored `_meta/local.md`
- AND identical accepted inputs/clocks yield byte-identical fresh vaults and provenance via hosted/npm/standalone

### Requirement: Give each wiki onboarding topic a canonical owner
Repo SHALL document bootstrap routes; wiki skill keeps standalone portable workflow.
#### Scenario: Choose a bootstrap route and continue onboarding
- WHEN reader starts from repo README
- THEN offer shell/PowerShell/npm quick starts, download-and-inspect and `project-add`, `doctor`, `reconcile`
- AND getting-started owns staged onboarding; operations owns coordination/authority; wiki runbook owns flags, preview/confirmation, upgrades, baseline establishment and offline checks
- AND keep package-relative guidance, checked examples and companion pins with matching wiki skill/bundle versions
- AND distinguish local verification and live publication by evidence

### Requirement: Verify portable wiki checkout identity
Wiki SHALL equate canonical Windows aliases, distinguish access denial from repo mismatch and retain custody of both move endpoints through bounded transient rename retries.
#### Scenario: Equivalent registered paths
- WHEN Git/OS differ on Windows drive case, separators or equivalent 8.3/long paths
- THEN accept canonical equivalence; refuse symlink/junction traversal
- AND accept short/long equivalence from Git or private binding
- AND keep verifying Git checkout root and expected repo origin
#### Scenario: Equivalent registered path during project registration
- WHEN operator uses Windows 8.3 vault alias or re-registers via equivalent checkout alias
- THEN refuse self-binding; accept equivalent existing project binding
- AND idempotent registration keeps private binding bytes
#### Scenario: Denied access
- WHEN filesystem or Git inspection denies access to bound checkout
- THEN report access denial without claiming repo identity mismatch
#### Scenario: Transient or persistent rename failure
- WHEN untracked wiki move hits transient Windows EPERM, EBUSY or EACCES
- THEN bound retries; retain collision checks and atomic replacement
- AND report persistent failure; claim no completed move

### Requirement: Diagnose pre-dispatch readiness offline
Doctor SHALL flag missing Git author identity/deps and distinguish offline auth skip from online checks. Opt-in readiness lint flags unusable scope and unsequenced Next skill/capability overlaps.
#### Scenario: Fresh host
- WHEN effective Git author name/email unset or declared deps lack `node_modules`
- THEN flag missing identity or dependency installation before dispatch
#### Scenario: Conflicting next briefs
- WHEN doctor/wave-plan runs readiness lint and two dependency-independent Next briefs overlap on a skill/capability
- THEN identify pair and overlap in warning
- AND distinguish absent path from declared new file under existing parent
#### Scenario: Shared category file
- WHEN otherwise disjoint Next briefs share category file (e.g. `skills/<domain>/AGENTS.md`)
- THEN treat as file; no skill package overlap
#### Scenario: No online opt-in
- WHEN reconcile/doctor/overlap-check runs without explicit online opt-in
- THEN issue zero network calls
- AND doctor skips `gh`, reports skipped auth and suggests `--online`
#### Scenario: Offline baseline object is missing
- WHEN offline partial-clone doctor lacks tracked baseline blob
- THEN report unverifiable baseline without Git transport
#### Scenario: Requested GitHub authentication check
- WHEN doctor runs with `--online`
- THEN report `gh auth status` success or actionable failure/startup warning
#### Scenario: Online option discoverability
- WHEN operator requests doctor/reconcile help
- THEN show `--online` in subcommand usage

### Requirement: Distinguish machine paths from prose
Wiki hygiene SHALL flag machine-local absolute paths while allowing slash-separated prose with the same words.
#### Scenario: Prose and paths
- WHEN checked doc contains prose e.g. `client/home/settings` and absolute user/home/mount path
- THEN flag absolute path; allow prose

### Requirement: Coordinate parallel changes through Git
Guide SHALL cover change worktrees, clean primary and lane/companion rebases on verified Git evidence. Issues/PRs are observations; only OpenSpec tasks own progress.
#### Scenario: Concurrent wiki lane updates
- WHEN two operators move/ship disjoint briefs against shared remote
- THEN refresh/rebase before lane edits; expected Git HEAD detects stale updates
- AND halt on ambiguous conflicts before either reports success

### Requirement: Protected brief claim leases
Wiki SHALL store public-identity claim records/authors/committers on canonical wiki remote `refs/heads/claims` at `claims/<change_id>/<epoch>-<nonce>-<seq>.json`; highest `(epoch, seq)` wins.
#### Scenario: Verify protection
- WHEN preparing claim write or checking protection online
- THEN verify `protected: true`; via `gh api` require rulesets `target: branch`, `enforcement: active`, matching `conditions.ref_name.include/exclude`, effective `deletion`/`non_fast_forward`, no required checks/PRs, `bypass_actors: []`, `current_user_can_bypass: never`
- AND return `pending-unverifiable` for non-GitHub remotes or incomplete evidence
#### Scenario: An append competes for the ledger tip
- WHEN acquire/renew/steal/revoke/release/GC loses remote append CAS
- THEN retry with bounded jitter only if change path is unchanged; same-change contention is `claim-lost`
- AND keep every record, including terminal events
#### Scenario: A holder resumes after a lost acknowledgment
- WHEN holder replays private Git common-directory checkpoint and exact nonce/epoch
- THEN adopt uncertain push only when observed tip equals pending OID
- AND audit intervening change commits; foreign append, rewrite or missing held record yields `claim-lost`
#### Scenario: A lease is observed or renewed
- WHEN validating record or renewing renewable state against unchanged custody
- THEN enforce schema, timestamp order and versioned TTLs: 2h working/publication, ≤24h blocked
- AND use independent remote clock with 15min skew; missing clock needs explicit override
- AND Supervisor checks at least every 30min; failed renewal is at risk until expiry
#### Scenario: A claim needs recovery
- WHEN claim expires in Now/after unpublished shipment, is revoked or ends in Now with push/open PR
- THEN require operator card tied to observed OID, successor, branch and PR evidence
- AND log/recover from pushed state, reuse open PRs and rebuild local evidence
- AND log automatic replacement only of expired Parked/Later/Next leases with no work in flight

### Requirement: Roster-backed custody and publication
Wiki SHALL verify roster handles/brief owner on canonical default branch. Supervisor renews for holder; Drivers lack claim authority.
#### Scenario: Ownership or lane changes
- WHEN creating/moving/shipping a brief or changing its owner
- THEN roster-check new owners, bar direct Next/Now creation and gate moves/ship on live matching custody and existing local CAS
- AND exempt Shipped/unowned Later from owner validation; require operator-confirmed bootstrap to leave Later
- AND `wiki-check`/pre-commit compare staged/working owners to `git show <shared-ref>:<path>`; require verified matching custody or bound operator card
#### Scenario: Dependencies and publication change
- WHEN checking claim admission, promotion, shipment or dependent dispatch
- THEN traverse transitive deps; require valid shipped brief on shared main, verified merges or verified explicit absence of declared PRs, and shipped commit reachable on target default branch
- AND missing/duplicate/cyclic/unverifiable evidence stays pending; verified regression is `dependency-blocked`; allow renew/release
- AND stay `publication-pending` until verified publication; refuse claims for published work
#### Scenario: An authorized publication is imminent
- WHEN wiki/product push or PR merge is imminent
- THEN recheck custody/deps online immediately; refuse lost or unverifiable custody

### Requirement: Claim observations and refusals
Expose `brief-claim` and canonical remote's single-branch mirror with explicit coverage/time. Online paths SHALL use a separate networked runner.
#### Scenario: Read commands inspect custody
- WHEN reconcile/doctor/overlap-check/recap/wave-plan runs
- THEN default to mirrors; refresh only on online opt-in; ledger/target publication evidence is fresh for 15min
- AND distinguish fresh absence/incomplete evidence, report foreign path appends, mark stale recaps, exclude live foreign claims and report expired wave claims
#### Scenario: A command refuses
- WHEN ordered admission or CAS-loss readback refuses
- THEN return `already-published` 1 for publication verified before admission; else applicable code `claimed` 2, `foreign-claim` 3, `owner-mismatch` 4, `pending-unverifiable` 5, `dependency-blocked` 6, `ttl-invalid` 7, `cas-conflict` 8, `claim-lost` 9 or `needs-operator-card` 10
- AND keep briefs, commits and ledger unchanged

### Requirement: Ship a complete modular wiki runtime
Ship all internal modules in skill, npm and starter vault. Runtime scripts SHALL be <46,000 bytes each and wiki skill ≤35 files.
#### Scenario: Exercise a packaged runtime
- WHEN user initializes vault from supported wiki distribution and runs wiki commands
- THEN include all extracted modules; preserve existing flags, output, exit codes and path validation
#### Scenario: Preview an upgrade from the previous runtime inventory
- WHEN verified vault uses prior runtime inventory
- THEN recognize inventory and preview new modules as managed additions
- AND reconcile unowned conflicts before writes
