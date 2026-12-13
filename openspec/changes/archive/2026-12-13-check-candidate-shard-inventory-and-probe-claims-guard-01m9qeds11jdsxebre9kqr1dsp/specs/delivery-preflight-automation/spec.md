## ADDED Requirements

### Requirement: Calibrated test inventory

The local candidate gate SHALL compare top-level `tests/*.test.mjs` names with both win32 and darwin tables in `scripts/shard-weights.json` without executing tests.

#### Scenario: Inventory drift
- **WHEN** a suite is missing from either table or a table retains a removed suite
- **THEN** fail with per-platform uncalibrated and stale names in JSON and advise importing a helper from a calibrated suite or updating calibration

#### Scenario: Imported helper
- **WHEN** both inventories match and a helper without the test suffix is added
- **THEN** the inventory check passes
