---
metadata_version: 1
artifact: design
change: openspec-delivery-file-headroom-and-cli-ergonomics-01m9a4npy1j93xpw0mk18fh4a5
---

## Decisions

- Merge related delivery guides into the operator workflow, committed-evidence
  guard and integration guide. Update live links and preserve the linked
  sections. Leave historical artifacts intact.
- Move checkout inspection into the existing workspace module and feasibility
  checks into the existing status module. Re-export the moved public functions
  from their original module paths. Preserve shared script bytes.
- Tighten the two current specs without changing scenario identities. Treat the
  tighter size targets as acceptance criteria for this change.
- Exit successfully on explicit help before inspecting a checkout or invoking a
  PR transport. Retain the candidate report's existing warnings and expose its
  size and inventory alerts.
- Reject dirty input on direct Windows Claude OAuth before launch. The
  read-only client tools inspect the working tree, so this route requires a
  clean checkout even when `--allow-dirty` is supplied.

## Verification

Run the affected fixture suites, full build, both OpenSpec validators and the
candidate gate against the tracking base. Record actual results in the local
atomic handover for independent review.
