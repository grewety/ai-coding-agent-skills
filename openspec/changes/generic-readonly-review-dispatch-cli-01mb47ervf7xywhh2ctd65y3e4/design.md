---
metadata_version: 1
artifact: design
change: generic-readonly-review-dispatch-cli-01mb47ervf7xywhh2ctd65y3e4
---
# Design

## Context

The candidate runner verifies sealed packets and paired evidence, including three distinct families for an opted-in candidate second opinion. The repository runner has separate host authentication controls. Supervisors need portable advice without either receipt generation or host credential handling.

## Goals / Non-Goals

Support reproducible brief and diff reviews with qualified clients. Keep the two-family advisory rule separate from candidate policy. Leave the eight handoff command forms, existing runners and wiki packages unchanged. No live dispatch or qualification follows from installing the script.

## Decisions

### Capture one immutable input

Validate flags and identities before launch. Read bounded regular files once. Hash the raw brief bytes and reproduce the wiki scalar parser and `briefReviewDigest` locally so an isolated bundle works. Hash UTF-8 JSON.stringify of the ordered fields `title, scope_paths, scope_specs, depends_on, body` with absent header values set to null and CRLF or CR normalized to LF in the trimmed body. Compare against the wiki implementation in repository fixtures only.

Resolve full commit IDs in the selected root. Capture the exact two-endpoint diff with external diff drivers and text conversion disabled. Bind its byte digest and both IDs. Reject incomplete capture. Hash optional prior findings before parsing. Use length-labelled, collision-checked delimiters for each data block, including filenames and earlier findings. Keep instructions and the verdict schema outside these blocks.

### Run isolated attempts

Default to sequential execution with opt-in parallel scheduling. Resolve family from the qualified model pin and verify observed identity. Assign slots in argument order. Reserve authorized capacity before launch. Allow one explicit replacement per run after settlement and integrity checks, using trusted provider error codes independently of reviewed text. Recheck the whole lineup before replacement and at completion. Cancel and settle siblings on fatal errors.

Use existing portable process supervision and read-only controls where qualified. Reject unavailable containment. Give each attempt an isolated session with no resume, private settings and stdin input. Verify effective AgY command denial before review. Validate bounded NDJSON records incrementally, including split UTF-8 chunks. Inspect every envelope for denials and tool activity before interpreting results or retry codes. Compare ordered text with the terminal result before JSON decoding. Apply the same strict verdict validation to other clients' JSON.

Use `observeWorktree` from `review-direct-worktree.mjs` for each source checkout, including linked worktrees and checkout-backed input files. Compare stable HEAD and symbolic identity, stage entries, index bytes, tracked and nonignored untracked file states before launch and after settlement even on error. Keep a run-wide baseline across attempts. Recheck standalone inputs by identity and bytes. Snapshots detect persistent changes. Containment must prevent writes throughout the run.

### Validate and publish once

Require a closed verdict enum, arrays of complete findings and string coverage limitations, and known severities with documented blocking semantics. Reject unknown values. Record verified model and family and measured duration in milliseconds per slot. Preserve blockers even if the reviewer voted APPROVE. Only complete, validated reviews enter aggregation. Emit both advisory flags from trusted code and omit receipt fields.

Resolve physical output ancestry before launch and again at publication. Exclude source roots, linked Git directories and common metadata using native path comparisons. Reject links, junctions, unsafe parents and existing targets. Write and flush a private exclusive sibling, then use an atomic no-replace operation such as hard-link creation in a trusted stable directory. Clean up only the owned temporary file. Fail if safe publication cannot be guaranteed.

### Keep historical shard evidence reproducible

Replay runs 52749950330 and 52834254255 with their recorded suite sets, weights and digests. In `tests/test-shard.test.mjs`, verify the live 90-suite inventory separately, including exactly one placement of `review-dispatch.test.mjs` per layout and its provisional weight until native timings are available.

## Risks / Trade-offs

- Parser drift could silently change review identity. Compare quoted fields, missing keys, line endings, metadata edits and body changes with wiki fixtures.
- Simulate denials mixed with 429 errors, race-created targets, same-status mutations and out-of-order completions on native runners. Record measured suite durations in shard weights without rewriting historical calibration.
- The reviewer has 45 files and 5,464 skill characters. Tighten existing prose while retaining safeguards. Add only the dispatcher. Check the warning at 46 files and both script caps.
- The checkout pins reviewer 0.41.1 and its sole bundle `autonomous-orchestration` 1.31.1. Plan next minors 0.42.0 and 1.32.0 against this baseline. Reconcile concurrent bumps before editing. Keep `openspec-development` unchanged. Synchronize only scoped guides, indexes, release notes and packaging assertions.
