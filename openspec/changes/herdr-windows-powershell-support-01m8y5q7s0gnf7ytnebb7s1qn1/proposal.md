---
metadata_version: 1
artifact: proposal
change: herdr-windows-powershell-support-01m8y5q7s0gnf7ytnebb7s1qn1
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/210
---

## Why

Herdr Desktop on Windows uses the `hc.exe` Core client and named-pipe transport. Standalone `herdr.exe` uses its own attachment and commands. Existing supervision helpers and POSIX examples conflate Windows discovery with standalone Herdr and leave PowerShell prompting and lifecycle behavior unproved.

## What Changes

- Recognize explicitly selected Core and standalone routes. Verify executable discovery, runtime attachment, scope and intended worktree before a fresh launch, then read back the terminal's exact identity and worktree before prompting or acting on that terminal.
- Add native PowerShell examples for supervised launch, prompting, bounded wait, recovery, environment setup and cleanup.
- Establish exact Windows qualification through a separately granted, disposable Core pilot. Retain private evidence and document any unqualified standalone capability or fallback.
- Synchronize the shipped skills, public guides and package assertions.

## Capabilities

### New Capabilities

### Modified Capabilities

- `release-train-supervision`: explicit Herdr runtime selection, fail-closed Windows discovery, native PowerShell delivery and qualification.

## Impact

The two affected skill packages, their marketplace bundles and public guides change together. The existing Windows Orca and cross-OS delivery reliability prerequisites are integrated. Current-spec promotion belongs to delivery after implementation. Companion wiki runbooks and the direct Node SessionStart recap require separate post-shipment authority.

## Goal Contract

```openspec-goal-contract
{
  "schemaVersion": 1,
  "outcome": "Extend and live-verify Herdr supervision support on native Windows (`win32`) running PowerShell (`pwsh`), so operators using Herdr on Windows get the same deterministic, fail-closed Driver launch, prompting, monitoring, and recovery experience that is currently verified only on Linux/POSIX shells.",
  "scope": [
    "skills/delivery-operations/release-train-supervisor",
    "skills/delivery-operations/AGENTS.md",
    "skills/autonomous-ai-agents/autonomous-implementation-review/references/terminal-adapters.md",
    "skills/autonomous-ai-agents/autonomous-implementation-review/scripts/herdr-pane-state.mjs",
    "skills/autonomous-ai-agents/autonomous-implementation-review/scripts/herdr_lifecycle_watch.mjs",
    "skills/autonomous-ai-agents/AGENTS.md",
    "docs/delivery-operations.md",
    "docs/openspec-installation.md",
    "docs/claude-installation.md",
    "docs/claude-reviewer.md",
    "docs/worker-runtime.md",
    "docs/openspec-workflow.md",
    ".claude-plugin/marketplace.json",
    "README.md",
    "AGENTS.md",
    "openspec/specs/release-train-supervision",
    "tests/terminal-adapters.test.mjs",
    "tests/herdr-pane-state.test.mjs",
    "tests/herdr-lifecycle-watch.test.mjs",
    "tests/herdr-selection.test.mjs",
    "tests/delivery-operations.test.mjs",
    "tests/documentation.test.mjs",
    "tests/claude-packaging.test.mjs",
    "tests/well-known-skills.test.mjs"
  ],
  "invariants": [
    "Require explicit adapter selection and fail-closed discovery. Treat HERDR_ENV, HC_SCOPE, HC_TERMINAL_ID and HC_TERMINAL_SOCKET as discovery evidence only. Missing server attachment or ambiguous bindings must produce an actionable diagnostic without adapter substitution, duplicate Drivers or untracked panes.",
    "Preserve verified Linux and macOS Herdr behavior and Orca WSL2/macOS behavior.",
    "Claim Windows PowerShell capabilities only within the exact pinned live verification. Document unproved capabilities as unverified with an explicit fail-closed fallback.",
    "Keep autonomous-implementation-review at its 50-file Hermes cap by editing the existing terminal-adapters reference and Herdr helper scripts in place.",
    "Keep tracked planning, source, tests and documentation free of machine-local paths, usernames, credentials and private host configuration."
  ],
  "nonGoals": [
    "Replacing Herdr or Orca, or patching upstream Herdr binaries or hooks.",
    "Supporting Windows PowerShell 5.1 or cmd.exe. The target shell is PowerShell 7 or later.",
    "Making Herdr mandatory on Windows. Standalone terminals and Orca remain alternatives.",
    "Writing to the companion wiki during this change. Wiki runbook and SessionStart recap alignment is a separately authorized post-shipment action."
  ],
  "adaptableAssumptions": [
    "Use the command shapes and observations qualified for each exact runtime and client. Where a capability cannot be proved, preserve read-only inspection or stop before mutation.",
    "Keep the existing atomic handover as the checkpoint authority. Runtime observations can corroborate identity and delivery without granting phase authority."
  ],
  "acceptance": [
    "Offline fixtures cover native Windows executable overrides and case-insensitive Path/PATHEXT, disjoint runtime discovery, wrong-server diagnostics, ambiguous binding rejection, report-only handovers, literal PowerShell grant quoting and profile noise. Existing portable Herdr and Orca coverage continues to pass.",
    "A separately authorized, bounded, native Windows PowerShell 7+ Herdr Core qualification proves exact-version status/list, disposable launch with the expected cwd, literal dollar sign and USD delivery, wait/read/get readback, checkpoint reconciliation and owned-terminal cleanup. Record pinned versions, outcomes and cleanup privately. Qualify standalone lifecycle if available or clearly document each unverified capability and its fail-closed fallback.",
    "The skills, capability spec, applicable project companion inventory, version pins, and public documentation agree on the verified support boundary. Both affected marketplace bundles and their package assertions remain synchronized, including the 50-file cap."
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
    "commits": true,
    "stop": "Stop at local finish readiness or earlier on scope drift, ambiguity, lost custody, exhausted authority or an unresolvable gate or qualification failure. Live qualification requires a separate bounded grant."
  },
  "budgets": {
    "minutes": 120,
    "corrections": 3
  }
}
```
