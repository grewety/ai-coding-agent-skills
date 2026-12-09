## MODIFIED Requirements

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

- **WHEN** the payload starts with non-JSON text such as an npm script banner before a JSON object
- **THEN** the CLI rejects the report without skipping the leading text
- **AND** identifies the `--check-candidate` path and suggests generating the report with `node scripts/check-candidate.mjs --json`, `node scripts/check-candidate.mjs --out <path>`, or `npm run --silent check:candidate -- --json`

#### Scenario: Reject malformed or duplicate JSON fields

- **WHEN** the report payload starts with a JSON object or array and contains malformed JSON or duplicate keys
- **THEN** the CLI rejects the report with the strict JSON validation diagnostic

## ADDED Requirements

### Requirement: Pages parity concurrency option boundary

The Pages parity CLI SHALL treat a literal `--` as the help scan boundary when it follows the `--concurrency` option and SHALL reject the ambiguous option argument.

#### Scenario: Reject a literal double dash as the concurrency value

- **WHEN** a caller supplies `--concurrency -- --help` to `verify-pages-parity.mjs`
- **THEN** the CLI exits with a failure and reports an ambiguous `--concurrency` argument without printing help
