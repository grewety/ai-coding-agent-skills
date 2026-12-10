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
Scaffold SHALL manage lanes/derived views/voice/private settings/navigation; keep user content/untracked local values
#### Scenario: New project vault
- WHEN operator selects empty vault root/project
- THEN scaffold index.md, derived hot.md/log.md, _meta/voice.md, ignored _meta/local.md, `projects/<repo>/{PROJECT,TRAIN}.md`, project lanes, navigable decisions/runbooks, monthly logs; synthetic tracked Markdown examples/navigation, no private paths
#### Scenario: Existing or public vault
- WHEN expected file exists
- THEN keep unrelated files, flag overwrite conflicts; verify ignored/untracked _meta/local.md pre-write. Tracked content/templates omit personal paths/credentials/runtime pins

### Requirement: Discover the linked wiki and repository
Both roots SHALL use portable AGENTS.md, track portable instructions/IDs only, verify ignored _meta/local.md reciprocity pre-intake
#### Scenario: Start intake from either root
- WHEN authorized wiki/opted-in repo intake
- THEN check canonical peer root/project registration/reciprocal pointers; same notes/lane/brief flow; reuse matches
#### Scenario: Untrusted or conflicting discovery
- WHEN missing/stale/tracked pointer or peer repo/project conflict
- THEN keep roots, verify pre-write; no pointer-derived authority/execution

### Requirement: Keep release lanes and stable brief identity
1-page `briefs/{now,next,later,parked}` & `briefs/shipped/YYYY-MM` SHALL keep lowercase ULID name through move/proposal/issue/shipment
#### Scenario: Create and move a brief
- WHEN operator authors readable-slug brief
- THEN trusted OpenSpec namer once; exclusively create `briefs/<lane>/<change_id>.md`: stable ID/lane/status/stage/null github_issue/prs/next_action/worktree_head/updated; moves/retries keep ID/lane agreement
#### Scenario: Propose from a brief
- WHEN authorized new pre-minted ID proposal
- THEN check filename/frontmatter/ULID, reject active/archive conflicts; pass exact name, bind verified issue on readback (null pending); halt on ID/issue conflict

### Requirement: Distil verified closeout
Wiki SHALL verify integration/receipt/archive, keep ID, stamp shipment, promote only durable decisions. OpenSpec keeps progress/specs/evidence
#### Scenario: Verified release
- WHEN immutable closeout proves exact ID/commit/receipt/archive
- THEN set shipped/date/commit/receipt SHA-256; move to `briefs/shipped/YYYY-MM/<change_id>.md`; update derived dashboards, warranted durable decisions in decisions/
#### Scenario: Repeated or interrupted closeout
- WHEN replay/resume closeout
- THEN reconcile proved placement/frontmatter; no duplicate briefs/ship entries/logs
#### Scenario: Stale or conflicting closeout evidence
- WHEN absent/changed receipt/integration or archive conflict
- THEN keep active brief/history; report discrepancy pre-completion claim

### Requirement: Reviewable Change Brief template
Portable template SHALL use provable outcomes/bounds, standard frontmatter, stable ID
#### Scenario: Author a brief for planning review
- WHEN via bundled template
- THEN fail-closed option, hard invariants vs adaptable legacy assumptions, separate plan/execution acceptance, native task/evidence links; only needed safety/authority mechanisms

### Requirement: Document vault tooling and hygiene
Guide SHALL cover compatible CLI, read-only views/checks, ID-safe writes, static dashboards/tracked hygiene. Native OpenSpec tasks alone track progress
#### Scenario: Operate the vault from a terminal
- WHEN brief-new/brief-move/brief-ship/log-new
- THEN write authority/ID/evidence needs/read-only view/recap/reconcile/doctor; reconcile pre-governance
#### Scenario: Verify tracked hygiene
- WHEN documented wiki-check pre-ship/template acceptance
- THEN check filename/frontmatter, uniqueness/placement, ship proof, links, Dataview shape/tracked hygiene

### Requirement: Route documentation by intent
Wiki/repo contributor templates SHALL route commit-coupled product docs/cross-project operations; numbered Decision Cards for conflicts
#### Scenario: Placement conflicts with the request or the intended outcome
- WHEN ambiguous/intent-conflicting placement
- THEN explain trade-off; get decision pre-cross-scope edits

### Requirement: Package the vault lifecycle
Wiki SHALL ship portable runtime/hook, previewable init/project-add/upgrade
#### Scenario: Initialize a vault
- WHEN clean init
- THEN create README/contributor instructions/index/hot/log views/glossary/voice/private settings/wiki project/runbooks/scripts/hook; set hooks; pass strict checks; doctor shows Windows long-path config
#### Scenario: Register two projects
- WHEN adding distinct slugs: repo IDs/absolute roots
- THEN each index/train/lanes, trains in hot, private bindings, run doctor/reconcile; separate target preview, no silent edits
#### Scenario: Preview, conflict or repeat
- WHEN preview/existing files/repeat
- THEN preview writes; keep unrelated content; existing instructions/project/tracked edits only on explicit per-root confirmation; bar unsafe paths/ID conflicts, matching repeats idempotent
#### Scenario: Upgrade an existing vault
- WHEN vault upgrade
- THEN preview/refresh runtime/adapter runbooks; keep projects/decisions/logs/private settings
#### Scenario: Optional tools unavailable
- WHEN no gh/optional reviewer CLI
- THEN safe offline scaffold; doctor/reconcile flag unavailable steps; no remote proof claim

### Requirement: Preserve private bindings across platforms
Runtime SHALL support native absolute Linux/macOS/Windows paths; private values untracked
#### Scenario: Local paths and hygiene
- WHEN project registration/check
- THEN accept drive/UNC; before writes verify ignored/untracked _meta/local.md; flag tracked home/profile/AppData paths; bar ambiguous/unsafe/mismatched bindings
#### Scenario: Transient rename failure
- WHEN transient vault rename EPERM/EBUSY
- THEN bound retries; report exhaustion, no completion

### Requirement: Distribute a matching starter vault
Build SHALL package canonical scaffolder as delivery-wiki-starter.zip
#### Scenario: Build and compare starter
- WHEN build
- THEN advertise ZIP; clean extraction matches clean scaffold; no private paths/credentials/profile state

### Requirement: Explain progressive onboarding
Starter/guide SHALL orient humans/agents to repo/shared wiki/private records & separate stage grants
#### Scenario: Navigate and choose a stage
- WHEN starter README/getting-started
- THEN <250-word intro, architecture/delivery/routing diagrams, relative Markdown links, copyable single-repo setup/optional multi-project wiki/reviewer qualification prompts mandating per-root preview/confirmation; explain intent-first routing/link details
#### Scenario: Check navigation and authority
- WHEN strict static starter doc check
- THEN verify relative Markdown/change-ID wikilinks; only OpenSpec tasks own mutable task state

### Requirement: Preserve checked scaffold content
Lifecycle writes SHALL check repo ID, keep concurrent edits; migrations keep project customizations
#### Scenario: Snapshot changes before mutation
- WHEN checked init snapshot or verified upgrade manifest/source hashes drift pre-locked write
- THEN deterministic error; keep edits through write; proven atomic conditional replace only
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
- THEN keep custom PROJECT.md/TRAIN.md bytes

### Requirement: Detect overlapping work against verified identity
Overlap SHALL verify ID/all verified matching proposals incl. canonical spec paths; opt-in online compares open PRs/head branches vs scope
#### Scenario: Project identity missing or inconsistent
- WHEN PROJECT.md/repo field absent/binding conflict
- THEN reject; no vault-only fallback
#### Scenario: Multiple matching worktrees
- WHEN proved worktrees disagree on proposal
- THEN reject or need explicit authoritative pick; order grants no authority
#### Scenario: Spec scope and path scope overlap
- WHEN scope_specs overlaps `openspec/specs/<capability>/` edit
- THEN report overlap
#### Scenario: Remote candidate conflicts
- WHEN online preflight finds open PR edits in file/dir/skill/capability scope
- THEN report PR/head branch/overlap paths; Git/GitHub unchanged
#### Scenario: Incomplete online overlap evidence
- WHEN online query denied/partial or PR head/changed paths unverifiable
- THEN flag missing proof; withhold clean verdict
#### Scenario: An independent remote claim is compared
- WHEN online own PR & independent PR renames on another claimed branch
- THEN exclude only proved own claims; scope-check both versions of independent paths

### Requirement: Reconcile verified repository and checkout state
Reconcile SHALL distinguish host-qualified queries, checkout availability, primary HEAD existence. Default local active-brief drift; exact ID/public operator filters keep primary safe
#### Scenario: Remote provider
- WHEN supported GitHub host proved
- THEN host selector for issue/PR queries
#### Scenario: Unsupported remote provider
- WHEN unsupported provider verified
- THEN remote proof pending; skip supported-provider queries
#### Scenario: Unborn primary checkout
- WHEN verified unborn primary has linked worktrees
- THEN list worktrees; flag worktree_head mismatch
#### Scenario: Independent operators share active briefs
- WHEN exact change/public operator filter selects local work; remote-only teammate worktree
- THEN verify local ID, check selected worktrees for missing/orphaned/divergent custody. Teammate brief in view/recap/overlap; remote-only isn't drift
#### Scenario: Local safety failure
- WHEN dirty primary, symlink/junction traversal or active selection lacks matching worktree/HEAD
- THEN flag drift despite filter
#### Scenario: Relevant online references
- WHEN online reconcile finds declared active-brief refs & unrelated issues/PRs
- THEN verify declared repo/ref state/PR branch/relevant HEAD; flag unlinked open PRs on claimed branches; no global issue/PR equality required

### Requirement: Report unsafe vault entries without losing findings
Vault inspection SHALL validate project keys, report tracked symlinks as structured unsafe paths
#### Scenario: Invalid project directory name
- WHEN invalid one-component key incl. POSIX backslash literal
- THEN reject; no nesting
#### Scenario: Tracked symlink
- WHEN symlink tracked
- THEN flag unsafe path; continue

### Requirement: Keep hardening portable and verifiable
CLI hardening SHALL keep platform support/security baseline
#### Scenario: Verify hardened package
- WHEN checking changes
- THEN scripts ≤55,000 B, focused deterministic regressions, native Linux/macOS/Windows parity, zero changed-code OpenGrep findings/zero OpenGrep & skills-guard additions vs verified main; sync affected package/bundle version refs/inventory assertions

### Requirement: Read-only wave recommendations
Deterministic wave-plan SHALL offer project/Driver cap/JSON/prompt/help; check open Next/deps/pairwise overlap/parallel companions; recommend maximal safe disjoint capped waves; stable priorities/exact blockers/separate promotable wiki Later observations
#### Scenario: Safe parallel wave
- WHEN eligible Next: full metadata, met deps, no pairwise overlap
- THEN recommend wave/separate observations per wave-plan rule
#### Scenario: Unsafe or incomplete inputs
- WHEN eligible brief lacks safe pair/partial scope/dep metadata
- THEN option 1: top eligible sequential brief + exact overlap/missing field; no guesses
#### Scenario: No eligible brief
- WHEN Next empty/blocked
- THEN reason only
#### Scenario: Unmet dependency
- WHEN unmet dep incl. between proposed Driver briefs
- THEN block concurrent launch; state blocker
#### Scenario: Read-only operation
- WHEN supported mode/help even on error
- THEN keep briefs/issues/authoritative Git; private mirror/cache refresh only online opt-in

### Requirement: Priority-aware safe wave planning
Favor eligible loop improvements in maximal deps/overlap-safe disjoint waves. Planner SHALL give actionable coarse-path decoupling hints, no authority
#### Scenario: Improvement competes with feature
- WHEN eligible loop improvement conflicts with feature
- THEN favor improvement if safely disjoint; report conflict/decoupling hints

### Requirement: Structured wave handover
Planner SHALL emit compact structured handover: IDs/evidence/provisional advisory hints; no dispatch/Git mutation
#### Scenario: Handover requested
- WHEN requested
- THEN recommendation/provisional hints; no authority/waivers

### Requirement: Evidence-based wave recap
Wiki runtime SHALL audit kept verification/friction for structured recaps/scoped improvements; recap/brief writes need explicit flags
#### Scenario: Friction audit without write flags
- WHEN evidenced receipt retries/CLI/schema errors/shell startup races/near-cap events/overlaps
- THEN evidence-linked metrics/candidates; no Git/wiki writes
#### Scenario: Governance and operational observations
- WHEN audit finds governance concerns/operational friction
- THEN human-required governance Later briefs; pair advisory operational hints/Later candidates
#### Scenario: Missing friction log distinguishes unavailable from zero
- WHEN cited closed-wave log missing/unreadable
- THEN cite source; retry count unavailable
#### Scenario: Complete friction log with zero retries
- WHEN complete readable closed-wave log: zero retries
- THEN measured zero + source

### Requirement: Explicit scope and path hygiene
Valid explicit scope_paths SHALL define path scope; conceptual code tokens aren't unresolved paths. Distinguish generic Windows env/concrete private AppData paths
#### Scenario: Explicit scope and generic example
- WHEN valid scope_paths with conceptual tokens or generic Windows env in docs
- THEN skip those unresolved-scope/AppData flags; still block unsafe explicit/concrete private paths

### Requirement: Minimal train invocation guidance
New train guidance SHALL link short Wave-Train invocation, keep manual resume/authority; vault edits need authorized wiki ops
#### Scenario: New project scaffold
- WHEN authorized wiki scaffolding
- THEN link short skill invocation without copying evolving rules; plain resume manual; no authority
#### Scenario: Existing vault
- WHEN upgrade lacks vault write grant
- THEN keep project train files

### Requirement: Record and inspect vault baseline provenance
Wiki lifecycle SHALL record portable secret-free baseline provenance, report provable baseline/drift offline
#### Scenario: Initialize provenance
- WHEN confirmed clean init
- THEN record skill version/deterministic baseline revision/init time, package-relative paths. No absolute local/host paths/usernames/hostnames/secrets
#### Scenario: Inspect and preview offline
- WHEN offline doctor/upgrade dry-run inspects vault
- THEN report recorded/installed baselines, proved drift/customizations, unknown/unavailable history; no writes
#### Scenario: Legacy or invalid provenance
- WHEN absent/bad/unverifiable provenance or evidence conflict
- THEN show uncertainty; guide manual reconciliation, no verification claim/silent overwrite
#### Scenario: Confirm an ordinary legacy upgrade
- WHEN confirmed manifest-only pre-provenance upgrade
- THEN upgrade runtime; provenance stays absent
#### Scenario: Establish a legacy baseline separately
- WHEN preview pins installed skill version/deterministic manifest/revision, checks runtime-only ownership/hashes/candidate paths vs vault bytes
- THEN non-runtime starters (e.g. README.md/_meta/voice.md) stay unmanaged/user-owned even on byte match; preserve acknowledged customizations. Need separate candidate confirmation/resolved runtime & evidence conflicts/locked package/ownership/vault recheck. Cancel/drift/missing evidence/snapshot change: keep metadata, reconcile/re-preview
#### Scenario: Reconcile a customized legacy starter document
- WHEN proved clean owned runtime, acknowledged README.md changes & separate preview confirmation
- THEN establish baseline; keep unmanaged bytes; cancellation/unresolved runtime drift keeps original metadata
#### Scenario: Deterministic baseline revision
- WHEN identical bytes, varied FS enumeration
- THEN versioned canonical manifest a.txt = alpha + LF, z.txt = zeta + LF yields 8cb41043e24a3c74a0ed7e06e2fdb6af954132fcf5a7770bf7205227f8faa3d5
#### Scenario: Upgrade updates provenance
- WHEN confirmed upgrade, proved provenance, passing preview/source recheck
- THEN record new proved baseline/upgrade time; no migration success claim on failure

### Requirement: Guide authorized bootstrap and migration
Wiki skill SHALL ship portable executable bootstrap/migration guidance; operations guide: copyable prompts stating authority
#### Scenario: Bootstrap multiple projects
- WHEN via bootstrap guide
- THEN vault write preview/confirmation, registration/optional config, separate target preview/Operator approval, local/optional online checks
#### Scenario: Migrate a customized vault
- WHEN via upgrade guide
- THEN check baseline/dry-run drift; guide manual merges/checks; keep custom files/briefs/decisions/private bindings
#### Scenario: Copy a prompt
- WHEN copying either prompt
- THEN separate vault/repo previews/Operator grants; display grants no writes

### Requirement: Preserve customization in baseline-aware upgrades
Lifecycle SHALL refuse unsafe upgrades, keep content across preview/write
#### Scenario: Modified or unowned content
- WHEN modified/unowned managed content/unsafe path
- THEN flag conflict; refuse overwrite, keep data, guide reconciliation
#### Scenario: Changes after preview
- WHEN proved baseline/source/target drifts post-preview/pre-write
- THEN fail closed; no changed content replace or provenance advance

### Requirement: Verify hosted wiki bootstrap assets
Static/versioned distributions SHALL ship POSIX/PowerShell installers checking canonical ZIP pre-extraction/execution
#### Scenario: Install from Pages or a pinned release
- WHEN supported platform, default source/valid vX.Y.Z pin/explicit base URL
- THEN Node 22+/Git check; stage delivery-wiki-starter.zip/checksums off-target; require one exact SHA-256 match pre-extraction in private scratch; canonical vault runtime acts
#### Scenario: Reject invalid prerequisites or assets
- WHEN bad prerequisites, missing/bad/ambiguous checksum entry, digest mismatch or unsafe ZIP path
- THEN actionable error; no target writes/downloaded execution; no extraction on absent/mismatched checksum
#### Scenario: Preview and authorize a fresh vault
- WHEN supported flags/env/interactive settings
- THEN resolve target; canonical init dry-run preview: Git init/hooks/first project. Pre-write: preview-bound explicit consent/affirmative option. Keep target on dry run/refusal/absent input without affirmation
#### Scenario: Configure hooks and register a first project
- WHEN authorized bootstrap: project key/repo ID/checkout root, optional provider host
- THEN canonical runtime previews/registers; separate target onboarding grant. Proved vault-local core.hooksPath only if enabled/compatible; bar incomplete tuple pre-write; no-hooks keeps hook config

### Requirement: Provide a canonical npm bootstrap entry point
Workflow SHALL ship self-contained Node 22+ ESM @grewety/delivery-wiki with delivery-wiki executable/exact canonical scaffold/runtime
#### Scenario: Run the CLI from a packed tarball
- WHEN Linux/macOS/Windows npm
- THEN support init/project-add/upgrade/doctor/reconcile/view/--version/--help; bundled runtime needs no Pages/shell installer/PowerShell; hosted routes npm-free
#### Scenario: Match the hosted and native scaffolds
- WHEN hosted installers/npm preview/init equivalent fresh vaults
- THEN canonical preview/confirmation/exclusive creation, ignored _meta/local.md, no unsafe paths/collisions. Matching accepted inputs/clocks yield byte-identical hosted/npm/standalone vaults/provenance

### Requirement: Give each wiki onboarding topic a canonical owner
Repo SHALL document bootstrap routes; wiki skill owns portable standalone workflow
#### Scenario: Choose a bootstrap route and continue onboarding
- WHEN repo README entry
- THEN shell/PowerShell/npm quick starts, download-and-inspect/project-add/doctor/reconcile. Getting-started: stages; operations: coordination/authority; wiki runbook: flags/preview/confirmation/upgrades/baseline setup/offline checks. Sync package-relative guidance/checked examples/wiki skill/bundle pins; distinguish local checks/live publication evidence

### Requirement: Verify portable wiki checkout identity
Wiki SHALL equate canonical Windows aliases, separate access denial/repo mismatch, keep both endpoints on bounded transient rename retries
#### Scenario: Equivalent registered paths
- WHEN Windows Git/OS differ by drive case/separators/8.3 vs long paths
- THEN accept canonical equivalence incl. Git/binding short/long paths; bar link/junction traversal; check Git root/expected origin
#### Scenario: Equivalent registered path during project registration
- WHEN Windows 8.3 vault/equivalent checkout alias registration
- THEN bar self-binding, accept equivalent binding idempotently; keep private binding bytes
#### Scenario: Denied access
- WHEN FS/Git denies bound checkout access
- THEN report denial, no mismatch claim
#### Scenario: Transient or persistent rename failure
- WHEN transient Windows EPERM/EBUSY/EACCES on untracked move
- THEN bound retries; keep collision checks/atomic replace; report persistent failure, no completion claim

### Requirement: Diagnose pre-dispatch readiness offline
Doctor SHALL flag missing Git author ID/deps, separate offline auth skip/online checks. Opt-in readiness lint flags unusable scope/unsequenced Next skill/capability overlap
#### Scenario: Fresh host
- WHEN effective Git name/email unset or declared deps lack node_modules
- THEN flag missing ID/deps pre-dispatch
#### Scenario: Conflicting next briefs
- WHEN doctor/wave-plan lint finds dep-independent Next skill/capability overlap
- THEN warn with pair/overlap; separate absent path from declared new file with existing parent
#### Scenario: Shared category file
- WHEN disjoint Next briefs share category file (e.g. `skills/<domain>/AGENTS.md`)
- THEN file overlap only, no skill package overlap
#### Scenario: No online opt-in
- WHEN no online opt-in for reconcile/doctor/overlap-check
- THEN no network; doctor skips gh, reports auth skip, suggests --online
#### Scenario: Offline baseline object is missing
- WHEN offline partial-clone doctor lacks tracked baseline blob
- THEN unverifiable baseline; no Git transport
#### Scenario: Requested GitHub authentication check
- WHEN doctor --online
- THEN gh auth status success or actionable error/startup warning
#### Scenario: Online option discoverability
- WHEN doctor/reconcile help
- THEN usage lists --online

### Requirement: Distinguish machine paths from prose
Wiki hygiene SHALL flag machine-local absolute paths, allow slash-separated prose
#### Scenario: Prose and paths
- WHEN doc: client/home/settings prose & absolute user/home/mount path
- THEN flag only absolute path

### Requirement: Coordinate parallel changes through Git
Guide SHALL cover change worktrees/clean primary/Git-proved lane/companion rebases. Issues/PRs are observations; OpenSpec tasks alone track progress
#### Scenario: Concurrent wiki lane updates
- WHEN disjoint brief moves/shipments against shared remote
- THEN refresh/rebase pre-lane edit; expected HEAD detects stale updates; stop ambiguity before either claims success

### Requirement: Protected brief claim leases
Wiki SHALL store public-identity claim records/authors/committers at `claims/<change_id>/<epoch>-<nonce>-<seq>.json` on canonical wiki remote refs/heads/claims; highest (epoch, seq) wins
#### Scenario: Verify protection
- WHEN claim pre-write/online protection check
- THEN gh api verifies protected:true, `target: branch`, `enforcement: active` rulesets, matching conditions.ref_name.include/exclude, effective deletion/non_fast_forward, no required checks/PRs, bypass_actors:[], current_user_can_bypass:never; non-GitHub/incomplete proof: pending-unverifiable
#### Scenario: An append competes for the ledger tip
- WHEN acquire/renew/steal/revoke/release/GC loses remote append CAS
- THEN bounded jitter retry only on unchanged change path; same-change contention claim-lost; keep records/terminal events
#### Scenario: A holder resumes after a lost acknowledgment
- WHEN private Git common-dir checkpoint replay, exact nonce/epoch
- THEN adopt uncertain push only on observed tip/pending OID match; audit intervening change commits; foreign append/rewrite/missing held record: claim-lost
#### Scenario: A lease is observed or renewed
- WHEN record check/eligible renewal, custody unchanged
- THEN enforce schema/time order/versioned TTLs: 2h working/publication, ≤24h blocked; independent remote clock/15min skew/explicit override if missing. Supervisor checks ≤30m apart; failed renewals at risk until expiry
#### Scenario: A claim needs recovery
- WHEN claim expires in Now/after unpublished shipment, revoked or ends in Now with push/open PR
- THEN require operator card bound to observed OID/successor/branch/PR; log/recover pushes, reuse open PRs, rebuild local proof; auto-replace/log only expired Parked/Later/Next leases without in-flight work

### Requirement: Roster-backed custody and publication
Wiki SHALL verify roster handles/brief owner on canonical default branch; Supervisor renews for holder; no Driver claim authority
#### Scenario: Ownership or lane changes
- WHEN brief creation/move/shipment/owner change
- THEN roster-check new owners; bar direct Next/Now creation; moves/ship need live matching custody/local CAS. Skip owner check Shipped/unowned Later; leaving Later needs operator-confirmed bootstrap. wiki-check/pre-commit compare staged/working owners to `git show <shared-ref>:<path>`; proved matching custody or bound operator card required
#### Scenario: Dependencies and publication change
- WHEN claim admission/promotion/shipment/dependent dispatch
- THEN transitive deps need valid shipped brief on shared main, proved merges or proved explicit absence of declared PRs, shipped commit reachable on target default branch. Missing/duplicate/cyclic/unverifiable proof pending, proved regression dependency-blocked; allow renew/release. publication-pending until proved publication; refuse published-work claims
#### Scenario: An authorized publication is imminent
- WHEN imminent wiki/product push/PR merge
- THEN online custody/deps recheck now; refuse lost/unverifiable custody

### Requirement: Claim observations and refusals
Expose brief-claim & canonical remote's single-branch mirror: explicit coverage/time. Online paths SHALL use separate networked runner
#### Scenario: Read commands inspect custody
- WHEN reconcile/doctor/overlap-check/recap/wave-plan
- THEN default mirrors; refresh only online opt-in; ledger/target proof fresh 15min. Separate fresh absence/partial evidence; report foreign path appends/expired wave claims; flag stale recaps; exclude live foreign claims
#### Scenario: A command refuses
- WHEN ordered admission/CAS-loss readback refuses
- THEN proved pre-admission publication: already-published 1; else claimed 2, foreign-claim 3, owner-mismatch 4, pending-unverifiable 5, dependency-blocked 6, ttl-invalid 7, cas-conflict 8, claim-lost 9 or needs-operator-card 10. Keep briefs/commits/ledger

### Requirement: Ship a complete modular wiki runtime
Include all internal modules in skill/npm/starter vault. Scripts SHALL be <46,000 B each; wiki skill ≤35 files
#### Scenario: Exercise a packaged runtime
- WHEN supported distribution init then wiki command
- THEN all extracted modules; keep flags/output/exit codes/path validation
#### Scenario: Preview an upgrade from the previous runtime inventory
- WHEN proved vault has prior inventory
- THEN recognize it, preview added managed modules, reconcile unowned conflicts pre-write

### Requirement: Offline host discovery
Wiki/npm CLIs SHALL report versioned local inventory: tools/multiplexers/SSH agent presence, registered projects, standalone defaults, private-note compliance/verification. Read-only/offline, bounded direct version commands, sanitized host config summary only
#### Scenario: Inspect a local vault
- WHEN operator requests env-probe --json
- THEN schema v1, null workspace/per-project worktree policy; no bindings from tracked/linked private notes; report version-proved Worktrunk/Herdr plugin presence, skip WindowsApps aliases

### Requirement: Agent-guided private onboarding
Wiki package SHALL guide proposals via observed capabilities, keep binding frontmatter, obtain proposed body approval, recheck ignore/index/path safety pre-write
#### Scenario: Review an onboarding proposal
- WHEN agent proposes private-note edit
- THEN pre-write show operator diff/missing capabilities/pending verification

### Requirement: Configuration overview
Wiki CLI SHALL summarize config after confirmed init, detail on demand: provenance/hooks/project pointers/local env/note compliance/optional workspaces/offline verification
#### Scenario: Finish initializing a vault
- WHEN approved init writes
- THEN concise Configuration Overview Report + detail command

### Requirement: Optional workspace onboarding
Version 1 inventory SHALL show bounded read-only Orca/Herdr observations/product worktree policy. Setup needs operator opt-in, separate target confirmation
#### Scenario: An optional runtime is unavailable
- WHEN optional runtime absent/offline/inaccessible
- THEN vault/project evidence; keep runtime state
#### Scenario: An operator chooses workspace setup
- WHEN operator opts in after private binding review
- THEN keep wiki primary; preview each product owner/hook pre-target edit

### Requirement: Private portfolio scheduling
Portfolio planning SHALL rank urgency/loop priority/dispatch staleness; broken main CI: prioritize only marked recovery. Global cap counts Now briefs; keep same-repo overlap checks. Private rolling budgets warn/pause; consecutive failures quarantine until reset/pass
#### Scenario: An affected project is isolated
- WHEN invalid ledger/paused/quarantined project
- THEN exclude affected work; plan healthy repos read-only

### Requirement: Offline portfolio observations
Wiki SHALL check pause/checkout/budgets/circuits pre-advice on eligible Next dispatch. Idle: measure/dedupe deterministic signals; only explicit bounded writes MAY stage qualifiers in Later. Digest SHALL show shipped IDs/measured deltas/budgets/circuits/pending decisions, no private text
#### Scenario: An idle scheduler reads the heartbeat
- WHEN no eligible Next brief
- THEN heartbeat no-op, zero model calls; explicit online authority for network reads
#### Scenario: An operator requests a digest
- WHEN daily/weekly observation request
- THEN stdout ledger; dated vault log only with explicit write authority

### Requirement: Trusted public GitHub issue intake

The wiki SHALL offer read-only offline replay and opt-in live public GitHub
intake. It SHALL validate the project's approver account pins and require a
trusted current label event or unedited approval comment at or after the
latest issue edit. A supplied hash prefix SHALL match the canonical title
and body SHA-256. Issue text SHALL appear only as sanitized display data.

#### Scenario: Approve an actionable issue

- **WHEN** a pinned maintainer approves an open actionable issue and the live revision matches the evidence
- **THEN** a write MAY create a Ready brief in Next with the issue URL and exact source hash

#### Scenario: Quarantine unverified or sparse intake

- **WHEN** approval is unverified, the intake uses replay, a trusted hold is active or concrete details and approved scope are absent
- **THEN** a write SHALL keep new briefs in Later and distinguish missing details from triage

#### Scenario: Preserve bindings and reject stale promotion

- **WHEN** a bound issue closes, is held or its live hash differs from the brief pin
- **THEN** intake SHALL report the condition and leave the brief intact
- **AND** promotion and wave selection SHALL require current live eligibility

#### Scenario: Bound intake writes

- **WHEN** more eligible issues exist than the requested write cap
- **THEN** intake SHALL create at most the cap of new brief files with invariant names and SHALL preserve existing issue bindings
