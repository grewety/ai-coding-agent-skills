## MODIFIED Requirements

### Requirement: Static documentation and workflow contract preflight

The local candidate gate SHALL check the operations version pins in the workflow guide, the literal package version assertions in the documentation test, and the static review and delivery contracts. It SHALL compare the wiki CLI package manifest's version with the canonical wiki delivery sync skill's frontmatter version.

#### Scenario: Detect a stale or broken contract locally

- **WHEN** an operations version pin diverges from its canonical version or a checked documentation or skill contract changes
- **THEN** the gate identifies the affected file and fails before review or publication
- **AND** the static checks read source without running candidate test code or writing to the worktree

#### Scenario: Detect wiki CLI package version drift

- **WHEN** the manifest version differs from the canonical wiki delivery sync skill's version
- **THEN** the version check fails and reports the manifest path and the expected version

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
