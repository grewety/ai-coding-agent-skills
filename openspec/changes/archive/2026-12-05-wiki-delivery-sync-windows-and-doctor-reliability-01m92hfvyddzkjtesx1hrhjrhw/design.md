---
metadata_version: 1
artifact: design
change: wiki-delivery-sync-windows-and-doctor-reliability-01m92hfvyddzkjtesx1hrhjrhw
---

# Design

## Context

`verifyRoot()` already uses native realpath. The bound repository path follows a separate verification route through `inspectBoundRepository()`. Doctor currently represents an intentionally absent GitHub CLI result as a failed check. Readiness lint groups paths using a helper that also participates in overlap comparisons.

## Goals / Non-Goals

Implement the [Goal Contract](proposal.md#goal-contract) through the existing canonical runtime and distribution entry points. Preserve the existing supported operating systems, binding format, and opt-in online behavior. The companion wiki update remains a separately authorized post-shipment action.

## Decisions

- Validate the original components of both the supplied absolute checkout path and the top-level path returned by Git with `assertUnlinkedPath()`. Resolve each through `realpathSync.native(...)`, then compare the canonical roots with `sameNativePath()`. Carry verified canonical identity through the distinct-root check in project registration and the comparison with an existing private binding. Verify both supplied and stored paths before comparing them. Preserve the existing private note bytes on an idempotent retry via an equivalent alias. Retain origin checks, access-denial reporting, nested path rejection and reciprocal private binding verification.
- Report the skipped GitHub CLI check as a distinct non-warning check in human and JSON output, with `--online` as the way to request it. Scope the process launch and its success or failure interpretation to the online branch. Disable Git lazy fetching and transport in offline doctor's subprocesses, including scaffold baseline inspection, and report unavailable baseline evidence when a required object is missing. The current help strings already list `--online` for doctor and reconcile. Exercise both CLI dispatch paths and correct any gap the regressions expose.
- Use checkout and scope evidence to distinguish category files from skill package directories. Check the shared extractor's callers so a known file such as `skills/delivery-operations/AGENTS.md` does not yield a skill package, genuine directory and descendant scopes still match, and declared parallel companions retain existing overlap semantics.
- Bump the wiki skill, scaffold baseline version, npm package and delivery-operations bundle to the same patch version. Use the existing prepack and starter generation paths to carry canonical runtime bytes. Sync changelog, operational and packaging documentation and applicable contributor contracts. Keep generated output disposable.

## Risks / Trade-offs

- A Windows volume may have short-name creation disabled. Use a native alias when available and record any unavailable coverage separately from portable regression evidence. Exercise a supplied short path with Git reporting the long path, and use controlled Git output for the inverse case. Verify rejection of a vault's own alias and byte-preserving repeat registration through an equivalent alias. Exercise custody failures independently of alias support.
- Fixtures must distinguish a skipped GitHub CLI invocation from a missing executable or authentication failure. Use controlled process observations for offline and online paths without accessing live accounts. Exercise a partial clone with a locally missing tracked baseline object and record whether a synthetic promisor transport is invoked.
- Shared companion handling must preserve real same-package and same-capability conflicts. Exercise a disjoint pair sharing the category contract and genuine overlap controls in readiness and wave fixtures.
- Verify the npm tarball, starter and well-known distributions, Claude packaging, and release-note asset binding after the final edits. Use isolated synthetic fixtures and verify Hermes added findings against the integrated base.

## Migration Plan

Distribute the patched runtime through the existing packaging routes. Existing vaults use the current baseline-aware upgrade preview and confirmation workflow. After verified shipment, separately authorized closeout can sync the runtime and align the companion wiki tests.
