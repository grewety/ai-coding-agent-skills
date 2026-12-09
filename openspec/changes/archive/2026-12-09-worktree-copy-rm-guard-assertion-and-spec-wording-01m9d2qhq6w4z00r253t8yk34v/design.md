---
metadata_version: 1
artifact: design
change: worktree-copy-rm-guard-assertion-and-spec-wording-01m9d2qhq6w4z00r253t8yk34v
---
## Context

Failed dependency copies enter guarded staging cleanup. The lifecycle test replaces the staging directory with a regular file before raising an error. The current isolated dependency requirement already describes copy-mode exclusivity, link containment, and the retirement witness.

## Decisions

- Spy on `fs.rmSync` during the lifecycle call, synchronize the built-in ESM binding, and restore both filesystem mocks in `finally`. Assert zero removal calls and verify the replacement file’s type and contents after restoring the mocks.
- Restore “Existing” in the compatibility clause and shorten the retirement sentence to meet the strict validator’s 500-character limit. Both retirement modes still require the primary YAML package witness. Preserve all eight scenarios verbatim.
