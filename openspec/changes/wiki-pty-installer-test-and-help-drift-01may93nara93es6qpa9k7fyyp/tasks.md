---
metadata_version: 1
artifact: tasks
change: wiki-pty-installer-test-and-help-drift-01may93nara93es6qpa9k7fyyp
---

# Tasks

## 1. Installer test isolation

- [ ] 1.1 Implement a dedicated POSIX non-TTY installer invocation with `child_process.spawn` explicitly using `detached: true` and `stdio: ["ignore", "pipe", "pipe"]`; promisified `execFile` silently drops `detached` and `stdio`, so never pass these options through `run`/`execFile`. Collect stdout/stderr, await `close`, and reject with an Error whose message includes stderr so the existing `/Confirmation requires a terminal/` assertion stays unchanged.
- [ ] 1.2 Use a finite 30s timeout; signal `process.kill(-child.pid, "SIGKILL")` only on non-Windows hosts when `Number.isInteger(child.pid) && child.pid > 0` from the detached child, ignore only `ESRCH`, clear the timer, await `close`, and never signal the parent group. Timeout must be a distinct error that cannot satisfy `/Confirmation requires a terminal/`. Preserve other fixture behavior and verify prompt failure/no target writes in interactive PTY and non-TTY shells.

## 2. Issue intake help

- [ ] 2.1 Correct `wiki-help.mjs` to say new issue briefs enter Later and only live approval marks an actionable issue Ready, consistent with the existing spec and intake classification.
- [ ] 2.2 In `tests/documentation.test.mjs`, top-level test `published intake and scheduling separate observations from grants`, add the `t` parameter and nest `await t.test(...)` asserting on `subcommandHelp["issue-intake"]` / CLI help output for Later + Ready semantics and absence of the old Next claim. Preserve every top-level fixture title, duration and shard inventory.

## 3. Contract headroom

- [ ] 3.1 Compare every child AGENTS obligation with root, parent and existing procedures; deduplicate while preserving all invariants, owners, authority boundaries and clear links. Provide a before/after obligation map showing where each trimmed statement remains normative.
- [ ] 3.2 Record baseline sizes: root `AGENTS.md` 11,511 B, `skills/AGENTS.md` 3,658 B, `skills/delivery-operations/AGENTS.md` 9,372 B, chain 24,541 B. Keep root <= 11,511 B or reduce child further so cumulative chain <= 23,500 B. Measure UTF-8 bytes and stop if targets require weakening guidance.

## 4. Versions and companions

- [ ] 4.1 Bump wiki skill and CLI package 1.39.16 to 1.39.17, scaffold runtime pin likewise, and delivery-operations bundle 1.49.24 to 1.49.25.
- [ ] 4.2 Inspect and synchronize affected companions: CHANGELOG.md, README.md, AGENTS.md, skills/delivery-operations/AGENTS.md, runtime-provenance.md, scaffold.mjs, docs/claude-installation.md, docs/delivery-operations.md, docs/environment-preparation.md, docs/openspec-workflow.md, and scoped packaging, well-known, installer, delivery operations, environment probe, portfolio, wave-train, release notes and documentation tests. Preserve historical pins and package isolation; keep README < 15,200 UTF-8 bytes.

## 5. Verification

- [ ] 5.1 Run `node --test tests/wiki-bootstrap-installers.test.mjs tests/delivery-operations-supervisor.test.mjs tests/delivery-operations.test.mjs tests/delivery-operations-env-probe.test.mjs tests/delivery-operations-portfolio.test.mjs tests/claude-packaging.test.mjs tests/well-known-skills.test.mjs tests/release-notes.test.mjs tests/documentation.test.mjs tests/check-candidate.test.mjs`. `tests/delivery-operations-supervisor.test.mjs` is run-only, not edited; `tests/delivery-operations-wave-train.mjs` remains an edited companion in `scope_paths`.
- [ ] 5.2 Run PTY check: `timeout 300 script -qec "node --test --test-name-pattern='shell installer previews' tests/wiki-bootstrap-installers.test.mjs" /dev/null`, recording exit code and duration.
- [ ] 5.3 Run non-TTY check: `timeout 300 setsid -w node --test --test-name-pattern='shell installer previews' tests/wiki-bootstrap-installers.test.mjs </dev/null`, recording exit code and duration.
- [ ] 5.4 Run `node scripts/build-distribution.mjs`.
- [ ] 5.5 Run `openspec validate --all --strict`.
- [ ] 5.6 Run `node scripts/validate-openspec-metadata.mjs --require-issue` and `node scripts/check-candidate.mjs --base origin/main --json`; inspect headroom and fixture parity.
