---
metadata_version: 1
artifact: spec
capability: openspec-external-stores-and-worktrees
---
# openspec-external-stores-and-worktrees Specification

## Purpose

Define recoverable isolated worktree lifecycle management, external OpenSpec store selection, Supervisor CLI installation evidence, and local skill installation requirements split out of `openspec-integration` to preserve spec-file headroom.

## Requirements

### Requirement: Recoverable isolated workspace lifecycle
Delivery SHALL preview same-change create/reuse/lookup/reconcile/retire read-only. Authorized orchestrator acts with readback.
#### Scenario: Automatic workspace preparation
- WHEN proved clean collision-free base
- THEN preview exact external-worktree argv. Pre-parallel-scaffold bootstrap per docs
#### Scenario: Resume and retirement
- WHEN verified dedicated registration owns branch
- THEN reuse, keep dirty/interrupted work. Retire clean exact HEAD only: reachable closure/ignored-file checks. Prove absence/prior same-change ownership. Keep refs, no force

### Requirement: External store selection
Delivery SHALL accept explicit disjoint canonical Git roots and keep native OpenSpec state out of product changes.
External custody SHALL require Goal-First mode and reject incompatible policies, including Task-Guided mode and staged ADR planning.

#### Scenario: Reject invalid custody
- **WHEN** the selected store overlaps the product or its ID is malformed
- **THEN** the guard stops before admission

#### Scenario: Resolve policy for a foreign product
- **WHEN** the foreign `codeRepo` lacks both `AGENTS.md` and `openspec/config.yaml`
- **THEN** delivery SHALL resolve policy from `openspecStore` and default to Goal-First when no mode is declared, without requiring or writing policy files in `codeRepo`

#### Scenario: Preserve single-repository delivery
- **WHEN** the caller omits `--openspec-store`
- **THEN** single-repository custody and receipt behavior SHALL remain unchanged

### Requirement: Supervisor installation evidence
The probe SHALL identify the effective npm or standalone OpenSpec using local version evidence and keep personal worksets outside delivery authority.

#### Scenario: Offline version check
- **WHEN** the Supervisor checks an installation
- **THEN** prefer version --json, allow strict --version fallback for unsupported commands, enforce at least 2.4.2 and any higher project minimum, and require explicit online authority for --check.

#### Scenario: Personal workset
- **WHEN** a workset includes a repository or external store
- **THEN** preserve approved worksetRoots, independently verify linked checkout custody and store binding, and exclude private member paths from shared evidence.

#### Scenario: External store
- WHEN probing a product with a separate store
- THEN use store AGENTS.md only on product ENOENT and preview in the store only if local openspec/ is absent. Reject unsafe policy or invalid or duplicate pins

#### Scenario: Readiness prompt
- WHEN update preview asks
- THEN block unless 2.4.2 reports only legacy-artifacts, changes and failures are empty, global changes absent or empty and all legacy artifacts are verified tracked .windsurf/workflows/openspec-*.md pointers to local skills/.../SKILL.md via bounded, link-free regular files inside the checkout

### Requirement: Project configuration
Validate placement, operations and Copilot apart from metadata. Setup docs SHALL require Node 22.20.0+ and CLI 2.4.2+.

#### Scenario: Project settings
- **WHEN** a project declares skillsScope, operations or githubCopilot
- **THEN** validation accepts project or global placement, optional string lists for apply and archive guidance and optional boolean cloudAgent, rejecting invalid values

#### Scenario: Freshness inspection
- **WHEN** a Driver checks skill freshness
- **THEN** the Driver inspects update dry-run output and stops on prompts, failures, unverifiable files or global edits without automatically forcing init or update

#### Scenario: Probe
- WHEN testing 2.4.2
- THEN verify all Explore and router files

### Requirement: Bounded Supervisor readiness probes
The wiki Supervisor SHALL allow 15000 ms per offline OpenSpec JSON readiness command by default, retain 3000 ms for lightweight discovery and fail closed on timeout with the logical command and effective budget in milliseconds.

#### Scenario: Healthy preview on a slow filesystem
- **WHEN** doctor, env-probe or wave-plan readiness lint checks a valid installation and the clean update preview needs 3100 ms
- **THEN** each invoked OpenSpec `version --json`, `config list --json`, `workset list --json` and `update --dry-run --json` receives 15000 ms and readiness succeeds
- **AND** ordinary tool discovery and diagnostic `--version` probes retain 3000 ms

#### Scenario: Timeout at any readiness step
- **WHEN** any of those four checks returns `error.code` equal to `ETIMEDOUT`, even with plausible stdout
- **THEN** readiness fails and identifies the timed-out OpenSpec command and effective milliseconds, including any test override
- **AND** the diagnostic omits executable paths, member paths, child output and raw error details

#### Scenario: Legacy version fallback times out
- **WHEN** OpenSpec reports that the version subcommand is unsupported and the diagnostic `openspec --version` fallback returns `ETIMEDOUT`
- **THEN** readiness fails and identifies `openspec --version` as timed out after 3000 ms by default or the effective test override
- **AND** the diagnostic omits private paths and child output, and fallback output cannot establish readiness

#### Scenario: A completed response fails admission
- **WHEN** a command exits unsuccessfully or returns malformed JSON, unverified installation evidence, conflicting worksets, skill drift or an unsafe preview
- **THEN** readiness still fails with its applicable non-timeout diagnosis
- **AND** a prompting preview remains blocked except for the verified OpenSpec 2.4.2 tracked Windsurf routes case with only the legacy-artifacts note, empty changes and failures and absent or empty global changes
