---
metadata_version: 1
artifact: proposal
change: spec-semantic-lint-setext-and-spec-headroom-01m9mv9yn40fhfm96ynfaqbg0k
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/803
---

## Why

An indented example after a setext heading can accidentally authorize a normative keyword change. Two current specifications also approach 32,000 bytes, leaving little room for future requirements.

## What Changes

- Recognize setext underlines in the semantic lint preamble and test both code blocks and paragraph continuations.
- Shorten existing native-test-scheduling and contained-independent-review requirements through MODIFIED deltas, targeting at most 29,500 bytes per projected spec.

## Impact

Only preamble approval recognition changes at runtime. Scheduling, review policy, package contents and size limits stay unchanged.
