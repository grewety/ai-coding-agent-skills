---
metadata_version: 1
artifact: design
change: mcode-readonly-reviewer-runbook-01maddqrh6haadh8b5h8d3xb9c
---

## Context

The packaged CLI reference guides operator choices. The current review runners have separate qualification and evidence requirements.

## Goals / Non-Goals

Support cross-family feedback on supplied diffs or limited file reads. Exclude runtime changes, host registration and live setup.

## Decisions

Place the section before Qualification and observations. Only an explicit operator request permits standalone `mcode exec` advice. Keep it outside `host.json`, `review-candidate.mjs` and `run-readonly-review.mjs`. Avoid `mcode exec review` because it selects only uncommitted `local_changes`.

For inline packets use `--mode lightweight --no-ptc` with zero tools. The adapter runbook verifies `--model minimax/MiniMax-M4 --effort medium` and lists `low`, `medium`, `high`, `xhigh` and `max`. Request native strict structured output (`native_strict`) with `--output-format json --output-schema <file>`.

For file context use a dedicated `--profile <name>` with `{"mcpServers":{}}` in `mcp.json`. Set `agents.default.tools: [read, grep, glob]`, `builtinTools: []`, `skills: []` and `sandbox.filesystem.policy.mode: read_only` in `config.yaml`. Set `persona.enabled: false` and `sandbox.enabled: true`. Disable features and memory. In `--mode standard`, `--config` alone still loads the default profile's MCP servers.

Both routes require `--permission smart`. Never use `--permission off` because it permits all tool calls. Never relocate `HOME`, `USERPROFILE`, or `MINIMAX_DATA_DIR` for Token Plan OAuth. With bash excluded, pipe committed `base..head` diffs through `--input -`. On Windows use `mcode.cmd` or `node` with `cli.js` because piping `--input -` into `mcode.ps1` in PowerShell hangs.

Require a clean worktree before and after review. Compare `git status --porcelain` and `git rev-parse HEAD` across the run. Inspect `stream-json` `tool_call` events for unexpected tools and stop on any discrepancy.

Add safety assertions alongside existing portability and discovery checks. Limit root `AGENTS.md` edits to byte-neutral swaps on line 66 (Supervisor 1.24.0 to 1.24.1) and line 107 (delivery-operations 1.40.2 to 1.40.3). Verify zero net change at 30,647 UTF-8 bytes, below the 30,720-byte warning threshold.

## Risks / Trade-offs

The current supervision spec has only 21 bytes to spare. Shorten the wave drift and zero-footprint fork wording in the delta while preserving their requirements and scenario names. Check the projected archive against the 34,000-byte limit.

Config overrides alone can leave default MCP servers active. Require profile isolation and prohibit disabling permissions. Treat all output as advisory. Stop on unsupported controls, scope drift or missing review evidence.
