---
metadata_version: 1
artifact: design
change: skill-specialization-and-merge-risk-rubric-01maye6m0nmmpnn0pd4enkzgjw
---

# Design

## Context

`delivery-policy.mjs` exports `resolveDeliveryPolicy` and `contractAlignment`; `delivery-preflight.mjs` exports `checkedPreflight` and `createPlanningHelpers`, whose `assessProposal` inspects the integrated parent and draft. `finish-readiness.mjs` exports `finishReadiness(input, result, completion, requireCheckout)` and returns early on unverified evidence; `protected-finish.mjs` exports async `protectedFinish(input, readiness, now, verifyHandover, triggerCommand)`, validates retained checkpoints and has an external mode. These existing decisions remain authoritative. See proposal for scope and staged authority.

The observed source sizes are 31,013, 36,725, 32,790 and 35,292 bytes respectively; script limits are 46,000 warning, 50,000 maximum bytes and 900 lines. `SKILL.md` is 14,727 bytes and README is 15,112 bytes. Keep README strictly below 15,200 bytes. Two focused package-local helpers fit the 60-file expanded package limit; verify the complete inventory and limits on implementation.

## Goals / Non-Goals

Provide portable, offline and opt-in validation and advisory risk reporting, with stable behavior for old callers. No companion may modify policy authority, and no score can establish approval, replace evidence or change finish outcomes. No live service or external model is involved.

## Decisions

### Specialization contract

Add `scripts/skill-specialization.mjs`, re-export its validator from `delivery-policy.mjs`, and connect it to the relevant planning/preflight path in `delivery-preflight.mjs`. Supply an explicit canonical repository root, base skill and companion paths; discover repo-local companions only using bounded repository-local inputs, with an explicit supplied companion list supported. No companions means no new validation or changed output. Source URI is descriptive only and never fetched. Malformed or unreadable opted-in inputs fail closed with actionable deterministic errors; preflight must not interpret them as absence.

Base frontmatter declares `overridable_categories`, a list drawn from `planning-conventions`, `testing`, `comments`, `logging`, `verification-commands`, `domain-style`. Each companion declares scalar `specializes` matching the base skill name, optional nonempty string `specializes_source`, and a nonempty `overrides` or `categories` list. Reject conflicting dual lists, duplicate or malformed names, unknown categories and categories absent from the base allowlist. Reject missing or mismatched specialization and malformed frontmatter. Treat only explicit category-scoped sections as companion content: reject undeclared, ambiguous or unknown sections and any attempted Freeze, digest, tasks-authority, change-guard, protected-finish or safety mutation, including aliases or bypass instructions. This is a conservative structural check, not a claim to understand arbitrary natural language; reject ambiguity rather than promise semantic detection.

Reject absolute paths and any `..` path component before resolving; resolve canonical repository root and every referenced local file through real paths, reject symlink escapes, missing paths and non-files, and avoid reading outside the root. No network resolution or writes. Test in isolated temporary repositories, including traversal and symlink escape. Compared with general arbitrary skill composition, a bounded opt-in schema limits authority and preserves prior callers.

### Merge-risk assessment

Add pure `assessMergeRisk(input)` in `scripts/merge-risk.mjs`. It consumes explicit normalized offline observations, including changed paths and blast radius, verification evidence completeness, reversibility, automated detection and alignment; missing or uncertain evidence must never be treated as positive evidence. Use stable ordering and labels/reasons; no shell, network, time or inference of authorization. Map each dimension to 1 good, 2 watch, 3 risk:

| Dimension | Weight | Scoring guidance |
| --- | ---: | --- |
| Impact | 2.0 | 1 localized ordinary paths; 2 sensitive paths or broad impact; 3 sensitive and broad, or clearly large blast radius. Match auth, permissions, secrets, CI/workflows, installers, hooks, dependencies/package files and security scripts by normalized path components. Unknown impact is risk. |
| Verification | 2.0 | 1 complete tests, gates and independent review; 2 partial; 3 missing or unknown. |
| Rollback cost | 1.5 | 1 clean revert/two-way; 2 coordinated or partial; 3 irreversible/one-way or unknown. |
| Error detection | 1.0 | 1 adequate tests, static checks and guardrails/observability; 2 partial; 3 absent or unknown. |
| Alignment | 1.0 | 1 verified spec or Goal Contract fidelity without drift; 2 partial/uncertain; 3 known material drift or missing evidence. |

Export a pure `mergeRiskTier(weightedAverage)` helper that maps low below 1.5, medium from 1.5 inclusive to below 2.25, and high from 2.25 inclusive. Test the helper directly at `1.499` → low, `1.5` → medium, `2.249` → medium and `2.25` → high, without premature rounding. Also test the nearest reachable integer-score weighted sums through `assessMergeRisk`: `11.0 / 7.5` (`1.4667` → low), `11.5 / 7.5` (`1.5333` → medium), `16.5 / 7.5` (`2.20` → medium) and `17.0 / 7.5` (`2.2667` → high). Return `mergeRisk` with `tier`, ordered `dimensions` with labels, scores and human-readable reasons, `door`, `blastRadius`, and `summaryLines`; expose a readable PR summary from those lines without raw arithmetic. Clearly label unknowns and evidence sources; output is advisory.

Integrate only when explicit assessment input is supplied into `finishReadiness` and `protectedFinish`, preserving legacy output when absent. Propagate the same candidate-bound assessment into the appropriate protected-finish result without changing predicates, early returns, checkpoints, external behavior or authorization; never treat caller-supplied scores as verified evidence. Avoid relying on mutable working-tree data or inventing evidence. Keep `schemaVersion` and existing caller contracts stable. A new helper rather than duplicated scoring keeps both outputs deterministic.

### Tests and distribution

Add `tests/openspec-specialization.mjs` and import its tests from `tests/openspec-delivery.test.mjs`; do not add a top-level `*.test.mjs` file because shard inventory is pinned. Cover positive and negative frontmatter, forbidden authority mutations, confined paths and symlinks, absent opt-in compatibility, all five score dimensions, direct helper boundaries, reachable weighted sums, uncertainty and both integrations. Synchronize canonical skill and `openspec-development` bundle to 1.31.0 across `plugin.json`, `.codex-plugin/plugin.json`, `.cursor-plugin/plugin.json`, `.cursor-plugin/marketplace.json`, `.agents/plugins/marketplace.json` and `.claude-plugin/marketplace.json`; update complete package file list, docs and tests named in scope, including `tests/release-notes.test.mjs`. Use synthetic examples; do not modify any shared delivery helper.

## Risks / Trade-offs

- Ambiguous natural-language override → constrain accepted section structure and reject ambiguous claims; the validator cannot prove arbitrary prose safe.
- Advisory score mistaken for approval or stale evidence → clearly state evidence limitations and preserve all existing exact-candidate checks and separate grants.
- Headroom and inventory regression → check byte/line/file limits, packaged files and pinned shard inventory; split only within approved paths.
- New opt-in breaks old workflows → exercise absence and existing readiness/finish fixtures; never mutate frozen plan or proof schemas.

## Migration Plan

After separate approval and execution authority, ship the complete versioned package and companions together. Existing callers omit the new input and retain their prior behavior. A rollback restores the previous package and bundle together; no migration of frozen records is needed. Publication and installation require their own authority.
