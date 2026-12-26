---
metadata_version: 1
artifact: design
change: openspec-probe-timeout-and-diagnostics-01maqjp5jaxpj1fhxf28ga01x7
---

## Context

`probeContext` currently passes one 3000 ms timeout to every spawn. The runtime flag also controls environment and buffer size. The version call uses stderr capture without that flag. `openSpecRecord` validates origin and version, while the JSON helper in `supervisorReadiness` reduces command errors to missing evidence. Workset verification catches invalid evidence before preview.

## Goals / Non-Goals

Allow slower valid checks and explain real timeouts in the existing readiness message. Keep inventory shapes, online opt-in, installation policy and workset privacy intact. Leave OpenSpec and installed profiles untouched.

## Decisions

Choose the default by logical command in `openSpecCommand` before adding any Windows shim prefix. Forward a per-call timeout to the shared runner for the four offline JSON probes. Leave lightweight discovery, legacy fallback and explicit online checking on their previous defaults. Honor a positive integer `options.timeout` in the injected test context ahead of defaults. Splitting timeout selection from the runtime flag avoids changing buffers or child environments.

Capture the first returned ETIMEDOUT per readiness invocation before parsing stdout or converting errors to false. Use an internal observation shared by version and JSON checks. Prefer that diagnostic at each failure return, including a timed-out legacy fallback. Format only fixed command tokens and the actual budget, for example “OpenSpec update --dry-run --json timed out after 15000 ms”. Never treat fallback output as proof of readiness. Preserve all other errors and the existing decision order, including skipping config inspection when explicit workset pins apply.

## Risks / Trade-offs

A hung JSON command can take 12 seconds longer before it blocks admission. Stop at the first failed prerequisite without retrying. Use synthetic spawn results and captured options to model 3100 ms completion, each timeout with misleading output, override values and ordinary errors without wall-clock sleeps. Exercise npm shims and standalone commands. Retain the full workset, skillsScope, local/global drift and tracked-route regression matrix.

Synchronize the wiki skill, CLI, scaffold and delivery-operations plugin versions with affected catalogs, guides and tests. Rollback restores the prior probe and matching distribution pins together.
