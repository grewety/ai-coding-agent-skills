---
metadata_version: 1
artifact: design
change: wiki-delivery-sync-script-headroom-relief-01m9kk63kjr240h5n9r2kmkkja
---

## Context

The three scripts have identical runtime contracts before and after the
refactor. Each script retains ownership of its existing filesystem calls.

## Decisions

- Share CLI output and option checks while preserving validation order, error
  text, and command-specific serialization and exit status.
- Reuse conflict construction while preserving conflict order, properties,
  and scope, dependency, and companion classification.
- Reuse environment observation and rendering patterns while retaining
  executable qualification, environment allowlists, and private path checks.
  Keep the workspace overview renderer with the existing CLI presentation code.
- Synchronize current release pins and keep the marketplace bundle and
  starter inventories stable.

## Verification

Run the ten focused suites, both strict OpenSpec validators, the distribution
build, and the candidate gate against `origin/main`. Verify that the CLI is
under 36,000 bytes and each of the other two scripts is under 37,000 bytes.
Inspect the diff for changes to protected filesystem call sites and paths.
