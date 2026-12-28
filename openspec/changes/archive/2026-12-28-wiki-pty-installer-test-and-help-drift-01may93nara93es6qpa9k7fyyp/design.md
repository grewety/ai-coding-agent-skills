---
metadata_version: 1
artifact: design
change: wiki-pty-installer-test-and-help-drift-01may93nara93es6qpa9k7fyyp
---

# Design

## Observed behavior

`tests/wiki-bootstrap-installers.test.mjs` defines `run` as promisified `execFile`, and `fixture(t)` supplies `install()` with environment and scratch cwd. Its shell installer refusal test calls `install(target)` and expects `Confirmation requires a terminal`. `scripts/installers/install.sh` reopens `/dev/tty` when stdin is not a terminal but a controlling terminal exists, so piped stdin alone does not isolate this case. `wiki-help.mjs` issue-intake help incorrectly says only live approval can create Next briefs. `wiki-issue-intake.mjs` classifies approved actionable live issues as ready; the delivery-wiki spec permits Ready only in Later, and `docs/delivery-operations.md` states all new issue briefs enter Later.

## Decisions

1. Add a dedicated POSIX non-TTY execution path for the confirmation assertion using `child_process.spawn` explicitly with `detached: true` and `stdio: ["ignore", "pipe", "pipe"]`; promisified `execFile` silently drops `detached` and `stdio`, so these options must never pass through `run`/`execFile`. Collect stdout and stderr, await `close`, and reject with an Error whose message includes stderr so the existing `/Confirmation requires a terminal/` assertion stays unchanged. Use a finite 30s timeout; signal `process.kill(-child.pid, "SIGKILL")` only on non-Windows hosts and only when `Number.isInteger(child.pid) && child.pid > 0` from the detached child. Ignore only `ESRCH`, clear the timer, await `close`, never signal the parent group, and use a distinct timeout error that cannot satisfy `/Confirmation requires a terminal/`. Keep normal fixture invocations and Windows behavior intact. Verify prompt rejection and no target writes in interactive PTY and non-TTY contexts; do not skip or weaken existing assertions.
2. Replace the misleading help sentence with wording that all new issue briefs enter Later and only live approval can mark an actionable issue Ready. In `tests/documentation.test.mjs`, top-level test `published intake and scheduling separate observations from grants`, add the `t` parameter and nest `await t.test(...)` asserting on `subcommandHelp["issue-intake"]` / CLI help output for Later + Ready semantics and absence of the old Next claim. Preserve every top-level test name and fixture duration/shard inventory.
3. Review each paragraph of `skills/delivery-operations/AGENTS.md` against the root and `skills/AGENTS.md` contracts and the linked deep procedures. Consolidate only truly redundant statements, retaining each obligation, authority boundary, owner and cross-link; link to existing detailed procedures where the local contract remains clear. Record baseline UTF-8 byte sizes: root `AGENTS.md` 11,511 B, `skills/AGENTS.md` 3,658 B, child `skills/delivery-operations/AGENTS.md` 9,372 B, cumulative chain 24,541 B. Provide a before/after obligation map showing where each trimmed statement remains normative. Keep root `AGENTS.md` <= 11,511 B or reduce the child further so cumulative chain stays <= 23,500 B. Do not compress prose, remove invariants or alter limits to reach the target. If safe reduction is impossible, stop and surface the conflict.
4. Update canonical skill, npm package and bundle versions; inspect all listed companions for current pins, release notes, baseline expectations and documentation. `scaffold.mjs` embeds `skillVersion`, and portfolio, environment probe, wave-train, packaging, well-known and release-notes tests have version assertions. Update current pins without rewriting historical provenance. Keep README strictly below 15,200 UTF-8 bytes and preserve complete canonical package inventories.

## Risks and rollback

Detached process cleanup must not signal the parent's process group or leak descendants; test bounded failure and successful reaping. POSIX and Windows need their existing platform distinctions. Verify preserved contract obligations and documentation links before accepting headroom savings. If implementation introduces behavioral drift or cannot meet the invariant-preserving byte target, revert the affected changes and resolve the blocker rather than relaxing checks. Roll back the eventual implementation as a coordinated set of code, version and companion changes.
