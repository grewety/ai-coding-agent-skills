---
metadata_version: 1
artifact: design
change: wave-cli-error-01maqtbb00rknyg850n0fz0dk8
---

# Design

## Context

The two archive guides still treat the dependency link as untracked. The repository ignores `node_modules` including links, and `archive-change.mjs` requires `yaml`. The host probe already feeds both wiki pending actions and the doctor's readiness result. The candidate runner gives ordinary subprocesses 20 seconds and the build 60 seconds.

## Goals / Non-Goals

Give operators actionable failures before dispatch and preserve deterministic candidate checks under filesystem contention. Keep archive enforcement, private directory creation, protected finish and other subprocess limits unchanged. No migration or automated permission repair is needed.

## Decisions

### Share the readiness observation

Use `supervisorReadiness` in `wiki-env-probe-host.mjs` for adopted projects. This avoids separate command implementations and fits the nine primary paths. Read both variables from the injected context, independent of the child process environment. On POSIX, evaluate each nonempty selection independently. Respect `OPENSPEC_DELIVERY_RECORDS_ROOT` and `OPENSPEC_DELIVERY_CACHE_ROOT` precedence for the corresponding base.

Inspect the selected base that parents delivery storage. Do not impose 0700 on the home hierarchy or unrelated shared ancestors. Validate absolute paths and inspect without following links. Treat ENOENT as a fresh base, leave creation to existing setup and fail safely on other inspection errors. Compare all permission and special bits with 0700. Collect both failures in stable state/cache order. Name the variable, report octal mode when known and advise verifying ownership and restricting the directory to 0700. Exclude host paths and exception text. Preserve independent CLI, workset and skill checks on successful paths.

Match `standaloneRoots()` for relative XDG values. Treat them as inactive and retain the home fallback. Never resolve a relative value against the working directory.

Exercise each base and both together using isolated fixtures inside existing env-probe test blocks. Cover 0775, 0755, 0700, links, non-directories, denied reads, absent and overridden paths, unset values and Windows. For each variable set to `relative/dir`, assert no lookup of that path and verify that an unsafe absolute sibling still blocks readiness. Assert redaction, unchanged modes and the pending action and doctor failure. Keep fixture manifests unchanged.

### Keep archive instructions consistent

Document automatic linking when primary dependencies exist and `worktree-lifecycle.mjs create --link-node-modules` when the link is required. If dependencies are missing, prepare them before archiving. Retain the clean scope check. Test both references for positive guidance and absence of the outdated workaround. Changing the lifecycle default would affect unrelated checkouts.

### Measure the metadata walk and isolate its deadline

The validator walks sorted directories serially, inspects entries and reads recognized artifacts with guarded I/O. Repeated filesystem round trips across the WSL mount are a hypothesis. During implementation, compare repeated runs of `node scripts/validate-openspec-metadata.mjs --require-issue` on identical native and mounted snapshots under idle and concurrent local load. Record Node version, artifact counts, elapsed range, exit status and time spent in directory, stat and guarded read operations. Separate warm runs and report any unavailable environment. Do not claim a speedup from changing a deadline.

Use `timeoutMs ?? 60_000` for the metadata invocation in `scripts/check-candidate.mjs`. Leave the shared runner and skip behavior alone. Prefer the bounded change alone unless measurements identify redundant operations that can be removed without caching mutable safety checks. Retain sorted diagnostics, archive traversal, containment, link rejection, identity, scenario and issue rules. Compare valid and invalid fixture results before and after any validator change.

In candidate tests capture subprocess arguments and deadlines with a controlled runner or isolated process mock. Simulate timeout and nonzero exits without long sleeps. Verify the default, shorter and longer overrides, unrelated defaults, skip handling and failure messages. Exercise missing issues and unsafe paths in metadata tests.

### Synchronize distribution

Update the wiki skill, scaffold and CLI package from 1.39.6 to 1.39.7, Supervisor from 1.31.3 to 1.31.4 and the marketplace bundle from 1.49.5 to 1.49.6. Align changelog, README, environment preparation, Claude installation, delivery operations, OpenSpec workflow and affected packaging and version assertions. Verify built contents against canonical skills.

## Risks / Trade-offs

- Unset XDG variables fall back to `~/.local/state` and `~/.cache` on POSIX. This check covers configured active bases only. A group-writable fallback ancestor can still fail `recordsPath()` later.
- Admission intentionally requires exactly 0700 on active XDG bases. An explicit 0755 base now fails `doctor` even though `recordsPath()` allows that ancestor mode.

- A longer timeout delays reporting a stalled validator. Keep a finite default and honor operator overrides.
- A successful observation can become stale. Protected finish must still validate its own paths.
- The delivery-operations instruction chain measures 24,568 bytes. Leave its child contract untouched and remeasure after any ancestor change. Stop for scope review if a fix requires another file.

## Verification and authority

Use the proposal's executable gates after implementation. Check projected specs and headroom without editing current specs. The 120-minute ceiling includes at most four rounds and twenty packets. Respect integrated token ceilings of 1,000,000 per invocation, 10,000,000 per run and 20,000,000 per change. Phase 1 grants planning and handover only.
