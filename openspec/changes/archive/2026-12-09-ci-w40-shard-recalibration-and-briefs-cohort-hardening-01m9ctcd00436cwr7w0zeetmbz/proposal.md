---
metadata_version: 1
artifact: proposal
change: ci-w40-shard-recalibration-and-briefs-cohort-hardening-01m9ctcd00436cwr7w0zeetmbz
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/425
---

## Why

Wave 40 PR #423 (run `48247640295`) recorded peak Windows and macOS jobs of 289 and 281 seconds. The native job weights still projected the split Briefs span. The Briefs race fixture checked forged appends against a fresh ledger, leaving the post-expiry history case uncovered.

## What Changes

- Replace all 75 Windows and 75 macOS file weights with rounded measurements from Wave 40 and separate the suites that drove the native job peaks.
- Restore forged-event assertions after expiry, lost-ack recovery, revoke, steal, and garbage collection on the same ledger. Record the changed Briefs fixture timings and worker estimates.
- Name the Windows and macOS tail cohorts in the scheduling spec and assert their placement independently of the scheduler.

## Capabilities

### Modified Capabilities

- `native-test-scheduling` governs native job allocation and fixture scheduling.

## Impact

The Driver prepares a single local commit for Supervisor review. The CI matrix, standalone test registration, and skill packages stay unchanged. Publication and archival require separate authority.
