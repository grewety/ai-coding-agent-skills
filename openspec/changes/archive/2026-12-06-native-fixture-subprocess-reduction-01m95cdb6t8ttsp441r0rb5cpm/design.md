---
metadata_version: 1
artifact: design
change: native-fixture-subprocess-reduction-01m95cdb6t8ttsp441r0rb5cpm
---

# Design

## Context

Baseline source is `fad6d97`. The current capability spec is 3,712 bytes and the existing ceiling is 45,000 bytes for each current Markdown spec (`tests/delivery-preflight.test.mjs`). Apply the short delta without changing the existing requirements, including the 20-minute verification envelope. Commit `709600c` added only the Phase 1 plan. The operator approved E1 on 2026-12-06 after charter-v1 review session `908dd343-9b13-4c48-a5b0-cc2de741a1cd`.

### Cold launch inventory

The table counts fixture-owned launch sites reached on a complete cold path on Windows and macOS. Git includes explicit fixture setup, worktree, commit, diff and synthetic gate producer calls. It excludes Git invoked internally by the production API. Gate launches are counted separately from CLI wrapper launches. Cold routing assumes a fresh process where the route has not yet been exercised.

| Fixture | Direct Git, Windows / macOS | Node outside gate capture | Real captured Node, Windows / macOS | Packaged CLI launches |
| --- | ---: | --- | ---: | --- |
| Task-Guided PR-fix receipt and forged-gate controls | 65 / 64 | 1 profile probe | 15 / 3 across 6 captures | 3 guard receipt calls, including the unknown-option rejection |
| Sealed Goal-First PR-fix lineage | 33 / 32 | 1 profile probe | 4 / 0 across 2 captures | 2 guard receipt calls |
| Task-Guided PR-fix readiness | 28 / 27 | 1 profile probe | 8 / 2 across 3 captures | 0 |
| Task-Guided results admit a sealed isolated review | 27 / 27 | 1 profile probe | 2 / 0 across 1 capture | 0 when routes are warm, up to 2 router calls and 2 companion runtime launches if both routes are cold |
| Clean rebase retains original independent review | 36 / 36 | 1 profile probe | 8 / 4 across 4 captures | 0 |
| Finish advances verified closure in order | 36 / 36 | 0 | 0 | 0 |
| Review CLI success and invalid usage | 11 / 11 | 0 | 0 | 2 review-candidate calls |

- `delivery-runtime-setup.mjs` issues 11 initialization Git commands when `copyGitTemplate` misses for the ordinary keys above, and one linked-worktree creation per fixture. Each test commit helper costs three calls. The profile readback launches Node once per fixture. `run` already dispatches ordinary delivery and evidence commands through `deliveryCommand` and `evidenceCommand`. Explicit Node flags, the Next router and unfamiliar CLI targets take the process path.
- `delivery-runtime-fixtures.mjs` adds a Git worktree per gate capture and a Git diff per contained handover. `scopedHandover` in the lineage suite also runs one Git diff per handover. Both review builders already call `prepareExport` and `runReview` in-process. Each Windows gate capture starts one Node bootstrap and one Node per approved or unrelated command. On macOS the bootstrap and basic widget checks are native commands and only the explicit Node gates in the table count. The forged Task-Guided receipt path also changes the record ACL twice via `icacls` on Windows.
- `protected-finish.test.mjs` uses `deliveryCommand`, `protectedFinish`, `createRepresentation` and `verifyArchive` directly. Its closure path launches Git for 14 base fixture calls, 18 closure history and worktree calls, and four synthetic gate tree lookups. The separate contextual Next resume test launches one router plus its delivery companion. Those processes test routing and stay in the suite.
- `review-direct.test.mjs` already runs prepare, run and replay through `reviewFixtureCommand` and the exported `reviewCommand`. The 11 Git calls in the smoke fixture build its cold candidate template. An approach template uses nine calls. Access setup and native supervisor/client launches vary by mode and host. `review-direct-fixture.mjs` compiles the synthetic Windows client on a cache miss and copies the binary into each private fixture. The macOS Apple Python shim needs one interpreter discovery launch each time that helper takes the shim branch.
- `git-fixture-template.mjs` starts zero processes directly. It runs its initializer on a miss, publishes the locked immutable template, and copies a writable checkout into each fixture. Runtime and Direct-CLI fixtures already use it. Protected finish constructs its Git history per fixture.

A local Windows diagnostic wrapped `spawnSync`, `execFileSync`, and the asynchronous Node spawn boundary. The standalone review CLI smoke passed and observed 354 Git launches (11 fixture setup plus 343 through review code), two review CLI launches, seven Python launches, four PowerShell launches and one C# compiler launch. These are direct invocations from the instrumented worker. The two smoke CLI subprocesses' descendants are outside that count. Raw isolated test-file invocations of the delivery cases stopped at protected-path or closure prerequisites on this host. Their partial counts were 383 Git and 6 Node for forged, 313 and 3 for sealed, 258 and 4 for readiness, 234 and 3 for Task-Guided review, 538 and 5 for rebase, and 38 and 0 for closure. Those partial traces help locate the repeated Git calls. Use the supported native test harness for comparable full-run evidence.

The instrumented Windows serial harness completed the forged-gate case in 346.3 seconds. Its test worker recorded 9,342 Git launches (65 fixture-owned and 9,277 through production APIs), 15 gate/bootstrap Node launches, one profile Node launch, three guard CLI launches and two `icacls` launches. CLI descendants were outside the probe. This confirms that Git dominates the observed launch count and that most Git launches serve production verification. This one instrumented run supplies attribution. Comparable runner timings and aggregate coverage still require baseline and candidate runs.

### E1 production Git attribution

The read-only repository diagnostic reran the named fixture through the native serial harness using a disposable Node preload. It recorded each Git launch's stack, subcommand and duration at `execFileSync`, `spawnSync` or `ChildProcess.spawn`. The test passed in 332.1 seconds and reproduced all 9,342 Git launches. It used the same production and test source as `fad6d97`, with Node 26.13.0 and Git 2.55.0.windows.5. Counts cover calls from the fixture worker and exclude descendants of the three guard CLI subprocesses. No probe code is tracked.

| Production launcher at baseline | Git launches |
| --- | ---: |
| Delivery `git-environment.mjs:210`, `runGit` | 7,052 |
| Delivery `change-workspace.mjs:12`, `git` | 71 |
| Review `review-inputs.mjs:359`, `git` | 2,154 |
| **Total production** | **9,277** |

| Delivery caller at baseline | Subcommand | Launches |
| --- | --- | ---: |
| `delivery-preflight.mjs:489` `blobSize` | `cat-file -s` | 1,189 |
| `delivery-preflight.mjs:494` `planningBlob` | `cat-file blob` | 1,189 |
| `change-guard.mjs:52` `entries` | path-scoped or shallow `ls-tree -z --full-tree` | 986 |
| `change-guard.mjs:32` `commit` | `rev-parse --show-object-format` | 661 |
| `change-guard.mjs:34` `commit` | `rev-parse --verify <oid>^{commit}` | 661 |
| `change-guard.mjs:46` `ancestor` | `merge-base --is-ancestor` | 343 |
| `change-guard.mjs:129` `repository` | `rev-parse --show-toplevel` | 333 |
| `change-guard.mjs:38` `topology` | `for-each-ref` for replace refs | 333 |
| `change-guard.mjs:39` `topology` | `rev-parse --git-path info/grafts` | 333 |
| `change-guard.mjs:224` `changedFiles` | `diff-tree` | 200 |
| `change-guard.mjs:654` `commitParents` | `rev-list --parents -n 1` | 192 |
| `change-guard.mjs:54` `entries` | recursive unscoped `ls-tree` | 113 |
| `change-guard.mjs:624,626` `integratedPolicyContext` | `cat-file -s` and `cat-file blob` | 99 each |
| `change-guard.mjs:295` `candidate` | `rev-parse` | 60 |
| `change-guard.mjs:135` `ignoredOutputs` | `status --porcelain=v1` | 39 |
| `change-guard.mjs:154,155,158,160` `checkoutObservation` | HEAD, symbolic HEAD, `ls-files -v -z`, exact tree | 38 each |
| `change-workspace.mjs:54` `common` | `rev-parse --git-common-dir` | 14 |
| `change-workspace.mjs:182,183,186` `reconcileWorkspace` | `rev-parse` | 6 each |
| `change-workspace.mjs:32,33,46` `topology` and `commit` | replace-ref `for-each-ref`, graft and commit `rev-parse` | 8 each |
| `change-workspace.mjs:53` `dirty` | `status` | 7 |
| Other workspace reads | root/checkout `rev-parse`, `check-ref-format`, `worktree list`, `symbolic-ref`, ancestry | 8 |
| Other callers through `runGit` | 20 `exactTree` reads, 15 PR-fix `rev-list`, 15 PR-fix `diff`, and 20 other calls | 70 |
| **Total delivery** | | **7,123** |

In the review package, `review-inputs.mjs` accounts for 491 size and 491 body `cat-file` calls in `blob` (434, 436), 388 calls in `verifiedGitRoot` (386–389), 167 `ls-tree` calls in `tree` (421), 175 calls in `buildExport` (775, 777–778), 70 `diff` calls in `reviewDiff` (504), and 372 calls in `reviewPolicy` (611–639). E1 leaves that package's 2,154 calls outside the implementation scope. No Git launch was attributed directly to `evidence-retention.mjs`, `delivery-status.mjs` or `review-preflight.mjs`.

## Goals and non-goals

Reduce repeated launch cost enough to lower median full-suite wall time by at least 5% on each comparable native runner class while preserving exact identity, private data flow, real-process behavioral checks and assertion coverage. E1 permits Git inspection work in four production scripts in `skills/software-development/openspec-delivery/scripts/`: `git-environment.mjs`, `delivery-preflight.mjs`, `change-guard.mjs` and `change-workspace.mjs`. The eight test files and capability delta remain in scope. CI workflow, supply-chain checks, serial execution, platform skip guards, concurrency, scratch-volume selection and Windows Defender settings are excluded. Check the existing 49-file delivery package limit and 50,000-byte `change-guard.mjs` limit. Resolve any mandatory version and packaging companions under the integrated policy and applicable grant before bundled implementation. Stop if that requires ungranted paths.

## Decisions

### Package headroom and version companions

The Phase 1 checkout measures `change-guard.mjs` at 49,988 bytes against its 50,000-byte limit, leaving 12 bytes. The delivery package has 49 files on disk and in Git against its 49-file limit, leaving zero file slots. `tests/delivery-preflight.test.mjs` enforces both limits. Reuse existing files and keep any net growth of the guard within its remaining headroom.

Changes to the four existing bundled scripts trigger the bundle version rule in `AGENTS.md`. The current delivery skill and its only selecting plugin, `openspec-development`, both pin 1.23.3. For Phase 2, the coordinated version bump touches `skills/software-development/openspec-delivery/SKILL.md`, `.claude-plugin/marketplace.json`, the current pins in `README.md`, `docs/claude-installation.md`, `docs/openspec-installation.md`, `docs/openspec-workflow.md` and `docs/worker-runtime.md`, and the literal expectations in `tests/claude-packaging.test.mjs` and `tests/well-known-skills.test.mjs`. `tests/skills.test.mjs` checks frontmatter fields and skill relationships generically. `tests/release-notes.test.mjs` rebuilds from canonical sources and checks generated asset digests, with a fixed version for the separate wiki release. Neither needs an edit for these internal script changes and their delivery version bump. The existing manifest skill selection and file inventory require no change. Apply the mechanical companions only under the applicable Phase 2 grant.

1. **Keep the same command paths in-process.** Use `verifyReceiptEvidence` for repeated receipt semantics with the same parsed option shape, 200-commit bound, source files, exact digests and real `verifyHandover`. The existing replay helper is the starting point. Keep the forged unknown-option CLI assertion and an actual successful receipt CLI invocation, with its missing-evidence counterpart where needed for the parser and transport cases. Retain the distinct archive replay assertion because it takes the committed-archive path. Keep using `deliveryCommand` for status and finish decisions and `evidenceCommand` for gate capture. `deliveryStatus` in `delivery-status.mjs` formats an already verified result, while `verifyGateRun` in `evidence-retention.mjs` verifies an inner evidence layer. Neither is sufficient for the current end-to-end admission assertions. `verifyReviewContainmentPolicy` in `review-preflight.mjs` is suitable for the existing policy-only cases. Keep `reviewCommand` for end-to-end review fixtures so fresh export, custody and replay validation all run.
2. **Remove repeated Git work from fixture setup.** In protected finish, supply synthetic author config to fixture Git invocations as the shared setup already does, eliminating two standalone config commands where the committed author and private configuration remain equivalent. Reuse an exact commit's tree ID inside the synthetic producer for repeated representations such as implementation/integrated and failed/successful closure gates. Preserve the independent tree and worktree reads in the consumer and use real Git for content changes, commits, ancestry, mutations and retirement. Keep template bytes, key coverage, private copies and separate worktrees intact. For repeated review handovers, consider reusing fixture-generated diff bytes only within one fixture on a fixed repository and exact base/head pair. Recompute after relevant repo changes and keep export and verifier Git reads independent. Avoid a general cache for production Git checks.
3. **Keep process contracts observable.** Inventory the real CLI pairs for delivery-cli, evidence-cli, change-guard, Next and review-candidate using the touched suites and existing routing, gate and integration tests. Retain both a positive run and a meaningful rejection for each packaged entrypoint across the full suite. Move repeated receipt CLI invocations to the in-process verifier only where the corresponding argv contract is already exercised. Keep environment propagation readbacks that assert actual child state, all captured gates, Windows ACL controls, native supervisor/client invocation and settlement, and platform-specific interpreter checks. For in-process branches keep fixture-local homes, temp, Git config, JSON round-trip and error behavior, serial fixture ownership, and restoration in `finally` of any process-global overrides.
4. **Batch immutable production reads.** Keep the existing POSIX cache eligibility rules and Windows fallback. Add a bounded portable Git batch path in `git-environment.mjs` and use it for the `delivery-preflight.mjs` planning inventory and `change-guard.mjs` committed reads. Reuse the existing batch protocol checks. Collect only full literal blob IDs from the validated NUL-delimited tree inventory. Use `cat-file --batch-check` to validate object type, identity and size before any bodies are fetched with `cat-file --batch`. Check the expected type, order, count, framing and object hash for each body, apply existing per-file and cumulative limits, and reject malformed, missing, duplicate-response or oversized data. Keep decoding, file modes, ordering and task digest normalization identical. Fold compatible path selections against the same immutable tree into one bounded `ls-tree -z` query when it preserves shallow versus recursive semantics and existing traversal limits. For strictly repeated immutable reads allow an invocation-local snapshot keyed by verified repository/object-store identity, object format, full commit or tree ID and exact query. Revalidate required custody at each existing trust boundary and discard the snapshot on topology, config or store change. Keep the existing conservative path for unsupported layouts, unproved eligibility and mutable reads. Never retry malformed or contradictory batch evidence through a path that could accept it.
5. **Consolidate live Git inspection only where one command preserves every observation.** In `change-guard.mjs` test `rev-parse --show-object-format --verify <full-oid>^{commit}` with strict output framing and both object formats before using it. In `change-guard.mjs` and `change-workspace.mjs` combine compatible `rev-parse` path selectors at the same verification checkpoint, with canonical path checks and exact output cardinality, or retain individual calls where platform or newline semantics differ. Retain the replace-ref and graft checks, branch/detached identity, status and index-flag checks, and pre/post readbacks around evidence capture. Do not cache symbolic refs, worktree registration, index, config, ignored or untracked status, attributes, ACLs, ownership, path safety or sealed files. Apply equivalent before/after state changes to the negative tests. Preserve older receipt replay and its exact rejection reasons for forged gates and stale or tampered evidence. The review package's `review-inputs.mjs` remains outside E1.
6. **Compare like-for-like native runs.** Capture exact revisions, runner image and class, Node, Git and OpenSpec versions, concurrency and cold template state. Measure at least three alternating matched full `npm test` runs per OS with fresh private roots and production runner options. Report the five slowest suites from summed subtest times across shards, all seven fixture rows above, test counts and skip reasons. Collect spawn counts separately by executable, function and CLI entrypoint, covering or explicitly accounting for CLI descendants. Run `npm test -- --serial` as a separate control. Run `npm test -- --experimental-test-coverage` on baseline and candidate separately on Windows, macOS and Linux with identical Node, filters and module scope for each host. Retain the `test:coverage` event's covered and total line, branch and function counts via a disposable reporter alongside a normal reporter. Compare aggregate ratios independently on each host using cross-products to avoid rounding. A candidate ratio below that host's baseline fails parity. Use the same test inventory and confirm every smoke pair. Require build, strict OpenSpec, metadata and independent exact-candidate review. If either OS has under 5% median improvement, or an out-of-scope blocker appears, stop and withhold performance credit.

## Risks and evidence limits

### Phase 2 Windows diagnostic

The same disposable preload and native serial test-name filter ran `Task-Guided PR-fix receipt and forged-gate controls preserve ordered gates and verified evidence` on the same Windows host with Node 26.13.0 and Git 2.55.0.windows.5. Both runs passed. Counts are launches initiated in the test worker. The three guard CLI launches are included. Their descendant launches and the two ACL-control invocations are outside the Git and Node columns.

| Metric | Baseline source `fad6d97` | Local Phase 2 candidate |
| --- | ---: | ---: |
| Git launches | 9,342 | 6,684 |
| Fixture-owned Git launches | 65 | 65 |
| Delivery production Git launches | 7,123 | 4,465 |
| Review production Git launches | 2,154 | 2,154 |
| Node launches, including gates, profile and guard CLI | 19 | 19 |
| Forged-gate test duration | 332,146.7151 ms | 233,624.1093 ms |

The probe observed 2,658 fewer Git launches (28.45%) and 29.66% lower single-fixture wall time (1.42× speedup). Existing narrow Git tree queries remain bounded. Ancestor, changed-path and parent queries retain Git's topology-sensitive semantics and existing eligibility controls. The portable batch snapshot serves only the exact committed inventory in the current invocation. This diagnostic leaves matched hosted full-suite wall time, all seven fixture totals including CLI descendants, and per-host V8 coverage for Task 2.1.

The local targeted Windows inventory passed, with two Grok fixture cases rerun after the ambient-config check rejected the default scratch path beneath a real `.grok` directory. The full Direct-CLI suite passed from a private scratch directory on the same volume with 43 passing and 27 platform-skipped tests. Documentation passed all 25 tests with Git's Unix utilities on PATH. The final guard is 48,301 bytes and the delivery package contains 49 files.

### Expected launch savings

Use 1,000 eliminated production Git launches as the initial conservative estimate for the traced Windows case. Of the 2,378 size/body launches, 2,360 came through `planning` (1,180 of each). A qualifying group of four blobs drops from eight probes to two. The 661 paired `commit` checks offer at most 661 further removals if the combined shape is equivalent. The estimate discounts incomplete batch eligibility and counts no savings from unique tree scans or live checks. Across the named fixtures, the first setup targets remove four direct Git launches in protected closure (two config calls and two repeated synthetic tree lookups) and two guard Node wrapper launches in the sealed Goal-First case if the Task-Guided case still covers the equivalent executable success and rejection paths. Count neither retained gate launches nor unmeasured CLI descendants as savings.

On the Windows diagnostic host, 15 launches each of `git --version` and an empty `node -e` with ignored stdio had medians of 24.31 ms and 33.83 ms respectively. The launch-only estimate is `(1,000 + 4) × 24.31 ms + 2 × 33.83 ms = 24.47 s` of cumulative time across those fixtures before added batching work and scheduling effects. This is not an estimate of full-job wall-time improvement.

Phase 1 ran on Windows and has no observed macOS per-spawn cost. For sizing only, at 3–10 ms per Git launch and 15–40 ms per Node launch the same elimination count would save 3.04–10.12 s cumulatively on macOS. Those costs and the eligible launch count are unverified assumptions. The existing macOS fast path can lower the count further. Run the same 15-launch calibration on the authorized baseline macOS runner and recompute using its observed eligible counts. Credit the result only from the matched full-suite measurements on both hosts.

One-off local probes provide launch attribution. Runner drift, changed template warm-up or omitted descendant launches can distort the comparison. Use the same host class, keep uninstrumented timing separate, and record any regressions. A new failure, timeout, skipped assertion, weaker custody, coverage decline or unverified native result blocks performance credit. External runs and publication require separate authority.

### Hosted 3-OS Closure Receipt (PR #240, Commit `5adc3f3`, Merge `36574e5`)

- **GitHub Actions `Verify skills` (`run 47659394948` on `5adc3f3aff50520e7e42372468d9bdc8c1e14f10`):**
  - `ubuntu-latest` (`job 146113201992`): pass — `140.0 s` job / `131.0 s` `npm test` (`1016` tests, `1001` pass, `0` fail)
  - `macos-latest` (`job 146113201784`): pass — `1070.0 s` job (`17m50s`) / `1052.8 s` `npm test` (`984` tests, `919` pass, `0` fail); top 5: `Task-Guided PR-fix receipt and forged-gate controls` (`184.4 s`), `sealed Goal-First PR-fix lineage` (`127.1 s`), `Task-Guided PR-fix readiness` (`111.1 s`), `Task-Guided results admit a sealed isolated review` (`107.9 s`), `Goal-First local dispatch, correction and acceptance` (`77.4 s`).
  - `windows-latest` (`job 146113202120`): pass — `1067.0 s` job (`17m47s`) / `1028.6 s` `npm test` (`984` tests, `884` pass, `0` fail — new record low vs baseline `1072.0 s`–`1889.0 s`, −31.3% vs `1552.0 s` median); top 5: `Task-Guided PR-fix receipt and forged-gate controls` (`236.1 s`), `sealed Goal-First PR-fix lineage` (`180.5 s`), `Task-Guided results admit a sealed isolated review` (`155.7 s`), `Task-Guided PR-fix readiness` (`149.4 s`), `clean rebase retains original independent review` (`131.0 s`).
  - `verify` aggregate (`job 146118801731`): pass (`4 s`).
- **Aikido Security (`scan 286846581`):** `check code` pass (`53 s`), `0` review threads.
- **Independent live read-only exact-candidate review (`claude-opus-5-5`, session `21cc55df-8335-443b-89dc-d1b5786d4a81`, 33 turns):** `Verdict: PASS (0 findings)`, `Findings: []`.
- **Implementation merge commit:** `36574e59db79947883a6797c308375a71b751ef6` (`2026-12-06T14:35:37Z`). Remaining production Git launches (`2,154` in `review-inputs.mjs` and `4,465` in `openspec-delivery/scripts/`) are tracked in Wave 7 follow-up briefs.
