---
metadata_version: 1
artifact: design
change: readonly-review-agy-live-qualification-and-dry-run-parity-01m9jsy2jx2dx98xkczbsgxn7d
---

## Decisions

- Keep AgY settings and the prompt in private scratch. Pass the prompt file
  reference through print mode and let the existing supervisor deliver stdin
  EOF and verify process-tree settlement.
- Use `request-review` with an explicit read-only allowlist, no tools marked
  for approval, and no non-workspace access. Live AgY 1.5.25 probes confirmed
  reads from the checkout and the added prompt directory with these settings.
  In `strict` mode, AgY denied headless `read_file` in both locations even with
  the allowlist. Deny command execution, writes, edits, URL reads, and MCP
  calls. Use the native profile's provider selection.
- Share the Claude OAuth refresh path check. Compare both requested and
  canonical locations against the checkout and Git metadata roots. Reject
  drive-less Windows paths for AgY. The live timeout cleared when the
  supervised child received host `APPDATA`, `LOCALAPPDATA`, `TEMP`, and `TMP`.
  Keep the fixed executable search path and the validated native `SystemRoot`
  fallback when no approved override is available.
- Reject denied actions and empty responses before parsing the AgY verdict.
- Select the prompt route and enforce the clean-worktree guard before branching
  on dry-run mode so `--host-auth --dry-run` and live runs apply the same guard.
  Keep OAuth lookup and executable resolution confined to live reviews.

## Verification

Use synthetic launches to check Windows host path forwarding, exclusions, and
the system directory fallback. Verify the AgY settings, prompt file, and result
diagnostics. Check byte-for-byte prompt parity and dirty-worktree rejection on
both direct routes. Run the existing local gates. The Supervisor owns live
Windows qualification of the resulting candidate.
