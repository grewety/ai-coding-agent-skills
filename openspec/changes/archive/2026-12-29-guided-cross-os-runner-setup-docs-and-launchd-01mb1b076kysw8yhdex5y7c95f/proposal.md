---
metadata_version: 1
artifact: proposal
change: guided-cross-os-runner-setup-docs-and-launchd-01mb1b076kysw8yhdex5y7c95f
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/1223
---
# Proposal

## Why

Patrol instructions assume a qualified host and approved inputs. A first-time operator must piece together how to prepare private roots, verify pins and schedule a safe pass. The service preview also lacks a macOS LaunchAgent.

## What Changes

- Publish a linked walkthrough from native checkout through recovery, register it as the 22nd site page and update both site indexes.
- Preview a compilable pipeline, inert grant and host examples, and platform-specific verification and enrollment commands.
- Allow `scaffold --apply <PREVIEW_SHA256>` to create only missing starter files after review. Keep activation separate.
- Extend watchdog templates with launchd and protect detached work across timer runs. Document scaffold and service authority in the shipped Wave-Train reference.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `release-train-pipeline` gains guided setup and safe user timer previews.

## Impact

The optional Supervisor CLI, operator guides, package versions and regression suites change together. Existing setups require no migration. Only the operator can authorize activation or installation.

## Goal Contract

```openspec-goal-contract
{
  "schemaVersion": 1,
  "outcome": "Guide a new operator from a native checkout to one verified Wave-Train patrol and a separately installed user timer on Windows, Linux, WSL2 or macOS.",
  "scope": [
    "docs-lab/guides/wave-train-runner-setup.md",
    "docs-lab/guides/release-train-supervision.md",
    "scripts/build-docs-site.mjs",
    "tests/docs-site.mjs",
    "docs-lab/README.md",
    "docs-lab/message-map.md",
    "docs/delivery-operations.md",
    "docs/environment-preparation.md",
    "docs/claude-installation.md",
    "docs/openspec-workflow.md",
    "README.md",
    "AGENTS.md",
    "CHANGELOG.md",
    ".claude-plugin/marketplace.json",
    "skills/delivery-operations/AGENTS.md",
    "skills/delivery-operations/release-train-supervisor/SKILL.md",
    "skills/delivery-operations/release-train-supervisor/scripts/wave-train-watchdog.mjs",
    "skills/delivery-operations/release-train-supervisor/scripts/wave-train-pipeline.mjs",
    "skills/delivery-operations/release-train-supervisor/references/wave-train.md",
    "openspec/specs/release-train-pipeline/spec.md",
    "tests/documentation.test.mjs",
    "tests/wave-train-watchdog.mjs",
    "tests/claude-packaging.test.mjs",
    "tests/well-known-skills.test.mjs",
    "tests/release-notes.test.mjs",
    "openspec/changes/guided-cross-os-runner-setup-docs-and-launchd-01mb1b076kysw8yhdex5y7c95f"
  ],
  "invariants": [
    "Scaffold and service previews are offline and read-only. No implicit approval, live grant, enrollment, scheduling, dispatch, spend or merge.",
    "Only scaffold --apply <PREVIEW_SHA256> may create the reviewed pipeline.json, expired grant.json template and inert runner-host.mjs in a verified owner-private records root. Reject stale digests, unsafe roots and any existing target. Never approve pins, enroll registry.json or install timers during setup commands.",
    "Keep credentials and host bindings private outside Git. Separate Windows and WSL2 roots and validate starter data through existing schemas.",
    "Preserve standalone digests, composite approvals, configuration custody and runner recovery checks."
  ],
  "nonGoals": [
    "No scheduler execution, real host setup, cross-OS state transfer, guard changes or unrelated capability edits."
  ],
  "adaptableAssumptions": [
    "Adjust example values, rendering helpers and guide layout inside the listed paths while preserving command semantics and package limits."
  ],
  "acceptance": [
    "Compile the starter, verify inert grant and host examples, and test OS-specific pin and enrollment commands without side effects.",
    "Verify exact preview bytes on apply and no writes on refusal. Run tests/wave-train-watchdog.mjs through tests/documentation.test.mjs with unchanged shard calibration.",
    "Verify escaped launchd output and process survival settings, systemd KillMode and Windows overlap protection.",
    "Verify all three entry links, 22 site pages, both indexes, shipped launchd and scaffold guidance, synchronized package pins and all four byte targets."
  ],
  "gates": [
    [
      "node",
      "--test",
      "tests/documentation.test.mjs",
      "tests/claude-packaging.test.mjs",
      "tests/well-known-skills.test.mjs",
      "tests/release-notes.test.mjs"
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
    "stop": "Stop after validated uncommitted drafts and private handover. Implementation needs approval and a separate bounded grant. Protected finish requires separate authority."
  },
  "budgets": {
    "minutes": 120,
    "corrections": 4
  }
}
```

## Review charter

Check the journey on each OS, including malformed inputs, private paths, evidence of explicit approval and recovery under ambiguous ownership. The brief sets 120 minutes, budgetMode "unlimited" and at most 12 reviews. Narrower repository limits remain effective. This draft grants no execution or review spend.
