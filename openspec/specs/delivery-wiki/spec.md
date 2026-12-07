---
metadata_version: 1
artifact: spec
capability: delivery-wiki
---
# delivery-wiki Specification

## Purpose

Keep a portable Markdown release train and evidence-bound shipping history that an adopting project can navigate in Obsidian or a text editor.

## Requirements

### Requirement: Scaffold a portable vault

The wiki skill SHALL scaffold and maintain directory-based release lanes, derived vault views, voice guidance, private local settings and per-project navigation. It SHALL preserve existing user content and keep host-local values outside tracked files.

#### Scenario: New project vault
- **WHEN** the operator selects an empty vault root and project
- **THEN** scaffold `index.md`, `hot.md`, `log.md`, `_meta/voice.md`, gitignored `_meta/local.md`, `projects/<repo>/{PROJECT,TRAIN}.md`, project lane directories and navigable `decisions/`, `runbooks/` and monthly activity logs
- **AND** the tracked examples and navigation remain readable in plain Markdown with synthetic values and no private paths

#### Scenario: Existing or public vault
- **WHEN** the selected vault contains some or all of the expected files
- **THEN** preserve unrelated content, report conflicts before overwriting, and verify ignore and tracked-file state before putting local values in `_meta/local.md`
- **AND** keep personal paths, credentials and runtime pins out of tracked content and templates

### Requirement: Discover the linked wiki and repository
The wiki skill SHALL document portable `AGENTS.md` instructions at the wiki and in an opting-in repository. Each root SHALL read its own gitignored `_meta/local.md` for the local pointer and verify the reciprocal project identity before routing requirement intake. Tracked files SHALL contain only portable instructions and identifiers.

#### Scenario: Start intake from either root
- **WHEN** the operator starts authorized requirement intake from the wiki or an opting-in target repository
- **THEN** read the current root's private pointer and confirm the canonical counterpart root, registered project identity and reciprocal mapping
- **AND** locate the same project notes, release-train lane and Change Brief workflow from either root, reusing a matching brief when one exists

#### Scenario: Untrusted or conflicting discovery
- **WHEN** a local pointer is missing, stale, tracked, or disagrees with the counterpart repository or project identity
- **THEN** preserve both roots and stop routed writes until the association is verified
- **AND** do not execute pointer contents or treat their presence as write authority

### Requirement: Keep release lanes and stable brief identity

The wiki skill SHALL maintain `briefs/{now,next,later,parked}` and `briefs/shipped/YYYY-MM` lanes and a one-page Change Brief for each change. It SHALL mint a full lowercase ULID name once for every new brief and retain its basename through lane moves, proposal, issue binding and shipping.

#### Scenario: Create and move a brief
- **WHEN** the operator creates a genuinely new brief with a readable slug
- **THEN** invoke the trusted OpenSpec naming helper once and create `briefs/<lane>/<change_id>.md` without overwriting a collision
- **AND** set the stable identity fields, lane and per-brief `status`, `stage`, `github_issue`, `prs`, `next_action`, `worktree_head` and `updated` fields, with the issue initially null
- **AND** a later move or retry preserves that identity and keeps placement and lane metadata consistent

#### Scenario: Propose from a brief
- **WHEN** an operator authorizes a proposal for the new pre-minted identity
- **THEN** verify filename, frontmatter identity, ULID and absence of a conflicting active or archived change, then supply the exact name to the proposal workflow
- **AND** bind the verified proposal-time issue to the brief after readback, preserving null when issue binding is pending and stopping on conflicting identity or issue state

### Requirement: Distil verified closeout

The wiki skill SHALL derive closeout from verified integration, receipt and archive evidence. It SHALL preserve brief identity, record shipping evidence on the brief and promote only durable decisions. OpenSpec SHALL retain progress, specifications and evidence.

#### Scenario: Verified release
- **WHEN** the immutable delivery records confirm the exact change, shipped commit, receipt and archive
- **THEN** record status `shipped`, shipping date, shipped commit and receipt SHA-256 on the brief and move it to `briefs/shipped/YYYY-MM/<change_id>.md`
- **AND** let the static dashboards derive the updated view and retain durable decisions in `decisions/` when warranted

#### Scenario: Repeated or interrupted closeout
- **WHEN** the same evidence is applied again or an earlier update stopped partway
- **THEN** reconcile placement and frontmatter for the same verified identity without duplicating briefs, shipping entries or activity logs

#### Scenario: Stale or conflicting closeout evidence
- **WHEN** the receipt is absent, changed, or inconsistent with the integrated and archived record
- **THEN** preserve the active brief and existing history and surface the discrepancy before claiming completion

### Requirement: Reviewable Change Brief template

The portable Change Brief template SHALL help adopters express a verifiable outcome and its boundaries while preserving its standard frontmatter and stable identity.

#### Scenario: Author a brief for planning review
- **WHEN** an operator starts a brief from the bundled template
- **THEN** the sample models a fail-closed alternative in the outcome, distinguishes hard invariants from adaptable legacy assumptions, and separates planning acceptance from execution acceptance
- **AND** it models outcome-oriented wording with only necessary safety or authority mechanisms and points readers to native OpenSpec for execution tasks and evidence

### Requirement: Document vault tooling and hygiene

The packaged guidance SHALL describe the adopter's compatible vault CLI, read-only views and validation, identity-safe mutations, static dashboards and tracked-content hygiene. It SHALL preserve the native OpenSpec task list as the sole mutable task authority.

#### Scenario: Operate the vault from a terminal
- **WHEN** an adopter uses `brief-new`, `brief-move`, `brief-ship` or `log-new`
- **THEN** the guidance identifies the authorized brief or log write and its identity and evidence requirements
- **AND** `view`, `recap`, `reconcile` and `doctor` describe read-only views or checks, with reconciliation mandatory before governance actions

#### Scenario: Verify tracked hygiene
- **WHEN** the adopter runs the documented `wiki-check` before publishing a vault or accepting a template change
- **THEN** the guidance calls for checking brief filename and frontmatter agreement, uniqueness, placement, shipping evidence, links, Dataview shape and the exclusion of private values from tracked content

### Requirement: Route documentation by intent

The wiki and repository contributor templates SHALL explain where commit-coupled product documentation and cross-project operational material belong. Both SHALL surface conflicts with a numbered Decision Card.

#### Scenario: Placement conflicts with the request or the intended outcome
- **WHEN** a request blurs the default placement boundary or applying the default would conflict with the operator's intent
- **THEN** explain the trade-off and seek a placement decision before editing across scopes

### Requirement: Package the vault lifecycle
The wiki skill SHALL ship a portable executable vault runtime and hook with previewable init, project-add and upgrade operations.

#### Scenario: Initialize a vault
- **WHEN** an operator initializes a clean selected vault
- **THEN** create the starter README, contributor instructions, index, hot and log views, glossary, voice guidance, private local settings, wiki project, runbooks, scripts and hook; configure Git hooks and pass strict wiki validation
- **AND** report Windows long-path configuration in doctor

#### Scenario: Register two projects
- **WHEN** an operator adds two distinct project slugs with repository identities and absolute repository roots
- **THEN** create each project index, train and brief lanes, register its train in hot, maintain private local bindings and run doctor and reconcile
- **AND** preview target-repository onboarding separately without silently modifying it

#### Scenario: Preview, conflict or repeat
- **WHEN** any lifecycle operation runs with `--dry-run`, encounters an existing file or is repeated
- **THEN** preview all intended changes without mutation in dry-run, preserve unrelated content and require explicit per-root confirmation before changing existing user instructions, project files or tracked files
- **AND** reject unsafe paths and conflicting identities and make a repeated matching operation idempotent

#### Scenario: Upgrade an existing vault
- **WHEN** an operator upgrades a vault
- **THEN** preview and refresh the installed runtime and adapter runbooks while preserving projects, decisions, logs and private local settings

#### Scenario: Optional tools unavailable
- **WHEN** GitHub CLI or an optional reviewer CLI is unavailable during bootstrap
- **THEN** finish safe offline local scaffolding and report the unavailable optional steps through doctor and reconcile without claiming remote verification

### Requirement: Preserve private bindings across platforms
The runtime SHALL support Linux, macOS and Windows absolute local paths while keeping machine-local values out of tracked content.

#### Scenario: Local paths and hygiene
- **WHEN** registering or checking a project on a supported platform
- **THEN** accept valid native absolute paths including Windows drive and UNC paths, verify `_meta/local.md` is ignored and untracked before writing, and detect home, profile and AppData paths in tracked vault content
- **AND** reject ambiguous, unsafe or mismatched bindings without disclosing private values in tracked files

#### Scenario: Transient rename failure
- **WHEN** a vault mutation encounters transient EPERM or EBUSY rename failures
- **THEN** retry within a finite bound and report failure without claiming completion when the bound is exhausted

### Requirement: Distribute a matching starter vault
The distribution build SHALL generate `delivery-wiki-starter.zip` from the same canonical scaffolder used by the skill.

#### Scenario: Build and compare starter
- **WHEN** the distribution is built
- **THEN** the download inventory includes the starter ZIP and its clean extracted vault matches a clean scaffold with no private paths, credentials or profile state

### Requirement: Explain progressive onboarding
The starter and getting-started guide SHALL orient humans and agents to the product repository, cross-project wiki and private local records with separately authorized setup stages.

#### Scenario: Navigate and choose a stage
- **WHEN** a reader opens the starter README or getting-started guide
- **THEN** an introduction of fewer than 250 words, basic architecture, delivery and routing diagrams, relative Markdown links and three copyable prompts explain single-repository setup, optional multi-project wiki setup and optional reviewer qualification
- **AND** prompts require preview and confirmation for each affected root, distinguish intent-first routing and link deeper guidance instead of copying it

#### Scenario: Check navigation and authority
- **WHEN** strict wiki validation checks static starter documentation
- **THEN** it validates relative Markdown links and change-identity wikilinks, and the guide retains OpenSpec tasks as the sole mutable task authority

### Requirement: Preserve checked scaffold content
Vault lifecycle mutations SHALL preserve concurrent user edits, validate repository identities and preserve customized project content during migration.

#### Scenario: Snapshot changes before mutation
- **WHEN** init's collision-checked snapshot or upgrade's verified manifest or source hashes change before the corresponding write under the scaffold lock
- **THEN** stop with a deterministic error without overwriting the changed user content
- **AND** an external edit after the last check is preserved at the mutation boundary, or the operation fails closed without replacing that target when atomic conditional replacement cannot be guaranteed

#### Scenario: Distinct host-qualified identities
- **WHEN** registering repositories with the same owner/name on different effective hosts
- **THEN** permit both distinct identities

#### Scenario: Duplicate host-qualified identity
- **WHEN** registering a repository whose effective host and owner/name match an existing binding
- **THEN** reject the duplicate identity

#### Scenario: Invalid present repository host
- **WHEN** registering an otherwise unused identity with a present repository_host that is null, empty or malformed
- **THEN** reject each invalid value instead of defaulting it

#### Scenario: Legacy host migration
- **WHEN** a hostless legacy binding is migrated to a host-qualified private binding
- **THEN** preserve customized PROJECT.md and TRAIN.md bytes

### Requirement: Detect overlapping work against verified identity
Overlap checks SHALL verify project identity and inspect all matching verified proposal evidence, including canonical spec paths. With explicit online opt-in, they SHALL also inspect open PRs and their head branches for overlap with candidate scope.

#### Scenario: Project identity missing or inconsistent
- **WHEN** PROJECT.md is missing or its identity disagrees with an existing private binding, including a removed repository field
- **THEN** reject the check instead of treating the project as vault-only

#### Scenario: Multiple matching worktrees
- **WHEN** distinct verified worktrees for one change contain conflicting proposal evidence
- **THEN** reject the conflict or require an explicitly selected authoritative worktree rather than trusting inventory order

#### Scenario: Spec scope and path scope overlap
- **WHEN** one brief declares a scope_specs capability and another edits a path in its canonical openspec/specs/<capability>/ directory
- **THEN** report the overlap

#### Scenario: Remote candidate conflicts
- **WHEN** online preflight finds an open PR whose changed paths intersect a candidate brief's file, directory, skill or capability scope
- **THEN** report the PR, head branch and intersecting paths as a conflict
- **AND** leave Git and GitHub state untouched

#### Scenario: Incomplete online overlap evidence
- **WHEN** an online query is denied, incomplete or cannot establish the PR head and changed paths
- **THEN** report the unavailable evidence without a clean remote overlap verdict

#### Scenario: An independent remote claim is compared
- **WHEN** an online overlap query sees the candidate’s own PR and an independent PR on another claimed branch with renamed files
- **THEN** exclude only the positively identified own claim and compare both the old and new paths of the independent PR against the candidate scope

### Requirement: Reconcile verified repository and checkout state
Reconciliation SHALL keep host-qualified remote queries and checkout availability distinct from the existence of a primary HEAD. By default verify local worktree drift for all active briefs. Explicit change ID or public operator selection SHALL scope local worktree checks while preserving primary-checkout safety.

#### Scenario: Remote provider
- **WHEN** a verified repository uses a supported GitHub host
- **THEN** use that host in the repository selector for issue and pull request queries

#### Scenario: Unsupported remote provider
- **WHEN** a verified repository uses an unsupported provider
- **THEN** leave remote verification pending and issue no supported-provider query for that repository

#### Scenario: Unborn primary checkout
- **WHEN** a verified primary checkout has an unborn HEAD and linked worktrees exist
- **THEN** enumerate the linked worktrees and flag mismatched brief worktree_head values

#### Scenario: Independent operators share active briefs
- **WHEN** selection by exact change ID or public operator identifies locally active work and a teammate's worktree exists only on another machine
- **THEN** check selected worktrees for missing, orphaned or divergent custody using verified local identity
- **AND** keep the teammate's brief visible in view, recap and overlap checks without reporting their missing local worktree as drift

#### Scenario: Local safety failure
- **WHEN** the primary checkout is dirty, a relevant path traverses a symlink or junction, or a selected active change lacks a matching worktree or head
- **THEN** report the corresponding local drift even in scoped mode

#### Scenario: Relevant online references
- **WHEN** online reconciliation sees active briefs with declared issues and PRs and other unrelated open repository items
- **THEN** verify the declared repository, reference state, PR branch and applicable head
- **AND** flag unlinked open PRs on claimed change branches without requiring global issue or PR set equality

### Requirement: Report unsafe vault entries without losing findings
Vault inspection SHALL validate project keys and report tracked symlinks as structured unsafe-path findings while continuing remaining checks.

#### Scenario: Invalid project directory name
- **WHEN** an enumerated projects directory name violates the single-component project-key grammar, including a literal backslash on POSIX
- **THEN** reject it rather than resolving it as a different nested path

#### Scenario: Tracked symlink
- **WHEN** vault validation encounters a tracked symlink
- **THEN** include an unsafe-path finding and continue remaining checks

### Requirement: Keep hardening portable and verifiable
The wiki skill SHALL preserve its supported platform behavior and security baseline while hardening its CLI.

#### Scenario: Verify hardened package
- **WHEN** the changed package is verified
- **THEN** every wiki-delivery-sync script is at most 55,000 bytes, focused deterministic regression tests cover the cases above, Linux, macOS and Windows behavior is preserved, changed-code OpenGrep reports zero findings, and comparison against verified main records zero added OpenGrep and skills-guard findings
- **AND** affected package and bundle version references and inventory assertions agree

### Requirement: Read-only wave recommendations

The wiki runtime SHALL provide a deterministic `wave-plan` command with project, maximum driver count, JSON, prompt and help options. It SHALL analyze open next briefs, dependencies and pairwise overlap checks, and project parallel companions, and report promotable wiki later observations separately. It SHALL propose maximal safe disjoint waves bounded by the driver limit, with stable priority ordering and explicit blockers. It SHALL leave briefs, issues and authoritative Git state unchanged.

#### Scenario: Safe parallel wave

- **WHEN** eligible next briefs have complete metadata, satisfied dependencies and every selected pair passes overlap-check
- **THEN** the command recommends a deterministic maximal wave within the driver limit and identifies the separate wiki observation track

#### Scenario: Unsafe or incomplete inputs

- **WHEN** at least one brief is eligible and no pair is safely disjoint or scope or dependency metadata is incomplete
- **THEN** option 1 recommends the highest-priority eligible sequential brief and reports the exact overlap or missing field without guessing

#### Scenario: No eligible brief

- **WHEN** the next lane is empty or every next brief is blocked
- **THEN** the command returns an empty recommendation and the reason no brief is eligible

#### Scenario: Unmet dependency

- **WHEN** a brief has an unmet dependency or a dependency relationship with another proposed Driver
- **THEN** the command does not recommend their concurrent launch and explains the blocker

#### Scenario: Read-only operation

- **WHEN** any supported output or help mode runs, including an error
- **THEN** briefs, issues and authoritative Git state remain unchanged, and private mirrors and caches may refresh only with explicit online opt-in

### Requirement: Priority-aware safe wave planning
The planner SHALL prioritize eligible loop-improvement briefs while retaining maximal disjoint wave selection, dependency and overlap safety, and SHALL report actionable decoupling hints for coarse-path collisions without granting authority.

#### Scenario: Improvement competes with feature
- **WHEN** an eligible loop-improvement brief conflicts with a regular feature brief
- **THEN** the recommendation favors the improvement subject to safe disjoint selection and reports the collision and any decoupling hint

### Requirement: Structured wave handover
The planner SHALL support a compact machine-readable handover containing selected identities, evidence and non-authoritative provisional operational hints without making dispatch decisions or mutating Git state.

#### Scenario: Handover requested
- **WHEN** a caller requests handover emission
- **THEN** the output contains the recommendation and provisional hints and does not grant authority or weaken gates

### Requirement: Evidence-based wave recap
The wiki runtime SHALL audit retained completed-wave verification records and friction events into a structured recap and scoped loop-improvement candidates, read-only by default; durable recap or brief writes require explicit write flags.

#### Scenario: Friction audit without write flags
- **WHEN** retained evidence includes receipt retries, CLI or schema errors, shell startup races, headroom near-misses or overlap collisions
- **THEN** the recap reports evidence-linked metrics and candidates without modifying Git or wiki state

#### Scenario: Governance and operational observations
- **WHEN** the audit classifies governance concerns and operational friction
- **THEN** governance candidates are observations with human-required gates in later briefs and operational hints are non-authoritative and accompanied by later brief candidates

#### Scenario: Missing friction log distinguishes unavailable from zero
- **WHEN** a completed wave has a retained verification record whose friction log source is missing or unreadable
- **THEN** the recap identifies the missing source and marks its retry count unavailable rather than reporting zero

#### Scenario: Complete friction log with zero retries
- **WHEN** a completed wave has a complete, readable friction log recording zero retries
- **THEN** the recap reports a measured count of zero retries with its evidence source

### Requirement: Explicit scope and path hygiene
Explicit valid scope_paths SHALL determine path scope without treating conceptual backticked prose tokens as unresolved paths. Hygiene checks SHALL distinguish generic Windows environment-variable examples from concrete user-specific AppData paths.

#### Scenario: Explicit scope and generic example
- **WHEN** a brief has valid explicit scope_paths and conceptual backticked tokens, or documentation contains a generic Windows environment variable example
- **THEN** those tokens do not cause unresolved-scope or appdata-path false positives, while unsafe explicit paths and concrete private paths remain blocked

### Requirement: Minimal train invocation guidance
New project train guidance SHALL point operators to the explicit short Wave-Train invocation while preserving manual resume and existing authority boundaries. Existing vault files SHALL change only through an authorized wiki operation.

#### Scenario: New project scaffold
- **WHEN** an authorized wiki operation creates project train guidance
- **THEN** the guidance identifies the short skill invocation without duplicating its evolving train rules
- **AND** plain Supervisor resume remains manual and the guidance itself grants no authority

#### Scenario: Existing vault
- **WHEN** the skill package is updated without an authorized vault write
- **THEN** existing project train files remain unchanged

### Requirement: Record and inspect vault baseline provenance
The wiki lifecycle SHALL record portable, secret-free baseline provenance and expose verifiable offline baseline and drift information.

#### Scenario: Initialize provenance
- **WHEN** a clean vault is initialized with confirmation
- **THEN** tracked managed metadata records the skill version, deterministic package baseline revision and initialization time, with portable package-relative manifest paths such as `_meta/voice.md` and without machine-local absolute or host paths, usernames, hostnames or secrets

#### Scenario: Inspect and preview offline
- **WHEN** doctor or upgrade dry-run inspects a vault without network access
- **THEN** it reports the recorded baseline and the installed package baseline, identifies verifiable changes and customized files, and explicitly reports unknown or unavailable historical information without mutation

#### Scenario: Legacy or invalid provenance
- **WHEN** provenance is missing, malformed, unverifiable or inconsistent with available baseline evidence
- **THEN** the tool reports the uncertainty and guides manual reconciliation without claiming a verified baseline or silently overwriting files

#### Scenario: Confirm an ordinary legacy upgrade
- **WHEN** an operator confirms an ordinary upgrade of a manifest-only pre-provenance vault
- **THEN** the operation does not establish or change provenance metadata, even if the runtime upgrade succeeds

#### Scenario: Establish a legacy baseline separately
- **WHEN** a baseline-establishment preview identifies the installed skill version and deterministic candidate manifest and revision, verifies ownership and hashes only for runtime-manifest entries, and compares candidate paths to vault bytes
- **THEN** non-runtime starter documents such as `README.md` and `_meta/voice.md` remain user-owned and unmanaged; byte matches grant no authority to write them, and reported differences can be explicitly acknowledged as preserved customizations
- **AND** only separate explicit confirmation of that candidate baseline authorizes establishing it after unresolved runtime conflicts and unverifiable evidence are resolved and the package, ownership and vault snapshots are rechecked under the mutation lock
- **AND** cancellation, unresolved drift, missing evidence or changed snapshots leave original metadata bytes unchanged and require reconciliation and a fresh preview

#### Scenario: Reconcile a customized legacy starter document
- **WHEN** a legacy fixture has a clean verified owned runtime and a customized `README.md`, and the operator acknowledges the reported customization and separately confirms the previewed baseline
- **THEN** baseline establishment succeeds without changing the document bytes or treating it as managed; cancellation or unresolved runtime drift preserves the original metadata unchanged

#### Scenario: Deterministic baseline revision
- **WHEN** identical candidate file bytes are enumerated in different filesystem orders
- **THEN** the versioned canonical manifest yields the same exact baseline revision; a fixture with `a.txt` containing `alpha` followed by LF and `z.txt` containing `zeta` followed by LF yields `8cb41043e24a3c74a0ed7e06e2fdb6af954132fcf5a7770bf7205227f8faa3d5`

#### Scenario: Upgrade updates provenance
- **WHEN** a confirmed upgrade of a vault with verified provenance completes successfully after an applicable preview and source revalidation
- **THEN** the metadata records the new verified baseline and upgrade time; on failure it does not claim successful migration

### Requirement: Guide authorized bootstrap and migration
The wiki skill SHALL provide a portable agent-executable bootstrap and migration runbook and the operations guide SHALL provide copyable prompts with explicit authority boundaries.

#### Scenario: Bootstrap multiple projects
- **WHEN** an operator follows bootstrap guidance
- **THEN** it previews and separately confirms vault writes, guides project registration and optional configuration, separately previews and obtains authorization for each target repository, and explains local and optional online verification

#### Scenario: Migrate a customized vault
- **WHEN** an operator follows upgrade guidance
- **THEN** it inspects baseline and dry-run drift, guides safe manual merges and verification, and preserves customized files, briefs, decisions and private bindings

#### Scenario: Copy a prompt
- **WHEN** a reader copies either user-facing prompt
- **THEN** the text states that displaying it grants no write authority, previews precede writes, and vault and target-repository mutations require separate authorization

### Requirement: Preserve customization in baseline-aware upgrades
The lifecycle SHALL refuse unsafe upgrades and preserve existing content across preview and mutation.

#### Scenario: Modified or unowned content
- **WHEN** an upgrade encounters modified or unowned managed content or an unsafe path
- **THEN** it reports the conflict and refuses to clobber it, preserving existing vault data and guiding reconciliation

#### Scenario: Changes after preview
- **WHEN** the verified baseline, source or target changes between preview and a write
- **THEN** the operation fails closed without silently replacing the changed content or advancing provenance

### Requirement: Verify hosted wiki bootstrap assets

The static distribution and versioned releases SHALL provide POSIX shell and PowerShell installers that verify the canonical starter ZIP before extraction or execution.

#### Scenario: Install from Pages or a pinned release
- **WHEN** an operator selects the default source, a valid `vX.Y.Z` pin or an explicit base URL override on a supported platform
- **THEN** the installer checks for Node 22+ and Git and stages the selected `delivery-wiki-starter.zip` and checksum inventory outside the target
- **AND** it validates exactly one SHA-256 entry for that asset before extracting it in private scratch storage and delegates vault operations to its canonical runtime

#### Scenario: Reject invalid prerequisites or assets
- **WHEN** a prerequisite is unavailable, the selected checksum entry is missing, malformed or ambiguous, the ZIP digest differs, or the verified ZIP has unsafe entries
- **THEN** the installer fails with an actionable diagnostic, performs no target writes and executes no downloaded runtime
- **AND** a missing entry or mismatched digest prevents extraction entirely

#### Scenario: Preview and authorize a fresh vault
- **WHEN** either installer receives supported flags, environment values or interactive settings
- **THEN** it resolves the target, shows the canonical init dry run and previews any local Git initialization, hooks and first-project actions
- **AND** it writes only following explicit confirmation or an explicit affirmative option, with the canonical init preview binding
- **AND** dry run, declined confirmation and unavailable confirmation input without explicit affirmation leave the target untouched

#### Scenario: Configure hooks and register a first project
- **WHEN** an authorized bootstrap includes the project key, repository identity and checkout root, with an optional provider host
- **THEN** it previews and delegates vault-side project registration to the canonical runtime and leaves target-repository onboarding behind a separate authority boundary
- **AND** it configures `core.hooksPath` locally in the verified vault only when enabled and compatible with the existing setting
- **AND** an incomplete project tuple fails before vault writes and an explicit no-hooks option preserves local hook configuration

### Requirement: Provide a canonical npm bootstrap entry point

The project SHALL provide `@grewety/delivery-wiki` as a self-contained ESM package for Node 22+ with the `delivery-wiki` executable and the exact canonical skill scaffold and runtime.

#### Scenario: Run the CLI from a packed tarball
- **WHEN** an operator uses the npm entry point on Linux, macOS or Windows
- **THEN** the package supports `init`, `project-add`, `upgrade`, `doctor`, `reconcile`, `view`, `--version` and `--help`
- **AND** it delegates lifecycle operations to its bundled runtime without depending on Pages, shell installers or PowerShell, while the hosted routes remain independent of npm

#### Scenario: Match the hosted and native scaffolds
- **WHEN** operators preview or initialize equivalent fresh vaults through the hosted routes and the npm package
- **THEN** preview, confirmation, exclusive creation, unsafe path and collision refusal, and gitignored `_meta/local.md` separation follow canonical behavior
- **AND** equivalent accepted inputs and clock values produce byte-identical fresh vault files and baseline provenance across the hosted, npm and standalone routes

### Requirement: Give each wiki onboarding topic a canonical owner

The repository SHALL document the bootstrap routes and maintain a standalone portable workflow inside the wiki skill package.

#### Scenario: Choose a bootstrap route and continue onboarding
- **WHEN** a reader starts from the repository README
- **THEN** they can use the shell, PowerShell or npm quick start, choose download-and-inspect and find `project-add`, `doctor` and `reconcile`
- **AND** the getting-started guide owns staged onboarding, the operations guide owns coordination and authority boundaries, and the wiki skill's packaged runbook owns flags, preview and confirmation, upgrades, baseline establishment and offline verification
- **AND** package-relative guidance, checked launch examples and required companion pins remain usable with synchronized wiki skill and delivery-operations bundle versions
- **AND** the documentation labels locally verified behavior and live publication according to the available evidence

### Requirement: Verify portable wiki checkout identity
Wiki checkout and repository verification SHALL recognize equivalent Windows canonical paths and distinguish inaccessible custody from a verified remote identity mismatch. Wiki moves SHALL preserve source and destination custody during a bounded retry for transient Windows rename failures.

#### Scenario: Equivalent registered paths
- **WHEN** Git and the operating system report the same Windows checkout using different drive-letter casing, separators, or equivalent 8.3 short and long path spellings
- **THEN** accept the same canonical checkout while refusing traversal through symlinks or junctions
- **AND** accept equivalent short and long spellings whether Git or the private binding supplies the short spelling
- **AND** continue verifying the Git checkout root and expected repository origin

#### Scenario: Equivalent registered path during project registration
- **WHEN** an operator supplies a Windows 8.3 alias for the vault itself or repeats an existing project registration with an equivalent checkout alias
- **THEN** reject binding the vault to itself and accept the equivalent existing project binding
- **AND** preserve the private binding note bytes for the idempotent registration

#### Scenario: Denied access
- **WHEN** filesystem or Git inspection returns an access denial for a bound checkout
- **THEN** report access denial without asserting repository identity mismatch

#### Scenario: Transient or persistent rename failure
- **WHEN** an untracked wiki file move encounters transient Windows EPERM, EBUSY or EACCES
- **THEN** retry within a fixed bound while preserving collision checks and atomic replacement rules
- **AND** surface persistent failure without reporting a completed move

### Requirement: Diagnose pre-dispatch readiness offline
Doctor SHALL report missing Git commit identity and warn when the bound target declares dependencies but lacks installed modules. Opt-in readiness lint SHALL report unusable scope paths and unsequenced skill or capability overlaps in next briefs. Doctor SHALL distinguish skipped offline authentication from a requested online check.

#### Scenario: Fresh host
- **WHEN** the effective Git author name or email is unset or declared dependencies have no node_modules directory
- **THEN** report the missing identity or dependency installation as applicable before dispatch

#### Scenario: Conflicting next briefs
- **WHEN** doctor or wave-plan opts into readiness lint and two next briefs with no dependency overlap on a skill or capability
- **THEN** warn about the specific pair and overlap
- **AND** distinguish a missing path from a declared new file under an existing parent directory

#### Scenario: Shared category file
- **WHEN** two otherwise disjoint next briefs share a category-level file such as a declared `skills/<domain>/AGENTS.md` companion
- **THEN** readiness lint treats the file as a file and emits no skill package overlap for it

#### Scenario: No online opt-in
- **WHEN** reconcile, doctor or overlap-check runs without explicit online opt-in
- **THEN** issue zero network calls
- **AND** doctor does not spawn `gh` and reports authentication as skipped with guidance to use `--online`

#### Scenario: Offline baseline object is missing
- **WHEN** offline doctor inspects a partial clone missing a tracked baseline blob
- **THEN** report that the baseline evidence cannot be verified without invoking a Git transport

#### Scenario: Requested GitHub authentication check
- **WHEN** doctor runs with `--online`
- **THEN** report success for a successful `gh auth status` and an actionable warning when the command fails or cannot be started

#### Scenario: Online option discoverability
- **WHEN** an operator requests subcommand help for doctor or reconcile
- **THEN** document `--online` in the usage for the selected subcommand

### Requirement: Distinguish machine paths from prose
Wiki hygiene SHALL flag real machine-local absolute paths and allow slash-separated prose containing the same directory words.

#### Scenario: Prose and paths
- **WHEN** a checked document contains prose such as `client/home/settings` and an absolute user, home or mount path
- **THEN** report the absolute path and allow the prose

### Requirement: Coordinate parallel changes through Git
The operator guidance SHALL describe separate per-change worktrees, a clean primary checkout, and rebasing shared wiki lane edits and parallel companions on verified Git evidence. Issues and PRs SHALL act as shared observations and OpenSpec tasks SHALL remain the sole task authority.

#### Scenario: Concurrent wiki lane updates
- **WHEN** two operators move or ship disjoint briefs against a shared remote
- **THEN** the documented workflow refreshes and rebases before lane mutations and uses the expected Git head to detect stale updates
- **AND** ambiguous conflicts stop for reconciliation before either operator reports success

### Requirement: Protected brief claim leases

The wiki SHALL store claim events on the canonical wiki remote's `refs/heads/claims` at `claims/<change_id>/<epoch>-<nonce>-<seq>.json`. Highest `(epoch, seq)` wins. Records, authors and committers use public identity.

#### Scenario: Verify protection
- **WHEN** preparing a claim write or checking protection online
- **THEN** verify `protected: true` and use the GitHub rulesets API via `gh api` to require `target: branch`, `enforcement: active`, matching `conditions.ref_name.include/exclude`, effective `deletion` and `non_fast_forward`, no required checks or PRs, `bypass_actors: []` and `current_user_can_bypass: never`
- **AND** return `pending-unverifiable` for non-GitHub remotes or incomplete evidence

#### Scenario: An append competes for the ledger tip
- **WHEN** acquire, renew, steal, revoke, release or GC loses the server's append CAS
- **THEN** retry within a bound with jitter only if the change path is unchanged, and report `claim-lost` for same-change contention
- **AND** preserve every record, including terminal events

#### Scenario: A holder resumes after a lost acknowledgment
- **WHEN** a holder replays its private Git common-directory checkpoint and exact nonce and epoch
- **THEN** adopt an uncertain push only when the observed tip equals the pending target OID
- **AND** audit intervening commits on the change path, reporting a foreign append, rewrite or disappeared held record as `claim-lost`

#### Scenario: A lease is observed or renewed
- **WHEN** validating a record or renewing a renewable state against unchanged custody
- **THEN** enforce schema, ordered timestamps and versioned policy TTLs of 2h for working or publication and up to 24h when blocked
- **AND** use an independent remote clock with 15min skew tolerance and require an explicit override when that clock is unavailable
- **AND** the Supervisor checks on a timer at least every 30min and treats a failed renewal as at risk until expiry

#### Scenario: A claim needs recovery
- **WHEN** a claim expires in Now, expires after an unpublished shipment, is revoked, or terminates in Now with pushed work or an open PR
- **THEN** require an operator card bound to the observed OID, successor, branch and PR evidence
- **AND** log the event and recover from pushed state, reusing open PRs and rebuilding local evidence
- **AND** allow automatic replacement only for expired Parked, Later or Next leases with no work in flight, with a log note

### Requirement: Roster-backed custody and publication

The wiki SHALL verify handles against the roster and brief owner on the canonical default branch. The Supervisor renews for the holder. A Driver has no claim authority.

#### Scenario: Ownership or lane changes
- **WHEN** a brief is created, moved in any direction, shipped, or has its owner changed
- **THEN** validate new owners against the roster, close direct creation in Next and Now, and gate moves and shipment on live matching custody and existing local CAS
- **AND** exempt shipped and all unowned Later briefs from owner validation, requiring operator-confirmed bootstrap before leaving Later
- **AND** have `wiki-check`, including via pre-commit, compare staged and working owner edits with `git show <shared-ref>:<path>` and require verified matching custody or a bound operator card

#### Scenario: Dependencies and publication change
- **WHEN** evaluating claim admission, promotion, shipment or dependent dispatch
- **THEN** traverse dependencies transitively and require a valid shipped brief on shared main, verified merged declared PRs or explicit verified absence, and shipped commit reachability on the target default branch
- **AND** report missing, duplicate, cyclic or unverifiable evidence as pending, and verified regression as `dependency-blocked` while allowing renewal and release
- **AND** retain `publication-pending` custody until publication is verified, and refuse new claims for published work

#### Scenario: An authorized publication is imminent
- **WHEN** a wiki push, product push or PR merge is imminent
- **THEN** recheck custody and dependencies online immediately and refuse lost or unverifiable custody

### Requirement: Claim observations and refusals

The wiki SHALL expose `brief-claim` and use a canonical-remote single-branch mirror with explicit coverage and observation time. Online paths SHALL use a separate network-enabled runner.

#### Scenario: Read commands inspect custody
- **WHEN** reconcile, doctor, overlap-check, recap or wave-plan runs
- **THEN** read mirrors by default and refresh only on online opt-in, with 15min freshness for ledger and target publication evidence
- **AND** distinguish fresh absence from incomplete evidence, report foreign path appends on reconciliation, mark stale recaps, and exclude live foreign claims and report expired claims in wave planning

#### Scenario: A command refuses
- **WHEN** ordered admission or CAS-loss readback refuses the requested operation
- **THEN** return `already-published` 1 before claim admission on verified published work, or the applicable custody code `claimed` 2, `foreign-claim` 3, `owner-mismatch` 4, `pending-unverifiable` 5, `dependency-blocked` 6, `ttl-invalid` 7, `cas-conflict` 8, `claim-lost` 9 or `needs-operator-card` 10
- **AND** leave briefs, commits and ledger unchanged
