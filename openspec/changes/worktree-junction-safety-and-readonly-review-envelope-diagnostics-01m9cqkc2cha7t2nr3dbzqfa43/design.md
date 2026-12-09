---
metadata_version: 1
artifact: design
change: worktree-junction-safety-and-readonly-review-envelope-diagnostics-01m9cqkc2cha7t2nr3dbzqfa43
---

## Decisions

- Keep existing link and skip modes. Copy only real directories, ordinary files, and links whose resolved targets are in the source dependency tree. Rebase contained links to their copied counterparts. Stage the copy before publishing it in the linked checkout.
- Require explicit removal of a real, untracked dependency directory. Preflight the entire checkout and reject dependency links that resolve outside the worktree. Preserve existing restrictions on links elsewhere in the checkout and the package witness check on the existing retirement path.
- Report Claude failure fields as booleans, presence labels, and counts. Use an allowlist and an output limit for tool names.
- Parse the whole candidate report strictly. On failure, validate the possible object suffix and inspect its preceding lines only to select the rejection diagnostic. Check each object banner for a complete boundary and handle bracket prose only on its own line.
