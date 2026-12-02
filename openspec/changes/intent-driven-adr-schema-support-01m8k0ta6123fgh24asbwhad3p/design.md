---
metadata_version: 1
artifact: design
change: intent-driven-adr-schema-support-01m8k0ta6123fgh24asbwhad3p
---
# Design

## Context

The current planning inventory distinguishes standard and custom inputs; the guard hashes selected files and review packages bind inventory. The delivery package already has 49 files, `change-guard.mjs` is 54,963 bytes and the integration spec is 44,929 bytes. Downstream ADRs outside the change would otherwise escape the pre-freeze write boundary and digest.

## Goals / Non-Goals

Support downstream `proposal -> specs + design -> adr -> tasks` through planning, review, execution and finish with testable custody and portable design references. Preserve spec-driven compatibility, frozen approvals and installed-package immutability. Do not migrate this repository, introduce sidecars or require external runtimes.

## Decisions

1. Confine pre-freeze writes to the change directory and include `adr.md` in the schema-aware complete inventory, digest and review packets. Fail closed on missing, unsafe or ambiguous required inputs. Materialize accepted numbered ADRs only after freeze and approval under applicable execution authority.
   Bind every new numbered ADR to its corresponding frozen approved source decision. Permit only sequential number and filename slug assignment and setting the acceptance status and date; compare all remaining decision content and supersession references unchanged. Reject ambiguous mapping or unapproved substitutions at admission, including execution and finish.
   At finish reconcile the full set of decisions approved for materialization against the numbered ADRs produced for the change. Require a one-to-one match, rejecting missing, duplicate, extra or ambiguous records; per-record validity alone does not establish completeness.
2. Compare accepted ADRs against the relevant approved base and validate the complete `Supersedes:` graph, rejecting mutation, invalid references, cycles and unsafe paths. New decisions supersede rather than rewrite accepted decisions. Apply checks at execution and finish boundaries, preserving pinned legacy policy.
3. Reject or clearly stop unattended propose-to-freeze when proposal rules demand interactive-only skills; do not silently claim compliance. Keep ordinary interactive workflows compatible.
4. Put new ADR guard logic outside the size-constrained guard, with minimal delegation. Consolidate existing or new references where appropriate: total delivery package files must remain at most 50, guard at most 55,000 bytes, and integration spec at most 45,000 bytes. Keep shared planning inventory copies and package parity synchronized.
5. Include MIT attribution and portable MADR-minimal, Nygard and Y-statement guidance, a three-part ADR gate, plain Mermaid C4, reader-centered state projections and counterexample replay. No skill-local preference writes or bundled runtime downloads.

## Risks / Trade-offs

Schema-specific inventory changes can invalidate existing evidence if applied retroactively; retain policy pins and test legacy fixtures. A compact package may require consolidating references without losing links or attribution. ADR graph checks must fail closed on malformed or missing evidence without treating unaccepted drafts as immutable accepted records.

## Verification

Exercise synthetic downstream repositories for schema lifecycle, hash and packet changes, approved materialization and rejection of option B substituted for approved option A, finish rejection when the second of two approved decisions is omitted, immutable accepted ADRs, supersession failures, unattended rules, and legacy compatibility. Run strict and metadata checks, relevant packaging tests, `npm test` and `npm run build`; check file counts and byte ceilings after final edits. Exact-candidate independent review and separately authorized finish remain required.
