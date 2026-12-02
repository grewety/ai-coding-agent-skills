---
metadata_version: 1
artifact: design
change: agy-implementer-qualification-01m8gvt1jgb0hjps603gqzqfcn
---
# Design

## Context

The entrypoint delegates to implementer helpers; bindings and sandbox currently enforce a Codex-specific route. Existing worktree claims, physical slots, native containment, process settlement and post-settlement allowlist admission form a single custody chain. The entrypoint is 2,120 bytes and the current capability spec is 16,698 bytes at the planning parent.

## Goals / Non-Goals

Provide an explicitly selected agy route with equivalent isolation and evidence, retaining Codex as default and preserving frozen bindings. Do not introduce Pi, parallel fan-out, reviewer proof changes, or claim a live host is qualified from fixtures.

## Decisions

- Extend the existing role-specific binding, launch and evidence helpers with a route-specific agy adapter, reusing shared containment and settlement. Pin executable, effective settings, version, workspace identity and isolated session; fail closed if native controls cannot prove the same boundary. Do not assume CLI flags or authentication semantics without evidence.
- Validate exact paths and workspace identity before launch and compare all observed changes against the exact allowlist only after original process-tree settlement. Reject out-of-scope output, uncertain identity or settlement; retain claims and slots until authorized release. Git and task writes remain Driver-only.
- Keep one exclusive worker per worktree. Parallel disjoint groups still need independent merge, claim and settlement design; exclude them here, so overlapping allowlists cannot run concurrently.
- Use synthetic positive and adversarial tests for launch, root/allowlist rejection, out-of-scope changes and descendant settlement, plus existing Codex regression coverage. A separately granted bounded live pilot must independently qualify the exact route before use.
- Synchronize affected runtime and installation documentation, ownership contracts and marketplace package version and tests. Preserve complete package bytes and limits of 50 package files, 55,000 bytes per script and 45,000 bytes per spec; extract helpers if needed within the file limit.

## Risks / Trade-offs

Native agy isolation or session evidence may not meet the contract. In that case return unsupported without dispatch rather than weaken controls. Deferring concurrency avoids introducing unproven merge and settlement behavior. Verify prerequisites and all affected companion inventories before completion.

## Authority and verification

Planning review is separate from approval and local execution. Local gates include focused synthetic runtime tests, `npm test`, `npm run build`, strict OpenSpec validation and metadata validation; live pilot and protected finish require separate authority. No publication or integration is implied.
