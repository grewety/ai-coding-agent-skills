---
metadata_version: 1
artifact: spec
capability: delivery-wiki-readiness
---
# delivery-wiki-readiness Specification

## Purpose

Determine whether a wiki checkout, its linked repositories and their OpenSpec stores are safe and ready for project planning and dispatch.

## Requirements

### Requirement: Discover the linked wiki and repository
Both roots SHALL use portable AGENTS.md; track only portable guidance/IDs; check ignored _meta/local.md reciprocity pre-intake
#### Scenario: Start intake from either root
- WHEN approved wiki/opted-in repo intake
- THEN verify canonical peer root/registration/two-way links; same notes/lane/brief flow; reuse matches
#### Scenario: Untrusted or conflicting discovery
- WHEN absent/stale/tracked link or peer repo/project clash
- THEN keep roots; check pre-write; links grant no authority/execution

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
CLI hardening SHALL preserve platform and security checks and apply the shared script policy in `scripts/limits.json`.
#### Scenario: Verify hardened package
- WHEN changed
- THEN require scripts of at most 120,000 bytes, focused deterministic tests, native Linux/macOS/Windows parity, zero changed-code OpenGrep findings and no new OpenGrep or skills-guard findings against verified main. Synchronize package and bundle pins and inventory checks.

#### Scenario: Advise on script growth
- **WHEN** a packaged script reaches 50,000 bytes or exceeds 900 physical lines
- **THEN** warn about domain separation and accept sizes through 120,000 bytes. Reject 120,001 bytes.

#### Scenario: Preserve the discovery read bound
- **WHEN** discovery checks otherwise eligible regular files inside a verified canonical home (`HOME` on POSIX, `USERPROFILE` and any distinct resolved `HOME` on Windows)
- **THEN** discovery SHALL allow a 65,536-byte file through the size check and refuse to read a 65,537-byte file. The packaged script ceiling does not apply to home inspection.

#### Scenario: Refuse unsafe or unverified homes
- **WHEN** a home is unsafe or cannot be verified, even if the requested regular file is smaller than 65,536 bytes
- **THEN** discovery SHALL refuse to read the file regardless of its size.

### Requirement: Explicit scope and path hygiene
Valid scope_paths SHALL set scope; code concepts aren't path gaps. Distinguish Windows env/private AppData paths
#### Scenario: Explicit scope and generic example
- WHEN valid scope_paths + code concepts/generic Windows env docs
- THEN skip those scope/AppData flags; bar unsafe explicit/private paths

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

### Requirement: Check active XDG storage before dispatch

On POSIX, wiki readiness SHALL check existing active XDG state and cache base directories for mode 0700 without changing the filesystem or exposing private paths.

#### Scenario: An active base permits group access

- **WHEN** either XDG_STATE_HOME or XDG_CACHE_HOME selects a directory at 0775
- **THEN** env-probe reports a pending action and doctor fails readiness before dispatch
- **AND** each identifies the affected variable, observed mode and required 0700 mode

#### Scenario: Permissions cannot be verified

- **WHEN** an active base is a link, a non-directory or inaccessible
- **THEN** readiness reports the variable as unverifiable and blocks dispatch without following the link or printing raw errors

#### Scenario: Relative XDG value

- **WHEN** either XDG_STATE_HOME or XDG_CACHE_HOME is set to `relative/dir` on POSIX
- **THEN** readiness treats that value as inactive and retains the home fallback without inspecting the relative path
- **AND** an unsafe active absolute base for the other variable still blocks dispatch

#### Scenario: Existing private bases and inactive settings

- **WHEN** existing active bases have mode 0700
- **THEN** this check passes and all other readiness checks still apply
- **AND** Windows, unset or empty variables, absent bases and variables superseded by explicit delivery roots introduce no new permission failure

### Requirement: Shadow store readiness
Readiness lint SHALL report per-project store evidence and unexpected product OpenSpec directories without modifying either store.

#### Scenario: Vault holds the specs
- **WHEN** the project vault contains `openspec/specs/` and Git tracks no product `openspec/` tree
- **THEN** lint identifies a shadow store and warns if a local directory exists, even when ignored

#### Scenario: Explicit external store
- **WHEN** external mode is configured and the product has no tracked specs
- **THEN** lint identifies the guard even without a vault mirror

#### Scenario: Product owns the specs
- **WHEN** a normal in-repository project tracks its specs
- **THEN** a vault mirror alone does not activate the guard

#### Scenario: Inspection is uncertain
- **WHEN** a link is unsafe or a required read fails
- **THEN** block selection and report uncertainty without assuming absence

#### Scenario: Conflicting ownership
- **WHEN** explicit external mode conflicts with tracked product specs
- **THEN** block selection and escalate the conflict

### Requirement: Check declared capabilities in their owning store
Readiness lint SHALL resolve `scope_specs` against the verified external store, guarded vault shadow or standard product as applicable. Unsafe, conflicting or unverifiable evidence SHALL block selection without fallback.

#### Scenario: Capability lookup
- **WHEN** a Next brief declares a capability
- **THEN** only an absent `openspec/specs/<cap>/spec.md` in the owning store warrants a missing-spec warning, regardless of mirrors

### Requirement: Isolate unrelated edits during project planning
Read-only `wave-plan --project <name>` SHALL tolerate confirmed sibling-only vault dirt. Diagnostics SHALL use exact repository-relative paths.

#### Scenario: Sibling move
- **WHEN** only another project's brief moved in a shared vault
- **THEN** scoped planning continues with both paths in text and structured warnings even without lint and leaves the edits untouched

#### Scenario: Relevant changes
- **WHEN** either move endpoint or any dirty path affects the target, shared files or product
- **THEN** block and identify blocking paths. Uncertain classification also blocks

#### Scenario: Strict callers
- **WHEN** sibling edits exist during vault-wide `wave-plan` or `reconcile`
- **THEN** retain full primary checkout checks and report exact relative dirty paths

#### Scenario: Existing safeguards
- **WHEN** running `wiki-check` or mutating transitions
- **THEN** preserve existing checks, including touched-path protection for committed transitions

### Requirement: Static AgY home inspection

Inspection SHALL read only regular files of at most 65,536 bytes inside the applicable canonical home. Inspect HOME on POSIX and USERPROFILE plus distinct resolved HOME on Windows. Reject linked ancestors, linked leaves, escapes and uncertain file identity, using O_NOFOLLOW where supported. Never execute commands, evaluate scripts, start a shell or mutate host files. Combine findings across all homes and entries.

#### Scenario: Positive proof of a harmless hook
- **WHEN** .gemini/config/hooks.json is absent or every named definition is valid and every active PreToolUse handler is proven harmless
- **AND** only an explicit boolean `enabled: false` on a definition disables inspection of its commands
- **THEN** hooks contribute ready
- **AND** proof requires the complete invocation to be one sh, bash, node or pwsh interpreter with one in-home script path, allowing only literal home prefixes ~/ or $HOME/ for expansion and applicable non-inline -NoProfile and -File flags
- **AND** the entire script consists only of whitespace, comments and optional simple exit 0 or unconditional literal stdout of `{"decision":"allow"}` or `{"continue":true}`

#### Scenario: Named hook schema
- **WHEN** the hook file exists
- **THEN** validate a map of names to objects containing only optional boolean enabled and optional event arrays, including disabled definitions
- **AND** PreToolUse and PostToolUse contain groups with only an optional string matcher and a required hooks array of handlers
- **AND** SessionStart, PreInvocation, PostInvocation and Stop contain handlers directly
- **AND** each handler requires a string command and permits only optional type "command" and a finite positive numeric timeout
- **AND** top-level inherits, entries, exclude, flat event arrays or malformed definitions contribute unverified_agy_config without hiding known blockers

#### Scenario: Prompt and unknown behavior coexist
- **WHEN** an enabled entry or safely inspected script explicitly returns ask or force_ask and another entry is unverifiable
- **THEN** both modes are blocked with blocking_pretooluse_hook and retain the uncertainty reason

#### Scenario: No proof from silence or a safe suffix
- **WHEN** an entry uses a wrapper, chaining, redirection, substitution, inline or encoded code, unknown flags, variables, conditions, functions, delegation, sourcing, eval, exec, pipes, network operations or other unrecognized content
- **THEN** absent a known blocker the result is indeterminate even with a final exit 0
- **AND** malformed documents or entries, missing referenced scripts, external paths, links, FIFOs, oversized or unreadable files also contribute indeterminate without unsafe reads

### Requirement: Mode-specific AgY readiness and advisory doctor

The wiki SHALL validate .gemini/antigravity-cli/settings.json and .gemini/config/config.json before any exemption. Missing files, directories or optional keys contribute ready. Independently reduce interactive and zeroTouch findings by blocked over indeterminate over ready. Aggregate by the same worst status. Only passive discovery with tools.agy.status missing SHALL skip.

#### Scenario: Invalid settings survive mode selection
- **WHEN** either document is malformed, a field has the wrong type including null toolPermission, permissions.allow, ask or deny is not an array of strings when present, or a rule cannot be interpreted
- **THEN** both modes retain an indeterminate finding even with --dangerously-skip-permissions

#### Scenario: Permissions override permissive settings
- **WHEN** command, write_file, read_file or mcp matches tool(*), tool(scope) or bare * under always-proceed
- **THEN** apply deny above ask above allow per tool in both modes and block with permissions_deny_supervisor_tool or permissions_ask_supervisor_tool for the winning restriction
- **AND** valid unrelated rules have no effect and strict independently blocks both with tool_permission_strict

#### Scenario: Interactive-only restriction
- **WHEN** otherwise valid settings specify request-review or another valid non-strict value other than always-proceed, explicitly omit the wiki root from trustedWorkspaces or disable allowNonWorkspaceAccess for a sibling repository wiki
- **THEN** interactive is blocked, zeroTouch is ready, aggregate is blocked and doctor warns
- **AND** the permission setting contributes tool_permission_not_always_proceed

#### Scenario: Preserve independent severities
- **WHEN** an interactive-only blocker coexists with an unverifiable hook
- **THEN** interactive is blocked and zeroTouch indeterminate, aggregate is blocked and doctor warns

#### Scenario: Passive severity never vetoes other clients
- **WHEN** doctor observes skipped, ready, blocked or indeterminate AgY readiness
- **THEN** the AgY check respectively reports skip, ok, warn or warn, never fail, preserving unrelated failures and never itself making ok false
