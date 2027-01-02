---
metadata_version: 1
artifact: spec
capability: external-contribution-intake
---
# external-contribution-intake Specification

## Purpose

Let maintainers inspect and replay bounded evidence from public contributions without executing contributed content or granting delivery authority.

## Requirements

### Requirement: Private reproducible evidence

Both `issue-intake` and `brief-new` SHALL accept `--records-root <dir>` (default `RECORDS_ROOT`), store canonical UTF-8 JSON outside Git at `$RECORDS_ROOT/intake/snapshots/<sha256>.json` and bind `evidence_sha256` independently of time, change ID and lane. Explicit private pruning under ADR 005 SHALL retain a snapshot if any reference is active, uncertain or shipped less than seven days ago and remove a snapshot only after verifying every referencing change shipped at least seven days ago.

#### Scenario: Preview and replay

- **WHEN** a maintainer previews a source, writes it and replays unchanged input with reordered keys at a later time under a different pre-minted ID
- **THEN** preview writes nothing and both writes use the same verified object by direct digest lookup with separate observation records
- **AND** moving a brief leaves the object in place

#### Scenario: Unsafe or mismatched storage

- **WHEN** a write encounters a linked or tracked root, unverifiable custody or different bytes at the digest path
- **THEN** intake holds without overwriting evidence or creating a brief

#### Scenario: Shared retention

- **WHEN** authorized pruning evaluates a snapshot referenced by multiple changes
- **THEN** it retains the object while any reference is active, uncertain or shipped less than seven days ago
- **AND** it removes the verified object only after every reference has verified shipment at least seven days earlier

### Requirement: Declared manual origin

For external transfers, `brief-new` and `issue-intake --manual` SHALL require `--source-origin external-manual --source-ref <ref>` and exactly one of `--evidence-file <path>` or `--evidence-sha256 <hex>`. Both SHALL verify the reference and separate inbound evidence from outbound submissions. Manual intake SHALL reject `--online` and `--input`, validate and preview without writes by default and require `--write` to create or link a brief.

#### Scenario: Manual preview and write

- **WHEN** a maintainer supplies valid manual evidence without `--write`
- **THEN** intake reports the validated digest without persisting evidence or changing a brief
- **AND** repeating the request with `--write` creates or links the brief to the verified evidence

#### Scenario: Conflicting manual modes

- **WHEN** a maintainer combines `--manual` with either `--online` or `--input`
- **THEN** intake rejects the invocation before fetching data or writing records

#### Scenario: Equivalent manual inputs

- **WHEN** a maintainer imports a valid local snapshot and later supplies its verified digest for the same source
- **THEN** both routes bind `intake_origin: external-manual` and the same `evidence_sha256` without populating `upstream_pr` or `contributed_commit` or entering `briefs/contributed/`

#### Scenario: Invalid external evidence

- **WHEN** an external-manual brief omits its digest or supplies anything other than 64 lowercase hexadecimal characters
- **THEN** wiki-check fails the brief and admission holds

#### Scenario: Uncertain provenance

- **WHEN** origin signals conflict, evidence is missing or changed, a reference mismatches or both evidence options are supplied
- **THEN** intake holds without falling back to maintainer authorship or granting admission

#### Scenario: Existing maintainer brief

- **WHEN** a maintainer authors an ordinary brief without external signals or `intake_origin`
- **THEN** creation and validation require no evidence store or digest and existing outbound PR rules remain unchanged

### Requirement: Opt-in inbound capture

Online intake SHALL default to issues only, support `--pr <number>` for one inbound PR and `--include-prs` for combined discovery, and capture only public metadata. It SHALL preserve ADR 006 identity pins, holds, approval freshness and issue hash checks.

#### Scenario: Issue approval remains independent

- **WHEN** default online discovery returns issues and PRs and a trusted hold is outside the selected evidence comments
- **THEN** intake skips PR detail and compare requests, honors the hold and preserves `source_issue_sha256` alongside `evidence_sha256` on new issue briefs
- **AND** stale issue bodies, unpinned actors and offline replay cannot confer approval

#### Scenario: Pinned comparison

- **WHEN** an explicitly selected PR or one discovered with combined intake has complete verified GitHub compare data
- **THEN** the snapshot binds repository, number, base, head, merge_base and a deterministic effective diff digest
- **AND** capture neither promotes the PR nor checks out a fork, installs or runs contributed code, or publishes anything

#### Scenario: Selected discussion and attachments

- **WHEN** the maintainer selects issue or PR review comments containing Markdown links and images
- **THEN** only explicitly selected comment kinds, IDs and content digests enter the discussion evidence along with inert attachment metadata
- **AND** no link or attachment is fetched and missing or foreign IDs hold capture

### Requirement: Complete bounded observations

Intake SHALL hold incomplete pagination, uncertain origin, changed content, comparisons exceeding 300 files and canonical snapshot payloads exceeding 256 KiB before writing affected evidence or briefs.

#### Scenario: Inclusive boundaries

- **WHEN** complete evidence contains exactly 300 independently verified files and 262144 canonical UTF-8 bytes
- **THEN** neither limit alone prevents capture

#### Scenario: Excess or truncation

- **WHEN** a comparison has 301 files, 300 files without proof of completeness, a missing page or a payload of 262145 bytes
- **THEN** the affected capture is held without truncation or partial publication

#### Scenario: Source drift

- **WHEN** the issue body, selected comment digest, PR pins or effective comparison changes between inspection and write or differs from a retained binding
- **THEN** intake preserves prior evidence and holds the changed source for fresh inspection

### Requirement: Isolated analyst admission

The Supervisor SHALL require explicit selection and fresh proof of effective denial of credentials, tools including shell, writes and network, persistent memory and dispatch before analyst launch. It SHALL provide only bounded, verified snapshot data to a fresh isolated session and keep contribution text out of privileged prompts, skills, runbooks and memory.

#### Scenario: Explicitly configured runtime

- **WHEN** an operator selects Hermes or Claude for verified evidence
- **THEN** Hermes requires an isolated profile with empty effective toolsets, disabled memory and verified ephemeral session settings that disable history and transcript recording
- **AND** Claude requires `--tools "" --disable-slash-commands --setting-sources "" --no-session-persistence --strict-mcp-config --mcp-config <path>` with both empty arguments preserved and a verified file containing only `{"mcpServers":{}}`
- **AND** the Supervisor verifies that neither runtime loads hooks, plugins, repository or project instructions or persistent memory
- **AND** the Supervisor verifies that neither Claude nor Hermes writes persistent session history or transcripts containing the contribution envelope or analyst output
- **AND** launch requires proof of all denials for the exact invocation

#### Scenario: Parent has credentials and dispatch access

- **WHEN** the parent environment contains API, GitHub or host tokens, other credentials or repository dispatch handles
- **THEN** before launch the Supervisor verifies the scrubbed child environment and inherited handles pass none of them and that the analyst has no dispatch or routing controls
- **AND** inference authentication stays outside analyst tool and file access, and any unverified exclusion prevents launch

#### Scenario: Uncertain isolation

- **WHEN** runtime selection is absent, configuration changes, inherited permissions remain or any denial cannot be verified
- **THEN** no analyst launches and only manual inspection is offered
- **AND** launch failure or timeout also permits no privileged fallback

#### Scenario: Unverified source text

- **WHEN** supplied source text lacks a matching snapshot identity and content digest or the input envelope exceeds 262144 UTF-8 bytes
- **THEN** automated analysis stops before launch without fetching links or substitute content

### Requirement: Bounded requirements record

Trusted wiki code SHALL accept only a single JSON object of at most 65536 UTF-8 bytes containing exactly `schema_version` equal to 1, `snapshot_sha256` matching the independently verified snapshot, `problem_statement`, `expected_behavior`, `observable_criteria`, `uncertainties` and `evidence_refs`.

#### Scenario: Field limits

- **WHEN** trusted code checks record bounds
- **THEN** the two prose fields must be nonblank strings of at most 4096 UTF-8 bytes each
- **AND** criteria and uncertainties must each contain at most 16 nonblank strings of at most 1024 UTF-8 bytes each, with at least one criterion
- **AND** references must contain 1 to 32 distinct objects with only `id` and `sha256` matching the same snapshot item
- **AND** values exactly at each bound are permitted

#### Scenario: Valid citations

- **WHEN** the validator checks an `evidence_refs` entry
- **THEN** it accepts only the literal string IDs `title` and `body` for the corresponding snapshot fields or `issue:<id>` and `review:<id>` for selected comments of that kind, with the positive decimal comment number written without leading zeros
- **AND** the entry must match the corresponding title or body SHA-256 digest, including the selected comment's body digest for a comment reference

#### Scenario: Invalid output

- **WHEN** JSON is malformed, keys repeat, a field is missing, mistyped or oversized, or an unexpected key including lane, owner, scope_paths, priority, commands, approval or policy occurs at any depth
- **THEN** validation rejects the entire result before saving or displaying analyst content

#### Scenario: Misattributed evidence

- **WHEN** the snapshot pin differs, a reference is absent or one item's ID is paired with another item's digest
- **THEN** the result is rejected even if both values separately exist

### Requirement: Private analysis and human review

Trusted code SHALL strip valid HTML comments and the listed bidi and invisible characters from prose before display or storage, enforce bounds before and after cleaning and reject empty required text. It SHALL save only explicitly requested validated canonical JSON outside Git at `$RECORDS_ROOT/intake/analyses/<analysis_sha256>.json` keyed by SHA-256 of those bytes. It SHALL keep analysis out of tracked briefs and provide a read-only, non-executable display for human review.

#### Scenario: Save and replay

- **WHEN** an operator previews, saves and replays unchanged analysis with reordered keys
- **THEN** trusted code computes `analysis_sha256` as lowercase SHA-256 hex over the cleaned record serialized as compact UTF-8 JSON with recursively sorted object keys, preserved array order, no trailing newline and no self-digest
- **AND** preview writes nothing, repeated saves reuse identical verified bytes and display revalidates the analysis and snapshot without mutation

#### Scenario: Terminal controls and active markup

- **WHEN** trusted code has stripped valid HTML comments and the following bidi and invisible characters from decoded prose (U+061C, U+200B–U+200D, U+200E, U+200F, U+202A–U+202E, U+2060–U+206F (including U+2066–U+2069) and U+FEFF)
- **THEN** it rejects malformed or unclosed HTML comments and residual C0 controls (0x00–0x1F except tab and LF), DEL (0x7F) and C1 controls (0x80–0x9F) before storage or display
- **AND** ordinary spaces, tabs and LF are allowed within prose, while lone ESC, CR and BS and ANSI CSI and OSC sequences including OSC 8 hyperlinks and OSC 52 clipboard writes are rejected
- **AND** the read-only renderer escapes Markdown and HTML markup and links so accepted content appears only as inert text

#### Scenario: Unsafe or changed records

- **WHEN** a private path is linked or tracked, custody is uncertain, stored bytes differ or the snapshot is unavailable
- **THEN** the operation fails without overwriting records or displaying unverified content

#### Scenario: Misleading prose

- **WHEN** otherwise valid prose suggests running a command, changing priority or bypassing approval
- **THEN** the cleaned suggestion appears only as inert untrusted text with citations for human judgment
- **AND** no semantic detection guarantee, command execution, routing, ownership, scope, priority, policy, approval, hold, dispatch or brief change follows from the analysis

### Requirement: Operator decision bound to the reviewed outcome

Trusted code SHALL show the operator the source identity and revision, requirements, observable criteria, exclusions, scope, sensitive areas and separate side effects before accepting an explicit decision. It SHALL bind that decision to the project, repository, change and a canonical tuple of `evidence_sha256`, `reviewed_brief_sha256` and `admission_policy_sha256`. Only the pre-existing trusted policy SHALL govern admission.

#### Scenario: Stable review

- **WHEN** an operator reviews an unchanged outcome with reordered object keys or changes only lane, status, stage, updated, next_action, worktree_head or prs
- **THEN** the tuple remains identical and independent holds and phase grants are checked afresh
- **AND** any selected analysis_sha256 is verified against the snapshot and bound into reviewed_brief_sha256

#### Scenario: Changed outcome or policy

- **WHEN** requirements, criteria, scope, exclusions, requested effects or associated analysis change, or policy changes in trusted PROJECT.md trusted_approvers, trusted_lifecycle_sha256, lifecycle_policy, merge_authority, the B2 admission rule version or `intake_decision_auth` (method, operator_id, operator_public_key_sha256 or both bridge_binding_sha256 and bridge_verifier_sha256 and the resolved private trust-anchor key or binding digest)
- **THEN** trusted code blocks the stale decision and reports the affected fields with concise digest differences without quoting untrusted prose
- **AND** matching hashes supplied by a contributor, a different change's decision or a proposed policy update cannot authorize the transition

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

### Requirement: Trusted operator configuration

Before writing or verifying an intake decision, trusted code SHALL resolve the method and operator from pre-existing trusted `PROJECT.md` frontmatter and verify the corresponding trust anchor. It SHALL refuse contribution or candidate changes to that frontmatter or key configuration. Missing or unverifiable required proof configuration SHALL block both writing and admission without fallback.

#### Scenario: Configured proof method

- **WHEN** PROJECT.md contains intake_decision_auth
- **THEN** it SHALL be a single-line JSON scalar such as `intake_decision_auth: {"method":"github-approver","operator_id":"forgegod"}`
- **AND** wiki-contribution-intake.mjs and wiki-check.mjs SHALL strictly decode and schema-check the scalar from unchanged parseFrontmatter, rejecting indented subkeys, duplicate or unknown keys, invalid types, malformed pins and trailing data

#### Scenario: Operator identity

- **WHEN** trusted code resolves the decoded configuration
- **THEN** it SHALL require a pinned `operator_id` and a `method` of `ed25519`, `decision-gate-bridge` or `github-approver` for intake decisions
- **AND** for `github-approver` it SHALL verify the authenticated actor against that operator and the exact `<login>:<numeric_user_id>` entry in `PROJECT.md` `trusted_approvers`
- **AND** for either local method it SHALL match the configured operator and method-specific pin against the verified private host and project file

#### Scenario: Private anchor custody

- **WHEN** resolving Ed25519 or bridge proof for a write or admission check
- **THEN** trusted code SHALL use `$CONFIG_ROOT/intake-operator-key.json`, defaulting to `$XDG_CONFIG_HOME/openspec-delivery/<project>/intake-operator-key.json`, or the explicit operator selection `--operator-key-config <path>` under the same guards
- **AND** it SHALL verify a regular non-symlink file with no linked ancestors in a verified private directory outside Git checkouts, Driver and agent workspaces and all their writable roots
- **AND** for Ed25519 the SHA-256 of decoded SPKI DER `public_key` bytes must match `intake_decision_auth.operator_public_key_sha256`
- **AND** for the bridge the SHA-256 of canonical JSON containing the `channelBinding` and `responderBinding` secret hashes must match `intake_decision_auth.bridge_binding_sha256` and both hashes must match the authenticated session
- **AND** missing, unreadable, linked, malformed, mismatched or uncertain configuration prevents any decision write or admission

#### Scenario: Policy drift and absent configuration

- **WHEN** trusted code computes `admission_policy_sha256`
- **THEN** it SHALL include trusted_approvers, trusted_lifecycle_sha256, lifecycle_policy, merge_authority, the B2 admission rule version and resolved intake_decision_auth with method, operator_id and the applicable operator_public_key_sha256 or both bridge_binding_sha256 and bridge_verifier_sha256
- **AND** changing the method, identity, actor pin, key or bridge binding immediately invalidates existing admission and produces a field-level diff without disclosing secrets
- **AND** absent configuration hashes as `intake_decision_auth: null`, preserves ordinary legacy non-intake briefs and cannot authorize an intake decision

#### Scenario: Gateway verifier rotation

- **WHEN** trusted code resolves the bridge ledger verifier
- **THEN** it SHALL verify the verifier against `verifier_sha256` in `$CONFIG_ROOT/intake-operator-key.json` and include that pin as `bridge_verifier_sha256` in `admission_policy_sha256`
- **AND** a missing or mismatched pin blocks admission and verifier rotation alone invalidates prior decisions with a field-level diff

### Requirement: Trusted decision writer

Only trusted code directly invoked by an interactive human operator SHALL write a decision after verifying independent operator proof over the exact canonical decision payload. The Supervisor (including Hermes) SHALL only display a read-only preview or Decision Card and relay an already authenticated decision or rejection reference. No Supervisor, Driver or automated agent SHALL create, sign, refresh, revoke or advance a decision.

#### Scenario: Operator proof

- **WHEN** an operator explicitly confirms a decision
- **THEN** the writer SHALL authenticate the entire proposed v1 payload (all fields except proof), including change_id, evidence_sha256, reviewed_brief_sha256, admission_policy_sha256, decision_revision, status and security_ack, as compact UTF-8 JSON with recursively sorted keys and no trailing newline
- **AND** it SHALL require a valid operator-held Ed25519 signature against a pre-existing public key outside agent and Driver write access, an authenticated decision-gate-bridge resolution with channelBinding and responderBinding matching the operator's authenticated session, or independently verified GitHub confirmation by a pinned trusted_approvers actor for that exact payload
- **AND** the proof must match the configured method, operator and current revision transition

#### Scenario: Agent using a pseudo-terminal

- **WHEN** a Driver, Supervisor, automated agent, non-interactive or unauthenticated caller attempts a write, even through a PTY or with a relayed proof
- **THEN** the writer refuses without creating or advancing any record, including for sessions marked by `CODEX_*`, `CLAUDE*`, `AGY_*`, `HERMES_*`, `ORCA_TERMINAL_HANDLE` or `HC_TERMINAL_ID`
- **AND** a TTY, stdin confirmation, absence of agent markers or editable frontmatter digests cannot authenticate an operator

### Requirement: Private decision revisions

The operator writer SHALL publish only at `$RECORDS_ROOT/intake/decisions/<change_id>.json` under guarded private directories with atomic revision checks and replacement. It SHALL refuse links, collisions, uncertain custody and malformed records. Admission SHALL require the latest approved revision and reject rollback.

#### Scenario: Exact version one record

- **WHEN** the writer records a decision
- **THEN** it SHALL persist exactly `schema_version: 1`, `project`, `repository`, `change_id`, `source_ref`, `decision_revision`, `status`, `evidence_sha256`, `reviewed_brief_sha256`, `admission_policy_sha256`, `security_ack`, `operator`, `decided_at` and `proof`
- **AND** decision_revision is a positive safe integer (`1 <= decision_revision <= Number.MAX_SAFE_INTEGER`), status is `approved` or `revoked`, and decided_at is a UTC ISO-8601 timestamp
- **AND** an unsafe revision or increment beyond that bound fails without replacing the record
- **AND** security_ack contains only boolean required and acknowledged and lowercase SHA-256 paths_sha256 for the normalized path set
- **AND** operator contains only actor and auth_method matching the verified proof

#### Scenario: Revocation and re-approval

- **WHEN** the authenticated operator invokes `contribution-admission.mjs --revoke` on approved revision N
- **THEN** only this writer atomically publishes `status: "revoked"` at `decision_revision + 1` in `$RECORDS_ROOT/intake/decisions/<change_id>.json` and refuses stale proofs, skipped revisions, concurrent replacement and replay of earlier records
- **AND** the first decision starts at 1 and every subsequent write advances exactly once
- **AND** re-approval requires a fresh authenticated approved decision at the revoked decision_revision + 1 matching current digests and required acknowledgment

### Requirement: Reverify retained decision proof

At every read, brief-move, wave-plan, wiki-check and contribution-admission dispatch preflight SHALL reverify the method-specific proof inside `$RECORDS_ROOT/intake/decisions/<change_id>.json` against current trusted policy, operator, canonical payload and latest revision. Filesystem custody alone SHALL never suffice.

#### Scenario: Ed25519 verification

- **WHEN** the method is ed25519
- **THEN** proof contains only a base64 signature in `proof.signature` verified anew over canonical payload bytes using public_key from the verified operator config whose key digest is bound into admission_policy_sha256

#### Scenario: Bridge verification

- **WHEN** the method is decision-gate-bridge
- **THEN** proof contains exactly card_id, selected_option, channel_binding, responder_binding and ledger_ref
- **AND** the reader verifies the gateway-secret-authenticated ledger entry through the verifier pinned in `$CONFIG_ROOT/intake-operator-key.json`, matching the card, option, both binding hashes, actor and exact payload digest including the tuple and revision

#### Scenario: GitHub verification

- **WHEN** the method is github-approver
- **THEN** proof contains exactly repository, issue_number, kind, id and body_sha256 and kind is `comment` and the reader rechecks the live comment on the bound issue or PR, exact UTF-8 body_sha256, reconstructed payload, freshness and holds under ADR 006
- **AND** offline checks fail closed for this method and for any github-issue-<n> brief

#### Scenario: Exact GitHub directive

- **WHEN** a PROJECT.md trusted_approvers actor posts a decision comment
- **THEN** the login and numeric user ID must match the pin and author association must be OWNER, MEMBER or COLLABORATOR
- **AND** approval requires the entire unedited body to match `/wave-admit evidence=<64-hex> brief=<64-hex> policy=<64-hex> rev=<safe-int>[ security-ack=<64-hex>]` with literal single spaces, lowercase hex, a positive decimal safe integer without leading zeros and no additional text
- **AND** evidence, brief, policy and rev must match evidence_sha256, reviewed_brief_sha256, admission_policy_sha256 and decision_revision respectively
- **AND** the bracketed suffix is present without brackets exactly when security review is required and must match security_ack.paths_sha256
- **AND** the verified creation timestamp binds decided_at and the verb binds status. GitHub revocation proof uses the same tuple with `/hold` in place of `/wave-admit` and still requires the authenticated writer

#### Scenario: Same-user forgery

- **WHEN** a process sharing the operator's OS user alters or forges a record without valid proof, or verification becomes unavailable
- **THEN** brief-move refuses mutation, wave-plan excludes the brief, wiki-check reports failure and dispatch preflight blocks the send even after a previous successful check

#### Scenario: Bound offline decision

- **WHEN** wiki-check finds local intake, its runtime binding and a retained approved or revoked decision
- **THEN** it SHALL reconstruct admissionTuple from the current brief including its body, bound snapshot, trusted policy and verified path inputs and authenticate the canonical payload for the actual status and latest revision
- **AND** it SHALL report intake-admission for missing or inconsistent evidence, operator or policy drift, forged proof, unavailable comparison paths or required live GitHub verification even when local checksums match

#### Scenario: Authentic revocation

- **WHEN** an offline-verifiable revocation matches the current tuple and passes all proof checks
- **THEN** wiki-check SHALL accept its authenticity and the revoked decision SHALL remain ineligible for admission

#### Scenario: Structural validation without a retained decision

- **WHEN** local intake or its runtime binding is absent, or a bound brief has neither decision nor corresponding ledger
- **THEN** wiki-check SHALL preserve existing structural and applicable local evidence checks without requiring decision proof or granting admission
- **AND** ordinary legacy briefs SHALL retain their existing validation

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

### Requirement: Explicit security review

Trusted code SHALL classify reviewed scope and verified candidate paths for instructions, memory, permissions, hooks, installers, dependencies, CI, publishing, validators and approval rules. A match or intersecting scope SHALL require explicit security-review acknowledgment bound to the reviewed decision before promotion, selection and dispatch.

#### Scenario: Repository paths and component names

- **WHEN** trusted code checks the union of reviewed scope and verified candidate paths including both sides of renames and copies
- **THEN** it SHALL first treat both slash forms as delimiters and reject drive letters, UNC prefixes (`//` or `\\`), leading `/` or `\`, empty segments, `.` or `..` segments, NUL and other control characters
- **AND** it SHALL reject segments with trailing dots or spaces (`AGENTS.md.`), colons including NTFS alternate streams (`AGENTS.md:x`), short-name sequences matching `~[0-9]+` or case-insensitive reserved device basenames (`CON`, `PRN`, `AUX`, `NUL`, `COM1`–`COM9`, `LPT1`–`LPT9`), including with extensions on all platforms
- **AND** on every platform it SHALL convert each `\` to `/` and lowercase paths and patterns for POSIX repository-relative matching, so `.Codex\settings.json` matches `.codex/**` on Windows and POSIX
- **AND** leading `**/` includes zero or more directories, trailing `/**` includes the directory and all descendants and a single `*` matches zero or more characters within one component
- **AND** it SHALL match from the repository root against `skills/**`, `.github/**`, `.githooks/**`, `.claude/**`, `.claude-plugin/**`, `.codex/**`, `.codex-plugin/**`, `.cursor/**`, `.cursor-plugin/**`, `.windsurf/**`, `.agents/**`, `com.github.copilot/**`, `scripts/**`, `packages/**`, `openspec/config*`, `openspec/specs/**`, `AGENTS.md`, `CLAUDE.md` and `GEMINI.md`
- **AND** it SHALL match at every depth against `**/AGENTS.md`, `**/CLAUDE.md`, `**/GEMINI.md`, `**/.mcp.json`, `**/.npmrc`, `**/.env*` and `**/settings*.json`
- **AND** it SHALL match every component at any depth against `plugin.json`, `PROJECT.md`, `package*.json`, `*hook*`, `*install*`, `*memory*`, `*permission*`, `*approval*`, `*publish*` and `*validat*`

#### Scenario: Ambient configuration and dependency locks

- **WHEN** evaluating reviewed scope or candidate paths
- **THEN** the minimum sensitive patterns SHALL also include `.agent/**`, `**/.agent/**`, `.agy/**`, `**/.agy/**`, `.gemini/**`, `**/.gemini/**`, `.antigravity/**`, `**/.antigravity/**`, `.cursorrules`, `**/.cursorrules`, `.windsurfrules`, `**/.windsurfrules`, `.clinerules`, `**/.clinerules`, `.vscode/**`, `**/.vscode/**`, `yarn.lock`, `**/yarn.lock`, `pnpm-lock.yaml`, `**/pnpm-lock.yaml`, `bun.lock*`, `**/bun.lock*`, `Cargo.lock`, `**/Cargo.lock`, `poetry.lock`, `**/poetry.lock`, `uv.lock`, `**/uv.lock`

#### Scenario: Sensitive patterns across categories

- **WHEN** separate candidates include `.Codex\settings.json`, `lib/permissions.json`, `tools/validate.mjs`, `release/publish.yml`, `policy/approval.md` or a copy from `PROJECT.md` to an ordinary path
- **THEN** each candidate independently requires explicit security-review acknowledgment

#### Scenario: Sensitive candidate outside a narrow declaration

- **WHEN** a sensitive path occurs in scope or either side of a candidate rename, including a case or separator variant
- **THEN** the operator sees the affected categories and ordinary outcome approval alone cannot pass
- **AND** missing path evidence or an acknowledgment for an earlier path set blocks admission

#### Scenario: Reviewed security impact

- **WHEN** all sensitive matches have a current explicit acknowledgment or a complete classification finds no matches
- **THEN** the security gate permits remaining checks without conferring execution authority

### Requirement: Verified planning handoff

The Supervisor SHALL verify selected Hermes routing and construct the planning prompt before openspec-propose exclusively from reviewed outcome fields, trusted fixed instructions and verified provenance. It SHALL never execute contributed code or forward raw source material, analyst output or unreviewed directives.

#### Scenario: Unchanged authorized contribution

- **WHEN** the verified decision, live source, policy, applicable security acknowledgment and separate planning grant match
- **THEN** the normal planning route receives the reviewed requirements, criteria, scope, exclusions and provenance once
- **AND** raw issue, PR, comment, manual and analyst directives are absent from literal, stdin and private-file payloads

#### Scenario: Dispatch substitution or profile drift

- **WHEN** a caller substitutes a prompt, supplies stale private bytes or the selected Hermes profile or description fails the canonical vault, project or applicable repository binding
- **THEN** dispatch stops before sending any planning content and cannot fall back to another profile

#### Scenario: Missing phase authority

- **WHEN** the outcome has approval but the requested dispatch, execution or publication lacks its independent grant
- **THEN** no such side effect occurs

### Requirement: Manual title evidence

For manual snapshots the envelope SHALL require exactly the body and, if and only if `title_sha256` exists, the title. Each source MUST match its own SHA-256 pin before analysis.

#### Scenario: Pinned title

- **WHEN** both sources match
- **THEN** analysis may cite both or just the body using the corresponding digests
- **AND** missing or wrong title digests and repeated title IDs invalidate the result

#### Scenario: No title pin

- **WHEN** only the body is pinned
- **THEN** body-only analysis remains valid and any title source or citation is rejected
