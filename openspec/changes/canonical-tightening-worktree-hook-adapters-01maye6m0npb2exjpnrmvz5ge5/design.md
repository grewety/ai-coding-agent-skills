---
metadata_version: 1
artifact: design
change: canonical-tightening-worktree-hook-adapters-01maye6m0npb2exjpnrmvz5ge5
---

# Design

## Context

`validateHooks` currently accepts schemaVersion 1, one argv array or command object per stage, bounds timeouts to 1–300000 ms, and rejects shell executables. `runWorktreeHook` loads per call; create and retire load only when opted in. Hook subprocesses execute direct argv, with nonzero exits rejected. See proposal for scope and authority.

## Goals / Non-Goals

Produce immutable, explicitly selected hook bindings and a single policy evaluation seam. Preserve existing native behavior and opt-in boundaries. Vendor discovery, shell interpretation, new dependencies and changes to external agent configurations are out of scope.

## Decisions

### Canonical records and adapters

Normalize to `{ stage, source, command, args, timeoutMs, allowedEffects, strict, adapter }`. Stages are `after_create`, `before_run`, `after_run`, `before_remove`; source is a stable nonempty identifier; args are NUL-free strings; timeoutMs is an integer from 1 through 300000; allowedEffects is a subset of `observe`, `annotate`, `require_confirmation`, `deny`; strict defaults to false. Native timeout defaults to 30000 ms or the existing supplied override, and allowedEffects defaults to `["observe"]`. Reject `allow` and unknown effects, unsafe executables and shell wrappers. Keep adapter, normalization and policy code in `scripts/worktree-lifecycle-helpers.mjs` so the lifecycle entry point remains below 46,000 bytes and 900 lines. Preserve exported `validateHooks` as a backward-compatible wrapper returning the existing `Map<stage, { command, args, timeout }>` contract, including existing native argv-array inputs.

Select the adapter explicitly with `--hook-adapter <native|cursor|claude|codex>`, default `native`; pass it through `parseLifecycleArgs`, `createWorktree`, `retireWorktree` and `runWorktreeHook`, and document it in lifecycle usage and its help test. Do not detect formats heuristically or discover vendor files.

| Adapter | Accepted input and mapping | Rejection boundary |
| --- | --- | --- |
| native | `schemaVersion: 1`, `hooks.{after_create,before_run,after_run,before_remove}`; command and string `args[]`, optional `timeoutMs` in milliseconds (1..300000), `allowedEffects` (default `["observe"]`), `strict` (boolean, default false), and `source`. Preserve legacy argv arrays. | Invalid stages, fields, argv or metadata; shell executables such as `sh`, `bash`, `cmd` and `pwsh`. |
| cursor | `{ version: 1, hooks: { <event>: [{ command, args?, timeout?, stage?, allowedEffects?, strict? }] } }`. Explicit stage is one of the four lifecycle stages; otherwise map `sessionStart` to `before_run` and `stop` to `after_run`. Convert timeout seconds to integer milliseconds, bounded 1..300000. Command is a direct executable token with explicit `args[]`. | Unmapped events including `beforeShellExecution` and `afterFileEdit` without explicit stage; unsupported `matcher`, `prompt`, `type: "prompt"` and other unrepresentable fields; whitespace or shell metacharacters in command strings and shell binaries. |
| claude | `{ hooks: { <event>: [{ hooks: [{ type: "command", command, args?, timeout?, stage?, allowedEffects?, strict? }] }] } }`. Map `SessionStart` to `before_run` and `Stop` to `after_run`; require an explicit `stage` for `WorktreeCreate`/`WorktreeRemove` or any other event (Claude `WorktreeCreate` replaces creation rather than running post-create, so it is never mapped implicitly). Convert timeout seconds to bounded milliseconds. | Non-command types including `prompt` and `agent`, unmapped events (including `WorktreeCreate`/`WorktreeRemove` without explicit `stage`), matcher-only tool events without explicit stage, unrepresentable fields, shell command strings and wrappers. |
| codex | `{ hooks: { <event>: [{ hooks: [{ type: "command", command, args?, timeout?, stage?, allowedEffects?, strict? }] }] } }`. Map `SessionStart` to `before_run` and `Stop` to `after_run`, or use an explicit stage for `after_create` or `before_remove`. Convert timeout seconds to bounded milliseconds. | Non-command types, unmapped or ambiguous events without an applicable explicit stage, unrepresentable fields, shell command strings and wrappers. |

Explicit stages must be unambiguous; reject more than one binding mapping to the same lifecycle stage with a structured duplicate-stage diagnostic so each stage retains one deterministic binding and flat result. Derive deterministic nonempty `source` values for vendor adapters as `<adapter>:<event>:<index>` (and `native:<stage>` when omitted on native bindings). Emit structured diagnostics identifying adapter, source, binding and reason. Require at least one accepted and one rejected offline fixture per adapter.

### Finalization and execution

`finalizeHookConfig(...)` loads and validates the raw config bytes once at the invocation boundary, computes deterministic SHA-256 `hooksDigest` over those bytes, normalizes all bindings before any stage, and recursively freezes a plain snapshot including the digest, stage records, bindings, args and allowedEffects. A frozen `Map` alone is insufficient. Pass the finalized snapshot through lifecycle entry points and reuse it across stages; do not reread after finalization. Validate supplied snapshots and reject conflicting sources. Existing explicit `hook` invocation and `--run-hooks` gating remain intact; without opt-in there is no load, discovery or execution.

Emit `hooksDigest` in create, hook and retire JSON results when a config is loaded. Support optional `--hooks-digest <64-hex-sha256>` and `hooksDigest` API option on all three commands: compare the loaded raw bytes' digest with the expected startup digest before executing any hook and fail closed on mismatch. This binds separate CLI invocations when the caller passes the emitted digest; the frozen snapshot alone only protects one process. Test multiple CLI processes: commit the hooks file in the primary checkout, run `create` with that file to emit `hooksDigest`, verify an unedited control `hook --stage after_run --hooks-digest <sha256>` against the absolute worktree copy passes, then edit the checked-out worktree copy and assert that `hook --stage after_run --hooks-digest <sha256>` fails closed before execution (verified via a marker file that is never written).

### Verdict policy

Export `evaluateHookVerdict(basePolicy, hookVerdict, { binding, strict, targetPaths })`. `basePolicy` is `{ decision: "allow" | "require_confirmation" | "deny", protectedPaths?: string[], denylist?: string[], reason?: string }`, default `{ decision: "allow" }`. Caller-supplied `targetPaths: string[]` (never taken from hook output, default `[]`) are normalized to POSIX-style canonical paths (`path.posix.normalize` after slash normalization, stripping leading `./`) and checked via exact-path or directory-prefix containment (`within` / `candidate === entry || candidate.startsWith(entry + "/")`) against `basePolicy.protectedPaths` and `basePolicy.denylist`: any `denylist` match imposes a base floor of `deny`, and any `protectedPaths` match imposes a base floor of at least `require_confirmation` (never loosened by hook output). `hookVerdict` is `{ effect: "observe" | "annotate" | "require_confirmation" | "deny", reason?: string, annotations?: string[] }`. Reject `allow`, unknown effects and effects outside binding.allowedEffects fail-closed. Return `{ decision: "allow" | "require_confirmation" | "deny", tightened: boolean, effect, annotations, reasons }`; observe and annotate preserve the effective base decision while confirmation and deny may tighten it.

Only bindings whose allowedEffects includes `annotate`, `require_confirmation` or `deny` parse stdout for a bounded single JSON verdict object (at most 16 KiB), either full stdout JSON or a final `WORKTREE_HOOK_VERDICT <json>` line. Legacy native bindings with no declared allowedEffects, defaulting to `["observe"]`, never interpret stdout as a verdict. Oversized verdict output (`> 16 KiB`) and parseable JSON with an invalid schema or undeclared/invalid effect ALWAYS fail closed regardless of `strict`. With `strict: false`, ONLY missing or unparseable optional verdict output soft-degrades to the non-loosening effective base decision. With `strict: true`, missing or unparseable verdict output also fails closed as deny/thrown error.

For every adapter and regardless of strict, spawn errors including `ENOENT`, timeouts including `ETIMEDOUT`, signals, maxBuffer overruns and nonzero exits always stop the operation. `invokeHook` accepts optional `basePolicy` (default `{ decision: "allow" }`) and `targetPaths` (default `[worktree]` when caller omits `targetPaths`, never taken from hook output). After exit 0 on a verdict-enabled binding, `invokeHook` calls `evaluateHookVerdict(basePolicy, parsedVerdict, { binding, strict: binding.strict, targetPaths })`: effective `deny` throws a structured `HOOK_DENIED` error; `require_confirmation` throws a structured `HOOK_CONFIRMATION_REQUIRED` error with details, stopping the non-interactive CLI stage. Integration tests exercise `invokeHook` and CLI exit for both outcomes, plus oversized output, schema-invalid JSON, path guards (`protectedPaths` -> `require_confirmation`, `denylist` -> `deny`), and failure classes without relaxing the base policy.

## Risks / Trade-offs

- Vendor event and command semantics differ → accept only verified exact equivalents and report unsupported inputs rather than guess or invoke a shell.
- Mutating a frozen Map or reloading between stages could undermine snapshot guarantees → use frozen plain records and test file edits and deletions between stages.
- A soft error could hide an enforcement failure → strict verdict sources fail closed; execution failures always reject and base guards are immutable.
- Existing callers may expect native output shapes → retain backward-compatible results and exercise current fixtures alongside new coverage.

## Migration Plan

Existing opt-in native configurations need no migration. New explicit vendor configurations activate only after validation. If rollout must be reversed, revert the implementation and associated tests as one change; existing native configurations continue using their prior contract. No automatic external configuration or publication is planned.
