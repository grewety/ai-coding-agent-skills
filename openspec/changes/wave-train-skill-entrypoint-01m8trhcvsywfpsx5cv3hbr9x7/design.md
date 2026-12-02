---
metadata_version: 1
artifact: design
change: wave-train-skill-entrypoint-01m8trhcvsywfpsx5cv3hbr9x7
---
# Design

## Context

The Supervisor already implements manual wave selection and an optional bounded train. Its train grant validator accepts `pause-<id>` basenames, and wiki scaffolding generates `TRAIN.md` separately from the wiki template. See the proposal and delta specs for the intended outcome.

## Goals / Non-Goals

**Goals:** Centralize the explicit entrypoint and defaults, retain durable claim and safety semantics, and synchronize guidance and package distribution.

**Non-Goals:** Rewrite existing vaults on installation, change phase-grant ownership, or remove long-form train control.

## Decisions

1. Treat `wave-train` as an explicit operator request, not a consequence of resume or an empty lane. Verify adopting policy, context and separate authority before construction or dispatch. This avoids turning a routine resume into a grant; a standalone manual Decision Card remains the fallback.
2. Resolve a named project against the selected verified vault; auto-select only one non-wiki project. Require a canonical private records root and a unique verified vault; stop on conflicts. Treat vault notes and handovers as observations, not authority. This avoids guessing among repositories or pause roots.
3. Use three waves, six hours, operational promotion enabled and `wave-train.pause` in the private root unless valid explicit overrides are provided. Extend the existing grant/path validation narrowly to accept this basename while retaining old `pause-<id>` grants unchanged, confinement, unexpected-type pause behavior and revocation checks. Changing all prior grant paths would break resumed trains.
4. Route startup through `wave-plan --emit-handover`, then preserve live revalidation, claim custody, recap, eligible operational promotion and fresh qualified Supervisor rotation. The handover is advisory and does not replace phase or spend authority. Document both host invocation forms and accepted override grammar in one canonical skill location.
5. Align both the wiki template and actual scaffold/check paths if needed, plus supervisor templates, documentation, package versions, plugin version and assertions. Generated guidance references the invocation rather than copying the evolving procedure. Do not silently rewrite existing files.

## Risks / Trade-offs

- An enabled promotion default could be mistaken for an unconditional grant → retain eligibility, human governance and all normal delivery gates.
- A new pause basename could weaken confinement or break in-flight grants → test both conventions, invalid paths and unexpected file types.
- Boilerplate and generated scaffold can diverge → exercise generated project output and documentation/package parity in local tests.

## Migration Plan

Ship synchronized portable packages and documentation in the separately authorized delivery flow. Existing grants and vaults retain their original semantics. Rollback uses the prior package version; do not rewrite active grant records or vaults as an installation side effect.
