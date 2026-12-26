---
metadata_version: 1
artifact: proposal
change: agy-inline-review-and-archive-link-rewrite-01mat1ab7v5ksj2mmmr4dzbm7f
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/1069
---

# Proposal

## Why

Stage 2 reviewers cannot read patches or findings from the protected records directory. Separately, archiving a shadow OpenSpec change breaks links in its brief just before shipment verifies them.

## What Changes

- Teach supervisors to inline the exact patch and Stage 1 findings in read-only `agy` reviews, including how to handle transport limits and disclose incomplete coverage.
- Have `brief-ship` resolve a missing active change to a unique in-vault archive before checking and rebasing links. Show both edits in the dry run.
- Cover both outcomes in existing fixtures and synchronize distribution versions and guidance.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `delivery-wiki` extends “Preserve verified destinations on shipment” to recognize verified archived targets.

## Impact

The Supervisor change affects guidance only. Wiki shipment keeps its existing arguments, custody, revision checks and rollback behavior. Ambiguous archives remain blocking. No new dependencies, global link repair, reviewer permissions or changes to archive creation are in scope.

The planned patch releases are `release-train-supervisor` 1.31.3, `wiki-delivery-sync` and `@grewety/delivery-wiki` 1.39.6, and the `delivery-operations` bundle 1.49.5.

Phase 1 ends with uncommitted planning artifacts for Supervisor charter-v1 review. Implementation and commits require separate approval and authority. This plan grants no external runs, publication, installation or protected finish.
