---
metadata_version: 1
artifact: design
change: contributed-lane-and-foreign-fork-supervision-01m9qx5rqfeqzth1f3w4qsne07
---

# Design

## Context

The fork owns the feature branch, upstream owns the target branch and a sibling store holds OpenSpec evidence. A single repository identifier cannot safely select all three.

## Goals / Non-Goals

Make external merge control explicit from registration through closeout. Keep operator projects compatible. Leave protected integration, receipt verification and external publication permissions unchanged.

## Decisions

1. Validate project topology once for registration and consumption. Keep origin as the product binding. Resolve an omitted target branch during authorized upstream inspection so offline preview never guesses main. Refuse ambiguous bindings before dispatch.
2. Share the canonical lane order across scaffold, boards and inventory. Separate inventory from active claims, overlap, wave admission and shipped dependency evidence. A parked record would lose the distinction between an open submission and paused work.
3. Validate source, destination, uniqueness and evidence before a tracked move. Record the submitted head separately from the integrated commit. Require fresh evidence after feedback. Keep the existing writer and lease checks through handoff, settle owned monitoring and retain a recoverable record if settlement fails.
4. Route external Wave-Train work around Refinery. Verify the base revision separately from the fork head. Bind PR reads to the base repository, PR number and observed head. Treat online findings as advice to the authorized writer. Never infer archive or merge proof from a lane or a green check.
5. Require fresh open, non-draft publication on the exact target and reviewed commit. Pending checks and maintainer waits permit handoff when no required check has failed. Pass the project's merge authority explicitly to the snapshot. An explicit operator selection retains operator advice even on a fork. External maintainerWait ends polling once handoff evidence passes. Online reconciliation checks the submitted SHA separately from target CI so a later required failure prompts resumption.
6. Cover shared lanes offline in tests/delivery-operations-briefs.test.mjs. A contributed issue binding prevents duplicate intake in wiki-issue-intake.mjs. Exercise duplicate identities across lanes including contributed in wiki-heartbeat.mjs and wiki-wave-recap.mjs and verify controlled findings without crashes.

## Risks / Trade-offs

- A changed head or inaccessible upstream can invalidate a prior observation. Report uncertainty and withhold promotion. The fork tutorial must show the custody stop. When upstream squash or rebase breaks existing commit verification, retain the contribution and withhold shipment and dependency release until separate custody support can verify integration.
- wiki-delivery-sync/SKILL.md starts at 19,918 bytes and warns at 20,400. Keep it at or below 20,399 bytes with a compact summary and command pointers. Put detailed procedures in references/ and docs-lab/.
- Existing vaults may have customized boards. Use additive upgrade preview and confirmation with historical ownership checks. Preserve unmanaged content and test repeat upgrades.
- Exercise both authority modes with temporary vaults, Git fixtures and fake transports. Check negative cases before writes, timer settlement, package contents, guide examples and projected limits. Teach the complete workflow from sibling-store setup through resubmission and archival in the fork tutorial.
