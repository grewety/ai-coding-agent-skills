---
metadata_version: 1
artifact: proposal
change: wave-drift-ad8cef057eb8fed6495f-01matcr200gyya4jascwwf4e50
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/1085
---

## Why

The delivery wiki spec suggests a new brief can start in Now or Next. The shared roster guide and wiki skill omit Contributed, which lets operators record an already reviewed upstream submission without first moving it through Now. Both discrepancies can lead operators to choose an invalid command or create a second identity.

## What Changes

- Limit `brief-new` to Later, Parked or Contributed. Describe all five destinations for `brief-move` subject to existing transition checks.
- Align the operator guide and wiki skill with the CLI and shared roster checks. Preserve the evidence required for Contributed.
- Extend existing behavioral and documentation tests and synchronize the wiki skill, CLI and bundle patch versions.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `delivery-wiki` distinguishes creation from movement in “Keep release lanes and stable brief identity”.

## Impact

Existing commands, stored briefs, review gates, owner rules and submission authority stay compatible. No runtime change, migration or direct current-spec edit is in scope. The skill and CLI move from 1.39.9 to 1.39.10 and the delivery-operations bundle from 1.49.9 to 1.49.10.

Phase 1 ends with an uncommitted plan for Supervisor charter-v1 review. Implementation and any Git writes require matching approval and a separate bounded grant. Publication, integration, archive and issue closure require separate finish authority.
