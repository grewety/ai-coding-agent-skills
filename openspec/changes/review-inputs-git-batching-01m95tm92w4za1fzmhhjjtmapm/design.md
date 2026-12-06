---
metadata_version: 1
artifact: design
change: review-inputs-git-batching-01m95tm92w4za1fzmhhjjtmapm
---

# Design

## Context

The measured parent is `ef45fb3`. The process already has a bounded Git byte cache, a simple-store fast path disabled on Windows, and Linux-only `prefetchReviewBlobs`. The latter runs after the ADR read and misses policy, some relocation inputs and historical checkbox-child inputs. The existing generic cache can store a diff only via `reviewDiff`'s live attribute guard. The trace counts describe call-site groups on Windows and serve as a historical baseline for the same fixture.

## Goals and non-goals

Reduce the six groups' combined launch count by more than 60% while producing byte-for-byte identical exports and retaining all review authority, lineage, safety and custody checks. Preserve command interfaces and support for existing receipt replay. Keep changes in the reviewer package, its version companions and focused tests.

## Decisions

### Git call-site inventory

| Group | Windows launches | Implementation boundary |
| --- | ---: | --- |
| `blob` | 982 | Replace per-path size and body reads with a portable batch reader. Stage the frozen plan before ADR inventory validation, then batch changed base/target images and impacted paths after the diff inventory. Discovery of archive predecessors, relocated plan paths and PR-fix reviewed-parent tasks can use additional bounded batches. Deduplicate literal OIDs within the verified store while applying regular-file mode, size and scan checks at every path use. |
| `verifiedGitRoot` | 388 | Reuse the same verification implementation for policy and candidate paths. Consolidate top-level, Git/common/object paths, object format, graft and alternate locators into one strictly parsed Git topology read when the filesystem fast path cannot prove them. Keep `safePath`, replace-ref and graft/alternate checks freshly evaluated. Port the conservative filesystem fast path to Windows only with proven canonical paths, object-store and linked-worktree witnesses and equivalent file/config/ref checks. |
| `reviewPolicy` | 372 | Share exact plan commit verification, literal parent lookup and integrated-parent tree with the candidate snapshot. Use the same batch verifier for the selected root contract under its separate 4 MiB limit. Preserve AGENTS.md precedence, all marker parsing, integrated binding and ancestry checks, and the fresh approach `HEAD`/draft-predecessor read. |
| `buildExport` | 175 | Share the snapshot with policy, candidate plan reconstruction, archive predecessor, local-fix and targeted-fix reads. Deduplicate exact base/target/plan commit proofs, literal parent queries and successful exact ancestry checks on a proven complete topology. Keep existing diff hash, plan digest, checkbox-only, attachment, gate and packet checks. Standalone candidate preparation uses the same bounded reader. |
| `tree` | 167 | Reuse parsed `ls-tree -r -z --full-tree` inventories keyed by exact verified commit or tree OID. Project AGENTS.md and CLAUDE.md by literal name from an already validated complete inventory. Keep filtered inventory requests keyed by exact pathspec and options when a full inventory is unavailable, preserving the original policy read bound and pathspec semantics. Preserve existing duplicate, encoding, mode, path and symlink checks. Return copies or read-only views. |
| `reviewDiff` | 70 | Keep Git's raw and patch operations, rename detection, filtering, algorithms and byte output. Permit reuse only for exact commits, tree identities, arguments and an attribute-free proof re-established live before reuse and around capture. Keep live index, local/worktree/tree attribute and configuration checks. For unproved inputs, including unsupported index layouts and platforms without an equivalent proof, run the original Git diff. |

`planFiles`, `createCandidatePlanExporter`, `relocatedPlan` and `createFixInputValidators` need the same reader for their dynamically discovered inputs. Pass the snapshot-bound operations through the existing helper injection boundary and preserve exported entry points for standalone callers. `reviewRepositoryRoots`, worktree status and registration reads, approver input readback, ACL and sealed file verification remain live.

### Batch framing

Use the Wave 6A `readPlanningBatch` two-pass pattern and replace the duplicate Linux-only reader. Both commands use the existing trusted executable selection, equivalent hardened argv/environment, direct stdin, timeout and bounded stdout/stderr. Probe exact object format and accept only full lowercase hexadecimal OIDs of that format. Build an ordered unique LF-terminated input of literal OIDs from verified tree entries. Handle a singleton with the same verifier. Partition batches at 512 OIDs and 8 MiB of payload, keeping the existing independent 128 KiB normal file, 4 MiB policy and aggregate export bounds. Size metadata is validated before requesting bodies, with any chunking accounted for independently of the final packet/export limits.

Require exactly one ASCII `<oid> blob <size>\n` metadata record for each request in order, with safe canonical nonnegative decimal sizes and no bytes after the final record. Cap metadata and body framing overhead at 128 bytes per OID. In body output, require the same header byte-for-byte, exactly the declared number of opaque bytes and one LF delimiter per record. Verify each body against its Git OID by hashing `blob <size>\0` plus the raw body with the verified SHA-1 or SHA-256 format. Require complete consumption of stdout before admitting any result from a batch. Reject missing or non-blob objects, reordered or duplicate records, mismatches, malformed framing, overflow, oversized reads, child failures and topology changes. Discard failed batch results and propagate the failure before exposure without retrying via individual object commands.

### Snapshot identity and lifetime

An invocation starts at the outermost local prepare or verification operation with a fresh bounded snapshot explicitly passed to nested export and receipt replay. A standalone exported reader creates its own snapshot when needed. No state persists across independent operations or is recorded in receipts. Key by the canonical checkout, Git directory and resolved object-store path and physical identity, hash format, exact commit/tree OID and operation parameters. Verified blob bytes may be shared across allowed reads of the same OID inside that store, with tree membership and per-use validation retained. Copy mutable buffers at cache boundaries. Bound retained entries to 4,096 and bytes to 32 MiB, accounting for parsed inventories as well as payloads. Eviction causes an equally guarded read. Drop the snapshot when the operation settles, including on failure.

Re-establish physical identity and configuration/topology witnesses before reuse and around batch reads. Use fresh path/link checks and live replace-ref, graft, alternate and shallow checks at the corresponding existing verification boundaries and between batch passes. Retain the scrubbed no-replace and no-lazy-fetch environment and Windows executable discovery/exclusion checks. Ancestry and parent results are reusable only with a positively verified complete topology without rewriting. Keep live Git verification for unusual layouts, config, shallow history or ambiguous witnesses wherever the equivalent safe reuse proof is unavailable. A failed or contradictory proof after starting a batch fails the affected read. Never memoize mutable observations or treat an earlier clean witness as current proof.

### Package budget

The reviewer package has 50 tracked files and `review-inputs.mjs` has 54,950 bytes. Put the guarded batch framing and bounded snapshot mechanics in existing `scripts/worker-handoff.mjs` (21,521 bytes). That module already owns bounded handoff reads, is already imported by `review-inputs.mjs` and has no import back to it. Inject the guarded Git runner and topology checker, with no new import edge to a review module. `planning-inventory.mjs` is a byte-identical delivery companion and `review-direct-worktree.mjs` already imports the input reader.

Remove the Linux-only prefetch and move applicable generic snapshot bookkeeping out of `review-inputs.mjs` before wiring calls. Budget at most 10,000 additional bytes in `worker-handoff.mjs` and target at most 54,000 bytes for the rewritten input reader. Enforce the hard 55,000-byte limit on every script and the 50-file package ceiling on the final candidate and built ZIP. Keep runtime companion inventory and existing pins replayable.

### Evidence and acceptance

- Compare exact export bytes, diff, plan digest, packet and manifest bytes, postimage hashes and offline receipt outcomes in isolated deterministic fixtures. Exercise normal, standalone, archive, ADR, incremental retry, local-fix and targeted checkbox-child paths where supported.
- In `review-git-safety.test.mjs`, inject malformed batch metadata and bodies, including truncation, non-blob, incorrect type/size/order/OID, high-bit header bytes, excess output and valid framing with corrupted bytes. Exercise existing limit boundaries and live checks after changes to replace refs, grafts, alternates, attributes, index and store identity. Cover linked worktrees and both object formats when supported. In `review-incremental.test.mjs`, check retry and fix inputs with exact receipt readback. In `review-direct.test.mjs`, check sealed export equivalence, large postimages, mode/path refusal and offline replay. Run existing forged-gate and lineage controls unchanged.
- Re-run the exact `Task-Guided PR-fix receipt and forged-gate controls preserve ordered gates and verified evidence` fixture in `tests/item55-pr-fix-lineage.test.mjs`, plus `Direct-CLI preparation and offline replay seal large postimages within file and diff bounds` and `local fix verifies parent findings, exact child and offline replay`. Compare the Phase 2 parent source and exact candidate in isolated checkouts on the same host, Node/Git versions, fixture selection, runner options and warmed or fresh process conditions. If the Phase 2 parent differs from `ef45fb3`, report both identities and rerun the baseline on the actual parent.
- Trace at the production child-process boundary using temporary instrumentation outside committed source. Count actual launches attributed to all six groups including the extracted helper, batch commands, additional topology probes and live attribute probes. Count each child once and report fixture setup and delivery-only calls separately. Run timing without trace overhead, with one warmup and at least three measured repetitions per revision, and record individual times and medians for the fixture and Direct-CLI export/replay. Record reduction as `1 - candidate / baseline`. For the historical 2,154 subtotal the target requires at most 861 launches. Report residual commands and their live-check reasons. Collect comparable Windows and macOS results and disclose any missing host evidence. A missed performance target requires Supervisor disposition, with no weakening of safeguards.
- Run strict planning and metadata validation, the focused regression inventory, full `npm test`, `npm run build` and the trusted local Hermes release scan with `verdict: safe` and `addedFindings: 0`. Preserve historical fixture bytes and record validation against the exact candidate before requesting review.

## Risks

Linked worktrees, SHA-256, unusual Git configuration and Windows path aliases can prevent a reusable topology proof. Measure residual launches and retain the guarded Git path for those configurations. Attribute handling can affect rename and patch bytes, so keep Git as the source of diff output. Chunking and cache admission must leave all existing whole-file, packet and export limits independently enforced.
