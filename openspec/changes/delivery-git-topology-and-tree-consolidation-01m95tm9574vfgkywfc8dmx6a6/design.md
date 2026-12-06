---
metadata_version: 1
artifact: design
change: delivery-git-topology-and-tree-consolidation-01m95tm9574vfgkywfc8dmx6a6
---

# Design

## Context

At `27981b2ab569a5cbcaff32a1a13ff4e551d9ce55`, delivery already batches planning blobs and combines certain root and commit queries. Its optional POSIX object-read cache is process-global and keys results by object-store device/inode and argument vector. Windows bypasses that fast path. Wave 7B scopes reviewer reads with `withReviewGitSnapshot`, validates complete batch objects, and checks configuration bytes and object-store identity. Delivery will use the same lifetime and validation principles within its own package, while preserving delivery-specific acceptance and fallback semantics.

## Goals and scope

Reduce delivery-owned Git launches by more than half in the matched receipt fixture. Keep exact caller-visible digests, ordering, error and custody behavior, including legacy evidence replay. Keep the fixture inventory, real-process smoke pairs, private runner isolation and CI topology intact. Changes to reviewer code, shard scheduling and the CI workflow are outside scope.

## Baseline measurement

The Windows probe uses Node 26.13.0 and Git 2.55.0.windows.5 against the exact revision above. A temporary CommonJS preload wraps the Node child-process APIs and synchronizes their ESM exports before the test worker imports them. It records Git command shapes and delivery stack sites in per-process logs. Run the exact test-name filter `Task-Guided PR-fix receipt and forged-gate controls` on `tests/item55-pr-fix-lineage.test.mjs` with a private Windows temp root. The directly observed test worker is the comparable population for the historic Wave 6A total of 4,465. Child Node processes can replace their environment, so confirm propagation separately and account for unobserved descendants as their own population.

The fixture passed in 200,250.4443 ms (200,467.6635 ms total runner time) with **4,465 delivery Git launches** in one observed test-worker PID. The first attempt under the default temp root stopped at the Windows ACL check. The completed run used a new temp root limited to the owning user, SYSTEM and Administrators. Its instrumented time is a diagnostic and is excluded from uninstrumented timing comparisons.

| Git command shape | First delivery caller beyond the shared Git wrappers | Launches |
| --- | --- | ---: |
| `ls-tree -z --full-tree --` | `change-guard.mjs:47` `entries` | 944 |
| `rev-parse --show-object-format --verify` | `git-environment.mjs:271` `verifyCommit` | 661 |
| `merge-base --is-ancestor` | `change-guard.mjs:41` `ancestor` (343), `change-workspace.mjs:12` `git` (1) | 344 |
| `for-each-ref --format=%(refname)` | `change-guard.mjs:33` `topology` (333), `change-workspace.mjs:12` `git` (8) | 341 |
| `rev-parse --show-toplevel --git-path` | `git-environment.mjs:286` `repositoryPaths` | 333 |
| `cat-file --batch` | `git-environment.mjs:328` `read` | 236 |
| `cat-file --batch-check` | `git-environment.mjs:328` `read` | 236 |
| `rev-parse --path-format=absolute --show-toplevel --git-path --show-object-format` | `git-environment.mjs:302` `readPlanningBatch` | 236 |
| `diff-tree --no-commit-id --no-renames --name-only -r -z` | `change-guard.mjs:204` `changedFiles` | 200 |
| `rev-list --parents -n` | `change-guard.mjs:628` `commitParents` (192), `change-guard.mjs:405` `fresh` (4) | 196 |
| `rev-parse` | `change-guard.mjs:275` `candidate` (60), `change-guard.mjs:134` `checkoutObservation` (38), `change-guard.mjs:140` `checkoutObservation` (38), `change-guard.mjs:434` `exactTree` (20), `change-workspace.mjs:12` `git` (7), `change-guard.mjs:646` `draftPolicyContext` (1) | 164 |
| `cat-file` | `delivery-preflight.mjs:494` `planningBlob` (108), `change-guard.mjs:577` `receipt` (4), `change-guard.mjs:426` `verifyArchive` (2) | 114 |
| `ls-tree -r -z --full-tree` | `change-guard.mjs:49` `entries` | 113 |
| `cat-file -s` | `delivery-preflight.mjs:489` `blobSize` | 108 |
| `ls-tree -r -t -z --full-tree --` | `change-guard.mjs:47` `entries` | 42 |
| `rev-parse --symbolic-full-name` | `change-guard.mjs:135` `checkoutObservation` (38), `change-guard.mjs:165` `clean` (2) | 40 |
| `ls-files -v -z` | `change-guard.mjs:138` `checkoutObservation` | 38 |
| `status --porcelain=v1 -z --no-renames --untracked-files=all --ignored=matching --ignore-submodules=none` | `change-guard.mjs:115` `ignoredOutputs` | 38 |
| `diff --no-color --no-ext-diff --no-textconv --no-renames --no-relative --diff-algorithm=myers --no-indent-heuristic --full-index --src-prefix=a/ --dst-prefix=b/ --unified=3 --` | `pr-fix-lineage.mjs:554` | 15 |
| `rev-list --reverse --max-count=17` | `pr-fix-lineage.mjs:536` `prFixRange` | 15 |
| `rev-parse --path-format=absolute --git-common-dir` | `change-workspace.mjs:12` `git` | 8 |
| `rev-parse --path-format=absolute --git-path` | `change-workspace.mjs:12` `git` | 8 |
| `rev-parse --verify` | `change-workspace.mjs:12` `git` | 8 |
| `status --porcelain=v1 --untracked-files=all --ignore-submodules=none` | `change-workspace.mjs:12` `git` | 7 |
| `rev-parse --path-format=absolute --show-toplevel --git-common-dir --symbolic-full-name` | `change-workspace.mjs:12` `git` | 6 |
| `rev-list` | `change-guard.mjs:396` `fresh` | 4 |
| `check-ref-format --branch` | `change-workspace.mjs:12` `git` | 2 |
| `rev-parse --show-toplevel` | `change-workspace.mjs:12` `git` | 2 |
| `diff --cached --name-only -z --no-renames --` | `change-guard.mjs:652` `draftPolicyContext` | 1 |
| `diff --name-only -z --no-renames --ignore-submodules=none --` | `change-guard.mjs:650` `draftPolicyContext` | 1 |
| `ls-files --others --exclude-standard -z` | `change-guard.mjs:651` `draftPolicyContext` | 1 |
| `status --porcelain=v1 -z --no-renames --untracked-files=all --ignored=matching --ignore-submodules=none --` | `change-guard.mjs:115` `ignoredOutputs` | 1 |
| `symbolic-ref --short` | `change-workspace.mjs:12` `git` | 1 |
| `worktree --porcelain -z` | `change-workspace.mjs:12` `git` | 1 |
| **Total** | | **4,465** |

The three tree forms account for 1,099 launches. The receipt and policy paths repeatedly enter `repository`, `integratedPolicyContext`, `verifyCommit` and planning inventory. The 236 planning batches each launch a separate store query in addition to the size and body commands. For the measured baseline the maximum passing candidate count is **2,232**, requiring at least 2,233 removals. Tree reuse alone cannot reach that threshold. Prioritize fresh native topology observations for qualified stores, reusing a checked topology observation inside its own checkpoint, and exact commit and planning-query sharing. Then measure what remains in the history and diff families. These counts locate the work and do not establish how many reads repeat safely within one invocation.

## Decisions

### Bind one immutable snapshot to the verification invocation

- Own snapshot lifetime and shared Git helpers in `git-environment.mjs`. Establish a fresh context at public verification and CLI entry points. Nested helpers reuse the owning context through sync and async paths, with cleanup in `finally` and no cross-call, detached-task or process-global reuse. Inventory imports of the current immutable cache and migrate delivery consumers together, including PR-fix range and planning helpers.
- Key immutable output by canonical repository/worktree and common-directory identity, canonical physical object store with device and inode, object format, SHA-256 of common config bytes, and exact operation and literal full object IDs. For tree selectors include query semantics. Bound cache memory and key count, preserve each caller's output cap on hits, copy mutable return values, and retain the established planning file and byte limits.
- Keep status, index/flags, HEAD and symbolic refs, worktree registration, sealed inputs, ACLs and attribute checks live. Cache neither mutable topology observations nor failed or ambiguous Git commands. Re-establish live trust before consuming shared results at verification boundaries and recheck after batches and before evidence publication or acceptance. Discard state on mutation, topology change, error or exit. A changed binding across a protected interval rejects the verification.

### Consolidate fresh topology observations

- In `change-guard` and `change-workspace`, share native root/object layout validation. A qualified simple layout can inspect the repository marker, reciprocal linked-worktree marker where present, canonical root, resolved Git/common directories, replace refs including packed refs, grafts, alternates and shallow state directly at each boundary. Qualify the exact Git executable and environment contract on each native OS before substituting filesystem observations. Keep existing override refusal and canonical-path/kind checks. Unsupported ref backends, unproved layouts or ambiguous paths use Git.
- For simple config parsing, accept boolean `core.precomposeunicode`, `core.ignorecase` and `core.symlinks` alongside the existing `repositoryformatversion`, `filemode`, `bare`, `logallrefupdates` and `hookspath` rules. Unknown config, external includes or worktree-specific config take the conservative path. Hash exact bytes of common `.git/config` on **both** paths using a bounded stable read and compare the hash at each protected boundary, including the fallback used for a linked object store. Fresh rereads resolve changed config, marker and store identity before reliance on prior verification.
- Use one strictly framed Git query for compatible root, Git dir, common dir, objects, grafts, alternates and format selectors where supported. Preserve individual Git queries when output cannot be safely separated. The fallback reads replace refs and graft state fresh and uses uncached Git object queries. A valid symlinked object store remains usable through this path, with its resolved physical identity verified. Preserve entry-point-specific graft behavior, including the existing guard/workspace distinction for an empty graft file. Existing rejection of actual replace refs and unsupported grafts applies even with replacement processing disabled.

### Consolidate committed queries

- Route `entries`, planning inventory and mechanical companion reads through bounded shared tree/commit reads. Reuse an already acquired complete tree only when a literal selection has exactly equivalent ordering, recursive or shallow behavior, directory entries and prefix semantics. Batch compatible bounded selectors or share identical narrow reads for the normal planning path. Retain the narrow Git query for ambiguous pathspecs, different traversal semantics, unusual layouts or when a broader tree cannot fit the caller's cap. Preserve mode/type, strict NUL framing, output decoding, path validation and duplicate rejection.
- Reuse exact commit/type/tree resolution and parent vectors per verified graph. Batch known literal commit objects with the bounded Git object protocol where raw parent order is equivalent to Git's visible history. Prefer one bounded Git walk for overlapping range/ancestry queries if it proves the same result and covers every requested endpoint. Preserve merge semantics, parent order and bounded-range limits. If graph completeness or equivalence is unproved, keep `merge-base --is-ancestor` and `rev-list` authoritative. Preserve failures and negative ancestry behavior.
- Reuse the exact `diff-tree` path-set query for the same ordered pair and options. Fold reads into an existing verified tree comparison only when file modes, rename-disabled path-set semantics and restrictions on attributes and index observations are equivalent. Keep live index/attribute checks for any path that needs them, including PR-fix patch and replay logic. Do not substitute path-set equivalence for patch-ID or byte equality.
- Reuse established planning batch type, size, order, framing and Git object hash checks across eligible committed reads. Revalidate physical identity and configuration before and after the batch. Refuse missing, corrupt, truncated or contradictory evidence and preserve existing case-sensitive, executable-mode and SHA-1/SHA-256 behavior. Fallback is for unsupported eligibility, never a recovery from failed evidence validation.

### Keep package size within existing limits

| File | Baseline bytes | Ceiling | Available bytes |
| --- | ---: | ---: | ---: |
| `git-environment.mjs` | 23,068 | 55,000 | 31,932 |
| `change-guard.mjs` | 48,301 | 50,000 | 1,699 |
| `delivery-preflight.mjs` | 47,231 | 55,000 | 7,769 |
| `change-workspace.mjs` | 16,753 | 55,000 | 38,247 |

Keep all 49 existing package slots and add zero package files. Move shared implementation into `git-environment.mjs` and replace duplicated guard/workspace code with small call-site changes. Count bytes on disk and verify generated canonical package inventories. Advance both delivery and `openspec-development` from 1.23.4 to 1.23.5. Update exact pins in `README.md`, `docs/claude-installation.md`, `docs/openspec-installation.md`, `docs/openspec-workflow.md`, `docs/worker-runtime.md`, `tests/claude-packaging.test.mjs` and `tests/well-known-skills.test.mjs`. Verify the declared companion scope, including the root contract and operator runbook, and edit those where their current contracts require it.

## Risks and verification

- Prove repeat hits and exact byte parity, bounded tree semantics, regular and linked worktrees, valid symlinked object-store fallback, SHA-1 and SHA-256, native macOS boolean config, and mutations of common config on both paths. Add focused regression cases for replace refs including packed refs, grafts, alternates, shallow state, object store replacement and malformed batch evidence where existing controls do not cover the new path. Retain forged-gate, replay, clean/exact-head, mode, path traversal and Windows ACL controls.
- Record the implementation parent and exact candidate, host runner class/image, Node/Git/OpenSpec versions, fixture inventory, skip reasons, concurrency, and isolation. Use identical instrumentation and filters for each baseline/candidate pair. Retain command/source-site counts and classify delivery, review, fixture and CLI descendant populations separately. Require `2 × candidate < baseline` for the targeted delivery test-worker population. Measure descendants separately and check that work did not migrate out of the measured population.
- Time the fixture and full `npm test` with instrumentation disabled for timing runs. Use at least three alternating comparable runs per host and report their medians and ranges. Track Windows 16m18s and macOS 12m51s as historical context and sub-10 minutes as the optimization target, with the matched implementation-parent run as the comparison. Withhold speedup credit when matched timings do not demonstrate improvement. Run the complete build and separate serial control, strict validation, metadata and reference checks, and independent exact-candidate review.
- Collect aggregate V8 numerator and denominator for line, branch and function coverage on each of Windows, macOS and Linux, using the same runner, Node, filters and module scope on the two revisions. Compare ratios using integer cross-products. Require candidate parity or improvement for every metric on each host. Record missing hosts and send them to the Supervisor for disposition. Missing evidence cannot receive parity or performance credit. Run only checks covered by current authority. Stop on material scope or method drift, a loss of custody or equivalence, or a target that cannot be met without weakening a check.
