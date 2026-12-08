---
metadata_version: 1
artifact: design
change: openspec-delivery-script-headroom-and-integration-spec-trim-01m9ana0yspts0smbwh0snz4dv
---

## Decisions

Keep Git, filesystem and process operations with their existing owners. Place pure validation, CLI parsing and status shaping in existing modules that already own the associated policy or evidence. Preserve CLI entrypoints, exports and output contracts. Guard direct CLI execution in discovery, setup and gate capture so imports only load the modules. Mirror the shared discovery and setup wrappers in the reviewer package to keep the copies byte-identical.

Apply prose edits as modified requirements, retaining scenario names, authority boundaries and acceptance clauses. Keep the current spec untouched during implementation and measure the effective post-archive UTF-8 size against 34,500 bytes. Keep all 44 package files and limit each Delivery script to 42,000 bytes.

## Verification

Run the phase brief's import, size, focused behavior and packaging tests, documentation suite, build, both OpenSpec validators, and candidate gate. Record a clean local commit for Supervisor review.
