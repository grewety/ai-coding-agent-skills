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

- **WHEN** the payload contains leading output before a valid JSON object, including output that starts with a digit, minus sign, quote, bracket, or JSON literal keyword
- **THEN** the CLI rejects the entire payload
- **AND** identifies the `--check-candidate` path and suggests generating the report with `node scripts/check-candidate.mjs --json`, `node scripts/check-candidate.mjs --out <path>`, or `npm run --silent check:candidate -- --json`

#### Scenario: Reject a JSON-like log banner on its own before the report

- **WHEN** a strictly valid JSON object or a closed banner such as `{status: done}` precedes a valid report object on a separate line
- **THEN** the CLI rejects the entire payload with the leading-output diagnostic

#### Scenario: Reject bracket-tagged log prose before the report

- **WHEN** a bracket tag followed by prose ends in a comma, opening bracket, or opening brace before a valid report object
- **THEN** the CLI rejects the entire payload with the leading-output diagnostic

#### Scenario: Reject malformed or duplicate JSON fields

- **WHEN** the payload is a malformed JSON object or array (including an unfinished container holding an otherwise valid object), malformed scalar-like input such as `tru`, non-JSON text without a valid JSON object, or JSON containing duplicate keys
- **THEN** the CLI rejects the report with the strict JSON validation diagnostic
