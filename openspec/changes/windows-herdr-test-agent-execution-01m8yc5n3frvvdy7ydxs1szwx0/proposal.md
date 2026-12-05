---
metadata_version: 1
artifact: proposal
change: windows-herdr-test-agent-execution-01m8yc5n3frvvdy7ydxs1szwx0
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/217
---

# Proposal

## Why

Windows Herdr Core now supports qualified terminal transport for Driver supervision. Driver and implementer panes need verified worktree binding, and agent smoke tests need strict scratch isolation. Both need bounded observation, evidence and teardown.

## What Changes

- Add explicit regular and test profiles for PowerShell 7+ in the Supervisor package. The regular profile uses approved linked worktrees and approved agent state. The test profile owns its Herdr session, checkout and client state.
- Cover integrated and plain-terminal agent lifecycles, with qualification limited to exact runtime and agent combinations supported by retained live evidence.
- Document and test profile isolation, literal prompt delivery, bounded observation, and cleanup, including partial launch and timeout cases.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `release-train-supervision`: Add worktree-bound regular multiplexing and isolated test execution on Windows Herdr Core.

## Impact

Update the Supervisor package, current release-train supervision spec, approved documentation and packaging companions, and targeted fixtures. Existing Linux and macOS supervision and Orca routes keep their current contracts. Live qualification requires a separate bounded grant. Wiki alignment is queued for separately authorized closeout.

## Goal Contract

```openspec-goal-contract
{
  "schemaVersion": 1,
  "outcome": "Enable repeatable, first-class execution of AI coding agents (`codex`, `claude`, `agy`, `grok`, `hermes`) inside Herdr on native Windows (`win32` + PowerShell `pwsh`) for **both regular multiplexing (e.g., running live Drivers and implementer panes in real worktrees) and isolated testing**—so operators, Supervisors, and test suites can launch, prompt, observe, capture evidence from, and cleanly tear down live AI agent runs inside Windows Herdr Core (`hc.exe 0.1.23+`) terminals without interfering with unrelated sessions, focus, or concurrent runtimes.",
  "scope": [
    "skills/delivery-operations/release-train-supervisor",
    "skills/delivery-operations/AGENTS.md",
    "docs/delivery-operations.md",
    "docs/worker-runtime.md",
    "docs/openspec-installation.md",
    "docs/claude-installation.md",
    "docs/claude-reviewer.md",
    "docs/openspec-workflow.md",
    ".claude-plugin/marketplace.json",
    "README.md",
    "AGENTS.md",
    "openspec/specs/release-train-supervision",
    "tests/herdr-selection.test.mjs",
    "tests/delivery-operations.test.mjs",
    "tests/claude-packaging.test.mjs",
    "tests/well-known-skills.test.mjs"
  ],
  "invariants": [
    "**Explicit profile separation (`regular` vs. `test`):** `test` profile runs inside Windows Herdr MUST enforce strict scratch clone/worktree, records/cache, and agent-home isolation (never mutating the operator's active checkout, live wiki state, or personal agent profiles); `regular` profile runs MUST explicitly bind to an operator-approved linked worktree + retained terminal identity (`coreId`, `address`, `created_ms`, `pid`, `dev:ino`) and never touch unrelated terminals or call `hc server stop`/`restart`.",
    "**Explicit adapter selection & fail-closed preflight:** Never silently fall back from Herdr to Orca or bare shells when Herdr server attachment is unavailable (`server_not_running` or ambiguous `HERDR_ENV=1` + Core pipe), and never spawn duplicate/untracked terminals on ambiguous transport errors.",
    "**Bounded execution & guaranteed owned-terminal teardown:** Every live wait MUST set an explicit timeout (`--timeout <seconds|ms>` plus outer timeout floor), and teardown MUST close only the owned Herdr terminal/tab (plus scratch state in `test` mode) even when the agent fails or times out.",
    "**Truthful per-agent qualification:** Only advertise an AI agent CLI (`codex`, `claude`, `agy`, `grok`, `hermes`) as live-verified for Windows Herdr execution after a pinned live run proves launch, prompt delivery, observation, and cleanup; mark unverified agents explicitly as unqualified or plain-terminal fallback.",
    "**Packaging & public-repo hygiene:** Keep `autonomous-implementation-review` untouched (strictly within its 50-file packaging cap in `tests/well-known-skills.test.mjs`), keep `release-train-supervisor` within packaging limits, and keep all tracked files free of machine-local paths, usernames, credentials, and private host configs."
  ],
  "nonGoals": [
    "Replacing the repository's fast offline Node test suite (`npm test`) with live LLM/agent runs in default CI (live Windows Herdr agent tests remain explicit opt-in / bounded qualification runs).",
    "Patching upstream Herdr Windows binaries, ConPTY internals, or vendor agent hooks.",
    "Supporting legacy Windows PowerShell 5.1 or `cmd.exe` (`pwsh` 7+ is the target shell).",
    "Companion wiki synchronization requires separate closeout authority.",
    "Preserve the autonomous implementation review and software development skill packages, CI workflows, and non-Herdr test suites outside the approved companion paths.",
    "Direct implementer-runtime integration in the autonomous review package is deferred to its own change."
  ],
  "adaptableAssumptions": [
    "Use the exact qualified Herdr and native client capabilities observed at execution. Keep unproved or unavailable combinations unqualified."
  ],
  "acceptance": [
    "Deliver explicit regular and test Windows Herdr Core profiles with a shared lifecycle. Bind regular runs to approved linked worktrees and existing authorized state. Enforce private runtime, checkout and agent state for testing.",
    "Exercise both profile boundaries, ownership checks, preflight, lifecycle routing, noisy output and teardown with deterministic cross-platform fixtures.",
    "Under separate bounded authority, qualify both Windows Herdr Core profiles with exact-version end-to-end live evidence across a recognized agent and a second client using a plain-terminal or detached route. Mark other combinations unqualified.",
    "Synchronize the approved package, specification, documentation, and packaging companions, and queue wiki closeout."
  ],
  "gates": [
    [
      "npm",
      "test"
    ],
    [
      "npm",
      "run",
      "build"
    ],
    [
      "openspec",
      "validate",
      "--all",
      "--strict"
    ],
    [
      "npm",
      "run",
      "validate:openspec",
      "--",
      "--require-issue"
    ]
  ],
  "localAuthority": {
    "stop": "Stop at local candidate readiness. External qualification and protected finish require their own grants.",
    "commits": true
  },
  "budgets": {
    "minutes": 120,
    "corrections": 3
  }
}
```
