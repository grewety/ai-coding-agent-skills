## ADDED Requirements

### Requirement: Static filesystem sink candidate check

The local gate SHALL inspect added or modified top-level repository scripts for direct raw Node filesystem path-sink calls with a dynamic first argument. It SHALL cover committed, staged, unstaged and untracked paths, skip the named build and preflight helpers, and report violations with file and line information without executing candidate code.

#### Scenario: A candidate introduces a dynamic raw path sink

- **WHEN** a changed script calls a raw filesystem reader, writer, or opener with a dynamic path
- **THEN** the gate fails the script sink check and identifies a guarded I/O alternative

#### Scenario: A candidate uses literal or guarded I/O

- **WHEN** a script uses guarded I/O, a string literal, or a numeric file descriptor
- **THEN** the gate reports no violation for that call
