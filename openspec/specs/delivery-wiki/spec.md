---
metadata_version: 1
artifact: spec
capability: delivery-wiki
---
# delivery-wiki Specification

## Purpose
Portable Markdown release lanes and verified shipping history for Obsidian or text editors.

## Requirements

### Requirement: Scaffold a portable vault
The wiki skill SHALL scaffold and maintain directory lanes, derived vault views, voice guidance, private settings and project navigation. Preserve user content and keep host-local values untracked.

#### Scenario: New project vault
- WHEN the operator selects an empty vault root and project
- THEN scaffold `index.md`, `hot.md`, `log.md`, `_meta/voice.md`, ignored `_meta/local.md`, `projects/<repo>/{PROJECT,TRAIN}.md`, project lanes and navigable `decisions/`, `runbooks/` and monthly logs
- AND tracked synthetic examples/navigation remain plain Markdown with no private paths

#### Scenario: Existing or public vault
- WHEN selected vault contains some or all expected files
- THEN preserve unrelated content, report overwrite conflicts and verify `_meta/local.md` is ignored and untracked before writing local values
- AND exclude personal paths, credentials and runtime pins from tracked content/templates

### Requirement: Discover the linked wiki and repository
The wiki skill SHALL document portable `AGENTS.md` instructions at both adopting roots. Before routing intake, each SHALL read its own gitignored `_meta/local.md` pointer and verify reciprocal project identity. Track only portable instructions and IDs.

#### Scenario: Start intake from either root
- WHEN the operator starts authorized requirement intake from the wiki or an opting-in target repo
- THEN verify the private pointer against the canonical counterpart root, project registration and reciprocal mapping
- AND find identical project notes, lane and Change Brief workflow from either root; reuse matching briefs

#### Scenario: Untrusted or conflicting discovery
- WHEN a local pointer is missing, stale, tracked, or disagrees with the counterpart repo or project identity
- THEN preserve both roots; route no writes until verified
- AND never execute pointers or infer write authority

### Requirement: Keep release lanes and stable brief identity
The wiki skill SHALL maintain `briefs/{now,next,later,parked}`, `briefs/shipped/YYYY-MM` and one-page Change Briefs. Mint one full lowercase ULID name per new brief; retain its basename through moves, proposal, issue binding and shipment.

#### Scenario: Create and move a brief
- WHEN the operator creates a genuinely new brief with a readable slug
- THEN use trusted OpenSpec namer once; create `briefs/<lane>/<change_id>.md` without clobbering collisions
- AND set stable identity, lane, `status`, `stage`, `github_issue` (initially null), `prs`, `next_action`, `worktree_head` and `updated`
- AND moves/retries preserve identity and placement/lane agreement

#### Scenario: Propose from a brief
- WHEN an operator authorizes a proposal for the new pre-minted identity
- THEN verify filename, frontmatter identity, ULID and no active/archive conflict; pass the exact name to proposal
- AND bind the verified proposal issue after readback; keep pending issues null and stop on identity or issue conflicts

### Requirement: Distil verified closeout
The wiki skill SHALL derive closeout from verified integration, receipt and archive; preserve brief identity, record shipment on the brief and promote only durable decisions. OpenSpec SHALL retain progress, specs and evidence.

#### Scenario: Verified release
- WHEN the immutable delivery records confirm exact change, shipped commit, receipt and archive
- THEN set `shipped`, shipping date, shipped commit and receipt SHA-256; move the brief to `briefs/shipped/YYYY-MM/<change_id>.md`
- AND static dashboards derive updates; retain warranted durable decisions in `decisions/`

#### Scenario: Repeated or interrupted closeout
- WHEN the same evidence is applied again or an earlier update stopped partway
- THEN reconcile placement and frontmatter for the verified identity without duplicate briefs, shipping entries or activity logs

#### Scenario: Stale or conflicting closeout evidence
- WHEN the receipt is absent, changed, or inconsistent with the integrated and archived record
- THEN preserve active brief/history; report discrepancy before claiming completion

### Requirement: Reviewable Change Brief template
The portable template SHALL cover verifiable outcomes and bounds and retain standard frontmatter and stable identity.

#### Scenario: Author a brief for planning review
- WHEN an operator starts a brief from the bundled template
- THEN model a fail-closed outcome alternative, distinguish hard invariants from adaptable legacy assumptions, and separate planning/execution acceptance
- AND model outcomes with only necessary safety or authority mechanisms; point to native OpenSpec tasks and evidence

### Requirement: Document vault tooling and hygiene
Packaged guidance SHALL cover compatible vault CLI, read-only views and validation, identity-safe writes, static dashboards and tracked hygiene. Native OpenSpec tasks SHALL remain the sole mutable task authority.

#### Scenario: Operate the vault from a terminal
- WHEN an adopter uses `brief-new`, `brief-move`, `brief-ship` or `log-new`
- THEN identify authorized brief/log writes and their identity/evidence needs
- AND describe read-only `view`, `recap`, `reconcile` and `doctor`; require reconciliation before governance

#### Scenario: Verify tracked hygiene
- WHEN the adopter runs the documented `wiki-check` before publishing a vault or accepting a template change
- THEN guide checks for filename/frontmatter agreement, uniqueness, placement, shipping evidence, links, Dataview shape and no private tracked values

### Requirement: Route documentation by intent
Wiki and repo contributor templates SHALL route commit-coupled product docs and cross-project operations, surfacing conflicts via numbered Decision Card.

#### Scenario: Placement conflicts with the request or the intended outcome
- WHEN a request blurs the default placement boundary or applying the default would conflict with the operator's intent
- THEN explain trade-off and get placement decision before cross-scope edits

### Requirement: Package the vault lifecycle
The wiki skill SHALL ship a portable executable runtime and hook with previewable init, project-add and upgrade.

#### Scenario: Initialize a vault
- WHEN an operator initializes a clean selected vault
- THEN create starter README, contributor instructions, index, hot/log views, glossary, voice guidance, private local settings, wiki project, runbooks, scripts and hook; configure Git hooks and pass strict wiki validation
- AND report Windows long-path config in doctor

#### Scenario: Register two projects
- WHEN an operator adds two distinct project slugs with repo identities and absolute repo roots
- THEN create each project index, train and lanes, register its train in hot, maintain private bindings, run doctor and reconcile
- AND preview target onboarding separately; never modify silently

#### Scenario: Preview, conflict or repeat
- WHEN any lifecycle operation runs with `--dry-run`, encounters an existing file or is repeated
- THEN dry-run all intended changes; preserve unrelated content and require explicit per-root confirmation to change existing user instructions, project or tracked files
- AND reject unsafe paths/identity conflicts; matching repeats are idempotent

#### Scenario: Upgrade an existing vault
- WHEN an operator upgrades a vault
- THEN preview and refresh runtime and adapter runbooks; preserve projects, decisions, logs and private settings

#### Scenario: Optional tools unavailable
- WHEN GitHub CLI or an optional reviewer CLI is missing during bootstrap
- THEN finish safe offline scaffolding; doctor and reconcile report unavailable optional steps without claiming remote verification

### Requirement: Preserve private bindings across platforms
The runtime SHALL support native absolute paths on Linux/macOS/Windows and keep machine-local values untracked.

#### Scenario: Local paths and hygiene
- WHEN registering or checking a project on a supported platform
- THEN accept native absolute paths including Windows drive/UNC; before writing verify `_meta/local.md` is ignored and untracked; detect tracked home, profile and AppData paths
- AND reject ambiguous, unsafe or mismatched bindings without leaking private values to tracked files

#### Scenario: Transient rename failure
- WHEN a vault mutation encounters transient EPERM or EBUSY rename failures
- THEN retry within finite bound; report exhaustion without claiming completion

### Requirement: Distribute a matching starter vault
The build SHALL generate `delivery-wiki-starter.zip` using the canonical skill scaffolder.

#### Scenario: Build and compare starter
- WHEN the distribution is built
- THEN advertise starter ZIP; clean extract matches clean scaffold without private paths, credentials or profile state

### Requirement: Explain progressive onboarding
Starter and guide SHALL orient humans/agents to product repo, shared wiki and private records with separately authorized stages.

#### Scenario: Navigate and choose a stage
- WHEN a reader opens the starter README or getting-started guide
- THEN use <250 introductory words, basic architecture/delivery/routing diagrams, relative Markdown links and three copyable prompts for single-repo setup, optional multi-project wiki and optional reviewer qualification
- AND prompts require preview/confirmation per root, distinguish intent-first routing and link deeper guidance

#### Scenario: Check navigation and authority
- WHEN strict wiki validation checks static starter docs
- THEN validate relative Markdown and change-identity wikilinks; guide keeps OpenSpec tasks as sole mutable task authority

### Requirement: Preserve checked scaffold content
All vault lifecycle mutations SHALL preserve concurrent user edits and verify repo identity. Migrations SHALL preserve project customizations.

#### Scenario: Snapshot changes before mutation
- WHEN init's collision-checked snapshot or upgrade's verified manifest/source hashes change before the corresponding locked write
- THEN stop with a deterministic error without overwriting the changed user content
- AND preserve edits after final check at write boundary; fail closed without replacing target if atomic conditional replace is unproved

#### Scenario: Distinct host-qualified identities
- WHEN registering repos with the same owner/name on different effective hosts
- THEN permit both distinct identities

#### Scenario: Duplicate host-qualified identity
- WHEN registering a repo whose effective host and owner/name match an existing binding
- THEN reject the duplicate identity

#### Scenario: Invalid present repository host
- WHEN registering an otherwise unused identity with a present repository_host that is null, empty or malformed
- THEN reject each invalid value instead of defaulting it

#### Scenario: Legacy host migration
- WHEN a hostless legacy binding is migrated to a host-qualified private binding
- THEN preserve customized PROJECT.md and TRAIN.md bytes

### Requirement: Detect overlapping work against verified identity
Overlap checks SHALL verify project identity and inspect all matching verified proposal evidence including canonical spec paths. Explicit online opt-in also checks open PRs and head branches against candidate scope.

#### Scenario: Project identity missing or inconsistent
- WHEN PROJECT.md is missing or its identity disagrees with an existing private binding, including a removed repo field
- THEN reject the check instead of treating the project as vault-only

#### Scenario: Multiple matching worktrees
- WHEN distinct verified worktrees for one change contain conflicting proposal evidence
- THEN reject or require explicit authoritative worktree selection; never trust inventory order

#### Scenario: Spec scope and path scope overlap
- WHEN one brief's scope_specs capability matches another edit under canonical openspec/specs/<capability>/
- THEN report the overlap

#### Scenario: Remote candidate conflicts
- WHEN online preflight finds open PR changes intersecting candidate file, directory, skill or capability scope
- THEN report the PR, head branch and intersecting paths as a conflict
- AND leave Git and GitHub state untouched

#### Scenario: Incomplete online overlap evidence
- WHEN online query is denied, incomplete or cannot verify PR head/changed paths
- THEN report unavailable evidence; issue no clean overlap verdict

#### Scenario: An independent remote claim is compared
- WHEN an online overlap query sees the candidate’s own PR and an independent PR on another claimed branch with renamed files
- THEN exclude only positively identified own claims; compare both old and new independent PR paths with candidate scope

### Requirement: Reconcile verified repository and checkout state
Reconciliation SHALL distinguish host-qualified remote queries, checkout availability and primary HEAD existence. Verify local worktree drift for all active briefs by default. Exact change ID or public operator selection SHALL narrow checks while preserving primary-checkout safety.

#### Scenario: Remote provider
- WHEN a verified repo uses a supported GitHub host
- THEN use that host's repo selector for issue/PR queries

#### Scenario: Unsupported remote provider
- WHEN a verified repo uses an unsupported provider
- THEN leave remote verification pending; issue no supported-provider query

#### Scenario: Unborn primary checkout
- WHEN verified primary checkout is unborn and linked worktrees exist
- THEN enumerate linked worktrees; flag mismatched brief worktree_head values

#### Scenario: Independent operators share active briefs
- WHEN exact change or public operator selection finds active local work while a teammate's worktree is remote-only
- THEN check selected worktrees for missing, orphaned or divergent custody using verified local identity
- AND show teammate's brief in view, recap and overlap; missing local worktree is no drift

#### Scenario: Local safety failure
- WHEN primary checkout is dirty, a relevant path crosses a symlink/junction, or a selected active change lacks a matching worktree or HEAD
- THEN report drift even in scoped mode

#### Scenario: Relevant online references
- WHEN online reconcile sees active briefs with declared issues/PRs plus unrelated open items
- THEN verify declared repo, reference state, PR branch and applicable HEAD
- AND flag unlinked open PRs on claimed branches; require no global issue/PR set equality

### Requirement: Report unsafe vault entries without losing findings
Vault inspection SHALL validate project keys, flag tracked symlinks as structured unsafe paths and continue checking.

#### Scenario: Invalid project directory name
- WHEN an enumerated project directory violates single-component key grammar, including literal POSIX backslash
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
Deterministic `wave-plan` SHALL offer project, driver cap, JSON, prompt and help. Analyze open Next briefs, dependencies, pairwise overlap and parallel companions. Report promotable wiki Later observations separately. Recommend maximal safe disjoint waves within the cap with stable priorities and explicit blockers. It SHALL leave briefs, issues and authoritative Git state unchanged.

#### Scenario: Safe parallel wave
- WHEN eligible Next briefs have full metadata, met dependencies and pairwise overlap-check passes
- THEN recommend a deterministic maximal wave within the driver cap; identify separate wiki observations

#### Scenario: Unsafe or incomplete inputs
- WHEN at least one brief is eligible and no pair is safely disjoint or scope or dependency metadata is incomplete
- THEN option 1 recommends the highest eligible sequential brief and identifies exact overlap or missing field without guessing

#### Scenario: No eligible brief
- WHEN Next is empty or fully blocked
- THEN recommend no briefs and explain why

#### Scenario: Unmet dependency
- WHEN a brief has an unmet dependency or a dependency relationship with another proposed Driver
- THEN exclude concurrent launch and explain the blocker

#### Scenario: Read-only operation
- WHEN any supported output/help mode runs, even on error
- THEN leave briefs, issues and authoritative Git state unchanged. Private mirrors and caches may refresh only with explicit online opt-in

### Requirement: Priority-aware safe wave planning
The planner SHALL prioritize eligible loop improvements within maximal disjoint, dependency-safe and overlap-safe selection, and report actionable coarse-path decoupling hints without authority.

#### Scenario: Improvement competes with feature
- WHEN an eligible loop-improvement brief conflicts with a regular feature brief
- THEN favor the improvement if safely disjoint; report the collision and any decoupling hint

### Requirement: Structured wave handover
The planner SHALL provide a compact machine-readable handover with identities, evidence and advisory provisional operational hints, without dispatch or Git mutations.

#### Scenario: Handover requested
- WHEN a caller requests handover emission
- THEN include recommendation and provisional hints; grant no authority and keep all gates

### Requirement: Evidence-based wave recap
The wiki runtime SHALL audit retained wave verification and friction into structured recaps and scoped improvements. Default read-only. Recap/brief writes require explicit flags.

#### Scenario: Friction audit without write flags
- WHEN retained evidence includes receipt retries, CLI/schema errors, shell startup races, near-cap events or overlaps
- THEN report metrics and candidates linked to evidence without Git or wiki writes

#### Scenario: Governance and operational observations
- WHEN the audit classifies governance concerns and operational friction
- THEN mark governance observations human-required in Later briefs; pair advisory operational hints with Later candidates

#### Scenario: Missing friction log distinguishes unavailable from zero
- WHEN retained closed-wave verification references a missing/unreadable friction log
- THEN identify missing source and report retry count unavailable

#### Scenario: Complete friction log with zero retries
- WHEN closed wave has full readable friction log with zero retries
- THEN report measured zero and cite evidence source

### Requirement: Explicit scope and path hygiene
Valid explicit scope_paths SHALL define path scope; conceptual code tokens do not become unresolved paths. Hygiene SHALL distinguish generic Windows env examples from concrete private AppData paths.

#### Scenario: Explicit scope and generic example
- WHEN a brief has valid explicit scope_paths and conceptual code tokens, or docs show a generic Windows environment variable
- THEN skip unresolved-scope or AppData flags for those tokens; still block unsafe explicit and concrete private paths

### Requirement: Minimal train invocation guidance
New train guidance SHALL link the explicit short Wave-Train invocation, retain manual resume and existing authority. Existing vault files SHALL change only via authorized wiki operations.

#### Scenario: New project scaffold
- WHEN an authorized wiki operation creates project train guidance
- THEN the guidance identifies the short skill invocation without duplicating its evolving train rules
- AND plain Supervisor resume remains manual and the guidance itself grants no authority

#### Scenario: Existing vault
- WHEN the skill package is updated without an authorized vault write
- THEN existing project train files remain unchanged

### Requirement: Record and inspect vault baseline provenance
Wiki lifecycle SHALL record portable, secret-free baseline provenance and report verifiable offline baseline/drift.

#### Scenario: Initialize provenance
- WHEN a clean vault is initialized with confirmation
- THEN track skill version, deterministic package baseline revision and init time with package-relative paths (e.g. `_meta/voice.md`); exclude local absolute or host paths, usernames, hostnames and secrets

#### Scenario: Inspect and preview offline
- WHEN doctor or upgrade dry-run inspects a vault without network access
- THEN report recorded/installed baselines, verifiable changes and customizations; mark unknown/unavailable history without mutation

#### Scenario: Legacy or invalid provenance
- WHEN provenance is missing, malformed, unverifiable or inconsistent with available baseline evidence
- THEN report uncertainty and guide manual reconciliation without claiming verification or silently overwriting

#### Scenario: Confirm an ordinary legacy upgrade
- WHEN an operator confirms an ordinary upgrade of a manifest-only pre-provenance vault
- THEN the operation does not establish or change provenance metadata, even if the runtime upgrade succeeds

#### Scenario: Establish a legacy baseline separately
- WHEN establishment preview identifies installed skill version and deterministic candidate manifest/revision, checks ownership and hashes only for runtime entries, and compares candidate paths to vault bytes
- THEN keep non-runtime starter docs (e.g. `README.md`, `_meta/voice.md`) unmanaged and user-owned even on byte match; allow explicit acknowledgment of differences as preserved customizations
- AND require separate explicit confirmation of that candidate, resolved runtime/evidence conflicts and locked recheck of package, ownership and vault snapshots before establishing it
- AND cancellation, drift, missing evidence or changed snapshots preserve original metadata; reconcile and preview again

#### Scenario: Reconcile a customized legacy starter document
- WHEN a legacy fixture has clean verified owned runtime and customized `README.md`; operator acknowledges customization and separately confirms the preview
- THEN establish the baseline, preserving unmanaged document bytes; cancellation or unresolved runtime drift preserves original metadata

#### Scenario: Deterministic baseline revision
- WHEN identical candidate file bytes are enumerated in different filesystem orders
- THEN derive the exact revision from the versioned canonical manifest: `a.txt` = `alpha` + LF and `z.txt` = `zeta` + LF yield `8cb41043e24a3c74a0ed7e06e2fdb6af954132fcf5a7770bf7205227f8faa3d5`

#### Scenario: Upgrade updates provenance
- WHEN a confirmed upgrade with verified vault provenance passes after applicable preview and source revalidation
- THEN the metadata records the new verified baseline and upgrade time; on failure it does not claim successful migration

### Requirement: Guide authorized bootstrap and migration
The wiki skill SHALL ship a portable agent-executable bootstrap/migration runbook. The operations guide SHALL supply copyable prompts with explicit authority.

#### Scenario: Bootstrap multiple projects
- WHEN following bootstrap guidance
- THEN the runbook previews and separately confirms vault writes, covers registration and optional config, separately previews and obtains Operator authorization for each target repository, and explains local and optional online checks

#### Scenario: Migrate a customized vault
- WHEN following upgrade guidance
- THEN inspect baseline and dry-run drift, guide manual merges and verification, and preserve customized files, briefs, decisions and private bindings

#### Scenario: Copy a prompt
- WHEN copying either prompt
- THEN state that display grants no writes and that vault and repo writes require separate previews and Operator authorizations

### Requirement: Preserve customization in baseline-aware upgrades
The lifecycle SHALL refuse unsafe upgrades and preserve existing content across preview and mutation.

#### Scenario: Modified or unowned content
- WHEN an upgrade encounters modified or unowned managed content or an unsafe path
- THEN it reports the conflict and refuses to clobber it, preserving existing vault data and guiding reconciliation

#### Scenario: Changes after preview
- WHEN verified baseline, source or target changes between preview and a write
- THEN the operation fails closed without silently replacing the changed content or advancing provenance

### Requirement: Verify hosted wiki bootstrap assets
Static distribution and versioned releases SHALL ship POSIX shell and PowerShell installers verifying the canonical starter ZIP before extraction or execution.

#### Scenario: Install from Pages or a pinned release
- WHEN an operator selects the default source, a valid `vX.Y.Z` pin or an explicit base URL override on a supported platform
- THEN check Node 22+ and Git and stages selected `delivery-wiki-starter.zip` and checksum inventory outside the target
- AND require exactly one matching SHA-256 entry before private scratch extraction; delegate vault operations to canonical runtime

#### Scenario: Reject invalid prerequisites or assets
- WHEN a prerequisite or checksum entry is missing, the entry is malformed/ambiguous, ZIP digest differs, or verified ZIP entries are unsafe
- THEN the installer fails with an actionable diagnostic, performs no target writes and executes no downloaded runtime
- AND a missing entry or mismatched digest prevents extraction entirely

#### Scenario: Preview and authorize a fresh vault
- WHEN either installer receives supported flags, environment values or interactive settings
- THEN resolve the target, show canonical init dry run and preview Git init, hooks and first-project actions
- AND it writes only following explicit confirmation or an explicit affirmative option, with the canonical init preview binding
- AND dry run, declined confirmation and unavailable confirmation input without explicit affirmation leave the target untouched

#### Scenario: Configure hooks and register a first project
- WHEN an authorized bootstrap includes the project key, repo identity and checkout root, with an optional provider host
- THEN preview and delegate vault-side registration to canonical runtime; require separate authority for target onboarding
- AND it configures `core.hooksPath` locally in verified vault only if enabled and compatible with existing setting
- AND an incomplete project tuple fails before vault writes and an explicit no-hooks option preserves local hook config

### Requirement: Provide a canonical npm bootstrap entry point
The project SHALL ship self-contained Node 22+ ESM `@grewety/delivery-wiki` with the `delivery-wiki` executable and exact canonical skill scaffold/runtime.

#### Scenario: Run the CLI from a packed tarball
- WHEN an operator uses the npm entry point on Linux, macOS or Windows
- THEN the package supports `init`, `project-add`, `upgrade`, `doctor`, `reconcile`, `view`, `--version` and `--help`
- AND delegate to bundled runtime without Pages, shell installers or PowerShell; hosted routes stay npm-independent

#### Scenario: Match the hosted and native scaffolds
- WHEN operators preview or initialize equivalent fresh vaults through the hosted routes and the npm package
- THEN follow canonical preview, confirmation, exclusive creation, unsafe path/collision refusal and ignored `_meta/local.md` separation
- AND equivalent accepted inputs and clocks yield byte-identical fresh vaults and baseline provenance across hosted/npm/standalone routes

### Requirement: Give each wiki onboarding topic a canonical owner
The repo SHALL document the bootstrap routes and maintain a standalone portable workflow inside the wiki skill package.

#### Scenario: Choose a bootstrap route and continue onboarding
- WHEN a reader starts from the repo README
- THEN offer shell, PowerShell and npm quick starts, download-and-inspect and `project-add`, `doctor`, `reconcile`
- AND getting-started owns staged onboarding; operations owns coordination/authority; packaged wiki runbook owns flags, preview/confirmation, upgrades, baseline establishment and offline verification
- AND preserve package-relative guidance, checked examples and companion pins with synced wiki skill and delivery-operations versions
- AND docs label local verification and live publication by available evidence

### Requirement: Verify portable wiki checkout identity
Wiki verification SHALL equate canonical Windows path aliases and distinguish inaccessible custody from verified remote mismatch. Wiki moves SHALL retain both endpoints' custody during bounded transient Windows rename retries.

#### Scenario: Equivalent registered paths
- WHEN Git and OS spell one Windows checkout with different drive casing, separators or equivalent 8.3/long paths
- THEN accept canonical equivalence and refuse symlink/junction traversal
- AND accept short/long equivalence whether Git or private binding supplies the alias
- AND continue verifying the Git checkout root and expected repo origin

#### Scenario: Equivalent registered path during project registration
- WHEN an operator uses a Windows 8.3 vault alias or re-registers a project via equivalent checkout alias
- THEN reject binding the vault to itself and accept the equivalent existing project binding
- AND idempotent registration preserves private binding bytes

#### Scenario: Denied access
- WHEN filesystem or Git inspection returns an access denial for a bound checkout
- THEN report access denial without claiming repo identity mismatch

#### Scenario: Transient or persistent rename failure
- WHEN an untracked wiki file move encounters transient Windows EPERM, EBUSY or EACCES
- THEN bound retries and keep collision checks and atomic replacement
- AND report persistent failure; claim no completed move

### Requirement: Diagnose pre-dispatch readiness offline
Doctor SHALL flag missing Git commit identity and warn on declared deps without installed modules. Opt-in readiness lint SHALL flag unusable scope and unsequenced skill/capability overlaps in Next. Doctor SHALL distinguish skipped offline authentication from requested online checks.

#### Scenario: Fresh host
- WHEN the effective Git author name or email is unset or declared dependencies have no node_modules directory
- THEN report the missing identity or dependency installation as applicable before dispatch

#### Scenario: Conflicting next briefs
- WHEN doctor or wave-plan opts into readiness lint and two next briefs with no dependency overlap on a skill or capability
- THEN warn about the specific pair and overlap
- AND distinguish a missing path from a declared new file under an existing parent directory

#### Scenario: Shared category file
- WHEN two otherwise disjoint next briefs share a category-level file e.g. a declared `skills/<domain>/AGENTS.md` companion
- THEN readiness lint treats the file as a file and emits no skill package overlap for it

#### Scenario: No online opt-in
- WHEN reconcile, doctor or overlap-check runs without explicit online opt-in
- THEN issue zero network calls
- AND doctor does not spawn `gh` and reports authentication as skipped with guidance to use `--online`

#### Scenario: Offline baseline object is missing
- WHEN offline doctor inspects a partial clone missing a tracked baseline blob
- THEN report unverifiable baseline without invoking a Git transport

#### Scenario: Requested GitHub authentication check
- WHEN doctor runs with `--online`
- THEN report `gh auth status` success or actionable warning on failure or inability to start

#### Scenario: Online option discoverability
- WHEN an operator requests subcommand help for doctor or reconcile
- THEN document `--online` in the usage for selected subcommand

### Requirement: Distinguish machine paths from prose
Wiki hygiene SHALL flag real machine-local absolute paths and allow slash-separated prose containing the same directory words.

#### Scenario: Prose and paths
- WHEN a checked document contains prose e.g. `client/home/settings` and an absolute user, home or mount path
- THEN report the absolute path and allow the prose

### Requirement: Coordinate parallel changes through Git
Guidance SHALL cover per-change worktrees, clean primary checkout and rebasing shared lane/companion edits on verified Git evidence. Issues/PRs SHALL remain shared observations. OpenSpec tasks SHALL remain the sole task authority.

#### Scenario: Concurrent wiki lane updates
- WHEN two operators move or ship disjoint briefs against a shared remote
- THEN refresh and rebase before lane edits; expected Git HEAD detects stale updates
- AND stop on ambiguous conflicts before either operator reports success

### Requirement: Protected brief claim leases
The wiki SHALL store public-identity claim records/authors/committers on canonical wiki remote `refs/heads/claims` under `claims/<change_id>/<epoch>-<nonce>-<seq>.json`; highest `(epoch, seq)` wins.

#### Scenario: Verify protection
- WHEN preparing a claim write or checking protection online
- THEN verify `protected: true`; via `gh api` require rulesets `target: branch`, `enforcement: active`, matching `conditions.ref_name.include/exclude`, effective `deletion`/`non_fast_forward`, no required checks/PRs, `bypass_actors: []`, `current_user_can_bypass: never`
- AND return `pending-unverifiable` for non-GitHub remotes or incomplete evidence

#### Scenario: An append competes for the ledger tip
- WHEN acquire, renew, steal, revoke, release or GC loses the server's append CAS
- THEN bounded jittered retry only if change path is unchanged; same-change contention yields `claim-lost`
- AND retain every record, including terminal events

#### Scenario: A holder resumes after a lost acknowledgment
- WHEN a holder replays its private Git common-directory checkpoint and exact nonce and epoch
- THEN adopt uncertain push only when observed tip equals pending OID
- AND audit intervening change commits; foreign append, rewrite or missing held record yields `claim-lost`

#### Scenario: A lease is observed or renewed
- WHEN validating a record or renewing a renewable state against unchanged custody
- THEN enforce schema, ordered timestamps and versioned TTLs: 2h working/publication, ≤24h blocked
- AND use independent remote clock with 15min skew; missing clock requires explicit override
- AND the Supervisor checks on a timer at least every 30min and treats failed renewal as at risk until expiry

#### Scenario: A claim needs recovery
- WHEN claim expires in Now or after unpublished shipment, is revoked, or ends in Now with push/open PR
- THEN require operator card bound to observed OID, successor, branch and PR evidence
- AND log and recover from pushed state, reuse open PRs and rebuild local evidence
- AND replace automatically only expired Parked/Later/Next leases with no work in flight; log it

### Requirement: Roster-backed custody and publication
The wiki SHALL verify handles against roster and brief owner on canonical default branch. The Supervisor renews for the holder; Drivers lack claim authority.

#### Scenario: Ownership or lane changes
- WHEN a brief is created, moved in any direction, shipped, or has its owner changed
- THEN roster-check new owners, bar direct Next/Now creation and gate moves/shipment on live matching custody and existing local CAS
- AND exempt Shipped and unowned Later from owner validation; require operator-confirmed bootstrap to leave Later
- AND `wiki-check` including pre-commit compares staged/working owners with `git show <shared-ref>:<path>`; require verified matching custody or bound operator card

#### Scenario: Dependencies and publication change
- WHEN evaluating claim admission, promotion, shipment or dependent dispatch
- THEN traverse transitive dependencies; require valid shipped brief on shared main, verified merged declared PRs or verified explicit absence, and shipped commit reachable on target default branch
- AND missing, duplicate, cyclic or unverifiable evidence is pending; verified regression is `dependency-blocked`; allow renew/release
- AND retain `publication-pending` until verified publication; refuse claims for published work

#### Scenario: An authorized publication is imminent
- WHEN a wiki push, product push or PR merge is imminent
- THEN immediately recheck custody/dependencies online; refuse lost or unverifiable custody

### Requirement: Claim observations and refusals
The wiki SHALL expose `brief-claim` and use a canonical-remote single-branch mirror with explicit coverage and time. Online paths SHALL use a separate network-enabled runner.

#### Scenario: Read commands inspect custody
- WHEN reconcile, doctor, overlap-check, recap or wave-plan runs
- THEN read mirrors by default; refresh only on online opt-in; ledger/target publication evidence is fresh for 15min
- AND distinguish fresh absence from incomplete evidence; report foreign path appends on reconciliation; mark stale recaps; exclude live foreign claims and report expired claims in wave planning

#### Scenario: A command refuses
- WHEN ordered admission or CAS-loss readback refuses the requested operation
- THEN before admission return `already-published` 1 for verified publication; otherwise applicable custody code `claimed` 2, `foreign-claim` 3, `owner-mismatch` 4, `pending-unverifiable` 5, `dependency-blocked` 6, `ttl-invalid` 7, `cas-conflict` 8, `claim-lost` 9 or `needs-operator-card` 10
- AND leave briefs, commits and ledger unchanged

### Requirement: Ship a complete modular wiki runtime
The wiki skill SHALL distribute the complete internal module set across skill packages, npm and starter vaults. Source runtime scripts SHALL each stay below 46,000 bytes and the wiki skill SHALL contain no more than 35 files.

#### Scenario: Exercise a packaged runtime
- WHEN a user initializes a vault from a supported wiki distribution and runs wiki commands
- THEN the runtime includes all extracted modules and preserves existing flags, output, exit codes and path validation

#### Scenario: Preview an upgrade from the previous runtime inventory
- WHEN a verified vault uses the previous runtime inventory
- THEN the preview recognizes that inventory and identifies the new modules as managed additions
- AND conflicts with unowned files still require reconciliation before a write
