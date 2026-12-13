---
metadata_version: 1
artifact: design
change: windows-test-shard-sh-path-01m9qz1tb763bcjrqc80hghvfh
---

# Design

## Context

The launcher already imports the fixture runner. The delivery operations shell wrapper spreads the parent environment into an explicit object to pass bindings. Treating every explicit object as inherited could undo deliberate tool isolation.

## Goals / Non-Goals

Resolve an available Git shell consistently without changing global PATH or hiding genuine failures. Keep shard selection, hint order, weights, Python handling and fixture I/O unchanged. Exclude machine-specific paths and installation searches outside Git discovered on PATH.

## Decisions

Place the shared helper in `tests/test-shards.mjs` to avoid an import cycle. Preserve the launcher export and injectable file checks. Match PATH case-insensitively and handle quoted absolute entries. Prefer an existing shell. Otherwise derive the Git installation from its executable and append verified shell directories once, respecting Windows case and separator equivalence.

Apply the fallback to inherited fixture environments. For the delivery shell wrapper, enrich inherited values before merging bindings and bypass enrichment when bindings control PATH. Leave custom spawn environments authoritative. This avoids inferring intent from a copied PATH string.

Enrich inherited PATH before the Windows Python UTF-8 adjustment so that adjustment preserves shell discovery. Keep `privateFixtureDirectory` unchanged. It invokes PowerShell by absolute path with an explicit directory binding and needs no shell fallback.

## Risks / Trade-offs

An ambient shell can conceal a regression. Exercise synthetic Git layouts and an isolated Windows child with Git on PATH and no existing shell. Cover explicit overrides, missing executables, repeated application and unchanged parent state. Keep existing shard assertions intact. Revert the local helper and caller changes together if discovery alters tool precedence.

## Local verification

- `node --test tests/test-shard.test.mjs`
- `node --test tests/delivery-operations.test.mjs tests/delivery-operations-briefs.test.mjs tests/delivery-operations-supervisor.test.mjs`
- `node scripts/test-shard.mjs --files tests/test-shard.test.mjs,tests/delivery-operations.test.mjs`
- `npm run build`
- `openspec validate --all --strict`
- `npm run validate:openspec -- --require-issue`
- `node scripts/check-candidate.mjs --base origin/main --json` must succeed without failures, warnings or headroom alerts.

Stop for scope or authority changes, unresolved gate failures or exhaustion of the original grant. The 90-minute limit and Wave 133 deadline both apply. Retain the original token, packet and round ceilings.
