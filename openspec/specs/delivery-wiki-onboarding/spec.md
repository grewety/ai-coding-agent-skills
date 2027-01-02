---
metadata_version: 1
artifact: spec
capability: delivery-wiki-onboarding
---
# delivery-wiki-onboarding Specification

## Purpose

Define how operators obtain, scaffold, configure and upgrade a portable delivery vault and verify local onboarding.

## Requirements

### Requirement: Scaffold a portable vault
Scaffold SHALL manage lanes/views/voice/private settings/nav; keep user data/untracked locals
#### Scenario: New project vault
- WHEN empty vault/project chosen
- THEN create index.md, derived hot.md/log.md, _meta/voice.md, ignored _meta/local.md, `projects/<repo>/{PROJECT,TRAIN}.md`, lanes, linked decisions/runbooks, monthly logs; synthetic tracked Markdown examples/nav, no private paths
#### Scenario: Existing or public vault
- WHEN file exists
- THEN keep unrelated files, flag clashes, check ignored/untracked _meta/local.md pre-write; no personal paths/secrets/runtime pins in tracked files/templates

### Requirement: Document vault tooling and hygiene
Guide SHALL cover CLI/read-only checks/ID-safe writes/static dashboards/hygiene, progress only in OpenSpec tasks
#### Scenario: Operate the vault from a terminal
- WHEN brief-new/move/ship or log-new
- THEN list grants/ID/proof, read-only view/recap/reconcile/doctor, reconcile pre-governance
#### Scenario: Verify tracked hygiene
- WHEN template/pre-ship
- THEN check filename/header/uniqueness/placement/ship proof/links/Dataview shape/tracked hygiene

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

### Requirement: Private AgY readiness in offline onboarding

env-probe --json and --report SHALL expose equivalent agyReadiness findings with doctor. Include aggregate status, interactiveStatus, zeroTouchStatus, interactiveReady, zeroTouchReady, counts, a sorted unique reasons list and sorted shared, interactive and zeroTouch reason partitions. Only fixed enums, codes, booleans, counts, valid action names and project keys may appear in readiness diagnostics.

#### Scenario: Explain a mode difference
- **WHEN** request-review is the sole finding
- **THEN** both outputs show blocked overall, interactiveReady false and zeroTouchReady true with tool_permission_not_always_proceed only in the interactive partition
- **AND** doctor gives the same findings and onboarding guidance distinguishes an advisory warning from refusal of a selected launch

#### Scenario: Stable private results
- **WHEN** both Windows homes contribute findings in different enumeration orders or errors include private paths and rule text
- **THEN** repeated reports give identical codes and counts with no raw paths, commands, rules, exception text or script contents
- **AND** guidance directs the operator to inspect settings and global hooks privately without automated repair

#### Scenario: Missing executable
- **WHEN** passive discovery reports AgY missing
- **THEN** readiness is skipped without reading AgY configuration or claiming either mode ready

### Requirement: Inspect and upgrade vault-local wiki records

Local env-probe SHALL expose one effective wiki entry and doctor SHALL distinguish unattributed state without changing the vault or moving evidence.

#### Scenario: Self row already configured
- **WHEN** env-probe runs with a private projects.wiki row
- **THEN** JSON shows the effective records root once for wiki with promotion policy and provenance intact, or an unavailable root with a diagnostic on invalid selection

#### Scenario: Legacy inventory
- **WHEN** doctor finds unattributed legacy wiki state independently of the scoped directory
- **THEN** emit one legacy-wiki-records-unattributed advisory without copying, merging or migrating active grants, locks or pins
- **AND** preserve healthy empty diagnostics when legacy state is absent

#### Scenario: Managed upgrade
- **WHEN** an operator previews and authorizes upgrade of an intact 1.50.0 runtime with 39 entries including wiki-pitfalls.mjs or the supported preceding 38-entry inventory
- **THEN** ownership verification accepts each exact predecessor and produces the same managed runtime as fresh installation
- **AND** unknown inventories or modified managed files remain protected and tracked scaffolds contain no private identity
