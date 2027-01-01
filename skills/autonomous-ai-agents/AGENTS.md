# Autonomous-agent skills

Run `npm run check:candidate -- --base origin/main --json` before review.
Use the [catalog](../../.claude-plugin/marketplace.json) for versions and [limits](../../scripts/limits.json) for budgets.
- Always verify the [orchestration module boundaries](../../docs/worker-runtime.md#orchestration-module-ownership) and [reviewer safeguards](../../docs/claude-reviewer.md#reviewer-implementation-safeguards).
- Ask first before reservation, terminal input or live qualification.
- Reviews and worker results grant no writes.

## Purpose

Own portable implementation, independent review and safe Herdr pane selection.

Linux/WSL2 and macOS support explicit Core inspection with Unix socket and physical directory readback. Only separately qualified Linux Codex assignments may launch through POSIX Core. Keep lifecycle unqualified and bind private delivery and Linux settlement to the original terminal.

On native Windows the Herdr helpers require explicit runtime selection. Core inspection verifies the runtime, worktree and terminal before and after the frame read. It leaves native agent lifecycle unclassified pending exact-client qualification.

## Local Contracts

- Limit Linux probe grace to successful help and version exits.

- At review, check phase limits, candidate and packet bindings against the private recovery journal. Keep `operator-recovery.mjs` byte-identical with delivery.

- For charter amendments, follow [portable replay and package pinning](autonomous-implementation-review/references/worker-handoff.md#one-authorized-successor).

- Report exact unsupported pilot predicates before dispatch or review export exposure. Preserve frozen bindings and sealed offline replay.

- Portable core work follows `references/worker-handoff.md` without Hermes or Herdr. Delivery owns integrated-parent policy, contributor-contract alignment and continuation; qualified terminal adapters (`hermes`, `claude-code`, `codex`, `grok-build`) in `references/terminal-adapters.md` and `scripts/terminal-adapters.mjs` own native worker processes, non-argv prompt transport, process supervision and same-session interaction. Core artifact checks require independently retained request/runtime bindings and protected publisher roots; they never grant worker writes or qualification. With `replacementReadiness` verified, `resolveLegacyRouteRequest` retires `code-tab-phase-roles` and operator-selected Herdr pane dispatch (`status: "retired-route"`), without fallback or `.claude/agents` edits.

- The exclusive worker runtime requires separate exact qualification of the runtime and both roles. It retains assignment and physical slot ownership until authorized release with original process-tree settlement. Bootstrap and synthetic fixture evidence cannot qualify the candidate. The orchestration package owns launch and recovery observations. Delivery owns task order, exact candidate gates, independent acceptance and Git.
- The Antigravity implementer is explicit and single-worker. `implementer-sandbox.mjs` owns the pinned Bubblewrap boundary and native file tool policy. Recheck the exact workspace and allowlist after original process settlement. Keep Codex as the default and preserve original frozen package pins.
- The Windows Core implementer is explicit and single-worker. The implementer supervisor owns terminal and request custody, native Windows Job settlement, and ownership-bound removal. The passive Herdr watcher keeps its existing lifecycle classification. Preserve historical runtime inventories.

- Use distinct goal-named implementation and review sessions. Review is read-only. Roles may share a qualified client and model sequentially unless policy sets `requireDistinctModels: true`.
- Exclude paid Claude failover from probes and cross-critique. Seal quota proof and reserve USD before key access.
- Bind optional cross-critique to independent sealed receipts and one shared ledger. Bind annotated-diff-v1 citations to packet anchors and review-local conventions to verified Git blobs.
- `scripts/review-dispatch.mjs` gives advisory results only. Require exact inputs, qualified read-only clients and external output.
- Candidate second opinions require opt-in, three distinct model families, paired evidence and one reservation for both launches.
- Keep the qualified Direct-CLI route. Qualify Orca same-session worker interaction separately. Environment hints grant no qualification.
- Never infer autonomous commit authority or a pane selection from labels, focus, or agent identity.
- Planning-only requests end after design. Plan approval is required but grants no reservation or dispatch.
- Explicit launch selection or an answered form precedes reservation and every pane mutation on the retained Herdr interaction surface; a timeout is not consent. The helper validates supplied evidence, not its authenticity or future liveness.
- Assignments selecting terminal execution use a qualified terminal adapter (`hermes`, `claude-code`, `codex`, `grok-build`). `HERDR_ENV` neither selects nor forces a role transport; Herdr remains available as the prequalified same-session human-input fallback (`references/terminal-adapters.md#herdr`, `references/terminal-adapters.md#lifecycle-watch`). `delegate_task` is research-only and never substitutes for session-scoped role execution. Requests for `code-tab-phase-roles` (`references/terminal-adapters.md#claude-code-roles`) or operator-selected Herdr pane dispatch stop at `resolveLegacyRouteRequest` with `status: "retired-route"`.
- The helper accepts Herdr pane-list JSON and optional operator-selection evidence; it must not control panes or send input.
- For explicitly adopted OpenSpec scope, the Driver uses `openspec-delivery` and owns one authorized native change in its isolated worktree. Assignments selecting terminal execution follow `references/terminal-adapters.md#openspec`. Exclusive-runtime assignments use the qualified `codex` or `agy` route in `scripts/run-implementer.mjs`, with original sealed settlement and exact-path output verification before candidate gates. GitHub issues and pull requests document and review. Native tasks track progress.
- The Driver is the sole Git and `tasks.md` writer. A selected sub-worker does not stage, commit, integrate, retire checkouts, or edit `tasks.md`; stock apply checkbox writes stay mediated. Keep command protocols in the integration skill.
- The Driver makes authorized source and prerequisite fixes directly unless an explicitly selected sub-worker owns that work. Preserve original role bindings for earlier frozen plans and honor operator stops.
- Effective identity is verified at launch via `resolveRoleConfiguration` without reading credentials or mutating global defaults; Hermes profiles are prepared offline via `references/terminal-adapters.md#profile-preparation` and `verifyHermesProfilePreparation` (never by injecting live `/busy`, `/model`, or `/status` commands into a pane).
- Keep external tool and model references as prerequisites, not bundled dependencies.
- Every iteration-cap handoff must pass delivery's `workerContinuationDecision` before dispatch, including retained legacy procedures and their additional approval gates. Only one fresh bounded same-role continuation per group/native task is allowed; a second cap stops. Never split, relabel or change sessions to reset the allowance. Preserve the capped session and complete retained history; no result, goal restart or budget increase bypasses the decision.
- Bound discovery and reuse valid evidence. Qualified terminal adapters launch workers directly and publish sealed attempt handoffs (`worker-handoff.mjs`); `herdr-pane-dispatch` is retired via `resolveLegacyRouteRequest`. When `herdr_lifecycle_watch.mjs` observes a Herdr fallback or retained surface, it reads `agent get` for identity and `agent read --source detection` for live activity, records one terminal outcome, and never sends input or starts another goal. Unreadable in-flight repaint frames retry up to `--unknown-tolerance` consecutive samples with a bounded frame excerpt; ambiguous visible input stops at once, and one `inconclusive` receipt may resume once with `--resume-from`. Source changes do not authorize installed-profile updates.

## Verification

Probe exact mounts and sibling denial in a synthetic home.
Keep discovery and setup CLI guards byte-identical with OpenSpec Delivery. Test direct invocation via symlink or junction.
Run `npm test` and `npm run build`. Verify inventory, script sizes and reviewer character count.

Confirm the generated package advertises
`SKILL.md`, `references/worker-handoff.md`, `references/terminal-adapters.md`,
`scripts/orchestration-core.mjs`,
`scripts/terminal-adapters.mjs`, `scripts/worker-handoff.mjs`, `scripts/herdr_panes.py`,
`scripts/herdr_lifecycle_watch.mjs`, `scripts/herdr-pane-state.mjs`,
`scripts/adapter-qualification.mjs`, `scripts/agent-configuration.mjs`,
`scripts/agent-discovery.mjs`, `scripts/agent-role-adapters.mjs`,
`scripts/agent-role-config.mjs`, `scripts/agent-setup.mjs`,
`scripts/detect-agents.mjs`, `scripts/role-config.mjs`,
`scripts/runtime-version.mjs`, and `scripts/setup.mjs`.

Verify nine skills and four bundles. Compare the implementer CLI, runtime
helpers, references and Direct-CLI reviewer byte for byte across the skill
and orchestration bundle. Test offline admission and containment with
fixtures. Live package qualification requires a separate grant for the
exact runtime, authority and export inputs.

Parent contract: `../AGENTS.md`.
