---
metadata_version: 1
artifact: proposal
change: delivery-speed-ci-and-review-reliability-01m92f85zz6rpfzeq1rfh8yb6g
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/198
---

# Delivery Speed and Review Reliability Improvements

## Why

Wave 1 exposed avoidable review and polling retries during cross-OS delivery. Candidate review rounds can exhaust their cumulative packet allowance despite remaining spend authority, and valid operator handoffs can fail on token accounting, shell configuration, or Windows CLI discovery.

## What Changes

- Size the prospective review ledger for two multi-packet rounds and let verified signed extensions raise the cumulative packet allowance within the applicable integrated ceiling.
- Restore token-mode brief continuation and bind reviewer admission to the resolved trusted environment across benign shell differences.
- Discover validated Windows command shims, enforce command denial on the qualified static-only AgY delta route, and align PR watch repository selection and help.
- Exercise the affected regression and package checks and synchronize the mechanical companions.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `contained-independent-review` covers cumulative packet allowance, resolved roots, and static-only AgY command denial.
- `openspec-planning-and-freeze` covers brief continuation under token accounting.
- `delivery-preflight-and-parity` covers native Windows discovery and explicit PR repository selection.

## Impact

The two delivery packages, focused regressions, and affected distribution guides and version assertions are in scope. Historical plans, ledger records, and review receipts retain their original verified semantics. Phase 1 covers only validated planning, independent charter review, and a single local plan-only commit for issue #198. Implementation requires matching approval and a separate bounded local grant. Protected finish and any publication require separate authority.

## Goal Contract

```openspec-goal-contract
{
  "schemaVersion": 1,
  "outcome": "Eliminate the highest-friction delivery-control-plane and independent-review reliability bugs empirically observed during Wave 1 ([[cross-os-reliability-and-parallel-multi-operator-git-01m8y9jkqq5ex031d0gff059ed]], #194 / PR #195 / PR #196) inside `openspec-delivery` and `autonomous-implementation-review`—specifically multi-round review `maxPackets` exhaustion, token-mode `brief-continue` failures, shell-dependent `environmentRootsSha256` admission mismatches, native Windows `detect-agents.mjs` `.ps1`/`.cmd` shim blind spots, and `agy` read-only review / `pr-watch` CLI ergonomics—so future delivery waves run faster with fewer avoidable retries and zero unnecessary operator interrupts.",
  "scope": [
    "skills/software-development/openspec-delivery",
    "skills/autonomous-ai-agents/autonomous-implementation-review",
    "skills/software-development/AGENTS.md",
    "skills/autonomous-ai-agents/AGENTS.md",
    "docs/delivery-operations.md",
    "docs/openspec-workflow.md",
    "docs/claude-reviewer.md",
    "docs/worker-runtime.md",
    "docs/openspec-installation.md",
    "docs/claude-installation.md",
    ".claude-plugin/marketplace.json",
    "README.md",
    "AGENTS.md",
    "tests/low-touch-review.test.mjs",
    "tests/low-touch-delivery.test.mjs",
    "tests/review-direct.test.mjs",
    "tests/agent-setup.test.mjs",
    "tests/pr-watch.test.mjs",
    "tests/claude-packaging.test.mjs",
    "tests/well-known-skills.test.mjs"
  ],
  "invariants": [
    "**Zero weakening of security, custody, or budget fail-closed guards:** Review ledger signatures, extension-grant verification, `environmentRootsSha256` root pinning, and executable trust verification must remain strictly fail-closed.",
    "**50-file Hermes package cap & byte-identity:** `openspec-delivery` and `autonomous-implementation-review` stay `<= 50` files (`autonomous-implementation-review` currently at 50/50—edit existing files in place, do not add new files), shared scripts remain byte-identical, and Hermes `skills-guard` produces `addedFindings: 0`.",
    "**Public-repo hygiene:** Keep all tracked files free of machine-local paths, usernames, and private host configs."
  ],
  "nonGoals": [
    "CI workflow deduplication or `scripts/check-skill-security.py` `HERMES_SOURCE` `sys.path` fix (split into [[ci-efficiency-and-security-scanner-reliability-01m92hftve4qtptd0c239q9d3n]]).",
    "`wiki-delivery-sync` Windows 8.3 `scaffold.mjs` canonicalization or offline `doctor` reporting (split into [[wiki-delivery-sync-windows-and-doctor-reliability-01m92hfvyddzkjtesx1hrhjrhw]]).",
    "Fixing the 136 pre-existing legacy Windows + 1 macOS test-suite portability failures or graduating `windows-latest`/`macos-latest` from `--portable` to full `npm test` (tracked in [[legacy-test-suite-windows-macos-portability-01m90qxq5yq8qrjmskk1g3w1m9]]).",
    "Modifying Orca or Herdr native Windows terminal adapters (tracked in [[windows-orca-adapter-and-live-verification-01m8y72ya7g5ej3t28ar4dshby]], [[herdr-windows-powershell-support-01m8y5q7s0gnf7ytnebb7s1qn1]], and [[windows-herdr-test-agent-execution-01m8yc5n3frvvdy7ydxs1szwx0]])."
  ],
  "adaptableAssumptions": [
    "The affected package implementations may choose a bounded cumulative packet ceiling and a versioned evidence representation compatible with frozen plans.",
    "Use the approved static-only AgY route with demonstrable command denial. The route may remain unavailable on hosts that cannot prove enforcement."
  ],
  "acceptance": [
    "A prospective ledger can admit one charter and two candidate rounds with five and six packets under an applicable bounded cap. Signed packet extensions use the same ledger and preserve independently verified lower and integrated upper bounds.",
    "Token-mode brief continuation binds sealed planning charges and existing holds and preserves inherited USD validation.",
    "Equivalent resolved tools and roots admit a prepared export across benign shell PATH reordering. Changed resolution, configuration or runtime fails closed. Native Windows discovery detects validated .ps1, .cmd and .bat shims.",
    "PR watch accepts an explicit repository with accurate help and retains read-only exact-head polling. The qualified static-only AgY delta route denies command execution and completes without rerunning gates.",
    "Synchronize affected guides, contributor contracts, marketplace versions and package tests. Both skills remain within 50 files with shared scripts byte-identical. Approved Hermes skills-guard and Opengrep comparison add zero findings."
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
    "stop": "Verified local candidate ready for separately authorized finish",
    "commits": true
  },
  "budgets": {
    "corrections": 2,
    "minutes": 120
  }
}
```
