---
metadata_version: 1
artifact: design
change: worktree-node-modules-guard-and-spec-headroom-01m9eyj6r20qs2wgrbv026w67b
---

## Context

Link and copy creation depend on the primary checkout's installed runtime
packages. Copied retirement owns local files and should remain possible during
primary dependency maintenance.

## Decisions

- Read the checked primary manifest through the existing bounded reader and
  report missing reader support separately from an invalid manifest. Check
  runtime dependency manifests before adding a worktree and after any primary
  fast-forward. Existing manifestless checkouts need a nonempty dependency
  directory and a healthy YAML manifest if YAML is present.
- Keep the strict primary YAML witness for linked retirement and for a copied
  retirement that starts with YAML present. For a copy without YAML, check the
  existing primary directory's identity through local dependency cleanup,
  before Git removes the worktree or branch. Package entries and timestamps can
  change during unrelated primary maintenance. Link containment and tracked
  path checks still precede copied-directory removal.
- Project both spec deltas in memory against the pinned base. Compare each
  requirement and scenario body with its counterpart in the current spec.

## Verification

| Capability | Pinned base | Projected UTF-8 bytes after archive | Change cap | Headroom to change cap | Exact heading parity |
| --- | ---: | ---: | ---: | ---: | --- |
| Release train supervision | 33,866 B | 29,980 B | 30,000 B | 20 B | 47 requirements, 101 scenarios |
| Delivery wiki | 35,356 B | 31,493 B | 31,500 B | 7 B | 42 requirements, 110 scenarios |

### Semantic audit

Compared each of the 211 scenario bodies and its enclosing requirement with
the corresponding text in `openspec/specs/` at
`f57045426825673330228e6b5a93cf2d3c341a52`. The comparison checked the trigger,
actor, required outcome, permissions, evidence, and failure or refusal for each
pair. It also checked exclusive terms, numeric limits, exact identities, and
prior state preservation. The ranges below use one-based scenario order within
each current spec and cover every matched scenario.

| Release train supervision scenarios | Conditions and outcomes checked |
| --- | --- |
| 1–9 | Live Driver identity, approved SSH setup, uncertain starts, timer fallback, phase decisions and checkpoint recovery |
| 10–22 | Genuine verifier defects, the scoped packet request, explicit adapter selection, original request identity, native approval and wait proof, and exact Windows pilot evidence |
| 23–30 | Passing Pages parity and selected local sync evidence as an exclusive shipping gate, prior checkpoint retention, read-only handover fallback, qualified wakeups, fail-closed Herdr reporting, and preserved role authority |
| 31–48 | Decision options and blockers, revocable grants, exclusive and unresolved claims, verified fresh sessions, human governance, retrospective scope, and explicit short-invocation options |
| 49–60 | Reciprocal repo proof, no implicit selection on ambiguity, separate phase grants, pause and promotion gates, atomic claims, retained Windows checkpoint and freeze evidence, and concurrent checkout isolation |
| 61–79 | Exact Core/standalone attachment, qualified transport, isolated test assets, private evidence, bounded observation, owned teardown and explicit live qualification |
| 80–101 | Literal prompt custody and retry identity, startup limits, descriptor safety, ordered retirement, exact PR checks and author identity, companion scope, bounded verification, protected closeout, and async decision refusal |

| Delivery wiki scenarios | Conditions and outcomes checked |
| --- | --- |
| 1–13 | Scaffold inventory and local privacy, reciprocal intake from either root, stable brief IDs, exact closeout evidence, retry reconciliation, authoring, tooling and placement authority |
| 14–28 | Per-root confirmation, offline setup, native path checks, matching starter output, onboarding prompts, snapshot drift, host identity and preserved custom bytes |
| 29–43 | Verified identity and proposal scope, both independent rename paths, incomplete online evidence, operator filters, local drift and structured unsafe-path findings |
| 44–57 | Deterministic capped waves, exact blockers, dependency refuses, read-only planning, provisional recaps, unavailable versus zero retries, and narrow path exceptions |
| 58–70 | Offline baseline provenance, explicit separate establishment, locked rechecks, retained metadata and custom content, and fail-closed upgrades |
| 71–90 | Exact checksums before extraction, preview-bound consent, equivalent distribution output, canonical documentation ownership, Windows alias and access checks, offline readiness, and Git lane coordination |
| 91–102 | Exact protection, append contention, lost acknowledgments, TTL and recovery, roster custody, transitive publication evidence, read-only mirrors, refusal codes and packaged runtime compatibility |
| 103–110 | Private offline inventory, proposed body approval, configuration reporting, optional setup, per-project circuit isolation, and bounded heartbeat/digest writes |

The audit corrected additional drift in launch and retry authority, custody
and acknowledgement, two-root intake, immutable closeout verification, and the
checksum-before-extraction boundary. Final projections retain the ordered
headings and each scenario's conditions and outcomes, read with its enclosing
requirement.
