---
metadata_version: 1
artifact: design
change: hermetic-test-runner-umask-and-coverage-env-01mb3qj8bvhd9ngheywm9d3c6z
---
# Fixture creation and coverage boundaries

## Context

`runTestFiles()` selects Linux parallel wrappers when eligible. Reporter arguments, serial runs, low parallelism and Linux preparation failures select native setup. Linux wrappers rebuild the environment around NODE_TEST_CONTEXT. Native wrappers overlay fixture values. Coverage flags therefore exercise a different setup path from a typical Linux run.

## Goals / Non-Goals

Make both paths safe under inherited masks and keep nested process environments exact. Leave scheduling, registration, real ownership checks, Windows ACLs and direct single-file invocations outside this change.

## Decisions

### Restrict creation before setup

Tighten the POSIX runner mask with the inherited value OR 0o022 before either path creates scratch content. Apply the same rule before fixture imports in generated workers so standalone wrapper probes exercise it too. Preserve every restrictive bit, including masks such as 027. Keep mask changes out of module initialization and restore the caller's original mask on return or error from any shared runner entry. Avoid concurrent mask toggles by using dedicated runner processes for probes. Skip POSIX changes on Windows.

Retain private temporary roots. Request 0o700 for templates, intermediate directories, homes, temporary and app data directories and 0o600 for new Git config and wrapper files. Use exclusive creation for fresh files. Inspect modes at creation time before teardown. Recursive permission repair would erase intentional negative cases and leave a window for exposure.

### Select scratch outside Git ancestors

Linux native and parallel workers use the same scratch selector. Prefer a writable, canonical tmpfs with adequate space and no Git or agent markers above it. Retain the system temporary directory as a fallback without requiring tmpfs. Apply the full ancestor marker check to every Linux base before use. A missing, inaccessible or marked fallback must not prevent use of clean preferred storage. Test unavailable preferred roots with clean and marked fallback directories and fail closed when no clean private base remains. Accept only owned, canonical private scratch directories with mode 0700 or inherited 02700. Reject links and other modes, check writability and clean up rejected attempts. Confine synthetic marker probes to their fixture tree while retaining real ancestor checks in the runner and wiki tests. Preserve the private Windows directory helper.

The wiki CLI checks ancestors before accepting a report destination even in dry-run mode. A sandbox can temporarily create a Git marker in the system temporary directory while another process runs a test. A mask change cannot address that rejection. Reproduce with a disposable marked temporary directory and verify clean scratch selection and explicit rejection of unsafe output. Never remove the marker or relax output checks. Run the real 022 wiki dry-run in private clean storage on every supported POSIX host, including macOS and Linux without eligible tmpfs. Keep Linux preferred-root selection under a marked temporary parent as a separate assertion.

### Collect ordinary child execution

Retain NODE_V8_COVERAGE through isolatedRunnerEnvironment, the childEnvironment hook, workerSetup and fixture imports on both paths. Preserve NODE_TEST_CONTEXT in reporter workers. Tick cases drop only the reporter context. Discovery, direct supervisor launches, shard CLI probes and ordinary execFixtureSync calls keep Node's coverage inheritance. Separate stdio capture from explicit spawnFixtureSync environment filtering so CLI calls sharing capture still produce V8 records.

Node can copy ambient coverage into a supplied child environment. For strict spawnFixtureSync environments, OpenSpec controls and Git environment probes, nestedEnvironment removes aliases and supplies an own undefined key on a copy. Node omits that key at exec. The supervisor registry allowlist test clears coverage in its temporary environment and restores the original. Keep exact comparisons, direct evaluation, boundary and recovery fixtures and all 171 registrations intact. Do not patch child_process or filter observed results.

### Verify a new current spec before publication

`checkMainSpecEdits` rejects a current spec changed alongside its active delta even when the new file is an exact promotion. Keep the rejection by default. Pass the resolved base revision to the check and require a successful Git tree lookup proving the current path was absent. An existing entry or a failed lookup cannot qualify for early promotion.

For early promotion require exactly one active delta for the capability across the candidate, including unchanged active changes. Exclude archives. Check safe repository paths, regular files and valid UTF-8 before parsing. Verify every participating path component in the working tree, Git index and HEAD. Require regular file and directory modes where entries exist. Reject mode 120000 even when Git materializes a regular file. Reject links, ambiguous paths, missing or duplicate sections, mixed operations, malformed requirements or scenarios and any uncertain read.

Check Git modes before any early return or filtering based on working-tree file type. A changed current-spec ancestor can replace a directory and hide the spec leaf. An active sibling root can look like an ordinary file and disappear from the source count. Consult both the index and HEAD even when no descendant is visible. Reject linked paths and require directory modes for tracked ancestors even if the host reports a regular file. Preserve legitimate unrelated files and archive handling.

Construct the entire expected file from the canonical ADDED-only delta. Prepend the repository identity header with metadata version 1, artifact spec and the path-derived capability. Replace the delta title with `# <capability> Specification` and the ADDED heading with `## Requirements`. Preserve the meaningful purpose, every requirement and scenario, ordering, whitespace and final newline. Compare raw bytes. Reject extra content, wrong metadata, omissions and edits even when headings match.

Treat archive separately. For an existing capability, verify that its base-active delta disappeared from its active location and moved byte-for-byte to the corresponding new archive path. Verify that the current spec update follows from that delta and that the same-capability sibling remains unchanged. Reject direct edits, copied or modified deltas, unrelated archive entries, changed siblings and ambiguous evidence. An archive directory alone proves nothing.

First capture failing regressions in `tests/openspec-metadata.test.mjs` using disposable Git repositories with `core.symlinks=false`. Materialize a changed current-spec ancestor and a separate active sibling root as regular files backed by mode 120000. Test each in the index and in HEAD independently, with a valid promotion control. Assert the candidate check itself rejects each unsafe case. Retain the same-capability archive regression. Keep `tests/check-candidate.test.mjs` unchanged and run its controls. Cover committed moves and false moves. Use Git cache entries to exercise staged and committed link modes without OS link privileges. Test WHEN then THEN followed by zero, one or multiple nonempty AND bullets. Reject repeated WHEN or THEN, misplaced bullets and malformed or empty AND continuations. Exercise untracked, staged and committed candidates, an existing base spec, a second active source, malformed input, unsafe paths and single-byte differences. Keep existing rejection, unrelated capability and archive move controls. Document both paths in `CONTRIBUTING.md`. Leave baselines unchanged.

## Risks / Trade-offs

- A worker-only report can hide missing CLI modules. Exercise both wrappers and require executed V8 records for the fixture and independent synchronous and asynchronous CLI launches.
- Repeat normal and LCOV commands under 002 and 022. Check 077 and mixed restrictive bits separately. Retain timing totals, fixture identities, all six tick suites and negative security evidence.
- Compare complete LCOV source paths, executed DA records, end_of_record delimiters and aggregate line, branch and function results on matching Node, OS, selection and concurrency. Keep diagnostic reporter output alongside coverage when investigating a failure. Record failed main controls separately and require successful comparable runs to establish parity.

## Migration Plan

Keep the delta unchanged. During implementation, create `openspec/specs/test-runner-isolation/spec.md` with repository spec metadata, the delta purpose and all added requirements and scenarios. Verify promotion against the delta, run strict validation and check metadata before independent review and publication. Leave the native task unchecked in the implementation parent through verification and independent review. After separate confirmation, check only the task in a direct child and rerun the gates on that child. Roll back the current spec and scoped test changes together if isolation or collection regresses.
