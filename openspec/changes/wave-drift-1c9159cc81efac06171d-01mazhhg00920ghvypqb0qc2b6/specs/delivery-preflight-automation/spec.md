## MODIFIED Requirements

### Requirement: Static filesystem sink candidate check

The local gate SHALL statically inspect changed top-level `scripts/*.mjs` and packaged `skills/**/scripts/**/*.mjs` files across committed, staged, unstaged and untracked changes without executing candidate code. It SHALL report sink locations by file and line with safer I/O guidance.

#### Scenario: Determine added lines

- **WHEN** a finding depends on added lines
- **THEN** use the candidate diff against the base for tracked files and treat every untracked line as added

#### Scenario: A candidate introduces a dynamic raw path sink

- **WHEN** a changed ordinary top-level script calls a raw Node filesystem reader, writer or opener with a dynamic first argument, including inside a template interpolation
- **THEN** the gate fails the script sink check across the file and identifies a guarded I/O alternative

#### Scenario: Existing named helpers receive limited inspection

- **WHEN** a named exempt top-level helper already exists at the base
- **THEN** retain blocking checks for raw callback-parameter reads throughout the file and other dynamic sinks where the call through its path argument touches added lines, preserving the exact literal-path release manifest helper exception

#### Scenario: A packaged call spans an edit

- **WHEN** a packaged dynamic-path `open`, `openSync` or `writeFile` call outside the guarded exception has a token touching an added line anywhere through its closing parenthesis
- **THEN** fail even for a multiline argument or closing-token edit, while ignoring unchanged calls and comment-only edits outside the tokens

#### Scenario: A packaged callback wraps a path

- **WHEN** a packaged `readFile`, `readFileSync`, `writeFileSync` or `createReadStream` call uses a simple callback parameter as its first argument and an added line touches the call through that parameter
- **THEN** issue a warning only and recommend the package's validated path or file helper

#### Scenario: A candidate uses literal or guarded I/O

- **WHEN** a script uses guarded I/O helpers, a simple string literal or a numeric file descriptor
- **THEN** report no sink violation for that call

#### Scenario: A packaged opener requests guarded read-only access

- **WHEN** a packaged dynamic-path `openSync` uses trusted unshadowed `constants` imported directly from `node:fs` with `O_RDONLY | O_NOFOLLOW` and only optional `O_DIRECTORY` or `O_NONBLOCK` flags
- **THEN** allow the call, including recognized parenthesized zero fallbacks for flags other than `O_RDONLY`
- **AND** keep blocking added dynamic calls with missing guards, writable or unknown flags, spread paths or extra arguments

#### Scenario: Call-like text appears inside a literal

- **WHEN** a nested template text segment or a regular expression after logical AND, logical OR or a case label contains text shaped like a sink call
- **THEN** ignore that text while continuing to inspect executable interpolations

#### Scenario: A changed script exceeds the inspection limit

- **WHEN** a changed script exceeds the bounded read limit
- **THEN** report the script path and byte limit as a failure for top-level scripts and a warning only for packaged scripts

#### Scenario: A changed script fails inspection for a reason other than size

- **WHEN** guarded reading fails because the changed path is unsafe, non-regular, unreadable or changed during the read
- **THEN** report the path and inspection failure without a byte-limit diagnostic, failing top-level inspection and warning only for packaged scripts
