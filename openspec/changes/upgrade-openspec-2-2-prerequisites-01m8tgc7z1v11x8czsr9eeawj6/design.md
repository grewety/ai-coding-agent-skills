---
metadata_version: 1
artifact: design
change: upgrade-openspec-2-2-prerequisites-01m8tgc7z1v11x8czsr9eeawj6
---
# Design

## Context

The current integration spec has only 71 bytes of headroom; delivery has 46 of 50 allowed files. See the proposal and delta for the authority boundary. A scratch update initially wrote global OpenSpec skills; the operator accepted that update and requires isolated homes for subsequent probes.

## Goals / Non-Goals

**Goals:** Verify compatibility and maintain coherent prerequisites and boundaries across the distribution.

**Non-Goals:** Change archived plans, alter installed profiles, or authorize publication.

## Decisions

- Run all probes and tests with fresh disposable HOME, USERPROFILE and XDG_CONFIG_HOME directories and isolated npm state. Make the compatibility harness enforce those values for its subprocesses. Existing project-scope initialization alone is insufficient: update can refresh global skills. Document that side effect and retain separate authorization for real profile updates.
- Test core and configured custom profiles, repairing damaged router references and comparing sibling packages byte-for-byte; an empty fresh custom profile may install no skills. Verify new change, strict validation and archive in scratch repositories. Retain the 2.1.1 minimum and record the precise blocker if the brief’s breaking conditions occur.
- Keep the router subordinate to adopted naming, charter review, frozen approval and separate finish authority. Explicit commands remain available. Treat routing as selection rather than authority.
- Update all affected current inventories, pins, skill and plugin versions and documentation together; preserve intentionally historical fixtures. Check the promoted current spec byte count and preserve its existing meaning while condensing legacy text. Do not silently drop scenarios to gain space. Prefer a concise existing-capability delta over a new capability outside the sealed scope.
- Alternatives considered: trusting project scope alone risks global writes; relying on router chaining as authority weakens project boundaries; adding a new spec exceeds the sealed scope.

## Risks / Trade-offs

- [Upstream behavior differs by profile or host] → retain fixture inputs and raw probe results; do not claim native Windows proof from Linux.
- [Size reduction changes meaning] → compare promoted requirements and scenarios, run strict validation and review the exact delta.
- [Network or paid gates lack separate authority] → stop and retain the incomplete evidence; no implied execution or publication.

## Migration Plan

Update canonical package and current guidance together after approval. Verify in isolated environments before integration. If the named breaking checks fail, retain 2.1.1 and document the blocker; do not modify real installed profiles.
