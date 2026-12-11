---
metadata_version: 1
artifact: proposal
change: check-candidate-cleanup-guard-extraction-and-budget-hardening-01m9j9en0dep0e60r10m5gmqc8
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/625
---

## Why

The local candidate gate is approaching its script size limit. Its recursive
cleanup check accepts zero retries, leaving those calls exposed to transient
Windows cleanup errors. An unrelated linked or special entry can also interrupt
the scan.

## What Changes

- Extract the recursive cleanup check into its own module and bring
  `scripts/check-candidate.mjs` below 42,500 bytes.
- Require positive integer retry literals or non-literal expressions for
  recursive `rm` and `rmSync` calls, retaining the existing outer retry exemption.
- Scan regular JavaScript module files and report scan durations above 100 ms
  as headroom alerts. Verify a full-checkout scan below 50 ms locally.
- Extend the existing candidate gate test file to cover the scanner behavior.

## Impact

This changes repository tooling and its tests. The published skill packages,
native CI workflow, and current OpenSpec requirements are outside its scope.
