## ADDED Requirements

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
