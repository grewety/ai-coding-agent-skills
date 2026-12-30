---
metadata_version: 1
artifact: design
change: wave-drift-1c9159cc81efac06171d-01mazhhg00920ghvypqb0qc2b6
---

# Design

## Context

Wave 53 identified three requirements where the current text would lead to different expectations from the shipped implementation. Each delta replaces the complete named requirement so adjacent requirements and existing scenario coverage survive synchronization.

## Goals / Non-Goals

Align the three contracts with observable behavior. Keep the existing distribution, candidate gate, reviewer tooling and XDG layout unchanged. Phase 1 leaves current specs untouched.

## Decisions

### Package inventory

For `package-inventory-omits-intent-driven-testing`, compare the exact membership in `scripts/build-distribution.mjs` and `.claude-plugin/marketplace.json` against `tests/claude-packaging.test.mjs`. Listing each bundle prevents a correct total from hiding a duplicated or misplaced skill. Explicit adoption preserves the existing opt-in boundary and the nine-package scan requirement.

### Candidate inspection

For `packaged-skill-script-sink-scope`, follow `scripts/check-candidate-sinks.mjs` and the fixtures in `tests/check-candidate.test.mjs`. A single severity rule would misclassify callback wrappers and failed reads. Distinguish whole-file root checks, limited checks for existing named helpers and packaged token spans. Compare an added closing parenthesis with a comment-only edit and a guarded read with a writable flag.

### Clone retirement

For `managed-reviewer-quarantine-path`, use the layout and exact candidate path check in `worker-handoff.mjs` and unique directory creation in `agent-configuration.mjs`. This agrees with `docs/claude-reviewer.md` and `xdg-records-layout`. A single cache destination would lose compatibility with pinned older paths. Check sibling retirement and refusal against `tests/review-candidate.test.mjs`. Use `tests/xdg-records.test.mjs` for shared cache conventions and the worker source for the reviewer-specific leaf names.

## Risks / Trade-offs

Strict syntax checks alone cannot detect an omitted scenario or stale path. Compare each replacement with its original requirement, measure the projected UTF-8 bytes and stop on drift or a size of 38,250 bytes or more. Run strict OpenSpec and required-issue metadata validation in Phase 1. Leave the remaining Goal Contract gates and independent review for separately authorized delivery. Verify the three named findings at the next drift audit.
