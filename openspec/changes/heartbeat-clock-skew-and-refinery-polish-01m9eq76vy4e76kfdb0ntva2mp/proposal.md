---
metadata_version: 1
artifact: proposal
change: heartbeat-clock-skew-and-refinery-polish-01m9eq76vy4e76kfdb0ntva2mp
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/485
---

## Why

Heartbeat observations can arrive slightly ahead of the reading host. Refinery and Wave-Train also need tighter custody checks at rebase, abandonment, and decision-gate admission.

## What Changes

- Match the portfolio ledger's 60-second clock tolerance for live heartbeat and digest observations while preserving historical filtering.
- Require fresh Git evidence for a repeat rebase after merge admission. Keep post-merge custody until integrated CI is green or an authorized operator records a forced recovery with an identity and reason.
- Add opt-in decision-root pinning and enforce valid change IDs for scoped claims.
- Update both operations skill versions, the marketplace bundle, and the wiki CLI package.

## Capabilities

No spec deltas (`scope_specs: none`). These corrections apply to the existing heartbeat, Refinery, and Wave-Train workflows.

## Impact

Wave 56 covers local implementation, offline verification, one local commit, and a private Driver handover for issue #485. The Supervisor owns subsequent delivery phases.
