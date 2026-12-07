---
metadata_version: 1
artifact: design
change: readonly-review-cli-and-archive-automation-01m95pv375eh3s2hk2pnp7bf2e
---
# Design

## Context

Direct-CLI adapters already support non-argv prompt transport and per-client restrictions. Protected finish already has a provenance-aware current-spec stamping helper.

## Goals / Non-Goals

Deliver a single-command review and automate archive closeout while preserving strict validation and review governance. CI workflow changes and publication are outside the local scope.

macOS worktree review is a non-goal. The existing macOS packet approach has a separate process-creation contract.

## Decisions

- Extend the existing Direct-CLI entrypoint and adapter table. Select a reviewer from a provider family independent of the implementer. Stream prompts over stdin or through a private file according to adapter capability. Disable shell execution. Require write isolation for worktree access, including for clients offering plan mode or Bash allowlists.
- Resolve Windows WSL Git pointers for native Git without rewriting worktree metadata. Require the exact clean worktree revision before and after the process, and parse native results into structured receipts. Treat repository mutation and incomplete or invalid results as failures.
- Compare delta operations with current requirements to identify already-promoted changes. Use OpenSpec's skip-specs option only when all deltas are satisfied. Stamp identity only on newly created current specs and rerun strict and repository metadata validation.
- Use existing package files for both features. Put new review requirements in a dedicated capability to retain current spec size headroom.

## Risks / Trade-offs

- CLI flags and plan modes provide different guarantees across clients. An adapter needs evidence of the write boundary before live use.
- Reapplying deltas can overwrite current requirements. Ambiguous promotion evidence must stop closeout for reconciliation.
