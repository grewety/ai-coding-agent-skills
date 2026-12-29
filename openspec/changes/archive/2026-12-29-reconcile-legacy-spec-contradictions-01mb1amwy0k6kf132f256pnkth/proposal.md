---
metadata_version: 1
artifact: proposal
change: reconcile-legacy-spec-contradictions-01mb1amwy0k6kf132f256pnkth
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/1221
---
# Proposal

## Why

The Wave 52 audit at `6f806446` found five requirements that could lead reviewers to approve unsupported concurrency, expose prompts in command arguments, or accept an oversized or incomplete distribution.

## What Changes

- Limit packet concurrency to integers from 1 through 3 and describe qualification at 3.
- Distinguish the reviewer distribution limit from candidate warnings and failures.
- Specify stdin-only static AgY prompts and measure the actual command line separately.
- Align spec byte limits and security acceptance coverage with the current publication contract.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `contained-independent-review` covers concurrency and reviewer package limits.
- `delivery-preflight-automation` covers static AgY transport and command bounds.
- `openspec-integration` covers spec headroom and all nine published packages.

## Impact

The exact `scope_paths` are

- `openspec/changes/reconcile-legacy-spec-contradictions-01mb1amwy0k6kf132f256pnkth/**`
- `openspec/specs/contained-independent-review/spec.md`
- `openspec/specs/delivery-preflight-automation/spec.md`
- `openspec/specs/openspec-integration/spec.md`

Only the change directory receives drafts. The three current specs are archive targets only. Each projected spec must stay below 38,250 UTF-8 bytes. Existing clients, APIs, pins and dependencies remain compatible. No runtime, skill, limit, test, guide or publication changes are in scope. Phase 1 permits uncommitted planning and validation only. Implementation, commits, integration and archive require separate authority.
