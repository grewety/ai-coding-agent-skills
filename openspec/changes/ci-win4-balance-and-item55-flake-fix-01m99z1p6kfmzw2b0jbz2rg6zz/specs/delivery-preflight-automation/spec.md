## MODIFIED Requirements

### Requirement: Static filesystem sink candidate check

The local gate SHALL inspect added or modified top-level repository scripts for direct raw Node filesystem path-sink calls with a dynamic first argument. It SHALL cover committed, staged, unstaged and untracked paths, skip the named build and preflight helpers, and report violations with file and line information without executing candidate code. Its lexical scanner SHALL track nested template interpolations and identify regular expressions after logical AND, logical OR and case labels.

#### Scenario: A candidate introduces a dynamic raw path sink

- **WHEN** a changed script calls a raw filesystem reader, writer, or opener with a dynamic path, including inside a template interpolation
- **THEN** the gate fails the script sink check and identifies a guarded I/O alternative

#### Scenario: A candidate uses literal or guarded I/O

- **WHEN** a script uses guarded I/O, a string literal, or a numeric file descriptor
- **THEN** the gate reports no violation for that call

#### Scenario: Call-like text appears inside a literal

- **WHEN** a nested template text segment or a regular expression after a recognized logical operator or case label contains text shaped like a sink call
- **THEN** the gate ignores that text while continuing to inspect executable interpolations

#### Scenario: A changed script exceeds the inspection limit

- **WHEN** a changed script exceeds the bounded read limit
- **THEN** the gate reports the script path and byte limit

#### Scenario: A changed script fails inspection for a reason other than size

- **WHEN** guarded reading fails because the changed path is unsafe, non-regular, unreadable, or changed during the read
- **THEN** the gate identifies the script path and inspection failure without attaching the byte-limit diagnostic
