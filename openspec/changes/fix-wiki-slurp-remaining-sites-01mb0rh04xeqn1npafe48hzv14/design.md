---
metadata_version: 1
artifact: design
change: fix-wiki-slurp-remaining-sites-01mb0rh04xeqn1npafe48hzv14
---

# Design

## Context

`wiki-overlap.mjs` already decodes concatenated JSON page arrays and retains page boundaries. `lib.mjs` and two intake reads still request slurped output; their callers depend on existing data shapes. The overlap decoder returns no pages for empty stdout, and its inventory verification rejects that incomplete result. README currently has little warning-threshold headroom, and overlap is 890 lines.

## Goals and non-goals

Support gh 2.45.0+ without `--slurp`, maintain complete ordered inventories and existing command interfaces, and centralize the decoder without adding package files. Do not change specs, unrelated workflows or manual bounded pagination.

## Decisions

Move the existing string-aware, nesting-aware `decodePages` to an exported helper in `lib.mjs`; reuse it in all three modules. Preserve its handling of a single page, concatenated pages with optional whitespace, wrapped pages, empty array pages, embedded brackets and escapes. Reject non-array pages, malformed, truncated and trailing-token JSON. Empty stdout must never establish a successful complete inventory: retain overlap's existing empty-page-list and inventory check, and reject it at the appropriate lib and intake boundaries. Keep process status and spawn errors fail-closed before accepting output. Adapt page flattening only where current callers require it and preserve order and non-paginated behavior.

Add isolated, deterministic mocked-gh tests through the real lib and intake paths for multipage concatenation, empty output, malformed/truncated and trailing-token output, nonzero exits and spawn failures. Preserve and run existing overlap regressions, including nested strings, wrapped pages and inventory checks. Assert arguments exclude `--slurp` and preserve existing page and result shapes.

Synchronize the specified skill, CLI, bundle, scaffold and affected current documentation and tests under the exact proposal scope. Preserve historical references and unrelated changes. Verify README byte limits, overlap line count and package file count without compressing prose or weakening invariants.

## Verification and authority

During separately authorized implementation, run affected suites plus `node --test tests/documentation.test.mjs`, `npm run build`, `openspec validate --all --strict`, `npm run validate:openspec -- --require-issue`, and `npm run check:candidate -- --base origin/main --json`, following repository native verification and release checks. Record actual results and resolve failures within scope. Exact-candidate independent review, approval, local execution and protected finish remain distinct authority boundaries.
