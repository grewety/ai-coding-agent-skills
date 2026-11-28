---
metadata_version: 1
artifact: proposal
change: delivery-speed-and-receipt-only-optin-01m8gvt1gk1tz8v96qytqztz0z
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/92
---

## Why

Reviews around #86 and #89 exposed two operational costs. A checkbox-only completion child can break the existing targeted PR-fix path, and reviewer compatibility often requires a full review attempt or operator intervention. The repository also needs explicit prospective Level 1 policy and verified security-scan disposition for the distributed review and delivery skills.

## What Changes

- Replay the exact checkbox-only acceptance edge before reviewing a small PR fix against its actual parent.
- Qualify Claude OAuth for Level 2 and native Grok, Codex and Pi authentication for Level 1. Extend bounded standalone probes to these clients.
- Add the prospective receipt-only marker, verify zero new findings against the pinned main baseline using unmodified Hermes skills-guard-v16, and synchronize package versions and instructions.

## Capabilities

### Modified Capabilities

- `contained-independent-review` extends PR-fix proof, native authentication and synthetic compatibility probes.

## Impact

Affects packaged reviewer and delivery code, task-child and protected finish replay, tests, repository policy and distribution documentation. Openspec integration export is already near its byte limit. All new requirements are in the review capability.

## Goal Contract

```openspec-goal-contract
{
  "schemaVersion": 1,
  "outcome": "Deliver a verified checkbox-child targeted PR-fix path and bounded native reviewer authentication and probes, with prospective receipt-only adoption, baseline-matching Hermes scan disposition and synchronized packages.",
  "scope": [
    ".claude-plugin/marketplace.json",
    "AGENTS.md",
    "README.md",
    "docs/claude-installation.md",
    "docs/claude-reviewer.md",
    "docs/configurable-backends.md",
    "docs/openspec-installation.md",
    "docs/openspec-operator-runbook.md",
    "docs/openspec-operator-tutorial.md",
    "docs/openspec-review-configuration.md",
    "docs/openspec-workflow.md",
    "docs/worker-runtime.md",
    "openspec/specs/contained-independent-review/spec.md",
    "skills/AGENTS.md",
    "skills/autonomous-ai-agents/AGENTS.md",
    "skills/autonomous-ai-agents/autonomous-implementation-review/SKILL.md",
    "skills/autonomous-ai-agents/autonomous-implementation-review/references/review-candidate.md",
    "skills/autonomous-ai-agents/autonomous-implementation-review/scripts/review-admission.mjs",
    "skills/autonomous-ai-agents/autonomous-implementation-review/scripts/review-candidate.mjs",
    "skills/autonomous-ai-agents/autonomous-implementation-review/scripts/review-direct-adapters.mjs",
    "skills/autonomous-ai-agents/autonomous-implementation-review/scripts/review-inputs.mjs",
    "skills/autonomous-ai-agents/autonomous-implementation-review/scripts/review-runtime.mjs",
    "skills/autonomous-ai-agents/autonomous-implementation-review/scripts/review-spend.mjs",
    "skills/autonomous-ai-agents/autonomous-implementation-review/scripts/run-implementer.mjs",
    "skills/software-development/AGENTS.md",
    "skills/software-development/openspec-delivery/SKILL.md",
    "skills/software-development/openspec-delivery/references/delivery-runtime.md",
    "skills/software-development/openspec-delivery/references/guard.md",
    "skills/software-development/openspec-delivery/references/low-touch.md",
    "skills/software-development/openspec-delivery/references/protected-finish.md",
    "skills/software-development/openspec-delivery/scripts/change-guard.mjs",
    "skills/software-development/openspec-delivery/scripts/delivery-cli.mjs",
    "skills/software-development/openspec-delivery/scripts/delivery-status.mjs",
    "skills/software-development/openspec-delivery/scripts/finish-readiness.mjs",
    "skills/software-development/openspec-delivery/scripts/pr-fix-lineage.mjs",
    "skills/software-development/openspec-delivery/scripts/protected-finish.mjs",
    "tests/claude-packaging.test.mjs",
    "tests/item55-pr-fix-lineage.test.mjs",
    "tests/openspec-integration.test.mjs",
    "tests/openspec-metadata.test.mjs",
    "tests/openspec-routing.test.mjs",
    "tests/protected-finish.test.mjs",
    "tests/review-candidate.test.mjs",
    "tests/review-direct-fixture.mjs",
    "tests/review-direct-windows-fixture.cs",
    "tests/review-direct.test.mjs"
  ],
  "invariants": [
    "Bind the verified integrated parent, exact plan and candidate Git identities, proof level, sealed review and gate evidence, and original GitHub check-run provenance. Keep original pinned replay for earlier records.",
    "Preserve fresh independent read-only sessions, scoped disposable copies, process-tree settlement, credential-free offline metadata and replay, and before/after checks for the untouched real worktree and export.",
    "Require complete zero-waiver coverage, conservative impacted postimages and exact gates on the reviewed implementation, accepted checkbox child and final fix head where applicable. Fail closed on every path.",
    "Preserve existing release scanner behavior and negative controls. Never suppress or bypass a Hermes verdict."
  ],
  "nonGoals": [
    "Removing Claude Level 2 whole-file-read support or downgrading any existing frozen plan.",
    "Qualifying agy as an isolated implementer, adding Hermes or hermes-dev to Direct-CLI review, or changing Driver or Supervisor execution roles.",
    "Changing historical plan or receipt bytes, installed profiles, scanner policy, branch protection or external trigger settings."
  ],
  "adaptableAssumptions": [
    "Exact evidence representation and adapter plumbing may evolve within the frozen file list while preserving legacy replay and installed-client checks.",
    "The current native CLI versions and the exact main baseline findings are test inputs. Document verified capabilities and stop if an authorized compatible route cannot be established, the unmodified scanner controls fail, or any new candidate finding remains."
  ],
  "acceptance": [
    "A single targeted fix of 1–3 files on a verified checkbox-only acceptance child uses one fresh targeted delta packet when complete scope and postimages fit. Ambiguous, conflicting or oversized evidence cannot take that route.",
    "Claude OAuth under Level 2 uses the approved native home with both Anthropic credential variables absent and proves structured whole-file reads. Grok under Level 1 can use its approved native home or an explicit XAI_API_KEY. Codex and Pi retain qualified Level 1 host auth.",
    "Offline --probe-check and separately authorized --probe support Claude, Grok, Codex and Pi on eligible proof levels. Each probe uses a fresh one-file synthetic packet with strict 30-second containment, extends no authority and makes no delivery acceptance or qualification claim.",
    "The integrated AGENTS.md marker opts in only future plans. Eligible Grok configurations with packetConcurrency 2 or 3 remain exact-pinned and separately qualified. Preserve the original selected reviewer for this change.",
    "Scan complete packages from the exact verified main baseline and exact candidate using the same unmodified Hermes skills-guard-v16 and pass its unmodified negative controls. Retain both exact reports and a finding-level diff with zero new findings, including no increases in severity or occurrence counts. Explicitly disposition the matching baseline cautions, including required Linux process and environment containment primitives. Matching baseline cautions permit local execution and candidate acceptance. Existing community-install refusals and the publication gate still apply. Update affected skill and marketplace versions, tests and public documentation together.",
    "Promote only the contained-independent-review capability changes. Extend the metadata promotion test to account for the two explicitly superseded requirements and verify all three new delta requirements exactly. Strict validation and the metadata byte-budget test pass with openspec-integration unchanged."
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
    "stop": "Stop at the independently accepted exact local candidate, or on exhausted authority, unresolved evidence or material drift. A separate local execution grant and separately authorized live qualification are required. Protected finish requires its own authority."
  },
  "budgets": {
    "minutes": 30,
    "corrections": 3
  }
}
```
