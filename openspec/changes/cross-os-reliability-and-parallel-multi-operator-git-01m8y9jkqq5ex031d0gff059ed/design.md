---
metadata_version: 1
artifact: design
change: cross-os-reliability-and-parallel-multi-operator-git-01m8y9jkqq5ex031d0gff059ed
---

# Design

## Context

`ci.yml` verifies one Linux runner. The shard runner's private homes and neutral Git configuration are Linux-specific. Windows portability problems also appear in directory fsync, rename calls, and string comparisons between native filesystem and Git paths. Wiki reconciliation currently compares repository-wide open issue and PR sets and assumes every active brief has a local worktree. The existing overlap checker already compares canonical package and capability scope and recognizes declared mechanical companions.

## Goals / Non-Goals

Keep local verification repeatable on all three supported operating systems. Preserve existing filesystem custody, fail-closed local checks, and offline defaults while making multi-operator selection and online evidence explicit. Leave runtime adapter replacements and legacy Windows shells to their own work. Keep live tests, publication, and companion repository mutations outside local implementation authority.

## Decisions

### CI and packaging

Use the existing verification job as a Linux, macOS and Windows matrix. Preserve Linux's weighted fast path and run portable serial verification on the other two hosts. Set checkout Git options for long paths and disable automatic CRLF conversion. Add `* text=auto eol=lf` and inspect the resulting diff for unrelated renormalization. Isolate Git config, scratch directories and home variables before any fixture runs. On Windows include the native home and temp selectors. Exercise hostile inherited Git settings in local fixtures.

Keep the two delivery-operations skills in their existing marketplace bundle. Update the affected skill, plugin and canonical delivery-wiki CLI versions and parity checks. Review the root, GitHub and delivery-operations contracts, the README, installation and operator documentation, and their existing guard tests against the resulting package inventory. Retain the Hermes 50-file package ceiling and the existing profile-copy and scanner boundaries. Build the packaged output on all three runners.

### Portable OpenSpec proposal freeze

The delivery CLI freeze assessment reaches native artifact closure in `operator-planning.mjs`, which uses host-relative paths to look up inventory keys from the change guard. Convert native separators at that lookup boundary after validating containment under the expected change root and preserving exact normalized path checks. Keep persisted inventory and validation keys in POSIX form. Do not normalize arbitrary untrusted strings into valid paths or weaken realpath, regular-file, hash, mode or complete-inventory checks. Exercise Windows paths deterministically in the existing guard and delivery runtime fixtures, including same-root artifact membership, normalized context/status comparison, stale hashes or modes, traversal, and out-of-root paths across drives or shares. Verify native Windows freeze through the normal delivery CLI using disposable fixture records and a local plan-only commit.

Version the OpenSpec delivery skill and its marketplace bundle alongside the delivery-operations package updates. Check all integrated mechanical companions for applicable version, inventory or workflow changes, including the operator runbook, worker runtime and installation guides, root contracts, README, and packaging assertions. Keep the delivery skill within 50 files.

### Windows filesystem operations and preflight

Keep file fsync and atomic hard-link claim publication, with directory fsync on Linux and macOS and an explicit Windows directory-fsync branch. If a durable step fails after publication, keep the exact claim for reconciliation. Reuse bounded Windows rename retry for Driver checkpoints and untracked wiki moves, rechecking path and collision preconditions as needed. Persistent errors surface without a success claim.

Resolve and verify filesystem objects and reciprocal Git pointers before comparing canonical paths. On Windows normalize drive-letter casing and separators after the no-follow checks. Preserve public diagnostics for permission failures separately from proven URL mismatches. Pin offline fixtures for drive case, Git separators, junction refusal and injected access failures.

Use effective Git config for identity, and inspect declared dependencies before warning about missing modules. Make lint an explicit doctor or wave-plan option. Reuse the canonical path and overlap helpers, check new-file parents, and warn on unsequenced skill and spec collisions. Keep reads confined to verified bound repositories. For wiki hygiene, require a leading boundary before existing home, users and mount path markers. Test real absolute paths and slash-separated strings together.

Explicit Hermes configuration takes precedence over discovery. On Windows prefer an existing native Hermes installation under LOCALAPPDATA, with the established home fallback. Add explicit `agy` and `grok` client selectors using their native directories with full-package preflight, backup and collision behavior. Document Grok's shared Claude discovery without copying into both destinations and point collisions to `--update`. Verify affected installation guidance and fixture routes together.

### Local selection and online observations

Support `reconcile --change-id <id>` or operator selection with `--owner <handle>`, falling back to `WIKI_OPERATOR` when no explicit selector is given. Treat conflicting explicit selectors as an input error. Owner data uses an optional public handle. Keep unowned briefs visible and usable by exact ID and keep the unscoped mode responsible for all local active briefs. A scope narrows which claims require local custody. It preserves dirty-primary, unsafe path, registered-worktree and selected head checks. Attribute matchable worktrees by exact change identity before reporting orphans. An explicit selector wins over the environment. An exact change ID must resolve to one active brief before its custody can be verified. Owner mode reports the effective owner and matched count, with an explicit no-matches result when the count is zero. Keep primary-checkout safety checks in both cases. Add fixtures for an unknown exact ID and an owner selected from the environment with zero matches. Unowned active briefs retain exact-ID selection. Local worktrees identifiable as outside the selected scope do not become orphan findings for that scope.

For `reconcile --online`, verify the declared issue and PR identities, expected active state, branch and any declared head. Find unlinked open PRs by matching the claimed head host, head repository and ref. Exclude the candidate’s own PR from overlap only by its verified repository and PR number. Add a same-ref fork fixture that still compares the independent PR’s changed paths and produces no spurious unlinked claim. Use host-qualified queries and consume complete paginated results or report queries as incomplete. Read active shared claims even where local checkout checks are scoped. Reuse the same verified repository identity and scope comparators for `overlap-check --online`, including a one-candidate remote preflight. Read the verified PR base ref, base SHA and head SHA. Collect every changed path from one immutable comparison of those commits, using `compare/{baseSha}...{headSha}` when the provider can return the complete file inventory, or a revision-pinned snapshot that binds every page to the same comparison. Recheck the PR identity and refs before returning a verdict. Discard stale comparisons and bound retries. Report incomplete evidence if the provider cannot prove a complete pinned inventory, including when its compare endpoint truncates the file list. Exercise a retarget that restores the original base before the final check while the head stays unchanged. The fixture must report the overlapping path from the pinned comparison or withhold a clean verdict. Include rename source and destination, and distinguish the candidate's own claim from an independent claim. Retain the offline two-brief comparison when online opt-in is absent.

### Git topology and closeout

Use a clean primary `main` and per-change linked worktrees under one Supervisor. Document sync before lane mutations, expected-head checks, optional per-change wiki branches for active work, and rebase resolution for declared `parallel_companions` in the adopter's `PROJECT.md` playbook. For disjoint files, retain both lane movements after rebase. For concurrent changes to the same brief, reconcile the verified issue, PR and Git state before retrying. Multiple runtimes and same-revision comparisons use separate clones, records roots, cache roots and scratch vaults.

## Risks / Trade-offs

- Windows can publish atomically without POSIX directory fsync. Record the platform-specific durability limit and exercise competing and interrupted claims.
- Incomplete online results can hide an overlap. Require complete evidence for a clean remote verdict while leaving local-only operations available.
- Broader installer discovery can encounter preexisting packages. Preserve explicit client selection, existing collision refusal and backup-on-update.
- CI emits native evidence after authorized publication. Keep the local freeze and later local completion separate from remote acceptance.

## Migration Plan

Accept existing briefs without an owner and preserve their identity and links. Apply the new selection explicitly as operators adopt it. Verify local fixtures and package parity before publication, then verify the matrix at the applicable protected revision. Roll back through the protected workflow if native verification or custody regresses.

After the updated distribution is verified, queue a separately authorized companion-wiki change for matching runtime scripts, the six Windows test failures, direct Node recap invocation in tests and hooks, LF policy, the three-runner wiki matrix, and disposition of the superseded parked brief. The companion playbook and its `PROJECT.md` can be synchronized under that repository's authority.
