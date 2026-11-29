---
metadata_version: 1
artifact: design
change: approach-review-deferral-hotfix-01m8j0vm20r6wzqdn2s58bf3qx
---
# Design

## Context

The charter verifier already validates limitation classes against its fixed charter and decides whether a gap blocks. Direct-CLI approach replay adds a second check that currently treats every limitation as a gap. See the proposal and contained-review delta.

## Goals / Non-Goals

Preserve accepted charter dispositions while maintaining the independent replay and selected proof checks. Candidate review, framing, proof selection and historic verifier pins remain outside the behavioral change.

## Decisions

Narrow the approach-only downgrade to limitations whose class is neither declared-deferral nor containment-boundary, while retaining the open in-scope ledger check and existing admission validation. Unconditionally ignoring limitations would accept actual gaps; changing the charter verifier would broaden the fix. Exercise the complete Direct-CLI replay at both proof levels, with packet-gap, open ledger and candidate-mode negative controls.

Synchronize the core and marketplace patch versions and their affected published references. Promote the delta to the current contained-review spec with existing promotion tests preserved.

## Risks / Trade-offs

An invalid limitation must never become an accepted deferral: existing charter and receipt validation remain mandatory. One complete packet is a hard constraint, not a reason to omit context or relax proof; if exact offline preparation cannot fit it, stop for operator disposition.

## Migration Plan

Existing sealed attempts retain original pins. Following separately authorized integration, the operator controls any installed-profile update; rollback uses an authorized revert or repair. No profile mutation is granted by this plan.
