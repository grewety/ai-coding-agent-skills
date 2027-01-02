---
metadata_version: 1
artifact: design
change: unblock-review-inputs-file-limit-and-large-test-diffs-01mbadrttnrz4mc1v8ym8wyq5w
---
# Design

## Context

The verified Git batch in `review-inputs.mjs` enforces the file limit before packetization. The blob reader, shared export scanner and sealed readback enforce it again. The patch already carries three context lines and the request pins its digest. Raising the shared limit would affect attachments, planning and downstream reads.

## Goals / Non-Goals

Keep small edits reviewable through standard preparation, execution and offline verification. Preserve whole-file evidence for targeted fixes, impacted files, attachments and plans. Exclude additions, deletions, renames, mode changes, empty diffs and non-test files from the exception. No custom reviewer or change to proof policy.

## Decisions

1. Use the verified raw change entry and exact tree modes to select same-path text modifications directly under `tests/` ending in `.mjs`. Inspect only pinned regular blobs. Bound eligible reads by the existing 8 MiB aggregate, charging both source versions and other inventory together, including cache hits. Keep ordinary per-entry checks even for shared object IDs. Verify batch framing, size and object identity before use.
2. Factor path and complete content validation in `run-implementer.mjs` so both versions of an oversized input pass the same fatal UTF-8, control-byte and secret checks. Keep the public export scanner capped at 128 KiB. Fail closed on unsafe paths, symlinks, traversal or suspect bytes anywhere. Never log offending content.
3. For an eligible oversized postimage, retain its assigned path with a deterministic UTF-8 notice naming the original path, full byte length, source digest and omitted unchanged context. Direct readers to the accompanying patch. Only the notice and existing patch evidence enter the seal. Preserve all original bytes for ordinary exports. Avoid duplicate excerpts and preserve original line numbers through the existing hunk headers.
4. Verify the approved patch digest before packetization. Require at least one valid hunk for each exception. Preserve ordered complete raw sections and annotated hunk partitions, anchors and file assignments. Reject unrepresentable sections or hunks. Charge notices and patches against all existing limits, including 512 KiB per packet. Rebuild on replay and compare exact bytes and manifests. Structured reads still cover every assigned artifact.
5. Keep `review-inputs.mjs` and `run-implementer.mjs` each within 900 lines and 50,000 bytes. Factor shared validation into the scoped scanner module, `run-implementer.mjs`. Check the 60-file package limit, skill warning at 5,800 characters and ceiling at 6,499, README below 16,000 bytes and promoted spec below 45,000 bytes.

## Risks / Trade-offs

Reviewers lose distant unchanged context. Make that visible and retain refusal wherever a complete postimage is required. Exercise both fixture sizes together, distant hunks, boundaries, malicious content outside hunks, replay tampering and budget failures using isolated key-free CLI fixtures. Preserve the existing oversized guide rejection. Rollback restores refusal for oversized files and must never reinterpret their notices as full source.

## Review boundaries

Include “Read-only sandbox cannot execute shell commands or rehash external files” in `charter.boundaries`. The Driver supplies verification evidence. The Supervisor owns independent review. Maximums are 120 minutes, 12 reviews, 4 rounds and 20 packets with token ceilings of 1,000,000 per invocation, 10,000,000 per run and 20,000,000 per change. No live reviewer, execution grant or protected finish follows from this draft.
