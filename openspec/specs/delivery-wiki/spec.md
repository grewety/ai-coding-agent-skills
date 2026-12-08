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
Scaffolding SHALL manage lanes, derived views, voice guidance, private settings and navigation, keeping user content and untracked local values.
#### Scenario: New project vault
- WHEN operator selects an empty vault root and project
- THEN scaffold `index.md`, `hot.md`, `log.md`, `_meta/voice.md`, ignored `_meta/local.md`, `projects/<repo>/{PROJECT,TRAIN}.md`, project lanes, navigable `decisions/`, `runbooks/` and monthly logs
- AND tracked synthetic examples/navigation remain plain Markdown with no private paths
#### Scenario: Existing or public vault
- WHEN selected vault contains some or all expected files
- THEN keep unrelated content, report overwrite conflicts and verify ignored, untracked `_meta/local.md` before local writes
- AND exclude personal paths, credentials and runtime pins from tracked content/templates

### Requirement: Discover the linked wiki and repository
Both roots SHALL document portable `AGENTS.md`, read their ignored `_meta/local.md` pointers and verify reciprocal identity before intake. Track only portable instructions/IDs.
#### Scenario: Start intake from either root
- WHEN operator starts authorized requirement intake from the wiki or an opting-in target repo
- THEN verify pointer against canonical counterpart root, project registration and reciprocal mapping
- AND resolve identical notes, lane and brief workflow from either root; reuse matching briefs
#### Scenario: Untrusted or conflicting discovery
- WHEN local pointer is missing, stale, tracked, or conflicts with counterpart repo/project identity
- THEN preserve both roots; route no writes until verified
- AND never execute pointers or infer write authority

### Requirement: Keep release lanes and stable brief identity
Maintain one-page briefs in `briefs/{now,next,later,parked}` and `briefs/shipped/YYYY-MM`. Each new brief SHALL keep one lowercase ULID name through moves, proposal, issue and shipment.
#### Scenario: Create and move a brief
- WHEN operator creates a genuinely new brief with a readable slug
- THEN name once with trusted OpenSpec namer; create `briefs/<lane>/<change_id>.md` without overwrites
- AND set stable identity, lane, `status`, `stage`, `github_issue` (initially null), `prs`, `next_action`, `worktree_head` and `updated`
- AND moves/retries preserve identity and placement/lane agreement
#### Scenario: Propose from a brief
- WHEN operator authorizes a proposal for the new pre-minted identity
- THEN verify filename, frontmatter identity, ULID and no active/archive conflict; pass exact name to proposal
- AND bind verified proposal issue after readback; keep pending issues null and stop on identity or issue conflicts

### Requirement: Distil verified closeout
Wiki skill SHALL derive closeout from verified integration, receipt and archive; preserve brief identity, record shipment on brief and promote only durable decisions. OpenSpec SHALL retain progress, specs and evidence.
#### Scenario: Verified release
- WHEN immutable delivery records confirm exact change, shipped commit, receipt and archive
- THEN set `shipped`, shipping date, shipped commit and receipt SHA-256; move the brief to `briefs/shipped/YYYY-MM/<change_id>.md`
- AND static dashboards derive updates; retain warranted durable decisions in `decisions/`
#### Scenario: Repeated or interrupted closeout
- WHEN same evidence is applied again or an earlier update stopped partway
- THEN reconcile verified placement/frontmatter without duplicate briefs, shipping entries or activity logs
#### Scenario: Stale or conflicting closeout evidence
- WHEN receipt is absent, changed, or inconsistent with the integrated and archived record
- THEN keep active brief/history and report discrepancy before claiming completion

### Requirement: Reviewable Change Brief template
Portable template SHALL cover verifiable outcomes/bounds with standard frontmatter and stable identity.
#### Scenario: Author a brief for planning review
- WHEN operator starts a brief from the bundled template
- THEN show fail-closed alternative, hard invariants vs adaptable legacy assumptions, and separate plan/execution acceptance
- AND use only necessary safety/authority mechanisms; link native tasks and evidence

### Requirement: Document vault tooling and hygiene
Guidance SHALL cover compatible vault CLI, read-only views/validation, identity-safe writes, static dashboards and tracked hygiene. Native OpenSpec tasks alone own mutable progress.
#### Scenario: Operate the vault from a terminal
- WHEN adopter uses `brief-new`, `brief-move`, `brief-ship` or `log-new`
- THEN identify authorized brief/log writes and their identity/evidence needs
- AND describe read-only `view`, `recap`, `reconcile` and `doctor`; require reconciliation before governance
#### Scenario: Verify tracked hygiene
- WHEN adopter runs the documented `wiki-check` before publishing a vault or accepting a template change
- THEN check filename/frontmatter, uniqueness, placement, shipping evidence, links, Dataview shape and tracked hygiene

### Requirement: Route documentation by intent
Wiki and repo contributor templates SHALL route commit-coupled product docs and cross-project operations, surfacing conflicts via numbered Decision Card.
#### Scenario: Placement conflicts with the request or the intended outcome
- WHEN placement is ambiguous or default conflicts with operator intent
- THEN explain trade-off and get placement decision before cross-scope edits

### Requirement: Package the vault lifecycle
Wiki SHALL ship portable runtime and hook with previewable init, project-add and upgrade.
#### Scenario: Initialize a vault
- WHEN operator initializes a clean selected vault
- THEN create README, contributor instructions, index, hot/log views, glossary, voice/private settings, wiki project, runbooks, scripts and hook; configure hooks and pass strict validation
- AND report Windows long-path config in doctor
#### Scenario: Register two projects
- WHEN operator adds two distinct project slugs with repo identities and absolute repo roots
- THEN create each index, train and lanes, register trains in hot, maintain private bindings, run doctor and reconcile
- AND preview target onboarding separately; never modify silently
#### Scenario: Preview, conflict or repeat
- WHEN any lifecycle operation runs with `--dry-run`, encounters an existing file or is repeated
- THEN preview all writes, keep unrelated content and require explicit per-root confirmation to edit existing instructions, project or tracked files
- AND reject unsafe paths/identity conflicts; matching repeats are idempotent
#### Scenario: Upgrade an existing vault
- WHEN operator upgrades a vault
- THEN preview and refresh runtime and adapter runbooks; preserve projects, decisions, logs and private settings
#### Scenario: Optional tools unavailable
- WHEN GitHub CLI or an optional reviewer CLI is missing during bootstrap
- THEN finish safe offline scaffolding; doctor and reconcile report unavailable optional steps without claiming remote verification

### Requirement: Preserve private bindings across platforms
Runtime SHALL support native absolute paths on Linux/macOS/Windows and keep machine-local values untracked.
#### Scenario: Local paths and hygiene
- WHEN registering or checking a project on a supported platform
- THEN accept native absolute paths including drive/UNC; verify ignored, untracked `_meta/local.md` before writes; detect tracked home/profile/AppData paths
- AND reject ambiguous, unsafe or mismatched bindings without leaking private values to tracked files
#### Scenario: Transient rename failure
- WHEN vault mutation encounters transient EPERM or EBUSY rename failures
- THEN retry within finite bound; report exhaustion without claiming completion

### Requirement: Distribute a matching starter vault
The build SHALL generate `delivery-wiki-starter.zip` using the canonical skill scaffolder.
#### Scenario: Build and compare starter
- WHEN distribution is built
- THEN advertise ZIP; clean extraction matches clean scaffold without private paths, credentials or profile state

### Requirement: Explain progressive onboarding
Starter and guide SHALL orient humans/agents to product repo, shared wiki and private records with separately authorized stages.
#### Scenario: Navigate and choose a stage
- WHEN reader opens the starter README or getting-started guide
- THEN use <250 intro words, architecture/delivery/routing diagrams, relative Markdown links and copyable prompts for single-repo setup, optional multi-project wiki and reviewer qualification
- AND prompts require preview/confirmation per root, distinguish intent-first routing and link deeper guidance
#### Scenario: Check navigation and authority
- WHEN strict wiki validation checks static starter docs
- THEN validate relative Markdown and change-identity wikilinks; guide keeps OpenSpec tasks as sole mutable task authority

### Requirement: Preserve checked scaffold content
All vault lifecycle mutations SHALL preserve concurrent user edits and verify repo identity. Migrations SHALL preserve project customizations.
#### Scenario: Snapshot changes before mutation
- WHEN checked init snapshot or verified upgrade manifest/source hashes change before locked write
- THEN stop with a deterministic error without overwriting the changed user content
- AND preserve later edits; fail closed if atomic conditional replace is unproved
#### Scenario: Distinct host-qualified identities
- WHEN registering repos with same owner/name on different effective hosts
- THEN permit both distinct identities
#### Scenario: Duplicate host-qualified identity
- WHEN repo matches an existing effective host and owner/name
- THEN reject the duplicate identity
#### Scenario: Invalid present repository host
- WHEN unused identity has null, empty or malformed `repository_host`
- THEN reject each invalid value without defaulting it
#### Scenario: Legacy host migration
- WHEN hostless legacy binding is migrated to a host-qualified private binding
- THEN preserve customized PROJECT.md and TRAIN.md bytes

### Requirement: Detect overlapping work against verified identity
Overlap checks SHALL verify identity and all matching verified proposal evidence, including canonical spec paths. Online opt-in checks open PRs/head branches against scope.
#### Scenario: Project identity missing or inconsistent
- WHEN `PROJECT.md` is missing, conflicts with private binding or loses repo field
- THEN reject the check without treating the project as vault-only
#### Scenario: Multiple matching worktrees
- WHEN verified worktrees disagree on one change's proposal evidence
- THEN reject or require explicit authoritative worktree selection; never trust inventory order
#### Scenario: Spec scope and path scope overlap
- WHEN brief `scope_specs` matches another edit under canonical `openspec/specs/<capability>/`
- THEN report the overlap
#### Scenario: Remote candidate conflicts
- WHEN online preflight finds open PR edits intersecting scoped files, directories, skills or capabilities
- THEN report the PR, head branch and intersecting paths as a conflict
- AND leave Git and GitHub state untouched
#### Scenario: Incomplete online overlap evidence
- WHEN online query is denied, incomplete or cannot verify PR head/changed paths
- THEN report unavailable evidence; issue no clean overlap verdict
#### Scenario: An independent remote claim is compared
- WHEN online query finds own PR and independent PR with renames on another claimed branch
- THEN exclude only positively identified own claims; compare both old and new independent PR paths with candidate scope

### Requirement: Reconcile verified repository and checkout state
Reconciliation SHALL distinguish host-qualified queries, checkout availability and primary HEAD existence. By default verify local drift for all active briefs. Exact change ID/public operator filters preserve primary checkout safety.
#### Scenario: Remote provider
- WHEN verified repo uses a supported GitHub host
- THEN use that host's repo selector for issue/PR queries
#### Scenario: Unsupported remote provider
- WHEN verified repo uses an unsupported provider
- THEN leave remote verification pending; issue no supported-provider query
#### Scenario: Unborn primary checkout
- WHEN verified primary checkout is unborn and linked worktrees exist
- THEN enumerate linked worktrees; flag mismatched brief worktree_head values
#### Scenario: Independent operators share active briefs
- WHEN exact change/public operator filter finds local work and teammate's worktree is remote-only
- THEN check selected worktrees for missing, orphaned or divergent custody using verified local identity
- AND show teammate's brief in view, recap and overlap; missing local worktree is no drift
#### Scenario: Local safety failure
- WHEN primary is dirty, relevant path traverses symlink/junction or selected active change lacks matching worktree/HEAD
- THEN report drift even in scoped mode
#### Scenario: Relevant online references
- WHEN online reconcile sees declared active brief issues/PRs plus unrelated open items
- THEN verify declared repo, reference state, PR branch and applicable HEAD
- AND flag unlinked open PRs on claimed branches without requiring global issue/PR equality

### Requirement: Report unsafe vault entries without losing findings
Vault inspection SHALL validate project keys, flag tracked symlinks as structured unsafe paths and continue checking.
#### Scenario: Invalid project directory name
- WHEN project directory fails single-component grammar, including literal POSIX backslash
- THEN reject without interpreting as a nested path
#### Scenario: Tracked symlink
- WHEN vault validation finds tracked symlink
- THEN flag unsafe path and continue checks

### Requirement: Keep hardening portable and verifiable
CLI hardening SHALL preserve supported platform behavior and security baseline.
#### Scenario: Verify hardened package
- WHEN verifying the changed package
- THEN require wiki scripts ≤55,000 bytes, focused deterministic regressions for these cases, Linux/macOS/Windows parity, zero changed-code OpenGrep findings and zero added OpenGrep or skills-guard findings against verified main
- AND affected package/bundle version refs and inventory assertions agree

### Requirement: Read-only wave recommendations
Deterministic `wave-plan` SHALL offer project, driver cap, JSON, prompt and help. Check open Next briefs, deps, pairwise overlap and parallel companions. Recommend maximal safe disjoint waves within cap, stable priorities and explicit blockers. Report promotable wiki Later separately. Preserve briefs, issues and authoritative Git state.
#### Scenario: Safe parallel wave
- WHEN eligible Next briefs have full metadata, met dependencies and pairwise overlap-check passes
- THEN recommend a deterministic maximal wave within the driver cap; identify separate wiki observations
#### Scenario: Unsafe or incomplete inputs
- WHEN any brief is eligible but no pair is safely disjoint or scope/dependency metadata is incomplete
- THEN option 1 gives highest eligible sequential brief and exact overlap/missing field without guesses
#### Scenario: No eligible brief
- WHEN Next is empty or fully blocked
- THEN recommend no briefs and explain why
#### Scenario: Unmet dependency
- WHEN brief has an unmet dependency or a dependency relationship with another proposed Driver
- THEN exclude concurrent launch and explain the blocker
#### Scenario: Read-only operation
- WHEN any supported output/help mode runs, even on error
- THEN leave briefs, issues and authoritative Git state unchanged. Private mirrors and caches may refresh only with explicit online opt-in

### Requirement: Priority-aware safe wave planning
Prioritize eligible loop improvements in maximal disjoint, dependency/overlap-safe waves. Planner SHALL report actionable coarse-path decoupling hints without authority.
#### Scenario: Improvement competes with feature
- WHEN eligible loop-improvement brief conflicts with a regular feature brief
- THEN favor the improvement if safely disjoint; report the collision and any decoupling hint

### Requirement: Structured wave handover
Planner SHALL emit compact structured handover with identities, evidence and advisory provisional hints. No dispatch or Git mutations.
#### Scenario: Handover requested
- WHEN caller requests handover emission
- THEN include recommendation and provisional hints; grant no authority and keep all gates

### Requirement: Evidence-based wave recap
Wiki runtime SHALL audit retained wave verification/friction into structured recaps and scoped improvements. Recap/brief writes require explicit flags.
#### Scenario: Friction audit without write flags
- WHEN retained evidence includes receipt retries, CLI/schema errors, shell startup races, near-cap events or overlaps
- THEN report metrics and candidates linked to evidence without Git or wiki writes
#### Scenario: Governance and operational observations
- WHEN audit classifies governance concerns and operational friction
- THEN mark governance Later briefs human-required; pair advisory operational hints with Later candidates
#### Scenario: Missing friction log distinguishes unavailable from zero
- WHEN retained closed-wave verification references a missing/unreadable friction log
- THEN identify missing source and report retry count unavailable
#### Scenario: Complete friction log with zero retries
- WHEN closed wave has full readable friction log with zero retries
- THEN report measured zero and cite evidence source

### Requirement: Explicit scope and path hygiene
Valid explicit `scope_paths` SHALL define path scope; conceptual code tokens are not unresolved paths. Distinguish generic Windows env examples from concrete private AppData paths.
#### Scenario: Explicit scope and generic example
- WHEN brief has valid explicit `scope_paths` plus conceptual code tokens, or docs use a generic Windows env variable
- THEN skip unresolved-scope or AppData flags for those tokens; still block unsafe explicit and concrete private paths

### Requirement: Minimal train invocation guidance
New train guidance SHALL link short Wave-Train invocation, retain manual resume and existing authority. Change existing vault files only via authorized wiki operations.
#### Scenario: New project scaffold
- WHEN authorized wiki operation creates project train guidance
- THEN guidance identifies the short skill invocation without duplicating its evolving train rules
- AND plain Supervisor resume remains manual and the guidance itself grants no authority
#### Scenario: Existing vault
- WHEN skill package is updated without an authorized vault write
- THEN existing project train files remain unchanged

### Requirement: Record and inspect vault baseline provenance
Wiki lifecycle SHALL record portable, secret-free baseline provenance and report verifiable offline baseline/drift.
#### Scenario: Initialize provenance
- WHEN clean vault is initialized with confirmation
- THEN track skill version, deterministic package baseline revision and init time with package-relative paths (e.g. `_meta/voice.md`); exclude local absolute or host paths, usernames, hostnames and secrets
#### Scenario: Inspect and preview offline
- WHEN doctor or upgrade dry-run inspects a vault without network access
- THEN report recorded/installed baselines, verifiable changes and customizations; mark unknown/unavailable history without mutation
#### Scenario: Legacy or invalid provenance
- WHEN provenance is missing, malformed, unverifiable or inconsistent with available baseline evidence
- THEN report uncertainty and guide manual reconciliation without claiming verification or silently overwriting
#### Scenario: Confirm an ordinary legacy upgrade
- WHEN operator confirms an ordinary upgrade of a manifest-only pre-provenance vault
- THEN operation does not establish or change provenance metadata, even if the runtime upgrade succeeds
#### Scenario: Establish a legacy baseline separately
- WHEN establishment preview pins installed skill version and deterministic manifest/revision, checks runtime-only ownership/hashes and compares candidate paths to vault bytes
- THEN leave non-runtime starter docs (e.g. `README.md`, `_meta/voice.md`) unmanaged/user-owned even on byte match; allow explicit acknowledgment of differences as preserved customizations
- AND require separate candidate confirmation, resolved runtime/evidence conflicts and locked package/ownership/vault recheck before establishment
- AND cancellation, drift, missing evidence or changed snapshots preserve original metadata; reconcile and preview again
#### Scenario: Reconcile a customized legacy starter document
- WHEN legacy fixture has clean verified owned runtime and customized `README.md`; operator acknowledges customization and separately confirms the preview
- THEN establish the baseline, preserving unmanaged document bytes; cancellation or unresolved runtime drift preserves original metadata
#### Scenario: Deterministic baseline revision
- WHEN identical bytes are enumerated in different filesystem orders
- THEN versioned canonical manifest with `a.txt` = `alpha` + LF and `z.txt` = `zeta` + LF yields `8cb41043e24a3c74a0ed7e06e2fdb6af954132fcf5a7770bf7205227f8faa3d5`
#### Scenario: Upgrade updates provenance
- WHEN confirmed upgrade with verified provenance passes preview and source revalidation
- THEN metadata records the new verified baseline and upgrade time; on failure it does not claim successful migration

### Requirement: Guide authorized bootstrap and migration
Wiki skill SHALL ship portable executable bootstrap/migration guidance; operations guide supplies copyable prompts with explicit authority.
#### Scenario: Bootstrap multiple projects
- WHEN following bootstrap guidance
- THEN preview and separately confirm vault writes, cover registration/optional config, preview each target repo for separate Operator authorization and explain local/optional online checks
#### Scenario: Migrate a customized vault
- WHEN following upgrade guidance
- THEN inspect baseline and dry-run drift, guide manual merges and verification, and preserve customized files, briefs, decisions and private bindings
#### Scenario: Copy a prompt
- WHEN copying either prompt
- THEN say display grants no writes; vault and repo require separate previews and Operator authorizations

### Requirement: Preserve customization in baseline-aware upgrades
The lifecycle SHALL refuse unsafe upgrades and preserve existing content across preview and mutation.
#### Scenario: Modified or unowned content
- WHEN upgrade encounters modified or unowned managed content or an unsafe path
- THEN report conflict, refuse overwrite, preserve vault data and guide reconciliation
#### Scenario: Changes after preview
- WHEN verified baseline, source or target changes between preview and a write
- THEN fail closed without replacing changed content or advancing provenance

### Requirement: Verify hosted wiki bootstrap assets
Static and versioned distributions SHALL ship POSIX shell and PowerShell installers verifying canonical starter ZIP before extraction/execution.
#### Scenario: Install from Pages or a pinned release
- WHEN operator selects default source, valid `vX.Y.Z` pin or explicit base URL on supported platform
- THEN check Node 22+/Git and stage selected `delivery-wiki-starter.zip` and checksums outside target
- AND require exactly one matching SHA-256 entry before private scratch extraction; delegate vault operations to canonical runtime
#### Scenario: Reject invalid prerequisites or assets
- WHEN prerequisite/checksum entry is missing, entry is malformed/ambiguous, ZIP digest differs or entries are unsafe
- THEN fail with actionable diagnostic, no target writes or downloaded runtime execution
- AND missing entry or mismatched digest prevents extraction entirely
#### Scenario: Preview and authorize a fresh vault
- WHEN either installer receives supported flags, environment values or interactive settings
- THEN resolve the target, show canonical init dry run and preview Git init, hooks and first-project actions
- AND require explicit confirmation/affirmative option bound to canonical init preview before writes
- AND dry run, refusal or unavailable input without explicit affirmation leaves target intact
#### Scenario: Configure hooks and register a first project
- WHEN authorized bootstrap includes the project key, repo identity and checkout root, with an optional provider host
- THEN preview and delegate vault registration to canonical runtime; target onboarding needs separate authority
- AND set verified vault's local `core.hooksPath` only if enabled and compatible with existing setting
- AND reject incomplete project tuple before writes; no-hooks option preserves local hook config

### Requirement: Provide a canonical npm bootstrap entry point
The workflow SHALL ship self-contained Node 22+ ESM `@grewety/delivery-wiki` with `delivery-wiki` executable and exact canonical scaffold/runtime.
#### Scenario: Run the CLI from a packed tarball
- WHEN operator uses the npm entry point on Linux, macOS or Windows
- THEN package supports `init`, `project-add`, `upgrade`, `doctor`, `reconcile`, `view`, `--version` and `--help`
- AND delegate to bundled runtime without Pages, shell installers or PowerShell; hosted routes stay npm-independent
#### Scenario: Match the hosted and native scaffolds
- WHEN previewing or initializing equivalent fresh vaults through hosted installers and npm
- THEN use canonical preview, confirmation, exclusive creation, unsafe path/collision refusal and ignored `_meta/local.md`
- AND same accepted inputs/clocks yield byte-identical fresh vaults and provenance on hosted/npm/standalone routes

### Requirement: Give each wiki onboarding topic a canonical owner
The repo SHALL document the bootstrap routes and maintain a standalone portable workflow inside the wiki skill package.
#### Scenario: Choose a bootstrap route and continue onboarding
- WHEN reader starts from the repo README
- THEN offer shell, PowerShell and npm quick starts, download-and-inspect and `project-add`, `doctor`, `reconcile`
- AND getting-started owns staged onboarding; operations owns coordination/authority; packaged wiki runbook owns flags, preview/confirmation, upgrades, baseline establishment and offline verification
- AND preserve package-relative guidance, checked examples and companion pins with synced wiki skill and delivery-operations versions
- AND docs label local verification and live publication by available evidence

### Requirement: Verify portable wiki checkout identity
Wiki SHALL equate canonical Windows path aliases, distinguish access denial from repo mismatch and keep both move endpoints in custody during bounded transient rename retries.
#### Scenario: Equivalent registered paths
- WHEN Git and OS disagree on Windows drive case, separators or equivalent 8.3/long paths
- THEN accept canonical equivalence and refuse symlink/junction traversal
- AND accept short/long equivalence whether Git or private binding supplies the alias
- AND continue verifying the Git checkout root and expected repo origin
#### Scenario: Equivalent registered path during project registration
- WHEN operator uses a Windows 8.3 vault alias or re-registers a project via equivalent checkout alias
- THEN reject self-binding and accept equivalent existing project binding
- AND idempotent registration preserves private binding bytes
#### Scenario: Denied access
- WHEN filesystem or Git inspection returns an access denial for a bound checkout
- THEN report access denial without claiming repo identity mismatch
#### Scenario: Transient or persistent rename failure
- WHEN untracked wiki file move encounters transient Windows EPERM, EBUSY or EACCES
- THEN bound retries and keep collision checks and atomic replacement
- AND report persistent failure; claim no completed move

### Requirement: Diagnose pre-dispatch readiness offline
Doctor SHALL flag missing Git author identity/uninstalled deps and distinguish offline auth skip from online checks. Opt-in readiness lint flags unusable scope and unsequenced Next skill/capability overlaps.
#### Scenario: Fresh host
- WHEN effective Git author name/email is unset or declared deps lack `node_modules`
- THEN report the missing identity or dependency installation as applicable before dispatch
#### Scenario: Conflicting next briefs
- WHEN doctor or wave-plan enables readiness lint and two dependency-independent Next briefs overlap on a skill/capability
- THEN warn about the specific pair and overlap
- AND distinguish a missing path from a declared new file under an existing parent directory
#### Scenario: Shared category file
- WHEN otherwise disjoint Next briefs share a category file such as `skills/<domain>/AGENTS.md`
- THEN treat it as a file, with no skill package overlap
#### Scenario: No online opt-in
- WHEN reconcile, doctor or overlap-check runs without explicit online opt-in
- THEN issue zero network calls
- AND doctor skips `gh`, reports skipped auth and suggests `--online`
#### Scenario: Offline baseline object is missing
- WHEN offline partial-clone doctor lacks a tracked baseline blob
- THEN report unverifiable baseline without invoking a Git transport
#### Scenario: Requested GitHub authentication check
- WHEN doctor runs with `--online`
- THEN report `gh auth status` success or actionable failure/startup warning
#### Scenario: Online option discoverability
- WHEN operator requests subcommand help for doctor or reconcile
- THEN show `--online` in that subcommand's usage

### Requirement: Distinguish machine paths from prose
Wiki hygiene SHALL flag machine-local absolute paths and allow slash-separated prose using the same words.
#### Scenario: Prose and paths
- WHEN checked document contains prose e.g. `client/home/settings` and an absolute user, home or mount path
- THEN report the absolute path and allow the prose

### Requirement: Coordinate parallel changes through Git
Guide SHALL cover change worktrees, clean primary checkout and lane/companion rebases on verified Git evidence. Issues/PRs are observations. Only OpenSpec tasks own progress.
#### Scenario: Concurrent wiki lane updates
- WHEN two operators move or ship disjoint briefs against a shared remote
- THEN refresh and rebase before lane edits; expected Git HEAD detects stale updates
- AND stop on ambiguous conflicts before either operator reports success

### Requirement: Protected brief claim leases
Wiki SHALL store public-identity claim records/authors/committers on canonical wiki remote `refs/heads/claims` at `claims/<change_id>/<epoch>-<nonce>-<seq>.json`; highest `(epoch, seq)` wins.
#### Scenario: Verify protection
- WHEN preparing a claim write or checking protection online
- THEN verify `protected: true`; via `gh api` require rulesets `target: branch`, `enforcement: active`, matching `conditions.ref_name.include/exclude`, effective `deletion`/`non_fast_forward`, no required checks/PRs, `bypass_actors: []`, `current_user_can_bypass: never`
- AND return `pending-unverifiable` for non-GitHub remotes or incomplete evidence
#### Scenario: An append competes for the ledger tip
- WHEN acquire, renew, steal, revoke, release or GC loses remote append CAS
- THEN bounded jittered retry only if change path is unchanged; same-change contention yields `claim-lost`
- AND retain every record, including terminal events
#### Scenario: A holder resumes after a lost acknowledgment
- WHEN holder replays its private Git common-directory checkpoint and exact nonce and epoch
- THEN adopt uncertain push only when observed tip equals pending OID
- AND audit intervening change commits; foreign append, rewrite or missing held record yields `claim-lost`
#### Scenario: A lease is observed or renewed
- WHEN validating a record or renewing a renewable state against unchanged custody
- THEN enforce schema, ordered timestamps and versioned TTLs: 2h working/publication, ≤24h blocked
- AND use independent remote clock with 15min skew; missing clock requires explicit override
- AND Supervisor checks at least every 30min and treats failed renewal as at risk until expiry
#### Scenario: A claim needs recovery
- WHEN claim expires in Now or after unpublished shipment, is revoked, or ends in Now with push/open PR
- THEN require operator card bound to observed OID, successor, branch and PR evidence
- AND log and recover from pushed state, reuse open PRs and rebuild local evidence
- AND replace automatically only expired Parked/Later/Next leases with no work in flight; log it

### Requirement: Roster-backed custody and publication
Wiki SHALL verify roster handles and brief owner on canonical default branch. Supervisor renews for holder; Drivers lack claim authority.
#### Scenario: Ownership or lane changes
- WHEN creating, moving or shipping a brief, or changing its owner
- THEN roster-check new owners, bar direct Next/Now creation and gate moves/shipment on live matching custody and existing local CAS
- AND exempt Shipped and unowned Later from owner validation; require operator-confirmed bootstrap to leave Later
- AND `wiki-check` including pre-commit compares staged/working owners with `git show <shared-ref>:<path>`; require verified matching custody or bound operator card
#### Scenario: Dependencies and publication change
- WHEN evaluating claim admission, promotion, shipment or dependent dispatch
- THEN traverse transitive deps; require valid shipped brief on shared main, verified merged declared PRs or verified explicit absence, and shipped commit reachable on target default branch
- AND missing, duplicate, cyclic or unverifiable evidence is pending; verified regression is `dependency-blocked`; allow renew/release
- AND remain `publication-pending` until verified publication; refuse claims for published work
#### Scenario: An authorized publication is imminent
- WHEN wiki/product push or PR merge is imminent
- THEN immediately recheck custody/dependencies online; refuse lost or unverifiable custody

### Requirement: Claim observations and refusals
Expose `brief-claim` and canonical-remote single-branch mirror with explicit coverage/time. Online paths SHALL use a separate network-enabled runner.
#### Scenario: Read commands inspect custody
- WHEN reconcile, doctor, overlap-check, recap or wave-plan runs
- THEN read mirrors by default; refresh only on online opt-in; ledger/target publication evidence is fresh for 15min
- AND distinguish fresh absence/incomplete evidence, report foreign path appends, mark stale recaps, exclude live foreign claims and report expired wave claims
#### Scenario: A command refuses
- WHEN ordered admission or CAS-loss readback refuses the operation
- THEN return `already-published` 1 for verified publication before admission; otherwise applicable custody code `claimed` 2, `foreign-claim` 3, `owner-mismatch` 4, `pending-unverifiable` 5, `dependency-blocked` 6, `ttl-invalid` 7, `cas-conflict` 8, `claim-lost` 9 or `needs-operator-card` 10
- AND leave briefs, commits and ledger unchanged

### Requirement: Ship a complete modular wiki runtime
Ship complete internal modules in skill, npm and starter vault. Runtime scripts SHALL be <46,000 bytes each and wiki skill ≤35 files.
#### Scenario: Exercise a packaged runtime
- WHEN user initializes a vault from a supported wiki distribution and runs wiki commands
- THEN runtime includes all extracted modules and preserves existing flags, output, exit codes and path validation
#### Scenario: Preview an upgrade from the previous runtime inventory
- WHEN verified vault uses previous runtime inventory
- THEN recognize inventory and preview new modules as managed additions
- AND reconcile unowned conflicts before writes
