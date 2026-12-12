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
Scaffold SHALL manage lanes/derived views/voice/private settings/nav; keep user content/untracked locals
#### Scenario: New project vault
- WHEN operator picks empty vault root/project
- THEN scaffold index.md, derived hot.md/log.md, _meta/voice.md, ignored _meta/local.md, `projects/<repo>/{PROJECT,TRAIN}.md`, project lanes, navigable decisions/runbooks, monthly logs; synthetic tracked Markdown examples/nav, no private paths
#### Scenario: Existing or public vault
- WHEN expected file exists
- THEN keep unrelated files, flag overwrite clashes, verify ignored/untracked _meta/local.md pre-write; tracked content/templates: no personal paths/credentials/runtime pins

### Requirement: Discover the linked wiki and repository
Both roots SHALL use portable AGENTS.md; track only portable instructions/IDs; pre-intake check ignored _meta/local.md reciprocity
#### Scenario: Start intake from either root
- WHEN authorized wiki/opted-in repo intake
- THEN check canonical peer root/project registration/reciprocal pointers; same notes/lane/brief flow; reuse matches
#### Scenario: Untrusted or conflicting discovery
- WHEN missing/stale/tracked pointer or peer repo/project conflict
- THEN keep roots, verify pre-write; pointers grant no authority/execution

### Requirement: Keep release lanes and stable brief identity
1-page `briefs/{now,next,later,parked}` & `briefs/shipped/YYYY-MM` SHALL keep lowercase ULID name on move/propose/issue/ship
#### Scenario: Create and move a brief
- WHEN operator writes readable-slug brief
- THEN trusted OpenSpec namer once; exclusive create `briefs/<lane>/<change_id>.md`: stable ID/lane/status/stage/null github_issue/prs/next_action/worktree_head/updated; moves/retries keep ID/lane aligned
#### Scenario: Propose from a brief
- WHEN authorized new pre-minted ID proposal
- THEN check filename/frontmatter/ULID; reject active/archive conflicts; pass exact name, bind readback-verified issue (null pending); halt ID/issue conflict

### Requirement: Distil verified closeout
Wiki SHALL verify integration/receipt/archive, keep ID, stamp shipment, promote only durable decisions; OpenSpec owns progress/specs/evidence
#### Scenario: Verified release
- WHEN immutable closeout proves exact ID/commit/receipt/archive
- THEN stamp shipped/date/commit/receipt SHA-256; move to `briefs/shipped/YYYY-MM/<change_id>.md`; refresh derived dashboards, warranted durable decisions in decisions/
#### Scenario: Repeated or interrupted closeout
- WHEN replay/resume
- THEN reconcile proved placement/frontmatter; no duplicate briefs/ship entries/logs
#### Scenario: Stale or conflicting closeout evidence
- WHEN absent/changed receipt/integration or archive conflict
- THEN keep active brief/history; flag discrepancy pre-completion claim

### Requirement: Reviewable Change Brief template
Portable template SHALL use provable outcomes/bounds, standard frontmatter, stable ID
#### Scenario: Author a brief for planning review
- WHEN bundled template
- THEN fail-closed option; hard invariants vs adaptable legacy assumptions; separate plan/execution acceptance; native task/evidence links; only needed safety/authority controls

### Requirement: Document vault tooling and hygiene
Guide SHALL cover compatible CLI/read-only views/checks/ID-safe writes/static dashboards/tracked hygiene; progress only in native OpenSpec tasks
#### Scenario: Operate the vault from a terminal
- WHEN brief-new/brief-move/brief-ship/log-new
- THEN write authority/ID/evidence needs; read-only view/recap/reconcile/doctor; pre-governance reconcile
#### Scenario: Verify tracked hygiene
- WHEN documented wiki-check pre-ship/template acceptance
- THEN check filename/frontmatter/uniqueness/placement/ship proof/links/Dataview shape/tracked hygiene

### Requirement: Route documentation by intent
Wiki/repo contributor templates SHALL route commit-coupled product docs/cross-project ops; numbered conflict Decision Cards
#### Scenario: Placement conflicts with the request or the intended outcome
- WHEN ambiguous/intent-conflicting placement
- THEN explain trade-off; get decision pre-cross-scope edits

### Requirement: Package the vault lifecycle
Wiki SHALL ship portable runtime/hook, previewable init/project-add/upgrade
#### Scenario: Initialize a vault
- WHEN clean init
- THEN create README/contributor instructions/index/hot/log views/glossary/voice/private settings/wiki project/runbooks/scripts/hook; set hooks, pass strict checks; doctor: Windows long-path config
#### Scenario: Register two projects
- WHEN distinct slugs with repo IDs/absolute roots
- THEN per-project index/train/lanes/private bindings; trains in hot; doctor/reconcile; separate target preview, no silent edits
#### Scenario: Preview, conflict or repeat
- WHEN preview/existing files/repeat
- THEN preview writes, keep unrelated content; existing instructions/project/tracked edits only on explicit per-root consent; bar unsafe paths/ID conflicts; matching repeats idempotent
#### Scenario: Upgrade an existing vault
- WHEN upgrade
- THEN preview/refresh runtime/adapter runbooks; keep projects/decisions/logs/private settings
#### Scenario: Optional tools unavailable
- WHEN no gh/optional reviewer CLI
- THEN safe offline scaffold; doctor/reconcile flag unavailable steps, claim no remote proof

### Requirement: Preserve private bindings across platforms
Runtime SHALL accept native absolute Linux/macOS/Windows paths; untracked private values
#### Scenario: Local paths and hygiene
- WHEN register/check project
- THEN accept drive/UNC; check ignored/untracked _meta/local.md pre-write; flag tracked home/profile/AppData paths; bar ambiguous/unsafe/mismatched bindings
#### Scenario: Transient rename failure
- WHEN transient vault rename EPERM/EBUSY
- THEN bound retries; report exhaustion, no completion

### Requirement: Distribute a matching starter vault
Build SHALL ship canonical scaffolder in delivery-wiki-starter.zip
#### Scenario: Build and compare starter
- WHEN build
- THEN advertise ZIP; clean extract = clean scaffold; no private paths/credentials/profile state

### Requirement: Explain progressive onboarding
Starter/guide SHALL orient humans/agents: repo/shared wiki/private records/per-stage grants
#### Scenario: Navigate and choose a stage
- WHEN starter README/getting-started
- THEN <250-word intro, architecture/delivery/routing diagrams, relative Markdown links, explain intent-first routing/link details; copyable prompts mandate per-root preview/confirm (single-repo setup/optional multi-project wiki/reviewer qualification)
#### Scenario: Check navigation and authority
- WHEN strict static starter doc check
- THEN check relative Markdown/change-ID wikilinks; mutable task state: OpenSpec tasks only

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
Overlap SHALL verify ID/all proved matching proposals incl. canonical spec paths; online opt-in checks open PR/head branch scope
#### Scenario: Project identity missing or inconsistent
- WHEN no PROJECT.md/repo field or binding conflict
- THEN reject; no vault-only fallback
#### Scenario: Multiple matching worktrees
- WHEN proved worktree proposals differ
- THEN reject or need explicit authoritative pick; order grants no authority
#### Scenario: Spec scope and path scope overlap
- WHEN scope_specs overlaps `openspec/specs/<capability>/` edit
- THEN report overlap
#### Scenario: Remote candidate conflicts
- WHEN online preflight: open PR edits in file/dir/skill/capability scope
- THEN PR/head branch/overlap path report; Git/GitHub unchanged
#### Scenario: Incomplete online overlap evidence
- WHEN online query denied/partial or unproved PR head/changed paths
- THEN flag missing proof; no clean verdict
#### Scenario: An independent remote claim is compared
- WHEN online own PR + other claimed branch's independent PR renames
- THEN exclude only proved own claims; scope-check both independent path versions

### Requirement: Reconcile verified repository and checkout state
Reconcile SHALL distinguish host-qualified queries/checkout availability/primary HEAD existence. Default local active-brief drift; exact ID/public operator filters protect primary
#### Scenario: Remote provider
- WHEN proved supported GitHub host
- THEN issue/PR host selector
#### Scenario: Unsupported remote provider
- WHEN proved unsupported provider
- THEN remote proof pending; skip supported-provider queries
#### Scenario: Unborn primary checkout
- WHEN proved unborn primary + linked worktrees
- THEN list worktrees; flag worktree_head mismatch
#### Scenario: Independent operators share active briefs
- WHEN exact change/public operator filter: local work; teammate worktree remote-only
- THEN verify local ID/selected worktree custody (missing/orphaned/divergent); remote-only teammate brief: view/recap/overlap, no drift
#### Scenario: Local safety failure
- WHEN dirty primary, symlink/junction traversal or active selection lacks matching worktree/HEAD
- THEN flag drift despite filter
#### Scenario: Relevant online references
- WHEN online: declared active-brief refs & unrelated issues/PRs
- THEN verify declared repo/ref state/PR branch/relevant HEAD; flag claimed branches' unlinked open PRs; no global issue/PR parity required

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
- THEN scripts <=55,000 B, focused deterministic regressions, native Linux/macOS/Windows parity, 0 changed-code OpenGrep findings/0 OpenGrep & skills-guard additions vs verified main; sync affected package/bundle version refs/inventory assertions

### Requirement: Read-only wave recommendations
Deterministic wave-plan SHALL offer project/Driver cap/JSON/prompt/help; check open Next/deps/pairwise overlap/parallel companions; recommend maximal safe disjoint capped waves; stable priorities/exact blockers/separate promotable wiki Later observations
#### Scenario: Safe parallel wave
- WHEN eligible Next: full metadata, met deps, no pairwise overlap
- THEN recommend wave/separate observations per wave-plan
#### Scenario: Unsafe or incomplete inputs
- WHEN eligible brief lacks safe pair or full scope/dep metadata
- THEN option 1: top eligible sequential brief, exact overlap/missing field; no guesses
#### Scenario: No eligible brief
- WHEN Next empty/blocked
- THEN reason only
#### Scenario: Unmet dependency
- WHEN unmet deps incl. among proposed Driver briefs
- THEN block concurrent launch, name blocker
#### Scenario: Read-only operation
- WHEN supported mode/help incl. errors
- THEN keep briefs/issues/authoritative Git; opt-in online refresh only for private mirror/cache

### Requirement: Priority-aware safe wave planning
Favor eligible loop improvements in maximal deps/overlap-safe disjoint waves. Planner SHALL give actionable coarse-path decoupling hints, no authority
#### Scenario: Improvement competes with feature
- WHEN eligible loop improvement conflicts with feature
- THEN favor improvement if safely disjoint; report conflict/decoupling hints

### Requirement: Structured wave handover
Planner SHALL emit compact structured handover: IDs/evidence/provisional advice; no dispatch/Git writes
#### Scenario: Handover requested
- WHEN requested
- THEN recommendation/provisional hints; no authority/waivers

### Requirement: Evidence-based wave recap
Runtime SHALL audit kept verification/friction for structured recaps/scoped improvements; explicit recap/brief write flags
#### Scenario: Friction audit without write flags
- WHEN evidenced receipt retries/CLI/schema errors/shell startup races/near-cap events/overlaps
- THEN evidence-linked metrics/candidates; no Git/wiki writes
#### Scenario: Governance and operational observations
- WHEN audited governance concerns/ops friction
- THEN human-required governance Later briefs; pair ops advice/Later candidates
#### Scenario: Missing friction log distinguishes unavailable from zero
- WHEN cited closed-wave log missing/unreadable
- THEN cite source; retry count unavailable
#### Scenario: Complete friction log with zero retries
- WHEN complete readable closed-wave log: 0 retries
- THEN measured 0 + source

### Requirement: Explicit scope and path hygiene
Valid explicit scope_paths SHALL define path scope; conceptual code tokens aren't unresolved paths. Distinguish generic Windows env/concrete private AppData paths
#### Scenario: Explicit scope and generic example
- WHEN valid scope_paths with conceptual tokens or generic Windows env in docs
- THEN skip those unresolved-scope/AppData flags; still block unsafe explicit/concrete private paths

### Requirement: Minimal train invocation guidance
New train guidance SHALL link short Wave-Train invocation, keep manual resume/authority; vault edits need authorized wiki ops
#### Scenario: New project scaffold
- WHEN authorized wiki scaffold
- THEN link short skill invocation, omit evolving rules; plain resume manual; no authority
#### Scenario: Existing vault
- WHEN upgrade lacks vault write grant
- THEN keep project train files

### Requirement: Record and inspect vault baseline provenance
Lifecycle SHALL record portable secret-free baseline provenance; report provable baseline/drift offline
#### Scenario: Initialize provenance
- WHEN confirmed clean init
- THEN record skill version/deterministic baseline rev/init time/package-relative paths; no absolute local/host paths/usernames/hostnames/secrets
#### Scenario: Inspect and preview offline
- WHEN offline vault doctor/upgrade dry-run
- THEN report recorded/installed baselines, proved drift/customizations, unknown/unavailable history; no writes
#### Scenario: Legacy or invalid provenance
- WHEN provenance absent/bad/unverifiable or evidence conflict
- THEN show uncertainty; guide manual reconciliation, no verification claim/silent overwrite
#### Scenario: Confirm an ordinary legacy upgrade
- WHEN confirmed manifest-only pre-provenance upgrade
- THEN upgrade runtime; provenance stays absent
#### Scenario: Establish a legacy baseline separately
- WHEN preview pins installed skill version/deterministic manifest/rev, checks runtime-only ownership/hashes/candidate paths vs vault bytes
- THEN non-runtime starters (README.md/_meta/voice.md etc.) unmanaged/user-owned even on byte match; keep acknowledged customizations. Need separate candidate confirm/resolved runtime and evidence conflicts/locked package/ownership/vault recheck. Cancel/drift/missing evidence/snapshot change: keep metadata, reconcile/re-preview
#### Scenario: Reconcile a customized legacy starter document
- WHEN proved clean owned runtime/acknowledged README.md edits/separate preview confirm
- THEN establish baseline; keep unmanaged bytes; cancel/unresolved runtime drift keeps prior metadata
#### Scenario: Deterministic baseline revision
- WHEN same bytes/varied FS order
- THEN versioned canonical manifest a.txt=alpha+LF, z.txt=zeta+LF gives 8cb41043e24a3c74a0ed7e06e2fdb6af954132fcf5a7770bf7205227f8faa3d5
#### Scenario: Upgrade updates provenance
- WHEN confirmed upgrade/proved provenance/preview + source recheck pass
- THEN record new proved baseline/upgrade time; failure bars migration success claim

### Requirement: Guide authorized bootstrap and migration
Wiki skill SHALL ship portable executable bootstrap/migration guidance; ops guide: copyable prompts state authority
#### Scenario: Bootstrap multiple projects
- WHEN via bootstrap guide
- THEN preview/confirm vault writes, register/opt-in config; separate target preview/Operator grant; local/optional online checks
#### Scenario: Migrate a customized vault
- WHEN via upgrade guide
- THEN check baseline/dry-run drift; guide manual merges/checks; keep custom files/briefs/decisions/private bindings
#### Scenario: Copy a prompt
- WHEN either prompt copied
- THEN separate vault/repo previews/Operator grants; display grants no writes

### Requirement: Preserve customization in baseline-aware upgrades
Lifecycle SHALL refuse unsafe upgrades, keep content across preview/write
#### Scenario: Modified or unowned content
- WHEN modified/unowned managed content/unsafe path
- THEN flag conflict, bar overwrite, keep data, guide reconciliation
#### Scenario: Changes after preview
- WHEN proved baseline/source/target drift post-preview/pre-write
- THEN fail closed; retain changed content/prior provenance

### Requirement: Verify hosted wiki bootstrap assets
Static/versioned distributions SHALL ship POSIX/PowerShell installers checking canonical ZIP pre-extraction/execution
#### Scenario: Install from Pages or a pinned release
- WHEN supported platform: default source/valid vX.Y.Z pin/explicit base URL
- THEN Node 22+/Git check; off-target stage delivery-wiki-starter.zip/checksums; one exact SHA-256 match gates private scratch extraction; use canonical runtime
#### Scenario: Reject invalid prerequisites or assets
- WHEN bad prereqs, missing/bad/ambiguous checksum entry, digest mismatch or unsafe ZIP path
- THEN actionable error; no target writes/downloaded execution; absent/mismatched checksum: no extraction
#### Scenario: Preview and authorize a fresh vault
- WHEN supported flags/env/interactive settings
- THEN resolve target; canonical init dry-run preview: Git init/hooks/first project. Preview-bound explicit consent/affirmative option gates writes. Dry run/refusal/absent unconfirmed input keeps target
#### Scenario: Configure hooks and register a first project
- WHEN authorized bootstrap: project key/repo ID/checkout root/optional provider host
- THEN canonical preview/register; separate target onboarding grant; proved vault-local core.hooksPath only if enabled/compatible; reject incomplete tuple pre-write; no-hooks keeps config

### Requirement: Provide a canonical npm bootstrap entry point
Workflow SHALL ship self-contained Node 22+ ESM @grewety/delivery-wiki: delivery-wiki executable/exact canonical scaffold/runtime
#### Scenario: Run the CLI from a packed tarball
- WHEN Linux/macOS/Windows npm
- THEN support init/project-add/upgrade/doctor/reconcile/view/--version/--help; bundle needs no Pages/shell installer/PowerShell; hosted npm-free
#### Scenario: Match the hosted and native scaffolds
- WHEN hosted installer/npm preview/init equivalent fresh vaults
- THEN canonical preview/confirm/exclusive create; ignored _meta/local.md, bar unsafe paths/collisions; equal accepted inputs/clocks: byte-identical hosted/npm/standalone vaults/provenance

### Requirement: Give each wiki onboarding topic a canonical owner
Repo SHALL document bootstrap routes; wiki skill owns portable standalone flow
#### Scenario: Choose a bootstrap route and continue onboarding
- WHEN repo README entry
- THEN shell/PowerShell/npm quick starts, download-and-inspect/project-add/doctor/reconcile. Getting-started: stages; ops: coordination/authority; wiki runbook: flags/preview/confirm/upgrades/baseline setup/offline checks. Sync package-relative guidance/checked examples/wiki skill/bundle pins; separate local checks/live publication proof

### Requirement: Verify portable wiki checkout identity
Wiki SHALL equate canonical Windows aliases, separate access denial/repo mismatch, keep both endpoints on bounded transient rename retries
#### Scenario: Equivalent registered paths
- WHEN Windows Git/OS differ: drive case/separators/8.3 vs long paths
- THEN accept short/long Git/binding canonical equivalents; bar link/junction traversal; check Git root/expected origin
#### Scenario: Equivalent registered path during project registration
- WHEN registering Windows 8.3 vault/equivalent checkout alias
- THEN bar self-binding, accept equivalent binding idempotently; keep private binding bytes
#### Scenario: Denied access
- WHEN FS/Git denies bound checkout access
- THEN report denial, claim no mismatch
#### Scenario: Transient or persistent rename failure
- WHEN Windows untracked move: transient EPERM/EBUSY/EACCES
- THEN bounded retries; keep collision checks/atomic replace; report persistent failure, claim no completion

### Requirement: Diagnose pre-dispatch readiness offline
Doctor SHALL flag missing Git author ID/deps, separate offline auth skip/online checks; opt-in readiness lint: unusable scope/unsequenced Next skill/capability overlap
#### Scenario: Fresh host
- WHEN effective Git name/email unset or declared deps lack node_modules
- THEN flag missing ID/deps pre-dispatch
#### Scenario: Conflicting next briefs
- WHEN doctor/wave-plan lint: dep-independent Next skill/capability overlap
- THEN warn pair/overlap; separate absent path vs declared new file with existing parent
#### Scenario: Shared category file
- WHEN disjoint Next briefs share category file (`skills/<domain>/AGENTS.md` example)
- THEN file overlap only, no skill package overlap
#### Scenario: No online opt-in
- WHEN reconcile/doctor/overlap-check lack online opt-in
- THEN no network; doctor reports auth skip (no gh), suggests --online
#### Scenario: Offline baseline object is missing
- WHEN offline partial-clone doctor lacks tracked baseline blob
- THEN unverifiable baseline; no Git transport
#### Scenario: Requested GitHub authentication check
- WHEN doctor --online
- THEN gh auth status success or actionable error/startup warning
#### Scenario: Online option discoverability
- WHEN doctor/reconcile help
- THEN list --online

### Requirement: Distinguish machine paths from prose
Wiki hygiene SHALL flag machine-local absolute paths, allow slash-separated prose
#### Scenario: Prose and paths
- WHEN doc: client/home/settings prose & absolute user/home/mount path
- THEN flag only absolute path

### Requirement: Coordinate parallel changes through Git
Guide SHALL cover change worktrees/clean primary/Git-proved lane/companion rebases; issues/PRs observational, progress only in OpenSpec tasks
#### Scenario: Concurrent wiki lane updates
- WHEN disjoint brief moves/shipments on shared remote
- THEN refresh/rebase pre-lane edit; expected HEAD detects stale updates; ambiguity bars success for either

### Requirement: Protected brief claim leases
Wiki SHALL store public-identity claim records/authors/committers at `claims/<change_id>/<epoch>-<nonce>-<seq>.json` on canonical wiki remote refs/heads/claims; max (epoch, seq) wins
#### Scenario: Verify protection
- WHEN claim pre-write/online protection check
- THEN gh api proves protected:true, `target: branch`, `enforcement: active` rulesets, matching conditions.ref_name.include/exclude, effective deletion/non_fast_forward, no required checks/PRs, bypass_actors:[], current_user_can_bypass:never; non-GitHub/incomplete proof: pending-unverifiable
#### Scenario: An append competes for the ledger tip
- WHEN acquire/renew/steal/revoke/release/GC loses remote append CAS
- THEN bounded jitter retry only on unchanged change path; same-change contention claim-lost; keep records/terminal events
#### Scenario: A holder resumes after a lost acknowledgment
- WHEN private Git common-dir checkpoint replay, exact nonce/epoch
- THEN adopt uncertain push only if observed tip=pending OID; audit intervening change commits; foreign append/rewrite/missing held record: claim-lost
#### Scenario: A lease is observed or renewed
- WHEN record check/eligible renewal, custody unchanged
- THEN enforce schema/time order/versioned TTLs: 2h working/publication, <=24h blocked. Independent remote clock/15min skew/explicit override if absent; Supervisor checks <=30m apart; failed renewals at risk until expiry
#### Scenario: A claim needs recovery
- WHEN claim expiry in Now/after unpublished shipment, revoke or Now end with push/open PR
- THEN require operator card bound to observed OID/successor/branch/PR; log/recover pushes, reuse open PRs, rebuild local proof; auto-replace/log only expired Parked/Later/Next leases without in-flight work

### Requirement: Roster-backed custody and publication
Wiki SHALL verify roster handles/brief owner on canonical default branch; Supervisor renews for holder; Drivers cannot claim
#### Scenario: Ownership or lane changes
- WHEN create/move/ship brief or change owner
- THEN roster-check new owners, skip Shipped/unowned Later; bar direct Next/Now creation. Move/ship need live matching custody/local CAS; Later exit needs operator-confirmed bootstrap. wiki-check/pre-commit compare staged/working owners to `git show <shared-ref>:<path>`; need proved matching custody or bound operator card
#### Scenario: Dependencies and publication change
- WHEN claim admission/promotion/shipment/dependent dispatch
- THEN transitive deps: valid shipped brief on shared main, proved merges or proved explicit absence of declared PRs, shipped commit reachable from target default branch. Missing/duplicate/cyclic/unverifiable proof pending, proved regression dependency-blocked; allow renew/release; publication-pending until proved; refuse published-work claims
#### Scenario: An authorized publication is imminent
- WHEN imminent wiki/product push/PR merge
- THEN recheck custody/deps online now; refuse lost/unverifiable custody

### Requirement: Claim observations and refusals
Expose brief-claim/canonical remote single-branch mirror: explicit coverage/time. Online paths SHALL use separate networked runner
#### Scenario: Read commands inspect custody
- WHEN reconcile/doctor/overlap-check/recap/wave-plan
- THEN default mirrors; opt-in online refresh only; ledger/target proof fresh 15min. Separate fresh absence/partial evidence; report foreign path appends/expired wave claims/stale recaps; exclude live foreign claims
#### Scenario: A command refuses
- WHEN ordered admission/CAS-loss readback refuses
- THEN proved pre-admission publication: already-published 1; else claimed 2, foreign-claim 3, owner-mismatch 4, pending-unverifiable 5, dependency-blocked 6, ttl-invalid 7, cas-conflict 8, claim-lost 9 or needs-operator-card 10. Keep briefs/commits/ledger

### Requirement: Ship a complete modular wiki runtime
Include all internal modules in skill/npm/starter vault. Scripts SHALL be ≤50,000 B (warn at 46,000 B). Wiki skill ≤38 files
#### Scenario: Exercise a packaged runtime
- WHEN supported distribution init then wiki command
- THEN all extracted modules; keep flags/output/exit codes/path validation
#### Scenario: Preview an upgrade from the previous runtime inventory
- WHEN proved vault has prior inventory
- THEN recognize it, preview added managed modules, reconcile unowned conflicts pre-write

### Requirement: Offline host discovery
Wiki/npm CLIs SHALL report versioned local inventory: tool/multiplexer/SSH agent presence/project registry/standalone defaults/private-note compliance/verification. Read-only/offline; bounded direct version calls, sanitized host config summary only
#### Scenario: Inspect a local vault
- WHEN operator runs env-probe --json
- THEN schema v1/null workspace/per-project worktree policy; no bindings from tracked/linked private notes; version-proved Worktrunk/Herdr plugin presence; skip WindowsApps aliases

### Requirement: Agent-guided private onboarding
Wiki package SHALL guide proposals by observed capabilities, keep binding frontmatter, require body approval; recheck ignore/index/path safety pre-write
#### Scenario: Review an onboarding proposal
- WHEN agent proposes private-note edit
- THEN show operator diff/missing capabilities/pending verification pre-write

### Requirement: Configuration overview
CLI SHALL summarize confirmed init config; on-demand detail: provenance/hooks/project pointers/local env/note compliance/optional workspaces/offline checks
#### Scenario: Finish initializing a vault
- WHEN approved init writes
- THEN brief Configuration Overview Report + detail command

### Requirement: Optional workspace onboarding
Version 1 inventory SHALL show bounded read-only Orca/Herdr observations/product worktree policy. Setup needs operator opt-in, separate target confirmation
#### Scenario: An optional runtime is unavailable
- WHEN optional runtime absent/offline/inaccessible
- THEN vault/project evidence; keep runtime state
#### Scenario: An operator chooses workspace setup
- WHEN operator opts in after private binding review
- THEN keep wiki primary; preview each product owner/hook pre-target edit

### Requirement: Private portfolio scheduling
Portfolio SHALL rank urgency/loop priority/dispatch staleness. Broken main CI: prioritize marked recovery only. Global cap counts Now briefs; keep same-repo overlap checks. Private rolling budgets warn/pause; consecutive failures quarantine until reset/pass
#### Scenario: An affected project is isolated
- WHEN invalid ledger/project paused/quarantined
- THEN exclude affected work; read-only plan healthy repos

### Requirement: Offline portfolio observations
Wiki SHALL check pause/checkout/budgets/circuits pre-advice on eligible Next dispatch. Idle: measure/dedupe deterministic signals; only explicit bounded writes MAY stage qualifiers in Later. Digest SHALL show shipped IDs/measured deltas/budgets/circuits/pending decisions, no private text
#### Scenario: An idle scheduler reads the heartbeat
- WHEN no eligible Next brief
- THEN no-op/0 model calls; explicit online authority for network reads
#### Scenario: An operator requests a digest
- WHEN daily/weekly digest requested
- THEN stdout ledger; dated vault log only with explicit write authority

### Requirement: Trusted public GitHub issue intake
Intake SHALL offer read-only offline replay/opt-in live; verify project approver account pins; require trusted current label event or unedited approval comment at/after latest issue edit; match supplied hash prefix to canonical title+body SHA-256; issue text: sanitized display data only.

#### Scenario: Approve an actionable issue

- WHEN pinned maintainer approves open actionable issue; live rev matches evidence
- THEN write MAY create Ready Next brief: issue URL/exact source hash

#### Scenario: Quarantine unverified or sparse intake

- WHEN unverified approval, replay, active trusted hold or absent concrete details and approved scope
- THEN writes SHALL keep new briefs in Later; distinguish missing details from triage

#### Scenario: Preserve bindings and reject stale promotion

- WHEN bound issue closed/held or live hash mismatches brief pin
- THEN intake SHALL report condition, preserve brief
- AND promotion/wave selection SHALL require current live eligibility

#### Scenario: Bound intake writes

- WHEN eligible issues exceed requested cap
- THEN intake SHALL create <= cap new invariant-named brief files, keep existing issue bindings
