---
metadata_version: 1
artifact: design
change: readonly-review-agy-live-qualification-and-dry-run-parity-01m9jsy2jx2dx98xkczbsgxn7d
---

## Decisions

- Keep AgY settings and the prompt in private scratch. Pass the prompt file
  reference through print mode and let the existing supervisor deliver stdin
  EOF and verify process-tree settlement.
- Use strict tool permissions with an explicit read-only allowlist and deny
  command execution, writes, edits, URL reads, and MCP calls. Use the native
  profile's provider selection.
- Share the Claude OAuth refresh path check. Compare both requested and
  canonical locations against the checkout and Git metadata roots. Keep the
  reviewer's fixed executable search path.
- Select the prompt route before branching on dry-run mode. Keep OAuth lookup
  and executable resolution confined to live reviews.

## Verification

Use synthetic launches to check Windows host path forwarding and exclusions,
the exact AgY settings and prompt file, and byte-for-byte prompt parity on
both direct routes. Run the existing local gates. Live Windows qualification
belongs to the Supervisor.
