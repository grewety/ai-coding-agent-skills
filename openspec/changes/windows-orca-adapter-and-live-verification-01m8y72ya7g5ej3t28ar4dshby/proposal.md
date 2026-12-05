---
metadata_version: 1
artifact: proposal
change: windows-orca-adapter-and-live-verification-01m8y72ya7g5ej3t28ar4dshby
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/200
---

## Why

Native Windows executable discovery and the Orca 1.4.251 terminal receipt differ from the original adapter fixtures. Discovery can fail with Orca installed, a real send receipt loses the request identity, launch can follow the user's Chat default, and an unconditional TUI idle wait can time out on a terminal without that capability.

## What Changes

- Resolve the selected executable using target-platform path rules and native Windows `Path` and `PATHEXT`, while retaining the Linux screen-reader guard.
- Interpret the nested terminal-send receipt, reconcile each uncertain action with its original identifier, explicitly launch terminal surfaces, and select wait conditions from verified capabilities.
- Update the existing supervision capability, operational guidance, affected package pins and packaging assertions. Retain the bounded native Windows qualification evidence privately during Phase 2.

## Capabilities

### New Capabilities

### Modified Capabilities

- `release-train-supervision`: native Windows discovery, Orca terminal receipt and recovery semantics, capability-gated waits, and bounded host qualification.

## Impact

The optional Supervisor package and its delivery-operations bundle change with their existing guides and tests. The dependency on the cross-OS reliability change is integrated at the planning baseline. The companion wiki adapter runbooks are a separate post-shipment closeout with their own write authority.

## Goal Contract

```openspec-goal-contract
{
  "schemaVersion": 1,
  "outcome": "Fix the verified native-Windows and real-CLI-schema defects in `release-train-supervisor`'s Orca Driver adapter (`orca-driver-adapter.mjs`, originally shipped in [[orca-environment-support-01m8ggsavrc9d1cwypwche2wfr]] with mocked unit fixtures and WSL2-only scope) and execute a bounded live verification pilot on native Windows inside Orca so the advertised Orca integration actually works end-to-end rather than failing at discovery and receipt parsing.",
  "scope": [
    "skills/delivery-operations/release-train-supervisor",
    "skills/delivery-operations/AGENTS.md",
    "docs/delivery-operations.md",
    "docs/openspec-installation.md",
    "docs/claude-installation.md",
    "docs/openspec-workflow.md",
    ".claude-plugin/marketplace.json",
    "README.md",
    "AGENTS.md",
    "openspec/specs/release-train-supervision",
    "tests/orca-environment-support.test.mjs",
    "tests/claude-packaging.test.mjs",
    "tests/well-known-skills.test.mjs"
  ],
  "invariants": [
    "Preserve fail-closed explicit Orca selection, binding verification, SHA-256 request-byte custody, duplicate-launch/send prevention, and Linux screen-reader rejection.",
    "Never silently fall back to Herdr or convert transport `input_accepted` / `turn_started` / `tui-idle` observations into native phase acceptance or governance authority.",
    "Keep all `release-train-supervisor` skill scripts within existing size/file packaging limits and keep tracked files free of machine-local paths or credentials.",
    "Update all `PROJECT.md` `parallel_companions` and packaging/inventory tests in the same change."
  ],
  "nonGoals": [
    "Replacing Herdr or modifying Direct-CLI reviewer worker execution.",
    "Qualifying Orca structured Chat (`--surface chat`), remote paired servers (`--environment`), or Orca same-session independent reviewer workers in this change.",
    "Patching Orca vendor hooks or changing Orca application internals."
  ],
  "adaptableAssumptions": [
    "Preserve caller behavior where it does not conflict with the verified Orca CLI contract. Phase 2 may select the supported bounded wait or fallback for the observed native client and host capabilities."
  ],
  "acceptance": [
    "Native Windows discovery resolves the installed Orca executable and portable discovery keeps Linux, WSL2 and macOS semantics and the Linux screen-reader guard.",
    "Nested Orca 1.4.251 receipts distinguish transport stages and resolve retries only through the original verified request ID. Terminal launch explicitly selects the terminal surface and recovers only through the original verified launch operation ID.",
    "Wait uses verified current-session capability or the applicable exit and timeout fallback, with independent monitoring and native phase authority preserved.",
    "Deterministic adapter and full repository gates pass. Current supervision guidance, existing package and bundle pins, applicable PROJECT.md companion declarations, and inventory assertions agree.",
    "The separately authorized bounded Orca 1.4.251 pilot on native Windows retains private qualification and cleanup evidence for the fresh disposable terminal and explicitly limits any unproved capability to read-only inspection."
  ],
  "gates": [
    [
      "node",
      "--test",
      "tests/orca-environment-support.test.mjs"
    ],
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
    "stop": "Stop at local finish readiness or earlier on scope or invariant drift, uncertainty, expired authority or an unresolvable gate or qualification failure. Live pilot execution requires separate bounded authority."
  },
  "budgets": {
    "minutes": 120,
    "corrections": 2
  }
}
```
