## MODIFIED Requirements

### Requirement: Agent-guided private onboarding
Wiki SHALL use observed capabilities, keep binding frontmatter, require body approval and recheck ignore/index/path safety pre-write.
Wiki SHALL gate opt-in tools-only Hindsight onboarding by role, fail closed and detect tracked leaks.
#### Scenario: Review an onboarding proposal
- WHEN proposing private-note edits
- THEN first show diff, capability gaps and pending checks
#### Scenario: Setup
- WHEN templating vault and bound product repo
- THEN keep private notes on upgrade. Starter .gitignore covers .agents/plugins/local-memory/
#### Scenario: Opt into Hindsight
- WHEN generating ignored snippets
- THEN inert placeholders only, no real origins/credentials in args/output, no product/public writes
- AND memory_mode=tools, auto_recall=false, auto_retain=false. Lock interactive pairing to /mcp/<repo-slug>/ and wiki Supervisors to /mcp/ with X-Bank-Id: wiki-shared
#### Scenario: Restrict memory
- WHEN assigning roles
- THEN reject missing, unknown or unsupported roles. No memory plugins/mounts for autonomous Drivers or Independent Reviewers. Ban dialectic Honcho and global agy flat memory mounts
#### Scenario: Detect leaks
- WHEN wiki-check finds tracked HINDSIGHT_API_KEY, private memory origins, raw auth headers or .agents/plugins/local-memory/ files
- THEN reject and redact, including .toml/.ini/.conf/.jsonc/.env. Pass clean starters

### Requirement: External OpenSpec evidence
Wiki SHALL resolve portable store IDs via verified private root or unique local registry entry. Both paths SHALL require exactly one valid id in .openspec-store/store.yaml matching any openspec_store. Wiki SHALL reject linked paths and stores overlapping product or vault.
#### Scenario: Missing store metadata
- WHEN store lacks .openspec-store/store.yaml
- THEN reject before reading evidence
#### Scenario: Fork work starts before planning
- WHEN verified worktree lacks external change
- THEN allow, report reciprocal pointer N/A, no product writes
#### Scenario: Planning evidence exists
- WHEN external store selected
- THEN overlap/readiness use store proposals and specs, headroom uses store specs, product paths use checkout
#### Scenario: Ordinary repository
- WHEN matching in-repo worktree lacks change
- THEN overlap reports missing directory

### Requirement: Resolve and diagnose OpenSpec relationships offline
Wiki SHALL verify identity offline, honor config-only pointers and preserve local planning and vault-only bindings.
#### Scenario: Shared planning
- WHEN checkout lacks planning dirs but declares string or shared map pointer
- THEN overlap/wave planning use matching private or registered store, reject ID conflicts
#### Scenario: Dedicated worktree
- WHEN a dedicated pointer lacks a safe binding to the canonical project and matching store
- THEN fail without shared fallback
#### Scenario: Relationship health
- WHEN pointers are malformed, shadowed by local planning or carry inert references, presets, lifecycle, context, rules or operations
- THEN doctor/reconcile/env report locally and reject malformed config-only routing
#### Scenario: Effective configuration
- WHEN pointer carries skillsScope or githubCopilot
- THEN keep both local, doctor/env report scope and store operations, skip self references and flag invalid or unavailable governing references
#### Scenario: CLI readiness
- WHEN env probe finds OpenSpec
- THEN report origin and store, doctor and context readiness only for 2.4.1+ without a shell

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

### Requirement: Offline OpenSpec 2.4 inspection
Wiki SHALL preserve nested capability identity, verify drift against governing Git revisions and inspect planning declarations without preset fetches or action execution.
#### Scenario: Audit a shipped change
- WHEN wave uses separate planning checkout
- THEN bind archived/current spec requests to clean store SHA and code to product SHA. Missing specs require committed retirement and removal evidence
#### Scenario: Inspect planning scope
- WHEN scaffold or custom schema lacks root proposal
- THEN valid schema/preset metadata permits nested artifact discovery. Readiness flags invalid metadata, skipped specs with deltas, invalid/unlinked presets and nested change namespaces
#### Scenario: Review automation
- WHEN lifecycle declared
- THEN offline reports give deterministic digest for valid definitions and flag invalid config. Readiness flags auto triggers lacking explicit trust

### Requirement: Operational vault runtime
Wiki SHALL offer preview-bound adoption and opt-in managed replacement, preserving unmanaged files, historical inventories and default upgrade safeguards.
#### Scenario: Adopt a fork
- WHEN writer confirms fresh adoption preview and acknowledges reported customizations
- THEN install only managed runtime and ownership, record baseline provenance
#### Scenario: Continue a wave
- WHEN ownerless solo brief moves without roster or claim config
- THEN keep revision checks, require shared custody leases. Ignore only verified claims/README.md and claims/_probe/** scaffolds
- AND support online main CI checks, transcript thresholds, explicit rotation with nonempty plan, shipped-fix pruning and validate all seven supplied recap retrospective answers
- AND recognize inline `[external]` outside fences and accept logs/wave-recaps/<project>/<wave>.md
