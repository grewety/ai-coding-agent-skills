---
metadata_version: 1
artifact: proposal
change: readonly-review-leading-text-diagnostics-and-spec-alignment-01m9c95rse44gg0pk6z91t4p0w
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/411
---

## Why

Candidate-check banners that begin like JSON miss the diagnostic for leading output. The current review spec leaves some strict JSON failures implicit and places a Pages parity scenario outside the capability that owns the CLI.

## What Changes

- Give leading text before a JSON report the existing actionable diagnostic, including banners that begin with digits, punctuation, quotes, brackets, or JSON literal keywords.
- Keep strict rejection for malformed reports, duplicate keys, and payloads that lack a JSON object. Preserve the existing empty, non-object, BOM, and fence behavior.
- Move the existing Pages parity help boundary into the bounded concurrency requirement.

## Capabilities

- `worktree-readonly-review`
- `ci-supply-chain`

## Impact

Only the candidate report diagnostic and its regression coverage change at runtime. The Pages parity CLI already enforces the argument boundary. The Driver prepares one verified local commit for Supervisor review.
