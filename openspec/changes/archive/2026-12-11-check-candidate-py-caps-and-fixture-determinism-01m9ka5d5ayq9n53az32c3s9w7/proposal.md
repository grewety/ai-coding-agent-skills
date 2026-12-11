---
metadata_version: 1
artifact: proposal
change: check-candidate-py-caps-and-fixture-determinism-01m9ka5d5ayq9n53az32c3s9w7
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/722
---

## Why

The candidate gate checks reviewer JavaScript scripts against the 41,500-byte
cap but misses Python scripts. The cap unit test also reads the live checkout,
so unrelated file growth can break its boundary assertions.

## What Changes

Apply the existing reviewer script ceiling to both extensions and run the cap
unit test entirely on synthetic files, including a Python boundary case.

## Capabilities

This correction to repository verification uses `skip_specs: true`.

## Impact

The existing candidate report and test-file inventory stay the same.
