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
