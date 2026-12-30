---
metadata_version: 1
artifact: design
change: wave-train-runner-p1-derivation-observability-01mb2z79gvqmy1dnsnk18radhj
---
# Design

## Context

The synchronous status export reads the grant and prior settlements, while the CLI currently requires JSON and accepts no positional arguments. The stage engine can claim, move briefs and integrate. Inspection must bypass that engine, host loading and any record recovery path. The PR watcher inspects a known number. Its snapshot alone cannot prove absence across all states or establish a merge commit.

## Goals / Non-Goals

Explain one reproducible decision per frozen member on Windows, Linux, WSL2 native ext4 and macOS. Keep the two checkpoint writers independently testable and unreachable from inspection. Do not initialize slots, change leases, schedule ticks, spawn Drivers, signal owners, edit briefs, publish branches, merge or replace legacy state.json and event receipts.

## Decisions

### Checkpoint boundary

Use runner-custody.mjs for strict versioned codecs, private storage and observation adapters. Reject unknown versions, duplicate keys, unsafe IDs, oversized or partial reads, invalid timestamps, mismatched identities and inconsistent optional groups. Encode UTF-8 with two-space indentation and final newline.

| Relative path | Version 1 contents |
| --- | --- |
| `<change_id>/runner-slot.json` | schema_version, change_id, wave_id, host_id, boot_id, pid, start_token, launch_id, state, stage, head, launched_at, deadline_at, last_tick_at, attempts, spend, planCommit, planDigest, gates, review |
| `waves/<wave_id>.json` | schema_version, wave_id, grant_id, wave_ordinal, unique ordered members by change ID, started_at, closeout pointers keyed by checklist item |

Use full Git IDs and UTC times. Allow a null owner group before launch and an explicit pending launch with intent ID before PID capture. Never infer exit from missing fields. Plan commit and digest are paired or both null before freeze. Counters start at zero, accumulate across attempts in the grant's units and cannot decrease or overflow. Bind runner receipts to change, plan pair, candidate SHA and required check or review identity with verdict and evidence digest. Explicitly distinguish awaiting work from a lost receipt. Freeze wave identity and membership on creation. Repeating an identical closeout pointer is a no-op, conflicting replacement holds. Never follow arbitrary pointer paths. Cross-file mismatches hold after an interrupted write. Ignore Driver claims entirely in derivation, even a plausible signed-off handover.

Use record-io.mjs read and privacy primitives where they guarantee no writes. Validate path components and mount identity before access, rejecting traversal, symlinks, junctions, reparse points, hard-linked leaves and WSL2 DrvFs including /mnt/c and aliases. Verify private owner and exact POSIX 0700/0600 or owner-private NTFS ACLs, including temporary files. Recheck opened identity and parents against swaps. Under exclusive runner custody, create an exclusive sibling temp, fully write, fsync, close, revalidate and atomically rename. Retry Windows EPERM/EBUSY only, at most three retries with bounded backoff and renewed identity checks. Never unlink the destination. Clean up only the verified owned temp. Sync the directory where supported, reporting uncertain durability after replacement as a hold.

### Observation sources

Hold on missing, unreadable or contradictory evidence from any required source. Require each observation when its decision applies.

| Source | Decision evidence |
| --- | --- |
| Wiki brief | Verify `change_id`, `lane`, `stage` and `scope_paths` for admission. Check every dirty path against that scope. |
| Runner checkpoints and OS | Verify frozen membership, grant, owner identity, liveness, limits and exact candidate receipts. |
| Git worktree | Verify stable HEAD, operation markers and tracked and untracked changes. |
| OpenSpec `tasks.md` at exact candidate HEAD | Under a verified approved frozen plan, all required tasks checked means implemented. Any unchecked required task, including partial completion, selects phase2-apply after guards and confirmed PR absence. |
| GitHub PR snapshots | Verify identity, lifecycle, merge state, checks, reviews and threads across all pages. |
| Read-only Refinery lock | Use the `wave-train.mjs` record contract before update-branch or merge-ready. Require a clear lock. Hold on a held, unreadable or mismatched claim, except for a verified legitimate repository claim by another slot, which yields wait without dispatch. |

### Ordered decision table

runner-derivation.mjs accepts immutable observations and an injected clock. Normalize complete evidence first, reject contradictions, then select the first matching row. Return state, reason, evidence and suggested action only. No effect callbacks. A hold has no dispatch action.

| Observed prerequisite | Result |
| --- | --- |
| Invalid custody, missing required data, identity or host mismatch, inconsistent snapshots, API error or ambiguous PR selection | hold |
| Matching live host, boot, PID and opaque OS start token | running, observe even if overdue |
| Unresolved launching intent, PID reuse without exit proof, unknown liveness or unproven prior exit | hold |
| Attempt or spend limit reached, paused or invalid grant | hold |
| Rebase, merge, cherry-pick or index.lock in the linked Git directory | hold |
| Dirty after verified exit with all tracked and untracked changes provably within scope | inspect-and-recover |
| Other dirty, ambiguous or out-of-scope work | hold |
| Matching merged PR with verified merge commit | closeout, including squash merges |
| Merged without proof, closed unmerged, draft, CONFLICTING or DIRTY | hold |
| Open with failed checks or REQUEST_CHANGES | review-fix |
| Open BEHIND after the Refinery lock check clears | update-branch |
| Open pending or RUNNING checks | wait |
| Open CLEAN with a clear Refinery lock, all required checks passing, reviews satisfied and zero unresolved threads | merge-ready |
| Other PR evidence, including unexplained BLOCKED, unresolved threads alone or unknown mergeability | hold |
| Confirmed absent PR, implemented and gates pass with exact approval | push-and-pr |
| Same implementation and passing gates with actionable review findings | review-fix |
| Same implementation and passing gates explicitly awaiting review | dispatch-review |
| Implemented candidate explicitly awaiting gates | run-gates |
| Verified approved frozen plan awaiting implementation | phase2-apply |
| Valid newly admitted pristine slot with zero attempts and no plan or work history | phase1-propose |
| Anything else | hold |

Apply the lock decision immediately when BEHIND or an otherwise merge-ready PR matches. A non-clear result ends evaluation. BLOCKED alone does not override a classified cause.

For every no-PR row require successful exhaustive all-state pagination for the pinned repository, source identity, branch and base. A branch match at another SHA holds. Check head stability before and after collection. Require matching PR head, complete checks and thread pagination where applicable, and independently verified merged state plus merge commit instead of ancestry. Only use runner evidence at the current SHA with matching frozen plan and independently checked approval where required. Stale, failed or missing required receipts never imply fresh work. Conflicting verdicts hold. A failure on one check outranks pending on another. An overdue deadline never proves death.

### Command compatibility

Route only the three inspection forms before the legacy JSON parser. Retain --records-root, reject duplicate, mixed and unknown selectors. Keep the exported status contract and legacy JSON fields. A verified legacy-only root retains its idle or active summary without inventing slots. For enrolled waves enumerate frozen members, surface missing records as holds and never infer an empty wave from unreadable data. Reject unknown or escaping explain-slot IDs. Render one redacted model in text and JSON with per-member SHA, PID, age from launched_at, deadline_at, last_tick_at, state, action and decisive evidence such as check verdicts, receipt SHA and thread counts. Use explicit unknowns without exposing tokens or raw errors.

Run bounded read-only probes with Git optional locks, lazy fetching, prompts and filesystem monitors disabled. Use query-only GitHub requests. Doctor checks scheduler PATH resolution, gh auth, noninteractive SSH agent or keychain availability, mount and private custody without login, credential disclosure, host-key writes or repair. Fail readiness on timeout or uncertainty. Do not load project scripts or print environment contents.

## Risks / Trade-offs

- Use isolated injected process, clock, mount, ACL, Git and GitHub fixtures for every row and precedence pair, including PID reuse, forged handovers, pagination failure, HEAD drift, duplicate members, torn records, path swaps, sync failures and retry exhaustion. Compare human and JSON results, deny mutating calls and compare before/after trees on success and failure. Run existing legacy suites. Simulations do not establish native host qualification.
- Before freeze remeasure 46 package files plus two helpers, runner 42,431 bytes against 45,500, spec 32,097 plus delta against 38,250 and instruction chain 24,574 against 24,576. Neither AGENTS.md currently has a matching pin. Leave both unchanged unless an existing pin needs replacement.
- Assert `BLOCKED+failed` and `BLOCKED+REQUEST_CHANGES` yield review-fix, `BLOCKED+pending` yields wait and `BLOCKED` alone yields hold. Cover DIRTY with failures, BEHIND with pending checks and CLEAN with unresolved threads.
- Exercise mismatched brief identity, lane or stage, scope escapes, complete, partial and unchecked candidate tasks, and a working copy that disagrees with HEAD. Test both lock decisions with clear, held, unreadable, mismatched and legitimate other-slot claims. Omit and contradict each required observation independently to verify hold.
- Supervisor SKILL.md measures 18,583 bytes and 240 lines against a 20,400-byte warning, 24,000-byte maximum and 500-line maximum. Add only concise inspection entry points and links. Do not relocate existing safeguards.
