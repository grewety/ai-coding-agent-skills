---
metadata_version: 1
artifact: proposal
change: headroom-domain-splits-01mapn3ckpmca6619f1qs95ags
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/1019
---

## Why

Three wiki scripts approach 46 KB. Maintenance gets harder when unrelated checks share a file, and a Python keyword introduced in 3.10 has already broken a macOS 3.9 runtime.

## What Changes

- Separate host probing, vault hygiene and contribution evidence verification while preserving the original imports and commands.
- Ship the helpers in the skill, plugin, npm CLI and starter vault. Recognize earlier complete runtime inventories during confirmed upgrades.
- Reject Python realpath calls with the strict keyword in repository and skill Python sources. Advise when a top-level script exceeds 900 lines.
- Record the December restoration audit for separate follow-ups.

## Capabilities

### Modified Capabilities

- `delivery-wiki` covers the complete portable runtime and compatible vault upgrades.

## Impact

Bump wiki-delivery-sync and @grewety/delivery-wiki to 1.33.5 and delivery-operations to 1.41.6. Retain the current CLI, evidence and ownership boundaries. This work covers local commits and verification only. It excludes remote operations, profile changes, publication, archive, Supervisor changes and broad spec rewrites.
