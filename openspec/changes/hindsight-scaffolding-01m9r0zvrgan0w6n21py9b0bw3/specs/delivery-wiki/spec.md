## MODIFIED Requirements

### Requirement: Agent-guided private onboarding
Wiki SHALL use observed capabilities, keep binding frontmatter, require body approval and recheck ignore/index/path safety pre-write.
#### Scenario: Review an onboarding proposal
- WHEN proposing private-note edits
- THEN first show diff, capability gaps and pending checks
#### Scenario: Opt into Hindsight
- WHEN pairing on a bound repo or supervising a wiki
- THEN offer ignored tools-only snippets, auto_recall and auto_retain off, pairing locked to /mcp/<repo-slug>/ and Supervisors to /mcp/ with X-Bank-Id: wiki-shared
#### Scenario: Deny exposure
- WHEN scaffolding or checking a vault
- THEN bar Driver/Reviewer memory mounts/plugins and redact findings for tracked HINDSIGHT_API_KEY, private memory origins, raw auth headers and .agents/plugins/local-memory/ files

### Requirement: External OpenSpec evidence
Wiki SHALL resolve verified private roots or unique local registry entries. Require one valid id in .openspec-store/store.yaml matching any openspec_store. Reject linked paths and stores overlapping product or vault.
#### Scenario: Missing store metadata
- WHEN store lacks .openspec-store/store.yaml
- THEN reject before reading evidence
#### Scenario: Fork work starts before planning
- WHEN verified worktree lacks external change
- THEN allow, report reciprocal pointer N/A, no product writes
#### Scenario: Planning evidence exists
- WHEN external store selected
- THEN overlap/readiness use store plans/specs, headroom uses store specs, product paths use checkout
#### Scenario: Ordinary repository
- WHEN matching in-repo worktree lacks change
- THEN overlap reports missing directory

### Requirement: Resolve and diagnose OpenSpec relationships offline
Wiki SHALL verify identity offline, honor config-only pointers and preserve local planning and vault-only bindings.
#### Scenario: Shared planning
- WHEN checkout without planning directories declares string or shared map pointer
- THEN overlap/wave planning use matching private or registered store, reject ID conflicts
#### Scenario: Dedicated worktree
- WHEN canonical project/store binding unsafe or missing
- THEN fail without shared fallback
#### Scenario: Relationship health
- WHEN pointers are malformed, shadowed by local planning or carry inert references, presets, lifecycle, context, rules or operations
- THEN doctor, reconcile and environment inspection report locally and reject malformed config-only routing
#### Scenario: Effective configuration
- WHEN pointer carries skillsScope or githubCopilot
- THEN keep both local, doctor/env report scope and store operations, skip self references and flag invalid or unavailable governing references
#### Scenario: CLI readiness
- WHEN environment inspection finds OpenSpec
- THEN report origin and store, doctor and context readiness only for 2.4.1+ without a shell
