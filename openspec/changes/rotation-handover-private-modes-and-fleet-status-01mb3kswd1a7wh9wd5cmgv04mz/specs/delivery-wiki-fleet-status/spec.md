## ADDED Requirements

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

## MODIFIED Requirements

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
