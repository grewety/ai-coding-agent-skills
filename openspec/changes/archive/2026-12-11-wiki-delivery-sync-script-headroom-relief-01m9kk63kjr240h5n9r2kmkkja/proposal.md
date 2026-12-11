---
metadata_version: 1
artifact: proposal
change: wiki-delivery-sync-script-headroom-relief-01m9kk63kjr240h5n9r2kmkkja
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/728
---

## Why

Three wiki delivery scripts are near their package size ceilings. Recover
headroom for future maintenance while preserving command behavior.

## What Changes

- Share CLI validation and output formatting in `wiki.mjs`.
- Reuse diagnostic construction in `wiki-overlap.mjs`.
- Consolidate environment observation and reporting in `wiki-env-probe.mjs`.
- Bump wiki delivery sync and the wiki CLI to 1.16.5 and the Claude delivery
  operations bundle to 1.23.6.

## Capabilities

Existing CLI, overlap, and environment probe contracts remain in effect. The
change uses `skip_specs: true`.

## Impact

The three scripts gain byte headroom within the existing package inventory.
The local phase ends with a verified commit on the change branch.
