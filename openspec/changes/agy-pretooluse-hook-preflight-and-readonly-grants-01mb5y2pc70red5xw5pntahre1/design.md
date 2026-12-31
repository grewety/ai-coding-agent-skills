---
metadata_version: 1
artifact: design
change: agy-pretooluse-hook-preflight-and-readonly-grants-01mb5y2pc70red5xw5pntahre1
---
# AgY readiness and host review

## Context

observeHost already discovers tools. envProbe and renderOverview own the two passive outputs and wiki-check supplies local doctor checks. Both launch APIs converge on launchCommand, but executeRotation currently supplies only pointer, wikiRoot and core there. prepareHostAgy independently constructs a native environment and writes scratch settings containing four unsupported actions. It inherits global hooks even though it overrides settings.

## Goals / Non-Goals

Prevent known or uncertain approval stalls before launch and explain the decision without exposing configuration. Keep existing adapter selection, terminal verification, A1 Stall Guard, reviewer containment and authorization boundaries. No new CLI switches, hook remediation, active test launch or global installation changes.

## Decisions

### Inspect a bounded snapshot

Keep filesystem and hook inspection in wiki-env-probe-host.mjs. Accept explicit environment, platform and filesystem dependencies. Resolve the effective profile and distinct Windows HOME, deduplicating by canonical identity. Treat unverifiable required roots as indeterminate. For each root inspect only fixed config paths and directly referenced scripts. Distinguish genuine absence from denied access or broken links. Reject traversal, foreign volumes and network paths before access. Check every ancestor with lstat and canonical containment before opening. Reject links, junctions and non-regular leaves before open. Use read-only, nonblocking and O_NOFOLLOW flags where supported, then fstat, compare identity, size and ancestry, read at most 65,536 bytes, recheck for replacement or growth and always close. Where no-follow flags are unavailable require equivalent verified checks. Fail closed on uncertainty, invalid UTF-8 or JSON.

Parse `hooks.json` as a map from hook names to definitions. Reject top-level manifest keys `inherits`, `entries` and `exclude` and flat event arrays at the root. Each definition supports an optional boolean `enabled` (default true) and optional event arrays. PreToolUse and PostToolUse contain groups with an optional string `matcher` and a required `hooks` array of handlers. SessionStart, PreInvocation, PostInvocation and Stop contain handlers directly. Require a string `command`, permit only optional `type: "command"` and finite positive numeric `timeout`, and reject unknown fields throughout.

Validate disabled definitions too. Inspect every PreToolUse handler unless its definition has `enabled: false`, regardless of matcher. Recognize direct literal ask and force_ask decisions in enabled commands or inspected bodies before granting safety. Preserve known blockers even alongside unknown entries. Never follow delegated references. Require an anchored invocation and interpreter-specific full-line grammar. Permit only sh, bash, node or pwsh, optional applicable PowerShell -NoProfile and -File, and one unambiguous canonical in-home script operand with literal ~/ or $HOME/ expansion supported. Reject wrappers, extra operands, &&, ||, semicolons, pipes, backgrounding, redirects, command substitution, backticks, -c, -e, --eval, -Command and -EncodedCommand. Never interpolate shell text.

Allow only blanks, plain comments and optional simple exit 0 or unconditional literal stdout of the two allowed JSON values in the readiness delta. Reject ambiguous quoting, continuations, directives, ask tokens, branches, variables, functions, eval, exec, source, dot-sourcing, delegation, encoding and network operations anywhere. A substring search for ask would miss computed behavior. Use fixed uncertainty codes for unsafe input, invalid schema and unverified commands.

### Reduce findings once per inspection

Keep settings validation and reduction in wiki-env-probe.mjs. Read both documents under the same bounds, validate objects, toolPermission strings, trustedWorkspaces string arrays, allowNonWorkspaceAccess booleans and permission arrays before mode selection. Parse whole rules into action and nonempty scope or global wildcard. Reject unsupported syntax. Match the four Supervisor actions conservatively across applicable scopes, leaving known nonmatches clean. Resolve deny over ask over allow across homes per action. Compare normalized wiki root with explicit trust entries and determine sibling access from resolved project bindings. Never print bindings.

| Finding | Interactive | Zero-touch |
| --- | --- | --- |
| Absent files or keys, disabled or proven safe hooks, no restrictions | ready | ready |
| Explicit hook prompt, strict, winning ask or deny | blocked | blocked |
| Unverifiable input or invalid permission | indeterminate | indeterminate |
| Other explicit non-always-proceed, omitted trust or forbidden sibling access | blocked | ready |

Accumulate all findings before choosing severity. Deduplicate and sort each code set, put the intersection in shared and differences in interactive and zeroTouch, then sort the union for reasons. Count distinct codes. Expose status and readiness booleans per mode and worst status overall. Missing passive binary yields skipped, false readiness flags and empty findings. Reuse just the AgY discovery and evaluation in doctor to avoid running full inventory. Return the same sanitized summary in JSON and report and render one advisory doctor row. Keep raw filesystem exceptions private.

### Enforce at launch construction

Forward the effective environment and wiki context from executeRotation to launchCommand. Check the actual AgY option vector before serializing or returning it, excluding pointer data from flag matching. Only the emitted --dangerously-skip-permissions selects zeroTouch. There is no --add-dir here. The builder rejects with sanitized selected reasons and rotation reports failure before any create, submit, close or cleanup operation. No passive binary shortcut. Preserve unrelated agent behavior.

In scripts/readonly-review-env.mjs check both resolved inherited profiles before scratch writes. Keep the equivalent hook-only implementation local so the portable package never imports repository code. Run matching vectors in both suites to detect drift. Drop grep_search, find_by_name, list_dir and edit_file and assert exact grants and original arguments. Do not apply interactive wiki settings to scratch request-review.

### Isolate every caller

Use per-test synthetic HOME and USERPROFILE and injected filesystem defaults through delivery-operations-fixture.mjs loadWiki and run, including wiki re-exports. Merge partial environment overrides without falling back to real profiles. Explicitly pass synthetic environments to independent subprocesses including supervisor helpers, bootstrap installers, documentation CLI and both rotation CLI suites. Cover briefs, intake, recovery, env-probe, portfolio, wave-train, fleet and main operations paths. Run with a separate synthetic ambient blocking profile and discoverable fake agy. Instrument filesystem access in-process and in children before module loading. Prove the sentinel detects a deliberate synthetic read, then assert zero ambient accesses, unchanged file digests and no execution markers across unrelated callers.

In testRestartCustody replace the short-lived spawnSync and dead.pid with deadPid() selecting a deterministic positive platform-valid candidate confirmed absent by signal zero (ESRCH only). Reject permission failures and live candidates. Preserve both patrols, consumption, exited state, single spend and single attempt assertions.

## Risks / Trade-offs

Static checks can reject benign custom scripts and cannot guarantee later host stability. Report uncertainty without an automatic override. Recheck at each launch. Limit session-rotation.mjs growth from 865 lines by keeping decisions in the probe modules. Change only the scaffold version constant at 45,991 bytes. Keep edited skill scripts under 900 lines and 46,000 bytes, scaffold at most 45,999 bytes, SKILL.md at most 20,400 bytes, package at most 60 files and each projected spec under 38,250 bytes. Verify all boundaries without changing limits or compressing logic.

## Migration and verification

Ship the skill, CLI and plugin pins together with ownership contracts, onboarding, installation, reviewer, workflow and release documentation. Rebuild isolated distributions and verify counts and pins. Rollback restores the prior package set together without touching host profiles. Record local gates separately from authorized three-OS verification. No deployment or live review is part of this draft.
