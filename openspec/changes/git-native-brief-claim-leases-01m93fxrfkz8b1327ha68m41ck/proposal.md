---
metadata_version: 1
artifact: proposal
change: git-native-brief-claim-leases-01m93fxrfkz8b1327ha68m41ck
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/260
---
# Protect cross-machine brief custody with Git leases

## Why

Local ownership hints and lane-edit compare-and-swap guards cannot arbitrate two machines acquiring the same brief. A protected Git branch can enforce append order and prevent branch rewrites and deletion. Operators with append access still cooperate on per-brief custody.

## What Changes

- Add `brief-claim` and an append-only ledger on the canonical wiki remote's protected `refs/heads/claims`. Require verified protection for writes, bounded leases, holder checkpoints and explicit operator cards for takeover or revocation.
- Bind lane moves, shipment and authorization-time publication checks to the caller's claim and operator-controlled owner on verified shared `main`. Keep custody through an unpublished shipment and resume from pushed work after a takeover.
- Share transitive publication verification across claim admission, lane transitions, shipment, wave planning and overlap checks. Keep default inspections offline, and report missing or stale ledger and dependency evidence as pending.
- Ship one canonical claim module with the wiki runtime, scaffold and distribution. Verify races, refusals, recovery and offline behavior against synthetic local fixtures.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `delivery-wiki` gains protected claim leases, ownership and publication gates, and offline claim and dependency projections.

## Impact

`wiki-delivery-sync` and `@grewety/delivery-wiki` move from 1.8.1 to 1.9.0. The optional `delivery-operations` bundle moves from 1.12.1 to 1.13.0. Shipped briefs and all unowned Later briefs, including recap output, remain readable. Promoting an unowned Later brief requires operator-confirmed ownership bootstrap against shared `main`.

Synchronize the root and delivery-operations `AGENTS.md` contracts and the wiki runtime provenance reference. The Supervisor retains local wave dispatch and worktree custody. The wiki ledger owns cross-machine brief leases and roster-backed ownership.

The claim ledger carries public handles and lease records. OpenSpec `tasks.md` remains the sole task authority. Per-change claim refs, issue-based claims, a central service, unattended takeover, remote Driver dispatch, host-private evidence transfer, and a second claim remote are outside scope. Wiki-repository rollout and protection changes require separate authority. This planning candidate is for charter review. Implementation and publication each require their own grants.
