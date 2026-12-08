---
metadata_version: 1
artifact: proposal
change: wiki-delivery-sync-script-headroom-relief-01m9a1qs7g3myecyd6ng5gekaq
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/315
---

## Why

Three wiki scripts have reached the repository's script headroom warning. Split their responsibilities so the package can evolve within its script and file budgets.

## What Changes

- Extract scaffold path and checkout validation, wiki brief lifecycle logic, and claim publication evidence into package-local modules.
- Ship the modules in each distribution and vault runtime inventory. Preserve historical ownership checks and the public CLI and module interfaces.
- Advance the wiki skill and npm package to 1.10.2 and the delivery-operations bundle to 1.16.1.

## Capabilities

### Modified Capabilities

- `delivery-wiki` preserves the scaffold, brief lifecycle and custody behavior while distributing the extracted modules as managed runtime files.

## Impact

All wiki runtime scripts stay below 46,000 bytes and the skill stays within 35 files. Verification covers release assets, packaged npm execution, older vault inventories and existing command behavior.
