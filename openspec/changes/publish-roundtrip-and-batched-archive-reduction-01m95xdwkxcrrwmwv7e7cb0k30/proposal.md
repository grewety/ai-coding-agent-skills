---
metadata_version: 1
artifact: proposal
change: publish-roundtrip-and-batched-archive-reduction-01m95xdwkxcrrwmwv7e7cb0k30
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/254
---
# Reduce publish roundtrips and batch wave archives

## Why

Repeated pushes for changes that could converge locally and a separate archive PR for every implementation PR make sibling branches chase the protected target. The CI fast path shipped in #242 makes it possible to give a wave one archive PR while retaining the required `verify` check.

## What Changes

- Complete the exact-candidate local gates, independent read-only review and in-scope corrections before the first implementation push or PR. Hold cosmetic follow-ups that add no runtime verification signal. Admit hosted-only measurements only under explicit, bounded authority.
- Prepare wave changes in parallel and serialize implementation publication on the latest verified target. Use `Refs #<issue>` on implementation PRs. When the base changes, reconcile locally and renew exact-candidate evidence before publishing.
- After every implementation PR in the wave has merged and its integrated gates pass, use one separately authorized protected closure PR for the wave's native spec reconciliation, archive moves, factual per-change receipts and explicit `Closes #<issue>` lines. Read back the merge and each issue's disposition before calling the wave closed.
- Preserve the existing single-change route and historical replay. Batch admission requires an adopting project, separate finish and closure grants, and exact evidence for every member. A missing member or a failed check stops the batch.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `openspec-protected-finish` governs local publication readiness and the evidence required for a protected batched closure.
- `release-train-supervision` orders wave publication and reconciles each member before declaring closure or advancing a train.

## Impact

The two skill packages, their phase references, the adopting contributor contracts, the installation and workflow guides, the marketplace and the targeted verification inventory change together. Existing read-only guards receive only the bounded additions needed to validate a governed wave closure. Delivery and Supervisor keep their current package inventories.

The normal target is one implementation push per change and one fast-path closure PR per wave. Actual CI times and any exceptional reruns are measured observations. Required branch protection, Aikido, exact-head evidence, full local closure gates, factual receipt replay and issue acceptance remain mandatory. CI configuration, third-party packages, installed profiles and runtime runner changes are outside scope. This proposal grants no implementation or publication authority.
