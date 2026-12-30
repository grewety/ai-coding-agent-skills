## MODIFIED Requirements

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

### Requirement: Derived train observation
The snapshot SHALL derive bounds from the existing grant, validated extension history and verified claims without introducing a duplicate state file, and report pause independently from train state.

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
- **THEN** Report `unverified` with `train.reason: "handover-without-grant"`, null wave and bounds, and the diagnostic `{ vault, project, field: "train", reason: "handover-without-grant" }`. The rotation companions `rotation-prompt.md` and the rotation ledger (for example `rotation.json`) under `waves/<wave>/` do not count as active runner evidence or change the reason to `invalid-evidence`. Assert the train fields and exact diagnostic in fixtures for `handover.md` alone and alongside both companions. Infer no runner authority.

#### Scenario: Invalid evidence takes priority
- **WHEN** a grant is unreadable, corrupt or mismatched, or a handover without a grant accompanies wave state, claim, settlement, extension or conflicting lock evidence
- **THEN** report `unverified` with reason `invalid-evidence`, null wave and bounds and a diagnostic for the failure, even when a handover exists. Retain independent pause observations.

#### Scenario: Pause is separate
- **WHEN** wave-train.pause or the grant pause file exists
- **THEN** set paused true independently of state, and diagnose inaccessible pause evidence rather than claiming it is absent.
