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
- WHEN operator selects an empty vault root and project
- THEN scaffold `index.md`, `hot.md`, `log.md`, `_meta/voice.md`, ignored `_meta/local.md`, `projects/<repo>/{PROJECT,TRAIN}.md`, project lanes, navigable `decisions/`/`runbooks/` and monthly logs
- AND track plain Markdown synthetic examples/navigation without private paths
#### Scenario: Existing or public vault
- WHEN any expected file exists
- THEN preserve unrelated files, report overwrite conflicts and verify `_meta/local.md` is ignored/untracked before writes
- AND exclude personal paths, credentials and runtime pins from tracked content/templates

### Requirement: Discover the linked wiki and repository
Both roots SHALL use portable `AGENTS.md` and verify reciprocal identity via ignored `_meta/local.md` before intake. Track only portable instructions/IDs.
#### Scenario: Start intake from either root
- WHEN authorized intake starts from wiki or opting-in repo
- THEN verify canonical counterpart root, project registration and reciprocal pointers
- AND resolve the same notes, lane and brief flow from either root; reuse matching briefs
#### Scenario: Untrusted or conflicting discovery
- WHEN pointer is missing, stale, tracked or conflicts with counterpart repo/project
- THEN preserve both roots; require verification before writes and never execute pointers or infer authority

### Requirement: Keep release lanes and stable brief identity
One-page briefs in `briefs/{now,next,later,parked}` and `briefs/shipped/YYYY-MM` SHALL keep one lowercase ULID name through moves, proposal, issue and shipment.
#### Scenario: Create and move a brief
- WHEN operator creates a brief with readable slug
- THEN use trusted OpenSpec namer once; create `briefs/<lane>/<change_id>.md` without overwrite
- AND set stable identity, lane, `status`, `stage`, null `github_issue`, `prs`, `next_action`, `worktree_head` and `updated`
- AND moves/retries preserve identity and lane agreement
#### Scenario: Propose from a brief
- WHEN operator authorizes proposal for a pre-minted new ID
- THEN verify filename/frontmatter/ULID and no active/archive conflicts; pass exact name
- AND bind verified issue after readback; use null while pending; halt on identity/issue conflict

### Requirement: Distil verified closeout
Wiki SHALL verify integration/receipt/archive before closeout, retain identity, stamp shipment and promote only durable decisions. OpenSpec SHALL retain progress/specs/evidence.
#### Scenario: Verified release
- WHEN immutable records verify exact change, shipped commit, receipt and archive
- THEN set `shipped`, ship date, commit and receipt SHA-256; move brief to `briefs/shipped/YYYY-MM/<change_id>.md`
- AND derived dashboards reflect updates; preserve warranted durable decisions in `decisions/`
#### Scenario: Repeated or interrupted closeout
- WHEN replaying evidence or resuming closeout
- THEN reconcile verified placement/frontmatter without duplicate briefs, ship entries or activity logs
#### Scenario: Stale or conflicting closeout evidence
- WHEN receipt is absent, changed or conflicts with integration/archive
- THEN retain active brief/history; report discrepancy before claiming completion

### Requirement: Reviewable Change Brief template
Portable template SHALL use verifiable outcomes/bounds, standard frontmatter and stable identity.
#### Scenario: Author a brief for planning review
- WHEN using bundled template
- THEN give fail-closed option, hard invariants vs adaptable legacy assumptions and separate plan/execution acceptance
- AND link native tasks/evidence; require only necessary safety/authority mechanisms

### Requirement: Document vault tooling and hygiene
Guide SHALL cover compatible CLI, read-only views/checks, identity-safe writes, static dashboards and tracked hygiene. Only native OpenSpec tasks track progress.
#### Scenario: Operate the vault from a terminal
- WHEN using `brief-new`/`brief-move`/`brief-ship`/`log-new`
- THEN identify authorized brief/log writes and identity/evidence needs
- AND document read-only `view`/`recap`/`reconcile`/`doctor`; require reconciliation before governance
#### Scenario: Verify tracked hygiene
- WHEN using documented `wiki-check` pre-publication or for template acceptance
- THEN check filename/frontmatter, uniqueness, placement, ship evidence, links, Dataview shape and tracked hygiene

### Requirement: Route documentation by intent
Wiki/repo contributor templates SHALL route commit-coupled product docs and cross-project operations; use numbered Decision Cards for conflicts.
#### Scenario: Placement conflicts with the request or the intended outcome
- WHEN placement is ambiguous or conflicts with intent
- THEN explain trade-off and obtain placement decision before cross-scope edits

### Requirement: Package the vault lifecycle
Wiki SHALL ship portable runtime/hook and previewable init, project-add and upgrade.
#### Scenario: Initialize a vault
- WHEN initializing a clean vault
- THEN create README, contributor instructions, index, hot/log views, glossary, voice/private settings, wiki project, runbooks, scripts and hook
- AND configure hooks, pass strict checks and report Windows long-path config in doctor
#### Scenario: Register two projects
- WHEN adding distinct project slugs with repo identities and absolute roots
- THEN create each index/train/lanes, register trains in hot, maintain private bindings, run doctor and reconcile
- AND preview target onboarding separately; no silent edits
#### Scenario: Preview, conflict or repeat
- WHEN previewing, encountering existing files or repeating
- THEN preview writes, keep unrelated content and require explicit per-root confirmation to edit existing instructions/project/tracked files
- AND reject unsafe paths/identity conflicts; matching repeats are idempotent
#### Scenario: Upgrade an existing vault
- WHEN upgrading
- THEN preview and refresh runtime/adapter runbooks; preserve projects, decisions, logs and private settings
#### Scenario: Optional tools unavailable
- WHEN GitHub CLI or optional reviewer CLI is unavailable
- THEN scaffold safely offline; doctor/reconcile flag unavailable steps and claim no remote proof

### Requirement: Preserve private bindings across platforms
Runtime SHALL support native absolute paths on Linux/macOS/Windows and keep local values untracked.
#### Scenario: Local paths and hygiene
- WHEN registering/checking projects
- THEN accept native absolute paths including drive/UNC; before writes verify ignored/untracked `_meta/local.md`; detect tracked home/profile/AppData paths
- AND reject ambiguous, unsafe or mismatched bindings; never track private values
#### Scenario: Transient rename failure
- WHEN vault rename hits transient EPERM or EBUSY
- THEN bound retries and report exhaustion without completion

### Requirement: Distribute a matching starter vault
The build SHALL produce `delivery-wiki-starter.zip` with the canonical scaffolder.
#### Scenario: Build and compare starter
- WHEN building
- THEN advertise ZIP; clean extraction matches clean scaffold without private paths, credentials or profile state

### Requirement: Explain progressive onboarding
Starter/guide SHALL orient humans/agents to repo, shared wiki and private records with separate stage authority.
#### Scenario: Navigate and choose a stage
- WHEN opening starter README or getting-started guide
- THEN include <250-word intro, architecture/delivery/routing diagrams, relative Markdown links and copyable prompts for single-repo setup, optional multi-project wiki and reviewer qualification
- AND require per-root preview/confirmation in prompts, explain intent-first routing and link deeper guidance
#### Scenario: Check navigation and authority
- WHEN strictly validating static starter docs
- THEN check relative Markdown and change-identity wikilinks; only OpenSpec tasks own mutable task state

### Requirement: Preserve checked scaffold content
Lifecycle writes SHALL preserve concurrent edits and verify repo identity. Migrations SHALL preserve project customizations.
#### Scenario: Snapshot changes before mutation
- WHEN checked init snapshot or verified upgrade manifest/source hashes drift before locked write
- THEN stop with deterministic error; preserve edits through the write boundary
- AND refuse replacement without proven atomic conditional replace
#### Scenario: Distinct host-qualified identities
- WHEN repos share owner/name on different effective hosts
- THEN permit both
#### Scenario: Duplicate host-qualified identity
- WHEN effective host and owner/name match
- THEN reject the duplicate
#### Scenario: Invalid present repository host
- WHEN unused identity has null, empty or malformed `repository_host`
- THEN reject without defaulting
#### Scenario: Legacy host migration
- WHEN upgrading a hostless binding to a host-qualified private binding
- THEN preserve customized PROJECT.md and TRAIN.md bytes

### Requirement: Detect overlapping work against verified identity
Overlap checks SHALL verify identity and all matching verified proposal evidence, including canonical spec paths. Online opt-in checks open PRs/head branches against scope.
#### Scenario: Project identity missing or inconsistent
- WHEN `PROJECT.md` is missing, contradicts private binding or lacks repo field
- THEN reject without assuming vault-only scope
#### Scenario: Multiple matching worktrees
- WHEN verified worktrees disagree on proposal
- THEN reject or require explicit authoritative selection; order grants no authority
#### Scenario: Spec scope and path scope overlap
- WHEN `scope_specs` matches another edit in canonical `openspec/specs/<capability>/`
- THEN report overlap
#### Scenario: Remote candidate conflicts
- WHEN online preflight finds open PR edits in scoped files/directories/skills/capabilities
- THEN report PR, head branch and intersecting paths; preserve Git/GitHub state
#### Scenario: Incomplete online overlap evidence
- WHEN online query is denied/incomplete or cannot verify PR head/changed paths
- THEN report unavailable evidence; withhold clean verdict
#### Scenario: An independent remote claim is compared
- WHEN online results include own PR and independent PR renames on another claimed branch
- THEN exclude only verified own claims; compare both independent path versions to scope

### Requirement: Reconcile verified repository and checkout state
Reconciliation SHALL distinguish host-qualified queries, checkout availability and primary HEAD existence. Default to checking active briefs for local drift; exact change ID/public operator filters retain primary safety.
#### Scenario: Remote provider
- WHEN verified repo uses supported GitHub host
- THEN use its selector for issue/PR queries
#### Scenario: Unsupported remote provider
- WHEN verified provider is unsupported
- THEN leave remote verification pending; skip supported-provider queries
#### Scenario: Unborn primary checkout
- WHEN verified primary is unborn and linked worktrees exist
- THEN list linked worktrees and flag mismatched brief worktree_head
#### Scenario: Independent operators share active briefs
- WHEN exact change/public operator filter selects local work and teammate's worktree is remote-only
- THEN verify local identity; check selected worktrees for missing, orphaned or divergent custody
- AND show teammate's brief in view/recap/overlap; remote-only worktree is no drift
#### Scenario: Local safety failure
- WHEN primary is dirty, path traverses symlink/junction or selected active change lacks matching worktree/HEAD
- THEN report drift even when scoped
#### Scenario: Relevant online references
- WHEN online reconcile sees declared active brief issues/PRs and unrelated open items
- THEN verify declared repo, reference state, PR branch and applicable HEAD; flag unlinked open PRs on claimed branches without requiring global issue/PR equality

### Requirement: Report unsafe vault entries without losing findings
Vault inspection SHALL validate project keys and report tracked symlinks as structured unsafe paths.
#### Scenario: Invalid project directory name
- WHEN project key violates single-component grammar, including literal POSIX backslash
- THEN reject without treating as nested
#### Scenario: Tracked symlink
- WHEN validation finds tracked symlink
- THEN flag unsafe path and continue

### Requirement: Keep hardening portable and verifiable
CLI hardening SHALL preserve supported platforms and security baseline.
#### Scenario: Verify hardened package
- WHEN verifying changes
- THEN require wiki scripts ≤55,000 B, focused deterministic regressions, native Linux/macOS/Windows parity, zero changed-code OpenGrep findings and zero OpenGrep/skills-guard additions vs verified main
- AND align affected package/bundle version refs and inventory assertions

### Requirement: Read-only wave recommendations
Deterministic `wave-plan` SHALL offer project, driver cap, JSON, prompt and help; check open Next briefs, deps, pairwise overlap and parallel companions; recommend maximal safe disjoint waves within cap. Give stable priorities, explicit blockers and separate promotable wiki Later observations.
#### Scenario: Safe parallel wave
- WHEN eligible Next briefs have full metadata, met deps and no pairwise overlap
- THEN recommend a deterministic maximal wave within cap and identify separate wiki observations
#### Scenario: Unsafe or incomplete inputs
- WHEN a brief qualifies but no pair is safely disjoint or scope/dep metadata is incomplete
- THEN option 1 gives highest eligible sequential brief and exact overlap/missing field without guessing
#### Scenario: No eligible brief
- WHEN Next is empty or blocked
- THEN recommend none and explain why
#### Scenario: Unmet dependency
- WHEN a dep is unmet or one proposed Driver brief depends on another
- THEN exclude concurrent launch and explain blocker
#### Scenario: Read-only operation
- WHEN running any supported output/help mode, even on error
- THEN preserve briefs, issues and authoritative Git state; refresh private mirrors/caches only on online opt-in

### Requirement: Priority-aware safe wave planning
Favor eligible loop improvements in maximal disjoint waves safe for deps/overlap. Planner SHALL give actionable coarse-path decoupling hints without authority.
#### Scenario: Improvement competes with feature
- WHEN eligible loop improvement conflicts with feature
- THEN favor improvement if safely disjoint; report collision and decoupling hints

### Requirement: Structured wave handover
Planner SHALL emit compact structured handover with identities, evidence and advisory provisional hints; forbid dispatch and Git mutations.
#### Scenario: Handover requested
- WHEN requested
- THEN include recommendation and provisional hints without granting authority or waiving gates

### Requirement: Evidence-based wave recap
Wiki runtime SHALL audit retained wave verification/friction for structured recaps and scoped improvements. Explicit flags gate recap/brief writes.
#### Scenario: Friction audit without write flags
- WHEN evidence shows receipt retries, CLI/schema errors, shell startup races, near-cap events or overlaps
- THEN report metrics/candidates with evidence links; no Git/wiki writes
#### Scenario: Governance and operational observations
- WHEN audit finds governance concerns and operational friction
- THEN mark governance Later briefs human-required; pair advisory operational hints with Later candidates
#### Scenario: Missing friction log distinguishes unavailable from zero
- WHEN closed-wave verification cites missing/unreadable log
- THEN name source and report retry count unavailable
#### Scenario: Complete friction log with zero retries
- WHEN closed-wave log is complete, readable and shows zero retries
- THEN report measured zero and cite source

### Requirement: Explicit scope and path hygiene
Valid explicit `scope_paths` SHALL define path scope. Conceptual code tokens are never unresolved paths. Distinguish generic Windows env examples from concrete private AppData paths.
#### Scenario: Explicit scope and generic example
- WHEN valid `scope_paths` accompany conceptual code tokens or docs use generic Windows env variables
- THEN skip unresolved-scope or AppData flags for those tokens; still block unsafe explicit and concrete private paths

### Requirement: Minimal train invocation guidance
New train guidance SHALL link short Wave-Train invocation and retain manual resume/authority. Vault edits require authorized wiki operations.
#### Scenario: New project scaffold
- WHEN authorized wiki operation creates guidance
- THEN link short skill invocation without copying evolving rules; plain resume stays manual and guidance grants no authority
#### Scenario: Existing vault
- WHEN skill upgrade lacks vault write authority
- THEN preserve project train files

### Requirement: Record and inspect vault baseline provenance
Wiki lifecycle SHALL record portable secret-free baseline provenance and report verifiable baseline/drift offline.
#### Scenario: Initialize provenance
- WHEN clean vault init is confirmed
- THEN track skill version, deterministic baseline revision and init time with package-relative paths; exclude local absolute/host paths, usernames, hostnames and secrets
#### Scenario: Inspect and preview offline
- WHEN offline doctor/upgrade dry-run inspects vault
- THEN report recorded/installed baselines, verifiable drift and customizations; flag unknown/unavailable history without writes
#### Scenario: Legacy or invalid provenance
- WHEN provenance is absent, malformed, unverifiable or inconsistent with available evidence
- THEN report uncertainty; guide manual reconciliation without claiming verification or silently overwriting
#### Scenario: Confirm an ordinary legacy upgrade
- WHEN ordinary upgrade of manifest-only pre-provenance vault is confirmed
- THEN preserve absence of provenance even if runtime upgrades
#### Scenario: Establish a legacy baseline separately
- WHEN preview pins installed skill version and deterministic manifest/revision, checks runtime-only ownership/hashes and compares candidate paths to vault bytes
- THEN keep non-runtime starter docs (e.g. `README.md`, `_meta/voice.md`) user-owned/unmanaged even on byte match; accept acknowledged differences as preserved customizations
- AND require separate candidate confirmation, resolved runtime/evidence conflicts and locked package/ownership/vault recheck before establishment
- AND on cancellation, drift, missing evidence or snapshot changes preserve original metadata; reconcile and preview again
#### Scenario: Reconcile a customized legacy starter document
- WHEN verified clean owned runtime coexists with customized `README.md` and operator acknowledges customization and separately confirms preview
- THEN establish baseline and preserve unmanaged bytes; cancellation or unresolved runtime drift preserves original metadata
#### Scenario: Deterministic baseline revision
- WHEN filesystem enumerates identical bytes in different orders
- THEN versioned canonical manifest of `a.txt` = `alpha` + LF and `z.txt` = `zeta` + LF yields `8cb41043e24a3c74a0ed7e06e2fdb6af954132fcf5a7770bf7205227f8faa3d5`
#### Scenario: Upgrade updates provenance
- WHEN confirmed upgrade with verified provenance passes preview/source recheck
- THEN record new verified baseline and upgrade time; on failure claim no migration success

### Requirement: Guide authorized bootstrap and migration
Wiki skill SHALL ship portable executable bootstrap/migration guidance; operations guide offers copyable prompts stating authority.
#### Scenario: Bootstrap multiple projects
- WHEN following bootstrap guide
- THEN preview/confirm vault writes; cover registration, optional config, separate target preview/Operator approval and local/optional online checks
#### Scenario: Migrate a customized vault
- WHEN following upgrade guide
- THEN inspect baseline/dry-run drift; guide manual merges/checks; keep customized files, briefs, decisions and private bindings
#### Scenario: Copy a prompt
- WHEN copying either prompt
- THEN require separate vault/repo previews and Operator authorizations; display grants no writes

### Requirement: Preserve customization in baseline-aware upgrades
Lifecycle SHALL refuse unsafe upgrades and preserve content through preview/write.
#### Scenario: Modified or unowned content
- WHEN managed content is modified/unowned or path unsafe
- THEN report conflict, refuse overwrite, preserve data and guide reconciliation
#### Scenario: Changes after preview
- WHEN verified baseline, source or target drifts between preview and write
- THEN fail closed without replacing changed content or advancing provenance

### Requirement: Verify hosted wiki bootstrap assets
Static/versioned distributions SHALL ship POSIX/PowerShell installers verifying the canonical ZIP before extraction/execution.
#### Scenario: Install from Pages or a pinned release
- WHEN using default source, valid `vX.Y.Z` pin or explicit base URL on supported platform
- THEN check Node 22+/Git and stage `delivery-wiki-starter.zip` and checksums outside target
- AND require one exact SHA-256 match before private scratch extraction; delegate vault actions to canonical runtime
#### Scenario: Reject invalid prerequisites or assets
- WHEN prerequisites fail, checksum entry is missing/malformed/ambiguous, digest mismatches or ZIP paths are unsafe
- THEN report actionable failure; no target writes or downloaded execution, no extraction on absent/mismatched checksum
#### Scenario: Preview and authorize a fresh vault
- WHEN installer receives supported flags, env values or interactive settings
- THEN resolve target; show canonical init dry run, previewing Git init, hooks and first-project actions
- AND before writes require explicit confirmation/affirmative option bound to canonical init preview
- AND preserve target on dry run/refusal or if input unavailable without explicit affirmation
#### Scenario: Configure hooks and register a first project
- WHEN authorized bootstrap supplies project key, repo identity, checkout root and optional provider host
- THEN preview and delegate registration to canonical runtime; require separate onboarding authority for target
- AND set verified vault local `core.hooksPath` only if enabled and compatible
- AND reject incomplete project tuple before writes; no-hooks preserves hook config

### Requirement: Provide a canonical npm bootstrap entry point
Workflow SHALL ship self-contained Node 22+ ESM `@grewety/delivery-wiki` with `delivery-wiki` executable and exact canonical scaffold/runtime.
#### Scenario: Run the CLI from a packed tarball
- WHEN using npm on Linux/macOS/Windows
- THEN support `init`, `project-add`, `upgrade`, `doctor`, `reconcile`, `view`, `--version` and `--help`
- AND use bundled runtime without Pages, shell installers or PowerShell; hosted routes need no npm
#### Scenario: Match the hosted and native scaffolds
- WHEN hosted installers and npm preview or initialize equivalent fresh vaults
- THEN use canonical preview, confirmation, exclusive creation and ignored `_meta/local.md`; reject unsafe paths/collisions
- AND identical accepted inputs/clocks yield byte-identical vaults and provenance via hosted/npm/standalone

### Requirement: Give each wiki onboarding topic a canonical owner
Repo SHALL document bootstrap routes; wiki skill keeps standalone portable workflow.
#### Scenario: Choose a bootstrap route and continue onboarding
- WHEN reader starts at repo README
- THEN offer shell/PowerShell/npm quick starts, download-and-inspect and `project-add`, `doctor`, `reconcile`
- AND getting-started owns staged onboarding; operations owns coordination/authority; wiki runbook owns flags, preview/confirmation, upgrades, baseline establishment and offline checks
- AND keep package-relative guidance, checked examples and pins matching wiki skill/bundle versions
- AND distinguish local verification and live publication by evidence

### Requirement: Verify portable wiki checkout identity
Wiki SHALL equate canonical Windows aliases, distinguish access denial from repo mismatch and retain both move endpoints through bounded transient rename retries.
#### Scenario: Equivalent registered paths
- WHEN Git/OS differ on Windows drive case, separators or equivalent 8.3/long paths
- THEN accept canonical equivalence; refuse symlink/junction traversal
- AND accept short/long equivalence from Git or private binding; verify Git root and expected origin
#### Scenario: Equivalent registered path during project registration
- WHEN registering via a Windows 8.3 vault alias or equivalent checkout alias
- THEN refuse self-binding; accept equivalent existing project binding
- AND idempotent registration preserves private binding bytes
#### Scenario: Denied access
- WHEN filesystem or Git inspection denies access to bound checkout
- THEN report access denial without claiming identity mismatch
#### Scenario: Transient or persistent rename failure
- WHEN untracked wiki move hits transient Windows EPERM, EBUSY or EACCES
- THEN bound retries, retain collision checks and atomic replacement; report persistent failure without claiming completion

### Requirement: Diagnose pre-dispatch readiness offline
Doctor SHALL flag missing Git author identity/deps and distinguish offline auth skip from online checks. Opt-in readiness lint flags unusable scope and unsequenced Next skill/capability overlaps.
#### Scenario: Fresh host
- WHEN effective Git author name/email unset or declared deps lack `node_modules`
- THEN flag missing identity or dependency installation before dispatch
#### Scenario: Conflicting next briefs
- WHEN doctor/wave-plan readiness lint finds dependency-independent Next briefs overlapping on skill/capability
- THEN warn with pair and overlap
- AND distinguish absent path from declared new file under existing parent
#### Scenario: Shared category file
- WHEN otherwise disjoint Next briefs share a category file (e.g. `skills/<domain>/AGENTS.md`)
- THEN treat as file; no skill package overlap
#### Scenario: No online opt-in
- WHEN reconcile/doctor/overlap-check runs without online opt-in
- THEN make zero network calls; doctor skips `gh`, reports auth skipped and suggests `--online`
#### Scenario: Offline baseline object is missing
- WHEN offline partial-clone doctor lacks tracked baseline blob
- THEN report unverifiable baseline without Git transport
#### Scenario: Requested GitHub authentication check
- WHEN doctor runs with `--online`
- THEN report `gh auth status` success or actionable failure/startup warning
#### Scenario: Online option discoverability
- WHEN requesting doctor/reconcile help
- THEN show `--online` in usage

### Requirement: Distinguish machine paths from prose
Wiki hygiene SHALL flag machine-local absolute paths and allow slash-separated prose.
#### Scenario: Prose and paths
- WHEN a checked doc contains `client/home/settings` prose and an absolute user/home/mount path
- THEN flag absolute path; allow prose

### Requirement: Coordinate parallel changes through Git
Guide SHALL cover change worktrees, clean primary and lane/companion rebases on verified Git evidence. Issues/PRs are observations; OpenSpec tasks alone own progress.
#### Scenario: Concurrent wiki lane updates
- WHEN operators move/ship disjoint briefs against shared remote
- THEN refresh/rebase before lane edits; use expected Git HEAD to detect stale updates and halt on ambiguous conflicts before either claims success

### Requirement: Protected brief claim leases
Wiki SHALL store public-identity claim records/authors/committers on canonical wiki remote `refs/heads/claims` at `claims/<change_id>/<epoch>-<nonce>-<seq>.json`; highest `(epoch, seq)` wins.
#### Scenario: Verify protection
- WHEN preparing claim write or checking protection online
- THEN via `gh api` verify `protected: true`, rulesets `target: branch`, `enforcement: active`, matching `conditions.ref_name.include/exclude`, effective `deletion`/`non_fast_forward`, no required checks/PRs, `bypass_actors: []`, `current_user_can_bypass: never`
- AND return `pending-unverifiable` for non-GitHub remotes or incomplete evidence
#### Scenario: An append competes for the ledger tip
- WHEN acquire/renew/steal/revoke/release/GC loses remote append CAS
- THEN jitter within retry bounds only if change path is unchanged; same-change contention is `claim-lost`
- AND retain all records and terminal events
#### Scenario: A holder resumes after a lost acknowledgment
- WHEN replaying private Git common-directory checkpoint and exact nonce/epoch
- THEN adopt uncertain push only when observed tip equals pending OID
- AND audit intervening change commits; foreign append, rewrite or missing held record yields `claim-lost`
#### Scenario: A lease is observed or renewed
- WHEN validating record or renewing eligible state under unchanged custody
- THEN enforce schema, timestamp order and versioned TTLs: 2h working/publication, ≤24h blocked
- AND use independent remote clock with 15min skew and explicit override if missing; Supervisor checks at least every 30min; failed renewals stay at risk until expiry
#### Scenario: A claim needs recovery
- WHEN claim expires in Now/after unpublished shipment, is revoked or ends in Now with push/open PR
- THEN require operator card tied to observed OID, successor, branch and PR evidence
- AND log/recover pushed state, reuse open PRs and rebuild local evidence
- AND automatically replace only expired Parked/Later/Next leases with no work in flight and log it

### Requirement: Roster-backed custody and publication
Wiki SHALL verify roster handles/brief owner on canonical default branch. Supervisor renews for holder; Drivers lack claim authority.
#### Scenario: Ownership or lane changes
- WHEN creating/moving/shipping a brief or changing owner
- THEN roster-check new owners, bar direct Next/Now creation and gate moves/ship on live matching custody and existing local CAS
- AND exempt Shipped/unowned Later from owner validation; require operator-confirmed bootstrap to leave Later
- AND `wiki-check`/pre-commit compare staged/working owners to `git show <shared-ref>:<path>`; require verified matching custody or bound operator card
#### Scenario: Dependencies and publication change
- WHEN checking claim admission, promotion, shipment or dependent dispatch
- THEN traverse transitive deps; require valid shipped brief on shared main, verified merges or verified explicit absence of declared PRs, and shipped commit reachable on target default branch
- AND keep missing/duplicate/cyclic/unverifiable evidence pending; verified regression is `dependency-blocked`; allow renew/release
- AND remain `publication-pending` until verified publication; refuse claims for published work
#### Scenario: An authorized publication is imminent
- WHEN wiki/product push or PR merge is imminent
- THEN recheck custody/deps online immediately; refuse lost or unverifiable custody

### Requirement: Claim observations and refusals
Expose `brief-claim` and canonical remote's single-branch mirror with explicit coverage/time. Online paths SHALL use a separate networked runner.
#### Scenario: Read commands inspect custody
- WHEN running reconcile/doctor/overlap-check/recap/wave-plan
- THEN default to mirrors; refresh only on online opt-in; ledger/target publication evidence is fresh for 15min
- AND distinguish fresh absence/incomplete evidence, report foreign path appends, mark stale recaps, exclude live foreign claims and report expired wave claims
#### Scenario: A command refuses
- WHEN ordered admission or CAS-loss readback refuses
- THEN return `already-published` 1 for publication verified before admission; otherwise applicable code `claimed` 2, `foreign-claim` 3, `owner-mismatch` 4, `pending-unverifiable` 5, `dependency-blocked` 6, `ttl-invalid` 7, `cas-conflict` 8, `claim-lost` 9 or `needs-operator-card` 10
- AND preserve briefs, commits and ledger

### Requirement: Ship a complete modular wiki runtime
Ship all internal modules in skill, npm and starter vault. Runtime scripts SHALL be <46,000 bytes each and wiki skill ≤35 files.
#### Scenario: Exercise a packaged runtime
- WHEN initializing from supported distribution and running wiki commands
- THEN include all extracted modules; preserve flags, output, exit codes and path validation
#### Scenario: Preview an upgrade from the previous runtime inventory
- WHEN verified vault uses prior inventory
- THEN recognize prior inventory and preview new modules as managed additions
- AND reconcile unowned conflicts before writes
