---
metadata_version: 1
artifact: design
change: snapshot-external-contribution-evidence-01m9rpgsx1zd76zdq5hw08hgwj
---

## Context

Wiki issue intake already checks a configured repository, pinned approvers, edit times, holds and a normalized title/body hash. It rechecks ready issues before writing and limits new proposals under a vault lock. A snapshot must preserve that independent decision even when a maintainer selects only a subset of comments for evidence.

## Goals / Non-Goals

Support reproducible metadata capture before allocating a change ID. Preserve read-only previews and offline replay. Exclude content execution, autonomous promotion, outbound PR tracking changes and later analyst workflows.

## Decisions

### Separate evidence identity from observation

Use a versioned allowlist of source kind, canonical repository and number or manual reference, title/body digests, selected comment tuples, inert attachment descriptors and applicable PR pins. Sort object keys recursively, comments by kind and numeric ID and files by repository path. Encode compact UTF-8 JSON with no trailing newline. Reject duplicate or ambiguous identities. Hash exact canonical bytes with SHA-256. Keep observation time, change IDs, lanes, approvals and local paths out of this object. Store retrieval time and reference bindings separately in private records. Recompute the existing issue hash independently using its unchanged normalization.

Resolve an explicit `--records-root` before `RECORDS_ROOT`. Reuse private record guards for a verified absolute root outside Git. Reject links, unsafe paths and unverifiable ownership. Preview returns a digest and disposition without creating records. For an authorized write, validate first, publish a complete file exclusively under `intake/snapshots/<sha256>.json` and verify bytes on collision. Direct lookup avoids scanning change directories. Bind the reference privately before exposing a brief, under serialized custody. A failure can leave a retained orphan but never a brief pointing to a failed write.

Use an explicit private maintenance operation under the same lock for ADR 005 pruning. Check every binding against verified shipment and the protected tracking ref. Count seven days from the latest verified shipment, recheck references immediately before removal and retain unknown, active or incomplete records. Lane changes and file age cannot establish shipment. Shared storage avoids duplicating evidence per lane but requires conservative retention on incomplete bookkeeping.

### Keep manual provenance explicit

Both `brief-new` and `issue-intake --manual` accept a bounded local snapshot file or a digest referring to an existing verified object. Require one source reference matching the object. Validate schema and recanonicalize file input, never resolve the reference as a URL or command. Reject mixed modes, conflicting origin signals and outbound submission flags. Keep the reference in private evidence and only the origin marker and digest in the brief. Check syntax in wiki-check and verify private bytes at intake and before admission using the configured root. Missing private custody holds admission. Do not infer external status from arbitrary prose or require a records root for plain maintainer briefs.

### Bound provider input before mutation

Use the existing provider adapter for public repository metadata only. Filter PRs before fetching details unless explicitly selected. For PRs compare immutable base and head SHAs, validate endpoints and merge base, and hash the ordered effective change manifest including status, previous and current names, blob identities and change counts. Exclude patch text. Do not substitute a commit-list hash. Require agreement with the pinned PR changed-file count and complete pages. Exactly 300 needs independent completeness proof because the compare response can stop there. Leave the separate conservative overlap guard unchanged.

Accept explicit comment IDs qualified by kind and verify ownership against the selected issue or PR. Hash selected bodies and parse Markdown links and images locally into inert type and target digest metadata. Never dereference targets or retain signed URLs. Fetch all approval inputs independently of selection. Bound provider reads, page traversal and local input before parsing. Reject missing pages, repeated cursors, truncation and payloads above 262144 canonical bytes. Recheck source identity and selected content immediately before online writes. On drift preserve prior pins and hold for fresh inspection. PR and manual records remain review material only.

### Distribution and verification

Keep flag routing in wiki.mjs and classification in wiki-issue-intake.mjs. Share canonicalization, manual checks and storage in the sole new wiki-contribution-intake.mjs module. Register it once in wiki-runtime.mjs, which defines both scriptNames and runtimeNames. scaffold-paths.mjs re-exports these inventories and scaffold.mjs imports them. Retain historical inventories and upgrade checks. Synchronize help, skill, npm CLI, bundle, starter, contracts and operator docs. Keep delivery-wiki unchanged at 35,995 bytes. Verify the wiki inventory grows from 39 to at most 40 files and measure each script, especially wiki.mjs at 44,071 baseline bytes.

Extend tests/wiki-issue-intake.mjs through its existing tests/delivery-operations-briefs.test.mjs import. Use synthetic provider responses, isolated private roots and fixed clocks. Assert request lists and zero attachment or fork calls, refusal before writes, byte-stable replay and shared retention. Exercise existing packaging and documentation suites without adding a shard entry.

## Risks / Rollback

A digest proves identity only. Missing external evidence cannot establish approval. Preserve existing issue-only briefs and maintainer defaults without bulk migration. On rollback stop new capture, retain private records and hold marked briefs until a compatible verifier is available.
