---
metadata_version: 1
artifact: design
change: wave-cli-error-01mazhhg00xkm2e523mtbmbh8q
---
# Design

## Context

`resolveInstalledExecutable` resolves symlinks to their real paths. `launchWorktreeReview` adds executable parent directories to `readable` and rejects any overlap with `operatorHome/.codex`, `.claude`, or `.ssh`. It emits a sandbox configuration with `:root` denied, `:minimal` readable, explicit read roots and a writable isolated state directory. Its sandbox probe passes existing profile directories to the launcher, which requires their directory listings to be denied. A resolved Codex sandbox under `operatorHome/.codex/packages/...` therefore fails before that probe runs.

## Goals / Non-Goals

**Goals:** Run the intended executable with the narrowest verified read permission while keeping profile credentials and unrelated content inaccessible; preserve probe compatibility and other separation checks.

**Non-Goals:** Trust the entire packages tree or private profile, change authentication custody, weaken repository write denial, modify the installed package, or expand the approved file scope.

## Decisions

- On Linux, `bwrap` (`codex sandbox`) executes the binary inside its mount namespace, so the binary needs exact read access or `execvp` fails with `ENOENT`. A mount for an executable under `operatorHome/.codex/packages/...` synthesizes the intermediate `.codex/` directory with the entry `packages`.
- In `review-direct-worktree.mjs`, when `sandbox` or `executable` resolves directly or through a symlink to a verified executable under `operatorHome/.codex/packages/...`, add only its exact resolved executable path to `config.toml` read rules. Only when a dynamic or wrapper layout requires more, use the narrowest verified release binary path proven free of sensitive siblings and unsafe symlinks. Never allow `.codex` broadly, `auth.json`, `config.toml`, `sessions`, `.claude`, or `.ssh`; continue to reject broad `.codex`, `.claude`, `.ssh`, and non-package overlaps.
- In `review-direct-supervisor.mjs` `launchSource`, preserve `probe.profiles` backward compatibility, including the `tests/review-git-safety.test.mjs` payload assertion and `readdirSync` mocks. Add an optional bounded-mount verification descriptor (such as `probe.boundedProfiles` or `probe.profileStubs`) only for `.codex` when a verified `.codex/packages/...` executable rule is emitted.
- `launchSource` continues to require `readdirSync` denial (`EACCES`, `EPERM`, `EROFS`, or `ENOENT`) for `.claude`, `.ssh`, and an unmounted `.codex`. For an authorized `.codex` package-executable mount, if `readdirSync(profile)` succeeds, fail closed unless its result is strictly `["packages"]` with zero other entries and direct read, stat, and readdir probes against sensitive profile siblings (`auth.json`, `config.toml`, `sessions`) and non-mounted package siblings remain denied with those same errors.
- Distinguish tool execution access from ordinary directory read roots. Resolve and validate executable paths, including symlinks, and allow only the smallest executable path or necessary bounded installation resources proven safe by the actual sandbox semantics. Reject ambiguous paths, unsafe aliases, or broad roots that expose private data. Do not simply exempt `.codex` or its whole `packages` tree from the overlap guard. Preserve strict separation for repository, scratch, and other ordinary roots.
- Retain `:root` deny and isolated writable state. Verify platform-specific traversal, exact executable reads, and bounded profile visibility; fail closed if the required guarantees cannot be demonstrated.
- Use synthetic, isolated filesystem fixtures for a PATH symlink into `operatorHome/.codex/packages/...`, direct installation, and unsafe overlaps. Exercise the generated permissions and sandbox-probe interaction, including denial of synthetic `.codex/auth.json`, `config.toml`, `sessions`, `.claude`, and `.ssh`; avoid real profiles or credentials. Cover permitted execution and existing layouts, and test fail-closed behavior when denial cannot be demonstrated. A mock of rule construction alone does not establish OS enforcement; distinguish platform-specific integration evidence from unit coverage.
- Retain a live Linux synthetic-home `codex sandbox` checkpoint in `tests/review-direct-runtime.test.mjs`, or a gated integration test when `codex` and `bwrap` are available. Add deterministic unit tests for rule generation, `launchSource` negative controls, unexpected `.codex` entries failing closed, and compatibility with `tests/review-git-safety.test.mjs`.
- Keep packaging synchronized: bump `autonomous-implementation-review` from 0.41.0 to 0.41.1 and `autonomous-orchestration` from 1.31.0 to 1.31.1 in the applicable canonical and companion locations. Respect current repository limits and parallel changes without altering unrelated content.

## Risks / Trade-offs

- A readable executable directory may contain sensitive sibling files or symlinks → use narrowly bounded access and negative probes; fail closed if the sandbox cannot enforce it.
- Profile directory traversal and listing semantics vary by platform → verify actual behavior for supported platforms; report unverified native platform coverage rather than infer it.
- Concurrent waves share companion files → reconcile against their latest content and preserve unrelated edits. Check README and script headroom without compressing or dropping invariants.

## Migration Plan

Deliver through the repository's separately authorized implementation, review and release process. Existing installations retain current behavior until updated; reverting the package restores the prior guard and its compatibility limitation.
