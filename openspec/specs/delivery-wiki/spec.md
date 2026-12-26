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
Scaffold SHALL manage lanes/views/voice/private settings/nav; keep user data/untracked locals
#### Scenario: New project vault
- WHEN empty vault/project chosen
- THEN create index.md, derived hot.md/log.md, _meta/voice.md, ignored _meta/local.md, `projects/<repo>/{PROJECT,TRAIN}.md`, lanes, linked decisions/runbooks, monthly logs; synthetic tracked Markdown examples/nav, no private paths
#### Scenario: Existing or public vault
- WHEN file exists
- THEN keep unrelated files, flag clashes, check ignored/untracked _meta/local.md pre-write; no personal paths/secrets/runtime pins in tracked files/templates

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
- WHEN given a slug
- THEN run trusted OpenSpec namer once, exclusively create briefs/{now,next,later,parked,contributed}/<change_id>.md with status/stage/null github_issue/prs/next_action/worktree_head/updated, align ID/lane across moves/retries
#### Scenario: Propose from a brief
- WHEN pre-minted ID approved
- THEN verify filename/header/ULID, reject active/archive/issue clashes, reuse ID with verified issue or pending null
#### Scenario: Parked history
- WHEN lane/status parked
- THEN accept PR/date/commit history without external authority/tracking
- AND active submissions require contributed lane/status, external authority, matching PR, valid date/full SHA

### Requirement: Distil verified closeout
Wiki SHALL keep IDs, verify integration/receipt/archive, promote only lasting decisions to decisions/. OpenSpec owns tasks/specs/proof
#### Scenario: Verified release
- WHEN immutable ID/commit/receipt
- THEN stamp shipped/date/commit/receipt SHA-256, move to `briefs/shipped/YYYY-MM/<change_id>.md`, refresh dashboards
#### Scenario: Repeated or interrupted closeout
- WHEN resumed
- THEN verify placement/header, dedupe briefs/ships/logs
#### Scenario: Stale or conflicting closeout evidence
- WHEN missing/changed receipt or integration, or archive clash
- THEN flag before claiming success, keep active brief/history

### Requirement: Reviewable Change Brief template
Portable template SHALL use testable goals/bounds, standard frontmatter, stable ID
#### Scenario: Author a brief for planning review
- WHEN bundled
- THEN fail-closed option; invariants vs flexible legacy assumptions; separate plan/run acceptance; native task/proof links; only needed safety/authority controls

### Requirement: Document vault tooling and hygiene
Guide SHALL cover CLI/read-only checks/ID-safe writes/static dashboards/hygiene, progress only in OpenSpec tasks
#### Scenario: Operate the vault from a terminal
- WHEN brief-new/move/ship or log-new
- THEN list grants/ID/proof, read-only view/recap/reconcile/doctor, reconcile pre-governance
#### Scenario: Verify tracked hygiene
- WHEN template/pre-ship
- THEN check filename/header/uniqueness/placement/ship proof/links/Dataview shape/tracked hygiene

### Requirement: Route documentation by intent
Wiki/repo contributor templates SHALL route commit-bound product docs/cross-project ops; numbered conflict Decision Cards
#### Scenario: Placement conflicts with the request or the intended outcome
- WHEN unclear/conflicting intent
- THEN explain trade-off; get decision pre-cross-scope

### Requirement: Package the vault lifecycle
Wiki SHALL ship portable runtime/hook and previewable init/project-add/upgrade
#### Scenario: Initialize a vault
- WHEN clean init
- THEN create README/AGENTS/index/hot/log views/glossary/voice/private settings/wiki project/runbooks/scripts/hook, set hooks, pass strict checks, doctor checks Windows long paths
- AND separate human concepts/ from AGENTS.md boot table linking runbooks/{agent-dispatch-contract,supervisor-dispatch,pitfalls}.md with compact rules, Supervisor skill pointer and `## Local Overrides`. Cap generated AGENTS/contract/dispatch at 2048/2048/1024 UTF-8 bytes
#### Scenario: Register two projects
- WHEN distinct slugs, IDs/absolute roots
- THEN project indexes/trains/lanes/private bindings, hot lists trains, doctor/reconcile, separate target previews, no silent edits
#### Scenario: Preview, conflict or repeat
- WHEN preview/clash/rerun
- THEN preview writes, keep unrelated files, edit existing instructions/projects/tracked files only by explicit per-root grant, bar unsafe paths/ID clashes, idempotent on match
#### Scenario: Upgrade an existing vault
- WHEN upgrading
- THEN preview/refresh runtime/adapter runbooks, keep projects/decisions/logs/private settings/overrides/guides
#### Scenario: Optional tools unavailable
- WHEN no gh/optional reviewer CLI
- THEN safe offline scaffold, doctor/reconcile flag gaps, no remote proof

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

### Requirement: Distribute a matching starter vault
Build SHALL ship canonical scaffolder in delivery-wiki-starter.zip
#### Scenario: Build and compare starter
- WHEN build
- THEN list ZIP; clean extract = fresh scaffold; no private paths/secrets/profile data

### Requirement: Explain progressive onboarding
Starter/guide SHALL orient users/agents: repo/shared wiki/private records/stage grants
#### Scenario: Navigate and choose a stage
- WHEN README/getting-started
- THEN <250-word intro, architecture/delivery/routing diagrams, relative Markdown links, intent-first routing/link details; copyable prompts need per-root preview/consent (one repo/optional multi-project wiki/reviewer qualification)
#### Scenario: Check navigation and authority
- WHEN strict static doc check
- THEN check relative Markdown/change-ID wikilinks; edit progress in OpenSpec tasks only

### Requirement: Preserve checked scaffold content
Writes SHALL check repo ID, keep concurrent edits; migration keeps customizations
#### Scenario: Snapshot changes before mutation
- WHEN checked init snapshot/proved upgrade manifest or source hashes drift pre-lock
- THEN deterministic error; keep edits through write; proven atomic conditional replace only
#### Scenario: Distinct host-qualified identities
- WHEN owner/name match but hosts differ
- THEN allow both
#### Scenario: Duplicate host-qualified identity
- WHEN same effective host/owner/name
- THEN reject
#### Scenario: Invalid present repository host
- WHEN unused ID, null/empty/bad repository_host
- THEN reject; no default
#### Scenario: Legacy host migration
- WHEN adding host to private binding
- THEN keep custom PROJECT.md/TRAIN.md bytes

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

### Requirement: Record and inspect vault baseline provenance
Lifecycle SHALL log portable, secret-free provenance.
#### Scenario: Initialize provenance
- WHEN approved
- THEN log version/revision/time/relative package paths. No users/hosts/absolute paths
#### Scenario: Inspect and preview offline
- WHEN doctor/upgrade dry-run
- THEN show logged/installed baselines, proved drift/edits and history gaps read-only
#### Scenario: Legacy or invalid provenance
- WHEN proof missing/bad/conflicting
- THEN flag uncertainty, guide manual repair without overwrite
#### Scenario: Confirm an ordinary legacy upgrade
- WHEN manifest-only upgrade approved
- THEN update runtime without provenance
#### Scenario: Establish a legacy baseline separately
- WHEN preview pins version/deterministic manifest/revision and checks ownership/hashes/candidate paths against vault
- THEN manage runtime only, even identical starters stay unmanaged. Require separate consent and locked package/ownership/vault recheck
#### Scenario: Reconcile a customized legacy starter document
- WHEN clean runtime proved, edits accepted and preview authorized
- THEN set baseline preserving unmanaged bytes. Cancel/drift/proof gaps retain metadata pending fresh preview
#### Scenario: Deterministic baseline revision
- WHEN FS order varies
- THEN versioned canonical a.txt=alpha+LF, z.txt=zeta+LF manifest: 8cb41043e24a3c74a0ed7e06e2fdb6af954132fcf5a7770bf7205227f8faa3d5
#### Scenario: Upgrade updates provenance
- WHEN approved with proved provenance and preview/source recheck
- THEN log proved baseline/time or fail

### Requirement: Guide authorized bootstrap and migration
Portable setup/migration guide SHALL give runnable prompts with grants
#### Scenario: Bootstrap multiple projects
- WHEN adding projects
- THEN preview/confirm vault edits, register/opt in, separate target preview/Operator grant, local/optional online checks
#### Scenario: Migrate a customized vault
- WHEN upgrading
- THEN baseline/drift preview, manual doc merges/tests, upgrade --replace-runtime (1.8.0 to 1.32.0+), no script copies. Keep custom files/briefs/decisions/private bindings
#### Scenario: Copy a prompt
- WHEN copied
- THEN separate vault/repo previews/Operator grants, display grants nothing

### Requirement: Preserve customization in baseline-aware upgrades
Upgrades SHALL bar unsafe edits, keep data through preview/write
#### Scenario: Modified or unowned content
- WHEN edited/unowned managed file or unsafe path
- THEN flag clash, bar overwrite, keep data, guide repair
#### Scenario: Changes after preview
- WHEN proved baseline/source/target drift post-preview/pre-write
- THEN fail closed; keep edits/prior provenance

### Requirement: Verify hosted wiki bootstrap assets
Static/versioned releases SHALL ship POSIX/PowerShell installers checking canonical ZIP pre-extraction/use
#### Scenario: Install from Pages or a pinned release
- WHEN supported OS: default/valid vX.Y.Z pin/explicit base URL
- THEN check Node 22+/Git; stage delivery-wiki-starter.zip/checksums off-target; one exact SHA-256 match gates private scratch extraction; canonical runtime
#### Scenario: Reject invalid prerequisites or assets
- WHEN bad prereqs, absent/bad/ambiguous checksum, hash mismatch or unsafe ZIP path
- THEN actionable error; no target edits/download execution; absent/wrong hash bars extraction
#### Scenario: Preview and authorize a fresh vault
- WHEN supported flags/env/prompts
- THEN resolve target; preview canonical init dry-run (Git init/hooks/first project); explicit preview consent/affirmative option gates writes; dry run/refusal/no consent keeps target
#### Scenario: Configure hooks and register a first project
- WHEN approved: project key/repo ID/checkout root/optional provider host
- THEN canonical preview/register; separate target grant; proved vault-local core.hooksPath only if enabled/compatible; bar partial tuple pre-write; no-hooks keeps config

### Requirement: Provide a canonical npm bootstrap entry point
Workflow SHALL ship standalone Node 22+ ESM @grewety/delivery-wiki: delivery-wiki CLI/exact canonical scaffold/runtime
#### Scenario: Run the CLI from a packed tarball
- WHEN npm on Linux/macOS/Windows
- THEN init/project-add/upgrade/doctor/reconcile/view/--version/--help; no Pages/shell installer/PowerShell needed; hosted npm-free
#### Scenario: Match the hosted and native scaffolds
- WHEN hosted/npm preview/init matching new vaults
- THEN canonical preview/consent/exclusive create; ignored _meta/local.md, bar unsafe paths/clashes; same inputs/clocks: byte-identical hosted/npm/standalone vaults/provenance

### Requirement: Give each wiki onboarding topic a canonical owner
Repo SHALL cover bootstrap routes; wiki skill owns portable standalone flow
#### Scenario: Choose a bootstrap route and continue onboarding
- WHEN entering via README
- THEN shell/PowerShell/npm starts, download-inspect/project-add/doctor/reconcile. Getting-started: stages; ops: coordination/grants; wiki runbook: flags/preview/consent/upgrades/baseline setup/offline checks. Sync package-relative guide/tested examples/wiki skill/bundle pins; separate local checks/live release proof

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

### Requirement: Offline host discovery
Wiki/npm CLIs SHALL report versioned local inventory: tools/multiplexers/SSH agent presence/project registry/standalone defaults/private-note compliance/checks. Read-only/offline; bounded direct version calls, sanitized host config summary only
#### Scenario: Inspect a local vault
- WHEN env-probe --json
- THEN schema v1/null workspace/project worktree policies; no bindings from tracked/linked private notes; prove Worktrunk/Herdr plugins by version; skip WindowsApps aliases

### Requirement: Agent-guided private onboarding
Wiki SHALL use observed capabilities, preserve binding headers, require body approval, recheck ignore/index/path safety before writes, gate tools-only Hindsight by role and detect tracked leaks.
#### Scenario: Review an onboarding proposal
- WHEN proposing private note edits
- THEN first show diff, gaps and pending checks
#### Scenario: Setup
- WHEN templating vault and product repo
- THEN preserve private notes on upgrade and ignore .agents/plugins/local-memory/ in starters
#### Scenario: Opt into Hindsight
- WHEN generating ignored snippets
- THEN inert placeholders only, no real origins/credentials in args/output or product/public writes
- AND memory_mode=tools, auto_recall=false, auto_retain=false. Restrict pairing to /mcp/<repo-slug>/ and vault Supervisors to /mcp/ with X-Bank-Id: wiki-shared
#### Scenario: Restrict memory
- WHEN assigning roles
- THEN reject missing/unknown/unsupported roles, memory plugins/mounts for autonomous Drivers or Independent Reviewers, dialectic Honcho and global agy flat memory mounts
#### Scenario: Detect leaks
- WHEN scanning tracked files incl. .toml/.ini/.conf/.jsonc/.env
- THEN reject and redact HINDSIGHT_API_KEY, private memory origins, MCP endpoints, raw auth headers and .agents/plugins/local-memory/ files. Allow clean starters and mcp-docs links

### Requirement: Configuration overview
CLI SHALL recap confirmed init config; detail on request: provenance/hooks/project links/local env/note compliance/optional workspaces/offline checks
#### Scenario: Finish initializing a vault
- WHEN approved init writes
- THEN brief Configuration Overview Report + detail command

### Requirement: Optional workspace onboarding
V1 inventory SHALL show bounded read-only Orca/Herdr data/product worktree policy. Setup needs operator opt-in, separate target consent
#### Scenario: An optional runtime is unavailable
- WHEN runtime absent/offline/inaccessible
- THEN vault/project proof; keep runtime state
#### Scenario: An operator chooses workspace setup
- WHEN operator opts in after private binding review
- THEN keep wiki primary; preview each product owner/hook pre-edit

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

The wiki SHALL verify containment with `safeVaultPath` and preserve target identity on shipment from all four active lanes and contributed under existing custody and contribution rules.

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
