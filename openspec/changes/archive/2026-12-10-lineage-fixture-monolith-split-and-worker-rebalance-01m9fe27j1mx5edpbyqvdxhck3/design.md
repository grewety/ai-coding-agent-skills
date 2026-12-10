---
metadata_version: 1
artifact: design
change: lineage-fixture-monolith-split-and-worker-rebalance-01m9fe27j1mx5edpbyqvdxhck3
---

## Fixture boundaries

Both suites go from seven to seven top-level scheduled fixtures. The shard gate checks
the registration count, exact duration keys and the greedy four-worker sums.
Every top-level case owns fresh fixture repositories and retained records.
The source audit matched all 75 baseline `assert` call sites across the three
fixture files after stripping indentation. The mapping below accounts for the
repeated control inputs that share a call site.

### Goal-First control mapping

| Baseline case | Candidate coverage |
| --- | --- |
| Prospective planning identity | Clean rebase planning case retains the custom frozen notes digest change in its own fixture. |
| Clean exact rebase | The planning case retains direct-edit readiness and the bound ancestor. The rejection case verifies the exact successor gate and its hash, the ancestor head and reviewer session before checking the amended patch with a passing gate, the incomplete outcome and the nonzero-waiver handoff. Both capture the successor gate independently. |
| Mechanical union rebase | Union file list, delta session, reused ancestor session refusal and multiple-session refusal remain together. |
| Sealed readiness | Readiness, ancestor and gate references, status and full exact-head review fallback remain together. |
| Stale readiness | The readiness case rejects a waived finding. The archive case rejects a substituted final gate, missing postimages, an incomplete range and a tampered review expectation hash before it replays the original lineage. |
| Sealed receipt | The archive case retains the finish checkpoint head-change proof, omitted lineage rejection, successful receipt and archive replay, and ancestry rejection. |
| Bounded remediation | Successful regression gate binding, token and unlimited fallback, pinned inventory, settlement, retained evidence, successor limits, readiness and replay refusal remain in the completion case. The new rejection case checks wrong argv, missing safeguard coverage and narrowed source scope against a fresh retained lineage and regression capture. |

### Task-Guided control mapping

| Baseline case | Candidate coverage |
| --- | --- |
| Proposal companion scope | The finish checkpoint case runs the original scoped acceptance and unrelated-edit refusal in its own separate fixture. |
| Ordered readiness | Readiness, ancestor and gate references, status, full exact-head fallback, gate authority and order refusals remain together. |
| Stale readiness | The five wrong evidence controls are replayed under the Task-Guided gate authority. |
| Ordered receipt | The checkpoint case pins head-change lineage. The archive case retains missing receipt evidence refusal, verified ordered gates, protected closure, wrong merge and verification SHAs, unrelated gate rows, ordinary receipt compatibility, archive proof, CLI replay and ancestry refusal. |
| Independently retained receipt evidence | The archive case rejects a gate from the wrong revision and a byte-identical gate outside retained records. The custody case retains unpinned gate authority, missing checkpoint or readback, open PR, wrong argv, copied gate identity mismatch, mismatched checkpoint and nonprivate records. |
| Forged receipt gate authority | The alternate passing gates, sealed forged reviews, forged receipt, held checkpoint mismatch, missing checkpoint and unsupported CLI authority override remain together. |
| Targeted finish | Lowercase progress, acceptance child scope, the exact newly checked packet, wrong and unknown task IDs, recasing, extra committed bytes and changed mode remain together. |

## Timing

Windows measurements used Node 26.13.0 and Git for Windows with `usr/bin`
prepended to `PATH`. Fixture durations come from standalone test reports,
including focused reruns of changed cases, rounded up to whole milliseconds.
The scheduler assigns the longest remaining case to the lightest of four
workers. Spread is the heaviest worker load divided by the lightest.

The baseline is `4043336a26eafc1ae64e3ca8140375a78b9c88c6`. Both revisions
ran each suite separately through `runTestFiles([file])` on the same host with
`AI_SKILLS_TEST_CONCURRENCY=4`. Wall time includes runner setup and teardown.

| Suite | Baseline worker estimates (ms) | Baseline spread | Candidate worker estimates (ms) | Candidate spread | Baseline wall (ms) | Candidate wall (ms) |
| --- | --- | ---: | --- | ---: | ---: | ---: |
| Goal-First | 82241, 85001, 129039, 119804 | 1.569 | 95298, 92810, 84839, 96287 | 1.135 | 142005 | 124372 |
| Task-Guided | 121171, 94136, 132682, 122576 | 1.409 | 110259, 103363, 110368, 113819 | 1.101 | 127384 | 125786 |

| Suite | Fixture | Duration (ms) |
| --- | --- | ---: |
| Goal-First | clean rebase retains independent review and binds frozen planning content | 26782 |
| Goal-First | clean rebase rejects changed patches, incomplete outcomes, and nonzero-waiver review | 50853 |
| Goal-First | clean rebase requires a fresh delta review for the mechanical union | 45434 |
| Goal-First | sealed Goal-First PR-fix lineage reaches finish readiness | 58057 |
| Goal-First | sealed Goal-First PR-fix lineage rejects stale evidence and replays the committed archive | 95298 |
| Goal-First | bounded PR remediation verifies regression and independent exact-head delta review | 70025 |
| Goal-First | bounded PR remediation rejects changed gate commands, safeguards, and source scope | 22785 |
| Task-Guided | Task-Guided finish retains checkpoint lineage and proposal companion scope | 39950 |
| Task-Guided | Task-Guided PR-fix readiness preserves ordered gates and verified evidence | 63413 |
| Task-Guided | Task-Guided PR-fix readiness rejects stale lineage evidence | 59781 |
| Task-Guided | Task-Guided PR-fix archive replays ordered gates and verified evidence | 110259 |
| Task-Guided | Task-Guided PR-fix receipt requires independently retained checkpoint and gate evidence | 56085 |
| Task-Guided | Task-Guided PR-fix lineage rejects forged gate authority at receipt replay | 50587 |
| Task-Guided | targeted Task-Guided finish accepts lowercase progress and binds only newly checked tasks to the packet | 57734 |

## Production coverage

Both revisions passed all 14 cases in a separate Node V8 coverage run with two
test-file processes. The coverage scope includes `skills/**/*.mjs`.

| Revision | Lines | Branches | Functions |
| --- | ---: | ---: | ---: |
| Baseline | 42.65% | 60.42% | 51.47% |
| Candidate | 42.65% | 60.42% | 51.47% |
