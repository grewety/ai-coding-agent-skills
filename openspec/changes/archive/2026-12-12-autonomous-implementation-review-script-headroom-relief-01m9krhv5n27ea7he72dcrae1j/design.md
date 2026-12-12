---
metadata_version: 1
artifact: design
change: autonomous-implementation-review-script-headroom-relief-01m9krhv5n27ea7he72dcrae1j
---

## Context

The four scripts are 40,903 to 41,035 bytes. The local candidate gate checks
reviewer package headroom, file inventory and filesystem sink changes.

## Goals / Non-Goals

Bring each target below 40,000 bytes while preserving CLI options, exit
codes, JSON and native evidence formats, adapter arguments, and guard
behavior. Package boundaries, filesystem access, and shared policy helpers
are outside the refactor.

## Decisions

Reuse equivalent validators and common record fields. Name repeated paths
and bound values locally while retaining validation order, error strings
and filesystem operations. Share stream parsing between the adapter and
supervisor and keep worker finding parsing with handoff records. Scope code
edits to the four target scripts. Preserve existing exports and the package
inventory. Update the version pins and their assertions together.

## Risks / Trade-offs

Small changes to field access and formatting can affect strict parsing or
retained evidence. Compare the refactor with the original guards and run
the handoff, reviewer and packaging suites, strict OpenSpec and metadata
validation, the build, and the offline candidate gate before committing.
