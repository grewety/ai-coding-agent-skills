## ADDED Requirements

### Requirement: Isolated worktree dependencies

The lifecycle CLI SHALL support `create --copy-node-modules` as a mode mutually exclusive with either explicit dependency link option. Copying SHALL require a real primary `node_modules` directory. Links in the copied tree SHALL resolve within the copy, and a dangling or escaping source link SHALL prevent the copy. Existing link and skip modes SHALL retain their behavior.

#### Scenario: Make an isolated dependency copy

- **WHEN** a caller creates a worktree with `--copy-node-modules` and an eligible source directory
- **THEN** the CLI creates a local copy with contained links targeting copied entries
- **AND** JSON reports `copiedNodeModules: true` and `linkedNodeModules: false`

#### Scenario: Reject conflicting modes

- **WHEN** the caller combines copy mode with `--link-node-modules` or `--no-link-node-modules`
- **THEN** the CLI reports a usage error before creating a worktree

#### Scenario: Retire a worktree with local dependencies

- **WHEN** `retire --remove-copied-node-modules` targets an otherwise eligible worktree with a real, untracked `node_modules` directory
- **THEN** the CLI checks the directory and its links for containment within the worktree before removing the directory
- **AND** primary dependencies retain their contents

#### Scenario: Refuse unsafe local dependency removal

- **WHEN** a real dependency directory is present without removal opt-in, is tracked, or contains dangling or escaping links
- **THEN** the CLI refuses retirement before removing dependencies

## MODIFIED Requirements

### Requirement: Claude transcript overage and diagnostics

The runner SHALL accept a rejected Claude rate-limit event only during allowed overage followed by a valid successful result. Rejection diagnostics SHALL report only bounded protocol metadata and SHALL withhold transcript contents and credentials. Unsuccessful result diagnostics SHALL include termination metadata and explain failure fields when present.

#### Scenario: Explicit overage transition

- **WHEN** a Claude rate-limit event has rejected status, allowed overage and a true overage-use flag, and the transcript has a valid successful terminal result
- **THEN** the transition does not invalidate the verdict

#### Scenario: Unrecovered rejection

- **WHEN** any required overage flag is absent or mismatched on a rejected event
- **THEN** the runner withholds the verdict and reports bounded type, subtype, rate-limit status, and available overage flags

#### Scenario: Unsuccessful Claude result

- **WHEN** a Claude result fails protocol validation, including a success subtype with `is_error` set to true
- **THEN** the runner withholds the verdict and reports bounded `is_error`, `stop_reason`, and `terminal_reason` metadata
- **AND** missing or unrecognized fields use fixed labels, with arbitrary strings, objects, and result contents withheld

#### Scenario: Explain an apparent success that fails the envelope checks

- **WHEN** a Claude result reports success but contains an abort, error, nonempty errors or permission denials, or malformed failure fields
- **THEN** the runner withholds the verdict and reports the abort flag, error presence, errors and permission denial counts, and a bounded list of recognized denied tool names when available
- **AND** missing or malformed failure fields use fixed labels
- **AND** failure values and tool names outside the fixed allowlist remain undisclosed

### Requirement: Candidate report JSON diagnostics

The worktree review CLI SHALL remove at most one optional leading UTF-8 BOM, reject any remaining raw BOM, and unwrap a single enclosing JSON fence when present before applying the JSON object check to input supplied to `--check-candidate`. The CLI SHALL require a JSON object and validate the complete payload for JSON syntax and unique keys.

#### Scenario: Check a report after unwrapping its JSON fence

- **WHEN** a candidate report contains a single JSON fence enclosing a valid report object, with or without one leading UTF-8 BOM before the fence
- **THEN** the CLI uses the fenced payload and validates the object

#### Scenario: Reject an empty candidate report

- **WHEN** the candidate report payload is empty or contains only whitespace
- **THEN** the CLI rejects it and identifies the `--check-candidate` path and the empty input

#### Scenario: Reject a non-object JSON report

- **WHEN** the candidate report payload is a valid JSON array, string, number, boolean, or null
- **THEN** the CLI rejects it and identifies the `--check-candidate` path and the JSON object requirement

#### Scenario: Reject leading output in a candidate report

- **WHEN** the payload contains leading output before a valid JSON object, including output that starts with a digit, minus sign, quote, bracket, or JSON literal keyword
- **THEN** the CLI rejects the entire payload
- **AND** identifies the `--check-candidate` path and suggests generating the report with `node scripts/check-candidate.mjs --json`, `node scripts/check-candidate.mjs --out <path>`, or `npm run --silent check:candidate -- --json`

#### Scenario: Reject a JSON-like log banner on its own before the report

- **WHEN** one or more complete banners, each a strict JSON object or a simple closed bare-key banner, precede a valid report object on a separate line, including multi-line banners and closed banners followed by prose
- **THEN** the CLI rejects the entire payload with the leading-output diagnostic

#### Scenario: Reject bracket-tagged log prose before the report

- **WHEN** a bracket tag followed by prose ends in a comma, opening bracket, or opening brace before a valid report object without a subsequent unfinished array fragment
- **THEN** the CLI rejects the entire payload with the leading-output diagnostic

#### Scenario: Reject malformed or duplicate JSON fields

- **WHEN** the payload is a malformed JSON object or array (including an unfinished container holding an otherwise valid object or an unfinished array fragment following a line of bracket-tagged prose), malformed scalar-like input such as `tru`, non-JSON text without a valid JSON object, or JSON containing duplicate keys
- **THEN** the CLI rejects the report with the strict JSON validation diagnostic
