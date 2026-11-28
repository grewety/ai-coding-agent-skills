---
metadata_version: 1
artifact: proposal
change: review-receipt-preamble-hotfix-01m8h81t7eb2bb1yme8ddqachw
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/93
---
# Restore Direct-CLI receipt acceptance after a prose preamble

## Why

PR #89 made the first line of a Direct-CLI review response part of the acceptance boundary. The operator reports that Claude Sonnet and Opus sometimes add a brief analysis summary after long reads, causing otherwise valid packet receipts to fail replay.

## What Changes

- Restore terminal framing for the exact five-line Direct-CLI receipt. Permit ordinary prose before the block and preserve strict receipt binding and whole-file proof.
- Align the prompt, regression fixtures, receipt replay and diagnostics requirements, and distributed reviewer version pins with the restored behavior.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `contained-independent-review` permits a prose preamble before the sole terminal receipt and rejects outside verdict lines and trailing text.

## Impact

The hotfix affects the Direct-CLI prompt and parser, focused reviewer and promotion tests, the current contained-review spec, and paired package version references in the marketplace, guides, packaging tests, and routing test. The integrated parent is `c10677904bbfefd2cb9426a47e345fd905bb942a`. Existing frozen evidence continues to replay with its original pin.

## Goal Contract

```openspec-goal-contract
{
  "schemaVersion": 1,
  "outcome": "Restore Direct-CLI admission of a benign prose preamble before the unique terminal review receipt while preserving strict receipt, review identity, workspace and whole-file proof checks.",
  "scope": [
    ".claude-plugin/marketplace.json",
    "README.md",
    "docs/claude-installation.md",
    "docs/claude-reviewer.md",
    "docs/openspec-installation.md",
    "docs/openspec-workflow.md",
    "docs/worker-runtime.md",
    "openspec/specs/contained-independent-review/spec.md",
    "skills/autonomous-ai-agents/autonomous-implementation-review/SKILL.md",
    "skills/autonomous-ai-agents/autonomous-implementation-review/references/review-candidate.md",
    "skills/autonomous-ai-agents/autonomous-implementation-review/scripts/review-admission.mjs",
    "tests/claude-packaging.test.mjs",
    "tests/openspec-metadata.test.mjs",
    "tests/openspec-routing.test.mjs",
    "tests/review-candidate.test.mjs",
    "tests/review-direct.test.mjs"
  ],
  "invariants": [
    "Require one exact BEGIN_REVIEW_RECEIPT and END_REVIEW_RECEIPT marker pair in order, reject duplicate markers including indented marker-only lines, and require the exact five-line frame to end on the final logical line. Preserve the existing terminal newline handling.",
    "Reject any verdict line outside the receipt, including indented lines, and reject all trailing text. Keep strict JSON, duplicate-key rejection, exact session and inventorySha256 binding and verdict and finding validation.",
    "Preserve the exact candidate or planning identity, fresh independent read-only sessions, untouched worktree and export checks and required structured whole-file read verification. Retain verification under original verifier pins for prior sealed attempts.",
    "Use the pinned unmodified Hermes skills-guard-v16 and unmodified negative controls. Preserve scanner and release policy and explicitly disposition matching baseline cautions for local delivery only."
  ],
  "nonGoals": [
    "Any edit to openspec/specs/openspec-integration/spec.md, delivery policy, reviewer packet limits, review transport, proof selection or historic records.",
    "Implementation before exact plan approval and a separate local execution grant, installed-profile changes, branch publication, PR creation, integration or issue closure during planning."
  ],
  "adaptableAssumptions": [
    "Fixture and assertion layout can adapt within the precise allowlist. The operator's observed Claude preamble rate is context."
  ],
  "acceptance": [
    "Focused tests accept ordinary prose followed by a valid bound receipt through admission and offline replay. They reject duplicate or misordered markers, trailing content, and verdict lines before the block even when indented. Existing malformed JSON, binding and coverage controls still pass.",
    "Promote the revised receipt replay and private native-output diagnostics requirements and keep exact historical promotion coverage for the remaining requirements. Set the core skill to 0.27.1 and the paired autonomous-orchestration marketplace bundle to 1.17.1. Synchronize all affected guides and version assertions. Limit the routing test edit to its core skill version assertion.",
    "Run the unmodified negative controls and compare complete built package scans from the exact verified main SHA and the exact candidate with the same unmodified scanner bytes. Require zero new findings and no severity, count or package-verdict increases. Retain the full reports and finding-level diff with explicit unchanged-baseline disposition.",
    "Use the smallest complete packet count under the pinned Direct-CLI verifier; two packets are authorized when needed. Require offline packet feasibility, exact candidate SHA binding for all packets, whole-file proof for every assigned file, and complete acceptance without unresolved findings or waivers."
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
    ],
    [
      "python3",
      "-B",
      "tests/security_scan_test.py"
    ]
  ],
  "localAuthority": {
    "commits": true,
    "stop": "After separate exact approval and local grant, stop at the independently accepted exact local candidate or on scope drift, a failed gate, or exhausted authority. Protected finish requires separate authority."
  },
  "budgets": {
    "minutes": 30,
    "corrections": 3
  }
}
```
