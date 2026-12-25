## MODIFIED Requirements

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
