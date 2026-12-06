---
metadata_version: 1
artifact: design
change: agent-cli-token-and-speed-best-practices-01m938phzze0330znsmndakyep
---

# Design

## Context

The Supervisor already qualifies terminal adapters, binds private prompts to the approved Driver, and checks companion scope before freeze. Wave 4A (#222) shipped targeted-first verification and bounded output for Delivery and Review. Wave 5B makes those practices explicit for Supervisor dispatch and adds portable client guidance.

## Goal Contract

Deliver packaged Supervisor and operator guidance for token-efficient and fast dispatch, iteration, and independent review across all four CLI families, with synchronized executable checks and the existing governance intact.

### Exact scope

- `openspec/changes/agent-cli-token-and-speed-best-practices-01m938phzze0330znsmndakyep/**`
- `openspec/specs/release-train-supervision/spec.md`
- `skills/delivery-operations/release-train-supervisor/**`
- `skills/delivery-operations/AGENTS.md`
- `docs/delivery-operations.md`, `docs/openspec-operator-runbook.md`, `docs/claude-reviewer.md`, `docs/claude-installation.md`, `docs/openspec-workflow.md`
- `tests/delivery-operations.test.mjs`, `tests/documentation.test.mjs`

### Parallel companions

- `.claude-plugin/marketplace.json`, `README.md`, `AGENTS.md`, `tests/claude-packaging.test.mjs`, `tests/well-known-skills.test.mjs`

### Hard invariants and exclusions

- Exclude `skills/software-development/**`, `skills/autonomous-ai-agents/**`, `openspec/specs/openspec-integration/spec.md`, and `openspec/specs/exclusive-worker-runtime/spec.md` to preserve Wave 5A (#229) isolation.
- Keep the Supervisor package at or below 50 files (18 at briefing). Keep the unmodified Hermes scanner result safe with zero added findings. Reuse descriptor-based `record-io.mjs` for any dynamic package file I/O. Keep host paths, usernames, credentials, and profile state out of shipped artifacts.
- Preserve exact input custody, host and adapter qualification, review independence and isolation, fail-closed gates, native task ownership, and separate approval, local execution, and protected finish grants.
- Respect the integrated token ceilings of 1,000,000 per invocation or round, 10,000,000 per run, and 20,000,000 per change, with four rounds and 20 cumulative packets. The brief ceiling is 180 minutes and each phase retains its tighter admitted limits.
- Exclude new runtime dependencies, hardcoded model aliases, deployment, and publication. Phase 2 execution remains a separate decision.

## Decisions

### Dispatch and verification

Reuse the qualified private brief and short-pointer route. Publish four blocks covering Goal, Exact scope_paths and parallel_companions, Constraints and integrated token caps, and Exact verification commands. Aim for 300 characters and cap the TUI trigger at 500 characters subject to any tighter qualified adapter bound. Keep the goal and gates in the brief, and preserve the existing failure path when custody or transport cannot be verified.

Run affected `node --test tests/<file>.test.mjs` checks during TDD. Run the required full gate inventory once per final candidate and repeat affected checks after edits, recapturing required exact-head evidence when the candidate changes. Retain complete command evidence in private files and surface bounded summaries or selected failure lines. Preserve command exit status and log paths.

### Client guidance

Package one reference reached from the Supervisor entrypoint and link it from operator material. Label operator heuristics and Wave 1–4 observations separately from vendor capabilities. Recheck upstream docs and qualify the installed CLI, transport, and controls before using version-dependent features. Model, effort, speed, and execution pins in existing configuration and grants take precedence. Apply the suggested effort and speed controls only where their values are unpinned and the grant authorizes the adjustment.

- **Antigravity CLI (`agy`)** — Use `@` file or directory targeting and Explore → Plan → Execute. Suggest `/compact` around 60–70%, `/btw` for side questions, and `/effort` matched to task complexity where supported. For approved static cross-family audits, retain the pinned tool-denied `--settings` and `--print=` route. On Windows pass argv directly with `shell: false` to avoid the 8,191-character cmd.exe command limit, subject to the qualified prompt limit.
- **Codex CLI (`codex`)** — Use four-block issue-style prompts, focused `apply_patch` edits, and medium effort by default with selective `/fast` only where available and authorized. Document `-c check_for_update_on_startup=false` for qualified autonomous startup. Keep external memory MCPs absent on autonomous worktree Drivers.
- **Claude Code CLI (`claude`)** — Use one task per session, a structured handoff before `/clear`, proactive `/compact <focus>`, and scoped `CLAUDE.md` files under 200 lines as a cache-friendly guideline. Where delegation is authorized, bound subagent returns. Use deterministic `PostToolUse` or `Stop` hooks with the documented exit-2 behavior where appropriate. Prune MCP schemas and keep isolated reviewers at zero MCPs. Document qualified `claude -p --output-format json --allowedTools`, native worktrees, and pinned single-turn receipt-only primary reviewer settings. Preserve the runner's additional containment and tool-denial checks.
- **Grok CLI (`grok`)** — Treat 200K context as a soft operational threshold, bound packets for medium/high reasoning, and use `prompt_cache_key` only where the qualified transport exposes the API field.

Source inputs include [Antigravity CLI best practices](https://antigravity.google/docs/cli/best-practices/), [OpenAI best practices](https://learn.chatgpt.com/guides/best-practices), [Claude Code best practices](https://code.claude.com/docs/en/best-practices), and the [xAI Responses API](https://docs.x.ai/developers/rest-api-reference/inference/responses). Check each product-specific command against the applicable version or pinned local evidence before presenting it as supported. Treat private Wave notes as read-only context and use synthetic public examples.

### Packaging and gates

Synchronize the current spec, owning contracts, operator docs, Supervisor version, and affected marketplace version. Extend existing local tests to check the packaged reference, exact linked guidance, bundle membership, version alignment, and file ceiling. Use synthetic negative fixtures to check the reference for hardcoded model aliases and host-specific paths, identities, credentials, or profile state. Keep discovery and installer probes within their existing release boundary.

During iteration run `node --test tests/delivery-operations.test.mjs tests/documentation.test.mjs tests/claude-packaging.test.mjs tests/well-known-skills.test.mjs`. Capture `npm test`, `npm run build`, `openspec validate --all --strict`, and `npm run validate:openspec -- --require-issue` on the final candidate. Use `npm run test:security` with the separately approved trusted `HERMES_SOURCE` and compatible Python, retaining baseline/candidate reports, scanner pin and negative controls. Require `verdict: safe` and `addedFindings: 0` for Supervisor. Record platform coverage from actual runs only.

## Risks / Trade-offs

Short prompts can hide scope drift if read without the bound brief. Keep existing adapter and companion preflight checks. CLI controls can change between versions. Keep defaults conditional and preserve normal behavior on hosts without the relevant qualification. Full-suite timing can vary across hosts. Report observed results without claiming a speed target without comparable evidence.

## Migration Plan

Ship guidance through the existing optional delivery-operations bundle. Existing frozen plans retain their pinned policy and review settings. Any installed profile update follows separate authorization.
