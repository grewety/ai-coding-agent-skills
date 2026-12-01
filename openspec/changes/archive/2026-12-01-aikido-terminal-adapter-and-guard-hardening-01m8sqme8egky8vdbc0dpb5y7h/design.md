---
metadata_version: 1
artifact: design
change: aikido-terminal-adapter-and-guard-hardening-01m8sqme8egky8vdbc0dpb5y7h
---
# Design

## Context

The adapter calls the bounded worker, writes transport captures and then publishes and reads a handoff. A leader exit alone does not establish descendant quiescence; path checks before a write alone do not establish that the write remains inside the capture root. Capture limits must apply while data arrives, not only after aggregation.

## Decisions

- Bind each attempt to an owned process group/session or Windows job and verified process identity, with evidence that containment covers every descendant from launch through settlement, including descendants that could leave a POSIX group or session. An empty group alone is not proof of complete coverage. Terminate the owned tree on completion, timeout or violation, wait for settlement and positively verify identity and quiescence before `publishResult` and `readHandoff`. Do not signal an unverified identity. If the existing scoped interfaces cannot provide the proof on a platform, fail closed rather than claim success or extend scope silently. A deterministic mock with an empty group and uncertain descendant coverage must assert that neither handoff operation runs.
- Apply explicit byte caps to each stream during capture; deterministically reject or truncate excess and prevent unbounded memory and disk use. An exceeded or unverifiable limit cannot produce an accepted successful handoff.
- Canonicalize the approved capture root and protect every transport capture write using no-follow and realpath boundary verification, including parent components and final targets. The first mutating operation must bind the target to that verified root through stable directory handles with no-follow protections or an equivalent platform guarantee; re-resolving a mutable parent pathname after checking it is insufficient. Refuse symlinks, escapes and uncertain identity. A deterministic mock must show that an unavailable or lost parent binding prevents creation, truncation and handoff. Maintain cross-platform safety, refusing where an equivalent guarantee is unavailable.
- Exercise lifecycle, quota and path failures with deterministic unit mocks and static inspection only; do not build exploit or race-condition PoCs. Preserve existing behavior when all safeguards are positively established.

## Verification and boundaries

Run focused terminal adapter tests, the full `npm test`, `npm run build`, strict OpenSpec and metadata validation, package file and adapter byte limits, and baseline-relative opengrep with zero added findings. Retain evidence and platform limitations; simulated platform tests do not establish native qualification. Stop for a necessary change outside the two source/test files, unverifiable platform containment, safety weakening or expanded authority. No implementation, review launch, commit, publication or integration is authorized by this draft.
