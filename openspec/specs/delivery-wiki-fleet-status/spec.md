---
metadata_version: 1
artifact: spec
capability: delivery-wiki-fleet-status
---
# delivery-wiki-fleet-status Specification

## Purpose

Define advisory fleet discovery, observation and grant-aligned rotation for delivery wiki vaults.

## Requirements

### Requirement: Untrusted fleet discovery
The fleet-status command SHALL discover vaults using only Node filesystem operations and treat discovered content as untrusted data without importing or executing it.

#### Scenario: Aliases and cycles
- **WHEN** repeated roots or matching symlinks or junctions resolve to the same vault
- **THEN** match names before realpath, retain a display alias, deduplicate canonical paths case-insensitively on Windows, never descend through links, prune .git, node_modules, .worktrees and caches, and stop at matched vaults.

#### Scenario: Discovery bounds and shape
- **WHEN** invoked with repeated --root or --vault, optional --filter, --max-depth, --now and --json
- **THEN** default the filter to `*-delivery-wiki` and depth to 3, require projects directory and regular scripts/wiki.mjs, and report inaccessible roots and unsupported vaults as diagnostics without running vault code or subprocesses.

### Requirement: Advisory fleet snapshot
Fleet status SHALL emit schema_version 1, observed_at_ms, wikis with projects and structured diagnostics, using bounded local reads and no subprocesses. Telemetry SHALL NOT authorize any operation.

#### Scenario: Available counts
- **WHEN** lane and intake directories are readable
- **THEN** report eligible Markdown counts for now, next, later, parked and contributed, including zero for known empty directories. Resolve bus state read-only from `VAULT_STATE` or the sibling `.vault-state-<sha256>` directory using the existing vault lock path rules, without calling `vaultState()` or publishing state. Attribute bus counts strictly to the project in `bus/target.json`: count incoming `.json` files. Staged `bus/inbox/pending` filenames are `<uuid>-<name>` with a 37-character UUID-hyphen prefix; strip that prefix to look up `bus/inbox/held/<name>.receipt`. Count staged pending messages with a matching receipt as held and those without one as pending. Ignore orphaned held receipts after a commit or reject drain, or emit an advisory diagnostic. A held-then-committed fixture asserts `held === 0`. If Supervisor notes are counted, report `$RECORDS_ROOT/inbox/` separately as `inbox.pending_notes`. Conflicting or foreign-host state yields null and a diagnostic.

#### Scenario: Clean optional absence
- **WHEN** a records root that passes the platform checks below lacks both `portfolio-<project>-budget.json` and `inbox/`, a real readable `briefs/` lacks any of the five active lanes, and the bus is unconfigured
- **THEN** report `budget: null`, `inbox.pending_notes: 0`, zero for each absent lane and null incoming, pending and held counts. Each absence independently contributes no diagnostic. Pin the complete schema 1 snapshot with empty diagnostics when all remaining evidence is healthy.

#### Scenario: Platform-specific records custody
- **WHEN** fleet status observes records on either platform
- **THEN** Check the records root and each present entry in process for readability, expected type (real directory or regular file), stable `realpath` and filesystem identity. Reject symlinks, junctions, reparse points and wrong types at the entry or anywhere in its ancestry. On POSIX (`process.platform !== "win32"`), additionally require `uid === process.geteuid()` and `(mode & 0o077) === 0` on the records root and each present records entry.
- **AND** On Windows (`process.platform === "win32"`), private-record writers in `record-io.mjs` enforce NTFS ACL privacy. Fleet status performs the structural and readability checks without calling `verifyWindowsAcl` or spawning any subprocess. A healthy vault receives no diagnostic for the absence of an ACL probe.

#### Scenario: Platform failures
- **WHEN** a records root or entry fails a required platform check
- **THEN** treat the affected evidence as unavailable. Cover POSIX denied reads, owner mismatch and unsafe permissions even under elevated test users. Pair a healthy Windows fixture with unreadable, wrong-type, junction and other reparse-point fixtures. Assert scoped diagnostics for failures and trap subprocess calls on both platforms.

#### Scenario: Unconfigured bus
- **WHEN** the sibling locator is cleanly absent without conflicting state, or valid local state lacks the bus directory or its target file
- **THEN** treat the bus as unconfigured without creating state or emitting a bus diagnostic. Preserve independently observed notes.

#### Scenario: Unsafe bus state
- **WHEN** an existing locator or state has a missing or inconsistent required pin, a redirected path, foreign host, corrupt record or invalid target project
- **THEN** return null bus counts with a structured diagnostic even if the target is missing. A configured target still requires readable intake directories.

#### Scenario: Unavailable evidence
- **WHEN** a required parent is missing, the applicable POSIX or Windows records checks fail, or an observed entry is linked, redirected through a junction or reparse point, unreadable, of the wrong type, oversized, malformed, mismatched or otherwise invalid
- **THEN** report the affected value as null with a structured reason, never fabricate zero, and retain independently available observations. Do not expose private paths or record contents. Missing or unsafe records roots invalidate train, budget and notes. Missing or unsafe briefs parents invalidate lane counts.

#### Scenario: Train and budget output
- **WHEN** evidence is available
- **THEN** report train state, paused, wave, max_waves, waves_remaining, deadline_ms and reason. `train.wave` is the ordinal of the open claim if present, otherwise the number of consumed claims (zero before any claim); ambiguous or invalid claims yield null and a diagnostic. Report budget paused, signals, and daily_usd and weekly_usd as `{ used, cap }` in USD. A valid ledger with no configured limit uses `cap: null` within `{ used, cap }` to mean uncapped without an unavailable-evidence diagnostic. An absent budget ledger under verified records yields silent `budget: null`. A present invalid ledger yields `budget: null` with a diagnostic. Never fabricate zero usage. Cover all three cases and pin the complete JSON schema in a golden fixture; report other unavailable fields or objects as null with diagnostics.

### Requirement: Private records binding
Project bindings SHALL accept an optional absolute `records_root` and platform-specific `records_root_win32`, `records_root_linux`, and `records_root_darwin` in private _meta/local.md with portable POSIX and Win32 path validation and reject control characters and backticks.

#### Scenario: Legacy binding
- **WHEN** records_root is omitted
- **THEN** use the private wiki self-project resolver for the verified self-project and otherwise use ADR 005 standalone state defaults for the platform and report unavailable evidence as null with a diagnostic; existing bindings remain valid and local.md remains gitignored. Platform-specific keys have the same `rootKey` precedence and plain fallback as `repository_root_*` and `openspec_store_root_*` in `scaffold-paths.mjs`. Multi-project snapshots exclude the global `OPENSPEC_DELIVERY_RECORDS_ROOT` override from per-project defaults.

#### Scenario: Shared Windows and WSL2 binding
- **WHEN** a shared `_meta/local.md` has Windows and Linux records root variants, or a root is foreign-platform, missing, or unusable
- **THEN** select the local variant with the same precedence; unavailable roots affect only that project’s records-derived fleet fields, which are null with a diagnostic, and never throw or invalidate `readBindings` for wave-plan, reconcile, rotation, or heartbeat.

#### Scenario: Offline self-project discovery
- **WHEN** global RECORDS_ROOT and OPENSPEC_DELIVERY_RECORDS_ROOT point elsewhere
- **THEN** fleet SHALL ignore both and resolve private settings and rows entirely in process without writes, subprocesses or vault code
- **AND** invalid or foreign-only selections yield null records observations and a diagnostic without disturbing lane or bus counts

#### Scenario: Shared private records
- **WHEN** distinct canonical vaults share a canonical self-project records root through a copied ID or explicit binding
- **THEN** every affected row SHALL return null for inbox.pending_notes, train and budget with records-root-shared identifying only peer aliases
- **AND** retain independent lane and bus counts without exposing paths, IDs or note contents

#### Scenario: Old shared state
- **WHEN** fleet finds unattributed state in the old wiki namespace
- **THEN** emit one legacy-wiki-records-unattributed advisory per distinct legacy store across the snapshot and exclude that evidence from scoped totals
- **AND** omit this advisory when no such state exists

### Requirement: Derived train observation
The snapshot SHALL derive bounds from the existing grant, validated extension history and verified claims without introducing a duplicate state file, and report pause independently from train state. It SHALL classify only a clean interactive handover without a grant as advisory train evidence.

#### Scenario: Effective bounds
- **WHEN** a valid grant and extension and claim evidence are available
- **THEN** max_waves reflects effective extensions, waves_remaining equals effective max_waves less consumed claims, defined as all verified `waveInventory` / `claimWave` claim slots including an open claim, and deadline_ms is the earlier of grant expiry and effective wall deadline.

#### Scenario: Train states
- **WHEN** a lock exists
- **THEN** parse `runner.lock/owner.json` and require `machine` to match the local hostname hash before `process.kill(pid, 0)`: success or `EPERM` means running, `ESRCH` means crashed, and foreign machine, missing or malformed owner, or any other error means unverified with a diagnostic. Apply this exact precedence: (1) invalid, malformed, conflicting or mismatched `grant.json`, claim or lock evidence, or prompt-driven active wave artifacts without a grant, yields `unverified`; (2) verified `runner.lock/owner.json` determines `running`, `crashed`, or `unverified` on a foreign or unverifiable host; (3) an open verified claim yields `held`; (4) an expired or wave-exhausted grant yields `ended`; (5) a valid unspent grant yields `ready`; (6) clean absence of a grant and active wave artifacts yields `idle`. Fixtures with an expired grant and an open claim and with an exhausted grant and an open claim both yield `held` absent higher-precedence evidence.

#### Scenario: No grant
- **WHEN** no grant exists and there are no active wave artifacts
- **THEN** report idle with reason `no-grant` in the absence of a lock.

#### Scenario: Interactive handover without a grant
- **WHEN** `grant.json` is absent and the only active evidence is readable regular `waves/wave-*/handover.md` from interactive work or rotation
- **THEN** Report `unverified` with `train.reason: "handover-without-grant"`, null wave and bounds, and the diagnostic `{ vault, project, field: "train", reason: "handover-without-grant", severity: "advisory" }`. The rotation companions `rotation-prompt.md` and the rotation ledger (for example `rotation.json`) under `waves/<wave>/` do not count as active runner evidence or change the reason to `invalid-evidence`. Assert the train fields and exact diagnostic in fixtures for `handover.md` alone and alongside both companions. Infer no runner authority.

#### Scenario: Invalid evidence takes priority
- **WHEN** a grant is unreadable, corrupt or mismatched, or a handover without a grant accompanies wave state, claim, settlement, extension, receipt or conflicting lock evidence
- **THEN** report `unverified` with reason `invalid-evidence`, null wave and bounds and a diagnostic for the failure, even when a handover exists. Retain independent pause observations.

#### Scenario: Pause is separate
- **WHEN** wave-train.pause or the grant pause file exists
- **THEN** set paused true independently of state, and diagnose inaccessible pause evidence rather than claiming it is absent.

#### Scenario: Ungranted runner mutations
- **WHEN** no grant exists and any project change has `<change_id>/runner-slot.json`, or the waves directory has `<wave_id>.json` or `wave-*/state.json`, with or without a handover
- **THEN** report unverified with reason `invalid-evidence`, null wave and bounds, an error diagnostic and independently observed pause. Linked, corrupt or inaccessible conflict evidence cannot qualify for an advisory.

### Requirement: Grant-aligned rotation
Session rotation SHALL derive its deadline and remaining waves from the same grant, extension and claim evidence when a grant exists and fail closed on invalid or unavailable evidence.

#### Scenario: Grant present or absent
- **WHEN** a grant is present
- **THEN** require `grant.project === projectKey` and use derived bounds rather than caller flags, preserving expiry and exhaustion checks; a mismatch fails closed in rotation and yields unverified and null dependent fields with a diagnostic in fleet status. For `--project all` with a grant, require an explicit single `--project <name>` or an unambiguous single non-wiki project matching `grant.project`; fail closed on ambiguity or mismatch. When no grant exists, explicit CLI bounds remain the fallback.

#### Scenario: Rotation with a final open wave
- **WHEN** `session-rotation.mjs` rotates with `--mid-wave`, exactly one verified open claim and an unexpired grant
- **THEN** carry the active wave as resumable work by passing `max(1, waves_remaining)` to validation, even when the open claim is the final granted wave and `waves_remaining === 0`.

#### Scenario: Rotation at exhaustion or expiry
- **WHEN** normal boundary rotation follows final settlement, or `--mid-wave` rotation has an expired grant
- **THEN** refuse rotation; normal boundary rotation requires `waves_remaining >= 1` and fails closed at zero. Fixtures cover both refusals and the allowed final open wave.

### Requirement: Existing vault runtime compatibility
Fleet status SHALL be included in portable packaging and managed runtime inventories while retaining compatibility with older valid runtime manifests.

#### Scenario: Existing vault upgrade
- **WHEN** a valid 1.41.0 vault upgrades
- **THEN** recognize its historical baseline and install the new runtime without treating the absent new file as unmanaged drift.

### Requirement: Private rotation documents
Wave planning and session rotation SHALL publish each handover and rotation prompt atomically with owner-only access and reject unsafe paths before replacement.

#### Scenario: Creation and replacement
- **WHEN** `wave-plan --emit-rotation` with explicit handover or rotation files or session rotation creates or replaces a private document under umask 002, 022 or 077
- **THEN** each published POSIX file has mode 0600 from staging through publication, its parent and any intermediate `waves/` have mode 0700, and the session records root is private
- **AND** Windows writers verify private ACLs on the corresponding directories and files. Successful publication preserves document bytes and existing CLI output semantics.

#### Scenario: Unsafe publication
- **WHEN** an ancestor is linked or redirected, a required directory or existing destination fails ownership, privacy or type checks, or an identity changes during staging
- **THEN** fail closed without replacing the affected destination, repairing permissions or launching a successor. Check both requested paths before the first write, including explicit paths outside the standard layout.

### Requirement: Safe records diagnostics
Fleet status SHALL retain schema v1 and its vault identifiers and provide actionable permission failures for every inspected private entry without exposing private absolute paths, binding locations, record contents or secrets.

#### Scenario: Locate unsafe evidence
- **WHEN** a private root, directory, note, ledger, runner entry or rotation document fails the POSIX owner or permission check
- **THEN** retain the diagnostic vault, project, field and reason `Unsafe record permissions`, add `severity: "error"`, `record` and `remediation`, and leave affected evidence unavailable
- **AND** use `.` for the root or validated slash-separated relative identifiers such as `inbox/note.md`, `portfolio-demo-budget.json` and `waves/wave-1/handover.md`. Recommend checking ownership and restoring 0700 directories or 0600 files without changing anything.

#### Scenario: Hostile names
- **WHEN** a component is untrusted, escapes containment, includes controls, traversal, separators or drive syntax, or cannot be validated
- **THEN** substitute a fixed redaction marker without echoing the unsafe text or raw filesystem errors in JSON, text or stderr. Preserve subprocess-free inspection on every platform, including Windows structural checks.

### Requirement: Provenance of missing project records
Fleet status SHALL distinguish a verified idle project's absent default records leaf from unavailable storage while retaining null records-derived observations.

#### Scenario: First use
- **WHEN** the resolved ADR 005 project directory alone is absent with ENOENT below a verified accessible parent, lane inventory is verified and `lanes.now === 0`
- **THEN** retain the records_root diagnostic and reason with `severity: "advisory"` and `provenance: "default-uninitialized"`. Leave train, budget and inbox.pending_notes null and preserve independent counts. A verified absent optional lane counts as zero.

#### Scenario: Missing evidence cannot establish idle
- **WHEN** a plain or platform override is missing, its binding is invalid, an ancestor is unavailable, the path is unsafe or unstable, or default absence accompanies active or unverifiable lanes
- **THEN** report a records_root error with severity error and source provenance of `explicit`, `platform`, `default` or `unknown` as applicable. Keep the same three nulls. Never append another project component, fall back from an invalid override or initialize storage.
