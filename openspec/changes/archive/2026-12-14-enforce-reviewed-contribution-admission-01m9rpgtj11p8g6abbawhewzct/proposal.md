---
metadata_version: 1
artifact: proposal
change: enforce-reviewed-contribution-admission-01m9rpgtj11p8g6abbawhewzct
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/960
---

## Why

An operator can review one outcome and later dispatch a different one. A source comment, a PR comparison, a brief requirement or an approver rule can change while the lane still says ready. The operator needs to see what changed before any Driver receives a planning request.

## What Changes

Show a review of the proposed requirements, exclusions, sensitive paths, source revision and separate side effects. Record the operator's decision privately. Recheck it for automated and declared manual intake before promotion, wave selection and dispatch. Send only the reviewed outcome and verified provenance to planning. Preserve ordinary maintainer briefs and existing outbound submission rules.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `external-contribution-intake` gains reviewed admission, drift reporting, security acknowledgment and verified planning handoff.

## Impact

Wiki Delivery Sync owns admission and live source checks. Release Train Supervisor owns final preflight and prompt construction before `openspec-propose`. Synchronize both skill versions, the delivery-operations plugin, wiki CLI and scaffold pins, guidance and offline fixtures.

The standalone `skills/delivery-operations/release-train-supervisor/scripts/contribution-admission.mjs` entrypoint handles operator review, decision writes and dispatch checks through the trusted wiki intake library. Existing wiki commands resolve private roots through library options, environment and platform defaults. The shared wiki router and help parser stay unchanged.

The Goal Contract intentionally omits the permitted `skills/software-development/openspec-delivery/references/` path from scope. Admission finishes before `openspec-propose`, so OpenSpec Delivery needs no changes.

Step A ends with one validated plan-only draft commit and private handover. Implementation requires accepted independent charter review, exact Goal-First approval and a separate bounded local grant. The cumulative ceilings are 120 minutes, 4 corrections, 12 reviews and 20 packets. Unlimited budget mode retains integrated token, round and attempt limits.

`delivery-control.mjs` permits only `minutes` and `corrections` in Goal Contract `budgets`, while the root `AGENTS.md` `openspec-low-touch` policy and Goal Contract invariants enforce the 12-review and 20-packet ceilings.

## Goal Contract

<!-- openspec-goal-contract is defined by the single fenced JSON block below. -->
```openspec-goal-contract
{
  "schemaVersion": 1,
  "outcome": "Allow a contribution to reach planning only while the operator's reviewed outcome, source revision and trusted admission policy still match at promotion and dispatch.",
  "scope": [
    "skills/delivery-operations/wiki-delivery-sync/scripts/wiki-contribution-intake.mjs",
    "skills/delivery-operations/wiki-delivery-sync/scripts/wiki-issue-intake.mjs",
    "skills/delivery-operations/wiki-delivery-sync/scripts/wiki-briefs.mjs",
    "skills/delivery-operations/wiki-delivery-sync/scripts/wiki-wave.mjs",
    "skills/delivery-operations/wiki-delivery-sync/scripts/wiki-check.mjs",
    "skills/delivery-operations/wiki-delivery-sync/scripts/scaffold.mjs",
    "skills/delivery-operations/wiki-delivery-sync/SKILL.md",
    "skills/delivery-operations/release-train-supervisor/SKILL.md",
    "skills/delivery-operations/release-train-supervisor/scripts",
    "skills/delivery-operations/release-train-supervisor/references",
    "skills/delivery-operations/AGENTS.md",
    "docs/delivery-operations.md",
    "docs/environment-preparation.md",
    "docs/claude-installation.md",
    "docs/openspec-workflow.md",
    "README.md",
    "AGENTS.md",
    "CHANGELOG.md",
    ".claude-plugin/marketplace.json",
    "packages/delivery-wiki-cli/package.json",
    "tests/wiki-issue-intake.mjs",
    "tests/delivery-operations-briefs.test.mjs",
    "tests/delivery-operations-supervisor.test.mjs",
    "tests/delivery-operations.test.mjs",
    "tests/delivery-operations-wave-train.mjs",
    "tests/wiki-bootstrap-installers.test.mjs",
    "tests/claude-packaging.test.mjs",
    "tests/well-known-skills.test.mjs",
    "tests/release-notes.test.mjs",
    "tests/documentation.test.mjs"
  ],
  "invariants": [
    "Only trusted code under pre-existing policy may authorize transitions. Preserve ADR 006 actor, freshness, hold and source_issue_sha256 checks. Outcome approval grants no side effects.",
    "Never execute contributed code or pass raw contribution text, analyst prose or unreviewed directives to privileged prompts. Preserve private evidence and separate phase grants.",
    "Preserve ordinary non-intake briefs. Fail closed on ambiguous external provenance, unavailable evidence, revocation or security review gaps.",
    "Retain 40 wiki package files, wiki SKILL.md at most 20400 UTF-8 bytes and affected scripts below 46000 bytes. Keep fixtures offline without credentials or machine-local paths.",
    "Respect 120 minutes, 4 corrections, 12 reviews and 20 packets cumulatively with integrated token, round and attempt ceilings."
  ],
  "nonGoals": [
    "No OpenSpec Delivery, core bundle, current spec or CI changes. No new test suites, dependencies, live launches, profile edits, publication or integration."
  ],
  "adaptableAssumptions": [
    "Existing issue readiness and generic prompt transport can be extended with a shared trusted preflight. Private record layout and presentation may evolve within the approved scope."
  ],
  "acceptance": [
    "Show requirements, exclusions, sensitive areas, source revision and separate side effects. Bind evidence_sha256, reviewed_brief_sha256 including any analysis_sha256, and admission_policy_sha256. Block changed inputs with field-level differences at brief-move, wave-plan and final dispatch.",
    "Exercise issue edits, selected comment edits, PR merge-base drift, changed requirements and policy, offline uncertainty, actor mismatch, missing pins, holds, revoked decisions and manual origin gaps. Preserve legacy non-intake behavior.",
    "Require explicit security acknowledgment for sensitive scope or candidate paths. Verify selected Hermes profile bindings afresh and refuse drift. Prove an unchanged authorized fixture reaches planning with only reviewed fields and provenance.",
    "Synchronize both skills, delivery-operations bundle, CLI, scaffold, documentation and existing offline suites. Verify inventory and byte limits, pass all gates and require independent exact-candidate acceptance."
  ],
  "gates": [
    [
      "node",
      "--test",
      "tests/delivery-operations-briefs.test.mjs",
      "tests/delivery-operations-supervisor.test.mjs",
      "tests/delivery-operations.test.mjs",
      "tests/wiki-bootstrap-installers.test.mjs",
      "tests/claude-packaging.test.mjs",
      "tests/well-known-skills.test.mjs",
      "tests/release-notes.test.mjs",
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
    "commits": true,
    "stop": "After separate approval and bounded grant, stop at local finish readiness or earlier on scope drift, uncertain custody, missing evidence, governance decisions or exhausted limits."
  },
  "budgets": {
    "minutes": 120,
    "corrections": 4
  }
}
```
