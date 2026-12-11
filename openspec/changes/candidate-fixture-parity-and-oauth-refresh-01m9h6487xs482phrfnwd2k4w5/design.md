---
metadata_version: 1
artifact: design
change: candidate-fixture-parity-and-oauth-refresh-01m9h6487xs482phrfnwd2k4w5
---

## Fixture duration parity

Discover sharded suites from `tests/fixture-shards.json`. Load the suites in
registration mode in a Node subprocess, check every suite for duplicate fixture
names, and compare fixture names against `tests/fixture-durations.json` for all
duration-calibrated suites (excluding the five legacy uncalibrated suites not
enforced by `tests/test-shard.test.mjs`). Report the first duplicate or invalid
duration with the suite, fixture name, and correction. Skip repositories
missing any of the three calibration inputs. Measure the discovery and
comparison together against the two-second Windows target.

## OAuth recovery

An expired file credential reports a platform-appropriate command with stdin
closed, Claude tools disabled, plan permissions, and persistence disabled.
An injected refresh callback lets offline callers exercise one recovery
attempt with a ten-second deadline. Recovery requires rereading a valid
credential with a future expiry. Callback errors and unusable results stop the review with the same
sanitized guidance. Explicit environment tokens retain precedence.

## Verification

Run the four affected test files, strict OpenSpec validation, issue metadata
validation, the build, and the candidate check against `origin/main`. Require
zero candidate failures, warnings, and headroom alerts. Both scripts must stay
below 49,500 bytes.
