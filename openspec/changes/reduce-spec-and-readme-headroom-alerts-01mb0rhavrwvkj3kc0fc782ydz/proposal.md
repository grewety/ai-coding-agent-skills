---
metadata_version: 1
artifact: proposal
change: reduce-spec-and-readme-headroom-alerts-01mb0rhavrwvkj3kc0fc782ydz
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/1216
---
# Proposal

## Why

The README is 15,188 UTF-8 bytes, only 12 bytes below its 15,200-byte warning. The contained independent review and OpenSpec integration specifications are 41,851 and 38,778 bytes respectively, above the 38,250-byte warning and near the 45,000-byte cap. Normal growth needs room without weakening the repository's contracts.

## What Changes

- Complete the delta specifications in Phase 1, before the plan is frozen: move coherent requirements and all their scenarios verbatim into two sibling capabilities, with removal and migration entries in their original capabilities.
- In Phase 2, under separate local implementation authority, edit only `README.md` and run the verification gates. Trim redundant historical version-specific foreign-fork details in the paragraph beginning “For a foreign fork” and repetitive release and operational detail in the paragraph beginning “The delivery-operations bundle is”; retain current guidance by routing to the existing linked guides. Preserve all strings, headings and links asserted by `tests/documentation.test.mjs`, including `Security disclosures`, `openspec store setup` and `--openspec-store`, and preserve security and installation guidance.
- Before archive, require README at most 14,700 bytes and zero `archive_projection` alerts, with each affected projected specification at most 35,000 bytes. The pre-archive `byte_caps` report will still note the existing unarchived source specs; distinguish those warnings from projection results.
- After separately authorized archive, require zero `byte_caps` and `headroomAlerts` across README and all promoted specs. Archive promotion and relocation to `openspec/changes/archive/YYYY-MM-DD-reduce-spec-and-readme-headroom-alerts-01mb0rhavrwvkj3kc0fc782ydz/**` are covered by a separate closure/archive grant.

## Capabilities

### New Capabilities

- `independent-review-cross-family-and-agy`: Static AgY and independent second-opinion review, retaining the existing requirements and scenarios.
- `openspec-external-stores-and-worktrees`: External stores, workspace lifecycle and associated OpenSpec configuration and Supervisor readiness.

### Modified Capabilities

- `contained-independent-review`: Move static AgY and second-opinion requirements to the new review capability.
- `openspec-integration`: Move store, workspace and readiness requirements to the new integration capability; retain verified checkbox-only gate inheritance.

## Impact

`scope_paths: README.md, openspec/specs/contained-independent-review/spec.md, openspec/specs/independent-review-cross-family-and-agy/spec.md, openspec/specs/openspec-integration/spec.md, openspec/specs/openspec-external-stores-and-worktrees/spec.md, openspec/changes/reduce-spec-and-readme-headroom-alerts-01mb0rhavrwvkj3kc0fc782ydz/**`  
`scope_specs: contained-independent-review, independent-review-cross-family-and-agy, openspec-integration, openspec-external-stores-and-worktrees`

The main specifications are archive targets, changed via the completed deltas; no direct main-spec edits are authorized during implementation. Skills, scripts, tests and other specifications are excluded. Planning alone grants no implementation, commit, external run, publication or closure authority. Later work needs applicable approval and separate grants.
