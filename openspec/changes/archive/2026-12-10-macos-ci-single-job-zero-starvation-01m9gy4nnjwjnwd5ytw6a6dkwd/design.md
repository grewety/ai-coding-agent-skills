---
metadata_version: 1
artifact: design
change: macos-ci-single-job-zero-starvation-01m9gy4nnjwjnwd5ytw6a6dkwd
---

## Context

Wave 64 observed the second macOS job waiting beyond the hosted runner acquisition limit while the first job ran. The verification workflow already runs `npm test` for matrix entries with one total shard.

## Goals / Non-Goals

- Run the entire macOS inventory on one hosted runner and retain the existing required verification check.
- Preserve Ubuntu and Windows scheduling, the test inventory and the calibrated two- and four-shard macOS replay checks.

## Decisions

Use the existing single-job command for `macos-latest` and set both shard fields to one. Verify that every discovered test file is assigned exactly once per OS and that the parity gate rejects obsolete macOS job counts even when publishing expectations agree with them.

## Risks / Trade-offs

The full inventory on one macOS runner can take longer than either previous shard. Hosted wall-clock performance requires comparable measurements.
