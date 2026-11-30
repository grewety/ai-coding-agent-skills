---
metadata_version: 1
artifact: design
change: macos-tmpdir-realpath-and-platform-test-guards-01m8pz4w4f490tq9z2gybg78e7
---
# Design

## Context

Git reports canonical worktree paths, while fixture construction can retain the original spelling supplied by `os.tmpdir()`. Git fixture templates, delivery runtime setup, gate capture and Direct-CLI fixtures can carry those roots into strict custody checks. Separately, the foreground runtime and bounded supervisor check the actual host platform before launching workers. Tests that depend on those workers or Linux process metadata need to distinguish execution prerequisites from portable validation.

The macOS Direct-CLI route separately enforces a hard process-creation limit before exec. A scratch trace of existing synthetic tests observed EPERM in both the group poll and cleanup. Darwin group signaling can reject a group with no signalable member while its leader exits. Group identity and process exit are distinct observations. [Apple XNU group signaling](https://github.com/apple-oss-distributions/xnu/blob/main/bsd/kern/kern_sig.c).

## Goals / Non-Goals

Normalize fixture setup, retain rejection coverage, verify that Linux-only supervision fails closed on other hosts, and produce reproducible native test results for the qualification matrix. Live reviewer qualification, non-Linux process supervision and changes to runtime containment or the parallel driver's files are outside scope.

## Decisions

1. **Canonicalize owned fixture roots.** Resolve the filesystem path of the disposable root at creation, then derive workspace and other fixture paths from it. Prefer existing shared fixture helpers where they preserve each caller's behavior. Use a focused regression under a real temporary alias and keep explicitly noncanonical negative cases deliberate. Inspect the gate capture, Direct-CLI, terminal adapter and worker handoff suites even when a shared fixture change resolves their failures.
2. **Gate the Linux prerequisite at the test boundary.** Mark individual tests or homogeneous suites that invoke the Linux supervisor or read Linux kernel state. Keep portable cases active. Use isolated deterministic platform overrides or mocks for both entry points and both unsupported platforms, with otherwise valid arguments, a launch sentinel and pre/post state checks. Preserve Linux lifecycle assertions. Start with existing refusals and change a runtime diagnostic only if the refusal contract requires it.
3. **Follow the original child for macOS no-fork supervision.** Use the directly spawned child identity for liveness, termination when needed, and reaping on the hard no-fork path. Preserve the preflight probe for both `fork` and `posix_spawn` denial, the pre-exec hard limit, unprivileged launch, pipe EOF checks, stream quotas, deadlines and fail-closed handling of original-child or pipe uncertainty. Process-group handling stays strict where descendants are possible. Exercise normal exit, cancellation and timeout, an unresolved original child or pipe, and controls that keep group-permission errors from being misclassified. Use deterministic mocks and existing benign integration fixtures.
4. **Run an isolated native witness after local verification.** After separate runner authorization, record the exact committed fixture revision and archive it into a disposable Apple Silicon macOS root. Verify the official Node 22.22.1 arm64 archive against the official SHA-256, use OpenSpec 2.1.1 and install project dependencies inside the disposable root. Run the full suite with an actual symlinked `TMPDIR` via `/tmp` and a canonical `TMPDIR` via `/private/tmp`; record the literal and resolved names. Run build and local installation with disposable fake homes. Retain the full logs, command exits and verified SHA-256 manifest outside the checkout. Compare observed top-level host-home listings and timestamps before and after, then quarantine the disposable runner root by moving it under the designated trash directory. Keep runner identity and private paths in retained records.
5. **Bind documentation to measured evidence and package bytes.** Retain exact successful test counts and use the same pinned scanner and original baseline for the changed reviewer package. Synchronize its version and bundle and verify the complete build and installer inventories. Record the measured native revision and both sets of counts in the qualification documentation and spec. Preserve the earlier qualification as a historical observation. Keep a verifiable mapping from the native witness to the final candidate and rerun native checks if any test, runtime, dependency, build or installer input changes after the witness. Rerun the required Linux gates on the final candidate and require no added skills-guard findings versus the integrated parent before exact-candidate review.

## Risks / Trade-offs

- Resolving every intentionally aliased input would remove an important custody regression check. Canonicalize only fixture setup paths and assert deliberate aliases separately.
- Broad platform skips can mask real Direct-CLI and portability defects. Use both native logs to account for every failure or exclusion; stop for disposition if a fix requires an out-of-scope path or weaker containment.
- Treat process-group permission as an uncertain observation on routes that can create descendants. A broad exception or skip would remove necessary containment evidence. Review the deterministic controls and retain isolation of native test files only where the measured test runs justify it.
- The native witness depends on runner access and a separately granted spend boundary for final review. An unavailable prerequisite leaves qualification pending.
