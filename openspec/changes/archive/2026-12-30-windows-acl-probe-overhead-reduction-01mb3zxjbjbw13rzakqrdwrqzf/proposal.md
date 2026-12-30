---
metadata_version: 1
artifact: proposal
change: windows-acl-probe-overhead-reduction-01mb3zxjbjbw13rzakqrdwrqzf
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/1252
---
# Proposal

## Why

The Windows tick suite took 19m 42s on PR #1247 compared with 36.8s on Linux. Each private record check starts PowerShell, so a single reap can pay startup cost about fourteen times.

## What Changes

- Start one resident reader lazily per Windows module instance and system root. Repeat the complete custody decision for each request.
- Replace the process mock with a scoped transport seam and verify live revocation, restart and exit on isolated fixtures.
- Measure cold launches and elapsed time together and synchronize both portable distributions.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `native-delivery-portability` gains verification requirements for warm ACL changes, reply isolation, child lifetime and launch evidence beyond the existing fresh-read rule.

## Impact

Supervisor and wiki callers retain synchronous checks, record formats and existing prerequisites. Each short-lived CLI process still pays its own first startup. No external runs, retries, publication or finish are authorized.

## Goal Contract

Planning scope is `openspec/changes/windows-acl-probe-overhead-reduction-01mb3zxjbjbw13rzakqrdwrqzf/**`. The implementation scope below excludes the current spec. Only authorized archive may promote the delta.

The repository uses token budget mode (1,000,000 per invocation, 10,000,000 per run, 20,000,000 per change). Standing ceilings are 180 minutes, 12 reviews, four rounds and 20 packets. Three corrections fit after the initial round. These limits confer no grant.

```openspec-goal-contract
{
  "schemaVersion": 1,
  "outcome": "Reduce Windows tick latency by reusing a PowerShell reader while proving live record custody, bounded shutdown and matched native performance.",
  "scope": [
    "skills/delivery-operations/release-train-supervisor/scripts/record-io.mjs",
    "skills/delivery-operations/wiki-delivery-sync/scripts/record-io.mjs",
    "skills/delivery-operations/release-train-supervisor/SKILL.md",
    "skills/delivery-operations/wiki-delivery-sync/SKILL.md",
    "skills/delivery-operations/wiki-delivery-sync/scripts/scaffold.mjs",
    "skills/delivery-operations/AGENTS.md",
    "packages/delivery-wiki-cli/package.json",
    "tests/record-io-containment.test.mjs",
    "tests/wave-train-runner-tick.mjs",
    "tests/delivery-operations.test.mjs",
    "tests/delivery-operations-wave-train.mjs",
    "tests/delivery-operations-env-probe.test.mjs",
    "tests/delivery-operations-portfolio.test.mjs",
    "tests/delivery-operations-supervisor-runner.test.mjs",
    "tests/check-candidate.test.mjs",
    "tests/claude-packaging.test.mjs",
    "tests/well-known-skills.test.mjs",
    "tests/release-notes.test.mjs",
    "tests/wiki-bootstrap-installers.test.mjs",
    "tests/wiki-oss-pr-lifecycle.mjs",
    "tests/documentation.test.mjs",
    "README.md",
    "AGENTS.md",
    "CHANGELOG.md",
    ".claude-plugin/marketplace.json",
    "docs/claude-installation.md",
    "docs/delivery-operations.md",
    "docs/environment-preparation.md",
    "docs/openspec-workflow.md"
  ],
  "invariants": [
    "Recheck every ancestor, optional leaf and current security descriptor on every call. Preserve exact owner and Allow SID sets and fail closed.",
    "Create no process on import or for POSIX probes. Isolate requests and leave zero orphan children after faults or exit.",
    "Keep both record-io.mjs copies byte-identical below 50,000 bytes each with zero new package files. Keep the delivery-operations AGENTS.md at 9,194 bytes."
  ],
  "nonGoals": [
    "Leave pipeline-resolve.mjs, agent-configuration.mjs, runner-tick.mjs, timeout floors, POSIX checks, Git and process identity probes unchanged.",
    "No edits to tests/openspec-metadata.test.mjs or scripts/validate-openspec-metadata.mjs.",
    "No other capabilities, production overrides, installed profile changes or CI scheduling changes."
  ],
  "adaptableAssumptions": [
    "Internal framing, cleanup coordination and fixture layout may evolve within the prescribed worker architecture and security boundaries."
  ],
  "acceptance": [
    "Demonstrate warm revocation, strict principals, reparse rejection, protocol isolation, bounded recovery, clean exit and unchanged lock turnover behavior.",
    "Verify synchronized Supervisor 1.35.0, wiki skill and CLI 1.45.0 and operations bundle 1.62.0 with isolated package and documentation checks.",
    "Before finish prove fewer launches and faster tick tests on matched blacksmith-4vcpu-windows-2025 runs targeting under four minutes and roughly 4–5x speedup. Require per-OS aggregate V8 parity, full hosted tests and build on all three systems and passing Aikido."
  ],
  "gates": [
    [
      "node",
      "--test",
      "tests/record-io-containment.test.mjs",
      "tests/wave-train-runner-tick.mjs",
      "tests/delivery-operations.test.mjs",
      "tests/delivery-operations-env-probe.test.mjs",
      "tests/delivery-operations-portfolio.test.mjs",
      "tests/delivery-operations-supervisor-runner.test.mjs",
      "tests/delivery-operations-supervisor-runner-recovery.test.mjs",
      "tests/delivery-operations-supervisor-runner-boundary.test.mjs",
      "tests/check-candidate.test.mjs",
      "tests/claude-packaging.test.mjs",
      "tests/well-known-skills.test.mjs",
      "tests/release-notes.test.mjs",
      "tests/wiki-bootstrap-installers.test.mjs"
    ],
    [
      "node",
      "--test",
      "tests/documentation.test.mjs"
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
    ],
    [
      "npm",
      "run",
      "check:candidate",
      "--",
      "--base",
      "origin/main",
      "--json"
    ]
  ],
  "localAuthority": {
    "commits": false,
    "stop": "Stop after strict draft validation and private handover. Separate approval and grant required for execution. Hold on custody uncertainty, material drift, failed gates or exhausted bounds."
  },
  "budgets": {
    "minutes": 180,
    "corrections": 3
  }
}
```
