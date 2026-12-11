## MODIFIED Requirements

### Requirement: Measured shard file durations

Shard, targeted and full macOS native runs SHALL finish with one JSON timing summary sorted by original filename. Report wall milliseconds from first start to last exit. Use null for missing, unreadable or invalid timings. Preserve the test exit status.

#### Scenario: Select targeted files

- **WHEN** given comma-separated `--files` or repeated `--file`
- **THEN** select discovered basenames or `tests/` paths in caller order, accepting Windows separators
- **AND** reject unknown, duplicate or empty names and mixing with `--shard`
- **AND** `--list` and `--json` inspect without execution

#### Scenario: Report the completed shard

- **WHEN** tests run by shard, targeted selection or with `TEST_SHARD_TIMINGS=1`
- **THEN** `TEST_SHARD_TIMINGS_MS` reports one entry per selected file

#### Scenario: Report interrupted telemetry

- **WHEN** a timing record is incomplete or invalid
- **THEN** report null for that file and retain other timings

#### Scenario: Report full macOS CI timings

- **WHEN** native CI runs unsharded
- **THEN** only macOS sets `TEST_SHARD_TIMINGS=1` for `npm test`

## ADDED Requirements

### Requirement: Blacksmith Windows replay seed validation

The six-shard Windows scheduler SHALL validate every seed before placement.

#### Scenario: Reject conflicting seeds

- **WHEN** a hotspot rule separates two files in a seed group
- **THEN** fail with a descriptive error
