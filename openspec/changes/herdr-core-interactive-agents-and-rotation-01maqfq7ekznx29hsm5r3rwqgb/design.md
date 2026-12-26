---
metadata_version: 1
artifact: design
change: herdr-core-interactive-agents-and-rotation-01maqfq7ekznx29hsm5r3rwqgb
---
# Design

## Context

`session-rotation.mjs` plans and publishes a compact handover before dispatch and observes the successor through an adapter-specific terminal command. Its Herdr path currently splits a standalone pane and types a command string. The Windows launcher, `herdr-windows-run.mjs`, already calls Core with argv and binds terminal identity, worktree and attempt before observation or teardown. The Core CLI supports repeatable labels and an independent successor lifetime.

## Goals / Non-Goals

Use the existing checked launch and handover entry points, preserve their admissibility and cleanup guards, and keep each portable package usable when installed by itself. Use the existing Core API and existing synthetic fixture entry points. Live host qualification remains a separately authorized check.

## Decisions

### Runtime and launch

Keep the existing Orca and standalone branches. Add a Core branch to the rotation CLI and dry-run preview. Resolve runtime by explicit adapter plus verified attachment, or by exactly one verified supported runtime when discovery is used. Treat process environment as a hint and reject ambiguity or malformed attachment evidence before launching. Preserve the established Orca and standalone paths when unambiguous. A stopped standalone server is never a proxy for Core.

Use direct `hc run` argv with background and quiet controls, the intended cwd, a handle suitable for exact reinspection, and `--outlive-parent` for rotation. Use fresh interactive `codex --no-daemon -c tui.notifications=false`, `claude`, or `agy` with the short handover pointer through the supported initial prompt route. The existing command-string route is specific to the older adapters. Shell wrappers and log redirection prevent Core from tracking the real foreground agent and obscure its screen. Keep the Windows regular profile's separately verified literal prompt transport and its existing ownership and cleanup rules. Clarify interactive Driver commands in `references/herdr.md` for both hosts and scope plain exec to read-only review or bounded diagnostic probes.

### Space and evidence

Resolve the explicit `--space` override before inherited `labels["herdr.space"]`. Read the current terminal through `hc get <HC_TERMINAL_ID> --json` on the selected attachment. On Windows, expose the equivalent explicit space selector in the regular launch request. Carry the caller's verified `ovis.workspace` when the target space matches the verified caller space. A differing override or an override without a verified caller space supplies only the explicit `herdr.space`. An absent caller or verified unlabeled caller without an override uses native placement. A present caller identifier whose lookup fails or cannot prove its identity blocks launch unless an explicit space override and a separately verified attachment allow dispatch. With that fallback, use only the explicit space label and skip automatic cleanup. Keep isolation for the test profile. Keep tab/seen labels local to the source terminal.

Capture identity from launch and verify through `hc get`. Require a live recognized non-shell agent, no explicit first-message failure, and matching resolved space. Use bounded `hc wait` or polling with `hc get` and `hc read`; require working status or fresh output for the current turn. Wait or prompt delivery alone is insufficient. Report unverified spin-up with the attempted launch identity and exact successor handle when available. Keep both terminals available and reconcile that launch by readback before retrying. Check successful independent lifetime from the issued launch and bind all evidence to the exact successor handle.

Use `hc ls --json` to discover earlier Supervisor terminals after successful verification. Re-read each exact handle and require identity, canonical wiki root, Supervisor naming or labels and matching target space when resolved. Require retired or exited evidence, or an idle state with independent proof of released wave custody. Exclude the caller and successor, all Driver or operator terminals, and entries with unknown scope or changed identity before any kill/remove action. Recheck ownership around settlement. When no target space is resolved, only candidates with no `herdr.space` in exact readback are eligible, subject to all the same ownership checks and the ability to exclude the caller. The caller consumes the verified result before transferring custody and retiring its own terminal.

### Readiness and diagnostics

Give all three invocations (full JSON, pointer and readiness diagnosis) one bounded budget policy derived from the verified selected-project count. Include the four sequential 15-second checks per project plus overhead. Derive or bound the count before the call, including `all`, from the same bound repository inventory used for planning. Keep shorter deadlines for unrelated subprocesses. Classify `ETIMEDOUT` before using stderr or the spawn error message. Format the subcommand and effective `timeoutMs` directly to avoid leaking the child executable path. Preserve useful sanitized diagnostics for other failures.

## Risks / Trade-offs

- Runtime availability and shell environment can disagree. Require an exact attached runtime, with independent verification before mutation.
- Missing or stale Core status can make an otherwise healthy terminal unverified. Keep the predecessor available until bounded positive evidence is visible.
- A larger all-project budget delays a true readiness timeout. Use the selected-project count and an explicit overhead allowance and report the bound that was applied.
- Platform and client differences can change launch/readback behavior. Exercise the argv and metadata contract in isolated fixtures and claim live behavior only after a separately authorized exact-host check.

## Migration Plan

Distribute updated complete wiki sync and Supervisor packages together with the affected CLI version, marketplace bundle, inventories and guidance. Existing adapter invocations retain their qualified behavior. Drivers and Supervisor operators on Core can select the documented Core route after verifying attachment. Roll back by restoring the prior complete package versions and preserving terminal custody.

The package companions include both canonical `SKILL.md` files, the wiki scaffolder, `skills/delivery-operations/AGENTS.md`, `packages/delivery-wiki-cli/package.json` and `.claude-plugin/marketplace.json`. Synchronize `CHANGELOG.md`, `README.md`, root `AGENTS.md`, `docs/environment-preparation.md`, `docs/claude-installation.md`, `docs/delivery-operations.md` and `docs/openspec-workflow.md`. Run the affected delivery operations, `claude-packaging`, `well-known-skills`, `wiki-bootstrap-installers`, `release-notes` and documentation tests against the updated inventory.
