---
metadata_version: 1
artifact: design
change: worktree-spec-retirement-clarity-and-copy-cleanup-coverage-01m9d4sa18r8mrbdpwz1r7s9qf
---
## Context

Retirement inspects the dependency root without following links. Copy removal requires a real directory, and a linked root must point to the primary dependency directory.

## Decisions

- Clarify the witness requirement by naming both retirement modes. Keep the requirement under 500 characters and preserve all eight scenarios verbatim.
- Create a copied worktree in the existing temporary Git fixture and substitute its dependency root with a directory symlink or Windows junction to a sibling directory. Exercise the CLI and check that retirement fails while the link, worktree branch, external marker, and primary manifest survive. Unlink the fixture link before recursive fixture cleanup.
