## MODIFIED Requirements

### Requirement: Standalone admission command

`skills/delivery-operations/release-train-supervisor/scripts/contribution-admission.mjs` SHALL parse operator and dispatch options independently of the wiki CLI and call the trusted wiki-contribution-intake.mjs exports. It SHALL keep preview and dispatch preflight read-only and restrict approval and revocation to the authenticated operator writer.

#### Scenario: Consistent private root selection

- **WHEN** the standalone command runs with `--preview`, `--approve`, `--revoke` or `--preflight`
- **THEN** it SHALL resolve `--records-root` and `--config-root` as explicit library options with the same custody checks as brief-move, wave-plan and wiki-check
- **AND** for the wiki self-project every caller SHALL compare canonical paths for all supplied explicit sources including `--records-root` (`options.recordsRoot`), `RECORDS_ROOT`, `OPENSPEC_DELIVERY_RECORDS_ROOT` and any active verified self-binding from `[projects.wiki]` or `settings.wiki_records_root[_<platform>]`
- **AND** only when all these sources are absent SHALL `XDG_STATE_HOME` supply the base for the scoped `wiki-<hash>` default. Any explicit source excludes this unused fallback from comparison. Invalid inputs SHALL block without fallback
- **AND** other projects SHALL retain canonical comparison of explicit records sources and the project path derived from explicit `XDG_STATE_HOME`
- **AND** every caller SHALL separately compare canonical configuration sources (`options.configRoot`, `OPENSPEC_DELIVERY_CONFIG_ROOT` and the project path derived from explicit `XDG_CONFIG_HOME`)
- **AND** disagreement SHALL immediately block with `records-root-ambiguous` or `config-root-ambiguous` respectively, without precedence or fallback
- **AND** only an unspecified root uses platform defaults
- **AND** for every project other than the `wiki` self-project, every root must match the verified project binding
- **AND** for the `wiki` self-project, the records root must match the verified self-binding when present

#### Scenario: A sole explicit wiki records root with an XDG state base

- **WHEN** `XDG_STATE_HOME` is set, no wiki self-binding exists and a single valid private root differs from the derived scoped default
- **AND** the caller runs each case both without a `vault_id` and with a valid private `vault_id`
- **AND** each of `--records-root`, `RECORDS_ROOT` and `OPENSPEC_DELIVERY_RECORDS_ROOT` supplies that root alone in a separate run
- **THEN** each run SHALL select the explicit root without `records-root-ambiguous` and retain all custody, evidence and revocation checks
- **AND** even with both values set, `vault_id` affects only the default key and `XDG_STATE_HOME` only the default base. The `wiki-<hash>` fallback applies only when no explicit source applies
- **AND** supplying a second explicit source with a different canonical path SHALL block with `records-root-ambiguous`

#### Scenario: Pinned legacy self-binding with an XDG state base

- **WHEN** `XDG_STATE_HOME` is set and a verified `[projects.wiki]` binding pins the legacy `openspec-delivery/wiki` directory with all explicit records inputs absent or canonically equal to the pin
- **THEN** admission SHALL use the pinned store without `records-root-ambiguous` and retain all evidence and revocation checks
- **AND** a conflicting explicit CLI or environment records path SHALL still block with `records-root-ambiguous`

#### Scenario: Runtime location

- **WHEN** contribution-admission.mjs invokes wiki-contribution-intake.mjs
- **THEN** the CLI and library SHALL each verify execution from the trusted primary or installed runtime and refuse linked Driver or agent worktrees, foreign or contribution checkouts and unverifiable origins before private access

### Requirement: Fresh admission at every transition

Wiki and Supervisor SHALL require current matching admission before any intake lane promotion (including brief-move to next or now), any intake status or stage rewrite, wave-plan selection and every planning dispatch or retry. They SHALL preserve ADR 006 live checks and refuse incomplete evidence, holds, revocation and ambiguous origin without mutating the brief or dispatching it.

#### Scenario: Rewrite without a lane change

- **WHEN** a caller attempts a status or stage update on an intake brief without verified admission
- **THEN** the update fails before writing even if the lane is unchanged

#### Scenario: Live issue refusal

- **WHEN** a github-issue-<n> brief lacks valid provenance, evidence_sha256 or source_issue_sha256, the issue body changes, approval is absent or stale, actor identity fails, wave:hold or a trusted /hold applies, or live verification is unavailable
- **THEN** promotion fails before rewriting status, the wave excludes the brief and dispatch refuses even a previously prepared plan
- **AND** offline wiki-check reports invalid local pins and cannot grant live admission

#### Scenario: Discussion or comparison drift

- **WHEN** a selected issue or review comment is edited or removed, or a PR base, head, merge_base or effective diff changes after review
- **THEN** the next boundary reports the changed source fields and requires renewed review even if the PR head alone still matches
- **AND** closed sources and incomplete comparisons cannot pass

#### Scenario: Local revocation

- **WHEN** the reader finds `status: held` or `review_revoked: true` in brief frontmatter or `status: "revoked"` in `$RECORDS_ROOT/intake/decisions/<change_id>.json`
- **THEN** every read immediately blocks admission and clearing a marker cannot restore a revoked decision

#### Scenario: Cleared hold in a tracked vault

- **WHEN** reading a Git-tracked brief, even after a lane move or rename
- **THEN** readers SHALL check revisions since `decision.decided_at`, including committed, staged and working-tree transitions
- **AND** if either frontmatter marker appeared after approval and was later cleared, admission requires a fresh authenticated `--approve` after clearance at `decision_revision + 1` matching current inputs
- **AND** uncertain tracked history blocks admission

#### Scenario: Isolated fixture without Git history

- **WHEN** an isolated fixture has no Git history
- **THEN** active brief markers still block and durable revocation uses the authenticated `--revoke` writer

#### Scenario: Declared manual intake

- **WHEN** an external-manual brief has missing, conflicting or unverifiable origin, source reference, snapshot or decision pins
- **THEN** admission fails without a legacy fallback
- **AND** a verified manual transfer requires the same reviewed outcome and policy checks as automated intake

#### Scenario: Ordinary legacy brief

- **WHEN** an existing maintainer brief has no intake_origin, evidence_sha256, source_issue_sha256, github-issue-<n> slug, intake- markers, reserved identity or other external intake signals
- **AND** the verified canonical records root matching the project binding confirms no intake snapshot, analysis, decision or association record exists for either change_id or source_ref
- **THEN** its existing workflow continues without requiring an intake decision

#### Scenario: Legacy project without an intake store

- **WHEN** no records store is configured and the default records root or its intake directory does not exist, with conclusive legacy absence also verified for the wiki self-project
- **THEN** a brief with zero external intake signals continues on the ordinary legacy path without failure or store creation
- **AND** external signals require verified evidence and a missing or unreadable store blocks intake
- **AND** an invalid, missing, unreadable, ambiguous or symlinked explicitly configured store blocks even a marker-free brief

#### Scenario: Removed intake markers

- **WHEN** visible intake markers have been stripped but a trusted association or record exists for either change_id or source_ref, or absence is inferred from an override alone, a non-canonical or unverified store or an inconclusive lookup
- **THEN** legacy fallback is denied and the brief is held for verification

#### Scenario: Empty scoped store and stripped markers
- **WHEN** a self-project brief has no visible intake markers and even the new intake directory is missing
- **THEN** intake, grooming, offline checks, promotion, rewrite, selection and dispatch SHALL verify absence in both the effective store and the legacy standalone wiki store before allowing ordinary handling
- **AND** matching associations, snapshots, analyses, decisions or revocations by change or source, unsafe paths and inconclusive reads SHALL hold the brief without mutation or launch

#### Scenario: Marker-free wiki dispatch without a verified vault
- **WHEN** a Supervisor receives a marker-free `wiki` brief without a verified `vault` in the Orca binding or Herdr request
- **THEN** it SHALL hold dispatch before any ordinary return or launch, even if no intake records are visible

#### Scenario: Isolated Supervisor dispatch
- **WHEN** an independently installed Supervisor evaluates a wiki brief before any marker-free return
- **THEN** it SHALL verify vault and store identity without assuming an adjacent wiki package, apply the same legacy check and refuse unavailable proof
- **AND** a verified explicitly pinned legacy run SHALL retain its store through authorized runtime and pin upgrade subject to all ambiguity, proof and revocation checks
