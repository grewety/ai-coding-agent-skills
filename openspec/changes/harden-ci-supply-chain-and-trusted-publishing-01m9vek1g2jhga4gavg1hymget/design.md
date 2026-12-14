---
metadata_version: 1
artifact: design
change: harden-ci-supply-chain-and-trusted-publishing-01m9vek1g2jhga4gavg1hymget
---

## Context

CI, Pages, release verification and both benchmark shells install locked dependencies. Release verification prepares a tarball before any publisher receives write authority.

## Goals / Non-Goals

Suppress install hooks and remove the stored npm credential path. Preserve explicit tests, builds, prepack, protected tag checks and artifact verification. Leave local installation defaults and runner policy unchanged.

## Decisions

Pass `--ignore-scripts` directly to each install so the read-only packing step can still run its required prepack hook. Keep the existing opt-in OIDC job and remove the token job entirely. Require the exact install commands and check every workflow for unsafe installs or token references.

## Risks / Trade-offs

Future dependencies that need install hooks may fail verification. Investigate such failures before changing policy. Operators using the retired mode must configure the trusted publisher and select OIDC before the next npm release. Leaving the variable unset skips npm publication.
